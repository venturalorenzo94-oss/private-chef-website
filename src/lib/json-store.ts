import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Key → JSON store with conditional writes, modeled on Netlify Blobs: `create` writes only if the
 * key does not exist, `replace` only if the value has not changed since the last read (same
 * `etag`). This way two simultaneous requests do not overwrite each other. Server only.
 */
export interface JsonStore {
  get<T>(key: string): Promise<Versioned<T> | null>;
  /**
   * Creates the key only if it does not exist: returns the new etag, or `null` if it already
   * exists.
   */
  create(key: string, value: unknown): Promise<string | null>;
  /** Replaces the value only if it still has that etag: new etag, or `null` if it changed. */
  replace(key: string, value: unknown, etag: string): Promise<string | null>;
  delete(key: string): Promise<void>;
  /** Keys starting with `prefix`. */
  list(prefix: string): Promise<string[]>;
}

export interface Versioned<T> {
  value: T;
  etag: string;
}

/** Folder (ignored by git) for the data saved in development, outside Netlify. */
export const DEV_DATA_DIR = '.gift-card-data';

const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** In-memory store, for tests. */
export function memoryJsonStore(): JsonStore {
  const entries = new Map<string, string>();
  return {
    async get<T>(key: string) {
      const json = entries.get(key);
      return json === undefined ? null : { value: JSON.parse(json) as T, etag: hash(json) };
    },
    async create(key, value) {
      if (entries.has(key)) return null;
      const json = JSON.stringify(value);
      entries.set(key, json);
      return hash(json);
    },
    async replace(key, value, etag) {
      const current = entries.get(key);
      if (current === undefined || hash(current) !== etag) return null;
      const json = JSON.stringify(value);
      entries.set(key, json);
      return hash(json);
    },
    async delete(key) {
      entries.delete(key);
    },
    async list(prefix) {
      return [...entries.keys()].filter((key) => key.startsWith(prefix));
    },
  };
}

/**
 * File store, for development: data survives restarts. One process at a time (`next dev`), so
 * reading and then writing is enough to imitate conditional writes.
 */
export function fileJsonStore(dir: string): JsonStore {
  const file = (key: string) => path.join(dir, `${encodeURIComponent(key)}.json`);
  const read = async (key: string) => {
    try {
      return await readFile(file(key), 'utf8');
    } catch {
      return null;
    }
  };
  const write = async (key: string, value: unknown) => {
    const json = JSON.stringify(value, null, 2);
    await mkdir(dir, { recursive: true });
    await writeFile(file(key), json);
    return hash(json);
  };
  return {
    async get<T>(key: string) {
      const json = await read(key);
      return json === null ? null : { value: JSON.parse(json) as T, etag: hash(json) };
    },
    async create(key, value) {
      return (await read(key)) === null ? write(key, value) : null;
    },
    async replace(key, value, etag) {
      const current = await read(key);
      return current !== null && hash(current) === etag ? write(key, value) : null;
    },
    async delete(key) {
      await rm(file(key), { force: true });
    },
    async list(prefix) {
      let names: string[];
      try {
        names = await readdir(dir);
      } catch {
        return [];
      }
      return names
        .filter((name) => name.endsWith('.json'))
        .map((name) => decodeURIComponent(name.slice(0, -'.json'.length)))
        .filter((key) => key.startsWith(prefix));
    },
  };
}

/** Netlify Blobs store, with strongly consistent reads and conditional writes. */
export async function blobsJsonStore(name: string): Promise<JsonStore> {
  const { getStore } = await import('@netlify/blobs');
  const store = getStore({ name, consistency: 'strong' });
  return {
    async get<T>(key: string) {
      const entry = await store.getWithMetadata(key, { type: 'json' });
      if (!entry?.etag) return null;
      return { value: entry.data as T, etag: entry.etag };
    },
    async create(key, value) {
      const result = await store.setJSON(key, value, { onlyIfNew: true });
      return result.modified ? (result.etag ?? '') : null;
    },
    async replace(key, value, etag) {
      const result = await store.setJSON(key, value, { onlyIfMatch: etag });
      return result.modified ? (result.etag ?? '') : null;
    },
    async delete(key) {
      await store.delete(key);
    },
    async list(prefix) {
      const keys: string[] = [];
      for await (const page of store.list({ prefix, paginate: true })) keys.push(...page.blobs.map((b) => b.key));
      return keys;
    },
  };
}

const stores = new Map<string, Promise<JsonStore>>();

/**
 * Store with that name: Netlify Blobs in production (or with `netlify dev`), otherwise files in
 * `DEV_DATA_DIR`. In production there is no fallback: without Blobs the operations fail.
 */
export function namedJsonStore(name: string): Promise<JsonStore> {
  let store = stores.get(name);
  if (!store) {
    const useBlobs = process.env.NODE_ENV === 'production' || Boolean(process.env.NETLIFY_BLOBS_CONTEXT);
    store = useBlobs
      ? blobsJsonStore(name)
      : Promise.resolve(fileJsonStore(path.join(process.cwd(), DEV_DATA_DIR, name)));
    stores.set(name, store);
  }
  return store;
}

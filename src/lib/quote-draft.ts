import type { PlaceSuggestion } from './geo';

/**
 * Quote form draft in `sessionStorage`, used only for the language change (which opens the same
 * page in the other language): when reloading the page or returning to it from another one, the
 * form starts empty. Choices (chips) are saved by position and not by text, because the labels
 * change with the language.
 */
export interface FormDraft {
  /** Text fields by `name`. */
  fields: Record<string, string>;
  /** For each checkbox/radio group, the indices of the selected options. */
  choices: Record<string, number[]>;
}

export interface VenueDraft {
  query: string;
  selected: PlaceSuggestion | null;
}

const FORM_KEY = 'quote-draft:form';
const VENUE_KEY = 'quote-draft:venue';
/** Instant of the click on the language switcher from the Quote page. */
const CARRY_KEY = 'quote-draft:carry';
/** How soon the page in the other language must open for the draft to be resumed. */
const CARRY_MAX_AGE_MS = 15_000;

function read<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable (private browsing, quota): the draft is simply not saved.
  }
}

function remove(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Storage unavailable: nothing to remove.
  }
}

/**
 * Marks that the user is switching to the other language: the page that opens will resume the
 * draft.
 */
export const carryDraft = () => write(CARRY_KEY, Date.now());

/** Instant of the last language change from the Quote page, if any. */
export const draftCarriedAt = () => read<number>(CARRY_KEY);

/** True if the page was opened by a language change that just happened. */
export function isDraftCarried(): boolean {
  const at = draftCarriedAt();
  return typeof at === 'number' && Date.now() - at < CARRY_MAX_AGE_MS;
}

/** Removes the language change mark (e.g. when reloading the page). */
export const endDraftCarry = () => remove(CARRY_KEY);

/** They delete the drafts when the page does not come from a language change. */
export const clearFormDraft = () => remove(FORM_KEY);
export const clearVenueDraft = () => remove(VENUE_KEY);

/** Drafts are resumed only after a language change. */
export const loadFormDraft = () => (isDraftCarried() ? read<FormDraft>(FORM_KEY) : null);
export const loadVenueDraft = () => (isDraftCarried() ? read<VenueDraft>(VENUE_KEY) : null);
export const saveVenueDraft = (draft: VenueDraft) => write(VENUE_KEY, draft);

/** Fields managed elsewhere (the address has its own state) or derived. */
const isSkipped = (el: HTMLInputElement | HTMLTextAreaElement, skip: readonly string[]) =>
  !el.name || el.type === 'hidden' || skip.includes(el.name);

function controls(form: HTMLFormElement) {
  return Array.from(form.elements).filter(
    (el): el is HTMLInputElement | HTMLTextAreaElement =>
      el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement,
  );
}

/** Saves the current state of the form, excluding the fields in `skip`. */
export function saveFormDraft(form: HTMLFormElement, skip: readonly string[]): void {
  const draft: FormDraft = { fields: {}, choices: {} };
  const groupIndex: Record<string, number> = {};
  for (const el of controls(form)) {
    if (isSkipped(el, skip)) continue;
    if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
      const index = (groupIndex[el.name] = (groupIndex[el.name] ?? -1) + 1);
      draft.choices[el.name] ??= [];
      if (el.checked) draft.choices[el.name].push(index);
    } else if (el.value !== '') {
      draft.fields[el.name] = el.value;
    }
  }
  write(FORM_KEY, draft);
}

/**
 * Restores the choices by simulating clicks (so React's `onChange` handlers fire, e.g. the "Other"
 * field or enabling the address); text fields must then be filled in with `restoreFields`, after
 * the render that shows the conditional ones.
 */
export function restoreChoices(form: HTMLFormElement, draft: FormDraft, skip: readonly string[]): void {
  const groups: Record<string, HTMLInputElement[]> = {};
  for (const el of controls(form)) {
    if (isSkipped(el, skip) || !(el instanceof HTMLInputElement)) continue;
    if (el.type === 'checkbox' || el.type === 'radio') (groups[el.name] ??= []).push(el);
  }
  for (const [name, inputs] of Object.entries(groups)) {
    const wanted = draft.choices[name];
    if (!wanted) continue;
    inputs.forEach((input, index) => {
      const shouldCheck = wanted.includes(index);
      if (input.type === 'radio' ? shouldCheck && !input.checked : shouldCheck !== input.checked) input.click();
    });
  }
}

export function restoreFields(form: HTMLFormElement, draft: FormDraft, skip: readonly string[]): void {
  for (const el of controls(form)) {
    if (isSkipped(el, skip) || el.type === 'checkbox' || el.type === 'radio') continue;
    const value = draft.fields[el.name];
    if (value !== undefined) el.value = value;
  }
}

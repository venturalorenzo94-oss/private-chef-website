import type { PlaceSuggestion } from './geo';

/**
 * Bozza del modulo Preventivo in `sessionStorage`, usata solo per il cambio di lingua (che apre
 * la stessa pagina nell'altra lingua): ricaricando la pagina o tornandoci da un'altra il modulo
 * riparte vuoto. Le scelte (chip) sono salvate per posizione e non per testo, perché le
 * etichette cambiano con la lingua.
 */
export interface FormDraft {
  /** Campi di testo per `name`. */
  fields: Record<string, string>;
  /** Per ogni gruppo di checkbox/radio, gli indici delle opzioni selezionate. */
  choices: Record<string, number[]>;
}

export interface VenueDraft {
  query: string;
  selected: PlaceSuggestion | null;
}

const FORM_KEY = 'quote-draft:form';
const VENUE_KEY = 'quote-draft:venue';
/** Istante del clic sul cambio di lingua dalla pagina Preventivo. */
const CARRY_KEY = 'quote-draft:carry';
/** Entro quanto la pagina nell'altra lingua deve aprirsi per riprendere la bozza. */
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
    // Storage non disponibile (navigazione privata, quota): la bozza semplicemente non si salva.
  }
}

function remove(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Storage non disponibile: niente da togliere.
  }
}

/** Segna che si sta passando all'altra lingua: la pagina che si apre riprenderà la bozza. */
export const carryDraft = () => write(CARRY_KEY, Date.now());

/** Istante dell'ultimo cambio di lingua dalla pagina Preventivo, se c'è. */
export const draftCarriedAt = () => read<number>(CARRY_KEY);

/** Vero se la pagina è stata aperta da un cambio di lingua appena avvenuto. */
export function isDraftCarried(): boolean {
  const at = draftCarriedAt();
  return typeof at === 'number' && Date.now() - at < CARRY_MAX_AGE_MS;
}

/** Toglie l'indicazione di cambio lingua (es. ricaricando la pagina). */
export const endDraftCarry = () => remove(CARRY_KEY);

/** Cancellano le bozze quando la pagina non arriva da un cambio di lingua. */
export const clearFormDraft = () => remove(FORM_KEY);
export const clearVenueDraft = () => remove(VENUE_KEY);

/** Le bozze si riprendono solo dopo un cambio di lingua. */
export const loadFormDraft = () => (isDraftCarried() ? read<FormDraft>(FORM_KEY) : null);
export const loadVenueDraft = () => (isDraftCarried() ? read<VenueDraft>(VENUE_KEY) : null);
export const saveVenueDraft = (draft: VenueDraft) => write(VENUE_KEY, draft);

/** Campi gestiti altrove (l'indirizzo ha uno stato proprio) o derivati. */
const isSkipped = (el: HTMLInputElement | HTMLTextAreaElement, skip: readonly string[]) =>
  !el.name || el.type === 'hidden' || skip.includes(el.name);

function controls(form: HTMLFormElement) {
  return Array.from(form.elements).filter(
    (el): el is HTMLInputElement | HTMLTextAreaElement =>
      el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement,
  );
}

/** Salva lo stato corrente del modulo, escludendo i campi in `skip`. */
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
 * Ripristina le scelte simulando il clic (così scattano gli `onChange` di React, ad es. il campo
 * «Altro» o l'abilitazione dell'indirizzo); i campi di testo vanno poi riempiti con
 * `restoreFields`, dopo il render che mostra quelli condizionali.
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

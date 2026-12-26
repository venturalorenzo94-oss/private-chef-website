import type { Locale } from './i18n/config';
import type { Dictionary } from './i18n/get-dictionary';
import { formatDistanceKm } from './geo';

/** Frasi del messaggio WhatsApp; `{nome}` sono segnaposto. */
export type MessageTemplates = Dictionary['quote']['message'];

/**
 * Scelte di un gruppo di chip come indici nelle opzioni; l'indice `options.length` è «Altro»,
 * con il testo specificato in `other`.
 */
export interface Choice {
  indices: number[];
  other: string;
}

/** Contenuto del modulo, già letto e normalizzato. */
export interface QuoteInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  eventType: Choice;
  /** Data già formattata nella lingua della pagina (data di inizio per più giorni). */
  date: string;
  /** Data di fine già formattata, vuota se l'evento dura un giorno solo. */
  dateEnd: string;
  guests: number;
  budget: string;
  venue: number | null;
  address: string;
  distanceKm: number | null;
  /** Formula scelta (solo cena privata), con il prezzo a persona e la valuta. */
  formula: { name: string; price: string; currency: string } | null;
  /** Servizi come etichette (minuscole dove serve), «Altro» già sostituito dal testo. */
  services: string[];
  menu: number[];
  allergies: string;
  notes: string;
  source: Choice;
}

const fill = (template: string, values: Record<string, string>) =>
  template.replaceAll(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');

/** Toglie la punteggiatura finale da un testo libero, per inserirlo in una frase. */
const clause = (text: string) => text.trim().replace(/[\s.!?;:,]+$/u, '');

/** Prima lettera minuscola, ma non per sigle («DJ») o nomi propri tutti maiuscoli. */
export function lowerFirst(text: string): string {
  return /^\p{Lu}\p{Ll}/u.test(text) ? text[0].toLocaleLowerCase() + text.slice(1) : text;
}

const list = (lang: Locale, items: string[], type: 'conjunction' | 'disjunction' = 'conjunction') =>
  new Intl.ListFormat(lang, { style: 'long', type }).format(items);

/** Frasi per le opzioni scelte; «Altro» diventa il testo dell'utente (se c'è). */
function phrases(choice: Choice, table: readonly string[]): string[] {
  return choice.indices.flatMap((i) => {
    if (i < table.length) return [table[i]];
    const other = clause(choice.other);
    return other ? [other] : [];
  });
}

/**
 * Compone un messaggio discorsivo con tutto il contenuto del modulo, in paragrafi brevi.
 * Le frasi senza dati vengono omesse.
 */
export function composeQuoteMessage(info: QuoteInfo, t: MessageTemplates, lang: Locale): string {
  const paragraphs: string[] = [];
  const sentences = (...parts: Array<string | false>) => {
    const text = parts.filter(Boolean).join(' ');
    if (text) paragraphs.push(text);
  };

  // Evento: tipo, data, ora, invitati.
  const [type] = info.eventType.indices;
  let event = t.eventFallback;
  if (type !== undefined && type < t.eventTypes.length) event = t.eventTypes[type];
  else if (type !== undefined && clause(info.eventType.other)) {
    event = fill(t.eventOther, { text: clause(info.eventType.other) });
  }
  const name = [info.firstName, info.lastName].map((s) => s.trim()).filter(Boolean).join(' ');
  sentences(
    t.greeting,
    fill(t.request, {
      name,
      event,
      date: info.dateEnd
        ? fill(t.dateRange, { start: info.date, end: info.dateEnd })
        : fill(t.dateSingle, { date: info.date }),
      guests: fill(info.guests === 1 ? t.guestsOne : t.guestsMany, { n: String(info.guests) }),
    }),
    !!clause(info.budget) && fill(t.budget, { budget: clause(info.budget) }),
  );

  // Location.
  if (info.venue === 0 && info.address.trim()) {
    const distance =
      info.distanceKm === null ? '' : fill(t.distance, { km: formatDistanceKm(info.distanceKm, lang) });
    sentences(fill(t.venueAddress, { address: clause(info.address), distance }));
  } else if (info.venue !== null && info.venue < t.venueOptions.length) {
    sentences(t.venueOptions[info.venue]);
  }

  // Formula, servizi e menù.
  const menuTogether = info.menu.includes(t.menuOptions.length);
  const menu = info.menu.filter((i) => i < t.menuOptions.length).map((i) => t.menuOptions[i]);
  let menuSentence: string | false = false;
  if (menu.length > 0) {
    menuSentence = fill(menuTogether ? t.menuWithTogether : t.menu, { list: list(lang, menu, 'disjunction') });
  } else if (menuTogether) {
    menuSentence = t.menuTogether;
  }
  sentences(
    !!info.formula && fill(t.formula, { ...info.formula, name: lowerFirst(info.formula.name) }),
    info.services.length > 0 && fill(t.services, { list: list(lang, info.services) }),
    menuSentence,
    !!clause(info.allergies) && fill(t.allergies, { allergies: clause(info.allergies) }),
  );

  // Note libere, così come sono state scritte.
  if (info.notes.trim()) sentences(fill(t.notes, { notes: info.notes.trim() }));

  // Provenienza e contatti.
  const sources = phrases(info.source, t.sources);
  sentences(
    sources.length > 0 && fill(t.source, { list: list(lang, sources) }),
    fill(t.contact, {
      email: info.email.trim(),
      phone: info.phone.trim() ? fill(t.phone, { phone: info.phone.trim() }) : '',
    }),
    t.closing,
  );

  return paragraphs.join('\n\n');
}

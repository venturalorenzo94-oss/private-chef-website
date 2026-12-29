import type { Locale } from './i18n/config';
import type { Dictionary } from './i18n/get-dictionary';
import { formatDistanceKm } from './geo';

/** Phrases of the WhatsApp message; `{name}` are placeholders. */
export type MessageTemplates = Dictionary['quote']['message'];

/**
 * Choices of a chip group as indices into the options; index `options.length` is "Other", with the
 * text given in `other`.
 */
export interface Choice {
  indices: number[];
  other: string;
}

/** Form content, already read and normalized. */
export interface QuoteInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  eventType: Choice;
  /** Date already formatted in the page language (start date for several days). */
  date: string;
  /** End date already formatted, empty if the event lasts a single day. */
  dateEnd: string;
  guests: number;
  budget: string;
  venue: number | null;
  address: string;
  distanceKm: number | null;
  /** Chosen menu option (private dinner only), with the price per person and the currency. */
  formula: { name: string; price: string; currency: string } | null;
  /** Services as labels (lowercase where needed), with "Other" already replaced by the text. */
  services: string[];
  menu: number[];
  allergies: string;
  notes: string;
  source: Choice;
}

const fill = (template: string, values: Record<string, string>) =>
  template.replaceAll(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');

/** Removes final punctuation from free text, to insert it into a sentence. */
const clause = (text: string) => text.trim().replace(/[\s.!?;:,]+$/u, '');

/** Lowercase first letter, but not for acronyms ("DJ") or all-uppercase names. */
export function lowerFirst(text: string): string {
  return /^\p{Lu}\p{Ll}/u.test(text) ? text[0].toLocaleLowerCase() + text.slice(1) : text;
}

const list = (lang: Locale, items: string[], type: 'conjunction' | 'disjunction' = 'conjunction') =>
  new Intl.ListFormat(lang, { style: 'long', type }).format(items);

/** Phrases for the chosen options; "Other" becomes the user's text (if any). */
function phrases(choice: Choice, table: readonly string[]): string[] {
  return choice.indices.flatMap((i) => {
    if (i < table.length) return [table[i]];
    const other = clause(choice.other);
    return other ? [other] : [];
  });
}

/**
 * Composes a conversational message with all the form content, in short paragraphs. Sentences
 * without data are left out.
 */
export function composeQuoteMessage(info: QuoteInfo, t: MessageTemplates, lang: Locale): string {
  const paragraphs: string[] = [];
  const sentences = (...parts: Array<string | false>) => {
    const text = parts.filter(Boolean).join(' ');
    if (text) paragraphs.push(text);
  };

  // Event: type, date, time, guests.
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

  // Venue.
  if (info.venue === 0 && info.address.trim()) {
    const distance =
      info.distanceKm === null ? '' : fill(t.distance, { km: formatDistanceKm(info.distanceKm, lang) });
    sentences(fill(t.venueAddress, { address: clause(info.address), distance }));
  } else if (info.venue !== null && info.venue < t.venueOptions.length) {
    sentences(t.venueOptions[info.venue]);
  }

  // Menu option, services and menu.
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

  // Free notes, exactly as written.
  if (info.notes.trim()) sentences(fill(t.notes, { notes: info.notes.trim() }));

  // Source and contacts.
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

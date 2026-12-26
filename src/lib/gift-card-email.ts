import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Resend } from 'resend';

export interface EmailAttachment {
  filename: string;
  content: Uint8Array;
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  /** Testo semplice: le righe vuote separano i paragrafi. */
  text: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

/** Cartella (ignorata da git) dove finiscono le e-mail in sviluppo senza `RESEND_API_KEY`. */
export const DEV_OUTBOX = '.gift-card-outbox';

const escapeHtml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** HTML sobrio con i colori del sito, generato dal testo (già privo di markup: tutto viene escapato). */
export function textToHtml(text: string): string {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px">${escapeHtml(p).replaceAll('\n', '<br>')}</p>`)
    .join('');
  return (
    '<div style="background:#faf7f2;padding:32px 16px">' +
    '<div style="max-width:560px;margin:0 auto;background:#fffdf9;border-top:2px solid #b8860b;padding:32px 28px;' +
    'font-family:Georgia,\'Times New Roman\',serif;font-size:16px;line-height:1.55;color:#1a1a1a">' +
    paragraphs +
    '</div></div>'
  );
}

/**
 * Invia un'e-mail con Resend. Senza `RESEND_API_KEY`, solo in sviluppo, la salva in `DEV_OUTBOX`
 * (HTML + allegati) per poterla controllare; in produzione la chiave è obbligatoria.
 */
export async function sendEmail(email: OutgoingEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === 'production') throw new Error('RESEND_API_KEY mancante: impossibile inviare e-mail.');
    await saveToOutbox(email);
    return;
  }

  const from = process.env.GIFT_CARD_EMAIL_FROM;
  if (!from) throw new Error('GIFT_CARD_EMAIL_FROM mancante (es. "Marco Rossi <giftcard@tuodominio.it>").');

  const { error } = await new Resend(apiKey).emails.send({
    from,
    to: email.to,
    subject: email.subject,
    text: email.text,
    html: textToHtml(email.text),
    replyTo: email.replyTo,
    attachments: email.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content) })),
  });
  if (error) throw new Error(`Invio e-mail non riuscito (${error.name}): ${error.message}`);
}

async function saveToOutbox(email: OutgoingEmail): Promise<void> {
  const stamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
  const slug = email.to.replaceAll(/[^a-z0-9]+/gi, '_');
  const dir = path.join(process.cwd(), DEV_OUTBOX, `${stamp}_${slug}`);
  await mkdir(dir, { recursive: true });
  const header = `<p><b>A:</b> ${escapeHtml(email.to)}<br><b>Oggetto:</b> ${escapeHtml(email.subject)}</p>`;
  await writeFile(path.join(dir, 'email.html'), header + textToHtml(email.text));
  for (const attachment of email.attachments ?? []) {
    await writeFile(path.join(dir, attachment.filename), attachment.content);
  }
  console.info(`[gift card] e-mail salvata in ${dir} (RESEND_API_KEY non impostata)`);
}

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
  /** Plain text: blank lines separate paragraphs. */
  text: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

/** Folder (ignored by git) where emails end up in development without `RESEND_API_KEY`. */
export const DEV_OUTBOX = '.gift-card-outbox';

const escapeHtml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/**
 * Simple HTML with the site colors, generated from the text (which has no markup: everything is
 * escaped).
 */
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
 * Sends an email with Resend. Without `RESEND_API_KEY`, in development only, it saves it to
 * `DEV_OUTBOX` (HTML + attachments) so it can be checked; in production the key is required.
 */
export async function sendEmail(email: OutgoingEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === 'production') throw new Error('RESEND_API_KEY missing: cannot send emails.');
    await saveToOutbox(email);
    return;
  }

  const from = process.env.GIFT_CARD_EMAIL_FROM;
  if (!from) throw new Error('GIFT_CARD_EMAIL_FROM missing (e.g. "Marco Rossi <giftcard@yourdomain.com>").');

  const { error } = await new Resend(apiKey).emails.send({
    from,
    to: email.to,
    subject: email.subject,
    text: email.text,
    html: textToHtml(email.text),
    replyTo: email.replyTo,
    attachments: email.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content) })),
  });
  if (error) throw new Error(`Sending email failed (${error.name}): ${error.message}`);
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
  console.info(`[gift card] email saved to ${dir} (RESEND_API_KEY not set)`);
}

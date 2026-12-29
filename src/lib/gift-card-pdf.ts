import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';

/** Texts, already translated and filled in, to print on the gift card. */
export interface VoucherContent {
  heading: string;
  subtitle: string;
  /** Title, e.g. "Dinner for 4". */
  title: string;
  /** Details below the title: package, location, value (see `orderDetails`). */
  details?: string;
  forLabel: string;
  recipient: string;
  fromLabel: string;
  buyer: string;
  message: string;
  codeLabel: string;
  code: string;
  validUntil: string;
  /** Expiry date only, e.g. "20 dicembre 2027" (on the "Valido fino al" line). */
  expiryDate?: string;
  howTo: string;
  /** Labels of the instruction sheet that accompanies the package artwork. */
  messageLabel?: string;
  bookingLabel?: string;
}

// Site colors (globals.css).
const CREAM = rgb(0xfa / 255, 0xf7 / 255, 0xf2 / 255);
const INK = rgb(0x1a / 255, 0x1a / 255, 0x1a / 255);
const MUTED = rgb(0x5c / 255, 0x57 / 255, 0x4f / 255);
const GOLD = rgb(0xb8 / 255, 0x86 / 255, 0x0b / 255);
const GOLD_TEXT = rgb(0x8f / 255, 0x6a / 255, 0x08 / 255);

/** A5 landscape, in points. */
const WIDTH = 595;
const HEIGHT = 420;

/**
 * Standard PDF fonts only cover the Latin alphabet (WinAnsi): characters that cannot be printed
 * (emoji, non-Latin alphabets) are removed instead of making the generation fail.
 */
function printable(text: string, font: PDFFont): string {
  let result = '';
  for (const char of text.normalize('NFC')) {
    try {
      font.encodeText(char);
      result += char;
    } catch {
      // unsupported character: skipped
    }
  }
  return result.replaceAll(/\s+/g, ' ').trim();
}

/** Splits the text into lines that fit the given width. */
function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) line = candidate;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function centered(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = INK, spacing = 0) {
  const width = font.widthOfTextAtSize(text, size) + spacing * Math.max(0, text.length - 1);
  if (spacing === 0) {
    page.drawText(text, { x: (WIDTH - width) / 2, y, font, size, color });
    return;
  }
  // Letter spacing (the site's small caps): one character at a time.
  let x = (WIDTH - width) / 2;
  for (const char of text) {
    page.drawText(char, { x, y, font, size, color });
    x += font.widthOfTextAtSize(char, size) + spacing;
  }
}

/*
 * Package artwork (945×623 px, the same as the preview on the Gift card page): FROM, TO and expiry
 * go in the same positions as in the preview (`VoucherPreview.module.css`).
 */
const ART_WIDTH = 945;
const ART_HEIGHT = 623;
/** PDF points per artwork pixel: the page is as wide as an A5 landscape. */
const SCALE = WIDTH / ART_WIDTH;
const CARD_HEIGHT = ART_HEIGHT * SCALE;

/** Artwork coordinates (pixels, origin at the top) → PDF points (origin at the bottom). */
const px = (value: number) => value * SCALE;
const fromTop = (yPixels: number) => CARD_HEIGHT - yPixels * SCALE;

/** Single-line text within the given width, shortened with "…" if it does not fit. */
function fit(text: string, font: PDFFont, size: number, maxWidth: number): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && font.widthOfTextAtSize(`${cut}…`, size) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/**
 * First page: the package artwork (JPEG) with the giver (FROM), the recipient (TO), the expiry date
 * on the "Valido fino al" line and, below, the booking code.
 */
async function drawCardPage(pdf: PDFDocument, content: VoucherContent, artJpeg: Uint8Array) {
  const page = pdf.addPage([WIDTH, CARD_HEIGHT]);
  const art = await pdf.embedJpg(artJpeg);
  page.drawImage(art, { x: 0, y: 0, width: WIDTH, height: CARD_HEIGHT });

  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Names: after "DA:" (from, box y 272–312) and "PER:" (to, y 327–367), up to the right edge (x
  // 721).
  const nameSize = 16;
  const baseline = (centerY: number) => fromTop(centerY) - nameSize * 0.33;
  const buyer = fit(printable(content.buyer, serif), serif, nameSize, px(721 - 273));
  const recipient = fit(printable(content.recipient, serif), serif, nameSize, px(721 - 287));
  page.drawText(buyer, { x: px(273), y: baseline(292), font: serif, size: nameSize, color: INK });
  page.drawText(recipient, { x: px(287), y: baseline(347), font: serif, size: nameSize, color: INK });

  // Date on the "Valido fino al ____" line (x 481–600, y 494).
  const date = printable(content.expiryDate ?? '', sans);
  if (date) {
    const size = 9.5;
    const width = sans.widthOfTextAtSize(date, size);
    page.drawText(date, { x: px(540.5) - width / 2, y: fromTop(489), font: sans, size, color: INK });
  }

  // Code, centered between the expiry and the ribbon (y ~ 522).
  const label = `${printable(content.codeLabel, sans).toUpperCase()}  `;
  const labelSize = 6.5;
  const codeSize = 9.5;
  const total = sans.widthOfTextAtSize(label, labelSize) + sansBold.widthOfTextAtSize(content.code, codeSize);
  const x = px(472.5) - total / 2;
  const y = fromTop(526);
  page.drawText(label, { x, y, font: sans, size: labelSize, color: MUTED });
  page.drawText(content.code, {
    x: x + sans.widthOfTextAtSize(label, labelSize),
    y,
    font: sansBold,
    size: codeSize,
    color: INK,
  });
}

/**
 * Generates the gift card PDF. With the package artwork (`artJpeg`) the first page is identical to
 * the site preview and the second summarizes code, message and how to book; without it (orders
 * placed before packages existed) there is only the drawn page.
 */
export async function createVoucherPdf(
  content: VoucherContent,
  logoPng?: Uint8Array,
  artJpeg?: Uint8Array,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${content.heading} ${content.code}`);
  pdf.setAuthor('Marco Rossi Chef Privato');
  if (artJpeg) {
    await drawCardPage(pdf, content, artJpeg);
    await drawInstructionsPage(pdf, content, logoPng);
  } else {
    await drawDetailsPage(pdf, content, logoPng);
  }
  return pdf.save();
}

/**
 * Sheet that accompanies the gift card: it is not a second card (no frame or "Gift card" title),
 * but highlights the giver's message and, below, how to book with code and expiry. Without the
 * price: it is a gift.
 */
async function drawInstructionsPage(pdf: PDFDocument, content: VoucherContent, logoPng?: Uint8Array) {
  const page = pdf.addPage([WIDTH, CARD_HEIGHT]);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const left = 64;
  const textWidth = WIDTH - left * 2;

  page.drawRectangle({ x: 0, y: 0, width: WIDTH, height: CARD_HEIGHT, color: CREAM });
  let y = CARD_HEIGHT - 52;

  if (logoPng) {
    try {
      const logo = await pdf.embedPng(logoPng);
      page.drawImage(logo, { x: left, y: y - 6, width: 26, height: 26 });
    } catch {
      // unreadable logo: the sheet is produced without it
    }
  }
  page.drawText(printable(content.subtitle.toUpperCase(), sans), {
    x: left + (logoPng ? 36 : 0),
    y: y + 3,
    font: sans,
    size: 7,
    color: GOLD_TEXT,
  });

  // Personal message, highlighted, signed by the giver.
  const message = printable(content.message, serifItalic);
  y -= 46;
  if (message) {
    page.drawText(printable((content.messageLabel ?? '').toUpperCase(), sans), {
      x: left,
      y,
      font: sans,
      size: 7,
      color: GOLD_TEXT,
    });
    y -= 26;
    for (const line of wrap(`“${message}”`, serifItalic, 17, textWidth).slice(0, 4)) {
      page.drawText(line, { x: left, y, font: serifItalic, size: 17, color: INK });
      y -= 22;
    }
    page.drawText(printable(`${content.fromLabel} ${content.buyer}`, serif), {
      x: left,
      y: y - 2,
      font: serif,
      size: 12,
      color: MUTED,
    });
    y -= 40;
  } else {
    // Without a message: who it is for and from.
    page.drawText(printable(`${content.forLabel} ${content.recipient}`, serif), { x: left, y, font: serif, size: 20, color: INK });
    y -= 24;
    page.drawText(printable(`${content.fromLabel} ${content.buyer}`, serif), { x: left, y, font: serif, size: 13, color: MUTED });
    y -= 40;
  }

  // Rule and booking instructions.
  page.drawLine({ start: { x: left, y }, end: { x: left + 48, y }, thickness: 0.8, color: GOLD });
  y -= 24;
  page.drawText(printable((content.bookingLabel ?? '').toUpperCase(), sans), { x: left, y, font: sans, size: 7, color: GOLD_TEXT });
  y -= 18;
  for (const line of wrap(printable(content.howTo, sans), sans, 10, textWidth).slice(0, 3)) {
    page.drawText(line, { x: left, y, font: sans, size: 10, color: INK });
    y -= 14;
  }
  y -= 8;
  const codeLabel = `${printable(content.codeLabel, sans)}: `;
  page.drawText(codeLabel, { x: left, y, font: sans, size: 10, color: MUTED });
  page.drawText(content.code, { x: left + sans.widthOfTextAtSize(codeLabel, 10), y, font: sansBold, size: 10, color: INK });
  y -= 15;
  page.drawText(printable(content.validUntil, sans), { x: left, y, font: sans, size: 10, color: MUTED });
}

/** Drawn page (A5 landscape): title, details, names, message, code and how to book. */
async function drawDetailsPage(pdf: PDFDocument, content: VoucherContent, logoPng?: Uint8Array) {
  const page = pdf.addPage([WIDTH, HEIGHT]);

  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const text = (value: string, font: PDFFont) => printable(value, font);

  // Cream background and double gold frame.
  page.drawRectangle({ x: 0, y: 0, width: WIDTH, height: HEIGHT, color: CREAM });
  page.drawRectangle({ x: 16, y: 16, width: WIDTH - 32, height: HEIGHT - 32, borderColor: GOLD, borderWidth: 1 });
  page.drawRectangle({ x: 22, y: 22, width: WIDTH - 44, height: HEIGHT - 44, borderColor: GOLD, borderWidth: 0.4 });

  let y = HEIGHT - 44;
  if (logoPng) {
    try {
      const logo = await pdf.embedPng(logoPng);
      const size = 46;
      page.drawImage(logo, { x: (WIDTH - size) / 2, y: y - size, width: size, height: size });
      y -= size + 14;
    } catch {
      y -= 10;
    }
  } else {
    y -= 10;
  }

  centered(page, text(content.subtitle.toUpperCase(), sans), y, sans, 7.5, GOLD_TEXT, 1.6);
  y -= 42;
  centered(page, text(content.heading, serif), y, serif, 40);
  y -= 28;
  centered(page, text(content.title, serifItalic), y, serifItalic, 19, MUTED);

  // Dinner details (type, location, value): a single small line.
  if (content.details) {
    y -= 16;
    centered(page, text(content.details, sans), y, sans, 9, MUTED);
  }

  // Gold rule.
  y -= 14;
  page.drawLine({ start: { x: WIDTH / 2 - 36, y }, end: { x: WIDTH / 2 + 36, y }, thickness: 0.8, color: GOLD });

  y -= 24;
  centered(page, text(`${content.forLabel} ${content.recipient}`, serif), y, serif, 15);

  const message = text(content.message, serifItalic);
  if (message) {
    const lines = wrap(`“${message}”`, serifItalic, 11, WIDTH - 180).slice(0, 3);
    for (const line of lines) {
      y -= 14;
      centered(page, line, y, serifItalic, 11, MUTED);
    }
  }
  y -= 18;
  centered(page, text(`${content.fromLabel} ${content.buyer}`, serif), y, serif, 12, MUTED);

  // Code and validity, at the bottom.
  const codeY = 84;
  centered(page, text(content.codeLabel.toUpperCase(), sans), codeY + 22, sans, 7, GOLD_TEXT, 1.6);
  centered(page, content.code, codeY, sansBold, 17, INK, 2.2);
  centered(page, text(content.validUntil, sans), codeY - 18, sans, 8.5, MUTED);
  centered(page, text(content.howTo, sans), 40, sans, 7.5, MUTED);
}

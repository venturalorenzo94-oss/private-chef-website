import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';

/** Testi già tradotti e compilati da stampare sulla gift card. */
export interface VoucherContent {
  heading: string;
  subtitle: string;
  /** Titolo, es. «Cena per 4 persone». */
  title: string;
  /** Dettagli sotto il titolo: pacchetto, luogo, valore (vedi `orderDetails`). */
  details?: string;
  forLabel: string;
  recipient: string;
  fromLabel: string;
  buyer: string;
  message: string;
  codeLabel: string;
  code: string;
  validUntil: string;
  /** Solo la data di scadenza, es. «20 dicembre 2027» (sulla linea «Valido fino al»). */
  expiryDate?: string;
  howTo: string;
  /** Etichette del foglio di istruzioni che accompagna la grafica del pacchetto. */
  messageLabel?: string;
  bookingLabel?: string;
}

// Colori del sito (globals.css).
const CREAM = rgb(0xfa / 255, 0xf7 / 255, 0xf2 / 255);
const INK = rgb(0x1a / 255, 0x1a / 255, 0x1a / 255);
const MUTED = rgb(0x5c / 255, 0x57 / 255, 0x4f / 255);
const GOLD = rgb(0xb8 / 255, 0x86 / 255, 0x0b / 255);
const GOLD_TEXT = rgb(0x8f / 255, 0x6a / 255, 0x08 / 255);

/** A5 orizzontale, in punti. */
const WIDTH = 595;
const HEIGHT = 420;

/**
 * I font standard del PDF coprono solo l'alfabeto latino (WinAnsi): i caratteri non stampabili
 * (emoji, alfabeti non latini) vengono tolti invece di far fallire la generazione.
 */
function printable(text: string, font: PDFFont): string {
  let result = '';
  for (const char of text.normalize('NFC')) {
    try {
      font.encodeText(char);
      result += char;
    } catch {
      // carattere non supportato: omesso
    }
  }
  return result.replaceAll(/\s+/g, ' ').trim();
}

/** Divide il testo in righe che stanno nella larghezza indicata. */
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
  // Spaziatura tra le lettere (maiuscoletto del sito): un carattere alla volta.
  let x = (WIDTH - width) / 2;
  for (const char of text) {
    page.drawText(char, { x, y, font, size, color });
    x += font.widthOfTextAtSize(char, size) + spacing;
  }
}

/*
 * Grafica del pacchetto (945×623 px, la stessa dell'anteprima nella pagina Gift card): DA, PER e
 * scadenza vanno nelle stesse posizioni dell'anteprima (`VoucherPreview.module.css`).
 */
const ART_WIDTH = 945;
const ART_HEIGHT = 623;
/** Punti PDF per pixel della grafica: la pagina è larga quanto un A5 orizzontale. */
const SCALE = WIDTH / ART_WIDTH;
const CARD_HEIGHT = ART_HEIGHT * SCALE;

/** Coordinate della grafica (pixel, origine in alto) → punti PDF (origine in basso). */
const px = (value: number) => value * SCALE;
const fromTop = (yPixels: number) => CARD_HEIGHT - yPixels * SCALE;

/** Testo su una riga nella larghezza indicata, accorciato con «…» se non ci sta. */
function fit(text: string, font: PDFFont, size: number, maxWidth: number): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && font.widthOfTextAtSize(`${cut}…`, size) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/**
 * Prima pagina: la grafica del pacchetto (JPEG) con chi regala (DA), chi riceve (PER), la data di
 * scadenza sulla linea «Valido fino al» e, sotto, il codice per prenotare.
 */
async function drawCardPage(pdf: PDFDocument, content: VoucherContent, artJpeg: Uint8Array) {
  const page = pdf.addPage([WIDTH, CARD_HEIGHT]);
  const art = await pdf.embedJpg(artJpeg);
  page.drawImage(art, { x: 0, y: 0, width: WIDTH, height: CARD_HEIGHT });

  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Nomi: dopo «DA:» (riquadro y 272–312) e «PER:» (y 327–367), fino al bordo destro (x 721).
  const nameSize = 16;
  const baseline = (centerY: number) => fromTop(centerY) - nameSize * 0.33;
  const buyer = fit(printable(content.buyer, serif), serif, nameSize, px(721 - 273));
  const recipient = fit(printable(content.recipient, serif), serif, nameSize, px(721 - 287));
  page.drawText(buyer, { x: px(273), y: baseline(292), font: serif, size: nameSize, color: INK });
  page.drawText(recipient, { x: px(287), y: baseline(347), font: serif, size: nameSize, color: INK });

  // Data sulla linea «Valido fino al ____» (x 481–600, y 494).
  const date = printable(content.expiryDate ?? '', sans);
  if (date) {
    const size = 9.5;
    const width = sans.widthOfTextAtSize(date, size);
    page.drawText(date, { x: px(540.5) - width / 2, y: fromTop(489), font: sans, size, color: INK });
  }

  // Codice, centrato tra la scadenza e il nastro (y ~ 522).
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
 * Genera il PDF della gift card. Con la grafica del pacchetto (`artJpeg`) la prima pagina è
 * identica all'anteprima del sito e la seconda riassume codice, messaggio e come prenotare;
 * senza (ordini precedenti ai pacchetti) resta la sola pagina disegnata.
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
 * Foglio che accompagna la gift card: non è una seconda carta (niente cornice né titolo «Gift
 * card»), ma il messaggio di chi regala in evidenza e, sotto, come prenotare con codice e scadenza.
 * Senza il prezzo: è un regalo.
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
      // logo non leggibile: il foglio esce senza
    }
  }
  page.drawText(printable(content.subtitle.toUpperCase(), sans), {
    x: left + (logoPng ? 36 : 0),
    y: y + 3,
    font: sans,
    size: 7,
    color: GOLD_TEXT,
  });

  // Messaggio personale, in evidenza, firmato da chi regala.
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
    // Senza messaggio: per chi è e da chi.
    page.drawText(printable(`${content.forLabel} ${content.recipient}`, serif), { x: left, y, font: serif, size: 20, color: INK });
    y -= 24;
    page.drawText(printable(`${content.fromLabel} ${content.buyer}`, serif), { x: left, y, font: serif, size: 13, color: MUTED });
    y -= 40;
  }

  // Filetto e istruzioni per prenotare.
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

/** Pagina disegnata (A5 orizzontale): titolo, dettagli, nomi, messaggio, codice e come prenotare. */
async function drawDetailsPage(pdf: PDFDocument, content: VoucherContent, logoPng?: Uint8Array) {
  const page = pdf.addPage([WIDTH, HEIGHT]);

  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const text = (value: string, font: PDFFont) => printable(value, font);

  // Fondo crema e doppia cornice dorata.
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

  // Dettagli della cena (tipo, luogo, valore): una riga sola, piccola.
  if (content.details) {
    y -= 16;
    centered(page, text(content.details, sans), y, sans, 9, MUTED);
  }

  // Filetto dorato.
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

  // Codice e validità, in basso.
  const codeY = 84;
  centered(page, text(content.codeLabel.toUpperCase(), sans), codeY + 22, sans, 7, GOLD_TEXT, 1.6);
  centered(page, content.code, codeY, sansBold, 17, INK, 2.2);
  centered(page, text(content.validUntil, sans), codeY - 18, sans, 8.5, MUTED);
  centered(page, text(content.howTo, sans), 40, sans, 7.5, MUTED);
}

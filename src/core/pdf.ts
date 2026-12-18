import { PDFFont, PDFPage, rgb } from 'pdf-lib';
import { AssetLoader, parseIsoDate } from './types.js';

export const A4_WIDTH = 595.276;
export const A4_HEIGHT = 841.89;
export const BLACK = rgb(0, 0, 0);

export const FONT_ASSETS = {
  sansRegular: 'assets/fonts/Arimo-Regular.ttf',
  sansBold: 'assets/fonts/Arimo-Bold.ttf',
  serifRegular: 'assets/fonts/Tinos-Regular.ttf',
  serifBold: 'assets/fonts/Tinos-Bold.ttf',
  serifItalic: 'assets/fonts/Tinos-Italic.ttf',
} as const;

export function createCachedAssetLoader(loader: AssetLoader): AssetLoader {
  const cache = new Map<string, Promise<Uint8Array>>();
  return {
    load(assetPath: string): Promise<Uint8Array> {
      const normalized = assetPath.replace(/^\/+/, '');
      let pending = cache.get(normalized);
      if (!pending) {
        pending = loader.load(normalized);
        cache.set(normalized, pending);
      }
      return pending;
    },
  };
}

export function drawCentredText(
  page: PDFPage,
  text: string,
  cx: number,
  y: number,
  font: PDFFont,
  size: number,
): void {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: cx - width / 2, y, size, font, color: BLACK });
}

export function drawRightText(
  page: PDFPage,
  text: string,
  rx: number,
  y: number,
  font: PDFFont,
  size: number,
): void {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: rx - width, y, size, font, color: BLACK });
}

export function drawComb(
  page: PDFPage,
  font: PDFFont,
  text: string,
  x0: number,
  x1: number,
  yBottom: number,
  cells: number,
  options?: { fontSize?: number; align?: 'left' | 'right'; uppercase?: boolean; locale?: string },
): void {
  if (!text) return;
  const fontSize = options?.fontSize ?? 10.5;
  const align = options?.align ?? 'left';
  const uppercase = options?.uppercase ?? true;
  const locale = options?.locale ?? 'pl-PL';

  const normalized = (uppercase ? text.toLocaleUpperCase(locale) : text).slice(0, cells);
  const step = (x1 - x0) / cells;
  const offset = align === 'right' ? cells - normalized.length : 0;
  const yText = yBottom + 2.3;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch === ' ') continue;
    const cx = x0 + (offset + i + 0.5) * step;
    drawCentredText(page, ch, cx, yText, font, fontSize);
  }
}

export function drawCombMultiline(
  page: PDFPage,
  font: PDFFont,
  text: string,
  rows: Array<[number, number, number, number]>,
  fontSize = 10.5,
  locale = 'pl-PL',
): void {
  if (!text) return;
  const normalized = text.toLocaleUpperCase(locale);
  let pos = 0;
  for (const [x0, x1, yBottom, cells] of rows) {
    const chunk = normalized.slice(pos, pos + cells);
    if (!chunk) break;
    drawComb(page, font, chunk, x0, x1, yBottom, cells, { fontSize, locale });
    pos += cells;
  }
}

/** Fill a 10-cell YYYY/MM/DD comb where cells 4 and 7 contain printed separators. */
export function drawDateComb(
  page: PDFPage,
  font: PDFFont,
  isoDate: string,
  x0: number,
  x1: number,
  yBottom: number,
  fontSize = 10.5,
): void {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return;
  const digits =
    String(parsed.year).padStart(4, '0') +
    String(parsed.month).padStart(2, '0') +
    String(parsed.day).padStart(2, '0');
  const cellIndices = [0, 1, 2, 3, 5, 6, 8, 9];
  const step = (x1 - x0) / 10;
  const yText = yBottom + 2.3;
  for (let i = 0; i < cellIndices.length; i++) {
    const cx = x0 + (cellIndices[i] + 0.5) * step;
    drawCentredText(page, digits[i], cx, yText, font, fontSize);
  }
}

/**
 * Fill a 6-cell postal comb.
 * Hyphenated codes (e.g. Polish "00-001") skip cell 2 (printed "-").
 * Unhyphenated 6-char codes (e.g. "220001") fill all 6 cells.
 */
export function drawPostalComb(
  page: PDFPage,
  font: PDFFont,
  postal: string,
  x0: number,
  x1: number,
  yBottom: number,
  fontSize = 10.5,
  locale = 'pl-PL',
): void {
  if (!postal) return;
  const normalized = postal.trim().toLocaleUpperCase(locale);
  const step = (x1 - x0) / 6;
  const yText = yBottom + 2.3;
  if (normalized.includes('-')) {
    const digits = normalized.replace(/-/g, '').slice(0, 5);
    const indices = [0, 1, 3, 4, 5];
    for (let i = 0; i < Math.min(indices.length, digits.length); i++) {
      const cx = x0 + (indices[i] + 0.5) * step;
      drawCentredText(page, digits[i], cx, yText, font, fontSize);
    }
  } else {
    const chars = normalized.slice(0, 6);
    for (let i = 0; i < chars.length; i++) {
      const cx = x0 + (i + 0.5) * step;
      drawCentredText(page, chars[i], cx, yText, font, fontSize);
    }
  }
}

export function drawCheckboxX(
  page: PDFPage,
  fontBold: PDFFont,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): void {
  const height = y1 - y0;
  const fontSize = Math.min(14.0, height * 0.85);
  const cx = (x0 + x1) / 2;
  const cy = y0 + (height - fontSize * 0.72) / 2;
  drawCentredText(page, 'X', cx, cy, fontBold, fontSize);
}

export function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export function drawWrappedLines(
  page: PDFPage,
  font: PDFFont,
  text: string,
  lineSpecs: Array<[number, number, number]>,
  fontSize = 9.5,
  minFontSize = 7.5,
): void {
  if (!text.trim() || lineSpecs.length === 0) return;
  let size = fontSize;
  let lines: string[] = [];
  let fitted = false;

  while (size >= minFontSize - 0.001) {
    const remaining = text.trim().split(/\s+/).filter(Boolean);
    const built: string[] = [];
    for (const [x0, x1] of lineSpecs) {
      if (remaining.length === 0) break;
      const maxWidth = x1 - x0;
      let current = remaining.shift()!;
      while (remaining.length > 0) {
        const candidate = `${current} ${remaining[0]}`;
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
          current = candidate;
          remaining.shift();
        } else {
          break;
        }
      }
      built.push(current);
    }
    if (remaining.length === 0) {
      lines = built;
      fitted = true;
      break;
    }
    size -= 0.5;
  }

  if (!fitted) {
    size = minFontSize;
    lines = wrapText(text, font, minFontSize, lineSpecs[0][1] - lineSpecs[0][0]).slice(
      0,
      lineSpecs.length,
    );
  }

  for (let i = 0; i < Math.min(lines.length, lineSpecs.length); i++) {
    const [x0, , y] = lineSpecs[i];
    page.drawText(lines[i], { x: x0, y, size, font, color: BLACK });
  }
}

export function drawSingleLineFit(
  page: PDFPage,
  font: PDFFont,
  text: string,
  x0: number,
  x1: number,
  y: number,
  options?: { fontSize?: number; minFontSize?: number; centered?: boolean },
): void {
  if (!text) return;
  const maxWidth = x1 - x0;
  let size = options?.fontSize ?? 9.0;
  const minSize = options?.minFontSize ?? 7.0;
  while (size > minSize && font.widthOfTextAtSize(text, size) > maxWidth) {
    size -= 0.3;
  }
  if (options?.centered) {
    drawCentredText(page, text, (x0 + x1) / 2, y, font, size);
  } else {
    page.drawText(text, { x: x0, y, size, font, color: BLACK });
  }
}

export function drawDottedLine(
  page: PDFPage,
  font: PDFFont,
  x0: number,
  x1: number,
  y: number,
  fontSize = 12.0,
): void {
  const dotWidth = font.widthOfTextAtSize('.', fontSize);
  const count = Math.max(1, Math.floor((x1 - x0) / dotWidth));
  page.drawText('.'.repeat(count), { x: x0, y, size: fontSize, font, color: BLACK });
}

export function drawFilledDotted(
  page: PDFPage,
  font: PDFFont,
  x0: number,
  x1: number,
  y: number,
  value: string | null | undefined,
  options?: { fontSize?: number; minFontSize?: number; centered?: boolean },
): void {
  const fontSize = options?.fontSize ?? 12.0;
  const minFontSize = options?.minFontSize ?? 8.5;
  drawDottedLine(page, font, x0, x1, y, fontSize);
  if (!value || !value.trim()) return;

  const text = value.trim();
  let size = fontSize;
  const maxWidth = x1 - x0 - 8;
  while (size > minFontSize && font.widthOfTextAtSize(text, size) > maxWidth) {
    size -= 0.4;
  }
  if (options?.centered) {
    drawCentredText(page, text, (x0 + x1) / 2, y + 3.5, font, size);
  } else {
    page.drawText(text, { x: x0 + 4, y: y + 3.5, size, font, color: BLACK });
  }
}

export function drawJustifiedParagraph(
  page: PDFPage,
  font: PDFFont,
  text: string,
  x: number,
  yTop: number,
  maxWidth: number,
  fontSize: number,
  leading: number,
): number {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[][] = [];
  let curLine: string[] = [];

  for (const word of words) {
    const candidate = [...curLine, word].join(' ');
    if (curLine.length > 0 && font.widthOfTextAtSize(candidate, fontSize) > maxWidth) {
      lines.push(curLine);
      curLine = [word];
    } else {
      curLine.push(word);
    }
  }
  if (curLine.length > 0) {
    lines.push(curLine);
  }

  let y = yTop - fontSize;
  for (let li = 0; li < lines.length; li++) {
    const lineWords = lines[li];
    const isLast = li === lines.length - 1;
    if (isLast || lineWords.length === 1) {
      page.drawText(lineWords.join(' '), { x, y, size: fontSize, font, color: BLACK });
    } else {
      const wordsWidth = lineWords.reduce(
        (sum, word) => sum + font.widthOfTextAtSize(word, fontSize),
        0,
      );
      const gap = (maxWidth - wordsWidth) / (lineWords.length - 1);
      let cursor = x;
      for (const word of lineWords) {
        page.drawText(word, { x: cursor, y, size: fontSize, font, color: BLACK });
        cursor += font.widthOfTextAtSize(word, fontSize) + gap;
      }
    }
    y -= leading;
  }

  return lines.length * leading;
}

import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import {
  A4_HEIGHT,
  A4_WIDTH,
  BLACK,
  FONT_ASSETS,
  drawCentredText,
  drawDottedLine,
  drawFilledDotted,
  drawJustifiedParagraph,
} from '../../../src/core/pdf.js';
import { AssetLoader, FieldRegion } from '../../../src/core/types.js';
import {
  InviteeConfig,
  ZaproszenieConfig,
  resolvedConsentFullName,
  resolvedConsentNationality,
  resolvedPropertyAddress,
  resolvedResidenceAddress,
} from './schema.js';

const LEGAL_BODY_TEXT =
  'Uprzedzony o odpowiedzialności karnej wynikającej z art. 233 § 1 kodeksu karnego, ' +
  '„Kto, składając zeznanie mające służyć za dowód w postępowaniu sądowym lub w innym ' +
  'postępowaniu prowadzonym na podstawie ustawy, zeznaje nieprawdę lub zataja prawdę, ' +
  'podlega karze pozbawienia wolności od 6 miesięcy do lat 8.”, oświadczam, że jestem ' +
  'właścicielem nw. lokalu i wyrażam zgodę na zamieszkanie w moim mieszkaniu/domu pod ' +
  'adresem:';

export async function generateOswiadczeniePdf(
  cfg: ZaproszenieConfig,
  guest: InviteeConfig,
  assets: AssetLoader,
): Promise<Uint8Array> {
  const owner = cfg.accommodation.owner;
  if (!owner) {
    throw new Error('accommodation.owner is required to generate oswiadczenie.pdf');
  }

  const [serifRegularBytes, serifBoldBytes, serifItalicBytes] = await Promise.all([
    assets.load(FONT_ASSETS.serifRegular),
    assets.load(FONT_ASSETS.serifBold),
    assets.load(FONT_ASSETS.serifItalic),
  ]);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  // Do not pass `{ subset: true }` for Tinos: `@pdf-lib/fontkit` drops glyphs when subsetting it.
  const fontSerif = await pdfDoc.embedFont(serifRegularBytes);
  const fontBold = await pdfDoc.embedFont(serifBoldBytes);
  const fontItalic = await pdfDoc.embedFont(serifItalicBytes);

  const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  const marginL = 70.87;
  const marginR = A4_WIDTH - 70.87;
  const contentW = marginR - marginL;
  const fieldRight = marginL + 245.0;

  let y = A4_HEIGHT - 85.0;

  // Nazwisko
  let label = 'Nazwisko';
  page.drawText(label, { x: marginL, y, size: 12, font: fontSerif, color: BLACK });
  drawFilledDotted(
    page,
    fontSerif,
    marginL + fontSerif.widthOfTextAtSize(label, 12) + 2,
    fieldRight,
    y,
    owner.surname,
  );
  y -= 24;

  // Imię
  label = 'Imię';
  page.drawText(label, { x: marginL, y, size: 12, font: fontSerif, color: BLACK });
  drawFilledDotted(
    page,
    fontSerif,
    marginL + fontSerif.widthOfTextAtSize(label, 12) + 2,
    fieldRight,
    y,
    owner.given_name,
  );
  y -= 24;

  // Miejsce zamieszkania (2 lines)
  page.drawText('Miejsce zamieszkania', { x: marginL, y, size: 12, font: fontSerif, color: BLACK });
  y -= 22;
  const fullRes = resolvedResidenceAddress(owner);
  const maxLineW = fieldRight - marginL - 8;
  let line1 = '';
  let line2 = '';
  if (fullRes.includes('\n')) {
    const parts = fullRes.split(/\r?\n/);
    line1 = parts[0] ?? '';
    line2 = parts[1] ?? '';
  } else if (fontSerif.widthOfTextAtSize(fullRes, 12) <= maxLineW) {
    line1 = fullRes;
  } else {
    const words = fullRes.split(/\s+/).filter(Boolean);
    if (words.length > 0) {
      line1 = words[0];
      let idx = 1;
      while (
        idx < words.length &&
        fontSerif.widthOfTextAtSize(`${line1} ${words[idx]}`, 12) <= maxLineW
      ) {
        line1 = `${line1} ${words[idx]}`;
        idx++;
      }
      line2 = words.slice(idx).join(' ');
    }
  }
  drawFilledDotted(page, fontSerif, marginL, fieldRight, y, line1);
  y -= 22;
  drawFilledDotted(page, fontSerif, marginL, fieldRight, y, line2);
  y -= 24;

  // Seria i nr dokumentu
  label = 'Seria i nr dokumentu';
  page.drawText(label, { x: marginL, y, size: 12, font: fontSerif, color: BLACK });
  drawFilledDotted(
    page,
    fontSerif,
    marginL + fontSerif.widthOfTextAtSize(label, 12) + 2,
    fieldRight,
    y,
    owner.document_number,
  );

  // Title: O ś w i a d c z e n i e
  y -= 56;
  drawCentredText(page, 'O ś w i a d c z e n i e', (marginL + marginR) / 2, y - 14, fontBold, 14);
  y -= 18 + 28;

  // Legal declaration paragraph
  const bodyHeight = drawJustifiedParagraph(
    page,
    fontSerif,
    LEGAL_BODY_TEXT,
    marginL,
    y,
    contentW,
    12,
    20,
  );
  y -= bodyHeight + 30;

  // Property address
  drawFilledDotted(page, fontSerif, marginL, marginR, y, resolvedPropertyAddress(cfg), {
    fontSize: 12.0,
  });
  y -= 15;
  drawCentredText(
    page,
    '(miejscowość, ulica, nr domu, nr mieszkania, kod pocztowy)',
    (marginL + marginR) / 2,
    y,
    fontItalic,
    10,
  );

  // Guest rows (3 rows as in the official MUW form)
  const guestRows: Array<[string | null, string | null]> = [
    [resolvedConsentFullName(guest), resolvedConsentNationality(guest)],
    [null, null],
    [null, null],
  ];
  y -= 42;
  const pLabel = 'Pana(-i) ';
  const oLabel = ' Obywatelstwo ';
  const pW = fontSerif.widthOfTextAtSize(pLabel, 12);
  const oW = fontSerif.widthOfTextAtSize(oLabel, 12);
  const nameX0 = marginL + pW;
  const nameX1 = marginL + 245.0;
  const natLabelX = nameX1 + 2.0;
  const natX0 = natLabelX + oW;
  const natX1 = marginR;

  for (const [fullName, nationality] of guestRows) {
    page.drawText(pLabel, { x: marginL, y, size: 12, font: fontSerif, color: BLACK });
    drawFilledDotted(page, fontSerif, nameX0, nameX1, y, fullName, { fontSize: 12.0 });
    page.drawText(oLabel, { x: natLabelX, y, size: 12, font: fontSerif, color: BLACK });
    drawFilledDotted(page, fontSerif, natX0, natX1, y, nationality, { fontSize: 12.0 });

    drawCentredText(page, '(imię i nazwisko)', (nameX0 + nameX1) / 2, y - 14, fontItalic, 10);
    drawCentredText(page, '(nazwa kraju)', (natX0 + natX1) / 2, y - 14, fontItalic, 10);
    y -= 42;
  }

  // Bottom-right date & signature block (always left blank for handwriting)
  const sigY = 140.0;
  const sigX0 = marginR - 210.0;
  const sigX1 = marginR;
  drawDottedLine(page, fontSerif, sigX0, sigX1, sigY, 12.0);
  drawCentredText(page, '(data i podpis)', (sigX0 + sigX1) / 2, sigY - 14, fontSerif, 10);

  return pdfDoc.save();
}

export const OSWIADCZENIE_FIELD_REGIONS: Record<string, FieldRegion> = {
  'owner.surname': {
    doc: 'oswiadczenie',
    page: 1,
    rect: { x0: 68, y0: 752, x1: 318, y1: 774 },
    label: 'Owner surname (Oświadczenie)',
  },
  'owner.given_name': {
    doc: 'oswiadczenie',
    page: 1,
    rect: { x0: 68, y0: 728, x1: 318, y1: 750 },
    label: 'Owner given name (Oświadczenie)',
  },
  'owner.residence_address': {
    doc: 'oswiadczenie',
    page: 1,
    rect: { x0: 68, y0: 658, x1: 318, y1: 706 },
    label: 'Owner residence address (Oświadczenie)',
  },
  'owner.residence_postal_code': {
    doc: 'oswiadczenie',
    page: 1,
    rect: { x0: 68, y0: 658, x1: 318, y1: 706 },
    label: 'Owner postal code (Oświadczenie)',
  },
  'owner.document_number': {
    doc: 'oswiadczenie',
    page: 1,
    rect: { x0: 68, y0: 634, x1: 318, y1: 656 },
    label: 'Owner identity document (Oświadczenie)',
  },
  'owner.property_address': {
    doc: 'oswiadczenie',
    page: 1,
    rect: { x0: 68, y0: 416, x1: 527, y1: 444 },
    label: 'Property address (Oświadczenie)',
  },
  'invitee.consent_full_name': {
    doc: 'oswiadczenie',
    page: 1,
    rect: { x0: 112, y0: 360, x1: 318, y1: 386 },
    label: 'Invitee name on consent (Oświadczenie)',
  },
  'invitee.consent_nationality': {
    doc: 'oswiadczenie',
    page: 1,
    rect: { x0: 385, y0: 360, x1: 527, y1: 386 },
    label: 'Invitee nationality on consent (Oświadczenie)',
  },
};

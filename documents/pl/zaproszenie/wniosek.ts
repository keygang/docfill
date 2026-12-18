import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import {
  FONT_ASSETS,
  drawCheckboxX,
  drawComb,
  drawCombMultiline,
  drawDateComb,
  drawPostalComb,
  drawRightText,
  drawSingleLineFit,
  drawWrappedLines,
} from '../../../src/core/pdf.js';
import { AssetLoader, FieldRegion, formatDotDate } from '../../../src/core/types.js';
import {
  InviteeConfig,
  ZaproszenieConfig,
  normalizePolishPostal,
  resolvedAttachments,
  resolvedPeriodFrom,
  resolvedPeriodTo,
  resolvedPurpose,
} from './schema.js';

export const WNIOSEK_TEMPLATE_ASSET =
  'documents/pl/zaproszenie/templates/wniosek_o_wpisanie_zaproszenia.pdf';

export async function generateWniosekPdf(
  cfg: ZaproszenieConfig,
  guest: InviteeConfig,
  assets: AssetLoader,
): Promise<Uint8Array> {
  const [templateBytes, sansRegularBytes, sansBoldBytes] = await Promise.all([
    assets.load(WNIOSEK_TEMPLATE_ASSET),
    assets.load(FONT_ASSETS.sansRegular),
    assets.load(FONT_ASSETS.sansBold),
  ]);

  const pdfDoc = await PDFDocument.load(templateBytes);
  pdfDoc.registerFontkit(fontkit);

  const fontSans = await pdfDoc.embedFont(sansRegularBytes, { subset: true });
  const fontBold = await pdfDoc.embedFont(sansBoldBytes, { subset: true });

  const pages = pdfDoc.getPages();
  const p1 = pages[0];
  const p2 = pages[1];
  const p3 = pages[2];
  const p4 = pages[3];

  const inv = cfg.inviter;
  const acc = cfg.accommodation;
  const accAddr = acc.address;

  // ---------------- PAGE 1 ----------------
  if (cfg.submission.place.trim()) {
    const placeText = cfg.submission.date.trim()
      ? `${cfg.submission.place.trim()},`
      : cfg.submission.place.trim();
    drawRightText(p1, placeText, 353.0, 656.5, fontSans, 10.5);
  }
  drawDateComb(p1, fontSans, cfg.submission.date, 360.31, 537.32, 654.2);

  drawSingleLineFit(p1, fontSans, cfg.submission.authority.trim(), 94.0, 536.0, 386.6, {
    fontSize: 10.5,
  });

  if (inv.entity_type === 'private') {
    drawCheckboxX(p1, fontBold, 55.71, 78.53, 291.3, 311.1);
  } else {
    drawCheckboxX(p1, fontBold, 207.28, 230.22, 291.3, 311.1);
  }

  drawCombMultiline(p1, fontSans, inv.surname, [
    [206.39, 538.05, 271.2, 20],
    [207.28, 538.05, 251.2, 20],
  ]);
  drawCombMultiline(p1, fontSans, inv.given_names, [
    [207.28, 538.05, 233.6, 20],
    [207.28, 538.05, 210.5, 20],
  ]);
  drawDateComb(p1, fontSans, inv.birth_date, 207.28, 372.02, 193.2);
  drawCombMultiline(p1, fontSans, inv.birth_place, [
    [207.28, 538.05, 163.2, 20],
    [207.28, 538.05, 140.6, 20],
  ]);
  drawComb(p1, fontSans, inv.nationality, 207.28, 538.05, 118.6, 20);

  // ---------------- PAGE 2 ----------------
  drawCombMultiline(p2, fontSans, inv.address.city, [
    [205.61, 538.05, 727.2, 20],
    [205.61, 538.05, 709.9, 20],
  ]);
  drawComb(p2, fontSans, inv.address.street, 205.61, 538.05, 692.6, 20);
  drawComb(p2, fontSans, inv.address.house_number, 205.61, 255.38, 675.4, 3);
  drawComb(p2, fontSans, inv.address.apartment_number, 322.03, 388.65, 675.4, 4);
  drawPostalComb(
    p2,
    fontSans,
    normalizePolishPostal(inv.address.postal_code),
    439.82,
    538.05,
    675.4,
  );
  drawComb(p2, fontSans, inv.phone.replace(/\s+/g, ''), 206.39, 536.93, 633.8, 20);

  drawComb(p2, fontSans, inv.identity_document.type, 207.39, 537.15, 572.6, 20);
  drawComb(p2, fontSans, inv.identity_document.series, 108.39, 156.23, 543.4, 3);
  drawComb(p2, fontSans, inv.identity_document.number, 207.39, 537.15, 543.4, 20);
  if (inv.identity_document.regon.trim()) {
    drawComb(p2, fontSans, inv.identity_document.regon, 207.39, 537.15, 514.0, 20);
  }

  drawWrappedLines(
    p2,
    fontSans,
    inv.financial_resources,
    [
      [58.0, 538.0, 469.2],
      [58.0, 538.0, 456.2],
    ],
    9.5,
  );
  drawSingleLineFit(p2, fontSans, String(inv.dependents_count ?? 0), 160.0, 530.0, 418.2, {
    fontSize: 10.0,
  });

  if (acc.type === 'inviter_dwelling') {
    drawCheckboxX(p2, fontBold, 75.52, 88.69, 356.4, 367.6);
  } else {
    drawCheckboxX(p2, fontBold, 75.52, 88.69, 229.5, 241.8);
  }

  if (acc.legal_title.trim()) {
    drawSingleLineFit(p2, fontSans, acc.legal_title.trim(), 200.0, 538.0, 331.8, {
      fontSize: 9.2,
    });
  }
  if (acc.usable_area_m2.trim()) {
    drawComb(p2, fontSans, acc.usable_area_m2.trim(), 432.4, 499.36, 307.9, 4, { align: 'right' });
  }
  if (acc.registered_permanently.trim()) {
    drawComb(p2, fontSans, acc.registered_permanently.trim(), 312.88, 339.21, 280.2, 2, {
      fontSize: 9.5,
      align: 'right',
    });
  }
  if (acc.registered_temporarily.trim()) {
    drawComb(p2, fontSans, acc.registered_temporarily.trim(), 424.87, 451.26, 280.2, 2, {
      fontSize: 9.5,
      align: 'right',
    });
  }
  if (acc.other_description.trim()) {
    drawWrappedLines(
      p2,
      fontSans,
      acc.other_description,
      [
        [58.0, 538.0, 218.4],
        [58.0, 538.0, 204.6],
      ],
      9.5,
    );
  }

  drawSingleLineFit(
    p2,
    fontSans,
    String(inv.invited_last_year_count ?? 0),
    60.0,
    530.0,
    154.3,
    { fontSize: 10.0 },
  );

  // ---------------- PAGE 3 ----------------
  drawCombMultiline(p3, fontSans, guest.surname, [
    [206.09, 535.68, 731.9, 20],
    [206.09, 535.68, 713.7, 20],
  ]);
  drawComb(p3, fontSans, guest.previous_surnames, 206.09, 535.68, 696.4, 20);
  drawComb(p3, fontSans, guest.given_names, 206.09, 535.68, 670.6, 20);
  drawComb(p3, fontSans, guest.father_name, 206.09, 535.68, 647.6, 20);
  drawComb(p3, fontSans, guest.sex, 206.09, 222.55, 630.1, 1);
  drawDateComb(p3, fontSans, guest.birth_date, 206.09, 370.88, 612.8);
  drawComb(p3, fontSans, guest.birth_place, 206.09, 535.68, 579.5, 20);
  drawComb(p3, fontSans, guest.birth_country, 206.09, 535.68, 553.0, 20);
  drawComb(p3, fontSans, guest.nationality, 206.09, 535.68, 519.0, 20, { fontSize: 9.8 });
  drawComb(p3, fontSans, guest.relationship, 206.09, 535.68, 497.2, 20);
  drawComb(p3, fontSans, guest.travel_document, 206.09, 535.68, 463.5, 20);

  // B.I Invitee residence address
  drawComb(p3, fontSans, guest.address.city, 204.19, 536.35, 399.9, 20);
  drawComb(p3, fontSans, guest.address.street, 204.19, 536.35, 382.6, 20);
  drawComb(p3, fontSans, guest.address.house_number, 204.19, 320.39, 365.3, 7);
  drawComb(p3, fontSans, guest.address.apartment_number, 420.16, 536.35, 365.3, 7);
  drawPostalComb(p3, fontSans, guest.address.postal_code, 204.19, 303.79, 332.0);
  drawComb(p3, fontSans, guest.address.country, 204.19, 536.35, 313.7, 20);

  // B.II Accommodation address in Poland
  drawComb(p3, fontSans, accAddr.city, 204.19, 536.35, 249.9, 20);
  drawComb(p3, fontSans, accAddr.street, 204.19, 536.35, 232.6, 20);
  drawComb(p3, fontSans, accAddr.house_number, 204.19, 320.39, 215.3, 7);
  drawComb(p3, fontSans, accAddr.apartment_number, 420.16, 536.35, 215.3, 7);
  drawPostalComb(
    p3,
    fontSans,
    normalizePolishPostal(accAddr.postal_code),
    204.19,
    303.79,
    188.8,
  );

  // ---------------- PAGE 4 ----------------
  drawWrappedLines(
    p4,
    fontSans,
    resolvedPurpose(cfg, guest),
    [
      [56.0, 530.0, 745.0],
      [56.0, 530.0, 732.0],
      [56.0, 530.0, 719.0],
      [56.0, 530.0, 706.0],
      [56.0, 530.0, 693.0],
      [56.0, 530.0, 680.0],
    ],
    9.8,
  );

  const attachments = resolvedAttachments(cfg, guest);
  const attachmentYs = [606.2, 595.0, 583.9, 572.7, 561.5, 550.4, 539.2, 528.1, 516.9, 505.8];
  for (let i = 0; i < Math.min(attachments.length, attachmentYs.length); i++) {
    drawSingleLineFit(p4, fontSans, attachments[i], 74.0, 543.0, attachmentYs[i], {
      fontSize: 9.0,
      minFontSize: 7.0,
    });
  }

  drawSingleLineFit(p4, fontSans, formatDotDate(resolvedPeriodFrom(cfg, guest)), 286.0, 424.0, 475.8, {
    fontSize: 10.0,
    centered: true,
  });
  drawSingleLineFit(p4, fontSans, formatDotDate(resolvedPeriodTo(cfg, guest)), 440.0, 538.0, 475.8, {
    fontSize: 10.0,
    centered: true,
  });

  return pdfDoc.save();
}

export const WNIOSEK_FIELD_REGIONS: Record<string, FieldRegion> = {
  'submission.place': {
    doc: 'wniosek',
    page: 1,
    rect: { x0: 210, y0: 650, x1: 356, y1: 672 },
    label: 'Submission place (p. 1)',
  },
  'submission.date': {
    doc: 'wniosek',
    page: 1,
    rect: { x0: 358, y0: 651, x1: 540, y1: 673 },
    label: 'Submission date (p. 1)',
  },
  'submission.authority': {
    doc: 'wniosek',
    page: 1,
    rect: { x0: 90, y0: 382, x1: 540, y1: 403 },
    label: 'Authority (p. 1)',
  },
  'inviter.entity_type': {
    doc: 'wniosek',
    page: 1,
    rect: { x0: 52, y0: 289, x1: 360, y1: 315 },
    label: 'Inviter entity type (p. 1)',
  },
  'inviter.surname': {
    doc: 'wniosek',
    page: 1,
    rect: { x0: 204, y0: 249, x1: 540, y1: 289 },
    label: 'A.1 Inviter surname (p. 1)',
  },
  'inviter.given_names': {
    doc: 'wniosek',
    page: 1,
    rect: { x0: 204, y0: 208, x1: 540, y1: 251 },
    label: 'A.2 Inviter given names (p. 1)',
  },
  'inviter.birth_date': {
    doc: 'wniosek',
    page: 1,
    rect: { x0: 204, y0: 190, x1: 375, y1: 211 },
    label: 'A.3 Inviter birth date (p. 1)',
  },
  'inviter.birth_place': {
    doc: 'wniosek',
    page: 1,
    rect: { x0: 204, y0: 138, x1: 540, y1: 181 },
    label: 'A.4 Inviter birth place (p. 1)',
  },
  'inviter.nationality': {
    doc: 'wniosek',
    page: 1,
    rect: { x0: 204, y0: 116, x1: 540, y1: 137 },
    label: 'A.5 Inviter nationality (p. 1)',
  },
  'inviter.address.city': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 203, y0: 707, x1: 540, y1: 745 },
    label: 'I. Inviter city (p. 2)',
  },
  'inviter.address.street': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 203, y0: 690, x1: 540, y1: 709 },
    label: 'I. Inviter street (p. 2)',
  },
  'inviter.address.house_number': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 203, y0: 673, x1: 258, y1: 692 },
    label: 'I. Inviter house number (p. 2)',
  },
  'inviter.address.apartment_number': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 320, y0: 673, x1: 391, y1: 692 },
    label: 'I. Inviter apartment number (p. 2)',
  },
  'inviter.address.postal_code': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 437, y0: 673, x1: 540, y1: 692 },
    label: 'I. Inviter postal code (p. 2)',
  },
  'inviter.phone': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 204, y0: 631, x1: 540, y1: 652 },
    label: 'I. Inviter phone (p. 2)',
  },
  'inviter.identity_document.type': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 205, y0: 570, x1: 540, y1: 590 },
    label: 'II. Identity document type (p. 2)',
  },
  'inviter.identity_document.series': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 106, y0: 541, x1: 159, y1: 561 },
    label: 'II. Identity document series (p. 2)',
  },
  'inviter.identity_document.number': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 205, y0: 541, x1: 540, y1: 561 },
    label: 'II. Identity document number (p. 2)',
  },
  'inviter.identity_document.regon': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 205, y0: 511, x1: 540, y1: 532 },
    label: 'II. REGON (p. 2)',
  },
  'inviter.financial_resources': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 54, y0: 452, x1: 541, y1: 484 },
    label: 'III. Financial resources (p. 2)',
  },
  'inviter.dependents_count': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 156, y0: 414, x1: 534, y1: 434 },
    label: 'III. Dependents count (p. 2)',
  },
  'accommodation.type': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 72, y0: 226, x1: 310, y1: 371 },
    label: 'IV. Accommodation type (p. 2)',
  },
  'accommodation.legal_title': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 196, y0: 328, x1: 541, y1: 347 },
    label: 'IV.1 Legal title (p. 2)',
  },
  'accommodation.usable_area_m2': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 430, y0: 305, x1: 502, y1: 325 },
    label: 'IV.2 Usable area m² (p. 2)',
  },
  'accommodation.registered_permanently': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 310, y0: 278, x1: 342, y1: 298 },
    label: 'IV.3 Permanently registered (p. 2)',
  },
  'accommodation.registered_temporarily': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 422, y0: 278, x1: 454, y1: 298 },
    label: 'IV.3 Temporarily registered (p. 2)',
  },
  'accommodation.other_description': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 54, y0: 200, x1: 541, y1: 232 },
    label: 'IV. Other accommodation description (p. 2)',
  },
  'inviter.invited_last_year_count': {
    doc: 'wniosek',
    page: 2,
    rect: { x0: 56, y0: 150, x1: 534, y1: 170 },
    label: 'V. Invited in last year (p. 2)',
  },
  'invitee.surname': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 711, x1: 538, y1: 749 },
    label: 'B.1 Invitee surname (p. 3)',
  },
  'invitee.previous_surnames': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 694, x1: 538, y1: 713 },
    label: 'B.2 Previous surnames (p. 3)',
  },
  'invitee.given_names': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 668, x1: 538, y1: 688 },
    label: 'B.3 Invitee given names (p. 3)',
  },
  'invitee.father_name': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 645, x1: 538, y1: 665 },
    label: "B.4 Father's name (p. 3)",
  },
  'invitee.sex': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 628, x1: 226, y1: 647 },
    label: 'B.5 Sex (p. 3)',
  },
  'invitee.birth_date': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 610, x1: 373, y1: 630 },
    label: 'B.6 Birth date (p. 3)',
  },
  'invitee.birth_place': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 577, x1: 538, y1: 597 },
    label: 'B.7 Birth place (p. 3)',
  },
  'invitee.birth_country': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 551, x1: 538, y1: 571 },
    label: 'B.8 Birth country (p. 3)',
  },
  'invitee.nationality': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 517, x1: 538, y1: 537 },
    label: 'B.9 Nationality (p. 3)',
  },
  'invitee.relationship': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 495, x1: 538, y1: 515 },
    label: 'B.10 Relationship (p. 3)',
  },
  'invitee.travel_document': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 204, y0: 461, x1: 538, y1: 481 },
    label: 'B.11 Travel document (p. 3)',
  },
  'invitee.address.city': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 202, y0: 397, x1: 539, y1: 417 },
    label: 'B.I Invitee city (p. 3)',
  },
  'invitee.address.street': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 202, y0: 380, x1: 539, y1: 399 },
    label: 'B.I Invitee street (p. 3)',
  },
  'invitee.address.house_number': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 202, y0: 363, x1: 323, y1: 382 },
    label: 'B.I Invitee house number (p. 3)',
  },
  'invitee.address.apartment_number': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 418, y0: 363, x1: 539, y1: 382 },
    label: 'B.I Invitee apartment number (p. 3)',
  },
  'invitee.address.postal_code': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 202, y0: 330, x1: 306, y1: 349 },
    label: 'B.I Invitee postal code (p. 3)',
  },
  'invitee.address.country': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 202, y0: 311, x1: 539, y1: 331 },
    label: 'B.I Invitee country (p. 3)',
  },
  'accommodation.address.city': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 202, y0: 247, x1: 539, y1: 267 },
    label: 'B.II Accommodation city (p. 3)',
  },
  'accommodation.address.street': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 202, y0: 230, x1: 539, y1: 249 },
    label: 'B.II Accommodation street (p. 3)',
  },
  'accommodation.address.house_number': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 202, y0: 213, x1: 323, y1: 232 },
    label: 'B.II Accommodation house number (p. 3)',
  },
  'accommodation.address.apartment_number': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 418, y0: 213, x1: 539, y1: 232 },
    label: 'B.II Accommodation apartment number (p. 3)',
  },
  'accommodation.address.postal_code': {
    doc: 'wniosek',
    page: 3,
    rect: { x0: 202, y0: 186, x1: 306, y1: 206 },
    label: 'B.II Accommodation postal code (p. 3)',
  },
  'defaults.purpose': {
    doc: 'wniosek',
    page: 4,
    rect: { x0: 52, y0: 675, x1: 534, y1: 760 },
    label: 'Invitation purpose (p. 4)',
  },
  'defaults.attachments': {
    doc: 'wniosek',
    page: 4,
    rect: { x0: 70, y0: 500, x1: 546, y1: 620 },
    label: 'Attachments list (p. 4)',
  },
  'defaults.period_from': {
    doc: 'wniosek',
    page: 4,
    rect: { x0: 282, y0: 472, x1: 428, y1: 492 },
    label: 'Invitation period start (p. 4)',
  },
  'defaults.period_to': {
    doc: 'wniosek',
    page: 4,
    rect: { x0: 436, y0: 472, x1: 542, y1: 492 },
    label: 'Invitation period end (p. 4)',
  },
};

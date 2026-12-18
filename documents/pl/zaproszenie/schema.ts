import { ValidationIssue, parseIsoDate, todayIsoDate } from '../../../src/core/types.js';

export const PL_ZAPROSZENIE_ID = 'pl/zaproszenie';

export interface PolishAddress {
  city: string;
  street: string;
  house_number: string;
  apartment_number: string;
  postal_code: string;
}

export interface ForeignAddress {
  city: string;
  street: string;
  house_number: string;
  apartment_number: string;
  postal_code: string;
  country: string;
}

export interface IdentityDocument {
  type: string;
  series: string;
  number: string;
  regon: string;
}

export interface SubmissionConfig {
  authority: string;
  place: string;
  /** YYYY-MM-DD or empty string (blank for handwriting). */
  date: string;
}

export interface InviterConfig {
  entity_type: 'private' | 'legal';
  surname: string;
  given_names: string;
  /** YYYY-MM-DD or empty string. */
  birth_date: string;
  birth_place: string;
  nationality: string;
  address: PolishAddress;
  phone: string;
  identity_document: IdentityDocument;
  financial_resources: string;
  dependents_count: number;
  invited_last_year_count: number;
}

export interface OwnerConfig {
  surname: string;
  given_name: string;
  residence_address: string;
  residence_postal_code: string;
  document_number: string;
  property_address: string;
}

export interface AccommodationConfig {
  type: 'inviter_dwelling' | 'other';
  legal_title: string;
  /** Integer string (0..9999) or empty string. */
  usable_area_m2: string;
  /** Integer string (0..99) or empty string. */
  registered_permanently: string;
  /** Integer string (0..99) or empty string. */
  registered_temporarily: string;
  other_description: string;
  address: PolishAddress;
  /** Null disables generating `oswiadczenie.pdf`. */
  owner: OwnerConfig | null;
}

export interface InvitationDefaults {
  purpose: string;
  period_from: string;
  period_to: string;
  attachments: string[];
}

export interface InviteeConfig {
  surname: string;
  previous_surnames: string;
  given_names: string;
  father_name: string;
  sex: 'K' | 'M';
  birth_date: string;
  birth_place: string;
  birth_country: string;
  nationality: string;
  relationship: string;
  travel_document: string;
  address: ForeignAddress;
  /** Optional per-invitee overrides (undefined/empty inherits from `defaults`). */
  purpose?: string;
  period_from?: string;
  period_to?: string;
  attachments?: string[];
  consent_full_name?: string;
  consent_nationality?: string;
  generate_consent: boolean;
}

export interface ZaproszenieConfig {
  submission: SubmissionConfig;
  inviter: InviterConfig;
  accommodation: AccommodationConfig;
  defaults: InvitationDefaults;
  invitees: InviteeConfig[];
}

export function titleCaseWord(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toLocaleUpperCase('pl-PL') + w.slice(1).toLocaleLowerCase('pl-PL'))
    .join(' ');
}

export function capitalizeFirst(text: string): string {
  const s = text.trim();
  if (!s) return '';
  return s.charAt(0).toLocaleUpperCase('pl-PL') + s.slice(1).toLocaleLowerCase('pl-PL');
}

export function normalizePolishPostal(value: string): string {
  const digits = value.replace(/-/g, '').trim();
  if (digits.length === 5 && /^\d{5}$/.test(digits)) {
    return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  }
  return value.trim();
}

export function resolvedResidenceAddress(owner: OwnerConfig): string {
  const addr = owner.residence_address.trim();
  const postal = owner.residence_postal_code.trim();
  if (postal && !addr.includes(postal)) {
    return addr ? `${addr}, ${postal}` : postal;
  }
  return addr;
}

export function resolvedPropertyAddress(cfg: ZaproszenieConfig): string {
  const custom = cfg.accommodation.owner?.property_address.trim();
  if (custom) return custom;

  const addr = cfg.accommodation.address;
  const city = titleCaseWord(addr.city);
  const street = titleCaseWord(addr.street);
  const parts: string[] = [];
  if (city) parts.push(city);
  if (street) parts.push(`ul. ${street}`);
  if (addr.house_number.trim()) parts.push(addr.house_number.trim());
  if (addr.apartment_number.trim()) parts.push(addr.apartment_number.trim());
  if (addr.postal_code.trim()) parts.push(normalizePolishPostal(addr.postal_code));
  return parts.join(', ');
}

export function resolvedConsentFullName(guest: InviteeConfig): string {
  if (guest.consent_full_name?.trim()) {
    return guest.consent_full_name.trim();
  }
  return `${titleCaseWord(guest.given_names)} ${titleCaseWord(guest.surname)}`.trim();
}

export function resolvedConsentNationality(guest: InviteeConfig): string {
  if (guest.consent_nationality?.trim()) {
    return guest.consent_nationality.trim();
  }
  return capitalizeFirst(guest.nationality);
}

export function resolvedPurpose(cfg: ZaproszenieConfig, guest: InviteeConfig): string {
  return guest.purpose !== undefined && guest.purpose.trim() !== ''
    ? guest.purpose
    : cfg.defaults.purpose;
}

export function resolvedPeriodFrom(cfg: ZaproszenieConfig, guest: InviteeConfig): string {
  return guest.period_from !== undefined && guest.period_from.trim() !== ''
    ? guest.period_from
    : cfg.defaults.period_from;
}

export function resolvedPeriodTo(cfg: ZaproszenieConfig, guest: InviteeConfig): string {
  return guest.period_to !== undefined && guest.period_to.trim() !== ''
    ? guest.period_to
    : cfg.defaults.period_to;
}

export function resolvedAttachments(cfg: ZaproszenieConfig, guest: InviteeConfig): string[] {
  return guest.attachments !== undefined ? guest.attachments : cfg.defaults.attachments;
}

export function guestSlug(guest: InviteeConfig): string {
  const raw = `${guest.surname}_${guest.given_names}`.trim().replace(/\s+/g, '_');
  const clean = raw.replace(/[^\p{L}\p{N}_-]/gu, '');
  return clean || 'GUEST';
}

export function createBlankInvitee(): InviteeConfig {
  return {
    surname: '',
    previous_surnames: '',
    given_names: '',
    father_name: '',
    sex: 'K',
    birth_date: '',
    birth_place: '',
    birth_country: '',
    nationality: '',
    relationship: '',
    travel_document: '',
    address: {
      city: '',
      street: '',
      house_number: '',
      apartment_number: '',
      postal_code: '',
      country: '',
    },
    generate_consent: true,
  };
}

export function createExampleConfig(): ZaproszenieConfig {
  return {
    submission: {
      authority: 'Mazowiecki Urząd Wojewódzki w Warszawie',
      place: 'Warszawa',
      date: '2026-06-01',
    },
    inviter: {
      entity_type: 'private',
      surname: 'KOWALSKI',
      given_names: 'JAN',
      birth_date: '1990-01-15',
      birth_place: 'WARSZAWA',
      nationality: 'POLSKIE',
      address: {
        city: 'WARSZAWA',
        street: 'MARSZAŁKOWSKA',
        house_number: '10',
        apartment_number: '5',
        postal_code: '00-001',
      },
      phone: '500600700',
      identity_document: {
        type: 'PASZPORT',
        series: 'AB',
        number: '1234567',
        regon: '',
      },
      financial_resources:
        'Aktualne saldo konta bankowego (dokument generowany elektronicznie) oraz zaświadczenie o zatrudnieniu i wysokości zarobków',
      dependents_count: 0,
      invited_last_year_count: 0,
    },
    accommodation: {
      type: 'other',
      legal_title:
        'Oświadczenie właściciela lokalu o wyrażeniu zgody na zamieszkanie z dnia 01.06.26',
      usable_area_m2: '50',
      registered_permanently: '1',
      registered_temporarily: '0',
      other_description: '',
      address: {
        city: 'WARSZAWA',
        street: 'PRZYKŁADOWA',
        house_number: '1',
        apartment_number: '2',
        postal_code: '02-001',
      },
      owner: {
        surname: 'Nowak',
        given_name: 'Piotr',
        residence_address: 'Warszawa, ul. Przykładowa 1/2',
        residence_postal_code: '02-001',
        document_number: 'CD9876543',
        property_address: 'Warszawa, ul. Przykładowa, 1, 2, 02-001',
      },
    },
    defaults: {
      purpose: 'Odwiedziny rodziny',
      period_from: '2026-07-01',
      period_to: '2027-06-30',
      attachments: [
        'Zgoda właściciela lokalu na zamieszkanie oraz wypis z księgi wieczystej',
        'Wyciąg z rachunku bankowego z potwierdzeniem salda',
        'Zaświadczenie o zatrudnieniu i wysokości zarobków',
        'Kopia dokumentu podróży (paszportu) zapraszanego cudzoziemca',
        'Potwierdzenie dokonania opłaty skarbowej w wysokości 27 zł za złożony wniosek',
      ],
    },
    invitees: [
      {
        surname: 'IVANOV',
        previous_surnames: '',
        given_names: 'IVAN',
        father_name: 'PETR',
        sex: 'M',
        birth_date: '1985-05-20',
        birth_place: 'MIŃSK',
        birth_country: 'BIAŁORUŚ',
        nationality: 'BIAŁORUSKIE',
        relationship: 'BRAT',
        travel_document: 'MP1234567',
        address: {
          city: 'MIŃSK',
          street: 'LENINA',
          house_number: '10',
          apartment_number: '25',
          postal_code: '220001',
          country: 'BIAŁORUŚ',
        },
        generate_consent: true,
      },
    ],
  };
}

export function createEmptyConfig(): ZaproszenieConfig {
  const today = new Date();
  const nextYear = new Date(today);
  nextYear.setFullYear(today.getFullYear() + 1);
  nextYear.setDate(nextYear.getDate() - 1);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);

  return {
    submission: {
      authority: 'Mazowiecki Urząd Wojewódzki w Warszawie',
      place: 'Warszawa',
      date: '',
    },
    inviter: {
      entity_type: 'private',
      surname: '',
      given_names: '',
      birth_date: '',
      birth_place: '',
      nationality: '',
      address: {
        city: 'WARSZAWA',
        street: '',
        house_number: '',
        apartment_number: '',
        postal_code: '',
      },
      phone: '',
      identity_document: {
        type: 'PASZPORT',
        series: '',
        number: '',
        regon: '',
      },
      financial_resources:
        'Aktualne saldo konta bankowego (dokument generowany elektronicznie) oraz zaświadczenie o zatrudnieniu i wysokości zarobków',
      dependents_count: 0,
      invited_last_year_count: 0,
    },
    accommodation: {
      type: 'other',
      legal_title: '',
      usable_area_m2: '',
      registered_permanently: '',
      registered_temporarily: '',
      other_description: '',
      address: {
        city: 'WARSZAWA',
        street: '',
        house_number: '',
        apartment_number: '',
        postal_code: '',
      },
      owner: {
        surname: '',
        given_name: '',
        residence_address: '',
        residence_postal_code: '',
        document_number: '',
        property_address: '',
      },
    },
    defaults: {
      purpose: 'Odwiedziny rodziny',
      period_from: fmt(today),
      period_to: fmt(nextYear),
      attachments: [
        'Zgoda właściciela lokalu na zamieszkanie oraz wypis z księgi wieczystej',
        'Wyciąg z rachunku bankowego z potwierdzeniem salda',
        'Zaświadczenie o zatrudnieniu i wysokości zarobków',
        'Kopia dokumentu podróży (paszportu) zapraszanego cudzoziemca',
        'Potwierdzenie dokonania opłaty skarbowej w wysokości 27 zł za złożony wniosek',
      ],
    },
    invitees: [createBlankInvitee()],
  };
}

function validateIntegerRange(
  value: string,
  min: number,
  max: number,
  field: string,
  issues: ValidationIssue[],
): void {
  const trimmed = value.trim();
  if (!trimmed) return;
  if (!/^\d+$/.test(trimmed)) {
    issues.push({ field, message: `must be a whole number between ${min} and ${max}`, severity: 'error' });
    return;
  }
  const n = Number(trimmed);
  if (n < min || n > max) {
    issues.push({ field, message: `must be between ${min} and ${max} (got ${n})`, severity: 'error' });
  }
}

function validatePolishPostal(
  value: string,
  field: string,
  issues: ValidationIssue[],
): void {
  const trimmed = value.trim();
  if (!trimmed) return;
  const digits = trimmed.replace(/-/g, '');
  if (digits.length !== 5 || !/^\d{5}$/.test(digits)) {
    issues.push({
      field,
      message: `Polish postal code must be in XX-XXX format (got "${value}")`,
      severity: 'error',
    });
  }
}

function validateMaxLen(
  value: string,
  max: number,
  field: string,
  issues: ValidationIssue[],
): void {
  if (value.length > max) {
    issues.push({
      field,
      message: `${value.length} characters exceeds form limit of ${max} boxes`,
      severity: 'error',
    });
  }
}

function validateOptionalIsoDate(value: string, field: string, issues: ValidationIssue[]): void {
  if (!value.trim()) return;
  if (!parseIsoDate(value)) {
    issues.push({
      field,
      message: `must be a valid YYYY-MM-DD date (got "${value}")`,
      severity: 'error',
    });
  }
}

export function validateInvitee(
  cfg: ZaproszenieConfig,
  guest: InviteeConfig,
  index: number,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const prefix = `invitees[${index}]`;

  validateMaxLen(guest.surname, 40, `${prefix}.surname`, issues);
  validateMaxLen(guest.previous_surnames, 20, `${prefix}.previous_surnames`, issues);
  validateMaxLen(guest.given_names, 20, `${prefix}.given_names`, issues);
  validateMaxLen(guest.father_name, 20, `${prefix}.father_name`, issues);

  if (guest.sex && guest.sex !== 'K' && guest.sex !== 'M') {
    issues.push({
      field: `${prefix}.sex`,
      message: `must be "K" or "M" (got "${String(guest.sex)}")`,
      severity: 'error',
    });
  }

  validateOptionalIsoDate(guest.birth_date, `${prefix}.birth_date`, issues);

  validateMaxLen(guest.birth_place, 20, `${prefix}.birth_place`, issues);
  validateMaxLen(guest.birth_country, 20, `${prefix}.birth_country`, issues);
  validateMaxLen(guest.nationality, 20, `${prefix}.nationality`, issues);
  validateMaxLen(guest.relationship, 20, `${prefix}.relationship`, issues);
  validateMaxLen(guest.travel_document, 20, `${prefix}.travel_document`, issues);

  validateMaxLen(guest.address.city, 20, `${prefix}.address.city`, issues);
  validateMaxLen(guest.address.street, 20, `${prefix}.address.street`, issues);
  validateMaxLen(guest.address.house_number, 7, `${prefix}.address.house_number`, issues);
  validateMaxLen(guest.address.apartment_number, 7, `${prefix}.address.apartment_number`, issues);
  validateMaxLen(guest.address.country, 20, `${prefix}.address.country`, issues);

  const cleanZip = guest.address.postal_code.trim();
  if (cleanZip) {
    if (cleanZip.includes('-')) {
      const parts = cleanZip.split('-');
      if (parts.length !== 2 || parts[0].length !== 2 || parts[1].length !== 3) {
        issues.push({
          field: `${prefix}.address.postal_code`,
          message: `hyphenated postal code must be in XX-XXX format (got "${guest.address.postal_code}")`,
          severity: 'error',
        });
      }
    } else if (cleanZip.length > 6) {
      issues.push({
        field: `${prefix}.address.postal_code`,
        message: `${cleanZip.length} characters exceeds form limit of 6 boxes`,
        severity: 'error',
      });
    }
  }

  const periodFrom = resolvedPeriodFrom(cfg, guest);
  const periodTo = resolvedPeriodTo(cfg, guest);
  validateOptionalIsoDate(periodFrom, `${prefix}.period_from`, issues);
  validateOptionalIsoDate(periodTo, `${prefix}.period_to`, issues);
  if (parseIsoDate(periodFrom) && parseIsoDate(periodTo) && periodFrom > periodTo) {
    issues.push({
      field: `${prefix}.period_to`,
      message: `must be on or after period_from (${periodFrom} > ${periodTo})`,
      severity: 'error',
    });
  }

  const attachments = resolvedAttachments(cfg, guest);
  if (attachments.length > 10) {
    issues.push({
      field: `${prefix}.attachments`,
      message: `${attachments.length} attachments exceeds form limit of 10 lines`,
      severity: 'error',
    });
  }

  return issues;
}

export function validateZaproszenieConfig(cfg: ZaproszenieConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  validateOptionalIsoDate(cfg.submission.date, 'submission.date', issues);

  validateMaxLen(cfg.inviter.surname, 40, 'inviter.surname', issues);
  validateMaxLen(cfg.inviter.given_names, 40, 'inviter.given_names', issues);
  validateOptionalIsoDate(cfg.inviter.birth_date, 'inviter.birth_date', issues);
  validateMaxLen(cfg.inviter.birth_place, 40, 'inviter.birth_place', issues);
  validateMaxLen(cfg.inviter.nationality, 20, 'inviter.nationality', issues);

  validateMaxLen(cfg.inviter.address.city, 40, 'inviter.address.city', issues);
  validateMaxLen(cfg.inviter.address.street, 20, 'inviter.address.street', issues);
  validateMaxLen(cfg.inviter.address.house_number, 3, 'inviter.address.house_number', issues);
  validateMaxLen(cfg.inviter.address.apartment_number, 4, 'inviter.address.apartment_number', issues);
  validatePolishPostal(cfg.inviter.address.postal_code, 'inviter.address.postal_code', issues);

  validateMaxLen(cfg.inviter.phone.replace(/\s+/g, ''), 20, 'inviter.phone', issues);

  validateMaxLen(cfg.inviter.identity_document.type, 20, 'inviter.identity_document.type', issues);
  validateMaxLen(cfg.inviter.identity_document.series, 3, 'inviter.identity_document.series', issues);
  validateMaxLen(cfg.inviter.identity_document.number, 20, 'inviter.identity_document.number', issues);
  validateMaxLen(cfg.inviter.identity_document.regon, 20, 'inviter.identity_document.regon', issues);

  validateIntegerRange(cfg.accommodation.usable_area_m2, 0, 9999, 'accommodation.usable_area_m2', issues);
  validateIntegerRange(
    cfg.accommodation.registered_permanently,
    0,
    99,
    'accommodation.registered_permanently',
    issues,
  );
  validateIntegerRange(
    cfg.accommodation.registered_temporarily,
    0,
    99,
    'accommodation.registered_temporarily',
    issues,
  );

  validateMaxLen(cfg.accommodation.address.city, 20, 'accommodation.address.city', issues);
  validateMaxLen(cfg.accommodation.address.street, 20, 'accommodation.address.street', issues);
  validateMaxLen(cfg.accommodation.address.house_number, 7, 'accommodation.address.house_number', issues);
  validateMaxLen(
    cfg.accommodation.address.apartment_number,
    7,
    'accommodation.address.apartment_number',
    issues,
  );
  validatePolishPostal(
    cfg.accommodation.address.postal_code,
    'accommodation.address.postal_code',
    issues,
  );

  if (cfg.defaults.attachments.length > 10) {
    issues.push({
      field: 'defaults.attachments',
      message: `${cfg.defaults.attachments.length} attachments exceeds form limit of 10 lines`,
      severity: 'error',
    });
  }

  if (cfg.invitees.length === 0) {
    issues.push({
      field: 'invitees',
      message: 'must include at least one invitee',
      severity: 'error',
    });
  } else {
    cfg.invitees.forEach((guest, index) => {
      issues.push(...validateInvitee(cfg, guest, index));
    });
  }

  return issues;
}

export function defaultZaproszenieOutputSubdir(cfg: ZaproszenieConfig): string {
  return cfg.submission.date.trim() || todayIsoDate();
}

import yaml from 'js-yaml';
import {
  InviteeConfig,
  PL_ZAPROSZENIE_ID,
  PolishAddress,
  ZaproszenieConfig,
} from './schema.js';

type UnknownRecord = Record<string, unknown>;

function asRecord(val: unknown): UnknownRecord {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
    ? (val as UnknownRecord)
    : {};
}

function asStr(val: unknown, fallback = ''): string {
  if (val === null || val === undefined) return fallback;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  return String(val);
}

function asOptionalStr(val: unknown): string | undefined {
  if (val === null || val === undefined) return undefined;
  const s = asStr(val);
  return s.length > 0 ? s : undefined;
}

function asNonNegativeInt(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

function parsePolishAddress(raw: unknown, fallback?: PolishAddress): PolishAddress {
  const rec = asRecord(raw);
  const hasAny =
    rec.city !== undefined ||
    rec.street !== undefined ||
    rec.house_number !== undefined ||
    rec.apartment_number !== undefined ||
    rec.postal_code !== undefined;

  if (!hasAny && fallback) {
    return { ...fallback };
  }

  return {
    city: asStr(rec.city),
    street: asStr(rec.street),
    house_number: asStr(rec.house_number),
    apartment_number: asStr(rec.apartment_number),
    postal_code: asStr(rec.postal_code),
  };
}

export function parseZaproszenieYaml(yamlText: string): ZaproszenieConfig {
  const loaded = yaml.load(yamlText);
  if (loaded === null || typeof loaded !== 'object' || Array.isArray(loaded)) {
    throw new Error('YAML config is empty or not a mapping object');
  }

  const raw = loaded as UnknownRecord;
  const sub = asRecord(raw.submission);
  const inv = asRecord(raw.inviter);
  const invAddress = parsePolishAddress(inv.address);
  const invDoc = asRecord(inv.identity_document);
  const acc = asRecord(raw.accommodation);
  const accAddress = parsePolishAddress(acc.address, invAddress);
  const rawOwner = acc.owner !== null && acc.owner !== undefined ? asRecord(acc.owner) : null;
  const def = asRecord(raw.defaults);
  const rawInvitees = Array.isArray(raw.invitees) ? raw.invitees : [];

  const invitees: InviteeConfig[] = rawInvitees.map((entry) => {
    const g = asRecord(entry);
    const addr = asRecord(g.address);
    const sex = asStr(g.sex).trim().toUpperCase() as 'K' | 'M';

    const guest: InviteeConfig = {
      surname: asStr(g.surname),
      previous_surnames: asStr(g.previous_surnames),
      given_names: asStr(g.given_names),
      father_name: asStr(g.father_name),
      sex,
      birth_date: asStr(g.birth_date),
      birth_place: asStr(g.birth_place),
      birth_country: asStr(g.birth_country),
      nationality: asStr(g.nationality),
      relationship: asStr(g.relationship),
      travel_document: asStr(g.travel_document),
      address: {
        city: asStr(addr.city),
        street: asStr(addr.street),
        house_number: asStr(addr.house_number),
        apartment_number: asStr(addr.apartment_number),
        postal_code: asStr(addr.postal_code),
        country: asStr(addr.country),
      },
      generate_consent: g.generate_consent !== false,
    };

    const purpose = asOptionalStr(g.purpose);
    if (purpose !== undefined) guest.purpose = purpose;
    const periodFrom = asOptionalStr(g.period_from);
    if (periodFrom !== undefined) guest.period_from = periodFrom;
    const periodTo = asOptionalStr(g.period_to);
    if (periodTo !== undefined) guest.period_to = periodTo;
    if (Array.isArray(g.attachments)) {
      guest.attachments = g.attachments.map((item) => asStr(item));
    }
    const consentName = asOptionalStr(g.consent_full_name);
    if (consentName !== undefined) guest.consent_full_name = consentName;
    const consentNat = asOptionalStr(g.consent_nationality);
    if (consentNat !== undefined) guest.consent_nationality = consentNat;

    return guest;
  });

  return {
    submission: {
      authority: asStr(sub.authority, 'Mazowiecki Urząd Wojewódzki w Warszawie'),
      place: asStr(sub.place, ''),
      date: asStr(sub.date, ''),
    },
    inviter: {
      entity_type: inv.entity_type === 'legal' ? 'legal' : 'private',
      surname: asStr(inv.surname),
      given_names: asStr(inv.given_names),
      birth_date: asStr(inv.birth_date),
      birth_place: asStr(inv.birth_place),
      nationality: asStr(inv.nationality),
      address: invAddress,
      phone: asStr(inv.phone),
      identity_document: {
        type: asStr(invDoc.type, 'PASZPORT'),
        series: asStr(invDoc.series),
        number: asStr(invDoc.number),
        regon: asStr(invDoc.regon),
      },
      financial_resources: asStr(inv.financial_resources),
      dependents_count: asNonNegativeInt(inv.dependents_count, 0),
      invited_last_year_count: asNonNegativeInt(inv.invited_last_year_count, 0),
    },
    accommodation: {
      type: acc.type === 'inviter_dwelling' ? 'inviter_dwelling' : 'other',
      legal_title: asStr(acc.legal_title),
      usable_area_m2: acc.usable_area_m2 != null ? asStr(acc.usable_area_m2) : '',
      registered_permanently:
        acc.registered_permanently != null ? asStr(acc.registered_permanently) : '',
      registered_temporarily:
        acc.registered_temporarily != null ? asStr(acc.registered_temporarily) : '',
      other_description: asStr(acc.other_description),
      address: accAddress,
      owner: rawOwner
        ? {
            surname: asStr(rawOwner.surname),
            given_name: asStr(rawOwner.given_name),
            residence_address: asStr(rawOwner.residence_address),
            residence_postal_code: asStr(rawOwner.residence_postal_code),
            document_number: asStr(rawOwner.document_number),
            property_address: asStr(rawOwner.property_address),
          }
        : null,
    },
    defaults: {
      purpose: asStr(def.purpose, 'Odwiedziny rodziny'),
      period_from: asStr(def.period_from),
      period_to: asStr(def.period_to),
      attachments: Array.isArray(def.attachments)
        ? def.attachments.map((item) => asStr(item))
        : [],
    },
    invitees,
  };
}

export function stringifyZaproszenieYaml(cfg: ZaproszenieConfig): string {
  const payload: UnknownRecord = {
    template: PL_ZAPROSZENIE_ID,
    submission: {
      authority: cfg.submission.authority,
      place: cfg.submission.place || null,
      date: cfg.submission.date || null,
    },
    inviter: {
      entity_type: cfg.inviter.entity_type,
      surname: cfg.inviter.surname,
      given_names: cfg.inviter.given_names,
      birth_date: cfg.inviter.birth_date || null,
      birth_place: cfg.inviter.birth_place,
      nationality: cfg.inviter.nationality,
      address: { ...cfg.inviter.address },
      phone: cfg.inviter.phone,
      identity_document: {
        type: cfg.inviter.identity_document.type,
        series: cfg.inviter.identity_document.series,
        number: cfg.inviter.identity_document.number,
        regon: cfg.inviter.identity_document.regon || null,
      },
      financial_resources: cfg.inviter.financial_resources,
      dependents_count: cfg.inviter.dependents_count,
      invited_last_year_count: cfg.inviter.invited_last_year_count,
    },
    accommodation: {
      type: cfg.accommodation.type,
      legal_title: cfg.accommodation.legal_title || null,
      usable_area_m2: cfg.accommodation.usable_area_m2
        ? Number(cfg.accommodation.usable_area_m2)
        : null,
      registered_permanently: cfg.accommodation.registered_permanently
        ? Number(cfg.accommodation.registered_permanently)
        : null,
      registered_temporarily: cfg.accommodation.registered_temporarily
        ? Number(cfg.accommodation.registered_temporarily)
        : null,
      other_description: cfg.accommodation.other_description || null,
      address: { ...cfg.accommodation.address },
      owner: cfg.accommodation.owner
        ? {
            surname: cfg.accommodation.owner.surname,
            given_name: cfg.accommodation.owner.given_name,
            residence_address: cfg.accommodation.owner.residence_address,
            residence_postal_code: cfg.accommodation.owner.residence_postal_code,
            document_number: cfg.accommodation.owner.document_number,
            property_address: cfg.accommodation.owner.property_address || null,
          }
        : null,
    },
    defaults: {
      purpose: cfg.defaults.purpose,
      period_from: cfg.defaults.period_from,
      period_to: cfg.defaults.period_to,
      attachments: cfg.defaults.attachments.filter((item) => item.trim().length > 0),
    },
    invitees: cfg.invitees.map((guest) => {
      const item: UnknownRecord = {
        surname: guest.surname,
        previous_surnames: guest.previous_surnames,
        given_names: guest.given_names,
        father_name: guest.father_name,
        sex: guest.sex,
        birth_date: guest.birth_date,
        birth_place: guest.birth_place,
        birth_country: guest.birth_country,
        nationality: guest.nationality,
        relationship: guest.relationship,
        travel_document: guest.travel_document,
        address: { ...guest.address },
      };
      if (guest.purpose?.trim()) item.purpose = guest.purpose;
      if (guest.period_from?.trim()) item.period_from = guest.period_from;
      if (guest.period_to?.trim()) item.period_to = guest.period_to;
      if (guest.attachments !== undefined) {
        item.attachments = guest.attachments.filter((a) => a.trim().length > 0);
      }
      if (guest.consent_full_name?.trim()) {
        item.consent_full_name = guest.consent_full_name.trim();
      }
      if (guest.consent_nationality?.trim()) {
        item.consent_nationality = guest.consent_nationality.trim();
      }
      if (!guest.generate_consent) item.generate_consent = false;
      return item;
    }),
  };

  return yaml.dump(payload, { lineWidth: 120, noRefs: true, quotingType: '"' });
}

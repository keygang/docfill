# Polish Invitation (`pl/zaproszenie`)

Generates print-ready PDFs for filing an invitation at **Mazowiecki Urząd Wojewódzki w Warszawie** (and compatible Polish voivodeship offices):

1. `wniosek.pdf` — official 8-page **Wniosek o wpisanie zaproszenia do ewidencji zaproszeń** (Dz.U. 2023 poz. 637).
2. `oswiadczenie.pdf` — 1-page **Oświadczenie właściciela lokalu** (property owner's accommodation consent).

## Files in this folder

- Blank official forms: [templates/wniosek_o_wpisanie_zaproszenia.pdf](templates/wniosek_o_wpisanie_zaproszenia.pdf), [templates/zgoda_wlasciciela_lokalu.docx](templates/zgoda_wlasciciela_lokalu.docx)
- Example config: [example.yaml](example.yaml)
- Rendered sample PDFs: [example-output/wniosek.pdf](example-output/wniosek.pdf), [example-output/oswiadczenie.pdf](example-output/oswiadczenie.pdf)

## Quick usage

```bash
cp documents/pl/zaproszenie/example.yaml config.yaml
# Edit config.yaml with your details
node dist/src/cli.js config.yaml
```

Useful config options:

- `submission.date: null` — leave the filing date on page 1 blank for handwriting.
- `accommodation.owner: null` (or `generate_consent: false` on a guest) — skip `oswiadczenie.pdf`.
- Any entry in `invitees` can override `purpose`, `period_from`, `period_to`, `attachments`, `consent_full_name`, or `consent_nationality`.

## Filing checklist (per invitee)

- [ ] **Inviter ID & legal stay in Poland** — passport + residence card (*karta pobytu*) or Polish ID (*dowód osobisty*).
- [ ] **`wniosek.pdf`** — print, verify dates and `invited_last_year_count`, then **date and sign page 6 by hand**.
- [ ] **Invitee passport copy** — printed scan/photo of the main pages and address/registration page (*Kopia dokumentu podróży zapraszanego cudzoziemca*).
- [ ] **Proof of funds** — recent bank account balance statement (*Wyciąg z rachunku bankowego z potwierdzeniem salda*).
- [ ] **Proof of income** — employment and salary certificate (*Zaświadczenie o zatrudnieniu i wysokości zarobków*).
- [ ] **Housing documents** — `oswiadczenie.pdf` **dated and signed by the property owner** (bottom right) + ownership proof (*wypis z księgi wieczystej* / deed).
- [ ] **Stamp duty receipt** (*Opłata skarbowa*) — **27 zł** per application.

## What to ask from the invitee

Ask for a clear scan/photo of their passport (main pages + address page) plus, in Latin script as in the passport:

- Surname & any previous surnames
- Given name(s) & father's name
- Sex (`M` / `K`), date of birth, place & country of birth, nationality
- Passport series & number
- Relationship to inviter
- Residence address (country, postal code, city, street, house/apartment number)
- Desired invitation dates (up to 1 year)

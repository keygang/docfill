import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PDFDocument } from 'pdf-lib';
import {
  detectTemplateId,
  getTemplate,
  listTemplates,
  plZaproszenieTemplate,
  renderFromYaml,
  resolveTemplate,
} from '../dist/src/core/index.js';
import {
  resolvedPeriodFrom,
  resolvedPeriodTo,
  resolvedPurpose,
} from '../dist/documents/pl/zaproszenie/index.js';
import { createNodeAssetLoader } from '../dist/src/node.js';

const execFileAsync = promisify(execFile);
const ROOT_DIR = fileURLToPath(new URL('..', import.meta.url));
const CLI_PATH = path.join(ROOT_DIR, 'dist', 'src', 'cli.js');
const ZAPROSZENIE_DIR = path.join(ROOT_DIR, 'documents', 'pl', 'zaproszenie');
const EXAMPLE_YAML_PATH = path.join(ZAPROSZENIE_DIR, 'example.yaml');

async function collectTsFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectTsFiles(full)));
    } else if (entry.name.endsWith('.ts')) {
      files.push(full);
    }
  }
  return files;
}

test('src/core and documents/ stay 100% browser-safe (no Node-only imports or globals)', async () => {
  const files = [
    ...(await collectTsFiles(path.join(ROOT_DIR, 'src', 'core'))),
    ...(await collectTsFiles(path.join(ROOT_DIR, 'documents'))),
  ];
  assert.ok(files.length > 0);

  for (const file of files) {
    const source = await readFile(file, 'utf8');
    assert.doesNotMatch(source, /from\s+['"]node:/, `${file} must not import node: modules`);
    assert.doesNotMatch(source, /\bprocess\./, `${file} must not reference process`);
    assert.doesNotMatch(source, /\bBuffer\./, `${file} must not reference Buffer`);
  }
});

test('template registry discovers built-in templates and detects template ID from YAML', () => {
  const templates = listTemplates();
  assert.ok(templates.some((t) => t.id === 'pl/zaproszenie'));
  assert.equal(getTemplate('pl/zaproszenie')?.id, 'pl/zaproszenie');
  assert.equal(detectTemplateId('template: pl/zaproszenie\nfoo: bar\n'), 'pl/zaproszenie');
  assert.equal(detectTemplateId('foo: bar\n'), undefined);
  assert.equal(resolveTemplate('foo: bar\n').id, 'pl/zaproszenie');
  assert.throws(() => resolveTemplate('template: unknown/doc\n'), /Unknown template/);
});

test('pl/zaproszenie YAML round-trip, partial overrides, and validation', async () => {
  const exampleYaml = await readFile(EXAMPLE_YAML_PATH, 'utf8');
  const parsed = plZaproszenieTemplate.parseYaml(exampleYaml);
  assert.deepEqual(plZaproszenieTemplate.validate(parsed), []);

  const dumped = plZaproszenieTemplate.stringifyYaml(parsed);
  assert.match(dumped, /^template: "?pl\/zaproszenie"?/m);
  const reparsed = plZaproszenieTemplate.parseYaml(dumped);
  assert.deepEqual(plZaproszenieTemplate.validate(reparsed), []);

  // Partial override: only period_to overridden; purpose and period_from inherit defaults
  const guest = { ...parsed.invitees[0], period_to: '2027-03-15' };
  assert.equal(resolvedPurpose(parsed, guest), parsed.defaults.purpose);
  assert.equal(resolvedPeriodFrom(parsed, guest), parsed.defaults.period_from);
  assert.equal(resolvedPeriodTo(parsed, guest), '2027-03-15');

  // Validation catches box limits, bad dates, and bad postal codes
  const broken = structuredClone(parsed);
  broken.inviter.address.house_number = '1234';
  broken.inviter.address.postal_code = 'bad';
  broken.invitees[0].birth_date = '1985-02-31';
  broken.invitees[0].period_from = '2027-08-01';
  broken.invitees[0].period_to = '2027-07-01';
  const issues = plZaproszenieTemplate.validate(broken);
  const fields = new Set(issues.map((i) => i.field));
  assert.ok(fields.has('inviter.address.house_number'));
  assert.ok(fields.has('inviter.address.postal_code'));
  assert.ok(fields.has('invitees[0].birth_date'));
  assert.ok(fields.has('invitees[0].period_to'));
});

test('renders valid 8-page Wniosek and 1-page Oswiadczenie PDFs', async () => {
  const exampleYaml = await readFile(EXAMPLE_YAML_PATH, 'utf8');
  const assets = createNodeAssetLoader();
  const result = await renderFromYaml(exampleYaml, assets);

  assert.deepEqual(result.issues, []);
  assert.equal(result.files.length, 2);
  assert.deepEqual(
    result.files.map((f) => f.path),
    ['01_IVANOV_IVAN/wniosek.pdf', '01_IVANOV_IVAN/oswiadczenie.pdf'],
  );

  const wniosekDoc = await PDFDocument.load(result.files[0].bytes);
  assert.equal(wniosekDoc.getPageCount(), 8);

  const oswDoc = await PDFDocument.load(result.files[1].bytes);
  assert.equal(oswDoc.getPageCount(), 1);

  // Skip consent when owner is null
  const noOwnerCfg = plZaproszenieTemplate.parseYaml(exampleYaml);
  noOwnerCfg.accommodation.owner = null;
  const noOwnerFiles = await plZaproszenieTemplate.render(noOwnerCfg, assets);
  assert.deepEqual(
    noOwnerFiles.map((f) => f.path),
    ['01_IVANOV_IVAN/wniosek.pdf'],
  );
});

test('bundled example-output PDFs and official blank templates exist and are valid', async () => {
  const wniosekTemplate = await stat(
    path.join(ZAPROSZENIE_DIR, 'templates', 'wniosek_o_wpisanie_zaproszenia.pdf'),
  );
  const zgodaTemplate = await stat(
    path.join(ZAPROSZENIE_DIR, 'templates', 'zgoda_wlasciciela_lokalu.docx'),
  );
  assert.ok(wniosekTemplate.size > 10_000);
  assert.ok(zgodaTemplate.size > 5_000);

  const sampleWniosek = await PDFDocument.load(
    await readFile(path.join(ZAPROSZENIE_DIR, 'example-output', 'wniosek.pdf')),
  );
  const sampleOsw = await PDFDocument.load(
    await readFile(path.join(ZAPROSZENIE_DIR, 'example-output', 'oswiadczenie.pdf')),
  );
  assert.equal(sampleWniosek.getPageCount(), 8);
  assert.equal(sampleOsw.getPageCount(), 1);
});

test('CLI list, init, validate, and generate work end-to-end', async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'docfill-test-'));
  try {
    const listRes = await execFileAsync(process.execPath, [CLI_PATH, 'list']);
    assert.match(listRes.stdout, /pl\/zaproszenie/);

    const configPath = path.join(tmpDir, 'sample.yaml');
    await execFileAsync(process.execPath, [CLI_PATH, 'init', 'pl/zaproszenie', configPath]);

    const valRes = await execFileAsync(process.execPath, [CLI_PATH, 'validate', configPath]);
    assert.match(valRes.stdout, /OK \(pl\/zaproszenie\)/);

    const outDir = path.join(tmpDir, 'out');
    const genRes = await execFileAsync(process.execPath, [CLI_PATH, configPath, '-o', outDir]);
    assert.match(genRes.stdout, /Generated 2 file\(s\)/);

    const wStat = await stat(path.join(outDir, '01_IVANOV_IVAN', 'wniosek.pdf'));
    const oStat = await stat(path.join(outDir, '01_IVANOV_IVAN', 'oswiadczenie.pdf'));
    assert.ok(wStat.size > 10_000);
    assert.ok(oStat.size > 5_000);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

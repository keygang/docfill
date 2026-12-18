#!/usr/bin/env node
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  ValidationIssue,
  getTemplate,
  listTemplates,
  resolveTemplate,
} from './core/index.js';
import { generateFromYamlFile } from './node.js';

const PACKAGE_JSON_PATH = fileURLToPath(new URL('../../package.json', import.meta.url));

async function readVersion(): Promise<string> {
  const raw = await readFile(PACKAGE_JSON_PATH, 'utf8');
  const pkg = JSON.parse(raw) as { version?: string };
  return pkg.version ?? '0.0.0';
}

function printHelp(): void {
  console.log(`docfill — Generate filled official PDF documents from YAML

Usage:
  docfill <config.yaml> [options]            Generate PDFs from a YAML config
  docfill generate <config.yaml> [options]   Same as above
  docfill init <template> [file.yaml]        Print or write a starter YAML config
  docfill validate <config.yaml> [options]   Validate a YAML config without rendering
  docfill list                               List available document templates

Options:
  -t, --template <id>   Template ID (overrides \`template:\` in YAML)
  -o, --out <dir>       Output directory (default: ./output/<subdir>)
  -f, --force           Overwrite existing file in \`init\`
  -h, --help            Show this help message
  -v, --version         Show version

Examples:
  docfill list
  docfill init pl/zaproszenie config.yaml
  docfill config.yaml
  docfill config.yaml -o ./out`);
}

function printIssues(issues: ValidationIssue[]): void {
  console.error('Configuration validation failed:');
  for (const issue of issues) {
    console.error(`  - ${issue.field}: ${issue.message}`);
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function runList(): Promise<number> {
  const templates = listTemplates();
  if (templates.length === 0) {
    console.log('No templates registered.');
    return 0;
  }
  const idWidth = Math.max(...templates.map((t) => t.id.length)) + 2;
  for (const tpl of templates) {
    console.log(`${tpl.id.padEnd(idWidth)}[${tpl.country}]  ${tpl.name}`);
    console.log(`${' '.repeat(idWidth)}${tpl.description}`);
  }
  return 0;
}

async function runInit(args: string[], force: boolean): Promise<number> {
  const [templateId, targetFile] = args;
  if (!templateId) {
    const available = listTemplates()
      .map((t) => t.id)
      .join(', ');
    console.error(`Usage: docfill init <template> [file.yaml]\nAvailable templates: ${available}`);
    return 1;
  }

  const template = getTemplate(templateId);
  if (!template) {
    const available = listTemplates()
      .map((t) => t.id)
      .join(', ');
    console.error(`Unknown template "${templateId}". Available templates: ${available}`);
    return 1;
  }

  const yamlText = template.stringifyYaml(template.createExampleConfig());
  if (!targetFile) {
    process.stdout.write(yamlText);
    return 0;
  }

  const resolved = path.resolve(targetFile);
  if (!force && (await fileExists(resolved))) {
    console.error(`Refusing to overwrite existing file: ${targetFile} (use --force to overwrite)`);
    return 1;
  }

  await mkdir(path.dirname(resolved), { recursive: true });
  await writeFile(resolved, yamlText, 'utf8');
  console.log(`Created ${targetFile} for template "${template.id}"`);
  return 0;
}

async function runValidate(configFile: string | undefined, templateId?: string): Promise<number> {
  if (!configFile) {
    console.error('Usage: docfill validate <config.yaml> [-t <template>]');
    return 1;
  }

  const yamlText = await readFile(configFile, 'utf8');
  const template = resolveTemplate(yamlText, templateId);
  const config = template.parseYaml(yamlText);
  const issues = template.validate(config);

  const errors = issues.filter((i) => (i.severity ?? 'error') === 'error');
  if (errors.length > 0) {
    printIssues(issues);
    return 1;
  }

  console.log(`OK (${template.id}): ${configFile}`);
  return 0;
}

async function runGenerate(
  configFile: string | undefined,
  options: { templateId?: string; outputDir?: string },
): Promise<number> {
  if (!configFile) {
    console.error('Usage: docfill generate <config.yaml> [-t <template>] [-o <dir>]');
    return 1;
  }

  const result = await generateFromYamlFile(configFile, options);
  const errors = result.issues.filter((i) => (i.severity ?? 'error') === 'error');
  if (errors.length > 0) {
    printIssues(result.issues);
    return 1;
  }

  const cwd = process.cwd();
  console.log(
    `Generated ${result.writtenPaths.length} file(s) using "${result.template.id}" in ${path.relative(cwd, result.outputDir) || '.'}:`,
  );
  for (const writtenPath of result.writtenPaths) {
    console.log(`  - ${path.relative(cwd, writtenPath)}`);
  }
  return 0;
}

async function main(): Promise<number> {
  const parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      template: { type: 'string', short: 't' },
      out: { type: 'string', short: 'o' },
      force: { type: 'boolean', short: 'f', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  });

  if (parsed.values.help) {
    printHelp();
    return 0;
  }

  if (parsed.values.version) {
    console.log(await readVersion());
    return 0;
  }

  const [first, ...rest] = parsed.positionals;
  if (!first) {
    printHelp();
    return 0;
  }

  switch (first) {
    case 'list':
      return runList();
    case 'init':
      return runInit(rest, Boolean(parsed.values.force));
    case 'validate':
      return runValidate(rest[0], parsed.values.template);
    case 'generate':
      return runGenerate(rest[0], {
        templateId: parsed.values.template,
        outputDir: parsed.values.out,
      });
    default:
      return runGenerate(first, {
        templateId: parsed.values.template,
        outputDir: parsed.values.out,
      });
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}`);
    process.exitCode = 1;
  });

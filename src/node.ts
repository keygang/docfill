import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AssetLoader,
  DocumentTemplate,
  GeneratedFile,
  ValidationIssue,
  createCachedAssetLoader,
  renderFromYaml,
  todayIsoDate,
} from './core/index.js';

export const DEFAULT_ASSETS_DIR = fileURLToPath(new URL('../assets', import.meta.url));

export function createNodeAssetLoader(assetsDir = DEFAULT_ASSETS_DIR): AssetLoader {
  const root = path.resolve(assetsDir);
  return createCachedAssetLoader({
    async load(assetPath: string): Promise<Uint8Array> {
      const normalized = assetPath.replace(/^\/+/, '');
      const fullPath = path.resolve(root, normalized);
      if (fullPath !== root && !fullPath.startsWith(`${root}${path.sep}`)) {
        throw new Error(`Invalid asset path: "${assetPath}"`);
      }
      const buffer = await readFile(fullPath);
      return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    },
  });
}

export async function writeGeneratedFiles(
  files: GeneratedFile[],
  outputDir: string,
): Promise<string[]> {
  const root = path.resolve(outputDir);
  const written: string[] = [];

  for (const file of files) {
    const dest = path.resolve(root, file.path);
    if (dest !== root && !dest.startsWith(`${root}${path.sep}`)) {
      throw new Error(`Invalid output path: "${file.path}"`);
    }
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, file.bytes);
    written.push(dest);
  }

  return written;
}

export interface GenerateFileOptions {
  templateId?: string;
  outputDir?: string;
  assetsDir?: string;
}

export interface GenerateFileResult {
  template: DocumentTemplate<unknown>;
  issues: ValidationIssue[];
  outputDir: string;
  writtenPaths: string[];
}

export async function generateFromYamlFile(
  configPath: string,
  options?: GenerateFileOptions,
): Promise<GenerateFileResult> {
  const yamlText = await readFile(configPath, 'utf8');
  const assets = createNodeAssetLoader(options?.assetsDir);
  const result = await renderFromYaml(yamlText, assets, {
    templateId: options?.templateId,
  });

  const subdir = result.template.defaultOutputSubdir?.(result.config) || todayIsoDate();
  const outputDir = options?.outputDir
    ? path.resolve(options.outputDir)
    : path.resolve('output', subdir);

  const errors = result.issues.filter((i) => (i.severity ?? 'error') === 'error');
  if (errors.length > 0) {
    return {
      template: result.template,
      issues: result.issues,
      outputDir,
      writtenPaths: [],
    };
  }

  const writtenPaths = await writeGeneratedFiles(result.files, outputDir);
  return {
    template: result.template,
    issues: result.issues,
    outputDir,
    writtenPaths,
  };
}

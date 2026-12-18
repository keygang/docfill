import yaml from 'js-yaml';
import { AssetLoader, DocumentTemplate, GeneratedFile, ValidationIssue } from './types.js';
import { plZaproszenieTemplate } from '../../documents/pl/zaproszenie/index.js';

const registry = new Map<string, DocumentTemplate<any>>();

export function registerTemplate<TConfig>(template: DocumentTemplate<TConfig>): void {
  registry.set(template.id, template);
}

export function getTemplate(id: string): DocumentTemplate<unknown> | undefined {
  return registry.get(id);
}

export function listTemplates(): DocumentTemplate<unknown>[] {
  return Array.from(registry.values());
}

/** Read the top-level `template:` field from a YAML config, if present. */
export function detectTemplateId(yamlText: string): string | undefined {
  const loaded = yaml.load(yamlText);
  if (loaded !== null && typeof loaded === 'object' && !Array.isArray(loaded)) {
    const raw = (loaded as Record<string, unknown>).template;
    if (typeof raw === 'string' && raw.trim()) {
      return raw.trim();
    }
  }
  return undefined;
}

export function resolveTemplate(yamlText: string, explicitTemplateId?: string): DocumentTemplate<unknown> {
  const candidateId = explicitTemplateId?.trim() || detectTemplateId(yamlText);
  if (candidateId) {
    const found = getTemplate(candidateId);
    if (!found) {
      const available = listTemplates()
        .map((t) => t.id)
        .join(', ');
      throw new Error(`Unknown template "${candidateId}". Available templates: ${available}`);
    }
    return found;
  }

  const all = listTemplates();
  if (all.length === 1) {
    return all[0];
  }

  const available = all.map((t) => t.id).join(', ');
  throw new Error(
    `No template specified. Add "template: <id>" to your YAML config or pass --template. Available: ${available}`,
  );
}

export interface RenderYamlResult {
  template: DocumentTemplate<unknown>;
  config: unknown;
  issues: ValidationIssue[];
  files: GeneratedFile[];
}

export async function renderFromYaml(
  yamlText: string,
  assets: AssetLoader,
  options?: { templateId?: string; skipValidation?: boolean },
): Promise<RenderYamlResult> {
  const template = resolveTemplate(yamlText, options?.templateId);
  const config = template.parseYaml(yamlText);
  const issues = template.validate(config);

  const errors = issues.filter((issue) => (issue.severity ?? 'error') === 'error');
  if (!options?.skipValidation && errors.length > 0) {
    return { template, config, issues, files: [] };
  }

  const files = await template.render(config, assets);
  return { template, config, issues, files };
}

// Register built-in templates
registerTemplate(plZaproszenieTemplate);

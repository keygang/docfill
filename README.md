# docfill

Minimalistic CLI and browser-safe TypeScript core for generating filled PDF documents from YAML.

- **Shared browser-safe core (`docfill/core`)** — Zero Node.js built-in imports. Built on `pdf-lib`, `@pdf-lib/fontkit`, and `js-yaml`, so the exact same rendering engine powers the CLI today and any client-side web UI later.
- **Extensible template registry** — Add documents for any country or domain under `src/core/templates/<country>/<document>/` using shared PDF form primitives (character combs, date/postal grids, checkboxes, wrapped/justified text).
- **100% local** — Personal data stays on your machine (or in the browser).

## Available templates

| Template ID | Country | Output documents |
| --- | --- | --- |
| `pl/zaproszenie` | PL | `wniosek.pdf` (8-page official *Wniosek o wpisanie zaproszenia*, Dz.U. 2023 poz. 637) + `oswiadczenie.pdf` (1-page *Oświadczenie właściciela lokalu*) |

## Quick start

Requires Node.js >= 20.

### Run directly from GitHub

```bash
npx github:keygang/docfill list
npx github:keygang/docfill init pl/zaproszenie config.yaml
npx github:keygang/docfill config.yaml
```

### Run from a local checkout

```bash
git clone https://github.com/keygang/docfill.git
cd docfill
pnpm install
pnpm build

# List templates
node dist/cli.js list

# Create a starter YAML config
node dist/cli.js init pl/zaproszenie config.yaml

# Edit config.yaml, then generate PDFs
node dist/cli.js config.yaml
```

Generated PDFs are written to `output/<subdir>/` by default (override with `-o`).

## CLI usage

```text
docfill <config.yaml> [options]            Generate PDFs from a YAML config
docfill generate <config.yaml> [options]   Same as above
docfill init <template> [file.yaml]        Print or write a starter YAML config
docfill validate <config.yaml> [options]   Validate a YAML config without rendering
docfill list                               List available document templates

Options:
  -t, --template <id>   Template ID (overrides `template:` in YAML)
  -o, --out <dir>       Output directory (default: ./output/<subdir>)
  -f, --force           Overwrite existing file in `init`
  -h, --help            Show help
  -v, --version         Show version
```

See [examples/pl-zaproszenie.yaml](examples/pl-zaproszenie.yaml) for a complete sample config.

### Notes for `pl/zaproszenie`

- Set `submission.date: null` to leave the filing date on page 1 blank for handwriting.
- Set `accommodation.owner: null` (or `generate_consent: false` per invitee) to skip `oswiadczenie.pdf`.
- Any invitee can override `purpose`, `period_from`, `period_to`, `attachments`, `consent_full_name`, or `consent_nationality`.
- Print `wniosek.pdf` and sign/date **page 6** by hand; have the property owner sign/date `oswiadczenie.pdf` at the bottom right.

## Using the shared core in a browser

`docfill/core` does not touch the filesystem or Node APIs — pass any `AssetLoader` (for example, backed by `fetch`):

```ts
import { renderFromYaml, type AssetLoader } from 'docfill/core';

const browserAssets: AssetLoader = {
  async load(assetPath) {
    const res = await fetch(`/assets/${assetPath}`);
    if (!res.ok) throw new Error(`Failed to load ${assetPath}`);
    return new Uint8Array(await res.arrayBuffer());
  },
};

const { files, issues } = await renderFromYaml(yamlText, browserAssets);
// files: Array<{ path: string; kind: string; bytes: Uint8Array }>
```

Each template also exposes typed helpers, `validate()`, `parseYaml()`, `stringifyYaml()`, and `fieldRegions` for interactive live-preview overlays.

## Project structure

```text
assets/
  fonts/                         # Bundled TTF fonts (Arimo, Tinos)
  templates/pl/zaproszenie/      # Official blank PDF templates
examples/
  pl-zaproszenie.yaml            # Sample YAML config
src/
  core/                          # Browser-safe shared library
    types.ts                     # DocumentTemplate, AssetLoader, GeneratedFile, FieldRegion
    pdf.ts                       # Shared PDF drawing primitives (combs, checkboxes, text wrapping)
    registry.ts                  # Template registry & renderFromYaml()
    templates/pl/zaproszenie/    # Polish invitation template
  node.ts                        # Node filesystem asset loader & disk writer
  cli.ts                         # Thin CLI entrypoint
tests/
  docfill.test.mjs               # Built-in node:test suite (incl. browser-safety check)
```

## Adding a new document template

1. Add any blank PDF template files under `assets/templates/<country>/<name>/`.
2. Implement `DocumentTemplate<YourConfig>` under `src/core/templates/<country>/<name>/` (keep it browser-safe — no `node:*` imports).
3. Register it in `src/core/registry.ts` with `registerTemplate(...)` and add an example YAML in `examples/`.

## Development

```bash
pnpm test       # Build + run node:test suite
pnpm typecheck  # Type-check without emitting
```

## License

MIT

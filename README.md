# docfill

Minimalistic CLI and browser-safe TypeScript core for generating filled PDF documents from YAML.

- **Shared browser-safe core (`docfill/core`)** — Zero Node.js built-in imports. Built on `pdf-lib`, `@pdf-lib/fontkit`, and `js-yaml`, so the exact same rendering engine powers the CLI today and any client-side web UI later.
- **Self-contained document folders** — Everything for a document (TypeScript code, blank official forms, example YAML, and rendered sample PDFs) lives in one folder under `documents/<country>/<document>/`.
- **100% local** — Personal data stays on your machine (or in the browser).

## Available documents

| Template ID | Country | Output documents | Docs & examples |
| --- | --- | --- | --- |
| `pl/zaproszenie` | PL | `wniosek.pdf` (8-page *Wniosek o wpisanie zaproszenia*) + `oswiadczenie.pdf` (1-page *Oświadczenie właściciela lokalu*) | [README](documents/pl/zaproszenie/README.md) · [example.yaml](documents/pl/zaproszenie/example.yaml) · [wniosek.pdf](documents/pl/zaproszenie/example-output/wniosek.pdf) · [oswiadczenie.pdf](documents/pl/zaproszenie/example-output/oswiadczenie.pdf) |

## Quick start

Requires Node.js >= 20.

### Run from a local checkout

```bash
git clone https://github.com/keygang/docfill.git
cd docfill
npm install

# List templates
node dist/src/cli.js list

# Create a starter YAML config (or copy documents/pl/zaproszenie/example.yaml)
node dist/src/cli.js init pl/zaproszenie config.yaml

# Edit config.yaml, then generate PDFs
node dist/src/cli.js config.yaml
```

Optional: run `npm link` once to use the `docfill` command globally from any folder. (`pnpm install` also works.)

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

For document-specific instructions, checklists, and sample outputs, see the document's own README (e.g. [documents/pl/zaproszenie/README.md](documents/pl/zaproszenie/README.md)).

## Using the shared core in a browser

`docfill/core` does not touch the filesystem or Node APIs — pass any `AssetLoader` (for example, backed by `fetch`):

```ts
import { renderFromYaml, type AssetLoader } from 'docfill/core';

const browserAssets: AssetLoader = {
  async load(assetPath) {
    const res = await fetch(`/${assetPath}`);
    if (!res.ok) throw new Error(`Failed to load ${assetPath}`);
    return new Uint8Array(await res.arrayBuffer());
  },
};

const { files, issues } = await renderFromYaml(yamlText, browserAssets);
// files: Array<{ path: string; kind: string; bytes: Uint8Array }>
```

Each document module also exposes typed helpers, `validate()`, `parseYaml()`, `stringifyYaml()`, and `fieldRegions` for interactive live-preview overlays.

## Project structure

```text
assets/
  fonts/                                # Shared TTF fonts (Arimo, Tinos)
documents/
  pl/zaproszenie/                       # Everything for one document in one folder
    README.md                           # Document-specific usage & filing checklist
    index.ts                            # DocumentTemplate definition & exports
    schema.ts                           # Config types, validation, defaults
    yaml.ts                             # YAML parse / stringify
    wniosek.ts                          # Official Wniosek PDF filler + field regions
    oswiadczenie.ts                     # Official Oświadczenie PDF generator + field regions
    templates/                          # Blank official source forms (.pdf, .docx)
    example.yaml                        # Sample YAML config
    example-output/                     # Rendered sample PDFs
src/
  core/                                 # Browser-safe shared engine
    types.ts                            # DocumentTemplate, AssetLoader, GeneratedFile, FieldRegion
    pdf.ts                              # Shared PDF drawing primitives (combs, checkboxes, wrapping)
    registry.ts                         # Template registry & renderFromYaml()
  node.ts                               # Node filesystem asset loader & disk writer
  cli.ts                                # Thin CLI entrypoint
tests/
  docfill.test.mjs                      # Built-in node:test suite (incl. browser-safety check)
```

## Adding a new document

1. Create a self-contained folder `documents/<country>/<name>/` containing:
   - `templates/` (blank official forms, if any),
   - browser-safe TypeScript modules implementing `DocumentTemplate<YourConfig>` (no `node:*` imports),
   - `example.yaml` and `example-output/` rendered sample PDFs.
2. Register the template in `src/core/registry.ts` with `registerTemplate(...)`.
3. Run `pnpm test` to verify browser-safety, validation, and PDF rendering.

## Development

```bash
pnpm test       # Build + run node:test suite
pnpm typecheck  # Type-check without emitting
```

## License

MIT

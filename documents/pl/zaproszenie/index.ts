import { FONT_ASSETS, createCachedAssetLoader } from '../../../src/core/pdf.js';
import { AssetLoader, DocumentTemplate, GeneratedFile } from '../../../src/core/types.js';
import { OSWIADCZENIE_FIELD_REGIONS, generateOswiadczeniePdf } from './oswiadczenie.js';
import {
  PL_ZAPROSZENIE_ID,
  ZaproszenieConfig,
  createEmptyConfig,
  createExampleConfig,
  defaultZaproszenieOutputSubdir,
  guestSlug,
  validateZaproszenieConfig,
} from './schema.js';
import {
  WNIOSEK_FIELD_REGIONS,
  WNIOSEK_TEMPLATE_ASSET,
  generateWniosekPdf,
} from './wniosek.js';
import { parseZaproszenieYaml, stringifyZaproszenieYaml } from './yaml.js';

export const PL_ZAPROSZENIE_ASSETS = [
  WNIOSEK_TEMPLATE_ASSET,
  FONT_ASSETS.sansRegular,
  FONT_ASSETS.sansBold,
  FONT_ASSETS.serifRegular,
  FONT_ASSETS.serifBold,
  FONT_ASSETS.serifItalic,
] as const;

export const plZaproszenieTemplate: DocumentTemplate<ZaproszenieConfig> = {
  id: PL_ZAPROSZENIE_ID,
  name: 'Polish Invitation (Zaproszenie)',
  description:
    'Wniosek o wpisanie zaproszenia do ewidencji zaproszeń (Dz.U. 2023 poz. 637) + Oświadczenie właściciela lokalu',
  country: 'PL',
  assets: PL_ZAPROSZENIE_ASSETS,
  fieldRegions: {
    ...WNIOSEK_FIELD_REGIONS,
    ...OSWIADCZENIE_FIELD_REGIONS,
  },

  parseYaml: parseZaproszenieYaml,
  stringifyYaml: stringifyZaproszenieYaml,
  createExampleConfig,
  createEmptyConfig,
  validate: validateZaproszenieConfig,
  defaultOutputSubdir: defaultZaproszenieOutputSubdir,

  async render(cfg: ZaproszenieConfig, assets: AssetLoader): Promise<GeneratedFile[]> {
    const cachedAssets = createCachedAssetLoader(assets);
    const files: GeneratedFile[] = [];

    for (let i = 0; i < cfg.invitees.length; i++) {
      const guest = cfg.invitees[i];
      const prefix = String(i + 1).padStart(2, '0');
      const folder = `${prefix}_${guestSlug(guest)}`;

      const wniosekBytes = await generateWniosekPdf(cfg, guest, cachedAssets);
      files.push({
        path: `${folder}/wniosek.pdf`,
        kind: 'wniosek',
        bytes: wniosekBytes,
      });

      if (guest.generate_consent && cfg.accommodation.owner !== null) {
        const oswiadczenieBytes = await generateOswiadczeniePdf(cfg, guest, cachedAssets);
        files.push({
          path: `${folder}/oswiadczenie.pdf`,
          kind: 'oswiadczenie',
          bytes: oswiadczenieBytes,
        });
      }
    }

    return files;
  },
};

export * from './schema.js';
export * from './yaml.js';
export {
  WNIOSEK_FIELD_REGIONS,
  WNIOSEK_TEMPLATE_ASSET,
  generateWniosekPdf,
} from './wniosek.js';
export {
  OSWIADCZENIE_FIELD_REGIONS,
  generateOswiadczeniePdf,
} from './oswiadczenie.js';

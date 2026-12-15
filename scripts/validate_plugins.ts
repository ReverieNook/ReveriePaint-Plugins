/**
 * 校验 plugin/<id>/ 下的 manifest.json 与 market.json 格式及政策合规性
 * 运行：bun scripts/validate_plugins.ts
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const PLUGIN_ID_RE = /^[a-z0-9][a-z0-9._-]{2,127}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const ASCII_LETTER_RE = /[A-Za-z]/;
const EN_WORD_RE = /[A-Za-z]{2,}/;
const CJK_RE = /[\u4e00-\u9fff]/g;
const VALID_TYPES = new Set(['filter_shader', 'script_js', 'pixel_wasm', 'resource_pack']);
const VALID_PERMISSIONS = new Set([
  'document_meta',
  'layer_read',
  'layer_write',
  'selection_read',
  'selection_write',
  'palette_read',
  'palette_write',
  'canvas_write',
  'export',
  'network',
  'collab_read',
  'brush_write',
  'stylus_write',
  'model_infer',
  'file_io',
  'workspace',
  'plugin_bus',
]);

export interface ManifestJson {
  schemaVersion?: number;
  apiVersion?: number;
  id: string;
  name: string;
  version: string;
  minAppVersion: string;
  maxAppVersion?: string | null;
  type: string;
  author?: string;
  description?: string;
  license?: string;
  homepage?: string;
  category?: string;
  tags?: string[];
  permissions?: string[];
  icon?: string;
  readme?: string;
  i18n?: Record<string, string>;
}

export interface MarketJson {
  downloadUrl: string;
  repository?: string;
  homepage?: string;
  license?: string;
  reviewed?: boolean;
  nameI18n?: Record<string, string>;
  descriptionI18n?: Record<string, string>;
  iconUrl?: string;
  previewUrl?: string;
  readmeUrl?: string;
  readmeI18n?: Record<string, string>;
}

function isHttpUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.trim() || url.length > 512) return false;
  return /^https?:\/\/.+/i.test(url.trim());
}

function isSafeRelPath(p: unknown): p is string {
  if (typeof p !== 'string' || !p || p.length > 256) return false;
  if (p.startsWith('/') || p.startsWith('\\') || p.startsWith('~')) return false;
  if (/^[A-Za-z]:/.test(p)) return false;
  if (/[\\\x00-\x1f\x7f]/.test(p)) return false;
  return p.split('/').every((seg) => seg.length > 0 && seg !== '.' && seg !== '..' && !seg.endsWith('.') && !seg.endsWith(' '));
}

function stripMarkdownCode(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]+`/g, ' ');
}

export function validatePluginDir(
  dirPath: string,
  dirName: string,
): { manifest: ManifestJson; market: MarketJson; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const manifestPath = join(dirPath, 'manifest.json');
  const marketPath = join(dirPath, 'market.json');

  if (!existsSync(manifestPath)) {
    return { manifest: {} as ManifestJson, market: {} as MarketJson, errors: [`${dirName}: missing manifest.json`], warnings };
  }
  if (!existsSync(marketPath)) {
    return { manifest: {} as ManifestJson, market: {} as MarketJson, errors: [`${dirName}: missing market.json`], warnings };
  }

  let manifest: ManifestJson;
  let market: MarketJson;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as ManifestJson;
  } catch (e) {
    return { manifest: {} as ManifestJson, market: {} as MarketJson, errors: [`${dirName}: invalid manifest.json (${String(e)})`], warnings };
  }
  try {
    market = JSON.parse(readFileSync(marketPath, 'utf8')) as MarketJson;
  } catch (e) {
    return { manifest: {} as ManifestJson, market: {} as MarketJson, errors: [`${dirName}: invalid market.json (${String(e)})`], warnings };
  }

  // manifest.json checks (matching PluginManifest.kt)
  if (manifest.schemaVersion !== undefined && manifest.schemaVersion !== 1) {
    errors.push(`${dirName}: unsupported schemaVersion ${manifest.schemaVersion}`);
  }
  if (manifest.apiVersion !== undefined && manifest.apiVersion !== 1) {
    errors.push(`${dirName}: unsupported apiVersion ${manifest.apiVersion}`);
  }
  if (typeof manifest.id !== 'string' || !PLUGIN_ID_RE.test(manifest.id) || manifest.id.includes('..') || manifest.id.startsWith('.') || manifest.id.endsWith('.')) {
    errors.push(`${dirName}: invalid manifest.id '${manifest.id}'`);
  } else if (manifest.id !== dirName) {
    errors.push(`${dirName}: directory name must match manifest.id ('${manifest.id}')`);
  }
  if (typeof manifest.name !== 'string' || !manifest.name.trim() || manifest.name.length > 100) {
    errors.push(`${dirName}: invalid manifest.name`);
  } else if (!ASCII_LETTER_RE.test(manifest.name)) {
    errors.push(`${dirName}: manifest.name must use English or mixed English-Chinese (at least one [A-Za-z] letter), got '${manifest.name}'`);
  }
  if (typeof manifest.description !== 'string' || !manifest.description.trim() || manifest.description.length > 2000) {
    errors.push(`${dirName}: manifest.description is required and must be <= 2000 chars (default English recommended)`);
  }
  if (typeof manifest.version !== 'string' || !SEMVER_RE.test(manifest.version)) {
    errors.push(`${dirName}: invalid manifest.version '${manifest.version}'`);
  }
  if (typeof manifest.minAppVersion !== 'string' || !SEMVER_RE.test(manifest.minAppVersion)) {
    errors.push(`${dirName}: invalid manifest.minAppVersion '${manifest.minAppVersion}'`);
  }
  if (manifest.maxAppVersion !== undefined && manifest.maxAppVersion !== null && (typeof manifest.maxAppVersion !== 'string' || !SEMVER_RE.test(manifest.maxAppVersion))) {
    errors.push(`${dirName}: invalid manifest.maxAppVersion '${manifest.maxAppVersion}'`);
  }
  if (typeof manifest.type !== 'string' || !VALID_TYPES.has(manifest.type)) {
    errors.push(`${dirName}: unsupported manifest.type '${manifest.type}'`);
  }
  if (manifest.permissions !== undefined) {
    if (!Array.isArray(manifest.permissions)) {
      errors.push(`${dirName}: manifest.permissions must be an array`);
    } else {
      for (const perm of manifest.permissions) {
        if (!VALID_PERMISSIONS.has(perm)) {
          errors.push(`${dirName}: unknown permission '${perm}'`);
        }
      }
    }
  }
  if (manifest.tags !== undefined) {
    if (!Array.isArray(manifest.tags) || manifest.tags.length > 8) {
      errors.push(`${dirName}: manifest.tags must be an array of <= 8 strings`);
    }
  }
  if (manifest.homepage && !isHttpUrl(manifest.homepage)) {
    errors.push(`${dirName}: manifest.homepage must start with http:// or https://`);
  }

  // market.json checks
  if (!isHttpUrl(market.downloadUrl)) {
    errors.push(`${dirName}: market.downloadUrl is required and must be http(s)://`);
  }
  if (market.repository !== undefined && market.repository !== '' && !isHttpUrl(market.repository)) {
    errors.push(`${dirName}: market.repository must be http(s)://`);
  }
  if (market.homepage !== undefined && market.homepage !== '' && !isHttpUrl(market.homepage)) {
    errors.push(`${dirName}: market.homepage must be http(s)://`);
  }
  if (market.iconUrl !== undefined && market.iconUrl !== '' && !isHttpUrl(market.iconUrl)) {
    errors.push(`${dirName}: market.iconUrl must be http(s)://`);
  }
  if (market.previewUrl !== undefined && market.previewUrl !== '' && !isHttpUrl(market.previewUrl)) {
    errors.push(`${dirName}: market.previewUrl must be http(s)://`);
  }
  if (market.readmeUrl !== undefined && market.readmeUrl !== '' && !isHttpUrl(market.readmeUrl)) {
    errors.push(`${dirName}: market.readmeUrl must be http(s)://`);
  }
  if (market.readmeI18n) {
    for (const [loc, url] of Object.entries(market.readmeI18n)) {
      if (!isHttpUrl(url)) {
        errors.push(`${dirName}: market.readmeI18n['${loc}'] must be http(s)://`);
      }
    }
  }

  // Policy alignment (docs/plugin/PLUGIN-POLICY.md)
  if (manifest.type !== 'resource_pack') {
    const hasRepo = typeof market.repository === 'string' && market.repository.trim().length > 0;
    const effectiveLicense = (market.license ?? manifest.license ?? '').trim();
    const isReviewedClosed = market.reviewed === true;
    if (!isReviewedClosed && (!hasRepo || !effectiveLicense)) {
      errors.push(
        `${dirName}: code plugin (${manifest.type}) must provide market.repository and license (or reviewed: true after official review)`,
      );
    }
  }

  // Optional local i18n file checks + zh-CN localization hints
  let i18nZhName = market.nameI18n?.['zh-CN'] ?? market.nameI18n?.zh;
  let i18nZhDesc = market.descriptionI18n?.['zh-CN'] ?? market.descriptionI18n?.zh;
  let i18nZhReadmeRel: string | undefined;

  if (manifest.i18n) {
    for (const [loc, rel] of Object.entries(manifest.i18n)) {
      if (!isSafeRelPath(rel)) {
        errors.push(`${dirName}: unsafe i18n path '${rel}' for locale '${loc}'`);
        continue;
      }
      const full = join(dirPath, rel);
      if (existsSync(full)) {
        try {
          const obj = JSON.parse(readFileSync(full, 'utf8')) as {
            name?: string;
            description?: string;
            readme?: string;
          };
          if (loc.toLowerCase() === 'zh-cn' || loc.toLowerCase() === 'zh') {
            i18nZhName = i18nZhName || obj.name;
            i18nZhDesc = i18nZhDesc || obj.description;
            if (obj.readme) i18nZhReadmeRel = obj.readme;
          }
        } catch (e) {
          errors.push(`${dirName}: invalid JSON in ${rel} (${String(e)})`);
        }
      }
    }
  }

  if (!i18nZhName) {
    warnings.push(`${dirName}: recommended zh-CN localized name missing (i18n/zh-CN.json or market.json nameI18n['zh-CN'])`);
  }
  if (!i18nZhDesc) {
    warnings.push(`${dirName}: recommended zh-CN localized description missing (i18n/zh-CN.json or market.json descriptionI18n['zh-CN'])`);
  }

  // Bilingual README enforcement (English README.md + Chinese README.zh-CN.md, or remote readmeUrl + readmeI18n['zh-CN'])
  const enReadmeRel = manifest.readme && isSafeRelPath(manifest.readme) ? manifest.readme : 'README.md';
  const enReadmePath = join(dirPath, enReadmeRel);
  const hasLocalEnReadme = existsSync(enReadmePath);
  const hasRemoteEnReadme = isHttpUrl(market.readmeUrl);

  if (!hasLocalEnReadme && !hasRemoteEnReadme) {
    errors.push(`${dirName}: English README is required (place README.md or set market.readmeUrl)`);
  } else if (hasLocalEnReadme) {
    const rawEn = readFileSync(enReadmePath, 'utf8');
    const plainEn = stripMarkdownCode(rawEn).trim();
    if (!EN_WORD_RE.test(plainEn)) {
      errors.push(`${dirName}: ${enReadmeRel} must contain English documentation text`);
    } else {
      const cjkMatches = plainEn.match(CJK_RE)?.length ?? 0;
      const enLetters = plainEn.match(/[A-Za-z]/g)?.length ?? 0;
      if (cjkMatches > 0 && cjkMatches * 3 > enLetters) {
        errors.push(`${dirName}: ${enReadmeRel} appears to contain primarily Chinese text; split Chinese docs into README.zh-CN.md`);
      }
    }
  }

  const zhReadmeRel = i18nZhReadmeRel && isSafeRelPath(i18nZhReadmeRel) ? i18nZhReadmeRel : 'README.zh-CN.md';
  const zhReadmePath = join(dirPath, zhReadmeRel);
  const hasLocalZhReadme = existsSync(zhReadmePath);
  const hasRemoteZhReadme = isHttpUrl(market.readmeI18n?.['zh-CN'] ?? market.readmeI18n?.zh);

  if (!hasLocalZhReadme && !hasRemoteZhReadme) {
    errors.push(`${dirName}: Chinese README is required (place README.zh-CN.md or set market.readmeI18n['zh-CN'])`);
  } else if (hasLocalZhReadme) {
    const rawZh = readFileSync(zhReadmePath, 'utf8');
    const plainZh = stripMarkdownCode(rawZh).trim();
    if (!/[\u4e00-\u9fff]/.test(plainZh)) {
      errors.push(`${dirName}: ${zhReadmeRel} must contain Chinese documentation text`);
    }
  }

  return { manifest, market, errors, warnings };
}

if (import.meta.main) {
  const root = process.cwd();
  const pluginRoot = join(root, 'plugin');
  if (!existsSync(pluginRoot)) {
    console.log('No plugin/ directory found, validation skipped');
    process.exit(0);
  }
  const dirs = readdirSync(pluginRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const allErrors: string[] = [];
  const allWarnings: string[] = [];
  for (const dirName of dirs) {
    const { errors, warnings } = validatePluginDir(join(pluginRoot, dirName), dirName);
    allErrors.push(...errors);
    allWarnings.push(...warnings);
  }

  for (const w of allWarnings) console.warn(`WARN: ${w}`);
  if (allErrors.length > 0) {
    for (const err of allErrors) console.error(`ERROR: ${err}`);
    process.exit(1);
  }
  console.log(`Validated ${dirs.length} plugin(s) successfully`);
}

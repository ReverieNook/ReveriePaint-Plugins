/**
 * 校验 plugin/<id>/ 下的 manifest.json 与 market.json 格式及政策合规性
 * 运行：bun scripts/validate_plugins.ts
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const PLUGIN_ID_RE = /^[a-z0-9][a-z0-9._-]{2,127}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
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

export function validatePluginDir(dirPath: string, dirName: string): { manifest: ManifestJson; market: MarketJson; errors: string[] } {
  const errors: string[] = [];
  const manifestPath = join(dirPath, 'manifest.json');
  const marketPath = join(dirPath, 'market.json');

  if (!existsSync(manifestPath)) {
    return { manifest: {} as ManifestJson, market: {} as MarketJson, errors: [`${dirName}: missing manifest.json`] };
  }
  if (!existsSync(marketPath)) {
    return { manifest: {} as ManifestJson, market: {} as MarketJson, errors: [`${dirName}: missing market.json`] };
  }

  let manifest: ManifestJson;
  let market: MarketJson;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as ManifestJson;
  } catch (e) {
    return { manifest: {} as ManifestJson, market: {} as MarketJson, errors: [`${dirName}: invalid manifest.json (${String(e)})`] };
  }
  try {
    market = JSON.parse(readFileSync(marketPath, 'utf8')) as MarketJson;
  } catch (e) {
    return { manifest: {} as ManifestJson, market: {} as MarketJson, errors: [`${dirName}: invalid market.json (${String(e)})`] };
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

  // Policy alignment (docs/plugin/PLUGIN-POLICY.md):
  // - resource_pack: open-source license & repository optional
  // - executable plugins (script_js / filter_shader / pixel_wasm):
  //   either open-source with repository + license, or reviewed: true for closed/commercial plugins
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

  // Optional local relative files if present in index dir
  if (manifest.i18n) {
    for (const [loc, rel] of Object.entries(manifest.i18n)) {
      if (!isSafeRelPath(rel)) {
        errors.push(`${dirName}: unsafe i18n path '${rel}' for locale '${loc}'`);
      }
    }
  }

  return { manifest, market, errors };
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
  for (const dirName of dirs) {
    const { errors } = validatePluginDir(join(pluginRoot, dirName), dirName);
    allErrors.push(...errors);
  }

  if (allErrors.length > 0) {
    for (const err of allErrors) console.error(`ERROR: ${err}`);
    process.exit(1);
  }
  console.log(`Validated ${dirs.length} plugin(s) successfully`);
}

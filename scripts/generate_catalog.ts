/**
 * 生成插件市场清单 index.json 与 README.md 插件索引表格
 * 遍历 plugin/<id>/ 下的 manifest.json + market.json (+ 可选 i18n/*.json, icon.png, preview.png, README*.md)
 * 运行：bun scripts/generate_catalog.ts
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { validatePluginDir } from './validate_plugins.ts';

const root = process.cwd();
const pluginRoot = join(root, 'plugin');
const base = 'https://reverienook.github.io/ReveriePaint-Plugins';
const gh = 'https://github.com/ReverieNook/ReveriePaint-Plugins/tree/main';

interface CatalogPlugin {
  id: string;
  name: string;
  nameI18n: Record<string, string>;
  version: string;
  minAppVersion: string;
  maxAppVersion: string | null;
  apiVersion: number;
  type: string;
  author: string;
  description: string;
  descriptionI18n: Record<string, string>;
  license: string;
  homepage: string;
  repository: string;
  category: string;
  tags: string[];
  permissions: string[];
  reviewed: boolean;
  manifestUrl: string;
  downloadUrl: string;
  iconUrl?: string;
  previewUrl?: string;
  pageUrl: string;
  readmeUrl?: string;
  readmeI18n: Record<string, string>;
}

const dirs = existsSync(pluginRoot)
  ? readdirSync(pluginRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort()
  : [];

const allErrors: string[] = [];
const plugins: CatalogPlugin[] = [];

for (const dirName of dirs) {
  const dirPath = join(pluginRoot, dirName);
  const { manifest, market, errors } = validatePluginDir(dirPath, dirName);
  if (errors.length > 0) {
    allErrors.push(...errors);
    continue;
  }

  const nameI18n: Record<string, string> = { ...(market.nameI18n ?? {}) };
  const descriptionI18n: Record<string, string> = { ...(market.descriptionI18n ?? {}) };
  const readmeI18n: Record<string, string> = { ...(market.readmeI18n ?? {}) };

  // 自动读取索引目录内随附的 i18n/<locale>.json 与本地化 README
  if (manifest.i18n) {
    for (const [locale, rel] of Object.entries(manifest.i18n)) {
      const i18nFile = join(dirPath, rel);
      if (!existsSync(i18nFile)) continue;
      try {
        const obj = JSON.parse(readFileSync(i18nFile, 'utf8')) as {
          name?: string;
          description?: string;
          readme?: string;
        };
        if (obj.name && !nameI18n[locale]) nameI18n[locale] = obj.name;
        if (obj.description && !descriptionI18n[locale]) descriptionI18n[locale] = obj.description;
        if (obj.readme && !readmeI18n[locale] && existsSync(join(dirPath, obj.readme))) {
          readmeI18n[locale] = `${base}/plugin/${manifest.id}/${obj.readme}`;
        }
      } catch {
        // Ignore malformed optional i18n file during catalog aggregation
      }
    }
  }

  const localIconRel = manifest.icon && existsSync(join(dirPath, manifest.icon))
    ? manifest.icon
    : existsSync(join(dirPath, 'icon.png'))
      ? 'icon.png'
      : undefined;
  const iconUrl = market.iconUrl || (localIconRel ? `${base}/plugin/${manifest.id}/${localIconRel}` : undefined);

  const previewUrl = market.previewUrl || (existsSync(join(dirPath, 'preview.png')) ? `${base}/plugin/${manifest.id}/preview.png` : undefined);

  const localReadmeRel = manifest.readme && existsSync(join(dirPath, manifest.readme))
    ? manifest.readme
    : existsSync(join(dirPath, 'README.md'))
      ? 'README.md'
      : undefined;
  const readmeUrl = market.readmeUrl || (localReadmeRel ? `${base}/plugin/${manifest.id}/${localReadmeRel}` : undefined);

  // 自动探测同目录多语言 README（即使未配置 i18n/<locale>.json 也可自动映射）
  for (const [locale, filename] of [
    ['zh-CN', 'README.zh-CN.md'],
    ['zh-TW', 'README.zh-TW.md'],
    ['ja', 'README.ja.md'],
  ] as const) {
    if (!readmeI18n[locale] && existsSync(join(dirPath, filename))) {
      readmeI18n[locale] = `${base}/plugin/${manifest.id}/${filename}`;
    }
  }

  plugins.push({
    id: manifest.id,
    name: manifest.name,
    nameI18n,
    version: manifest.version,
    minAppVersion: manifest.minAppVersion,
    maxAppVersion: manifest.maxAppVersion ?? null,
    apiVersion: manifest.apiVersion ?? 1,
    type: manifest.type,
    author: manifest.author ?? '',
    description: manifest.description ?? '',
    descriptionI18n,
    license: (market.license ?? manifest.license ?? '').trim(),
    homepage: (market.homepage ?? manifest.homepage ?? '').trim(),
    repository: (market.repository ?? '').trim(),
    category: manifest.category ?? '',
    tags: Array.isArray(manifest.tags) ? [...new Set(manifest.tags)] : [],
    permissions: Array.isArray(manifest.permissions) ? manifest.permissions : [],
    reviewed: market.reviewed ?? true,
    manifestUrl: `${base}/plugin/${manifest.id}/manifest.json`,
    downloadUrl: market.downloadUrl.trim(),
    ...(iconUrl ? { iconUrl } : {}),
    ...(previewUrl ? { previewUrl } : {}),
    pageUrl: `${gh}/plugin/${manifest.id}`,
    ...(readmeUrl ? { readmeUrl } : {}),
    readmeI18n,
  });
}

if (allErrors.length > 0) {
  for (const err of allErrors) console.error(`ERROR: ${err}`);
  process.exit(1);
}

const indexPath = join(root, 'index.json');
let updatedAt = new Date().toISOString();
if (existsSync(indexPath)) {
  try {
    const prev = JSON.parse(readFileSync(indexPath, 'utf8')) as { updatedAt?: string; plugins?: unknown };
    if (prev.updatedAt && JSON.stringify(prev.plugins) === JSON.stringify(plugins)) {
      updatedAt = prev.updatedAt;
    }
  } catch {
    // Regenerate updatedAt if previous index.json cannot be parsed
  }
}

const catalog = {
  name: 'ReveriePaint Plugins',
  description: 'ReveriePaint 官方插件市场索引目录',
  updatedAt,
  plugins,
};

writeFileSync(indexPath, JSON.stringify(catalog, null, 2) + '\n');

function buildRows(lang: 'en' | 'zh'): string {
  if (!plugins.length) return '| — | — | — | — | — | — | — |';
  return plugins
    .map((p) => {
      const name = lang === 'zh' ? (p.nameI18n['zh-CN'] || p.nameI18n.zh || p.name) : p.name;
      return `| [${name}](${p.pageUrl}) | [\`${p.id}\`](${p.pageUrl}) | ${p.type} | ${p.version} | ${p.author || '—'} | ${p.permissions.length ? p.permissions.join(', ') : '—'} | [.revplugin](${p.downloadUrl}) |`;
    })
    .join('\n');
}

const readmeEn = `# ReveriePaint Plugins

<!-- Generated by scripts/generate_catalog.ts Do not edit manually -->

English | [简体中文](README.zh-CN.md)

Official plugin marketplace index for ReveriePaint (index-only: \`index.json\` is hosted on GitHub Pages and \`.revplugin\` release packages live in each plugin repository's GitHub Releases)

## Repository layout

\`\`\`text
/
├── index.json                 # Auto-generated marketplace index
├── template/                  # Plugin submission template (manifest.json + market.json)
├── scripts/
│   ├── validate_plugins.ts    # PR format and policy validation
│   └── generate_catalog.ts    # Catalog index and README generator
└── plugin/
    └── <plugin-id>/
        ├── manifest.json      # Manifest matching the one inside the .revplugin package
        ├── market.json        # Marketplace fields (downloadUrl / repository / i18n, etc)
        ├── icon.png           # Optional: plugin icon
        ├── preview.png        # Optional: preview banner (640x360 recommended)
        ├── i18n/              # Optional: localization overrides
        ├── README.md          # Optional: English plugin docs
        └── README.zh-CN.md    # Optional: Chinese plugin docs
\`\`\`

## Plugins

| Name | ID | Type | Version | Author | Permissions | Download |
| --- | --- | --- | --- | --- | --- | --- |
${buildRows('en')}

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [PLUGIN-POLICY.md](PLUGIN-POLICY.md) before submitting a plugin

## Local validation and generation

\`\`\`bash
bun scripts/validate_plugins.ts
bun scripts/generate_catalog.ts
\`\`\`
`;

const readmeZh = `# ReveriePaint Plugins

<!-- Generated by scripts/generate_catalog.ts Do not edit manually -->

[English](README.md) | 简体中文

ReveriePaint 官方插件市场索引仓库（纯索引模式：\`index.json\` 由 GitHub Pages 托管，\`.revplugin\` 发布包托管在各插件开发者仓库的 Release 中）

## 仓库结构

\`\`\`text
/
├── index.json                 # 自动生成的插件市场主索引
├── template/                  # 新插件提交模板（manifest.json + market.json）
├── scripts/
│   ├── validate_plugins.ts    # PR 格式与合规校验脚本
│   └── generate_catalog.ts    # 清单与索引表生成脚本
└── plugin/
    └── <plugin-id>/
        ├── manifest.json      # 与 .revplugin 包内原样一致的清单
        ├── market.json        # 市场扩展字段（downloadUrl / repository / i18n 等）
        ├── icon.png           # 可选：插件图标
        ├── preview.png        # 可选：预览封面图（建议 640x360）
        ├── i18n/              # 可选：本地化覆盖 JSON
        ├── README.md          # 可选：英文插件说明
        └── README.zh-CN.md    # 可选：中文插件说明
\`\`\`

## 当前收录插件

| 名称 | ID | 类型 | 版本 | 作者 | 权限 | 下载 |
| --- | --- | --- | --- | --- | --- | --- |
${buildRows('zh')}

## 提交插件

请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [PLUGIN-POLICY.md](PLUGIN-POLICY.md)

## 本地校验与生成

\`\`\`bash
bun scripts/validate_plugins.ts
bun scripts/generate_catalog.ts
\`\`\`
`;

writeFileSync(join(root, 'README.md'), readmeEn);
writeFileSync(join(root, 'README.zh-CN.md'), readmeZh);
console.log(`Generated catalog: ${plugins.length} plugin(s) -> index.json + README.md + README.zh-CN.md`);

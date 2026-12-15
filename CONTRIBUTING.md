# 贡献插件到 ReveriePaint 插件市场

欢迎向 **ReveriePaint Plugins** 提交你的 `.revplugin` 插件索引

## 提交流程（纯索引模式）

本仓库仅托管插件索引元数据，`.revplugin` 安装包请发布在你自己的代码仓库 GitHub Release（或其他可公开直链下载的 HTTPS 地址）中

1. 参考 `template/`，在 `plugin/<插件ID>/` 下创建目录（目录名必须与 `manifest.json` 的 `id` 完全一致，例如 `top.lanrhyme.countdown`）
2. 放入与 `.revplugin` 包内原样一致的 `manifest.json`
3. 编写 `market.json`（完整字段见下文）
4. **必须拆分中英文说明文档**：放入英文默认 `README.md` 与中文 `README.zh-CN.md`（或在 `market.json` 同时提供外链 `readmeUrl` 与 `readmeI18n["zh-CN"]`）
5. 可选放置本地化文件 `i18n/zh-CN.json`、插件图标 `icon.png`（透明底单色模板图标会自动跟随客户端主题色）与预览图 `preview.png`（建议 `640x360`）
6. 本地运行校验（需安装 Bun）：
   ```bash
   bun scripts/validate_plugins.ts
   ```
7. 提交 Pull Request 到 `main`，CI 通过后经人工审核合并，合并后会自动更新 `index.json` 并发布至 GitHub Pages

## `market.json` 字段说明

```json
{
  "downloadUrl": "https://github.com/yourname/your-plugin/releases/download/v1.0.0/org.example.myplugin.revplugin",
  "repository": "https://github.com/yourname/your-plugin",
  "homepage": "https://github.com/yourname/your-plugin",
  "license": "GPL-3.0-or-later",
  "nameI18n": {
    "zh-CN": "示例插件"
  },
  "descriptionI18n": {
    "zh-CN": "示例插件简介"
  }
}
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `downloadUrl` | 是 | `.revplugin` 压缩包的直链下载地址（支持版本固定链接或 `releases/latest/download/...`） |
| `repository` | 代码插件必填 | 开源代码仓库地址（`resource_pack` 纯创意资源包可省略；闭源/商业插件见 [PLUGIN-POLICY.md](PLUGIN-POLICY.md)） |
| `homepage` | 否 | 覆盖 `manifest.json` 的项目主页 |
| `license` | 代码插件必填 | SPDX 许可标识（如 `MIT`、`Apache-2.0`、`GPL-3.0-or-later`） |
| `reviewed` | 否 | 闭源/商业插件经官方审查后由维护者标记为 `true` |
| `nameI18n` | 否 | 各语言展示名称（建议至少补充 `zh-CN`；若同目录已提供 `i18n/zh-CN.json` 也会自动提取） |
| `descriptionI18n` | 否 | 各语言展示简介（建议至少补充 `zh-CN`；若同目录已提供 `i18n/zh-CN.json` 也会自动提取） |
| `iconUrl` | 否 | 外部图标 URL（若同目录已放 `icon.png` 则自动引用 Pages 地址） |
| `previewUrl` | 否 | 外部预览图 URL（若同目录已放 `preview.png` 则自动引用 Pages 地址） |
| `readmeUrl` | 否 | 外部英文说明文档 URL（若同目录已放 `README.md` 则自动引用 Pages 地址） |
| `readmeI18n` | 否 | 多语言 README 地址映射（若同目录已放 `README.zh-CN.md` 会自动映射为 `readmeI18n["zh-CN"]`） |

## 准入要求

- **名称规范**：`manifest.json` 的 `name` 尽量使用英文或中英混合（PR CI 强制校验必须包含至少一个英文字母 `[A-Za-z]`），纯中文译名请写在 `i18n/zh-CN.json` 或 `market.json` 的 `nameI18n["zh-CN"]` 中
- **双语文档拆分**：必须同时提供英文 `README.md` 与中文 `README.zh-CN.md`（或外链 `readmeUrl` + `readmeI18n["zh-CN"]`），不得将中英文混写在同一份文件或仅提供单一语言
- **默认简介**：`manifest.json` 的 `description` 必填（建议使用英文，中文简介通过 `i18n/zh-CN.json` 或 `descriptionI18n["zh-CN"]` 提供）
- **基础格式与权限**：`id` 使用反向域名格式，`version` 与 `minAppVersion` 使用 Semver；权限声明最小化且与插件实际行为一致
- **开源政策**：代码插件（`script_js` / `filter_shader` / `pixel_wasm`）默认需开源并填写 `repository` 与 `license`，纯创意资源包（`resource_pack`）不限制开源协议且可不填 `repository`
- 更新版本时，同步提升 `manifest.json` 的 `version` 并更新 `market.json` 的 `downloadUrl`（若使用版本固定链接）

# ReveriePaint 插件市场许可与合规政策

本文档与 ReveriePaint 主仓库 [PLUGIN-POLICY.md](https://github.com/LanRhyme/ReveriePaint/blob/main/docs/plugin/PLUGIN-POLICY.md) 保持一致，规定官方插件市场 `ReverieNook/ReveriePaint-Plugins` 的收录准入条件与安全红线

## 1 许可政策与插件例外

ReveriePaint 主程序源码遵循 **GNU General Public License v3.0 or later**，并附带 **ReveriePaint Plugin Exception v1.0**

- **代码插件**（`script_js`、`filter_shader`、`pixel_wasm`）：通过官方沙盒接口编写的独立非商业插件不受 GPLv3 传染限制；上架官方市场默认要求源码公开、采用自由/开源许可证（如 `GPL-3.0-or-later`、`MIT`、`Apache-2.0` 等）并在 `market.json` 中填写 `repository`
- **商业化或闭源代码插件**：涉及付费销售、订阅或闭源分发的代码插件，须先取得 ReveriePaint 版权方书面授权并通过官方安全与合规审查（由维护者在 `market.json` 中标记 `reviewed: true`）
- **纯创意资源包**（`resource_pack`）：仅包含笔刷预设、色板、渐变、图案等非可执行创意数据，不受 GPLv3 传染约束，也不受商业授权与开源仓库要求限制，可自由选择许可协议并在 `market.json` 中省略 `repository`

## 2 元信息、命名与双语文档规范

- **名称规范**：`manifest.json` 的 `name` 尽量使用英文或中英混合（PR CI 强制校验至少包含一个英文字母 `[A-Za-z]`），纯中文名称应通过 `i18n/zh-CN.json` 或 `market.json` 的 `nameI18n["zh-CN"]` 提供
- **默认简介与本地化**：`manifest.json` 的 `description` 必填且建议使用英文，同时建议通过 `i18n/zh-CN.json` 或 `descriptionI18n["zh-CN"]` 提供简体中文简介
- **双语 README 拆分**：提交至市场的插件必须分别提供英文 `README.md` 与中文 `README.zh-CN.md`（或在 `market.json` 同时提供 `readmeUrl` 与 `readmeI18n["zh-CN"]`），不可仅提供单语文档

## 3 安全与隐私红线

- **权限最小化**：`manifest.json` 必须如实声明 `permissions`，禁止申请未实际使用的敏感或高危权限
- **网络与隐私透明**：使用 `network` 或 `file_io` 权限的插件必须在 `README` 中明确说明用途，严禁静默采集或上传用户画作、路径与隐私数据
- **沙盒与隔离边界**：禁止利用任何漏洞绕过 `store.*`、`workspace.*`、`PluginPathGuard` 或宿主安全策略，严禁干扰绘画热路径稳定性
- **禁止恶意代码**：严禁包含挖矿、后门、恶意破坏工程数据或未经授权的远程控制逻辑

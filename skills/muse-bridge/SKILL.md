---
name: muse-bridge
description: 与 Meta Muse 双向同步。写完 <DIGEST_DIR>/YYYY-MM-DD.md（或同一天第2期起的 YYYY-MM-DD-N.md）后生成 Muse「每日精选 · 拍板」空间用的 feed；选品前把 Muse 写回的拍板结果并入 <DIGEST_DIR>/muse-history.json 并参考。也提供本地 MCP server 供 Muse Code 等客户端调用。
---

# muse-bridge（每日精选助手 / 你自己用）

工具都在 `skills/muse-bridge/muse-digest-mcp.mjs`（Node 单文件，零依赖，Node 18+ 即可）。

> 数据目录 `<DIGEST_DIR>` 的指定方式（优先级从高到低）：命令行 `--root <dir>` → 环境变量 `DIGEST_ROOT`（旧名 `GITHUB_DIGEST_ROOT` 也认）→ 默认用仓库自带的示例 `examples/sample-digest`。
> 下文命令里的 `$M` 指 `node skills/muse-bridge/muse-digest-mcp.mjs`（Windows 下也可以写成 `node "C:\...\skills\muse-bridge\muse-digest-mcp.mjs"`）。

## 每日流程里加两步

1. **写完一期精选后**（已经追加进 `已推荐.md` 之后）：
   `node skills/muse-bridge/muse-digest-mcp.mjs feed`
   → 默认取最新一期（最新日期；同一天多期时取期号最大的，比如 `2026-01-15-2`），生成 `feed/latest.json` / `feed/latest.md`（Muse 的定时任务会读它）。
   想单独生成某一期：`… feed 2026-01-15-2`（→ `feed/2026-01-15-2.json`，latest.* 也变成这一期）；`… feed 2026-01-15` 是当天第1期。
2. **开始选品前**：
   `node skills/muse-bridge/muse-digest-mcp.mjs sync`
   → 把 Muse 写进 `inbox/muse-decisions.json` 的拍板结果并入 `<DIGEST_DIR>/muse-history.json`（没有新文件时会直接说没有，安全）。
   然后 `sync --status` 或 `call get_muse_history '{}'` 看结果：
   - `adopted`（已采纳）：主人已经采纳进 Muse 的记忆/技能，后续可多找同类；
   - `kept`（已保留）：还没定，过几天可以再考虑（不要当天重复推）；
   - `skipped`（已跳过）：主人不感兴趣，同类话题降温。

## 同一天多期（2026-01-15 第1期 + 第2期 + …）

- 文件：`2026-01-15.md` = 当天第1期；`2026-01-15-2.md` = 同一天第2期（`-3` 第3期…，N≥2）。
- feed 里 `date` 都是 `2026-01-15`（Muse 现有技能据此放进同一天的「每日精选 · 拍板」页面，按 `url` 去重：新 url 新增、旧 url 只更新文字）；`issue` / `issue_label`（`第2期`）和 `title`（`GitHub 每日精选 · 2026-01-15（第2期）`）标明期号；每条 `id` 带期号前缀（`2026-01-15-2-<repo>`），不会和第1期重复；`item_count` 仍是这一期的 5 条。
- `list_digests` 列出每一期；`get_digest('2026-01-15')` 返回第1期，`get_digest('2026-01-15-2')` 返回第2期，省略 date 返回最新一期。
- `sync` 仍把同一天多期的拍板结果归并到 `muse-history.json` 的同一个日期 `2026-01-15` 下；匹配条目时在这一天的所有期里按 `repo`/`url` 找（第1期已采纳的记录不动）。
- 正文两种排版都认：旧版 `## 1. Owner / Repo` + `**是什么（人话）**`；新版 `1️⃣ owner/repo` + `📌 是什么（人话）` / `✨ 为什么值得看` / `🛠 怎么用` / `🔗 链接`。

## 约束

- 只读 `<DIGEST_DIR>` 里的 `YYYY-MM-DD.md`、`YYYY-MM-DD-N.md`（N≥2）、`已推荐.md`；只写 `muse-history.json`（sync）。
- 不索要、不保存任何人的 Muse 密码 / cookie；Muse 云端数据只通过你手动配置好的 Muse 技能回写本机文件。
- MCP 工具：`list_digests` `get_digest` `list_recommended` `search_recommended` `get_muse_history` `get_feed`；自检 `node … selftest`。
- 接入步骤、调研结论、排期建议见同目录 `README.md`；给 Muse 的提示词在 `muse-skill/导入提示词.md`。

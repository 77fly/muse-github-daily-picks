# muse-bridge（进阶 · 可选）：让 Muse 读写你本机的每日精选文件

> **先看这里**：按 README 的三步用 Muse 云端搜索就够了，**不需要**看这一页。
> 这一页是给「想用自己的本机文件当数据源 / 自己挑每天 5 条」的人看的，不装完全不影响主线。

`skills/muse-bridge/` 里是一个零依赖的 Node 单文件脚本 `muse-digest-mcp.mjs`（Node 18+ 就能跑），
它做两件事：

1. **feed**：读你本机的每日精选 `YYYY-MM-DD.md`（同一天第 2 期起是 `YYYY-MM-DD-2.md`…），生成 `feed/latest.json` 和 `feed/latest.md`。
2. **sync**：把 Muse 写回 `inbox/muse-decisions.json` 的拍板结果（采纳 / 先保留 / 跳过）合并进 `muse-history.json`。

它还是一个本地 **MCP server**（stdio 或 `127.0.0.1` HTTP），支持 MCP 的客户端（如 Muse Code）可以直接调用里面的工具。

---

## 1. 原理：Muse 云端怎么读到你这台电脑上的文件？

调研结论（**社区实践总结，非官方文档**；以你 Muse 应用里的官方帮助中心为准，出处见文末）：

- Muse 桌面应用的本体跑在云端 VM 上，**自定义连接器 / MCP 只能连公网可达的地址，连不到 `127.0.0.1`**；
  Muse 的 Space 应用数据也在云端，**外部没有可直接写的 API**，只有 Muse 自己（对话 / 技能 / 定时任务 / Space 的 actions）能往里写。
- 但官方 Windows 应用自带「本机节点」：允许「文件访问 / File system access」之后，**Muse 云端可以用文件工具直接读写这台电脑上的文件**
  （`files.list / files.read / files.search / files.write / files.edit / files.mkdir ...`）。
- 所以最稳的本机通道是 **「本机文件 + Muse 技能 / 定时任务」**，不需要公网隧道，也不上传任何东西：

```text
你的电脑                                              Muse 云端
─────────────────────────────────────────────        ─────────────────────────────
<DIGEST_DIR>\YYYY-MM-DD.md  ──feed──▶  feed/latest.json
                                           │  （Muse 用本机文件工具 files.read 读取）
                                           ▼
                                    「每日精选 · 拍板」空间（5 张卡片）
                                           │  你在空间里点 采纳 / 先保留 / 跳过
                                           ▼
muse-history.json  ◀──sync──  inbox/muse-decisions.json  ◀──（Muse 用 files.write 写回）
```

| 方向 | 通道 | 落点 |
|---|---|---|
| 本机 → Muse 空间 | `muse-digest-mcp.mjs feed` 生成 `feed/latest.json` → Muse 用本机文件工具读取 → 写入 Muse 空间 | `feed/` |
| Muse 拍板 → 本机 | Muse 用本机文件工具把拍板结果写进 `inbox/muse-decisions.json` → `muse-digest-mcp.mjs sync` 合并 | `<DIGEST_DIR>/muse-history.json` |

> 为什么不让脚本直接连 Muse 云端？有些第三方 CLI 需要浏览器登录态拿会话 cookie 才能读云端数据——本方案**不索要、不保存任何密码或 cookie**，所以不走那条路。

---

## 2. 目录与文件格式

```text
skills/muse-bridge/
├─ muse-digest-mcp.mjs    MCP server（stdio / 127.0.0.1 HTTP）+ CLI（feed / sync / call / selftest）
├─ SKILL.md               给「每日精选助手」自己的用法（每天跑 feed / sync）
├─ README.md              本文件（同 docs/muse-bridge.md）
├─ muse-skill/
│   ├─ 导入提示词.md      复制到 Muse 聊天里发的 3 段提示词（导入 / 定时 / 拍板回写）
│   └─ SKILL.md           同样的规则写成 Muse 自定义技能文件（可选）
├─ feed/                  feed 命令生成的输出（已 gitignore）
└─ inbox/                 Muse 写回拍板结果的地方（muse-decisions.json；处理完归档到 processed/）
```

数据目录约定：

- `<DIGEST_DIR>`：放每日精选的文件夹，里面是 `YYYY-MM-DD.md`、`YYYY-MM-DD-N.md`（N≥2）和 `已推荐.md`。
  用 `--root <dir>` 或环境变量 `DIGEST_ROOT` 指定；都不给时默认用仓库自带的示例 `examples/sample-digest`。
- `<MUSE_BRIDGE_DIR>`：正式使用时建议把 `skills/muse-bridge` 复制一份到 `<DIGEST_DIR>` 旁边（比如 `<DIGEST_DIR>\bridge\`），
  Muse 提示词里要填的真实路径就是它。

**每日精选文件**两种排版都能解析（示例在 `examples/sample-digest/`）：

- 旧版：`## 1. owner / repo` + `**是什么（人话）**` / `**为什么值得看**` / `**怎么用**` / `**链接**`
- 新版：`1️⃣ owner/repo` + `📌 是什么（人话）` / `✨ 为什么值得看` / `🛠 怎么用` / `🔗 链接`

**同一天多期**：`2026-01-15.md` = 当天第 1 期，`2026-01-15-2.md` = 同一天第 2 期（`-3` 第 3 期…）。
两期的 `date` 都是 `2026-01-15`，期号看 `issue` / `issue_label`（`第2期`）和 `title`（`GitHub 每日精选 · 2026-01-15（第2期）`）；
feed 里每条 `id` 带期号前缀（`2026-01-15-2-<repo>`），不会和第 1 期撞。

**feed 示例**（完整见 `examples/feed/latest.json`）：

```json
{
  "schema": "github-digest-muse-feed/v1",
  "date": "2026-01-15",
  "issue": 2,
  "issue_label": "第2期",
  "issue_key": "2026-01-15-2",
  "title": "GitHub 每日精选 · 2026-01-15（第2期）",
  "source_file": "2026-01-15-2.md",
  "item_count": 5,
  "items": [
    {
      "id": "2026-01-15-2-demo-org-scene-craft",
      "rank": 1,
      "repo": "demo-org/scene-craft",
      "url": "https://github.com/demo-org/scene-craft",
      "category": "3D 建模 & Blender",
      "score": null,
      "what": "…", "why": "…", "how": "…",
      "decision": null,
      "decision_label": null
    }
  ]
}
```

**muse-decisions 示例**（Muse 写回 inbox 的内容，完整见 `examples/muse-decisions.json`）：

```json
{
  "date": "2026-01-15",
  "exported_at": "2026-01-16T08:00:00+08:00",
  "items": [
    {"repo": "demo-org/awesome-agent", "url": "https://github.com/demo-org/awesome-agent",
     "score": 91, "decision": "adopted", "decided_at": "2026-01-16T07:50:00+08:00"}
  ]
}
```

`decision` 只能是 `adopted`（已采纳）/ `kept`（已保留）/ `skipped`（已跳过）；`sync` 也认中文（已采纳 / 采纳 / 先保留 / 保留 / 跳过）和 `{"exports":[…]}`、数组等写法。

**合并后的`muse-history.json`**（示例见 `examples/muse-history.example.json`）：

```json
{"schema": "github-digest-muse-history/v1", "updated_at": "…",
 "days": [{"date": "2026-01-15", "items": [
   {"repo": "demo-org/awesome-agent", "url": "https://github.com/demo-org/awesome-agent",
    "title": "demo-org / awesome-agent", "rank": 1, "category": "AI Agent",
    "score": 91, "decision": "adopted", "decided_at": "…", "label": "已采纳"}]}]}
```

---

## 3. 命令行

```powershell
# 在仓库根目录试跑（默认用 examples/sample-digest 示例数据，不会动你的真实数据）
node skills\muse-bridge\muse-digest-mcp.mjs selftest     # 自检：解析 + CLI feed + MCP stdio + 127.0.0.1 HTTP 端到端
node skills\muse-bridge\muse-digest-mcp.mjs feed          # 用最新一期生成 feed/latest.json/.md
node skills\muse-bridge\muse-digest-mcp.mjs feed 2026-01-15-2   # 单独生成某一期：feed/2026-01-15-2.json + latest.*
node skills\muse-bridge\muse-digest-mcp.mjs feed 2026-01-15     # 第1期：feed/2026-01-15.json（纯日期 = 当天第1期）

# 正式使用：指定你自己的数据目录
$m = 'C:\path\to\muse-bridge\muse-digest-mcp.mjs'
$env:DIGEST_ROOT = 'D:\GitHubPicks'                       # 或者每条命令都加 --root D:\GitHubPicks
node $m sync                # inbox → <DIGEST_DIR>/muse-history.json（处理完归档到 inbox/processed/）
node $m sync --status       # 看 muse-history.json 里各状态计数
node $m sync --init         # 不存在时建空骨架
node $m sync --from examples\muse-decisions.json   # 直接合并某个拍板文件（不移动文件）
node $m call get_digest '{"date":"2026-01-15-2"}'  # 第2期；{"date":"2026-01-15"} 是第1期；{} 是最新一期
node $m                     # MCP server（stdio）
node $m --http 127.0.0.1:8765   # MCP server（本地 HTTP：POST /mcp，GET /health /digest?date= /digests /recommended /muse-history）
```

通用参数：`--root <dir>`（数据目录，默认 env `DIGEST_ROOT` → `examples/sample-digest`）、`--feed-dir <dir>`（默认 `./feed`）、`--inbox-dir <dir>`（默认 `./inbox`）。
环境变量：`DIGEST_ROOT`、`MUSE_BRIDGE_FEED_DIR`、`MUSE_BRIDGE_INBOX_DIR`。

本地试玩 `sync`（复制示例到临时目录再跑，不会弄脏仓库）：

```powershell
Copy-Item -Recurse examples\sample-digest $env:TEMP\digest-demo -Force
node skills\muse-bridge\muse-digest-mcp.mjs --root $env:TEMP\digest-demo sync --from examples\muse-decisions.json
node skills\muse-bridge\muse-digest-mcp.mjs --root $env:TEMP\digest-demo sync --status
node skills\muse-bridge\muse-digest-mcp.mjs --root $env:TEMP\digest-demo --feed-dir $env:TEMP\digest-demo\feed feed
```

预期：`adopted: 2, kept: 2, skipped: 1`；再用 `--from` 跑一次同一文件，`changed: 0`（幂等）。

---

## 4. MCP 工具

| 工具 | 参数 | 返回 |
|---|---|---|
| `list_digests` | — | 所有期：`key`、`date`、`issue`/`issue_label`、`title`、条数、每条 `rank/repo/title/url/category` |
| `get_digest` | `date?`（`YYYY-MM-DD` = 当天第1期；`YYYY-MM-DD-N` = 同一天第N期；省略=最新一期） | 5 条全文：`what` / `why` / `how` / `links` / `category` + `key`/`date`/`issue`/`issue_label`/`title` |
| `list_recommended` | `days?`（默认 30；0=全部） | 近 N 天已推荐：`date/repo/url`（来自 `已推荐.md`） |
| `search_recommended` | `query` | 按 owner/repo、链接、日期搜索已推荐 |
| `get_muse_history` | `date?` | 拍板结果（`adopted/kept/skipped` + `score` + `decided_at`）及计数 |
| `get_feed` | `date?`（省略=最新一期） | 给 Muse 空间的 feed 结构（含已有拍板结果） |

`category` 是按标题/正文关键词推出来的分类标签（AI Agent / AI 编程工具 / 3D 建模 & Blender / 效率工具），规则在 `inferCategory()`。
`score` 在 feed 里默认为 `null`，由 Muse 按自己的打分规则给分（或你在 `buildFeed()` 里加分）。

---

## 5. 配置步骤（Muse 桌面应用 + 本机文件）

1. 在你的电脑上准备好 `<DIGEST_DIR>`（按 `examples/sample-digest/` 的格式写 `YYYY-MM-DD.md` 和 `已推荐.md`），
   把 `skills/muse-bridge` 复制到 `<MUSE_BRIDGE_DIR>`（比如 `<DIGEST_DIR>\bridge\`），并装好 Node 18+。
2. 跑一次 `node <MUSE_BRIDGE_DIR>\muse-digest-mcp.mjs --root <DIGEST_DIR> feed`，确认生成了 `feed\latest.json`。
3. 打开 Muse 桌面应用 → 设置（齿轮）→ 权限 / Permissions：确认「文件访问 / File system access」是开的；
   连接器和网络访问设为「每次都询问」。Muse 弹本机文件授权时，**只在它要读你需要的那一个文件（`<MUSE_BRIDGE_DIR>\feed\latest.json`）时点一次「允许此任务」**，
   **不要选「一律允许 / 始终允许」**——Windows 的文件访问权限一旦允许，Muse 就能读改本机文件，**并不能限制到某一个文件夹**；不用了可以在 设置 → 权限 里关掉。
4. 把 `skills\muse-bridge\muse-skill\导入提示词.md` 里的 **第 1 步**整段复制到 Muse 聊天里发送
   （先把里面的 `<MUSE_BRIDGE_DIR>`、`<SPACE_NAME>`、`<DIGEST_DIR>` 换成你的实际路径和空间名）。
   Muse 会读 `feed\latest.json`、把 5 条放进空间，并把这个流程记成技能 `github-digest-bridge`（Meta 的技能由内置提供，若不能存成自定义技能，就把这段当普通指令发，效果一样）。
5. 发 **第 2 步** → 让 Muse 建每天 07:35（或你想要的时间，**用你 Muse 账号的时区**）的定时任务；它会在对话里跟你确认日程，之后在 **Upcoming**（助手头像）里查看/修改，建好后让它报下一次运行时间。
6. 发 **第 3 步** → 以后你在空间里点完「采纳 / 先保留 / 跳过」，Muse 会把结果写进 `inbox\muse-decisions.json`。
   如果空间里的按钮点了没反应（按钮自动写回只是社区经验，没有官方保证）：直接在聊天里对它说「把今天的拍板结果写到 `<MUSE_BRIDGE_DIR>\inbox\muse-decisions.json`」即可。
7. 你自己这边：每写好新的一期就跑一次 `feed`；开始选品前跑一次 `sync`（或读 `get_muse_history`），看上次的拍板结果。

> 如果你的 Muse 空间卡片原本是它自己的技能/定时任务生成的：第 1 步里那句「用你连接我这台 Windows 电脑的文件工具读取 …」就是让它把数据源换成本机 feed；
> 它若反问要改哪个技能/空间，直接告诉它「就是现在生成每日卡片的那个」。

**次选（需要公网隧道，不推荐）**：Muse 自定义连接器只认公网 HTTPS MCP 地址，要把本机 `--http` 通过 Tailscale Funnel / Cloudflare Tunnel 暴露出去，属于对外发布，一般不做。

**其它本地 MCP 客户端（可选）**：支持 stdio 的客户端直接跑 `node muse-digest-mcp.mjs`；支持 streamable HTTP 的客户端用 `--http 127.0.0.1:8765` → `http://127.0.0.1:8765/mcp`。

---

## 6. 自检

```powershell
node skills\muse-bridge\muse-digest-mcp.mjs selftest
```

会依次检查：解析示例精选（含同一天两期）、`list_recommended` / `search_recommended`、CLI `feed` 到临时目录、
MCP stdio 端到端（initialize / tools/list / 6 个工具）、以及 `127.0.0.1` HTTP 端到端，最后一行是 `SELFTEST OK`。

---

## 7. 常见问题

- **默认数据不对？** 检查 `--root` / `DIGEST_ROOT` 是否指向你的 `<DIGEST_DIR>`；不给时默认是仓库里的示例数据。
- **Muse 读不到 feed？** 先在 Muse 里确认「文件访问」权限；`feed` 跑完看 `feed/latest.json` 是否存在；提示词里要用本机真实绝对路径。
- **拍板回写没进来？** 看 `inbox/` 里有没有 `muse-decisions.json`，再跑 `sync --status`；`sync` 对字段名有容错，但跑完请看一眼结果。
- **分数是空的？** `feed` 里 `score` 默认为空，由 Muse 按它原来的打分规则给分；想自己定分可在 `buildFeed()` 里加分。

---

## 来源

> 说明：Muse 的界面和权限说明更新较快，本页的结论来自**社区实践总结（非官方）**，请以你 Muse 应用里的官方帮助中心为准。

- **官方 / 内置帮助**（在 Muse 应用内 → 帮助 / Help center，或 Meta 帮助中心的 Muse 页面）：
  - 「How Muse works with Connectors」（连接器怎么工作）
  - 「How Muse works with skills」（技能由 Meta 内置，不用自己安装）
  - 「How Muse works with your guidance and approval」（权限与审批：Allow once / Allow for this task / Allow for this site / Always allow / Deny）
  - Reminders / Upcoming（定时任务在对话里确认，在 助手头像 → Upcoming 里查看；时间用你账号的时区）
- **社区资料（非官方，仅供了解）**：
  - awesome-muse（Muse 指南 / 工具 / 新闻合集）：https://github.com/cszach/awesome-muse
  - LISA 的 Muse 调研笔记（架构与机制）：https://github.com/oratis/LISA
  - muse-assistant（社区 CLI / MCP，需浏览器登录态——**本方案未用**）：https://github.com/joutvhu/muse-assistant
- **本机实测经验**：官方 Windows 应用允许「文件访问」后，Muse 云端可通过本机文件工具（`files.list / files.read / files.write` 等）读写这台电脑上的文件——这是本仓库「本机 feed + inbox 回写」方案的基础。

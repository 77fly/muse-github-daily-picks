# muse-github-daily-picks

> 每天挑 5 个 GitHub 上好用 / 好看的开源项目，用编程新手也能看懂的中文写成卡片，放进 Muse 的「每日精选 · 拍板」空间；
> 你点「采纳 / 先保留 / 跳过」，它记下你的喜好，以后越推越懂你。

本仓库有**两条路线**，规则（选品话题、新手向文案、排版）是同一套，挑一条照着搭就行：

| | 路线 A · 纯 Muse | 路线 B · Orca 多助手流水线 |
|---|---|---|
| 适合谁 | 只用 Meta Muse、不想装别的东西的朋友 | 已经在用 Orca 的朋友 |
| 谁当总控 | Meta Muse（技能 / 定时任务 / 空间） | Orca 上的「GitHub 情报官」bot + Orca 自动化 |
| 怎么选品 | Muse 自己联网搜索 | 搜索员 Claude 用 `gh` 搜候选 |
| 怎么写文案 | Muse 自己写 | 文案员 agy（Antigravity）写，情报官新手把关 |
| 产出在哪 | 「每日精选 · 拍板」空间的 5 张卡片 | 本机 `<DIGEST_DIR>\YYYY-MM-DD.md` + Gmail 草稿（**默认只建草稿，不自动发**）+ feed 进 Muse 空间 |
| 拍板怎么记 | Muse 记忆（按钮不回写就在聊天里说） | Muse 写回 inbox → `sync` → `muse-history.json` |
| 看哪里 | [`muse/`](muse/) | [`orca/`](orca/) + [`skills/muse-bridge/`](skills/muse-bridge/) |
| 共用规则 | [`docs/选品与文案规范.md`](docs/选品与文案规范.md) | 同左 |

---

## 共用规范（两条路线都遵守）

完整版在 [`docs/选品与文案规范.md`](docs/选品与文案规范.md)，这里是最要紧的几条：

- **话题**：AI Agent、AI 编程工具、3D 建模 & Blender、效率工具 / 开源小工具；5 条尽量覆盖至少 3 个方向。
- **只推真项目**：只推真实存在的公开 GitHub 仓库——打开仓库页面（或 `gh repo view owner/repo`）**从页面上抄 star 数和最近更新日期**；页面打不开、查不到就不写这条，不编造。
- **去重**：近 30 天推过的别再推。
- **参考拍板偏好**：已采纳多找同类、已跳过降温、先保留过几天再看（当天不重复推）。
- **打分**：话题相关 30 + star 热度 25 + 最近更新 20 + 新手好上手 15 + 新鲜度 10 = 100 分；**≥80 才上榜；不够 5 条就如实少放，不凑数**。
- **新手向文案**：读者是编程新手——专业词第一次出现用一句人话解释（Agent、CLI、MCP、star、Docker、npm、token…）；每条固定四块：📌 是什么（人话）/ ✨ 为什么值得看 / 🛠 怎么用 / 🔗 链接；再带日期、标题、分类、分数。
- **排版**：短句 + 分点（每点 1–2 行）、emoji + 序号、块与块之间空一行；**别用 `**加粗**`、`##`、`---` 这类裸 markdown 符号**（Gmail 纯文本 / 卡片里会原样露出）。
- **安装要谨慎**：「怎么用」里可以有照抄的命令，但要提醒读者——不要自己执行安装（先看一遍、自己确认再装）；不要向任何工具提供 token / 登录密码；每次安装前再问一遍自己。AI 不替人执行安装。
- **不推付费 / 闭源**；不确定的就不推。

---

# 路线 A · 纯 Muse 用户

不需要装本地工具，也不需要会写代码：只要会跟 Muse 聊天、复制粘贴提示词。

## 你会得到什么

每天早上（默认 08:00，**用你 Muse 账号的时区**），Muse 的定时任务跑一轮，在「每日精选 · 拍板」空间里放好当天的卡片。每张卡片大概是这个样子（完整示例见 [`examples/sample-digest/`](examples/sample-digest/)）：

```text
1️⃣ demo-org/blender-helper        [3D 建模 & Blender]   分数 90

📌 是什么（人话）
• 一个 Blender 社区开源插件，能把你的 AI 大模型和 Blender 3D 连起来，用说话的方式指挥 AI 建模。

✨ 为什么值得看
• 走的是 MCP（AI 的「万能转接头」），装好以后 AI 就能直接操作 Blender 里的场景。

🛠 怎么用
• 在命令行运行 blender-helper setup，重启 Blender 就能在侧边栏看到插件面板。
• 小提醒：安装命令只是给你照着装的说明——先看一遍、自己确认要装再装；不要向任何工具提供 token / 登录密码；每次安装前再问自己一遍「真的要装吗」。

🔗 链接
https://github.com/demo-org/blender-helper

[ 采纳 ]  [ 先保留 ]  [ 跳过 ]
```

（示例里的 `demo-org/xxx` 都是占位用的虚构仓库，不指向真实项目。）

拍板之后：

- **采纳** → 写进 Muse 的记忆（「主人喜欢这类」），以后同类多找；之后想装可以让 Muse 帮你看安装步骤（只是看步骤、做风险评估，别让它替你装）。
- **先保留** → 记下来，过 2–3 天可以再提醒一次，当天不重复推。
- **跳过** → 记下来，同类话题以后降温。

## 流程图

```mermaid
flowchart TD
    A["每天 08:00（你的时区）· Muse 定时任务"] --> B["Muse 联网搜索 GitHub 热门开源项目"]
    B --> C["打开仓库页核对 star / 最近更新 → 按话题、近30天去重、拍板偏好挑 5 条并打分"]
    C --> D["写成新手向中文卡片：是什么 / 为什么值得看 / 怎么用 / 链接"]
    D --> E["放进「每日精选 · 拍板」空间今天的页面（5 张卡片）"]
    E --> F{"你点：采纳 / 先保留 / 跳过"}
    F -->|采纳| G["记进 Muse 记忆（按钮不回写就在聊天里说）"]
    F -->|先保留| H["记下 · 过几天再看"]
    F -->|跳过| I["记下 · 同类话题降温"]
    G --> J["下次选品参考偏好"]
    H --> J
    I --> J
    J --> A
```

纯文本版：

```text
每天 08:00（Muse 账号时区）定时任务
   │
   ▼
① 先看历史：近 30 天推过什么 + 上次的拍板结果（采纳多找同类 / 跳过降温）
   │
   ▼
② 联网搜 GitHub 热门开源项目 → 打开仓库页核对 star 和最近更新 → 挑、打分（≥80 才上榜；不够 5 条如实少放）
   │
   ▼
③ 写新手向中文卡片（是什么 / 为什么值得看 / 怎么用 / 链接）→ 放进「每日精选 · 拍板」空间
   │
   ▼
④ 你点「采纳 / 先保留 / 跳过」 → 记进记忆、下次选品参考 → 下一期更懂你
```

## 三步开始用

### 第 1 步：把提示词发给 Muse（一次性）

打开 Meta Muse 桌面应用 → 新建对话 → 把 [`muse/首次配置提示词.md`](muse/首次配置提示词.md) 里的 **第 1、2、3 步** 依次复制发送。
它会记住整套规则（能存成 `github-daily-picks` 自定义技能最好）、帮你建一个「每日精选 · 拍板」空间（已有类似页面就用现成的），并立刻按规则跑一遍，把今天这一期放进去。

> **关于「技能」**：Meta 帮助中心说 Muse 的技能由 Meta 内置，**一般不需要（也不能）自己安装技能**。
> 如果 Muse 不让你存成技能，**别纠结**：把同一段当**普通指令**发（每次说「今天来一期 GitHub 精选」+ 贴规则），或让它把规则记进你的偏好 / 记忆里，效果一样。

> **关于权限**：Muse 弹授权时，**只在它要你需要的那个文件 / 目录时点一次「允许此任务」**；不要选「一律允许 / 始终允许」。
> Windows 的「文件访问」权限一旦允许，Muse 就能读改本机文件，并不能限制到某一个文件夹——给最小的授权就好，不用了可在 设置 → 权限 里关掉。

### 第 2 步：建每天自动跑的定时任务

把 [`muse/每日定时任务提示词.md`](muse/每日定时任务提示词.md) 里的第 1 步复制发给 Muse。
它会在**对话里跟你确认日程**，按你 Muse 账号的时区定在每天 08:00（想换时间直接说）；之后在 **Upcoming**（助手头像 → Upcoming）里能看到/修改，也可以直接问它「我有哪些定时任务？下一次什么时候跑？」。
想手动再来一期，说一句「今天来一期 GitHub 精选」就行。

### 第 3 步：在空间里拍板

每天去「每日精选 · 拍板」空间看看 5 张卡片，点「采纳 / 先保留 / 跳过」。
**如果按钮不在了或点了没反应**（按钮自动写记忆只是社区经验，没有官方保证）：直接在聊天里说「今天第 2 条采纳、第 4 条跳过」，让它记下来并调整下次选品。

> **用量提醒**：每天一轮搜索 + 写 5 张卡片会占用 Muse 的用量，**免费档有上限**（各账号不同，以 Muse 里显示的为准）。不够用可以把条数降到 3 条、改成隔天、或收窄话题。

## 卡住了怎么办（fallback）

| 情况 | 怎么办 |
|---|---|
| Muse 不让你「存成技能」 | 正常：技能由 Meta 内置。把规则当**普通指令**发，或让它记进偏好 / 记忆里 |
| 找不到定时任务入口 / 菜单 | 官方位置是对话里确认、**Upcoming**（助手头像）里查看；直接问它「我有哪些定时任务？下一次什么时候跑？」 |
| 空间里没有「采纳 / 先保留 / 跳过」按钮，或点了没反应 | 在聊天里直接说「第 N 条采纳 / 第 4 条跳过」，让它记下来 |
| Muse 要开「一律允许 / 始终允许」的文件权限 | 不选。只在要读你需要的那一个文件 / 目录时点一次「允许此任务」 |
| Muse 说定时任务建不了 | 退一步：每天自己发一句「今天来一期 GitHub 精选」手动跑 |

---

# 路线 B · Orca 多助手流水线

如果你已经在用 **Orca**：让一个 bot 当「GitHub 情报官」做总控，搜索交给**搜索员 Claude**、文案交给**文案员 agy（Antigravity）**，自己负责新手把关、保存、建 Gmail 草稿和 Muse 同步；用两条 **Orca 自动化**（每天 08:30 出这一期；每小时 :07 看一遍 Muse 有没有新拍板）跑成无人值守。
默认**只建 Gmail 草稿、不自动发信**：你先用草稿模式跑几天、每天自己检查内容，确认稳定后想每天自动发，再照 [`orca/自动化.md`](orca/自动化.md) 自己把发送那一步加上。

## 用之前要准备

- Orca（已登录）＋ 一个 bot（例如叫「GitHub 情报官」），给它填 [`orca/SOUL.md`](orca/SOUL.md) 里那段人设
- 两个助手会话：搜索员 Claude、文案员 agy（Antigravity）——各发一份 [`orca/roles/`](orca/roles/) 里的角色提示词
- GitHub CLI 已登录：`gh auth login`（搜索员用来 `gh search repos` / `gh repo view`）
- Gmail 已经连到 Orca（`orca bot connectors` 里能看到 github / google）
- Node 18+（跑 `skills/muse-bridge/muse-digest-mcp.mjs`，零依赖单文件）
- 一个数据目录 `<DIGEST_DIR>`（每天产出的 markdown 和 `已推荐.md` 放这里）

## 流程图

```mermaid
flowchart TD
    A["每天 08:30 · Orca 自动化「GitHub每日精选（Bot）」"] --> B["muse-bridge sync：把 Muse 拍板并入 muse-history.json"]
    B --> C["情报官 → 搜索员 Claude：搜候选（orca agent send → wait → read；gh search repos 核对 star/更新）"]
    C --> D["情报官 → 文案员 agy：写新手向文案（同样 send → wait → read）；没响应就情报官自己写/兜底"]
    D --> E["情报官新手把关：术语解释、四块齐全、排版不密、无裸 markdown"]
    E --> F["写 <DIGEST_DIR>\\YYYY-MM-DD.md + 追加 已推荐.md"]
    F --> G["orca gmail draft 建草稿到 <YOUR_EMAIL>（默认不自动发；看几天后可自己改成自动 send）"]
    G --> H["muse-bridge feed → feed/latest.json"]
    H --> I["Muse 读本机 feed 写进「每日精选 · 拍板」空间"]
    I --> J{"主人点：采纳 / 先保留 / 跳过"}
    J --> K["Muse 把结果写回 inbox/muse-decisions.json"]
    K --> L["每小时 :07 · Orca 自动化「Muse 拍板结果自查」：sync + 汇报；已采纳的交评审 bot（可选）评估 → 主人拍板"]
```

纯文本版：

```text
每天 08:30（Orca 本机时区）
  ① sync 读上次拍板偏好 → ② 搜索员 Claude 选品（send → wait → read）→ ③ 文案员 agy 写文案（send → wait → read）
  → ④ 情报官新手把关 → ⑤ 存 <DIGEST_DIR>\YYYY-MM-DD.md + 已推荐.md
  → ⑥ orca gmail draft 建草稿到 <YOUR_EMAIL>（默认不自动发）→ ⑦ feed 更新 feed/latest.json
                                                    ↓
                               Muse 读本机 feed，放进「每日精选 · 拍板」空间
                                                    ↓
                               主人点「采纳 / 先保留 / 跳过」
                                                    ↓
每小时 :07  Orca 自动化「Muse 拍板结果自查」：inbox 有新文件才 sync + 汇报；
           已采纳的：查是否已装 → 交评审 bot（可选）评估 → 结论给主人拍板 → 说安排才派装
```

## orca/ 目录里有什么

| 文件 | 是什么 |
|---|---|
| [`orca/SOUL.md`](orca/SOUL.md) | 「GitHub 情报官」的人设提示词：身份 / 职责 / 每日流程 / 团队分工 / 关键路径 / 语气 / 边界（占位符已脱敏） |
| [`orca/自动化.md`](orca/自动化.md) | 两条 Orca 自动化的说明和提示词模板：每天 08:30 定时选品、每小时 Muse 拍板自查（含建法） |
| [`orca/roles/搜索员-Claude-提示词.md`](orca/roles/搜索员-Claude-提示词.md) | 搜索员的职责提示词模板 + 每天派任务的话术 |
| [`orca/roles/文案员-agy-提示词.md`](orca/roles/文案员-agy-提示词.md) | 文案员 agy（Antigravity）的职责提示词模板 + 每天派任务的话术 |
| [`skills/muse-bridge/`](skills/muse-bridge/) | 与 Muse 双向同步的零依赖 Node 脚本：`feed`（生成本机 feed）/ `sync`（合并拍板结果）/ 本地 MCP server |
| [`skills/muse-bridge/muse-skill/导入提示词.md`](skills/muse-bridge/muse-skill/导入提示词.md) | 发给 Muse 的 3 段提示词：读本机 feed 导入空间 / 定时导入 / 拍板回写 inbox |
| [`docs/muse-bridge.md`](docs/muse-bridge.md) | muse-bridge 原理与配置步骤（为什么走「Muse 官方 Windows 应用的本机文件工具」） |

## 怎么搭（一次）

1. **准备目录**：建 `<DIGEST_DIR>`（例如 `D:\GitHubPicks`），把本仓库 `skills\muse-bridge` 复制到 `<MUSE_BRIDGE_DIR>`（例如 `D:\GitHubPicks\bridge`），装好 Node 18+。
   先跑一次自检（用仓库自带示例，不碰你的文件）：
   ```powershell
   node skills\muse-bridge\muse-digest-mcp.mjs selftest
   ```
2. **建 bot**：在 Orca 里建一个 bot，把 [`orca/SOUL.md`](orca/SOUL.md) 里的人设那段贴进它的 `SOUL.md`，并把 `<...>` 占位符换掉；`orca bot connectors` 连上 GitHub / Google（Gmail）。
3. **建两个助手会话**：搜索员 Claude 发 [`orca/roles/搜索员-Claude-提示词.md`](orca/roles/搜索员-Claude-提示词.md) 里的角色提示词；文案员 agy 发 [`orca/roles/文案员-agy-提示词.md`](orca/roles/文案员-agy-提示词.md) 里的角色提示词。把两个会话的 ID 填进 `SOUL.md`。
4. **建两条 Orca 自动化**：照 [`orca/自动化.md`](orca/自动化.md) 建「GitHub每日精选（Bot）」（每天 08:30）和「Muse 拍板结果自查」（每小时 :07）。
5. **Muse 那侧**：把 [`skills/muse-bridge/muse-skill/导入提示词.md`](skills/muse-bridge/muse-skill/导入提示词.md) 的 3 段话发给 Muse（先换成你的 `<MUSE_BRIDGE_DIR>` 等路径）——让它读 `feed\latest.json` 放进空间、建定时导入、把拍板结果写回 `inbox\muse-decisions.json`。Muse 要文件权限时**只点一次「允许此任务」**（别选一律允许；Windows 文件访问权限能读改本机文件，不能限制到某一个文件夹）。
6. **试跑**：`orca automations run <automation-id>` 手动跑一次 08:30 那条；看 Gmail 草稿（默认只建草稿、不自动发）、看 `feed\latest.json`、看 Muse 空间里的卡片。

## 和路线 A 的共用部分

- 选品话题、新手向文案、排版、去重、打分、拍板偏好、安装提醒：都在 [`docs/选品与文案规范.md`](docs/选品与文案规范.md)，`orca/SOUL.md` 和 `orca/roles/` 的提示词都按它写。
- 路线 A 的空间、技能、定时任务全在 Muse 云端；路线 B 在 Muse 那侧只用「本机 feed → 空间卡片」和「拍板 → inbox」两步（见 [`docs/muse-bridge.md`](docs/muse-bridge.md)）。

---

## 仓库结构

```text
muse-github-daily-picks/
├─ README.md                      本文件（两条路线）
├─ LICENSE                        MIT
├─ docs/
│  ├─ 选品与文案规范.md            ★ 两条路线共用的选品 / 新手向文案 / 排版规范
│  └─ muse-bridge.md              路线 B 进阶：本机数据源（Muse 读写本机文件）原理与配置
├─ muse/                          路线 A · 纯 Muse：复制粘贴给 Muse 的提示词
│  ├─ SKILL.md                    规则全文（github-daily-picks）
│  ├─ 首次配置提示词.md           第一次发：记住规则 + 建空间 + 跑今天这一期
│  └─ 每日定时任务提示词.md        建每天 08:00（你的时区）的定时任务 + 微调 + fallback
├─ orca/                          路线 B · Orca 多助手流水线
│  ├─ SOUL.md                     脱敏的「GitHub 情报官」人设（身份/职责/每日流程/团队/边界）
│  ├─ 自动化.md                    Orca 每日 08:30 定时选品 + 每小时 Muse 拍板自查
│  └─ roles/
│     ├─ 搜索员-Claude-提示词.md    搜索员职责提示词模板 + 派任务话术
│     └─ 文案员-agy-提示词.md       文案员 agy（Antigravity）职责提示词模板 + 派任务话术
├─ skills/muse-bridge/            路线 B · 与 Muse 双向同步的零依赖 Node 脚本 + Muse 提示词
│  ├─ muse-digest-mcp.mjs         MCP server（stdio / 127.0.0.1 HTTP）+ CLI（feed / sync / call / selftest）
│  ├─ SKILL.md / README.md        用法说明（README 同 docs/muse-bridge.md）
│  └─ muse-skill/                 发给 Muse 的导入提示词 + 自定义技能文件
├─ examples/                      脱敏示例数据（同一天两期精选、已推荐.md、feed、拍板回写）
└─ .gitignore
```

---

## 常见问题

- **两条路线能混用吗？** 能：路线 A 的选品/文案规则和路线 B 是同一套；路线 B 里的 `skills/muse-bridge` 也可以单独当「本机文件 → Muse 空间」的进阶工具用（见 [`docs/muse-bridge.md`](docs/muse-bridge.md)）。
- **Muse 不让我存技能 / 找不到定时任务菜单？** 见上面的「卡住了怎么办」：把规则当普通指令发；日程在 **Upcoming**（助手头像）里核对，或直接问它下一次什么时候跑。
- **空间里「采纳 / 先保留 / 跳过」点了没反应？** 按钮自动写记忆只是社区经验，没有官方保证——直接在聊天里说「第 2 条采纳、第 4 条跳过」，让它记下来。
- **卡片分数怎么来的？** 参考表见 [`docs/选品与文案规范.md`](docs/选品与文案规范.md)：满分 100，**≥80 才上榜；不够 5 条就如实少放，不凑数**。如果你的 Muse / 情报官本来就有打分规则，可以沿用。
- **怎么保证它不编造项目？** 规则要求每条都打开仓库页面（或 `gh repo view`）核对 star 和最近更新，页面打不开或查不到就不写；第一次跑完建议点开链接看一眼。
- **用量 / 时间怎么算？** 每天一轮搜索 + 写 5 张卡片会占用量，Muse 免费档有上限（以应用内显示为准）。路线 A 的时间用你 Muse 账号的时区，建好后让它告诉你下一次运行时间；路线 B 的自动化用 Orca 本机时区。
- **不想让它改你的记忆？** 把规则里「拍板之后」那段删掉再让它记住新版本即可；也可以只让它把拍板结果记在空间里。
- **它会自己帮我装项目吗？** 不会：规则只允许「怎么用」里写安装说明和风险提示，AI 不执行安装、不索要 token / 登录密码；路线 B 里已采纳的条目也要先评估、再由你拍板才安排。

## 致谢

- 感谢 Meta Muse：云端 VM 上的 Space / 记忆 / 定时任务 / 本机文件工具，让「每天读一期、点一下拍板」这套流程不用写代码也能跑起来。
- 感谢 Orca：多 bot 分工（搜索员 Claude、文案员 agy、评审 bot（可选）……）和自动化，让「选品 → 文案 → 把关 → 草稿 → 同步」可以无人值守。
- 感谢所有把开源项目认真写进 README 的作者，和给好项目点 star 的人——没有他们，每日精选无米下锅。
- 本仓库由 Jerry（GitHub [@77fly](https://github.com/77fly)）整理和分享，示例数据均为虚构占位内容，已做脱敏处理。

## License

[MIT](LICENSE)

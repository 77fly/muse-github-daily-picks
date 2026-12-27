# examples — 脱敏示例数据

这里的仓库名 `demo-org/xxx`、日期 `2026-01-15`、分数和拍板结果**全是虚构占位内容**，只用来演示格式，不指向真实项目或个人记录。

| 文件 | 是什么 | 用来理解 |
|---|---|---|
| `sample-digest/2026-01-15.md` | 示例「每日精选」第 1 期（旧版排版：`## 1. owner / repo` + `**是什么（人话）**`） | 每日精选 markdown 长啥样 |
| `sample-digest/2026-01-15-2.md` | 示例「每日精选」同一天第 2 期（新版排版：`1️⃣ owner/repo` + `📌 是什么（人话）` / `✨ 为什么值得看` / `🛠 怎么用` / `🔗 链接`） | 同一天多期 & 新手向排版 |
| `sample-digest/已推荐.md` | 去重清单（`日期 \| owner/repo \| 链接`） | 近 30 天推过的不再推 |
| `feed/latest.json` | `feed` 命令生成给 Muse 空间读的 feed（由 `2026-01-15-2.md` 生成） | feed 数据结构：`date/issue/issue_label/title/items[]` |
| `muse-decisions.json` | Muse 拍板后写回 inbox 的示例（2 已采纳 / 2 已保留 / 1 已跳过） | 拍板回写格式 |
| `muse-history.example.json` | `sync` 把 `muse-decisions.json` 合并进 `muse-history.json` 之后的样子 | 历史记录格式 |

## 试跑（`skills/muse-bridge/` 的进阶脚本，可选）

在仓库根目录执行：

```powershell
# 自检：默认用 examples/sample-digest 当数据目录，不碰你的文件
node skills\muse-bridge\muse-digest-mcp.mjs selftest

# 试一次 sync：先复制到临时目录，避免改到仓库里的示例
Copy-Item -Recurse examples\sample-digest $env:TEMP\digest-demo -Force
node skills\muse-bridge\muse-digest-mcp.mjs --root $env:TEMP\digest-demo sync --from examples\muse-decisions.json
node skills\muse-bridge\muse-digest-mcp.mjs --root $env:TEMP\digest-demo sync --status
```

预期 `adopted: 2, kept: 2, skipped: 1`。

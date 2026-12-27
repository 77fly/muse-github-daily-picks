# muse-skill — 给 Muse 的自定义技能与提示词（进阶 · 可选）

只有在用 [`docs/muse-bridge.md`](../../docs/muse-bridge.md) 的「本机文件当数据源」时才需要这里的文件。

| 文件 | 用途 |
|---|---|
| `导入提示词.md` | 复制到 Muse 聊天里发的 3 段提示词：读本机 `feed/latest.json` 导入空间 / 建每天定时任务 / 拍板结果回写 `inbox/muse-decisions.json`。用之前把 `<MUSE_BRIDGE_DIR>`、`<SPACE_NAME>`、`<DIGEST_DIR>` 换成你本机实际路径和空间名 |
| `SKILL.md` | 同样的规则写成 Muse 自定义技能文件 `github-digest-bridge`；发给 Muse 说「把这个装成自定义技能」即可 |

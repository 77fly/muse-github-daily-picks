---
name: github-digest-bridge
description: 把本机「每日精选助手」写的每天 5 个项目导入 Muse「每日精选 · 拍板」空间，并把拍板结果回写本机文件。当用户说「导入今日精选」、每日定时任务触发、或在「每日精选 · 拍板」空间拍板后使用。
---

# github-digest-bridge

> 用之前先把下面的 `<FEED_LATEST_JSON>` 和 `<INBOX_MUSE_DECISIONS_JSON>` 换成你本机 `muse-bridge` 目录的实际路径，例如 `D:\GitHubPicks\bridge\feed\latest.json`。

## 本机文件（用本机文件工具 files.list / files.read / files.write 访问）

- READ  `<FEED_LATEST_JSON>`（即 `<MUSE_BRIDGE_DIR>\feed\latest.json`；读不到时读同目录 `latest.md`）
- WRITE `<INBOX_MUSE_DECISIONS_JSON>`（即 `<MUSE_BRIDGE_DIR>\inbox\muse-decisions.json`）
- 不要修改 `<DIGEST_DIR>\` 里的任何文件。
- 需要主人授权时：只请主人对这一个文件点一次「允许此任务」，不要请求「一律允许 / 始终允许」。

## 流程 A：导入今日精选（手动「导入今日精选」或每天定时）

1. `files.read` 上面的 `latest.json`，核对字段：`date`、`item_count`（应为 5）、`items[]`（`id` `rank` `repo` `title` `url` `category` `score` `summary` `what` `why` `how` `links`）。
2. 打开主人的「每日精选 · 拍板」空间，按 `items` 的 `rank` 顺序写入 5 条：
   - 日期 = `date`；标题 = `title`；链接 = `url`；分类标签 = `category`
   - 「是什么」= `what`；「为什么适合我」= `why`；「怎么用」= `how`
   - 分数：用「本期」空间原来的打分规则（≥80 才上榜；不够 5 条就如实少放，不凑数）；无法打分时保留 5 条与原顺序
   - 去重：同一 `date` + `url` 已存在则更新文字，不重复新增；同一天的新一期（`title` / `issue_label` 带「第N期」）里没出现过的 `url` 追加到同一天页面，上一期的条目保留不动
   - 不另选项目、不改顺序、不删条目
3. 读不到文件或字段不全时，只向主人报告，不编造内容。

## 流程 B：拍板结果回写（主人在「每日精选 · 拍板」空间点「采纳 / 先保留 / 跳过」后）

1. 照常执行原逻辑：采纳 → 记进你的记忆（偏好）。
2. 把当天所有条目的**最新**拍板结果写到 `inbox\muse-decisions.json`（先读旧文件，按 `date` + `repo`/`url` 合并，保留以前日期）；空间按钮不回写时，主人在聊天里直接说的拍板结果也照这个格式写进来：

```json
{"date":"YYYY-MM-DD","exported_at":"<ISO 时间>","items":[
  {"repo":"owner/repo","url":"https://github.com/owner/repo","score":86,"decision":"adopted|kept|skipped","decided_at":"<ISO 时间>"}
]}
```

3. 写不进去就明确告诉主人。

## 对应关系

| Muse 界面 | decision 值 |
|---|---|
| 采纳 / 已采纳 | `adopted` |
| 先保留 / 已保留 | `kept` |
| 跳过 / 已跳过 | `skipped` |

# GitHub 每日精选 · 2026-01-15（第2期）（给 Muse「每日精选 · 拍板」空间）

- 日期：2026-01-15
- 期号：第2期（2026-01-15-2）
- 条数：5（按顺序，即本期顺序）
- 来源：2026-01-15-2.md

## 1. demo-org/scene-craft

- 仓库：demo-org/scene-craft
- 分类：3D 建模 & Blender
- 链接：https://github.com/demo-org/scene-craft
- 一句话：一个只有 1 MB 的 3D 建模小引擎，专门给 AI Agent（智能体，能自己动手干活的 AI 助手）准备。

**是什么**
• 一个只有 1 MB 的 3D 建模小引擎，专门给 AI Agent（智能体，能自己动手干活的 AI 助手）准备。
• 用 Rust 写成，GPL-3.0 开源协议，示例数据里约 3000 star。

**为什么适合我**
• 它是「无界面 Blender（headless，就是不弹软件窗口、直接在后台悄悄干活）」的超轻量平替。
• 自带一种搭积木式的文字写法，切洞、合并、倒角都能串成一行，不用背顶点编号。
• 还是个 3D 格式转换器，支持 GLB、OBJ、STL 等常见格式互转。

**怎么用**
• 定位提醒：它是给 AI 后台建模和转格式用的，平时手动精修渲染还是用 Blender。
• 免安装先试（需要 Node.js）：`npx -y scene-craft --help`
• 给 AI 接入 MCP：按 README 里的配置命令填好即可。

---

## 2. demo-org/lazy-coder

- 仓库：demo-org/lazy-coder
- 分类：AI 编程工具
- 链接：https://github.com/demo-org/lazy-coder
- 一句话：一份给 AI 编程助手戴上的「最懒资深程序员」人设说明书（SKILL.md / AGENTS.md），MIT 开源，约 2 万 star。

**是什么**
• 一份给 AI 编程助手戴上的「最懒资深程序员」人设说明书（SKILL.md / AGENTS.md），MIT 开源，约 2 万 star。
• 核心不是软件，只是一份给 AI 看的工作规矩文件。

**为什么适合我**
• 理念很简单：能少写就少写，能用现成的就别重复造轮子。
• 动手写代码前，AI 会先按 7 级台阶自问：真需要吗 → 仓库里有了吗 → 标准库能做吗 → …… → 实在不行才写最少能跑的代码。
• 还带三个好用命令：审改动、全仓库体检、从任务到 PR 一条龙。

**怎么用**
• 把 AGENTS.md 放进项目文件夹，或者让 AI 把 skills/SKILL.md 装成技能。
• 安全提醒：只从官方仓库获取，别装来路不明的同名文件。

---

## 3. demo-org/web-pilot

- 仓库：demo-org/web-pilot
- 分类：AI Agent
- 链接：https://github.com/demo-org/web-pilot
- 一句话：一个「给 AI 用的浏览器」命令行工具，Rust 写成、Apache-2.0 开源协议，约 5000 star。

**是什么**
• 一个「给 AI 用的浏览器」命令行工具，Rust 写成、Apache-2.0 开源协议，约 5000 star。
• 让 AI 在后台常驻一个浏览器，敲一条短命令就能打开网页、看页面、点按钮、填表单。

**为什么适合我**
• 用快照（snapshot）把当前网页压成清爽的文字清单，每个按钮都编好号，AI 点编号就行，省流量又不易点错。
• 功能很全：点击、填写、截图、转 PDF、录屏、管标签页，还能直接连上你正在用的 Chrome。

**怎么用**
• 免安装先试（需要 Node.js）：`npx web-pilot open example.com`
• 正式安装：`npm install -g web-pilot`
• 给 AI 接入：自带技能文件，也支持起 MCP 服务。

---

## 4. demo-org/clip-maker

- 仓库：demo-org/clip-maker
- 分类：效率工具
- 链接：https://github.com/demo-org/clip-maker
- 一句话：开源免费的「AI 视频切条」桌面软件（MIT 协议，Python + 桌面端），约 2500 star。

**是什么**
• 开源免费的「AI 视频切条」桌面软件（MIT 协议，Python + 桌面端），约 2500 star。
• 丢一个长视频或链接进去，自动帮你挑精彩片段、裁成竖屏、加字幕、起标题，直接导出短视频。

**为什么适合我**
• 特别适合把播客、访谈、课程、直播回放切成好几条干货短视频。
• 本地优先：剪辑渲染都在自己电脑上跑，不用上传排队、也没有月费。

**怎么用**
• Windows 10/11 直接去 GitHub Releases 页面下安装包，已自带需要的运行环境。
• 刚装完先点「Watch a sample」就能拿自带示例体验。

---

## 5. demo-org/sys-cleaner

- 仓库：demo-org/sys-cleaner
- 分类：效率工具
- 链接：https://github.com/demo-org/sys-cleaner
- 一句话：一个「Windows 系统大保健」开源工具（PowerShell 写成，MIT 协议），约 6000 star。

**是什么**
• 一个「Windows 系统大保健」开源工具（PowerShell 写成，MIT 协议），约 6000 star。
• 把批量装软件、去广告瘦身优化、系统排错、管 Windows 更新全塞进一个干净界面里。

**为什么适合我**
• 分四大块：Install（批量装常用软件）、Tweaks（优化去臃肿）、Config（排错修复）、Updates（管更新节奏）。
• 特别适合新买电脑或者重装完 Windows 后一口气跑一遍，省下大半天折腾时间。

**怎么用**
• 在开始菜单右键打开「PowerShell（管理员）」，按 README 里的命令启动。
• ⚠️ 安全提醒：它会用管理员权限改系统设置，动手前建议先建一个系统还原点，不确定的选项别乱动。

---

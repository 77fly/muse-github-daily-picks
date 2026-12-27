#!/usr/bin/env node
/**
 * GitHub 每日精选 ↔ Meta Muse 桥（单文件、零依赖）
 *
 * 数据源（只读）：<root>/YYYY-MM-DD.md（当天第1期）、YYYY-MM-DD-N.md（N≥2，当天第N期）、已推荐.md
 * 新增文件：      <root>/muse-history.json（Muse 拍板结果，由 sync 写入，仍按日期归并）
 *
 * 同一天多期：2026-12-27.md = 2026-12-27 第1期，2026-12-27-2.md = 同一天第2期（-3 第3期…）。
 *   date 都是 2026-12-27；期号看 issue / issue_label；feed 的 dated 文件按完整 key 命名（feed/2026-12-27-2.json）。
 *
 * 用法：
 *   node muse-digest-mcp.mjs                # MCP server（stdio，默认）
 *   node muse-digest-mcp.mjs --http         # MCP server（127.0.0.1:8765，本地 HTTP）
 *   node muse-digest-mcp.mjs feed [date|YYYY-MM-DD-N]  # 生成给 Muse「每日精选 · 拍板」空间的 feed/*.json + latest.md（省略=最新一期）
 *   node muse-digest-mcp.mjs sync [--from <file>] [--status] [--init]
 *                                           # 把 Muse 写回 inbox 的拍板结果并入 muse-history.json
 *   node muse-digest-mcp.mjs call <tool> [json]   # 命令行直接调某个工具（调试用）
 *   node muse-digest-mcp.mjs selftest       # 自检：解析 + MCP stdio/HTTP 端到端
 *
 * 通用参数：--root <dir>（默认 env DIGEST_ROOT；都没有时用仓库自带示例 examples/sample-digest）
 *           --feed-dir <dir>（默认 ./feed）
 *           --inbox-dir <dir>（默认 ./inbox）
 */
import {
  readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync,
  renameSync, rmSync, statSync,
} from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { spawn } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const SERVER_NAME = 'github-digest-muse-bridge';
const SERVER_VERSION = '1.0.0';
const DEFAULT_PROTOCOL = '2025-06-18';

const REPO_ROOT = resolve(HERE, '..', '..');
let ROOT = process.env.DIGEST_ROOT || process.env.GITHUB_DIGEST_ROOT || join(REPO_ROOT, 'examples', 'sample-digest');
let FEED_DIR = process.env.MUSE_BRIDGE_FEED_DIR || join(HERE, 'feed');
let INBOX_DIR = process.env.MUSE_BRIDGE_INBOX_DIR || join(HERE, 'inbox');

// ───────────────────────────── 基础工具 ─────────────────────────────

function todayStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function localIso(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const oh = pad(Math.floor(Math.abs(off) / 60));
  const om = pad(Math.abs(off) % 60);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${oh}:${om}`;
}

function readText(p) {
  return readFileSync(p, 'utf8').replace(/^﻿/, '');
}

// 期 key：YYYY-MM-DD（当天第1期）或 YYYY-MM-DD-N（N≥2，当天第N期）
const DIGEST_KEY_RE = /^(\d{4}-\d{2}-\d{2})(?:-(\d+))?$/;
const DIGEST_FILE_RE = /^(\d{4}-\d{2}-\d{2})(?:-([1-9]\d*))?\.md$/;

/** 扫描 ROOT 下的精选文件。返回 [{ key, date, issue, file }]，按 日期新→旧、同一天期号大→小 排序（最新一期在最前）。 */
function digestEntries() {
  if (!existsSync(ROOT)) return [];
  const out = [];
  for (const f of readdirSync(ROOT)) {
    const m = f.match(DIGEST_FILE_RE);
    if (!m) continue;
    const issue = m[2] ? Number(m[2]) : 1;
    if (m[2] && issue < 2) continue; // 只认 -2、-3…；-1.md 不算单独一期
    out.push({ key: f.slice(0, -3), date: m[1], issue, file: f });
  }
  out.sort((a, b) => b.date.localeCompare(a.date) || b.issue - a.issue);
  return out;
}

function issueLabel(issue) { return `第${issue}期`; }

/** 把参数解析成期 key：省略/null=最新一期；'YYYY-MM-DD'=当天第1期；'YYYY-MM-DD-N'（N≥2）=当天第N期。格式不对返回 null。 */
function resolveDigestKey(dateOrKey, entries = digestEntries()) {
  if (dateOrKey === undefined || dateOrKey === null || dateOrKey === '') return entries.length ? entries[0].key : null;
  const k = String(dateOrKey).trim().replace(/\.md$/i, '');
  const m = k.match(DIGEST_KEY_RE);
  if (!m) return null;
  if (m[2]) {
    const n = Number(m[2]);
    if (n < 2) return null;
    return `${m[1]}-${n}`;
  }
  return m[1];
}

function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// ───────────────────────────── 解析每日精选 ─────────────────────────────

const URL_RE = /https?:\/\/[^\s，。；、）)】」]+/g;

function extractUrls(s) {
  const out = [];
  for (const m of String(s).match(URL_RE) || []) {
    const u = m.replace(/[.,;:]+$/, '');
    if (!out.includes(u)) out.push(u);
  }
  return out;
}

function splitSections(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let heads = [];
  lines.forEach((l, i) => {
    const m = l.match(/^##\s+(\d+)\.\s+(.+?)\s*$/);
    if (m) heads.push({ i, rank: Number(m[1]), title: m[2].trim() });
  });
  if (!heads.length) {
    // 新版排版（短句 + 分点 + emoji）：条目行是「1️⃣ owner/repo」
    lines.forEach((l, i) => {
      const m = l.match(/^([0-9])️?⃣\s+(.+?)\s*$/);
      if (m) heads.push({ i, rank: Number(m[1]), title: m[2].trim() });
    });
  }
  const intro = (heads.length ? lines.slice(0, heads[0].i) : lines).join('\n').trim();
  const sections = heads.map((h, k) => {
    const end = k + 1 < heads.length ? heads[k + 1].i : lines.length;
    return { ...h, body: lines.slice(h.i + 1, end).join('\n') };
  });
  return { intro, sections };
}

// 小节标题：旧版 **是什么（人话）**；新版 📌 是什么（人话）/ ✨ 为什么值得看 / 🛠 怎么用 / 🔗 链接
const BLOCK_HEADING_RES = [
  /^\*\*(.+?)\*\*\s*$/,
  /^(?:📌|✨|🛠|🔗|🧩|💡)️?\s*(.+?)\s*$/,
];

function parseBlocks(body) {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let cur = null;
  for (const line of lines) {
    let heading = null;
    for (const re of BLOCK_HEADING_RES) {
      const m = line.match(re);
      if (m) { heading = m[1].trim(); break; }
    }
    if (heading) {
      cur = { heading, lines: [] };
      blocks.push(cur);
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  return blocks;
}

function blockText(b) {
  return b.lines.join('\n').replace(/^\s*---\s*$/gm, '').replace(/^\s+|\s+$/g, '');
}

function inferCategory(title, text) {
  const t = String(title).toLowerCase();
  const s = `${title}\n${text}`.toLowerCase();
  const has = (...ws) => ws.some((w) => s.includes(w));
  if (/blender|3d|建模/.test(t) || (has('blender') && has('3d', '建模'))) return '3D 建模 & Blender';
  if (has('ai 编程', 'ai编程', '规格驱动', '编程工具', '编程配套', '写代码', '代码助手')) return 'AI 编程工具';
  if (has('视频剪辑', '视频切条', '剪辑')) return '效率工具';
  if (has('ai agent', 'agent', '智能体', 'mcp', 'llm', '大模型')) return 'AI Agent';
  if (has('效率', '工具箱', '工具合集', '小工具合集', 'windows')) return '效率工具';
  return '开源工具';
}

function summarize(what) {
  const flat = String(what || '').replace(/^\s*[•\-]\s*/gm, '').replace(/\*\*|`|>/g, '').replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const i = flat.indexOf('。');
  let s = i >= 0 ? flat.slice(0, i + 1) : flat;
  if (s.length > 110) s = s.slice(0, 109) + '…';
  return s;
}

function parseDigest(key) {
  if (!key) return null;
  const km = String(key).match(DIGEST_KEY_RE);
  if (!km || (km[2] && Number(km[2]) < 2)) return null;
  const date = km[1];
  const issue = km[2] ? Number(km[2]) : 1;
  const file = join(ROOT, `${key}.md`);
  if (!existsSync(file)) return null;
  const md = readText(file);
  const { intro, sections } = splitSections(md);
  const items = sections.map((s) => {
    const blocks = parseBlocks(s.body);
    const get = (kw) => {
      const b = blocks.find((x) => x.heading.includes(kw));
      return b ? blockText(b) : '';
    };
    const what = get('是什么');
    const why = get('为什么');
    const how = get('怎么用');
    const urls = extractUrls(get('链接'));
    const repo = s.title.split(/\s*\/\s*/).map((x) => x.trim()).filter(Boolean).join('/');
    const url = urls.find((u) => /^https?:\/\/(www\.)?github\.com\//i.test(u)) || urls[0] || `https://github.com/${repo}`;
    const extra_links = urls.filter((u) => u !== url);
    const name = repo.split('/')[1] || repo;
    const category = inferCategory(s.title, [what, why, how].join('\n'));
    return {
      id: `${key}-${slug(repo)}`, // key 含期号（2026-12-27 / 2026-12-27-2），两期的 id 不会撞
      rank: s.rank,
      repo,
      name,
      title: s.title,
      url,
      extra_links,
      category,
      summary: summarize(what),
      what,
      why,
      how,
      links: urls,
    };
  });
  const label = issueLabel(issue);
  return {
    key,
    date,
    issue,
    issue_label: label,
    file,
    title: `GitHub 每日精选 · ${date}（${label}）`,
    intro: (intro.split('\n').find((l) => l.trim()) || '').trim(),
    item_count: items.length,
    items,
  };
}

function listDigests() {
  const entries = digestEntries();
  return {
    root: ROOT,
    count: entries.length,
    digests: entries.map((e) => {
      const d = parseDigest(e.key);
      return {
        key: e.key,
        date: d.date,
        issue: d.issue,
        issue_label: d.issue_label,
        title: d.title,
        item_count: d.item_count,
        items: d.items.map((it) => ({ rank: it.rank, repo: it.repo, title: it.title, url: it.url, category: it.category })),
      };
    }),
  };
}

const DATE_HINT = 'date 格式应为 YYYY-MM-DD（第1期）或 YYYY-MM-DD-N（N≥2，第N期），例如 2026-12-27 / 2026-12-27-2';

function getDigest(dateOrKey) {
  const entries = digestEntries();
  const available = entries.map((e) => e.key);
  if (!entries.length) return { error: `在 ${ROOT} 里没找到任何 YYYY-MM-DD.md / YYYY-MM-DD-N.md 精选文件` };
  const key = resolveDigestKey(dateOrKey, entries);
  if (!key) return { error: DATE_HINT, available };
  const parsed = parseDigest(key);
  if (!parsed) return { error: `没有 ${key} 这一期精选`, date: key, available };
  return parsed;
}

// ───────────────────────────── 已推荐（去重清单） ─────────────────────────────

function parseRecommended() {
  const file = join(ROOT, '已推荐.md');
  if (!existsSync(file)) return [];
  const out = [];
  for (const line of readText(file).split(/\r?\n/)) {
    const m = line.match(/^\s*(\d{4}-\d{2}-\d{2})\s*\|\s*([^|]+?)\s*\|\s*(https?:\/\/\S+)\s*$/);
    if (m) out.push({ date: m[1], repo: m[2].trim(), url: m[3].trim() });
  }
  return out;
}

function listRecommended(days) {
  const all = parseRecommended();
  const n = days === undefined || days === null || days === '' ? 30 : Number(days);
  let list = all;
  let cutoff = null;
  if (Number.isFinite(n) && n > 0) {
    const c = new Date();
    c.setHours(0, 0, 0, 0);
    c.setDate(c.getDate() - n);
    cutoff = todayStr(c);
    list = all.filter((r) => r.date >= cutoff);
  }
  const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date) || a.repo.localeCompare(b.repo));
  return { as_of: todayStr(), days: Number.isFinite(n) ? n : 30, cutoff, total_all: all.length, count: sorted.length, items: sorted };
}

function searchRecommended(query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return { query: '', count: 0, items: [], note: 'query 为空；可用 list_recommended 查看全部' };
  const hits = parseRecommended().filter((r) =>
    r.repo.toLowerCase().includes(q) || r.url.toLowerCase().includes(q) || r.date.includes(q));
  return { query: String(query), count: hits.length, items: hits };
}

// ───────────────────────────── Muse 拍板结果（muse-history.json） ─────────────────────────────

const DECISION_ALIASES = {
  adopted: ['已采纳', '采纳', 'adopt', 'adopted', 'accept', 'accepted', '接受', '选定', '选它'],
  kept: ['已保留', '先保留', '保留', 'keep', 'kept', 'save', 'saved', 'hold', 'held', '稍后', '待定'],
  skipped: ['已跳过', '跳过', 'skip', 'skipped', 'reject', 'rejected', 'drop', 'dropped', '不要', '否'],
};
const DECISION_LABELS = { adopted: '已采纳', kept: '已保留', skipped: '已跳过' };

function normalizeDecision(v) {
  const s = String(v ?? '').trim().toLowerCase();
  if (!s) return null;
  for (const [k, arr] of Object.entries(DECISION_ALIASES)) if (arr.includes(s)) return k;
  return null;
}

function canonicalRepo(repo, url) {
  let r = String(repo || '').trim().replace(/\s*\/\s*/g, '/');
  if (!r && url) {
    const m = String(url).match(/github\.com\/([^/\s]+\/[^/\s#?]+)/i);
    if (m) r = m[1].replace(/\.git$/i, '');
  }
  return r;
}

function toNum(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function historyPath() {
  return join(ROOT, 'muse-history.json');
}

/** 把任意形态的拍板数据（Muse 直接写的 / inbox 导出的 / 本脚本的规范格式）归一成 {date -> Map(repoKey -> item)} */
function collectDecisions(raw, fallbackDate) {
  const out = [];
  const pushExp = (e, fd) => {
    if (!e || typeof e !== 'object') return;
    const date = String(e.date || fd || '').slice(0, 10);
    const items = Array.isArray(e.items) ? e.items : (Array.isArray(e.entries) ? e.entries : []);
    if (items.length) out.push({ date, exported_at: e.exported_at || e.exportedAt || null, items });
  };
  if (Array.isArray(raw)) {
    for (const r of raw) {
      if (r && Array.isArray(r.exports)) r.exports.forEach((x) => pushExp(x, r.date || fallbackDate));
      else if (r && Array.isArray(r.days)) r.days.forEach((x) => pushExp(x, x.date));
      else pushExp(r, fallbackDate);
    }
  } else if (raw && Array.isArray(raw.days)) {
    raw.days.forEach((d) => pushExp(d, d.date));
  } else if (raw && Array.isArray(raw.exports)) {
    raw.exports.forEach((x) => pushExp(x, raw.date || fallbackDate));
  } else {
    pushExp(raw, fallbackDate);
  }
  const byDay = new Map();
  for (const e of out) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) continue;
    if (!byDay.has(e.date)) byDay.set(e.date, new Map());
    const m = byDay.get(e.date);
    for (const it of e.items) {
      if (!it || typeof it !== 'object') continue;
      const repo = canonicalRepo(it.repo || it.repo_name || it.full_name || it.name, it.url || it.link);
      const url = String(it.url || it.link || (repo ? `https://github.com/${repo}` : '')).trim();
      if (!repo && !url) continue;
      const key = (repo || url).toLowerCase();
      const prev = m.get(key) || {};
      const decision = normalizeDecision(it.decision ?? it.verdict ?? it.result ?? it.choice ?? it.status);
      const merged = {
        repo: repo || prev.repo || '',
        url: url || prev.url || '',
        title: it.title || prev.title || null,
        rank: toNum(it.rank ?? prev.rank),
        category: it.category || prev.category || null,
        score: toNum(it.score ?? it.points ?? it.grade ?? prev.score),
        decision: decision || prev.decision || null,
        decided_at: it.decided_at || it.decidedAt || it.time || prev.decided_at || null,
      };
      m.set(key, merged);
    }
  }
  return byDay;
}

function loadHistory() {
  const file = historyPath();
  const doc = { schema: 'github-digest-muse-history/v1', updated_at: null, source: 'Muse「每日精选 · 拍板」', days: [] };
  if (!existsSync(file)) return { exists: false, file, doc };
  let raw;
  try { raw = JSON.parse(readText(file)); } catch (e) {
    return { exists: true, file, error: `muse-history.json 不是合法 JSON：${e.message}`, doc };
  }
  const byDay = collectDecisions(raw);
  doc.updated_at = raw && (raw.updated_at || raw.updatedAt) || null;
  doc.days = [...byDay.keys()].sort().reverse().map((date) => ({ date, items: sortItems([...byDay.get(date).values()]) }));
  return { exists: true, file, doc };
}

function sortItems(items) {
  return [...items].sort((a, b) => {
    const ra = a.rank ?? 999, rb = b.rank ?? 999;
    if (ra !== rb) return ra - rb;
    return String(a.repo).localeCompare(String(b.repo));
  });
}

function withLabels(item) {
  return { ...item, label: item.decision ? DECISION_LABELS[item.decision] : '未拍板' };
}

function getMuseHistory(date) {
  const h = loadHistory();
  if (h.error) return { exists: h.exists, file: h.file, error: h.error, days: [] };
  const days = h.doc.days.map((d) => ({ date: d.date, items: d.items.map(withLabels) }));
  if (date) {
    const d = String(date).slice(0, 10);
    const day = days.find((x) => x.date === d);
    return { exists: h.exists, file: h.file, date: d, updated_at: h.doc.updated_at, items: day ? day.items : [] };
  }
  const totals = { adopted: 0, kept: 0, skipped: 0, undecided: 0 };
  for (const d of days) for (const it of d.items) {
    if (it.decision) totals[it.decision] = (totals[it.decision] || 0) + 1; else totals.undecided++;
  }
  days.forEach((d) => {
    d.counts = { adopted: 0, kept: 0, skipped: 0, undecided: 0 };
    d.items.forEach((it) => { d.counts[it.decision || 'undecided']++; });
  });
  return { exists: h.exists, file: h.file, updated_at: h.doc.updated_at, total_days: days.length, totals, days };
}

// ───────────────────────────── 给 Muse「每日精选 · 拍板」空间的 feed ─────────────────────────────

function buildFeed(dateOrKey) {
  const entries = digestEntries();
  const available = entries.map((e) => e.key);
  if (!entries.length) return { error: `在 ${ROOT} 里没找到任何 YYYY-MM-DD.md / YYYY-MM-DD-N.md 精选文件` };
  const key = resolveDigestKey(dateOrKey, entries);
  if (!key) return { error: DATE_HINT, available };
  const parsed = parseDigest(key);
  if (!parsed) return { error: `没有 ${key} 这一期精选`, date: key, available };
  const h = loadHistory();
  // muse-history.json 按日期归并（同一天多期共用 2026-12-27），按 repo/url 匹配到各自那一期的条目
  const day = h.doc.days.find((x) => x.date === parsed.date);
  const decByRepo = new Map();
  if (day) for (const it of day.items) {
    if (it.repo) decByRepo.set(it.repo.toLowerCase(), it);
    if (it.url) decByRepo.set(it.url.toLowerCase(), it);
  }
  const items = parsed.items.map((it) => {
    const dec = decByRepo.get(it.repo.toLowerCase()) || decByRepo.get(it.url.toLowerCase()) || null;
    return {
      id: it.id,
      rank: it.rank,
      repo: it.repo,
      title: it.title,
      url: it.url,
      extra_links: it.extra_links,
      category: it.category,
      score: dec && dec.score !== null && dec.score !== undefined ? dec.score : null,
      summary: it.summary,
      what: it.what,
      why: it.why,
      how: it.how,
      links: it.links,
      decision: dec ? dec.decision : null,
      decision_label: dec && dec.decision ? DECISION_LABELS[dec.decision] : null,
      issue: parsed.issue,
      issue_label: parsed.issue_label,
    };
  });
  return {
    schema: 'github-digest-muse-feed/v1',
    date: parsed.date,            // 所属日期（同一天多期都是这一天，Muse 据此放进同一天的页面）
    issue: parsed.issue,          // 期号：1 / 2 / 3…
    issue_label: parsed.issue_label, // 「第1期」「第2期」…
    issue_key: parsed.key,        // 文件 key：2026-12-27 / 2026-12-27-2
    space_hint: '每日精选 · 拍板',
    title: parsed.title,          // 「GitHub 每日精选 · 2026-12-27（第2期）」
    source_file: `${parsed.key}.md`, // 只放文件名，不暴露本机绝对路径
    generated_at: localIso(),
    item_count: items.length,
    items,
    notes: [
      '按 rank 顺序原样放进 Muse 的「每日精选 · 拍板」空间，不要另选项目。',
      'score 为空时，用 Muse「每日精选 · 拍板」原来的打分规则给每条打分（≥80 才上榜；不够 5 条如实少放，不凑数）。',
      'category 直接用作分类标签；链接用 url；卡片正文用 what / why / how。',
      '同一天多期：date 仍是同一天（如 2026-12-27），期号看 issue / issue_label / title；按 date + url 去重——url 不在这一天里就新增，已存在才更新文字，不要因为日期相同就跳过或覆盖。',
    ],
  };
}

function feedMarkdown(feed) {
  const lines = [];
  lines.push(`# ${feed.title}（给 Muse「每日精选 · 拍板」空间）`);
  lines.push('');
  lines.push(`- 日期：${feed.date}`);
  lines.push(`- 期号：${feed.issue_label}（${feed.issue_key}）`);
  lines.push(`- 条数：${feed.item_count}（按顺序，即本期顺序）`);
  lines.push(`- 来源：${feed.source_file}`);
  lines.push('');
  for (const it of feed.items) {
    lines.push(`## ${it.rank}. ${it.title}`);
    lines.push('');
    lines.push(`- 仓库：${it.repo}`);
    lines.push(`- 分类：${it.category}`);
    lines.push(`- 链接：${it.url}`);
    if (it.extra_links.length) lines.push(`- 其他链接：${it.extra_links.join(' ')}`);
    lines.push(`- 一句话：${it.summary}`);
    lines.push('');
    lines.push(`**是什么**`);
    lines.push(it.what);
    lines.push('');
    lines.push(`**为什么适合我**`);
    lines.push(it.why);
    lines.push('');
    lines.push(`**怎么用**`);
    lines.push(it.how);
    lines.push('');
    lines.push('---');
    lines.push('');
  }
  return lines.join('\n');
}

function writeFeed(dateOrKey) {
  const feed = buildFeed(dateOrKey);
  if (feed.error) return feed;
  mkdirSync(FEED_DIR, { recursive: true });
  const dated = join(FEED_DIR, `${feed.issue_key}.json`); // 第1期 2026-12-27.json；第2期 2026-12-27-2.json
  const latest = join(FEED_DIR, 'latest.json');
  const latestMd = join(FEED_DIR, 'latest.md');
  const json = JSON.stringify(feed, null, 2) + '\n';
  writeFileSync(dated, json, 'utf8');
  writeFileSync(latest, json, 'utf8');
  writeFileSync(latestMd, feedMarkdown(feed), 'utf8');
  return { ok: true, date: feed.date, issue: feed.issue, issue_label: feed.issue_label, key: feed.issue_key, item_count: feed.item_count, files: [dated, latest, latestMd], items: feed.items.map((i) => ({ rank: i.rank, repo: i.repo, category: i.category })) };
}

// ───────────────────────────── sync：inbox → muse-history.json ─────────────────────────────

function parseInboxFile(file) {
  const raw = JSON.parse(readText(file));
  // Muse 可能写 {"date":"...","items":[...]}，也可能写 {"exports":[...]}，或不带日期（用文件名里的日期兜底）
  const m = file.match(/(\d{4}-\d{2}-\d{2})/);
  return collectDecisions(raw, m ? m[1] : null);
}

/** 在某个日期（含同一天多期：2026-12-27.md、2026-12-27-2.md…）里按 repo 或 url 找对应精选条目 */
function digestItemFor(date, repo, url) {
  const r = (repo || '').toLowerCase();
  const u = (url || '').toLowerCase();
  if (!r && !u) return null;
  const entries = digestEntries()
    .filter((e) => e.date === date)
    .sort((a, b) => a.issue - b.issue);
  const match = (it) => (r && it.repo.toLowerCase() === r) || (u && (it.url.toLowerCase() === u || it.links.some((l) => l.toLowerCase() === u)));
  for (const e of entries) {
    const d = parseDigest(e.key);
    if (!d) continue;
    const hit = d.items.find(match);
    if (hit) return hit;
  }
  return null;
}

function syncInbox(opts = {}) {
  const history = loadHistory();
  if (history.error) return { ok: false, error: history.error, file: history.file };
  if (opts.init) {
    if (existsSync(history.file)) return { ok: true, skipped: 'exists', file: history.file };
    const skeleton = {
      schema: 'github-digest-muse-history/v1',
      updated_at: localIso(),
      source: 'Muse「每日精选 · 拍板」',
      note: '由 skills/muse-bridge/muse-digest-mcp.mjs sync 维护；Muse 侧把拍板结果写进 skills/muse-bridge/inbox/muse-decisions.json 即可。',
      days: [],
    };
    writeFileSync(history.file, JSON.stringify(skeleton, null, 2) + '\n', 'utf8');
    return { ok: true, initialized: true, file: history.file };
  }

  // 收集 inbox 文件
  const files = [];
  if (opts.from) {
    if (!existsSync(opts.from)) return { ok: false, error: `找不到输入文件：${opts.from}` };
    files.push(resolve(opts.from));
  } else if (existsSync(INBOX_DIR)) {
    for (const f of readdirSync(INBOX_DIR)) {
      if (!f.toLowerCase().endsWith('.json')) continue;
      const p = join(INBOX_DIR, f);
      if (statSync(p).isFile()) files.push(p);
    }
  }
  if (!files.length) return { ok: true, changed: 0, message: `inbox 里没有新的拍板文件（${INBOX_DIR}）`, file: history.file };

  // 现有规范数据 → map
  const byDay = new Map();
  for (const d of history.doc.days) byDay.set(d.date, new Map(d.items.map((it) => [((it.repo || it.url) || '').toLowerCase(), { ...it }])));

  const summary = [];
  const usedFiles = [];
  const errors = [];
  for (const f of files) {
    let dayMaps;
    try { dayMaps = parseInboxFile(f); } catch (e) { errors.push(`${f}: ${e.message}`); continue; }
    let changed = 0, skipped = 0, decided = 0;
    for (const [date, m] of dayMaps) {
      if (!byDay.has(date)) byDay.set(date, new Map());
      const dst = byDay.get(date);
      for (const [key, it] of m) {
        const dg = digestItemFor(date, it.repo, it.url);
        const enrich = dg ? { repo: dg.repo, url: dg.url, title: dg.title, rank: dg.rank, category: dg.category } : {};
        const prev = dst.get(key) || {};
        const next = { ...prev, ...enrich, ...Object.fromEntries(Object.entries(it).filter(([, v]) => v !== null && v !== undefined && v !== '')) };
        if (!next.repo && key) next.repo = it.repo || '';
        if (!next.url) next.url = it.url || (next.repo ? `https://github.com/${next.repo}` : '');
        const same = JSON.stringify(prev) === JSON.stringify(next);
        if (same) skipped++; else { dst.set(key, next); changed++; }
        if (next.decision) decided++;
      }
    }
    summary.push({ file: f, changed, skipped, decided });
    usedFiles.push(f);
  }

  const days = [...byDay.keys()].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && byDay.get(d).size).sort().reverse()
    .map((date) => ({ date, items: sortItems([...byDay.get(date).values()].map(withLabels)) }));
  const doc = {
    schema: 'github-digest-muse-history/v1',
    updated_at: localIso(),
    source: history.doc.source || 'Muse「每日精选 · 拍板」',
    days,
  };
  const tmp = `${history.file}.tmp-${process.pid}`;
  writeFileSync(tmp, JSON.stringify(doc, null, 2) + '\n', 'utf8');
  renameSync(tmp, history.file);

  // 归档已处理的 inbox 文件
  const totalChanged = summary.reduce((a, s) => a + s.changed, 0);
  if (!opts.from && totalChanged + summary.reduce((a, s) => a + s.skipped, 0) > 0) {
    const processed = join(INBOX_DIR, 'processed');
    mkdirSync(processed, { recursive: true });
    const stamp = localIso().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    for (const f of usedFiles) {
      try { renameSync(f, join(processed, `${stamp}-${f.split(/[\\/]/).pop()}`)); } catch { /* ignore */ }
    }
  }
  return { ok: true, changed: totalChanged, file: history.file, summary, errors, totals: countDays(days) };
}

function countDays(days) {
  const totals = { adopted: 0, kept: 0, skipped: 0, undecided: 0, days: days.length };
  for (const d of days) for (const it of d.items) totals[it.decision || 'undecided']++;
  return totals;
}

function historyStatus() {
  const h = loadHistory();
  if (h.error) return { exists: h.exists, file: h.file, error: h.error };
  const days = h.doc.days.map((d) => ({ date: d.date, counts: { adopted: 0, kept: 0, skipped: 0, undecided: 0 } }));
  h.doc.days.forEach((d, i) => d.items.forEach((it) => { days[i].counts[it.decision || 'undecided']++; }));
  return { exists: h.exists, file: h.file, updated_at: h.doc.updated_at, totals: countDays(h.doc.days.length ? h.doc.days.map((d) => ({ items: d.items.map(withLabels) })) : []), days };
}

// ───────────────────────────── MCP 工具定义 ─────────────────────────────

const TOOLS = [
  {
    name: 'list_digests',
    description: '列出每日精选目录（--root / DIGEST_ROOT）里产出的所有每日精选：日期、期号（同一天多期时 issue=1/2/3…）、标题、条数和每条仓库（新→旧）。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_digest',
    description: '读取某一期 GitHub 每日精选（5 条）：每条含 排名/仓库/链接/分类标签/是什么（人话）/为什么值得看/怎么用/链接。date 省略时返回最新一期（最新日期、同一天最大期号）。',
    inputSchema: {
      type: 'object',
      properties: { date: { type: 'string', description: 'YYYY-MM-DD（当天第1期，如 2026-12-27）或 YYYY-MM-DD-N（同一天第N期，N≥2，如 2026-12-27-2）；省略=最新一期' } },
      additionalProperties: false,
    },
  },
  {
    name: 'list_recommended',
    description: '列出近 N 天已经推荐过的 GitHub 项目（去重清单 已推荐.md），用于避免重复推荐。days 默认 30；days=0 返回全部。',
    inputSchema: {
      type: 'object',
      properties: { days: { type: 'integer', description: '往前看多少天，默认 30；0=全部', minimum: 0 } },
      additionalProperties: false,
    },
  },
  {
    name: 'search_recommended',
    description: '在已推荐清单里按 owner/repo、链接或日期做不区分大小写的搜索。',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: '关键词，例如 blender、2026-12' } },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_muse_history',
    description: '读取在 Muse「每日精选 · 拍板」里对每日精选的拍板结果（已采纳/已保留/已跳过、分数、时间），来自 <root>/muse-history.json。',
    inputSchema: {
      type: 'object',
      properties: { date: { type: 'string', description: 'YYYY-MM-DD；省略=返回全部日期的汇总' } },
      additionalProperties: false,
    },
  },
  {
    name: 'get_feed',
    description: '生成/读取给 Muse「每日精选 · 拍板」空间用的 feed 数据结构（date、issue、issue_label、title、每条的 id/rank/repo/title/url/category/score/what/why/how 以及已有拍板结果；同一天多期 date 相同、靠 issue 区分）。',
    inputSchema: {
      type: 'object',
      properties: { date: { type: 'string', description: 'YYYY-MM-DD（第1期）或 YYYY-MM-DD-N（第N期，N≥2，如 2026-12-27-2）；省略=最新一期' } },
      additionalProperties: false,
    },
  },
];

function callTool(name, args = {}) {
  switch (name) {
    case 'list_digests': return listDigests();
    case 'get_digest': return getDigest(args.date);
    case 'list_recommended': return listRecommended(args.days);
    case 'search_recommended': return searchRecommended(args.query);
    case 'get_muse_history': return getMuseHistory(args.date);
    case 'get_feed': return buildFeed(args.date);
    default: throw new Error(`未知工具：${name}（可用：${TOOLS.map((t) => t.name).join(', ')}）`);
  }
}

// ───────────────────────────── JSON-RPC / MCP 处理 ─────────────────────────────

function rpcResult(id, result) { return { jsonrpc: '2.0', id, result }; }
function rpcError(id, code, message) { return { jsonrpc: '2.0', id, error: { code, message } }; }

function handleRpc(msg) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return msg && msg.id !== undefined ? rpcError(msg.id, -32600, 'Invalid Request') : null;
  }
  const isNotification = msg.id === undefined || msg.id === null;
  const { id, method, params } = msg;
  try {
    if (method === 'initialize') {
      const pv = params && typeof params.protocolVersion === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.protocolVersion) ? params.protocolVersion : DEFAULT_PROTOCOL;
      return rpcResult(id, {
        protocolVersion: pv,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        instructions: '每日精选数据源（只读 <root>：--root 或 DIGEST_ROOT 指定；支持同一天多期：YYYY-MM-DD.md=第1期，YYYY-MM-DD-N.md=第N期）。先用 list_digests / get_digest 看精选，用 list_recommended / search_recommended 去重，用 get_muse_history 看 Muse 里的拍板结果。',
      });
    }
    if (method === 'notifications/initialized' || method === 'notifications/cancelled') return null;
    if (isNotification) return null;
    if (method === 'ping') return rpcResult(id, {});
    if (method === 'tools/list') return rpcResult(id, { tools: TOOLS });
    if (method === 'tools/call') {
      const name = params && params.name;
      const args = (params && params.arguments) || {};
      try {
        const out = callTool(name, args);
        const failed = out && typeof out === 'object' && typeof out.error === 'string';
        return rpcResult(id, { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], isError: failed });
      } catch (e) {
        return rpcResult(id, { content: [{ type: 'text', text: JSON.stringify({ error: e.message }) }], isError: true });
      }
    }
    if (method === 'resources/list') return rpcResult(id, { resources: [] });
    if (method === 'prompts/list') return rpcResult(id, { prompts: [] });
    return rpcError(id, -32601, `Method not found: ${method}`);
  } catch (e) {
    return isNotification ? null : rpcError(id, -32603, e.message || String(e));
  }
}

function startStdio() {
  process.stderr.write(`[${SERVER_NAME}] stdio MCP server 已启动，数据目录：${ROOT}\n`);
  let buf = '';
  const onLine = (line) => {
    const t = line.trim();
    if (!t) return;
    let msg;
    try { msg = JSON.parse(t); } catch (e) { process.stdout.write(JSON.stringify(rpcError(null, -32700, 'Parse error')) + '\n'); return; }
    if (Array.isArray(msg)) {
      const out = msg.map(handleRpc).filter(Boolean);
      if (out.length) process.stdout.write(JSON.stringify(out) + '\n');
    } else {
      const res = handleRpc(msg);
      if (res) process.stdout.write(JSON.stringify(res) + '\n');
    }
  };
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      onLine(line);
    }
  });
  process.stdin.on('end', () => {
    if (buf.trim()) onLine(buf);
    process.exit(0);
  });
}

function startHttp(addr) {
  let host = '127.0.0.1', port = 8765;
  if (addr) {
    const m = String(addr).match(/^([^:]+):(\d+)$/);
    if (m) { host = m[1]; port = Number(m[2]); } else if (/^\d+$/.test(String(addr))) port = Number(addr);
  }
  if (host !== '127.0.0.1' && host !== 'localhost') {
    process.stderr.write(`[${SERVER_NAME}] 只允许绑定 127.0.0.1/localhost（收到 ${host}），已改回 127.0.0.1\n`);
    host = '127.0.0.1';
  }
  const sendJson = (res, code, obj) => {
    const body = JSON.stringify(obj);
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body) });
    res.end(body);
  };
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, `http://${host}:${port}`);
    if (req.method === 'GET' && u.pathname === '/health') {
      return sendJson(res, 200, { ok: true, server: SERVER_NAME, version: SERVER_VERSION, root: ROOT, tools: TOOLS.map((t) => t.name) });
    }
    if (req.method === 'GET' && u.pathname === '/digest') {
      return sendJson(res, 200, getDigest(u.searchParams.get('date') || undefined));
    }
    if (req.method === 'GET' && u.pathname === '/digests') return sendJson(res, 200, listDigests());
    if (req.method === 'GET' && u.pathname === '/recommended') {
      return sendJson(res, 200, listRecommended(u.searchParams.get('days') || undefined));
    }
    if (req.method === 'GET' && u.pathname === '/muse-history') {
      return sendJson(res, 200, getMuseHistory(u.searchParams.get('date') || undefined));
    }
    if (req.method === 'POST' && (u.pathname === '/mcp' || u.pathname === '/')) {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        let msg;
        try { msg = JSON.parse(body || 'null'); } catch { return sendJson(res, 400, rpcError(null, -32700, 'Parse error')); }
        if (Array.isArray(msg)) {
          const out = msg.map(handleRpc).filter(Boolean);
          if (!out.length) { res.writeHead(202); return res.end(); }
          return sendJson(res, 200, out);
        }
        const out = handleRpc(msg);
        if (!out) { res.writeHead(202); return res.end(); }
        return sendJson(res, 200, out);
      });
      return;
    }
    sendJson(res, 404, { error: 'not found', endpoints: ['POST /mcp', 'GET /health', 'GET /digest?date=', 'GET /digests', 'GET /recommended?days=', 'GET /muse-history?date='] });
  });
  server.on('error', (e) => {
    process.stderr.write(`[${SERVER_NAME}] HTTP 启动失败：${e.message}\n`);
    process.exit(1);
  });
  server.listen(port, host, () => {
    process.stderr.write(`[${SERVER_NAME}] HTTP MCP server 监听 http://${host}:${port}/mcp （数据目录 ${ROOT}）\n`);
  });
}

// ───────────────────────────── 自检 ─────────────────────────────

function spawnCollect(args, inputs, timeoutMs = 15000) {
  return new Promise((resolveP) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...args], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', (c) => { out += c.toString('utf8'); });
    child.stderr.on('data', (c) => { err += c.toString('utf8'); });
    const timer = setTimeout(() => { try { child.kill(); } catch { /* */ } }, timeoutMs);
    child.on('close', () => { clearTimeout(timer); resolveP({ out, err }); });
    if (inputs && inputs.length) {
      // 顺序发送，每行一条 JSON-RPC；全部发完后关闭 stdin
      child.stdin.write(inputs.map((x) => JSON.stringify(x)).join('\n') + '\n');
      child.stdin.end();
    }
  });
}

async function selftest(rootOverride, httpPort) {
  const lines = [];
  const ok = (b) => (b ? 'PASS' : 'FAIL');
  let failed = 0;
  const check = (cond, label, detail) => { if (!cond) failed++; lines.push(`[${ok(cond)}] ${label}${detail ? ' — ' + detail : ''}`); };

  // 1) 解析（单期 + 同一天多期）
  const entries = digestEntries();
  const keys = entries.map((e) => e.key);
  check(entries.length > 0, '找到精选文件', keys.join(', '));
  const firstIssue = entries.find((e) => e.issue === 1) || entries[entries.length - 1];
  const targetDate = firstIssue ? firstIssue.key : null;
  const d = getDigest(targetDate);
  check(!d.error && d.items.length === 5, `直接解析 get_digest(${targetDate})`, d.error || `${d.items.length} 条，${d.issue_label}`);
  if (d.items) d.items.forEach((it) => lines.push(`        ${it.rank}. ${it.repo}  [${it.category}]  ${it.url}`));

  const multi = entries.filter((e) => e.issue > 1);
  if (multi.length) {
    const m1 = multi[0]; // 最新的一期多期文件（日期最新、期号最大）
    const d2 = getDigest(m1.key);
    check(!d2.error && d2.items.length === 5, `get_digest('${m1.key}')（同一天第${m1.issue}期）`, d2.error || `${d2.items.length} 条`);
    if (d2.items) d2.items.forEach((it) => lines.push(`        ${it.rank}. ${it.repo}  [${it.category}]  ${it.url}`));
    check(!d2.error && d2.date === m1.date && d2.issue === m1.issue && d2.issue_label === `第${m1.issue}期`, `${m1.key} 的 date 仍是同一天 + 期号正确`, `date=${d2.date} issue=${d2.issue} (${d2.issue_label})`);
    check(!d2.error && new RegExp(`（第${m1.issue}期）`).test(d2.title || ''), `${m1.key} 标题带期号`, d2.title);
    check(!d2.error && d2.items.length === 5 && d2.items.every((it) => it.what && it.why && it.how && it.url && it.category), `${m1.key} 每条都有 what/why/how/url/category`, '');
    const d1 = getDigest(m1.date);
    check(!d1.error && d1.issue === 1 && d1.items.length === 5, `get_digest('${m1.date}') 仍返回第1期`, d1.error || `issue=${d1.issue}，首条 ${d1.items[0] && d1.items[0].repo}`);
    const id1 = new Set((d1.items || []).map((it) => it.id));
    check(!d2.error && d2.items.length > 0 && d2.items.every((it) => !id1.has(it.id)), `${m1.key} 的 item id 不与第1期重复`, d2.items && d2.items[0] ? `例：${d2.items[0].id}` : '');
    const f2 = buildFeed(m1.key);
    check(!f2.error && f2.date === m1.date && f2.issue === m1.issue && f2.issue_label === `第${m1.issue}期` && f2.title === d2.title && f2.item_count === 5,
      `buildFeed('${m1.key}')`, f2.error || `${f2.title} / date=${f2.date} / issue=${f2.issue} / item_count=${f2.item_count}`);
    check(!f2.error && f2.items.length === 5 && f2.items.every((it) => it.id.startsWith(`${m1.key}-`)), `buildFeed('${m1.key}') item id 带期号前缀`, f2.items && f2.items[0] ? f2.items[0].id : '');
    const fLatest = buildFeed();
    check(!fLatest.error && fLatest.issue_key === entries[0].key, 'buildFeed() 省略参数=最新一期', fLatest.error || `${fLatest.issue_key}（${fLatest.title}）`);
    const ld = listDigests();
    check(ld.count === entries.length && ld.digests.some((x) => x.key === m1.date) && ld.digests.some((x) => x.key === m1.key), 'list_digests 列出全部期（含同一天多期）', ld.digests.map((x) => `${x.key}[${x.issue_label}]`).join(', '));
    const h1 = digestItemFor(m1.date, d1.items[0].repo, d1.items[0].url);
    const h2 = digestItemFor(m1.date, d2.items[0].repo, d2.items[0].url);
    check(h1 && h1.repo === d1.items[0].repo && h2 && h2.repo === d2.items[0].repo, 'digestItemFor 按 repo/url 在该日期的两期里都能匹配', `${h1 && h1.repo} | ${h2 && h2.repo}`);
    check(h1 && h1.id.startsWith(`${m1.date}-`) && h2 && h2.id.startsWith(`${m1.key}-`), 'digestItemFor 第1期/第2期各归各的', `${h1 && h1.id} | ${h2 && h2.id}`);
  } else {
    lines.push('[SKIP] 同一天多期检查 — 当前 root 里没有 YYYY-MM-DD-N.md');
  }

  const rec = listRecommended(0);
  check(rec.count >= 5, 'list_recommended(0)（全部）', `${rec.count}/${rec.total_all} 条`);
  const rec30 = listRecommended(30);
  check(rec30 && Array.isArray(rec30.items) && typeof rec30.cutoff === 'string', 'list_recommended(30) 结构正常', `${rec30.count} 条，cutoff=${rec30.cutoff}`);
  const sr = searchRecommended('blender');
  check(sr.count >= 1, "search_recommended('blender')", sr.items.map((x) => x.repo).join(', '));

  // 1b) CLI feed 到临时目录（不碰真实 feed/；验证 dated 文件名 / latest.* / 省略参数取最新一期）
  const latestKey = entries.length ? entries[0].key : null;
  const tmpFeed = join(tmpdir(), `muse-bridge-selftest-feed-${process.pid}`);
  try {
    rmSync(tmpFeed, { recursive: true, force: true });
    const fout = await spawnCollect(['--root', ROOT, '--feed-dir', tmpFeed, 'feed', latestKey]);
    let latestFeed = null;
    try { latestFeed = JSON.parse(readText(join(tmpFeed, 'latest.json'))); } catch { /* */ }
    check(latestFeed && latestFeed.issue_key === latestKey && existsSync(join(tmpFeed, `${latestKey}.json`)) && existsSync(join(tmpFeed, 'latest.md')),
      `CLI feed ${latestKey} → ${latestKey}.json / latest.json / latest.md`, latestFeed ? latestFeed.title : fout.err.slice(0, 200));
    rmSync(join(tmpFeed, 'latest.json'), { force: true });
    await spawnCollect(['--root', ROOT, '--feed-dir', tmpFeed, 'feed']);
    let defaultFeed = null;
    try { defaultFeed = JSON.parse(readText(join(tmpFeed, 'latest.json'))); } catch { /* */ }
    check(defaultFeed && defaultFeed.issue_key === latestKey, 'CLI feed（不带参数）取最新一期', defaultFeed ? `${defaultFeed.issue_key} / ${defaultFeed.title}` : '');
    if (multi.length && keys.includes(multi[0].date)) {
      rmSync(join(tmpFeed, 'latest.json'), { force: true });
      await spawnCollect(['--root', ROOT, '--feed-dir', tmpFeed, 'feed', multi[0].date]);
      let firstFeed = null;
      try { firstFeed = JSON.parse(readText(join(tmpFeed, 'latest.json'))); } catch { /* */ }
      check(firstFeed && firstFeed.issue_key === multi[0].date && firstFeed.issue === 1, `CLI feed ${multi[0].date} 仍单独生成第1期`, firstFeed ? `${firstFeed.issue_key} / ${firstFeed.title}` : '');
    }
  } catch (e) {
    check(false, 'CLI feed 临时目录', e.message);
  } finally {
    try { rmSync(tmpFeed, { recursive: true, force: true }); } catch { /* */ }
  }

  // 2) stdio MCP 端到端
  const rpcInputs = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'selftest', version: '1.0' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_digest', arguments: { date: targetDate } } },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'list_recommended', arguments: { days: 30 } } },
    { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'search_recommended', arguments: { query: 'github' } } },
    { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'get_muse_history', arguments: {} } },
    { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'get_digest', arguments: {} } },
    { jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'list_digests', arguments: {} } },
  ];
  const baseArgs = ['--root', ROOT];
  const r = await spawnCollect(baseArgs, rpcInputs);
  const resps = r.out.split(/\r?\n/).filter((l) => l.trim()).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const byId = new Map(resps.map((x) => [x.id, x]));
  check(byId.has(1) && byId.get(1).result && byId.get(1).result.serverInfo && byId.get(1).result.serverInfo.name === SERVER_NAME, 'stdio initialize', JSON.stringify(byId.get(1) && byId.get(1).result && byId.get(1).result.serverInfo));
  const tools = byId.get(2) && byId.get(2).result && byId.get(2).result.tools;
  check(Array.isArray(tools) && ['list_digests', 'get_digest', 'list_recommended', 'search_recommended'].every((n) => tools.some((t) => t.name === n)), 'stdio tools/list', tools ? tools.map((t) => t.name).join(', ') : 'no tools');
  const call3 = byId.get(3) && byId.get(3).result;
  let gd = null;
  try { gd = JSON.parse(call3.content[0].text); } catch { /* */ }
  check(call3 && !call3.isError && gd && gd.items && gd.items.length === 5, `stdio tools/call get_digest('${targetDate}')`, gd && gd.items ? `${gd.items.length} 条：` + gd.items.map((i) => i.repo).join(' | ') : r.err.slice(0, 200));
  check(byId.get(4) && byId.get(4).result && !byId.get(4).result.isError, 'stdio tools/call list_recommended', '');
  check(byId.get(5) && byId.get(5).result && !byId.get(5).result.isError, 'stdio tools/call search_recommended', '');
  check(byId.get(6) && byId.get(6).result && !byId.get(6).result.isError, 'stdio tools/call get_muse_history', '');
  const call7 = byId.get(7) && byId.get(7).result;
  let gl = null;
  try { gl = JSON.parse(call7.content[0].text); } catch { /* */ }
  check(call7 && !call7.isError && gl && gl.key === latestKey && gl.items && gl.items.length === 5, 'stdio tools/call get_digest（省略 date=最新一期）', gl && gl.key ? `${gl.key} / ${gl.title}` : r.err.slice(0, 200));
  const call8 = byId.get(8) && byId.get(8).result;
  let ld8 = null;
  try { ld8 = JSON.parse(call8.content[0].text); } catch { /* */ }
  check(call8 && !call8.isError && ld8 && ld8.count === entries.length, 'stdio tools/call list_digests', ld8 ? ld8.digests.map((x) => x.key).join(', ') : r.err.slice(0, 200));

  // 3) HTTP 端到端
  const port = httpPort || 18765;
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--root', ROOT, '--http', `127.0.0.1:${port}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let httpErr = '';
  child.stderr.on('data', (c) => { httpErr += c.toString('utf8'); });
  try {
    let health = null;
    for (let i = 0; i < 40 && !health; i++) {
      await new Promise((r2) => setTimeout(r2, 150));
      try { health = await (await fetch(`http://127.0.0.1:${port}/health`)).json(); } catch { /* retry */ }
    }
    check(health && health.ok, `HTTP GET /health (127.0.0.1:${port})`, health ? health.server : httpErr.slice(0, 200));
    const initResp = await (await fetch(`http://127.0.0.1:${port}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'selftest', version: '1.0' } } }) })).json();
    check(initResp && initResp.result && initResp.result.serverInfo.name === SERVER_NAME, 'HTTP POST /mcp initialize', '');
    const callResp = await (await fetch(`http://127.0.0.1:${port}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'get_digest', arguments: { date: targetDate } } }) })).json();
    let hd = null;
    try { hd = JSON.parse(callResp.result.content[0].text); } catch { /* */ }
    check(hd && hd.items && hd.items.length === 5, `HTTP POST /mcp tools/call get_digest('${targetDate}')`, hd && hd.items ? `${hd.items.length} 条` : JSON.stringify(callResp).slice(0, 200));
    const callLatest = await (await fetch(`http://127.0.0.1:${port}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_digest', arguments: {} } }) })).json();
    let hdl = null;
    try { hdl = JSON.parse(callLatest.result.content[0].text); } catch { /* */ }
    check(hdl && hdl.key === latestKey && hdl.items && hdl.items.length === 5, 'HTTP POST /mcp tools/call get_digest（省略 date=最新一期）', hdl && hdl.key ? `${hdl.key} / ${hdl.title}` : JSON.stringify(callLatest).slice(0, 200));
    const digResp = await (await fetch(`http://127.0.0.1:${port}/digest?date=${encodeURIComponent(latestKey)}`)).json();
    check(digResp && digResp.key === latestKey && digResp.items && digResp.items.length === 5, `HTTP GET /digest?date=${latestKey}`, digResp && digResp.key ? digResp.title : JSON.stringify(digResp).slice(0, 200));
  } catch (e) {
    check(false, 'HTTP 端到端', e.message);
  } finally {
    try { child.kill(); } catch { /* */ }
  }

  lines.push('');
  lines.push(failed === 0 ? `SELFTEST OK（root=${ROOT}）` : `SELFTEST FAILED：${failed} 项失败（root=${ROOT}）`);
  return { text: lines.join('\n'), failed };
}

// ───────────────────────────── CLI ─────────────────────────────

function parseArgv(argv) {
  const rest = [];
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') { ROOT = resolve(argv[++i]); }
    else if (a === '--feed-dir') { FEED_DIR = resolve(argv[++i]); }
    else if (a === '--inbox-dir') { INBOX_DIR = resolve(argv[++i]); }
    else if (a === '--from') { opts.from = resolve(argv[++i]); }
    else if (a === '--http') {
      const next = argv[i + 1];
      if (next && !next.startsWith('-')) { opts.http = next; i++; } else opts.http = '127.0.0.1:8765';
    }
    else if (a === '--status') opts.status = true;
    else if (a === '--init') opts.init = true;
    else if (a === '-h' || a === '--help') opts.help = true;
    else rest.push(a);
  }
  return { rest, opts };
}

const HELP = `GitHub 每日精选 ↔ Muse 桥（${SERVER_NAME} v${SERVER_VERSION}）

  node muse-digest-mcp.mjs                    启动 MCP server（stdio）
  node muse-digest-mcp.mjs --http [host:port] 启动 MCP server（本地 HTTP，默认 127.0.0.1:8765，POST /mcp）
  node muse-digest-mcp.mjs feed [YYYY-MM-DD | YYYY-MM-DD-N]
                                              生成 feed/<期>.json、feed/latest.json、feed/latest.md（省略=最新一期；
                                              YYYY-MM-DD=当天第1期，YYYY-MM-DD-N=同一天第N期，如 2026-12-27-2）
  node muse-digest-mcp.mjs sync [--from <file>]  把 inbox/*.json 里的 Muse 拍板结果并入 muse-history.json
  node muse-digest-mcp.mjs sync --status      查看 muse-history.json 现状
  node muse-digest-mcp.mjs sync --init        不存在时创建 muse-history.json 骨架
  node muse-digest-mcp.mjs call <tool> [json] 直接调用工具（调试）
  node muse-digest-mcp.mjs selftest           自检（解析 + MCP stdio + HTTP 端到端）

通用参数：--root <dir>  --feed-dir <dir>  --inbox-dir <dir>
`;

async function main() {
  const { rest, opts } = parseArgv(process.argv.slice(2));
  const cmd = rest[0] || '';
  if (opts.help || cmd === 'help') { process.stdout.write(HELP); return; }

  if (cmd === '') {
    if (opts.http !== undefined) startHttp(opts.http);
    else startStdio();
    return;
  }
  if (cmd === 'feed') {
    const out = writeFeed(rest[1]);
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
    if (out.error) process.exitCode = 1;
    return;
  }
  if (cmd === 'sync') {
    if (opts.status) { process.stdout.write(JSON.stringify(historyStatus(), null, 2) + '\n'); return; }
    const out = syncInbox({ from: opts.from, init: opts.init });
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
    if (!out.ok) process.exitCode = 1;
    return;
  }
  if (cmd === 'call') {
    const tool = rest[1];
    let args = {};
    if (rest[2]) { try { args = JSON.parse(rest[2]); } catch (e) { process.stderr.write(`参数不是合法 JSON：${e.message}\n`); process.exit(2); } }
    const out = callTool(tool, args);
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
    if (out && out.error) process.exitCode = 1;
    return;
  }
  if (cmd === 'selftest') {
    const { text, failed } = await selftest(rest[1], rest[2] ? Number(rest[2]) : undefined);
    process.stdout.write(text + '\n');
    if (failed) process.exitCode = 1;
    return;
  }
  process.stderr.write(`未知命令：${cmd}\n\n${HELP}`);
  process.exitCode = 2;
}

main().catch((e) => { process.stderr.write(`fatal: ${e.stack || e}\n`); process.exit(1); });

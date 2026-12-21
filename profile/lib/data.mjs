import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const config = JSON.parse(fs.readFileSync(path.join(root, 'profile/config.json'), 'utf8'));

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hashSeed = (str) => [...String(str)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

const iso = (d) => d.toISOString().slice(0, 10);

/** Clearly labelled sample data, used only when profile/data/github.json does not exist. */
function sample() {
  const r = rng(20261221);
  const end = new Date(Date.UTC(2026, 11, 21));
  const days = [];
  for (let i = 400; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 864e5);
    const weekend = [0, 6].includes(d.getUTCDay());
    let n = r() < (weekend ? 0.35 : 0.7) ? Math.ceil(r() * r() * 9) : 0;
    if (i >= 60 && i <= 83) n = Math.max(n, 1 + Math.floor(r() * 4)); // a visible streak
    days.push([iso(d), n]);
  }
  return {
    sample: true,
    login: config.username,
    stats: { commits: 842, prs: 37, issues: 12, stars: 58, repos: 21 },
    total: days.reduce((s, [, n]) => s + n, 0),
    days,
    languages: [
      { name: 'JavaScript', size: 41 }, { name: 'TypeScript', size: 27 }, { name: 'HTML', size: 14 },
      { name: 'CSS', size: 10 }, { name: 'Python', size: 5 }, { name: 'Shell', size: 3 },
    ],
  };
}

export function loadData() {
  const file = path.join(root, 'profile/data/github.json');
  if (fs.existsSync(file)) {
    try { return { ...JSON.parse(fs.readFileSync(file, 'utf8')), sample: false }; } catch { /* fall through */ }
  }
  return sample();
}

/** All-time streak numbers from [date,count] pairs sorted by date. */
export function streaks(days) {
  const runs = [];
  let cur = null;
  for (const [date, n] of days) {
    if (n > 0) {
      if (cur) cur.end = date, cur.len++;
      else cur = { start: date, end: date, len: 1 };
    } else if (cur) { runs.push(cur); cur = null; }
  }
  if (cur) runs.push(cur);
  const lastDate = days.length ? days[days.length - 1][0] : null;
  const lastN = days.length ? days[days.length - 1][1] : 0;
  let current = null;
  if (cur && cur.end === lastDate) current = cur;
  else if (runs.length && lastN === 0 && days.length > 1) {
    // today still empty: a run that ended yesterday is still alive
    const prev = days[days.length - 2];
    const r = runs.find((x) => x.end === prev[0]);
    if (r) current = r;
  }
  const longest = runs.reduce((b, r) => (!b || r.len > b.len ? r : b), null);
  return { current, longest, lastDate };
}

/** The last 53 weeks (Sunday first) as columns of 7 cells, like the GitHub graph. */
export function yearGrid(days) {
  const map = new Map(days);
  const lastDate = days[days.length - 1][0];
  const last = new Date(lastDate + 'T00:00:00Z');
  const start = new Date(last.getTime() - (52 * 7 + last.getUTCDay()) * 864e5);
  const cols = [];
  let max = 0;
  for (let w = 0; w < 53; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start.getTime() + (w * 7 + d) * 864e5);
      const key = iso(dt);
      if (dt > last) { col.push(null); continue; }
      const n = map.get(key) ?? 0;
      max = Math.max(max, n);
      col.push({ date: key, n });
    }
    cols.push(col);
  }
  for (const col of cols) for (const c of col) if (c) c.level = c.n === 0 ? 0 : Math.min(4, Math.ceil((c.n / max) * 4));
  return { cols, max };
}

const MONTHS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
export const monthName = (i) => MONTHS[i];
export function fmtDate(date, withYear = true) {
  const [y, m, d] = date.split('-').map(Number);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}${withYear ? `/${y}` : ''}`;
}
export const fmtNum = (n) => n.toLocaleString('de-DE');
export const compact = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}k` : fmtNum(n));

import crypto from 'node:crypto';
import * as simpleIcons from 'simple-icons';
import { Card, ramp, wrap, clip, r1 } from './svg.mjs';
import { pixelText } from './font5x7.mjs';
import { config, rng, hashSeed, streaks, yearGrid, fmtDate, fmtNum, compact, monthName } from './data.mjs';

const W = 1280;
const HALF = 630;

/* ------------------------------------------------------------------ header */
export function header(theme, photo, mode) {
  const c = new Card({ w: W, h: 420, theme, T: 13, title: `${config.shortName}, ${config.location}`, desc: 'Đầu trang: ảnh pixel-art và tên trên lưới ô vuông.' });
  const L = theme.squares;
  const shades = ramp(theme.photo, 7);
  const levels = mode === 'dark' ? photo.dark : photo.light;

  // Photo: 40x40 rounded squares.
  const p = 8.5, s = 7.2, x0 = 40, y0 = 40;
  let out = '';
  for (let j = 0; j < photo.N; j++) for (let i = 0; i < photo.N; i++) {
    const lv = levels[j * photo.N + i];
    out += c.rect(x0 + i * p, y0 + j * p, s, s, { fill: shades[lv], rx: 2, cls: c.cls('pop', (i + j) * 0.03) });
  }
  c.add(`<g>${out}</g>`);

  // Name grid: starts as a random contribution graph, then the name lights up left to right.
  const { cells, cols: nameCols } = pixelText(config.shortName);
  const areaX = 440, areaW = 800;
  const pitch = Math.min(20, areaW / (nameCols + 6));
  const sq = pitch * 0.82;
  const gCols = Math.floor(areaW / pitch), gRows = 9;
  const gy = 70;
  const startCol = Math.floor((gCols - nameCols) / 2);
  const lit = new Set(cells.map(([cc, rr]) => `${cc + startCol},${rr + 1}`));
  const rnd = rng(hashSeed(config.username));
  let grid = '';
  for (let col = 0; col < gCols; col++) for (let row = 0; row < gRows; row++) {
    const v = rnd();
    const lv = v < 0.4 ? 0 : v < 0.76 ? 1 : v < 0.98 ? 2 : 3;
    grid += c.rect(areaX + col * pitch, gy + row * pitch, sq, sq, { fill: L[lv], rx: 3, cls: c.cls('pop', col * 0.035 + row * 0.01) });
  }
  c.add(`<g>${grid}</g>`);

  let name = '', mask = '';
  for (const key of lit) {
    const [col, row] = key.split(',').map(Number);
    const x = areaX + col * pitch, y = gy + row * pitch;
    name += c.rect(x, y, sq, sq, { fill: L[4], rx: 3, cls: c.cls('pop', 2.2 + (col - startCol) * 0.06) });
    mask += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(sq)}" height="${r1(sq)}" rx="3" fill="#fff"/>`;
  }
  c.add(`<g>${name}</g>`);

  // Soft light sweeping across the lit name squares (masked to them).
  const nameX = areaX + startCol * pitch, nameW = nameCols * pitch;
  const gid = `sw-${mode}`;
  c.add(`<defs><linearGradient id="${gid}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${theme.glow}" stop-opacity="0"/><stop offset=".5" stop-color="${theme.glow}" stop-opacity=".8"/><stop offset="1" stop-color="${theme.glow}" stop-opacity="0"/></linearGradient>`
    + `<mask id="nm-${mode}" maskUnits="userSpaceOnUse" x="${areaX}" y="${gy}" width="${areaW}" height="${gRows * pitch}">${mask}</mask></defs>`
    + `<g mask="url(#nm-${mode})"><rect class="x sweep" x="${r1(nameX - 160)}" y="${gy}" width="140" height="${r1(gRows * pitch)}" fill="url(#${gid})"/></g>`);
  const travel = r1(nameW + 200);
  c.extraCss += `@keyframes sweep{0%,34%{transform:translateX(0)}52%,100%{transform:translateX(${travel}px)}}.sweep{animation:sweep 13s ease-in-out infinite}`;

  // Username, role and location.
  c.add(c.text(areaX, 44, `~/${config.username}`, { size: 18, fill: theme.sub, cls: c.cls('fade', 0.4) }));
  const ly = gy + gRows * pitch + 62;
  c.add(c.rect(areaX, ly - 16, 18, 18, { fill: L[3], rx: 4, cls: c.cls('pop', 3.0) }));
  c.add(c.text(areaX + 34, ly, clip(config.location, 40), { size: 28, weight: 700, cls: c.cls('slide', 3.1) }));
  return c;
}

/* ------------------------------------------------------------------ about */
export function about(theme) {
  const items = config.about;
  const rowH = 58, top = 128;
  const h = top + (items.length - 1) * rowH + 66;
  const T = 11;
  const c = new Card({ w: W, h, theme, T, title: 'Giới thiệu dưới dạng git log', desc: items.map((i) => `${i.message} (${i.date})`).join('; ') });
  const L = theme.squares;
  c.add(c.text(48, 62, '$ git log --graph --oneline', { size: 22, fill: theme.sub, cls: c.cls('fade', 0.1) }));
  c.add(c.rect(48, 84, W - 96, 1, { fill: theme.border }));

  const nodeX = 66;
  const len = (items.length - 1) * rowH;
  const endPct = Math.round(((0.4 + (items.length - 1) * 0.55 + 0.2) / T) * 1000) / 10;
  if (len > 0) {
    c.add(`<path class="x draw" d="M${nodeX} ${top} V${top + len}" stroke="${L[3]}" stroke-width="3" fill="none" stroke-dasharray="${len}" stroke-dashoffset="0"/>`);
    c.extraCss += `@keyframes draw{0%,2%{stroke-dashoffset:${len};opacity:1}${endPct}%,88%{stroke-dashoffset:0;opacity:1}93%,100%{stroke-dashoffset:0;opacity:0}}.draw{animation:draw ${T}s ease-out infinite both}`;
  }
  items.forEach((it, i) => {
    const y = top + i * rowH;
    const d = 0.4 + i * 0.55;
    c.add(c.rect(nodeX - 8, y - 8, 16, 16, { fill: i === 0 ? L[4] : L[3], rx: 4, cls: c.cls('pop', d) }));
    let x = 100;
    const size = 24, adv = size * 0.6;
    // `tag` in config.json replaces the usual 7-character hash; without it a hash of the message is used.
    const hash = it.tag ?? crypto.createHash('sha1').update(it.message).digest('hex').slice(0, 7);
    let line = c.text(x, y + 8, hash, { size, fill: L[3] });
    x += (hash.length + 1) * adv;
    if (i === 0) {
      const head = '(HEAD -> main)';
      line += c.text(x, y + 8, head, { size, weight: 700, fill: L[3] });
      x += (head.length + 1) * adv;
    }
    const room = Math.floor((W - 48 - 190 - x) / adv);
    line += c.text(x, y + 8, clip(it.message, room), { size });
    line += c.text(W - 48, y + 8, it.date, { size: 20, fill: theme.sub, anchor: 'end' });
    c.add(`<g class="${c.cls('slide', d + 0.1)}">${line}</g>`);
  });
  return c;
}

/* ------------------------------------------------------------------ streak */
const days = (n) => `${n} ngày`;
export function streak(theme, data) {
  const c = new Card({ w: W, h: 380, theme, T: 14, title: 'Biểu đồ đóng góp và chuỗi ngày', desc: 'Một năm đóng góp gần nhất, chuỗi dài nhất sáng lên từng ngày.' });
  const L = theme.squares;
  const { cols } = yearGrid(data.days);
  const st = streaks(data.days);
  const p = 17, s = 14, gx = 48, gy = 124;

  c.add(c.text(gx, 56, 'đóng góp trong 12 tháng qua', { size: 20, fill: theme.sub, cls: c.cls('fade', 0.1) }));

  // Month labels.
  let lastMonth = -1, labels = '';
  cols.forEach((col, i) => {
    const first = col.find(Boolean);
    if (!first) return;
    const m = Number(first.date.slice(5, 7)) - 1;
    const nextFirst = cols[i + 1] && cols[i + 1].find(Boolean);
    const shortFirst = i === 0 && nextFirst && Number(nextFirst.date.slice(5, 7)) - 1 !== m; // skip a cramped first label
    if (m !== lastMonth && i < 51 && !shortFirst) { labels += c.text(gx + i * p, gy - 14, monthName(m), { size: 14, fill: theme.sub }); }
    lastMonth = m;
  });
  c.add(`<g class="${c.cls('fade', 0.2)}">${labels}</g>`);

  // Base graph.
  const pos = new Map();
  let base = '';
  cols.forEach((col, i) => col.forEach((cell, j) => {
    if (!cell) return;
    const x = gx + i * p, y = gy + j * p;
    pos.set(cell.date, [x, y]);
    base += c.rect(x, y, s, s, { fill: L[cell.level], rx: 3, cls: c.cls('pop', i * 0.03 + j * 0.01) });
  }));
  c.add(`<g>${base}</g>`);

  // Longest streak (clipped to the visible year) lights up one day at a time.
  const visible = [...pos.keys()].sort();
  const dayN = new Map(data.days);
  let run = st.longest && st.longest.len ? st.longest : null;
  let inView = [];
  const collect = (r) => {
    const out = [];
    for (const d of visible) if (d >= r.start && d <= r.end && (dayN.get(d) ?? 0) > 0) out.push(d);
    return out;
  };
  if (run) inView = collect(run);
  let note = 'đang sáng: chuỗi dài nhất';
  if (inView.length === 0) {
    // the all-time record is older than the graph: highlight the best run inside the graph instead
    let best = null, cur = null;
    for (const d of visible) {
      if ((dayN.get(d) ?? 0) > 0) { if (cur) cur.push(d); else cur = [d]; if (!best || cur.length > best.length) best = cur; } else cur = null;
    }
    inView = best || [];
    note = 'đang sáng: chuỗi dài nhất trong năm qua';
  }
  const step = inView.length ? Math.min(0.07, 4.5 / inView.length) : 0;
  let ring = '';
  inView.forEach((d, i) => {
    const [x, y] = pos.get(d);
    ring += c.rect(x - 1, y - 1, s + 2, s + 2, { fill: L[4], stroke: theme.text, sw: 1.6, rx: 3.5, cls: c.cls('pop', 2.6 + i * step) });
  });
  c.add(`<g>${ring}</g>`);

  // Legend and key.
  const ly = gy + 7 * p + 36;
  let legend = c.text(gx, ly + 11, 'Ít', { size: 14, fill: theme.sub });
  L.forEach((col, i) => { legend += c.rect(gx + 48 + i * 20, ly, 14, 14, { fill: col, rx: 3 }); });
  legend += c.text(gx + 48 + 5 * 20 + 6, ly + 11, 'Nhiều', { size: 14, fill: theme.sub });
  c.add(`<g class="${c.cls('fade', 0.5)}">${legend}</g>`);
  if (inView.length) {
    const ky = ly + 44;
    c.add(`<g class="${c.cls('fade', 3.0)}">${c.rect(gx, ky, 16, 16, { fill: L[4], stroke: theme.text, sw: 1.6, rx: 3.5 })}${c.text(gx + 28, ky + 13, `${note} (${inView.length} ngày)`, { size: 16, fill: theme.sub })}</g>`);
  }

  // Numbers on the right.
  const rx = 1000;
  const first = data.days.find(([, n]) => n > 0);
  const blocks = [
    { n: fmtNum(data.total), label: 'TỔNG ĐÓNG GÓP', dates: first ? `${fmtDate(first[0])} – nay` : '—' },
    { n: st.current ? days(st.current.len) : '0 ngày', label: 'CHUỖI HIỆN TẠI', dates: st.current ? `${fmtDate(st.current.start, false)} – ${fmtDate(st.current.end, false)}` : 'chưa có chuỗi' },
    { n: st.longest ? days(st.longest.len) : '0 ngày', label: 'CHUỖI DÀI NHẤT', dates: st.longest ? `${fmtDate(st.longest.start)} – ${fmtDate(st.longest.end)}` : '—' },
  ];
  blocks.forEach((b, i) => {
    const y = 92 + i * 96;
    c.add(`<g class="${c.cls('slide', 0.6 + i * 0.3)}">${c.text(rx, y + 30, b.n, { size: 40, weight: 700, fill: i === 2 ? L[3] : theme.text })}${c.text(rx, y + 54, b.label, { size: 14, fill: theme.sub })}${c.text(rx, y + 76, b.dates, { size: 16 })}</g>`);
  });
  if (data.sample) c.add(c.sampleBadge(960));
  return c;
}

/* ------------------------------------------------------------------ stats */
export function stats(theme, data) {
  const c = new Card({ w: HALF, h: 340, theme, T: 12, title: 'Thống kê', desc: 'Commit, pull request, issue, sao và repo dưới dạng các tháp khối theo thang log.' });
  const L = theme.squares;
  const s = data.stats;
  const items = [['commit', s.commits], ['PR', s.prs], ['issue', s.issues], ['sao', s.stars], ['repo', s.repos]];
  const maxV = Math.max(10, ...items.map(([, v]) => v));
  const scaleMax = 10 ** Math.ceil(Math.log10(maxV + 1));
  const blocks = (v) => (v <= 0 ? 0 : Math.max(1, Math.round((Math.log10(v + 1) / Math.log10(scaleMax + 1)) * 9)));
  const base = 270, bh = 16, gap = 4, bw = 56, colW = (HALF - 60) / 5;
  c.add(c.text(40, 44, 'thống kê', { size: 20, fill: theme.sub, cls: c.cls('fade', 0.1) }));
  items.forEach(([label, v], i) => {
    const n = blocks(v);
    const cx = 30 + colW * i + colW / 2;
    const d0 = 0.3 + i * 0.2;
    let tower = '';
    for (let k = 0; k < n; k++) {
      const lv = Math.min(4, 1 + Math.floor((k * 4) / 9));
      tower += c.rect(cx - bw / 2, base - (k + 1) * (bh + gap) + gap, bw, bh, { fill: L[lv], rx: 3, cls: c.cls('drop', d0 + k * 0.08) });
    }
    c.add(`<g>${tower}</g>`);
    const top = base - n * (bh + gap) + gap;
    c.add(c.text(cx, top - 10, compact(v), { size: 20, weight: 700, anchor: 'middle', cls: c.cls('fade', d0 + n * 0.08 + 0.1) }));
    c.add(c.text(cx, base + 30, label, { size: 16, fill: theme.sub, anchor: 'middle', cls: c.cls('fade', d0) }));
  });
  c.add(c.text(HALF - 28, 44, 'thang log', { size: 13, fill: theme.sub, anchor: 'end' }));
  if (data.sample) c.add(c.sampleBadge());
  return c;
}

/* ------------------------------------------------------------------ languages */
export function languages(theme, data) {
  const c = new Card({ w: HALF, h: 340, theme, T: 12, title: 'Ngôn ngữ', desc: 'Lưới 10x10, mỗi ô vuông là 1% mã nguồn.' });
  const L = theme.squares;
  const total = data.languages.reduce((sum, l) => sum + l.size, 0) || 1;
  let top = data.languages.slice(0, 4).map((l) => ({ name: l.name, size: l.size }));
  const rest = data.languages.slice(4).reduce((sum, l) => sum + l.size, 0);
  if (rest > 0) top.push({ name: 'Khác', size: rest });
  // largest-remainder rounding so the squares add up to exactly 100
  const raw = top.map((l) => (l.size / total) * 100);
  const cnt = raw.map(Math.floor);
  let left = 100 - cnt.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { cnt[i]++; left--; } });
  const colors = [L[4], L[3], L[2], L[1], theme.border];
  const seq = [];
  cnt.forEach((n, i) => { for (let k = 0; k < n; k++) seq.push(i); });

  c.add(c.text(40, 44, 'ngôn ngữ', { size: 20, fill: theme.sub, cls: c.cls('fade', 0.1) }));
  const p = 24, s = 20, gx = 40, gy = 62;
  let grid = '';
  seq.forEach((li, i) => {
    const row = Math.floor(i / 10), col = i % 10;
    grid += c.rect(gx + col * p, gy + row * p, s, s, { fill: colors[li], rx: 4, cls: c.cls('pop', 0.3 + i * 0.025) });
  });
  c.add(`<g>${grid}</g>`);
  top.forEach((l, i) => {
    const y = 98 + i * 44;
    c.add(`<g class="${c.cls('slide', 0.8 + i * 0.25)}">${c.rect(330, y - 16, 20, 20, { fill: colors[i], rx: 4 })}${c.text(364, y, clip(l.name, 12), { size: 20 })}${c.text(HALF - 40, y, `${cnt[i]}%`, { size: 20, weight: 700, anchor: 'end' })}</g>`);
  });
  if (data.sample) c.add(c.sampleBadge());
  return c;
}

/* ------------------------------------------------------------------ projects */
export function projectsHead(theme) {
  const c = new Card({ w: W, h: 110, theme, T: 11, title: 'Dự án', desc: 'Tiêu đề mục dự án.' });
  const L = theme.squares;
  c.add(c.text(48, 68, 'Dự án', { size: 40, weight: 700, cls: c.cls('slide', 0.2) }));
  const rnd = rng(hashSeed('projects'));
  const p = 22, s = 18;
  let g = '';
  for (let col = 0; col < 26; col++) for (let row = 0; row < 3; row++) {
    const v = rnd();
    const lv = v < 0.3 ? 0 : v < 0.55 ? 1 : v < 0.78 ? 2 : v < 0.93 ? 3 : 4;
    g += c.rect(W - 48 - 26 * p + col * p + 4, 22 + row * p, s, s, { fill: L[lv], rx: 4, cls: c.cls('pop', 0.2 + col * 0.05 + row * 0.03) });
  }
  c.add(`<g>${g}</g>`);
  return c;
}

const hasMeta = () => config.projects.some((p) => p.description || p.language || (p.tags && p.tags.length));
export function project(theme, proj) {
  const meta = hasMeta();
  const c = new Card({ w: HALF, h: meta ? 200 : 120, theme, T: 12, title: proj.name, desc: `Repo ${proj.name}.` });
  const L = theme.squares;
  c.add(c.text(40, meta ? 66 : 72, clip(proj.name, 24), { size: meta ? 28 : 32, weight: 700, cls: c.cls('slide', 0.2) }));
  if (proj.description) wrap(proj.description, 50, 2).forEach((line, i) => c.add(c.text(40, 104 + i * 26, line, { size: 18, fill: theme.sub, cls: c.cls('slide', 0.45 + i * 0.12) })));
  const rnd = rng(hashSeed(proj.name));
  let g = '';
  for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) {
    const v = rnd();
    const lv = v < 0.25 ? 0 : v < 0.5 ? 1 : v < 0.75 ? 2 : v < 0.92 ? 3 : 4;
    g += c.rect(HALF - 40 - 3 * 15 + col * 15 + 3, (meta ? 34 : 38) + row * 15, 11, 11, { fill: L[lv], rx: 3, cls: c.cls('pop', 0.3 + (col + row) * 0.12) });
  }
  c.add(`<g>${g}</g>`);
  const y = 166;
  const lang = proj.language || '';
  let row = '';
  let x = 40;
  if (lang) {
    row += c.rect(40, y - 12, 14, 14, { fill: L[3], rx: 3 }) + c.text(64, y, clip(lang, 14), { size: 16 });
    x = 64 + Math.min(lang.length, 14) * 9.6 + 28;
  }
  for (const tag of (proj.tags || []).slice(0, 3)) {
    const w = tag.length * 8.4 + 20;
    if (x + w > HALF - 30) break;
    row += c.rect(x, y - 17, w, 24, { fill: 'none', stroke: theme.border, sw: 1.4, rx: 6 }) + c.text(x + w / 2, y, tag, { size: 14, fill: theme.sub, anchor: 'middle' });
    x += w + 8;
  }
  if (row) c.add(`<g class="${c.cls('fade', 0.9)}">${row}</g>`);
  return c;
}

/* ------------------------------------------------------------------ links */
function iconSvg(name, color, size, x, y) {
  const k = size / 24;
  const key = 'si' + name.charAt(0).toUpperCase() + name.slice(1);
  const si = simpleIcons[key];
  if (si) return `<g transform="translate(${x} ${y}) scale(${r1(k)})"><path d="${si.path}" fill="${color}"/></g>`;
  if (name === 'mail') {
    return `<g transform="translate(${x} ${y}) scale(${r1(k)})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="2" y="4.5" width="20" height="15" rx="2.5"/><path d="M2.8 6.5 12 13l9.2-6.5"/></g>`;
  }
  // generic link icon
  return `<g transform="translate(${x} ${y}) scale(${r1(k)})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/></g>`;
}

export function link(theme, item) {
  const c = new Card({ w: HALF, h: 120, theme, T: 11, title: `${item.label}: ${item.subtitle}`, desc: `Nút liên kết ${item.label}.` });
  const L = theme.squares;
  c.add(`<g class="${c.cls('pop', 0.2)}">${c.rect(28, 24, 72, 72, { fill: theme.tile, rx: 14 })}${iconSvg(item.icon, '#000000', 40, 44, 40)}</g>`);
  c.add(c.text(124, 60, item.label, { size: 30, weight: 700, cls: c.cls('slide', 0.4) }));
  c.add(c.text(124, 88, clip(item.subtitle, 28), { size: 18, fill: theme.sub, cls: c.cls('slide', 0.6) }));
  let g = '';
  for (let i = 0; i < 5; i++) {
    g += c.rect(HALF - 36 - 5 * 20 + i * 20 + 4, 52, 16, 16, { fill: L[Math.min(4, i)], rx: 4, cls: c.cls('pop', 0.5 + i * 0.12) });
  }
  c.add(`<g>${g}</g>`);
  return c;
}

/* ------------------------------------------------------------------ footer */
export function footer(theme) {
  const c = new Card({ w: W, h: 190, theme, T: 12, title: 'git push origin main: Mọi thứ đã được cập nhật', desc: 'Dòng lệnh git push, thanh ô vuông đầy dần, rồi báo đã cập nhật.' });
  const L = theme.squares;
  const cmd = '$ git push origin main';
  const size = 28, adv = size * 0.6, wCmd = cmd.length * adv;
  c.add(c.text(48, 62, cmd, { size, cls: c.cls('fade', 0) }));
  // typewriter cover: rests just right of the text, slides over it at the start of each loop
  c.add(`<rect class="x type" x="${r1(48 + wCmd + 4)}" y="30" width="${r1(wCmd + 8)}" height="44" fill="${theme.card}"/>`);
  c.extraCss += `@keyframes type{0%,3%{transform:translateX(${-r1(wCmd + 4)}px);animation-timing-function:steps(${cmd.length},end)}16%,100%{transform:translateX(0)}}.type{animation:type 12s linear infinite both}`;

  const n = 46, p = 25, s = 19, bx = 48, by = 96;
  let empty = '', fill = '';
  for (let i = 0; i < n; i++) {
    empty += c.rect(bx + i * p, by, s, s, { fill: L[0], stroke: theme.border, rx: 4 });
    const lv = 1 + Math.min(3, Math.floor((i / n) * 4));
    fill += c.rect(bx + i * p, by, s, s, { fill: L[lv], rx: 4, cls: c.cls('pop', 1.9 + i * 0.045) });
  }
  c.add(`<g class="${c.cls('fade', 0.5)}">${empty}</g>`);
  c.add(`<g>${fill}</g>`);
  c.add(c.text(48, 160, 'Mọi thứ đã được cập nhật', { size: 26, weight: 700, fill: L[3], cls: c.cls('slide', 4.3) }));
  return c;
}

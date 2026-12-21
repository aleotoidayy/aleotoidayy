// Draws every card twice (light + dark) into profile/cards/ and writes README.md.
import fs from 'node:fs';
import path from 'node:path';
import { config, root, loadData } from './lib/data.mjs';
import { photoGrids } from './lib/photo.mjs';
import * as cards from './lib/cards.mjs';

const data = loadData();
const photo = await photoGrids(config.photo);
const outDir = path.join(root, 'profile/cards');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const themeOf = (mode) => config.colors[mode] && {
  card: config.colors[mode].card,
  border: config.colors[mode].border,
  text: config.colors[mode].text,
  sub: config.colors[mode].sub,
  glow: config.colors[mode].glow,
  tile: config.colors[mode].tile,
  photo: config.colors[mode].photo,
  squares: config.colors[mode].squares,
};

/** The layout of the README, top to bottom. Rows with two entries sit side by side. */
export const layout = () => [
  [{ id: 'header', width: '100%', alt: `${config.shortName}, ${config.location}`, build: (t, m) => cards.header(t, photo, m) }],
  [{ id: 'about', width: '100%', alt: 'Giới thiệu dưới dạng git log: ' + config.about.map((a) => `${a.message} (${a.date})`).join('; '), build: (t) => cards.about(t) }],
  [{ id: 'streak', width: '100%', alt: 'Biểu đồ đóng góp với tổng đóng góp, chuỗi hiện tại và chuỗi dài nhất', build: (t) => cards.streak(t, data) }],
  [
    { id: 'stats', width: '49%', alt: 'Thống kê: commit, pull request, issue, sao và repo', build: (t) => cards.stats(t, data) },
    { id: 'languages', width: '49%', alt: 'Ngôn ngữ dùng nhiều nhất, mỗi ô vuông là 1%', build: (t) => cards.languages(t, data) },
  ],
  [{ id: 'projects', width: '100%', alt: 'Dự án', build: (t) => cards.projectsHead(t) }],
  ...[0, 2].map((i) => config.projects.slice(i, i + 2).map((p, k) => ({
    id: `project-${i + k + 1}`, width: '49%', href: p.url,
    alt: `${p.name}${p.description ? `: ${p.description}` : ''}${p.language ? ` (${p.language})` : ''}`, build: (t) => cards.project(t, p),
  }))),
  [...config.links.map((l, i) => ({
    id: `link-${i + 1}`, width: '49%', href: l.url, alt: `${l.label}: ${l.subtitle}`, build: (t) => cards.link(t, l),
  }))],
  [{ id: 'footer', width: '100%', alt: 'git push origin main: Mọi thứ đã được cập nhật', build: (t) => cards.footer(t) }],
].filter((row) => row.length);

const rows = layout();
for (const row of rows) for (const item of row) {
  for (const mode of ['light', 'dark']) {
    const svg = await item.build(themeOf(mode), mode).toString();
    fs.writeFileSync(path.join(outDir, `${item.id}-${mode}.svg`), svg);
  }
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const picture = (it) => {
  const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${it.id}-dark.svg"><img src="profile/cards/${it.id}-light.svg" alt="${esc(it.alt)}" width="${it.width}"></picture>`;
  return it.href ? `<a href="${esc(it.href)}">${img}</a>` : img;
};
const readme = `<!-- Tạo tự động bởi profile/render.mjs. Hãy sửa profile/config.json. -->\n<div align="center">\n\n${rows.map((r) => r.map(picture).join('\n')).join('\n\n')}\n\n</div>\n`;
fs.writeFileSync(path.join(root, 'README.md'), readme);

console.log(`Đã vẽ ${rows.flat().length * 2} card${data.sample ? ' (dữ liệu mẫu)' : ''} và README.md`);

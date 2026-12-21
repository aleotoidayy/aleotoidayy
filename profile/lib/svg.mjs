import fs from 'node:fs';
import path from 'node:path';
import subsetFont from 'subset-font';
import { root } from './data.mjs';

const fontDir = path.join(root, 'node_modules/@fontsource/jetbrains-mono/files');
const load = (set, w) => fs.readFileSync(path.join(fontDir, `jetbrains-mono-${set}-${w}-normal.woff2`));
const FONT = {
  latin: { 400: load('latin', 400), 700: load('latin', 700) },
  vietnamese: { 400: load('vietnamese', 400), 700: load('vietnamese', 700) },
};
const RANGE = {
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215',
  vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
};

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r3 = (n) => Math.round(n * 1000) / 1000;
const r1 = (n) => Math.round(n * 10) / 10;
export { r1 };

export function lerpHex(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** n shades sampled from the 5-colour square palette (empty .. full). */
export function ramp(levels, n) {
  return Array.from({ length: n }, (_, i) => {
    const x = (i / (n - 1)) * (levels.length - 1);
    const lo = Math.min(levels.length - 2, Math.floor(x));
    return lerpHex(levels[lo], levels[lo + 1], x - lo);
  });
}

/**
 * One animated SVG card. Every animated element shares one loop of T seconds:
 * it pops in at its own delay (so the build ripples), holds, and everything clears together.
 * The resting state (no animation, or prefers-reduced-motion) is the finished card.
 */
export class Card {
  constructor({ w, h, theme, T = 12, title, desc, radius = 18 }) {
    Object.assign(this, { w, h, theme, T, title, desc, radius });
    this.parts = [];
    this.slots = new Set();
    this.extraCss = '';
    this.chars = new Set('0123456789 .,-:/@()>$#~*|'.split(''));
  }

  /** Class names that make an element enter at `delay` seconds, e.g. cls('pop', 1.2). */
  cls(kind, delay = 0) {
    const slot = Math.max(0, Math.round(delay * 10));
    this.slots.add(`${kind}:${slot}`);
    return `q ${kind}${slot}`;
  }

  add(s) { this.parts.push(s); return this; }

  rect(x, y, w, h, { fill, rx = 0, stroke, sw = 1, cls = '', style = '' } = {}) {
    return `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${rx ? ` rx="${rx}"` : ''} fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${cls ? ` class="${cls}"` : ''}${style ? ` style="${style}"` : ''}/>`;
  }

  text(x, y, str, { size = 20, weight = 400, fill, anchor = 'start', cls = '' } = {}) {
    for (const ch of String(str).normalize('NFC')) this.chars.add(ch);
    return `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}"${weight !== 400 ? ` font-weight="${weight}"` : ''} fill="${fill ?? this.theme.text}"${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${cls ? ` class="${cls}"` : ''}>${esc(str)}</text>`;
  }

  sampleBadge(right = this.w - 28) {
    const t = this.theme;
    const label = 'Dữ liệu mẫu';
    const wd = label.length * 7.2 + 18;
    return this.text(right, this.h - 24, label, { size: 12, fill: t.sub, anchor: 'end' })
      + this.rect(right - wd + 6, this.h - 38, wd, 20, { fill: 'none', stroke: t.border, rx: 4 }).replace('/>', ' opacity=".9"/>');
  }

  keyframes(kind, slot) {
    const T = this.T;
    const a = r3(((slot / 10) / T) * 100);
    const c = 88; // clear starts here
    const hold = (extra = '') => `opacity:1;transform:none${extra}`;
    const start = {
      pop: 'opacity:0;transform:scale(.2)',
      drop: 'opacity:0;transform:translateY(-34px)',
      slide: 'opacity:0;transform:translateX(-18px)',
      fade: 'opacity:0',
    }[kind];
    const peak = {
      pop: `${r3(a + 2.4)}%{opacity:1;transform:scale(1.16)}`,
      drop: `${r3(a + 3.2)}%{opacity:1;transform:translateY(4px)}`,
      slide: '',
      fade: '',
    }[kind];
    const rest = r3(a + 4.4);
    const end = { pop: 'scale(.5)', drop: 'translateY(0)', slide: 'translateX(0)', fade: 'none' }[kind];
    return `@keyframes ${kind}${slot}{${a > 0 ? `0%,${a}%` : '0%'}{${start}}${peak}${rest}%,${c}%{${hold()}}${c + 5}%,100%{opacity:0;transform:${end}}}`
      + `.${kind}${slot}{animation:${kind}${slot} ${T}s ease-out infinite both}`;
  }

  async font() {
    const text = [...this.chars].join('').normalize('NFC');
    const faces = [];
    for (const set of ['latin', 'vietnamese']) {
      for (const weight of [400, 700]) {
        const buf = await subsetFont(FONT[set][weight], text, { targetFormat: 'woff2' });
        faces.push(`@font-face{font-family:JB;font-weight:${weight};unicode-range:${RANGE[set]};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`);
      }
    }
    return faces.join('');
  }

  async toString() {
    const t = this.theme;
    const css = [
      'text{font-family:JB,"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace}',
      '.q{transform-box:fill-box;transform-origin:center}',
      ...[...this.slots].map((s) => { const [k, n] = s.split(':'); return this.keyframes(k, Number(n)); }),
      this.extraCss,
      '@media (prefers-reduced-motion:reduce){.q,.x{animation:none!important}}',
    ].join('\n');
    const frame = `<rect x=".5" y=".5" width="${this.w - 1}" height="${this.h - 1}" rx="${this.radius}" fill="${t.card}" stroke="${t.border}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}" role="img" aria-label="${esc(this.title)}">`
      + `<title>${esc(this.title)}</title>${this.desc ? `<desc>${esc(this.desc)}</desc>` : ''}`
      + `<style>${await this.font()}\n${css}</style>${frame}${this.parts.join('')}</svg>\n`;
  }
}

/** Break text into at most `lines` lines of `max` characters, adding an ellipsis when cut. */
export function wrap(str, max, lines) {
  const words = String(str).split(/\s+/);
  const out = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > max) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  if (out.length > lines) {
    const kept = out.slice(0, lines);
    kept[lines - 1] = kept[lines - 1].slice(0, Math.max(0, max - 1)).replace(/\s+$/, '') + '…';
    return kept;
  }
  return out;
}

export const clip = (s, max) => (String(s).length > max ? String(s).slice(0, max - 1) + '…' : String(s));

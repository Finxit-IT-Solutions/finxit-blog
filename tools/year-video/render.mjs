// Year-in-conferences video. Read README.md first.
// node render.mjs 2026 out.mp4            full video, four processes in parallel
// node render.mjs 2026 sheet.jpg 0 2.5 …  contact sheet of the given seconds
import { readFileSync as rd, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert';
import YAML from 'yaml';
import { chromium } from 'playwright-core';
import ffmpeg from '@ffmpeg-installer/ffmpeg';

const [YEAR, target, ...times] = process.argv.slice(2), FPS = 60, repo = '../..';
assert(/^\d{4}$/.test(YEAR) && /\.(mp4|jpg)$/.test(target), 'usage: node render.mjs <year> <out.mp4 | sheet.jpg seconds...>');
const dest = resolve(target); process.chdir(import.meta.dirname);
const run = async (cmd, args, env) => { const [code] = await once(spawn(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } }), 'close'); assert.equal(code, 0, cmd); };

if (dest.endsWith('.mp4') && !process.env.PART) { // split the frames over four processes, then join the pieces
  const parts = [0, 1, 2, 3].map(i => dest.replace(/mp4$/, `part${i}.mp4`)), list = dest + '.txt';
  await Promise.all(parts.map((p, i) => run(process.execPath, ['render.mjs', YEAR, p], { PART: `${i}/4` })));
  writeFileSync(list, parts.map(p => `file '${p.replaceAll('\\', '/')}'\n`).join(''));
  await run(ffmpeg.path, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', dest]);
  for (const f of [...parts, list]) rmSync(f);
  process.exit();
}

const b64 = (f, m) => `data:${m};base64,${rd(f).toString('base64')}`;
// YEARLY: [longitude, latitude] for every new city, spelled as in events.yaml.
const LL = { Ilanz: [9.2047, 46.7741], 'Kraków': [19.945, 50.0647], "Reggio nell'Emilia": [10.6307, 44.6983], Mannheim: [8.466, 49.4875],
  Warsaw: [21.0122, 52.2297], Linz: [14.2858, 48.3069], Vienna: [16.3738, 48.2082], Antwerpen: [4.4025, 51.2194], Utrecht: [5.1214, 52.0907],
  Stockholm: [18.0686, 59.3293], Hamburg: [9.9937, 53.5511], Milan: [9.19, 45.4642], 'Malmö': [13.0038, 55.605], Prague: [14.4378, 50.0755], Vilnius: [25.2797, 54.6872],
  London: [-0.1276, 51.5072], Lugano: [8.9511, 46.0037], Frankfurt: [8.6821, 50.1109] };
// YEARLY: ISO 3166-1 numeric code for every new country (that is how the map data identifies them).
const NUM = { CH: 756, PL: 616, IT: 380, DE: 276, AT: 40, BE: 56, NL: 528, SE: 752, CZ: 203, LT: 440, GB: 826 };

const events = YAML.parse(rd(`${repo}/data/events.yaml`, 'utf8')).map(e => {
  const [start, end = start] = String(e.date).split(' - '), city = e.location.split(',')[0];
  return { attend: e.attending, event: e.event, start, end, endExcl: new Date(Date.parse(end) + 864e5).toISOString().slice(0, 10), city, iso: e.country, num: NUM[e.country], ll: LL[city] };
}).filter(e => e.start.startsWith(YEAR)).sort((a, b) => a.start < b.start ? -1 : 1);
for (const e of events) assert(e.ll && e.num, `add ${e.city} to LL and ${e.iso} to NUM`);
const uniq = k => new Set(events.map(e => e[k])).size;
const stats = [[events.filter(e => !e.attend).length, 'speaking'], [events.filter(e => e.attend).length, 'attending'], [uniq('city'), 'cities'], [uniq('iso'), 'countries']].filter(([n]) => n);
console.log(stats.flat().join(' '));

// YEARLY: side = where a city's name sits next to its flag on the closing map (t, b, l, r; default r). Fix overlaps here.
const DATA = { year: +YEAR, events, stats, home: LL.Linz, side: { Antwerpen: 'b', Utrecht: 't', Milan: 'l', "Reggio nell'Emilia": 'b', Ilanz: 'r', Mannheim: 'b', Vienna: 'r', Hamburg: 'b', Linz: 'b' },
  lakes: JSON.parse(rd('lakes.json')), // Natural Earth ne_10m_lakes, cut down to the larger European ones
 
  world: JSON.parse(rd('node_modules/world-atlas/countries-10m.json')), avatar: b64(`${repo}/assets/images/avatar.png`, 'image/png'),
  flags: Object.fromEntries(Object.keys(NUM).map(k => [k, b64(`${repo}/node_modules/flag-icons/flags/4x3/${k.toLowerCase()}.svg`, 'image/svg+xml')])) };
const faces = [600, 700, 800].map(w => `@font-face{font-family:BG;font-weight:${w};src:url(${b64(`node_modules/@fontsource/overpass/files/overpass-latin-${w}-normal.woff2`, 'font/woff2')})}`).join('') + `@font-face{font-family:MONO;font-weight:700;src:url(${b64('node_modules/@fontsource/overpass-mono/files/overpass-mono-latin-700-normal.woff2', 'font/woff2')})}`;

const br = await chromium.launch({ channel: 'msedge' });
const page = await br.newPage({ viewport: { width: 1080, height: 1350 } });
page.on('pageerror', e => { console.error(e); process.exit(1); });
await page.setContent(`<style>${faces}body{margin:0}</style><canvas width=1080 height=1350></canvas>`);
for (const f of ['d3-array/dist/d3-array.min.js', 'd3-geo/dist/d3-geo.min.js', 'topojson-client/dist/topojson-client.min.js']) await page.addScriptTag({ path: 'node_modules/' + f });
await page.addScriptTag({ content: `const DATA=${JSON.stringify(DATA)};` });
await page.addScriptTag({ path: 'film.js' });
const info = await page.evaluate(() => init());
console.log(JSON.stringify(info));

if (dest.endsWith('.jpg')) {
  const url = await page.evaluate(ts => {
    const n = Math.min(5, ts.length), s = ts.length > 2 ? .4 : 1, o = document.createElement('canvas');
    o.width = n * 1080 * s; o.height = Math.ceil(ts.length / n) * 1350 * s; const g = o.getContext('2d');
    ts.forEach((t, i) => { draw(t); g.drawImage(cv, (i % n) * 1080 * s, Math.floor(i / n) * 1350 * s, 1080 * s - 6, 1350 * s - 6); });
    return o.toDataURL('image/jpeg', .9);
  }, times.map(Number));
  writeFileSync(dest, Buffer.from(url.split(',')[1], 'base64'));
} else {
  const ff = spawn(ffmpeg.path, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', FPS, '-i', '-',
    '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', dest], { stdio: ['pipe', 'inherit', 'inherit'] });
  const N = Math.round(info.DURATION * FPS);
  const [part, parts] = process.env.PART.split('/').map(Number);
  for (let i = Math.floor(N * part / parts); i < Math.floor(N * (part + 1) / parts); i++) {
    const u = await page.evaluate(t => { draw(t); return cv.toDataURL('image/jpeg', .97); }, i / FPS);
    if (!ff.stdin.write(Buffer.from(u.split(',')[1], 'base64'))) await once(ff.stdin, 'drain');
    if (i % 300 === 0) console.log(i, '/', N);
  }
  ff.stdin.end(); const [code] = await once(ff, 'close'); assert.equal(code, 0);
}
await br.close();

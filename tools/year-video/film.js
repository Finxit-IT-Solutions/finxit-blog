// Pure function of time: draw(t) paints one frame. DATA is injected by render.mjs. Read README.md first.
const W = 1080, H = 1350, MAPH = 905;
const CYAN = '#00a8d4', PAPER = '#fffdfa', INK = '#111', AMBER = '#ffb93e', PALE = '#ffe0a3', GREY = '#8b8780';
const cv = document.querySelector('canvas'), c = cv.getContext('2d');
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const io = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
const out = k => 1 - (1 - k) ** 4;
const back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const prog = (t, a, d) => clamp((t - a) / d);
const font = (px, w = 800) => { c.font = `${w} ${px}px BG`; };

// ---------- map (world units = km) ----------
const proj = d3.geoConicConformal().parallels([44, 57]).rotate([-14, 0]).center([0, 50.5]).scale(6371).translate([0, 0])
  .clipExtent([[-3200, -2600], [3200, 2600]]);
const feats = topojson.feature(DATA.world, DATA.world.objects.countries).features;
const geo = d3.geoPath(proj);
// the 1:10m set has a few inverted slivers that d3 reads as "the whole globe": drop them
for (const f of feats) if (f.geometry) {
  const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  f.geometry = { type: 'MultiPolygon', coordinates: polys.filter(p => d3.geoArea({ type: 'Polygon', coordinates: p }) < 6) };
}
const lands = feats.map(f => ({ id: f.id, d: geo(f) })).filter(f => f.d).map(f => ({ id: f.id, p: new Path2D(f.d) }));
const lakes = new Path2D(DATA.lakes.map(f => geo(f) || '').join(''));
const P = ll => proj(ll);
const HOME = P(DATA.home);
const ev = DATA.events.map(e => ({ ...e, p: P(e.ll) }));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function curve(a, b) {
  const d = dist(a, b), nx = (b[1] - a[1]) / (d || 1), ny = -(b[0] - a[0]) / (d || 1), s = (ny > 0 ? -1 : 1) * (a !== HOME && b !== HOME ? -.5 : 1); // venue-to-venue legs bend the other way, clear of the spokes
  const m = [(a[0] + b[0]) / 2 + nx * s * d * .2, (a[1] + b[1]) / 2 + ny * s * d * .2];
  return k => [(1 - k) ** 2 * a[0] + 2 * k * (1 - k) * m[0] + k * k * b[0], (1 - k) ** 2 * a[1] + 2 * k * (1 - k) * m[1] + k * k * b[1]];
}

// ---------- schedule ----------
// A gap of more than 2 days between events means a trip home to Linz, otherwise straight to the next venue.
const monthPos = iso => { const [y, m, d] = iso.split('-').map(Number); return y > DATA.year ? 12 : m - 1 + (d - 1) / new Date(y, m, 0).getDate(); };
const moves = [], caps = [], cal = [{ t: 0, d: 0, D: 0, F: 0 }], cams = [];
const INTRO = 2.1, JUMP = .85;
let t = INTRO + JUMP + .1, pos = HOME, month = 0;
// YEARLY: opening and closing view, centre in km from the projection centre + zoom. Every stop must fit.
const wide = { c: [60, -190], z: .47 };
cams.push({ t: 0, ...wide });
function frame(a, b) { // fit two points, leaving headroom for the pin
  const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]);
  const z = clamp(Math.min(640 / dx, 540 / dy), .36, 1.5);
  return { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 45 / z], z };
}
ev.forEach((e, i) => {
  const m = +e.start.slice(5, 7) - 1;
  if (m - month > 1) for (let q = month + 1; q < m; q++) { // quiet months flick past
    cal.push({ t: t - .06, d: .22, D: q + .5, F: q }); caps.push({ t, month: MONTHS[q] }); t += .36;
  }
  month = m;
  const D0 = monthPos(e.start), D1 = monthPos(e.endExcl);
  e.D0 = D0; e.D1 = D1;
  const km = dist(pos, e.p), fly = km < 5 ? .55 : .7 + km / 3500;
  cal.push({ t, d: fly * .8, D: (D0 + D1) / 2, F: m });
  caps.push({ t, e });
  cams.push({ t, ...frame(km < 5 ? HOME : pos, e.p) });
  moves.push({ t, d: fly, a: pos, b: e.p, f: curve(pos, e.p), hop: km < 5, line: true });
  t += fly; e.land = t; t += i < 4 ? 1.15 : .92;
  pos = km < 5 ? HOME : e.p;
  const nx = ev[i + 1], gap = nx ? (Date.parse(nx.start) - Date.parse(e.end)) / 864e5 : 99;
  if (gap > 2 && dist(pos, HOME) > 5) { // days between events: back to Linz
    const f = curve(HOME, pos);
    moves.push({ t, d: .5, a: pos, b: HOME, f: k => f(1 - k) }); t += .56; pos = HOME;
  }
});
const END = t; // pull back to the whole year
cams.push({ t: END - .3, ...wide });
cal.push({ t: END, d: .7, D: 11.97, F: 11 });
const DURATION = END + 4.6;
const firstLand = {}; for (const a of [true, false]) ev.forEach(e => { if (!!e.attend === a) firstLand[e.iso + a] ??= e; }); // attended first, spoken on top

// camera: critically damped spring, precomputed so any frame can be drawn alone
const HZ = 240, track = [];
{ let s = { x: wide.c[0], y: wide.c[1], z: Math.log(wide.z) }, v = { x: 0, y: 0, z: 0 };
  for (let n = 0; n <= DURATION * HZ; n++) {
    const k = cams.findLast(q => q.t <= n / HZ), g = { x: k.c[0], y: k.c[1], z: Math.log(k.z) }, w = 5.2;
    for (const q of 'xyz') { v[q] += (w * w * (g[q] - s[q]) - 2 * w * v[q]) / HZ; s[q] += v[q] / HZ; }
    track.push({ x: s.x, y: s.y, z: Math.exp(s.z) });
  } }
const camAt = t => track[clamp(Math.round(t * HZ), 0, track.length - 1)];
function calAt(t) {
  let D = 0, F = 0;
  for (const k of cal) if (t >= k.t) { const p = k.d ? io(prog(t, k.t, k.d)) : 1; D = lerp(D, k.D, p); F = lerp(F, k.F, p); }
  return { D, F, open: io(prog(t, INTRO, .8)) * (1 - io(prog(t, END, .8))) };
}

// ---------- images ----------
const load = src => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = src; });
let avatar, flags = {};
async function init() {
  await document.fonts.load('700 98px MONO'); await document.fonts.load('800 40px BG'); await document.fonts.load('700 40px BG'); await document.fonts.load('600 40px BG');
  avatar = await load(DATA.avatar);
  for (const [k, v] of Object.entries(DATA.flags)) flags[k] = await load(v);
  return { DURATION, lands: ev.map(e => e.land), END };
}

// ---------- drawing ----------
function face(x, y, r, rot = 0, sx = 1, sy = 1, tail = 1) { // x,y = pin tip
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); c.translate(0, -r * (1 + .32 * tail));
  c.lineJoin = 'round'; c.fillStyle = INK;
  if (tail > .02) { c.beginPath(); c.moveTo(-r * .42, r * .8); c.lineTo(0, r * (1 + .32 * tail)); c.lineTo(r * .42, r * .8); c.fill(); }
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.beginPath(); c.arc(0, 0, r * .92, 0, 7); c.fillStyle = PAPER; c.fill(); c.clip();
  const s = avatar.width, k = r * 2 / (s * .72); // crop on the head
  c.imageSmoothingQuality = 'high';
  c.drawImage(avatar, -s * k * .49, -s * k * .53, s * k, s * k);
  c.restore();
}
function flag(iso, x, y, w, rot = 0) {
  const h = w * .75; c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = INK; c.beginPath(); c.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 6); c.fill();
  c.drawImage(flags[iso], -w / 2, -h / 2, w, h); c.restore();
}

function drawMap(t, cam) {
  c.save(); c.beginPath(); c.rect(0, 0, W, MAPH); c.clip();
  c.fillStyle = CYAN; c.fillRect(0, 0, W, MAPH);
  const S = p => [(p[0] - cam.x) * cam.z + W / 2, (p[1] - cam.y) * cam.z + MAPH / 2];
  c.save(); c.translate(W / 2, MAPH / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#f3ead6'; for (const l of lands) c.fill(l.p);
  for (const e of Object.values(firstLand)) if (t > e.land) { // colour floods out from the city
    const l = lands.find(l => +l.id === e.num), r = 1700 * out(prog(t, e.land, 1.3)) ** 1.6;
    c.save(); c.clip(l.p); c.beginPath(); c.arc(...e.p, r, 0, 7); c.fillStyle = e.attend ? PALE : AMBER; c.fill(); c.restore();
  }
  c.strokeStyle = INK; c.lineWidth = 2 / cam.z; for (const l of lands) c.stroke(l.p);
  c.fillStyle = CYAN; c.fill(lakes); c.lineWidth = 1.6 / cam.z; c.stroke(lakes);
  c.lineWidth = 8 / cam.z;
  for (const m of moves) if (m.line && !m.hop && t > m.t) {
    const k = io(prog(t, m.t, m.d)); c.beginPath();
    for (let n = 0; n <= 40; n++) c.lineTo(...m.f(k * n / 40)); c.stroke();
  }
  c.restore();
  const [hx, hy] = S(HOME);
  c.fillStyle = INK; c.beginPath(); c.arc(hx, hy, 15, 0, 7); c.fill();
  c.fillStyle = PAPER; c.beginPath(); c.arc(hx, hy, 7, 0, 7); c.fill();
  for (const e of ev) if (t > e.land) {
    const k = prog(t, e.land, .5), [x, y] = S(e.p);
    if (k < 1) { c.strokeStyle = INK; c.lineWidth = 10 * (1 - k); c.beginPath(); c.arc(x, y, 20 + 110 * out(k), 0, 7); c.stroke(); }
    flag(e.iso, x, y, (e.attend ? 34 : 46) * Math.max(.01, back(k)));
  }
  const la = prog(t, END + .9, .5); // city names on the closing map
  if (la > 0) {
    c.globalAlpha = la; font(27, 700); c.lineWidth = 7; c.lineJoin = 'round'; c.textBaseline = 'middle';
    const seen = new Set();
    for (const e of ev) {
      if (seen.has(e.city)) continue; seen.add(e.city);
      const [x, y] = S(e.p), s = DATA.side[e.city] || 'r';
      c.textAlign = { r: 'left', l: 'right' }[s] || 'center';
      const q = { r: [34, 1], l: [-34, 1], t: [0, -38], b: [0, 39] }[s];
      c.strokeStyle = PAPER; c.strokeText(e.city, x + q[0], y + q[1]); c.fillStyle = INK; c.fillText(e.city, x + q[0], y + q[1]);
    }
    c.globalAlpha = 1;
  }
  c.restore(); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  return S;
}

function traveller(t, S) {
  const R = 60, seat = [925, MAPH + 4], BIG = 105; // seat = perched on the panel edge
  const fromSeat = prog(t, INTRO, JUMP), toSeat = prog(t, END + .1, .9);
  if (fromSeat < 1 || toSeat > 0) {
    const k = io(fromSeat < 1 ? fromSeat : 1 - toSeat), h = S(HOME);
    const x = lerp(seat[0], h[0], k), y = lerp(seat[1], h[1], k) - Math.sin(k * Math.PI) * 170;
    const idle = Math.sin(t * 2.6) * .025 * (1 - k);
    return face(x, y, lerp(BIG, R, k), idle - Math.sin(k * Math.PI) * .25 * (fromSeat < 1 ? 1 : -1), 1, 1, k);
  }
  const m = moves.findLast(m => m.t <= t);
  let p = HOME, rot = 0, sq = 0, lift = 0, since = t - INTRO - JUMP;
  if (m) {
    const raw = prog(t, m.t, m.d), k = io(raw); p = m.f(k); since = t - m.t - m.d;
    const air = Math.sin(k * Math.PI);
    lift = air * (m.hop ? 120 : 34);
    if (!m.hop && raw < 1) rot = clamp((m.b[0] - m.a[0]) / 350, -1, 1) * .3 * air;
    if (since < 0) sq = -.1 * air;
  }
  if (since >= 0) sq = .17 * Math.exp(-since * 8) * Math.cos(since * 20);
  const [x, y] = S(p);
  if (lift > 1) { c.fillStyle = 'rgba(17,17,17,.28)'; c.beginPath(); c.ellipse(x, y, 19, 8, 0, 0, 7); c.fill(); }
  face(x, y - lift, R, rot, 1 + sq * .7, 1 - sq);
}

const dm = iso => { const [, m, d] = iso.split('-').map(Number); return [d, MONTHS[m - 1]]; };
function dates(e) {
  const [d, m] = dm(e.start), [d2, m2] = dm(e.end);
  return e.start === e.end ? `${d} ${m}` : m === m2 ? `${d}–${d2} ${m}` : `${d} ${m} – ${d2} ${m2}`;
}
function fit(s, max, px, w) { font(px, w); const x = c.measureText(s).width; if (x > max) font(px * max / x, w); }
// text that rises out of its own baseline
function rise(s, x, base, size, k, kOut, paint) {
  if (k <= 0 || kOut >= 1) return;
  c.save(); c.beginPath(); c.rect(0, base - size * .98, W, size * 1.28); c.clip();
  c.translate(0, (1 - out(k)) * size * 1.3 - io(kOut) * size * 1.35); paint(s, x, base); c.restore();
}
const X = 60, WID = 960;
function panel(t) {
  c.fillStyle = PAPER; c.fillRect(0, MAPH, W, H - MAPH);
  c.fillStyle = INK; c.fillRect(0, MAPH - 4, W, 8);
  const put = (s, x, y) => c.fillText(s, x, y);
  // intro title (fully set on frame 0, so it doubles as the thumbnail)
  for (const [s, y, d] of [['git log --', 1018, 0], [`conferences/${DATA.year}`, 1116, .06]])
    rise(s, X - 3, y, 98, 1, prog(t, INTRO + .62 + d, .3), (s, x, y) => { c.font = '700 98px MONO'; c.fillStyle = INK; put(s, x, y); });
  // captions
  caps.forEach((q, i) => {
    const nt = caps[i + 1]?.t ?? END; if (t < q.t || t > nt + .3) return;
    const a = prog(t, q.t + (q.e ? .18 : .1), q.e ? .36 : .2), b = prog(t, nt, q.e ? .24 : .16);
    if (q.month) return rise(q.month, X - 3, 1038, 96, a, b, (s, x, y) => { font(96); c.fillStyle = '#c9c4ba'; put(s, x, y); });
    rise(q.e.event, X - 3, 1022, 96, a, b, (s, x, y) => { fit(s, WID, 96); c.fillStyle = INK; put(s, x, y); });
    rise('', X, 1100, 56, prog(t, q.t + .26, .36), b, () => {
      flag(q.e.iso, X + 32, 1083, 56); font(46, 600); c.fillStyle = INK; put(q.e.city, X + 82, 1099);
      const w = c.measureText(q.e.city + '  ').width; c.fillStyle = '#6d6961'; put(dates(q.e), X + 82 + w, 1099);
      if (q.e.attend) { // inverted tag, same language as the month highlight
        const x = X + 82 + w + c.measureText(dates(q.e)).width + 22; font(34, 700); const tw = c.measureText('Attending').width;
        c.fillStyle = INK; c.fillRect(x, 1059, tw + 28, 48); c.fillStyle = PAPER; put('Attending', x + 14, 1095);
      }
    });
  });
  // closing numbers
  if (t > END) {
    let x = X; DATA.stats.forEach(([n, l], i) => {
      const s0 = END + .15 + i * .22, k = prog(t, s0, .45), v = Math.round(n * out(prog(t, s0, .9)));
      rise(String(v), x, 1056, 130, k, 0, (s, x, y) => { font(136); c.fillStyle = INK; put(s, x - 5, y); });
      rise(l, x, 1108, 44, prog(t, s0 + .1, .45), 0, (s, x, y) => { font(42, 600); c.fillStyle = INK; put(s, x, y); });
      x += 232;
    });
  }
  calendar(t);
}
function calendar(t) { // twelve fixed columns; only the highlight moves
  const { F, open } = calAt(t), top = 1160, hh = 58, cw = WID / 12, at = d => X + d * cw;
  const now = caps.findLast(q => t >= q.t)?.e;
  c.fillStyle = '#ece7dc'; c.fillRect(X, top, WID, hh);
  c.fillStyle = PAPER; for (let i = 1; i < 12; i++) c.fillRect(at(i) - 2, top, 4, hh);
  for (const e of ev) if (t > e.land) {
    const k = back(prog(t, e.land, .4)), x0 = at(e.D0), w = Math.max(9, at(e.D1) - x0), h = hh * k;
    c.fillStyle = e === now && t < END ? CYAN : e.attend ? PAPER : AMBER; c.fillRect(x0, top + hh - h, w, h);
    c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(x0, top + hh - h, w, h);
  }
  c.fillStyle = INK; c.fillRect(X, top + hh, WID, 5);
  const label = () => MONTHS.forEach((m, i) => c.fillText(m.slice(0, 3), at(i + .5), 1266));
  font(35, 700); c.textAlign = 'center'; label();
  if (open > 0) { // current month: inverted block
    c.save(); c.globalAlpha = open; c.beginPath(); c.rect(at(F), top + hh, cw, 62); c.clip();
    c.fillStyle = INK; c.fillRect(at(F), top + hh, cw, 62); c.fillStyle = PAPER; label(); c.restore();
  }
  c.textAlign = 'left';
}
function draw(t) {
  const S = drawMap(t, camAt(t)); panel(t); traveller(t, S);
}

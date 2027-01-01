/* ヘンテコ積み：物理・ルール・コンピューターの考え方。画面には触らない（node でも動く）。
   単位はほぼピクセル、y は下向き。台の上面が y=0。100 をおよそ 1m と見なしている。 */
(() => {
const DT = 1 / 60, SUB = 8, H = DT / SUB;      // 1コマを8つに割って解く
const G = 1000, SLOP = .3, MARGIN = 2, PUSH = 300; // 重力、許すめり込み、先読みの距離、押し戻す速さの上限
const HALF = 130, THICK = 26, REACH = 175;     // 台の半幅・厚み、持った物を動かせる範囲
const GAP = 90;                                // 塔のてっぺんから、持った物までのすきま
const AIM_MS = 30000, SETTLE = 6, CRASH = 1.8; // 狙う時間、静まるのを待つ上限（秒。まだ大きく動いている物があれば、あと4秒まで待つ）、崩れを見せる時間（秒）
const ROLL = 5, FALL = 260;                     // ころがり止めの幅、落とした物の速さの上限
const STILL = .5, STILL_A = .005, SLEEP_T = .6; // 0.6秒のあいだ、これだけしか動かなければ静かと見なす（細かいふるえは無視し、ゆっくり倒れかけている物は見のがさない）
const num = Number.isFinite, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- 形：へこんだ輪郭を、凸の部品に分ける ---------- */
const cross3 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const areaOf = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; };
function hullOf(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = q => { const h = []; for (const v of q) { while (h.length > 1 && cross3(h.at(-2), h.at(-1), v) <= 1e-9) h.pop(); h.push(v); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
function tidy(src) { // 重なった点と、まっすぐな辺の途中の点を取りのぞき、向きをそろえる
  let p = (Array.isArray(src) ? src : []).filter(q => Array.isArray(q) && num(q[0]) && num(q[1])).map(q => [q[0], q[1]]);
  p = p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > .5; });
  for (let i = 0; i < p.length && p.length > 3;) {
    const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length];
    if (Math.abs(cross3(a, p[i], c)) < .15 * Math.hypot(c[0] - a[0], c[1] - a[1])) p.splice(i, 1); else i++;
  }
  if (areaOf(p) < 0) p.reverse();
  return p;
}
function crossing(p) { // 輪郭が自分と交わっていないか
  const n = p.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (!i && j === n - 1) continue;
    const a = p[i], b = p[i + 1], c = p[j], d = p[(j + 1) % n];
    if (cross3(a, b, c) * cross3(a, b, d) < 0 && cross3(c, d, a) * cross3(c, d, b) < 0) return true;
  }
  return false;
}
function split(p) { // 三角に切ってから、凸のままでいられるだけくっつける。返すのは点の番号の組
  const left = p.map((_, i) => i), out = [];
  while (left.length > 3) {
    let best = -1, score = -1;
    for (let i = 0; i < left.length; i++) {
      const a = p[left.at(i - 1)], b = p[left[i]], c = p[left[(i + 1) % left.length]], s = cross3(a, b, c);
      if (s <= 1e-6) continue;
      if (left.some(j => { const q = p[j]; return q !== a && q !== b && q !== c && cross3(a, b, q) >= 0 && cross3(b, c, q) >= 0 && cross3(c, a, q) >= 0; })) continue;
      const e = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1]));
      if (s / e / e > score) { score = s / e / e; best = i; }
    }
    if (best < 0) return null;
    out.push([left.at(best - 1), left[best], left[(best + 1) % left.length]]);
    left.splice(best, 1);
  }
  out.push(left);
  for (;;) {
    let top = null;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) for (let u = 0; u < out[i].length; u++) {
      const A = out[i], B = out[j], a = A[u], b = A[(u + 1) % A.length], v = B.indexOf(b);
      if (v < 0 || B[(v + 1) % B.length] !== a) continue;
      const m = [];
      for (let k = 1; k <= A.length; k++) m.push(A[(u + k) % A.length]);        // b … a
      for (let k = 2; k < B.length; k++) m.push(B[(v + k) % B.length]);         // a の次 … b の手前
      if (!m.every((q, k) => cross3(p[m.at(k - 1)], p[q], p[m[(k + 1) % m.length]]) > -1e-6)) continue;
      const len = Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
      if (!top || len > top.len) top = { len, i, j, m };
    }
    if (!top) return out;
    out[top.i] = top.m; out.splice(top.j, 1);
  }
}
function makeShape(piece, fixed) {
  let p = tidy(piece?.outline), cut = null;
  if (p.length >= 3 && Math.abs(areaOf(p)) > 20) {
    if (!crossing(p)) cut = split(p);
    if (!cut) { p = tidy(hullOf(p)); cut = [p.map((_, i) => i)]; }
  } else { p = [[-40, -40], [40, -40], [40, 40], [-40, 40]]; cut = [[0, 1, 2, 3]]; }
  const n = p.length;
  let A = 0, cx = 0, cy = 0, I = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) { const c = p[j][0] * p[i][1] - p[i][0] * p[j][1]; A += c / 2; cx += (p[j][0] + p[i][0]) * c / 6; cy += (p[j][1] + p[i][1]) * c / 6; }
  cx /= A; cy /= A;
  const q = p.map(v => [v[0] - cx, v[1] - cy]);
  for (let i = 0, j = n - 1; i < n; j = i++) { const a = q[j], b = q[i]; I += (a[0] * b[1] - b[0] * a[1]) * (a[0] * a[0] + a[0] * b[0] + b[0] * b[0] + a[1] * a[1] + a[1] * b[1] + b[1] * b[1]) / 12; }
  const en = q.map((a, i) => { const b = q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }); // 辺 i の外向き
  const parts = []; let off = 0;
  for (const ix of cut) {
    const ext = ix.map((v, i) => ix[(i + 1) % ix.length] === (v + 1) % n);
    parts.push({
      n: ix.length, off, ext,
      nl: ix.map((v, i) => { const a = q[v], b = q[ix[(i + 1) % ix.length]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }),
      v: ix.map(i => q[i]),
      // 切り口にある点は、もとの輪郭で本当にとがっている向きだけを相手にする（切り口に引っかからないように）
      seam: ix.map((v, i) => ext[i] && ext.at(i - 1) ? null : { ok: cross3(q[(v + n - 1) % n], q[v], q[(v + 1) % n]) > 0, a: en[(v + n - 1) % n], b: en[v] }),
    });
    // 一直線につながる辺は、ひとつの長い辺として扱う。from・to はその両はしの点
    const P = parts.at(-1), m = P.n, same = (i, j) => P.nl[i][0] * P.nl[j][0] + P.nl[i][1] * P.nl[j][1] > .99995;
    P.from = ix.map((_, i) => { let k = i; while (same(i, (k + m - 1) % m)) k = (k + m - 1) % m; return k; });
    P.to = ix.map((_, i) => { let k = i; while (same(i, (k + 1) % m)) k = (k + 1) % m; return (k + 1) % m; });
    off += ix.length;
  }
  const dens = clamp(num(piece?.mass) ? piece.mass : 1, .25, 4) / 10000, m = A * dens;
  // 平らに置ける向き：外側をかこむ辺のうち、重心がその上に乗るもの
  const h = hullOf(q), rests = [];
  h.forEach((a, i) => {
    const b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
    const room = Math.min(-(a[0] * ux + a[1] * uy), b[0] * ux + b[1] * uy);
    if (room > 3) rests.push({ a: Math.PI / 2 - Math.atan2(-ux, uy), room, h: Math.abs(a[0] * uy - a[1] * ux) });
  });
  return {
    parts, nv: off, hull: h, rests, cx, cy, im: fixed ? 0 : 1 / m, ii: fixed ? 0 : 1 / (I * dens), m,
    fr: clamp(num(piece?.friction) ? piece.friction : .8, .05, 2), r: Math.max(...q.map(v => Math.hypot(v[0], v[1]))),
    ro: Math.max(...p.map(v => Math.hypot(v[0], v[1]))),
  };
}
const GROUND = makeShape({ outline: [[-HALF, 0], [HALF, 0], [HALF, THICK], [-HALF, THICK]], friction: .9 }, true);

/* ---------- 物理 ---------- */
class Body {
  constructor(id, k, sh, x, y, a) { // x,y は重心
    this.id = id; this.k = k; this.sh = sh; this.x = x; this.y = y; this.a = a;
    this.px = x; this.py = y; this.pa = a;
    this.vx = 0; this.vy = 0; this.w = 0; this.im = sh.im; this.ii = sh.ii;
    this.rx = x; this.ry = y; this.ra = a; // 静かかどうかを見るための、もとの位置
    this.st = 0; this.sl = false; this.air = false; this.root = this;
    this.dx = 0; this.dy = 0; this.da = 0; this.dc = 1; this.ds = 0;
    this.X = new Float64Array(sh.nv); this.Y = new Float64Array(sh.nv); this.NX = new Float64Array(sh.nv); this.NY = new Float64Array(sh.nv);
    this.B = new Float64Array(sh.parts.length * 4);
    this.x0 = this.y0 = this.x1 = this.y1 = 0; this.c = 1; this.s = 0;
    this.place();
  }
  place() {
    const c = this.c = Math.cos(this.a), s = this.s = Math.sin(this.a), { X, Y, NX, NY, B } = this, ps = this.sh.parts;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let p = 0; p < ps.length; p++) {
      const P = ps[p]; let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
      for (let i = 0, o = P.off; i < P.n; i++, o++) {
        const v = P.v[i], m = P.nl[i], x = X[o] = this.x + c * v[0] - s * v[1], y = Y[o] = this.y + s * v[0] + c * v[1];
        NX[o] = c * m[0] - s * m[1]; NY[o] = s * m[0] + c * m[1];
        if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y;
      }
      B[p * 4] = a0; B[p * 4 + 1] = b0; B[p * 4 + 2] = a1; B[p * 4 + 3] = b1;
      if (a0 < x0) x0 = a0; if (a1 > x1) x1 = a1; if (b0 < y0) y0 = b0; if (b1 > y1) y1 = b1;
    }
    this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1;
  }
}
/* 点 i が、向き (x,y) に出っぱった本物の角か */
function corner(b, P, i, x, y) {
  const s = P.seam[i]; if (!s) return true;
  if (!s.ok) return false;
  const lx = b.c * x + b.s * y, ly = b.c * y - b.s * x;
  return s.a[0] * ly - s.a[1] * lx > -.06 && lx * s.b[1] - ly * s.b[0] > -.06 && (s.a[0] + s.b[0]) * lx + (s.a[1] + s.b[1]) * ly > 0;
}
/* 部品 P の辺から見た、いちばん浅い重なり。結果は ax に入れる */
const ax = { sep: 0, e: -1, v: -1, any: 0, hit: true }, bx = { ...ax };
function axis(a, P, b, Q, margin, o) {
  o.sep = -1e9; o.e = -1; o.any = -1e9; o.hit = true;
  for (let i = 0; i < P.n; i++) {
    const nx = a.NX[P.off + i], ny = a.NY[P.off + i], d0 = nx * a.X[P.off + i] + ny * a.Y[P.off + i];
    let d = 1e9, v = 0;
    for (let j = 0; j < Q.n; j++) { const t = nx * b.X[Q.off + j] + ny * b.Y[Q.off + j]; if (t < d - 1e-7) { d = t; v = j; } }
    d -= d0;
    if (d > margin) { o.hit = false; return; }
    if (d > o.any) o.any = d;
    if (d <= o.sep || !P.ext[i]) continue;
    if (!corner(b, Q, v, -nx, -ny)) { // 平らに重なって2点が同じ深さなら、もう片方も見る
      let w = -1;
      for (let j = 0; j < Q.n; j++) if (j !== v && nx * b.X[Q.off + j] + ny * b.Y[Q.off + j] - d0 < d + .5 && corner(b, Q, j, -nx, -ny)) { w = j; break; }
      if (w < 0) continue;
      v = w;
    }
    o.sep = d; o.e = i; o.v = v;
  }
}
const point = (x, y, nx, ny, sep) => ({ x, y, nx, ny, sep, lx: 0, ly: 0, jn: 0, jt: 0, jr: 0, ax: 0, ay: 0, bx: 0, by: 0, adj: 0, mn: 0, mt: 0, mr: 0, mu: 0, a: null, b: null });
/* ふれている点を pts に足す。法線は a から b へ。重なっているのに点が決められなければ true を返す */
function clash(a, P, b, Q, margin, pts) {
  axis(a, P, b, Q, margin, ax); if (!ax.hit) return;
  axis(b, Q, a, P, margin, bx); if (!bx.hit) return;
  const deep = Math.max(ax.any, bx.any) < -1;
  if (ax.e < 0 && bx.e < 0) return deep;
  const flip = bx.sep > ax.sep + .1, o = flip ? bx : ax;
  let r = a, R = P, q = b, S = Q; if (flip) { r = b; R = Q; q = a; S = P; }
  const e = R.off + R.from[o.e], f = R.off + R.to[o.e], nx = r.NX[e], ny = r.NY[e], tx = -ny, ty = nx;
  const lo = tx * r.X[e] + ty * r.Y[e], hi = tx * r.X[f] + ty * r.Y[f], d0 = nx * r.X[e] + ny * r.Y[e];
  // 相手の辺：深い角のとなりで、いちばん向かい合っている外側の辺
  const i0 = (o.v + S.n - 1) % S.n, i1 = o.v; let g = -1;
  const f0 = nx * q.NX[S.off + i0] + ny * q.NY[S.off + i0], f1 = nx * q.NX[S.off + i1] + ny * q.NY[S.off + i1];
  if (S.ext[i0]) g = i0;
  if (S.ext[i1] && (g < 0 || f1 < f0)) g = i1;
  let ux = q.X[S.off + o.v], uy = q.Y[S.off + o.v], vx = ux, vy = uy;
  if (g >= 0) { const j = S.off + S.from[g], k = S.off + S.to[g]; ux = q.X[j]; uy = q.Y[j]; vx = q.X[k]; vy = q.Y[k]; }
  let su = tx * ux + ty * uy, sv = tx * vx + ty * vy;
  if (su > sv) { let t = su; su = sv; sv = t; t = ux; ux = vx; vx = t; t = uy; uy = vy; vy = t; }
  const A = Math.min(lo, hi), B = Math.max(lo, hi);
  if (sv < A || su > B) return deep;
  const L = sv - su, one = L < .5;
  for (let k = 0; k < (one ? 1 : 2); k++) {
    let t = 0;
    if (!one) t = k ? (sv > B ? (B - su) / L : 1) : su < A ? (A - su) / L : 0;
    const x = ux + (vx - ux) * t, y = uy + (vy - uy) * t, sep = nx * x + ny * y - d0;
    if (sep > margin) continue;
    const gx = flip ? -nx : nx, gy = flip ? -ny : ny, mx = x - nx * sep / 2, my = y - ny * sep / 2;
    let same = null;
    for (const z of pts) if ((z.x - mx) ** 2 + (z.y - my) ** 2 < 4 && z.nx * gx + z.ny * gy > .97) { same = z; break; }
    if (same) { if (sep < same.sep) { same.sep = sep; same.x = mx; same.y = my; same.nx = gx; same.ny = gy; } continue; }
    pts.push(point(mx, my, gx, gy, sep));
  }
}
/* へこみの奥でかみ合ったときの助け船：相手の中に入った角を、いちばん近い本物の辺から押し出す */
function rescue(a, b, pts) {
  for (const [r, q, g] of [[a, b, 1], [b, a, -1]]) for (const S of q.sh.parts) for (let i = 0; i < S.n; i++) {
    if (S.seam[i] && !S.seam[i].ok) continue;
    const x = q.X[S.off + i], y = q.Y[S.off + i];
    if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) continue;
    if (!r.sh.parts.some(R => { for (let j = R.off; j < R.off + R.n; j++) if ((x - r.X[j]) * r.NX[j] + (y - r.Y[j]) * r.NY[j] > 0) return false; return true; })) continue;
    let best = 1e9, nx = 0, ny = 0;
    for (const R of r.sh.parts) for (let j = 0; j < R.n; j++) {
      if (!R.ext[j]) continue;
      const u = R.off + j, v = R.off + (j + 1) % R.n, ex = r.X[v] - r.X[u], ey = r.Y[v] - r.Y[u], px = x - r.X[u], py = y - r.Y[u];
      const t = clamp((px * ex + py * ey) / (ex * ex + ey * ey), 0, 1), d = Math.hypot(px - t * ex, py - t * ey);
      if (d < best) { best = d; nx = r.NX[u]; ny = r.NY[u]; }
    }
    if (best < .5 || best > 1e8 || pts.some(z => (z.x - x) ** 2 + (z.y - y) ** 2 < 4)) continue;
    pts.push(point(x + nx * best / 2, y + ny * best / 2, nx * g, ny * g, -best));
  }
}
const soft = hz => { const w = 2 * Math.PI * hz, a1 = 20 + H * w, a2 = H * w * a1, a3 = 1 / (1 + a2); return [w / a1, a2 * a3, a3]; };
const SOFT = soft(30), HARD = soft(60);

class World {
  constructor() { this.g = new Body(0, -1, GROUND, GROUND.cx, GROUND.cy, 0); this.b = []; this.ct = new Map(); this.nosleep = false; }
  add(b) { this.b.push(b); return b; }
  clone() {
    const w = new World(), by = new Map([[0, w.g]]);
    for (const b of this.b) { const c = w.add(new Body(b.id, b.k, b.sh, b.x, b.y, b.a)); c.vx = b.vx; c.vy = b.vy; c.w = b.w; c.st = b.st; c.rx = b.rx; c.ry = b.ry; c.ra = b.ra; c.sl = b.sl; c.air = b.air; by.set(b.id, c); }
    for (const [key, c] of this.ct) if (by.has(c.a.id) && by.has(c.b.id)) w.ct.set(key, { ...c, a: by.get(c.a.id), b: by.get(c.b.id), pts: c.pts.map(p => ({ ...p })) });
    return w;
  }
  get calm() { return this.b.every(b => b.sl); }
  wake(b) { // つながっている物をまとめて起こす
    const todo = [b];
    while (todo.length) {
      const q = todo.pop(); if (!q.im || !q.sl) continue;
      q.sl = false; q.st = 0;
      for (const c of this.ct.values()) if (c.a === q) todo.push(c.b); else if (c.b === q) todo.push(c.a);
    }
  }
  freeze() { for (const b of this.b) { b.sl = true; b.vx = b.vy = b.w = 0; } }
  remove(ok) {
    const gone = this.b.filter(b => !ok(b)); if (!gone.length) return;
    for (const b of gone) { this.wake(b); for (const c of this.ct.values()) if (c.a === b) this.wake(c.b); else if (c.b === b) this.wake(c.a); }
    this.b = this.b.filter(ok);
    for (const [k, c] of this.ct) if (gone.includes(c.a) || gone.includes(c.b)) this.ct.delete(k);
  }
  pair(a, b) {
    const key = a.id * 65536 + b.id, old = this.ct.get(key);
    const sp = Math.hypot(a.vx - b.vx, a.vy - b.vy) + Math.abs(a.w) * a.sh.r * (a.im ? 1 : 0) + Math.abs(b.w) * b.sh.r;
    const m = Math.max(MARGIN, Math.min(24, sp * DT));
    if (a.x0 > b.x1 + m || b.x0 > a.x1 + m || a.y0 > b.y1 + m || b.y0 > a.y1 + m) { if (old) this.ct.delete(key); return; }
    const pts = [], A = a.B, B = b.B; let deep = false;
    for (let i = 0; i < a.sh.parts.length; i++) for (let j = 0; j < b.sh.parts.length; j++) {
      const p = i * 4, q = j * 4;
      if (A[p] > B[q + 2] + m || B[q] > A[p + 2] + m || A[p + 1] > B[q + 3] + m || B[q + 1] > A[p + 3] + m) continue;
      if (clash(a, a.sh.parts[i], b, b.sh.parts[j], m, pts)) deep = true;
    }
    if (deep) rescue(a, b, pts);
    if (!pts.length) { if (old) this.ct.delete(key); return; }
    for (const p of pts) {
      const x = p.x - a.x, y = p.y - a.y; p.lx = a.c * x + a.s * y; p.ly = a.c * y - a.s * x;
      if (!old) continue;
      let hit = null, d = 25; // 前のコマの力を、いちばん近い点から引きつぐ
      for (const o of old.pts) { if (o.used || o.nx * p.nx + o.ny * p.ny < .9) continue; const e = (o.lx - p.lx) ** 2 + (o.ly - p.ly) ** 2; if (e < d) { d = e; hit = o; } }
      if (hit) { hit.used = true; p.jn = hit.jn; p.jt = hit.jt; p.jr = hit.jr; }
    }
    if (old) old.pts = pts; else this.ct.set(key, { a, b, pts, mu: Math.sqrt(a.sh.fr * b.sh.fr) });
    a.air = b.air = false;
    if (a.im && a.sl !== b.sl) this.wake(a.sl ? a : b);
  }
  step() {
    const bs = this.b, n = bs.length;
    for (const b of bs) { b.px = b.x; b.py = b.y; b.pa = b.a; }
    for (let i = 0; i < n; i++) {
      const b = bs[i];
      if (!b.sl) this.pair(this.g, b);
      for (let j = 0; j < i; j++) if (!b.sl || !bs[j].sl) this.pair(bs[j], b);
    }
    const ps = [];
    for (const c of this.ct.values()) {
      const { a, b } = c; if (b.sl) continue;
      for (const p of c.pts) {
        const { nx, ny } = p, x = p.ax = p.x - a.x, y = p.ay = p.y - a.y, u = p.bx = p.x - b.x, v = p.by = p.y - b.y;
        p.adj = p.sep - ((u - x) * nx + (v - y) * ny);
        const ra = x * ny - y * nx, rb = u * ny - v * nx, ta = x * nx + y * ny, tb = u * nx + v * ny, im = a.im + b.im;
        p.mn = 1 / (im + a.ii * ra * ra + b.ii * rb * rb); p.mt = 1 / (im + a.ii * ta * ta + b.ii * tb * tb); p.mr = 1 / (a.ii + b.ii);
        p.a = a; p.b = b; p.mu = c.mu; ps.push(p);
      }
    }
    for (const b of bs) { b.dx = b.dy = b.da = b.ds = 0; b.dc = 1; }
    const dv = 1 / (1 + H * .05), dw = 1 / (1 + H * .6);
    for (let s = 0; s < SUB; s++) {
      for (const b of bs) if (!b.sl) { b.vy += G * H; if (b.air && b.vy > FALL) b.vy = FALL; b.vx *= dv; b.vy *= dv; b.w *= dw; }
      for (const p of ps) { this.push(p, p.jn, p.jt); p.a.w -= p.a.ii * p.jr; p.b.w += p.b.ii * p.jr; }
      this.solve(ps, true);
      for (const b of bs) if (!b.sl) { b.dx += b.vx * H; b.dy += b.vy * H; b.da += b.w * H; b.dc = Math.cos(b.da); b.ds = Math.sin(b.da); }
      this.solve(ps, false);
    }
    for (const b of bs) if (!b.sl) {
      if (!num(b.x + b.dx + b.y + b.dy + b.a + b.da + b.vx + b.vy + b.w)) { b.vx = b.vy = b.w = b.dx = b.dy = b.da = 0; } // 万一のとき
      b.x += b.dx; b.y += b.dy; b.a += b.da; b.place();
    }
    this.rest();
  }
  push(p, jn, jt) {
    const { a, b } = p, x = jn * p.nx - jt * p.ny, y = jn * p.ny + jt * p.nx;
    a.vx -= a.im * x; a.vy -= a.im * y; a.w -= a.ii * (p.ax * y - p.ay * x);
    b.vx += b.im * x; b.vy += b.im * y; b.w += b.ii * (p.bx * y - p.by * x);
  }
  solve(ps, bias) {
    for (let i = 0, n = ps.length; i < n; i++) { // 行きは下から、帰りは上から。高い塔のゆれが早くおさまる
      const p = ps[bias ? i : n - 1 - i], a = p.a, b = p.b, nx = p.nx, ny = p.ny;
      // ころがり止め：ふれた所に少し幅があるように、ねばらせる
      const rl = ROLL * p.jn, jr = clamp(p.jr - p.mr * (b.w - a.w), -rl, rl), dr = jr - p.jr;
      if (dr) { p.jr = jr; a.w -= a.ii * dr; b.w += b.ii * dr; }
      // すべり止め
      let vx = b.vx - b.w * p.by - a.vx + a.w * p.ay, vy = b.vy + b.w * p.bx - a.vy - a.w * p.ax;
      const lim = p.mu * p.jn, jt = clamp(p.jt - p.mt * (vy * nx - vx * ny), -lim, lim), dt = jt - p.jt;
      p.jt = jt; if (dt) this.push(p, 0, dt);
      // 押し返し
      vx = b.vx - b.w * p.by - a.vx + a.w * p.ay; vy = b.vy + b.w * p.bx - a.vy - a.w * p.ax;
      const s = p.adj + nx * (b.dx - a.dx + b.dc * p.bx - b.ds * p.by - a.dc * p.ax + a.ds * p.ay) + ny * (b.dy - a.dy + b.ds * p.bx + b.dc * p.by - a.ds * p.ax - a.dc * p.ay);
      let bi = 0, ms = 1, is = 0;
      if (s > 0) bi = s / H;
      else if (bias && s < -SLOP) { const k = a.im ? SOFT : HARD; bi = Math.max(k[0] * (s + SLOP), -PUSH); ms = k[1]; is = k[2]; }
      const jn = Math.max(0, p.jn - p.mn * ms * (vx * nx + vy * ny + bi) - is * p.jn), d = jn - p.jn;
      p.jn = jn; if (d) this.push(p, d, 0);
    }
  }
  rest() { // つながった物が、みなしばらく静かなら眠らせる
    const find = b => { while (b.root !== b) b = b.root = b.root.root; return b; };
    for (const b of this.b) { b.root = b; 
      if (Math.abs(b.x - b.rx) + Math.abs(b.y - b.ry) < STILL && Math.abs(b.a - b.ra) < STILL_A) b.st += DT;
      else { b.st = 0; b.rx = b.x; b.ry = b.y; b.ra = b.a; }
    }
    if (this.nosleep) return;
    for (const c of this.ct.values()) if (c.a.im) { const x = find(c.a), y = find(c.b); if (x !== y) x.root = y; }
    const low = new Map();
    for (const b of this.b) { const r = find(b); low.set(r, Math.min(low.get(r) ?? 1e9, b.st)); }
    for (const b of this.b) if (!b.sl && low.get(find(b)) >= SLEEP_T) { b.sl = true; b.vx = b.vy = b.w = 0; }
  }
}
const gone = b => b.y0 > 14; // 物の全体が台の上面より下：落ちた

/* ---------- ルール ---------- */
const sigOf = ps => { let h = ps.length; for (const p of ps) for (const q of (Array.isArray(p?.outline) ? p.outline : [])) h = (Math.imul(h, 31) + Math.round(q?.[0] * 10) * 7 + Math.round(q?.[1] * 10)) | 0; return h; };
const cache = new WeakMap();
const shapesOf = ps => { let s = cache.get(ps); if (!s) cache.set(ps, s = ps.map(p => makeShape(p))); return s; };
const level = l => l === 1 || l === 2 || l === 3 ? l : null;
const PHASES = ['aim', 'fall', 'crash', 'over'];

class Tsumi {
  constructor({ names = [], chars = [], bots = [], seed, pieces } = {}) {
    this.use(pieces);
    this.rs = (num(seed) ? seed : Math.random() * 2 ** 32) >>> 0;
    this.seq = Date.now() % 1e9;
    this.p = names.map((name, i) => ({ name, c: chars[i] ?? i, out: false, bot: level(bots[i]) }));
    this.ids = 0; this.bag = []; this.best = 0; this.winner = -1; this.acc = 0;
    this.turn = Math.floor(this.rnd() * this.p.length);
    this.nk = this.draw();
    this.clear();
    if (this.p.length < 2) { this.phase = 'over'; this.winner = this.p.length - 1; this.held = null; }
    else this.ready();
  }
  use(pieces) {
    const ps = pieces ?? globalThis.TSUMI_PIECES;
    if (!Array.isArray(ps) || !ps.length) throw new Error('TSUMI_PIECES がありません');
    this.sh = shapesOf(ps); this.sig = sigOf(ps);
  }
  rnd() { this.rs = (this.rs + 0x6D2B79F5) | 0; let t = Math.imul(this.rs ^ this.rs >>> 15, 1 | this.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  draw() { // ひと回り全部出るまで、同じ物は出ない
    if (!this.bag.length) { this.bag = this.sh.map((_, i) => i); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
    return this.bag.pop();
  }
  clear() { this.w = new World(); this.top = 0; this.count = 0; }
  next(i) { for (let k = 1; k <= this.p.length; k++) { const j = (i + k) % this.p.length; if (!this.p[j].out) return j; } return i; }
  get live() { return this.p.filter(q => !q.out).length; }
  ready() { // turn の人に、次の物を持たせる
    this.phase = 'aim'; this.t = 0; this.loser = -1; this.plan = null;
    const k = this.nk; this.nk = this.draw();
    this.held = { k, x: 0, a: 0, px: 0, pa: 0, y: this.top - GAP - this.sh[k].ro };
    this.seq++;
  }
  over() { this.winner = this.p.findIndex(q => !q.out); this.phase = 'over'; this.t = 0; this.held = null; this.plan = null; this.seq++; }

  /* 操作 */
  aim(x) { if (this.phase !== 'aim' || !num(x)) return false; this.held.x = this.held.px = clamp(x, -REACH, REACH); return true; }
  turnBy(r) { if (this.phase !== 'aim' || !num(r)) return false; this.held.a = this.held.pa = (this.held.a + r) % (Math.PI * 2); return true; }
  drop() {
    if (this.phase !== 'aim') return false;
    this.w.add(this.body(++this.ids, this.held)).air = true;
    this.held = null; this.plan = null; this.phase = 'fall'; this.t = 0; this.seq++;
    return true;
  }
  body(id, h) { const s = this.sh[h.k], c = Math.cos(h.a), n = Math.sin(h.a); return new Body(id, h.k, s, h.x + c * s.cx - n * s.cy, h.y + n * s.cx + c * s.cy, h.a); }
  leave(i) {
    const q = this.p[i];
    if (!q || q.out || this.phase === 'over' || this.live < 2) return false;
    q.out = true; this.seq++;
    if (this.phase === 'crash') return true; // 崩れを見せ終わってから決まる
    if (this.live === 1) this.over();
    else if (this.phase === 'aim' && i === this.turn) { this.turn = this.next(i); this.t = 0; this.plan = null; this.held.x = this.held.px = this.held.a = this.held.pa = 0; }
    return true;
  }
  bot(i, l) { const q = this.p[i]; if (!q) return false; q.bot = level(l); if (i === this.turn) this.plan = null; return true; }

  /* 時間を進める */
  step(ms) {
    if (!num(ms) || ms <= 0) return;
    this.acc += Math.min(ms, 250) / 1000;
    while (this.acc >= DT - 1e-9) { this.acc = Math.max(0, this.acc - DT); this.tick(); }
  }
  tick() {
    this.t += DT;
    const w = this.w;
    if (this.phase === 'aim') {
      const h = this.held; h.px = h.x; h.pa = h.a;
      if (this.p[this.turn].bot) this.think();
      if (this.phase === 'aim' && this.t * 1000 >= AIM_MS) this.drop();
    } else if (this.phase === 'fall') {

      w.step();
      if (w.b.some(gone)) {
        this.loser = this.turn; this.p[this.turn].out = true; this.phase = 'crash'; this.t = 0; this.seq++;
      } else if (w.calm || this.t >= SETTLE && (this.t >= SETTLE + 4 || w.b.every(b => Math.hypot(b.vx, b.vy) < 8))) {
        w.freeze(); for (const b of w.b) { b.px = b.x; b.py = b.y; b.pa = b.a; }
        this.count = w.b.length; this.best = Math.max(this.best, this.count);
        this.top = Math.min(0, ...w.b.map(b => b.y0));
        this.turn = this.next(this.turn); this.ready();
      }
    } else if (w.b.length && (this.phase === 'crash' || this.t < 6)) {
      w.step(); w.remove(b => b.y < 1500);
    }
    if (this.phase === 'crash' && this.t >= CRASH) {
      if (this.live < 2) this.over();
      else { this.clear(); this.turn = this.next(this.turn); this.ready(); }
    }
  }

  /* 画面に見せるもの。コマとコマのあいだは、なめらかにつなぐ */
  view() {
    const f = clamp(this.acc / DT, 0, 1), r = v => Math.round(v * 100) / 100, r4 = v => Math.round(v * 1e4) / 1e4, mix = (a, b) => a + (b - a) * f, h = this.held;
    return {
      seq: this.seq, phase: this.phase, turn: this.turn,
      held: h && { k: h.k, x: r(mix(h.px, h.x)), y: r(h.y), a: r4(mix(h.pa, h.a)) }, next: this.nk,
      bodies: this.w.b.map(b => { const a = mix(b.pa, b.a), c = Math.cos(a), s = Math.sin(a), { cx, cy } = b.sh; return [b.id, b.k, r(mix(b.px, b.x) - c * cx + s * cy), r(mix(b.py, b.y) - s * cx - c * cy), r4(a)]; }),
      p: this.p.map(q => ({ name: q.name, c: q.c, out: q.out, bot: q.bot })),
      top: r(this.top), count: this.count, loser: this.loser, winner: this.winner, best: this.best,
      left: this.phase === 'aim' ? Math.max(0, Math.round(AIM_MS - this.t * 1000)) : null,
    };
  }

  /* 保存と再開 */
  save() {
    const { seq, rs, phase, turn, t, acc, top, count, loser, winner, best, nk, ids, sig } = this;
    return {
      v: 1, sig, seq, rs, phase, turn, t, acc, top, count, loser, winner, best, nk, ids, bag: [...this.bag], held: this.held && { ...this.held }, p: this.p.map(q => ({ ...q })),
      b: this.w.b.map(b => [b.id, b.k, b.x, b.y, b.a, b.vx, b.vy, b.w, b.st, (b.sl ? 1 : 0) + (b.air ? 2 : 0), b.px, b.py, b.pa, b.rx, b.ry, b.ra]),
      ct: [...this.w.ct.values()].map(c => [c.a.id, c.b.id, ...c.pts.flatMap(p => [p.lx, p.ly, p.nx, p.ny, p.jn, p.jt, p.jr])]),
    };
  }
  /* こわれたデータや、物の形が変わったあとの古いデータなら null */
  static load(d, pieces) {
    try {
      const o = Object.create(Tsumi.prototype); o.use(pieces);
      const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, K = o.sh.length - 1;
      if (!d || d.v !== 1 || d.sig !== o.sig || !PHASES.includes(d.phase)) return null;
      if (!Array.isArray(d.p) || !d.p.length || d.p.length > 16 || !d.p.every(q => q && typeof q === 'object' && typeof q.out === 'boolean')) return null;
      const P = d.p.length - 1;
      if (!int(d.turn, 0, P) || !int(d.loser, -1, P) || !int(d.winner, -1, P) || !int(d.nk, 0, K) || !int(d.ids, 0, 1e9) || !int(d.count, 0, 1e6) || !int(d.best, 0, 1e6)) return null;
      if (![d.seq, d.rs, d.t, d.acc, d.top].every(num) || d.t < 0 || d.acc < 0 || d.acc > 1) return null;
      if (!Array.isArray(d.bag) || !d.bag.every(k => int(k, 0, K)) || !Array.isArray(d.b) || d.b.length > 500 || !Array.isArray(d.ct)) return null;
      const h = d.held;
      if ((d.phase === 'aim') !== !!h || h && (!int(h.k, 0, K) || ![h.x, h.y, h.a, h.px, h.pa].every(num))) return null;
      const live = d.p.filter(q => !q.out).length;
      if (d.phase === 'over' ? d.winner < 0 : live < (d.phase === 'crash' ? 1 : 2)) return null;
      if (d.phase === 'aim' && d.p[d.turn].out) return null;
      for (const k of ['sig', 'seq', 'rs', 'phase', 'turn', 't', 'acc', 'top', 'count', 'loser', 'winner', 'best', 'nk', 'ids']) o[k] = d[k];
      o.bag = [...d.bag]; o.plan = null; o.w = new World();
      o.held = h ? { k: h.k, x: clamp(h.x, -REACH, REACH), a: h.a, px: h.px, pa: h.pa, y: h.y } : null;
      o.p = d.p.map((q, i) => ({ name: String(q.name ?? ''), c: q.c ?? i, out: q.out, bot: level(q.bot) }));
      const by = new Map([[0, o.w.g]]);
      for (const b of d.b) {
        if (!Array.isArray(b) || b.length !== 16 || !b.every(num) || !int(b[0], 1, d.ids) || !int(b[1], 0, K) || by.has(b[0])) return null;
        const q = o.w.add(new Body(b[0], b[1], o.sh[b[1]], b[2], b[3], b[4]));
        [q.vx, q.vy, q.w, q.st] = b.slice(5, 9); q.sl = !!(b[9] & 1); q.air = !!(b[9] & 2); [q.px, q.py, q.pa, q.rx, q.ry, q.ra] = b.slice(10); by.set(b[0], q);
      }
      for (const c of d.ct) {
        if (!Array.isArray(c) || !c.every(num) || c.length % 7 !== 2) return null;
        const a = by.get(c[0]), b = by.get(c[1]); if (!a || !b || a === b || !b.im) return null;
        const pts = [];
        for (let i = 2; i < c.length; i += 7) pts.push(Object.assign(point(0, 0, c[i + 2], c[i + 3], 0), { lx: c[i], ly: c[i + 1], jn: Math.max(0, c[i + 4]), jt: c[i + 5], jr: c[i + 6] }));
        o.w.ct.set(a.id * 65536 + b.id, { a, b, pts, mu: Math.sqrt(a.sh.fr * b.sh.fr) });
      }
      return o;
    } catch { return null; }
  }

  /* ---------- コンピューター ----------
     n は頭の中で試す置きかたの数、dx・da は手もとのずれ、up は塔が高くなるほど手がふるえる度合い */
  think() {
    const h = this.held, lv = this.p[this.turn].bot, set = BOTS[lv];
    let m = this.plan;
    if (!m) {
      m = this.plan = { list: this.ideas(set.n), i: 0, first: set.n, sim: null, best: null, min: .7 + this.rnd() * .7, wait: .25 + this.rnd() * .5, ph: this.rnd() * 6, go: null };
      m.from = m.list[0];
    }
    if (!m.go) {
      if (set.sim) this.imagine(m, set.again);
      if (this.t >= m.min && (!set.sim || m.i >= m.list.length || this.t > 7)) {
        const c = m.best ?? m.list[0], g = () => this.rnd() + this.rnd() + this.rnd() - 1.5, k = 1 + this.w.b.length * set.up; // g はおよそ正規分布
        m.go = { x: clamp(c.x + g() * set.dx * k, -REACH, REACH), a: c.a + g() * set.da * k };
      }
    }
    // 考えているあいだは、最初の思いつきのあたりでゆらゆらする
    const to = m.go ?? { x: m.from.x * .6 + Math.sin(this.t * 1.7 + m.ph) * 22, a: this.t > .5 ? m.from.a * .5 : 0 };
    const dx = to.x - h.x, da = to.a - h.a, sp = m.go ? 1 : .5;
    h.x += clamp(dx * 5, -230 * sp, 230 * sp) * DT; h.a += clamp(da * 5, -2.6 * sp, 2.6 * sp) * DT;
    if (m.go && Math.abs(dx) < .8 && Math.abs(da) < .012 && (m.wait -= DT) <= 0) this.drop();
  }
  ideas(n) { // 平らに置ける向きを、台の上のいろいろな場所に
    const s = this.sh[this.held.k], rs = s.rests.length ? s.rests : [{ a: 0, room: 10, h: 40 }], out = [];
    const wt = rs.map(r => r.room / (r.h + 20)), sum = wt.reduce((a, b) => a + b, 0);
    for (let i = 0; i < n; i++) {
      let u = this.rnd() * sum, k = 0; while (k < rs.length - 1 && (u -= wt[k]) > 0) k++;
      let a = rs[k].a % (2 * Math.PI); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI;
      const x = ((i + this.rnd()) / n - .5) * 180;
      out.push({ x: x - Math.cos(a) * s.cx + Math.sin(a) * s.cy, a }); // x は重心の位置で考える
    }
    return out.sort((p, q) => Math.abs(p.x) - Math.abs(q.x));
  }
  imagine(m, again) { // 1コマに少しずつ試す。物が多いほど歩みを小さくして、コマ落ちさせない
    for (let left = Math.max(2, Math.round(100 / (this.w.b.length + 5))); left > 0 && m.i < m.list.length;) {
      const c = m.list[m.i];
      if (!m.sim) {
        const w = m.sim = this.w.clone(), b = this.body(1e6 % 65536, { ...this.held, x: c.x, a: c.a });
        let y = 0; for (const o of w.b) if (o.x0 < b.x1 && o.x1 > b.x0) y = Math.min(y, o.y0);
        const d = Math.max(0, y - 2 - b.y1); b.y += d; b.vy = Math.min(FALL, Math.sqrt(2 * G * d)); b.air = true; b.place(); w.add(b); m.n = 0; // 何もない所は飛ばす
        left--; continue;
      }
      const w = m.sim; w.step(); m.n++; left--;
      const fell = w.b.some(gone);
      if (!fell && !w.calm && m.n < 150) continue;
      let s = 0;
      if (fell) s = 1e5 - m.n;
      else {
        let mx = 0, mm = 0, move = 0, top = 0;
        for (const b of w.b) { mx += b.x * b.sh.m; mm += b.sh.m; top = Math.min(top, b.y0); const o = this.w.b.find(q => q.id === b.id); if (o) move = Math.max(move, Math.hypot(o.x - b.x, o.y - b.y) + Math.abs(o.a - b.a) * 40); }
        const b = w.b.at(-1);
        s = (this.top - top) * .7 + move * 1.5 + Math.abs(mx / mm) * .6 + Math.max(0, Math.abs(b.x) - 70) + Math.abs(b.x - c.x) * .2 + (w.calm ? 0 : 60);
      }
      m.sim = null; m.i++;
      if (c.of) c.of.s += s; else c.s = s;
      if (m.i === m.first && again) { // よさそうな3つは、少しずらしても平気かを確かめる
        for (const q of m.list.slice().sort((a, b) => a.s - b.s).slice(0, 3)) { q.s *= 1.01; for (const e of [-1, 1]) m.list.push({ x: q.x + e * 9, a: q.a + e * .04, of: q }); q.sure = true; }
      }
      if (m.i === m.list.length || !m.best) m.best = m.list.filter(q => q.s !== undefined && (q.sure || !again || m.i < m.list.length)).sort((a, b) => a.s - b.s)[0];
    }
  }
}
const BOTS = { 1: { n: 3, sim: false, dx: 55, da: .6, up: .03 }, 2: { n: 7, sim: true, dx: 16, da: .11, up: .04 }, 3: { n: 18, sim: true, again: true, dx: 7, da: .04, up: .06 } };

Tsumi.World = World; Tsumi.Body = Body; Tsumi.makeShape = makeShape; // 試験用
globalThis.Tsumi = Tsumi;
})();
if (typeof module !== 'undefined') module.exports = globalThis.Tsumi;

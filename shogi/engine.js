/* 将棋のルールと探索。画面からはルールとして、Web Workerとしてはコンピューターの思考に使う。
   盤は壁つきの1次元配列（横11×縦13）。マス = (段+2)*11 + 列+1、段0が一段目、列0が9筋。
   駒は種類（1歩 2香 3桂 4銀 5金 6角 7飛 8王、成ると+8）に、後手なら+16。 */
'use strict';
const SFEN = 'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1';
const WALL = 255, KING = 8, CELLS = [];
const sq = (r, f) => (r + 2) * 11 + f + 1, rowOf = s => (s / 11 | 0) - 2, fileOf = s => s % 11 - 1;
for (let r = 0; r < 9; r++) for (let f = 0; f < 9; f++) CELLS.push(sq(r, f));
const ROW = new Int8Array(143), FIL = new Int8Array(143); for (const s of CELLS) { ROW[s] = rowOf(s); FIL[s] = fileOf(s); }
// 手：元のマス | 先のマス<<8 | 成<<16。持ち駒を打つ手は、元のマスの代わりに駒の種類（1〜7）
const mv = (from, to, promo = 0) => from | to << 8 | promo << 16;
const mFrom = m => m & 255, mTo = m => m >> 8 & 255, mPromo = m => m >> 16, isDrop = m => (m & 255) < 8;
const base = t => t === KING ? KING : t & 7;
const DIRS = [-12, -11, -10, -1, 1, 10, 11, 12], ALL = [0, 1, 2, 3, 4, 5, 6, 7], GOLD = [0, 1, 2, 3, 4, 6], DIAG = [0, 2, 5, 7], LINE = [1, 3, 4, 6]; // 先手から見た向き
const STEP = [[], [1], [], [], [0, 1, 2, 5, 7], GOLD, [], [], ALL, GOLD, GOLD, GOLD, GOLD, [], LINE, DIAG], SLIDE = [[], [], [1], [], [], [], DIAG, LINE, [], [], [], [], [], [], DIAG, LINE];
const NEAR = new Int32Array(8), FAR = new Int32Array(8);
for (let t = 1; t < 16; t++) { for (const d of STEP[t]) NEAR[d] |= 1 << t; for (const d of SLIDE[t]) { NEAR[d] |= 1 << t; FAR[d] |= 1 << t; } }

const ZN = 32 * 143 + 2 * 8 * 19 + 1, ZL = new Int32Array(ZN), ZH = new Int32Array(ZN), Z_HAND = 32 * 143, Z_TURN = ZN - 1;
{ let s = 0x9e3779b9; const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s | 0; }; for (let i = 0; i < ZN; i++) { ZL[i] = next(); ZH[i] = next(); } }

class Shogi {
  constructor(sfen = SFEN) {
    this.b = new Uint8Array(143).fill(WALL); for (const s of CELLS) this.b[s] = 0;
    this.hand = [new Uint8Array(8), new Uint8Array(8)]; this.kings = [0, 0]; this.stack = []; this.lo = 0; this.hi = 0; this.turn = 0; this.lean = false;
    const [rows, turn, hand] = sfen.split(' '), L = '.PLNSGBRK';
    rows.split('/').forEach((row, r) => { let f = 0, up = 0; for (const c of row) { if (c === '+') up = 8; else if (c >= '1' && c <= '9') f += +c; else { const U = c.toUpperCase(); this.put(sq(r, f++), L.indexOf(U) + up + (c === U ? 0 : 16)); up = 0; } } });
    if (hand !== '-') for (const [, n, c] of hand.matchAll(/(\d*)([A-Za-z])/g)) { const U = c.toUpperCase(); for (let i = +n || 1; i; i--) this.give(c === U ? 0 : 1, L.indexOf(U), 1); }
    if (turn === 'w') { this.turn = 1; this.flip(Z_TURN); }
  }
  flip(i) { this.lo ^= ZL[i]; this.hi ^= ZH[i]; }
  put(s, p) { this.b[s] = p; this.flip(p * 143 + s); if ((p & 15) === KING) this.kings[p >> 4] = s; }
  take(s) { this.flip(this.b[s] * 143 + s); this.b[s] = 0; }
  give(c, t, d) { const h = this.hand[c], i = Z_HAND + (c * 8 + t) * 19; this.flip(i + h[t]); h[t] += d; this.flip(i + h[t]); }
  attacked(s, by) {
    const b = this.b, g = by ? -1 : 1;
    for (let i = 0; i < 8; i++) {
      const d = DIRS[i] * g; let t = s - d, p = b[t];
      if (p) { if (p >> 4 === by && NEAR[i] >> (p & 15) & 1) return true; continue; }
      if (!FAR[i]) continue;
      do { t -= d; p = b[t]; } while (!p);
      if (p >> 4 === by && FAR[i] >> (p & 15) & 1) return true;
    }
    const n = 3 + by * 16; return b[s + 21 * g] === n || b[s + 23 * g] === n;
  }
  check(side = this.turn) { return this.attacked(this.kings[side], 1 - side); }
  moves(caps = false) { // 王手放置だけは調べない
    const out = [], b = this.b, me = this.turn, g = me ? -1 : 1, lean = this.lean, home = r => me ? 8 - r : r; // home：相手側の端から数えた段
    for (const s of CELLS) {
      const p = b[s]; if (!p || p >> 4 !== me) continue; const k = p & 15, zs = home(ROW[s]) < 3, can = k < 8 && k !== 5;
      const add = t => {
        const r = home(ROW[t]), up = can && (zs || r < 3);
        if (caps && !b[t] && !(k === 1 && up)) return;
        if (up) out.push(mv(s, t, 1));
        if (up && lean && (k === 1 || k > 5)) return;
        if (r === 0 && k < 4 || r === 1 && k === 3) return; // 行き所がなくなる
        out.push(mv(s, t));
      };
      if (k === 3) { for (const o of [-23, -21]) { const t = s + o * g; if (b[t] !== WALL && (!b[t] || b[t] >> 4 !== me)) add(t); } continue; }
      for (const i of STEP[k]) { const t = s + DIRS[i] * g; if (b[t] !== WALL && (!b[t] || b[t] >> 4 !== me)) add(t); }
      for (const i of SLIDE[k]) { const d = DIRS[i] * g; let t = s + d; for (; !b[t]; t += d) add(t); if (b[t] !== WALL && b[t] >> 4 !== me) add(t); }
    }
    if (caps) return out;
    const h = this.hand[me];
    for (let k = 1; k < 8; k++) {
      if (!h[k]) continue; let used = 0;
      if (k === 1) for (const s of CELLS) if (b[s] === 1 + me * 16) used |= 1 << FIL[s];
      for (const t of CELLS) {
        if (b[t]) continue; const r = home(ROW[t]);
        if (r === 0 && k < 4 || r === 1 && k === 3 || used >> FIL[t] & 1) continue;
        if (k === 1 && b[t - 11 * g] === KING + (1 - me) * 16 && this.pawnMate(mv(1, t))) continue;
        out.push(mv(k, t));
      }
    }
    return out;
  }
  pawnMate(m) { if (!this.make(m)) return false; const x = !this.legal().length; this.undo(); return x; } // 打ち歩詰め
  make(m, loose = false) { // 自分の王を取られる手なら戻して false（loose なら許す）
    const b = this.b, me = this.turn, f = mFrom(m), t = mTo(m), cap = b[t];
    this.stack.push([m, cap, this.lo, this.hi]);
    if (f < 8) { this.give(me, f, -1); this.put(t, f + me * 16); }
    else { const p = b[f]; if (cap) { this.take(t); if ((cap & 15) !== KING) this.give(me, base(cap & 15), 1); } this.take(f); this.put(t, p + (mPromo(m) ? 8 : 0)); }
    this.turn = 1 - me; this.flip(Z_TURN);
    if (!loose && this.check(me)) { this.undo(); return false; }
    return true;
  }
  undo() {
    const [m, cap, lo, hi] = this.stack.pop(), b = this.b, me = 1 - this.turn, f = mFrom(m), t = mTo(m); this.turn = me;
    if (f < 8) { b[t] = 0; this.hand[me][f]++; }
    else { b[f] = b[t] - (mPromo(m) ? 8 : 0); b[t] = cap; if ((b[f] & 15) === KING) this.kings[me] = f; if (cap && (cap & 15) !== KING) this.hand[me][base(cap & 15)]--; }
    this.lo = lo; this.hi = hi; return m;
  }
  legal() { return this.moves().filter(m => { if (!this.make(m)) return false; this.undo(); return true; }); }
  options(loose) { return loose ? this.gone() ? [] : this.moves() : this.legal(); }
  gone() { return this.b[this.kings[this.turn]] !== KING + this.turn * 16; }
  kingCatch() { const k = this.kings[1 - this.turn]; return this.moves(true).find(m => mTo(m) === k) || 0; }
  repeats() { let n = 0; for (let i = this.stack.length - 2; i >= 0; i -= 2) if (this.stack[i][2] === this.lo && this.stack[i][3] === this.hi) n++; return n; }
  result() { // null か {r: 理由, w: 勝った側。引き分けは -1}
    if (this.gone()) return { r: 'king', w: 1 - this.turn };
    if (this.check(1 - this.turn)) return null; // 王を取れる。続ける
    if (!this.legal().length) return { r: 'mate', w: 1 - this.turn };
    if (this.repeats() >= 3) { // 同じ局面が4回。その間ずっと王手をかけていた側がいれば、その側の負け
      const from = this.stack.findIndex(x => x[2] === this.lo && x[3] === this.hi), all = [true, true], g = new Shogi();
      this.stack.forEach(([m], i) => { const c = g.turn; g.make(m, true); if (i >= from && !g.check()) all[c] = false; });
      return all[0] !== all[1] ? { r: 'perp', w: all[0] ? 1 : 0 } : { r: 'rep', w: -1 };
    }
    return this.stack.length >= 500 ? { r: 'long', w: -1 } : null;
  }
}
const NAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '王', 'と', '成香', '成桂', '成銀', '', '馬', '龍'];
const sqName = s => '９８７６５４３２１'[fileOf(s)] + '一二三四五六七八九'[rowOf(s)];
/* 棋譜の1手。full なら、ほかの将棋ソフトで読めるKIF形式 */
function kif(g, m, full) {
  const f = mFrom(m), t = mTo(m), k = f < 8 ? f : g.b[f] & 15, last = g.stack.at(-1), same = last && mTo(last[0]) === t, num = `(${9 - fileOf(f)}${rowOf(f) + 1})`;
  const o = f < 8 || !full ? g.legal().some(x => x !== m && mTo(x) === t && mFrom(x) !== f && !isDrop(x) && (g.b[mFrom(x)] & 15) === k) : false;
  const end = mPromo(m) ? '成' : f < 8 ? full || o ? '打' : '' : !full && k < 8 && k !== 5 && g.moves().includes(mv(f, t, 1)) ? '不成' : '';
  return (same ? '同' + (full ? '　' : '') : sqName(t)) + NAME[k] + end + (f < 8 ? '' : full || o ? num : '');
}

/* ---- 評価：駒の価値、持ち駒、王のまわり ---- */
const VAL = [0, 100, 300, 330, 500, 560, 850, 1000, 0, 560, 540, 540, 550, 0, 1180, 1350], HELD = [0, 112, 330, 360, 545, 620, 940, 1120];
const SWING = VAL.map((v, t) => t && t !== 13 ? v + (HELD[base(t)] || 0) : 0); SWING[KING] = 9000;
function evaluate(g) {
  const b = g.b, sc = [0, 0];
  for (let i = 0; i < 81; i++) {
    const s = CELLS[i], p = b[s]; if (!p) continue; const k = p & 15, c = p >> 4, r = c ? 8 - ROW[s] : ROW[s], f = FIL[s]; if (k === KING) continue;
    const own = g.kings[c], foe = g.kings[1 - c], dOwn = Math.max(Math.abs(ROW[own] - ROW[s]), Math.abs(FIL[own] - f)), dFoe = Math.max(Math.abs(ROW[foe] - ROW[s]), Math.abs(FIL[foe] - f));
    let v = VAL[k];
    if (k === 1) v += (8 - r) * 3 + (f === FIL[own] || Math.abs(f - FIL[own]) === 1 && r > 4 ? 10 : 0);
    else if (k === 4 || k === 5) v += (dOwn < 3 ? 26 - dOwn * 6 : 0) + (dFoe < 4 ? (4 - dFoe) * 14 : 0) + (k === 4 && r < 8 ? 12 : 0) - (k === 5 && r < 6 && dFoe > 3 ? 20 : 0);
    else if (k > 8 && k < 13) v += Math.max(0, 5 - dFoe) * 22;
    else if (k === 3) v += r === 8 ? 0 : r < 5 && dFoe > 4 ? -25 : 10;
    else if (k === 7) { v += r < 3 ? 60 : 0; sc[1 - c] += Math.min(5, Math.abs(f - FIL[foe])) * 7; } // 王は相手の飛車から離れる
    else if (k === 14) v += dOwn < 4 ? 50 : Math.max(0, 5 - dFoe) * 14;
    else if (k === 15) v += Math.max(0, 6 - dFoe) * 12;
    else if (k === 6) { const u = c ? 11 : -11; if (b[s + u - 1] === 0 || b[s + u + 1] === 0) v += 20; }
    sc[c] += v;
  }
  for (let c = 0; c < 2; c++) {
    const h = g.hand[c]; let arms = 0; for (let k = 1; k < 8; k++) if (h[k]) { sc[c] += h[k] * HELD[k]; if (k > 1) arms += h[k]; }
    const o = 1 - c, K = g.kings[o], r = o ? 8 - ROW[K] : ROW[K], f = FIL[K]; let open = 0, wall = 0;
    for (const d of DIRS) { const p = b[K + d]; if (!p) open++; else if (p !== WALL && p >> 4 === o) wall++; }
    sc[o] += wall * 11 - open * Math.min(5, arms) * 9 - (r < 8 ? (8 - r) * 24 : 0) + (r > 6 ? Math.abs(f - 4) * 13 : 0);
  }
  return (g.turn ? sc[1] - sc[0] : sc[0] - sc[1]) + 12;
}

/* ---- 探索 ---- */
const MATE = 30000, TN = 1 << 19, tK = new Int32Array(TN), tM = new Int32Array(TN), tS = new Int16Array(TN), tD = new Int8Array(TN), tF = new Uint8Array(TN);
let nodes = 0, stopAt = 0; const killers = new Int32Array(256), heur = new Int32Array(40 * 143), STOP = { stop: true };
const slot = (g, m) => (isDrop(m) ? 32 + mFrom(m) : g.b[mFrom(m)]) * 143 + mTo(m);
function order(g, ms, first, ply) {
  const b = g.b, l = new Array(ms.length);
  for (let i = 0; i < ms.length; i++) { const m = ms[i], c = b[mTo(m)]; l[i] = [m, m === first ? 1e9 : c ? 1e7 + SWING[c & 15] * 16 - (VAL[b[mFrom(m)] & 15] || 2000) + (mPromo(m) ? 500 : 0) : m === killers[ply * 2] || m === killers[ply * 2 + 1] ? 9e6 : mPromo(m) ? 8e6 + VAL[b[mFrom(m)] & 15] : heur[slot(g, m)]]; }
  return l.sort((x, y) => y[1] - x[1]);
}
function tick() { if ((++nodes & 511) === 0 && Date.now() > stopAt) throw STOP; }
function quiet(g, a, z, ply, q) {
  tick(); const chk = q < 4 && g.check(); let best = -MATE + ply, stand = 0;
  if (!chk) { best = stand = evaluate(g); if (best >= z || q > 12) return best; if (best > a) a = best; }
  for (const [m] of order(g, g.moves(!chk), 0, 127)) {
    if (!chk && stand + SWING[g.b[mTo(m)] & 15] + (mPromo(m) ? 500 : 0) + 120 < a) continue;
    if (!g.make(m)) continue; const s = -quiet(g, -z, -a, ply + 1, q + 1); g.undo(); if (s > best) { best = s; if (s > a) { a = s; if (a >= z) break; } }
  }
  return best;
}
function search(g, d, a, z, ply, nul) {
  if (g.repeats()) return 0;
  const chk = g.check(); if (chk && ply < 30) d++; if (d <= 0) return quiet(g, a, z, ply, 0); tick();
  const i = g.lo & TN - 1; let first = 0;
  if (tK[i] === g.hi) { first = tM[i]; if (tD[i] >= d) { let s = tS[i]; if (s > 29000) s -= ply; else if (s < -29000) s += ply; if (tF[i] === 0 || tF[i] === 1 && s >= z || tF[i] === 2 && s <= a) return s; } }
  if (nul && !chk && d >= 3 && z < 29000 && evaluate(g) >= z) {
    g.stack.push([0, 0, g.lo, g.hi]); g.flip(Z_TURN); g.turn ^= 1; let s;
    try { s = -search(g, d - 3, -z, -z + 1, ply + 1, false); } finally { const x = g.stack.pop(); g.turn ^= 1; g.lo = x[2]; g.hi = x[3]; }
    if (s >= z) return s > 29000 ? z : s;
  }
  let best = -MATE + ply, bm = 0, n = 0; const a0 = a, lo = g.lo, hi = g.hi;
  for (const [m] of order(g, g.moves(), first, ply)) {
    const calm = !g.b[mTo(m)] && !mPromo(m), pc = slot(g, m); if (!g.make(m)) continue; n++; let s;
    try {
      if (n === 1) s = -search(g, d - 1, -z, -a, ply + 1, true);
      else { const r = calm && !chk && d >= 2 && n > 5 && !g.check() ? (n > 30 && d > 3 ? 3 : n > 14 ? 2 : 1) : 0; s = -search(g, d - 1 - r, -a - 1, -a, ply + 1, true); if (s > a && (r || s < z)) s = -search(g, d - 1, -z, -a, ply + 1, true); }
    } finally { g.undo(); }
    if (s > best) { best = s; bm = m; if (s > a) { a = s; if (a >= z) { if (calm && ply < 120) { if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; } heur[pc] += d * d; } break; } } }
  }
  const j = lo & TN - 1; tK[j] = hi; tM[j] = bm; tD[j] = Math.min(100, d); tF[j] = best >= z ? 1 : best <= a0 ? 2 : 0; tS[j] = best > 29000 ? best + ply : best < -29000 ? best - ply : best;
  return best;
}
// 強さ1〜3は決まった手数だけ読み、判断を少し誤る。4と5は時間いっぱい読む
const LEVELS = [null, { d: 1, err: 330, slip: .3 }, { d: 2, err: 130, slip: .08 }, { d: 3, err: 40, slip: 0 }, { ms: 700 }, { ms: 2800 }];
function think(g, level) {
  const prize = g.kingCatch(); if (prize) return { m: prize, s: MATE, d: 1 };
  g.lean = true; const L = LEVELS[level], root = g.legal(), ply0 = g.stack.length, back = () => { while (g.stack.length > ply0) g.undo(); }; nodes = 0; killers.fill(0); for (let i = 0; i < heur.length; i++) heur[i] >>= 3;
  if (!root.length) return null; if (root.length === 1) return { m: root[0], s: 0, d: 0 };
  // 4回目の同じ局面になる手は避ける（ほかに手があれば）
  const fresh = root.filter(m => { g.make(m); const r = g.repeats(); g.undo(); return r < 2; }), pool = fresh.length ? fresh : root;
  if (L.d) {
    stopAt = Date.now() + 1500; if (Math.random() < L.slip) { const calm = pool.filter(m => !isDrop(m)), m = calm.length ? calm[Math.random() * calm.length | 0] : pool[0]; g.make(m); const gift = g.legal().some(x => SWING[g.b[mTo(x)] & 15] > 700); g.undo(); if (!gift) return { m, s: 0, d: 0 }; }
    let best = null; const quick = order(g, pool, 0, 127); for (const [m] of quick) { let s = -1e9; g.make(m); try { s = -search(g, L.d - 1, -MATE, best ? Math.min(MATE, -(best.s - L.err * 3)) : MATE, 1, false); } catch (e) { if (e !== STOP) throw e; } back(); if (s < 29000) s += (Math.random() + Math.random() + Math.random() - 1.5) * L.err; if (!best || s > best.s) best = { m, s, d: L.d }; }
    return best;
  }
  stopAt = Date.now() + L.ms; const t0 = Date.now(); let best = { m: pool[Math.random() * pool.length | 0], s: 0, d: 0 }, list = pool.map(m => [m, 0]);
  const early = ply0 < 8 ? new Map(pool.map(m => [m, Math.random() * 22 | 0])) : null; // 序盤は毎回少し変える
  try {
    for (let d = 1; d < 40; d++) {
      let a = -MATE, top = null; const res = [];
      for (const [m] of list) {
        g.make(m); let s; const e = early ? early.get(m) : 0;
        if (!top || early) s = -search(g, d - 1, -MATE, -(a - e), 1, true); else { s = -search(g, d - 1, -a - 1, -a, 1, true); if (s > a) s = -search(g, d - 1, -MATE, -a, 1, true); }
        g.undo(); s += e; res.push([m, s]); if (!top || s > a) { a = s; top = { m, s, d }; best = top; }
      }
      res.sort((x, y) => (y[0] === top.m) - (x[0] === top.m) || y[1] - x[1]); list = res;
      if (Math.abs(top.s) > 29000 || Date.now() - t0 > L.ms * .55) break;
    }
  } catch (e) { if (e !== STOP) throw e; back(); }
  return best;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope)
  onmessage = ({ data: { id, moves, level } }) => { const g = new Shogi(); for (const m of moves) g.make(m, true); const r = think(g, level); postMessage({ id, m: r && r.m, s: r && r.s, d: r && r.d, nodes }); };

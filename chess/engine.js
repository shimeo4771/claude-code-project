/* Chess rules and a small search engine. Loaded by the page for the rules, and run
   as a Web Worker for the computer player.
   The board is 0x88: square = row * 16 + file, row 0 is rank 8. A piece is its type
   (1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king) plus 8 when it is black. */
'use strict';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const EP = 1, CASTLE = 2, DOUBLE = 3;
const mv = (from, to, promo = 0, flag = 0) => from | to << 7 | promo << 14 | flag << 17;
const mFrom = m => m & 127, mTo = m => m >> 7 & 127, mPromo = m => m >> 14 & 7, mFlag = m => m >> 17;
const sqName = s => 'abcdefgh'[s & 15] + (8 - (s >> 4));
const KN = [-33, -31, -18, -14, 14, 18, 31, 33], BD = [-17, -15, 15, 17], RD = [-16, -1, 1, 16], KD = [...BD, ...RD];
const SLIDE = { 3: BD, 4: RD, 5: KD };

// Zobrist keys from a fixed seed: two 32-bit halves.
const ZN = 16 * 128 + 16 + 128 + 1, ZL = new Int32Array(ZN), ZH = new Int32Array(ZN);
{ let s = 0x9e3779b9; const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s | 0; }; for (let i = 0; i < ZN; i++) { ZL[i] = next(); ZH[i] = next(); } }
const Z_CASTLE = 2048, Z_EP = 2064, Z_TURN = 2192;
const LOSE = new Uint8Array(128).fill(15); // castling rights kept when a square is touched
LOSE[0] = 7; LOSE[7] = 11; LOSE[4] = 3; LOSE[112] = 13; LOSE[119] = 14; LOSE[116] = 12;

class Chess {
  constructor(fen = START) {
    this.b = new Uint8Array(128); this.kings = [0, 0]; this.stack = []; this.lo = 0; this.hi = 0;
    const [rows, turn, castle, ep, half, full] = fen.split(' ');
    rows.split('/').forEach((row, r) => { let f = 0; for (const c of row) { if (c >= '1' && c <= '8') f += +c; else this.put(r * 16 + f++, '.PNBRQK..pnbrqk'.indexOf(c)); } });
    this.turn = turn === 'b' ? 1 : 0; if (this.turn) this.flip(Z_TURN);
    this.castle = [...'KQkq'].reduce((a, c, i) => a | (castle.includes(c) ? 1 << i : 0), 0); this.flip(Z_CASTLE + this.castle);
    this.ep = ep && ep !== '-' ? (8 - ep[1]) * 16 + 'abcdefgh'.indexOf(ep[0]) : -1; if (this.ep >= 0) this.flip(Z_EP + this.ep);
    this.half = +half || 0; this.full = +full || 1;
  }
  flip(i) { this.lo ^= ZL[i]; this.hi ^= ZH[i]; }
  put(s, p) { this.b[s] = p; this.flip(p * 128 + s); if ((p & 7) === 6) this.kings[p >> 3] = s; }
  take(s) { this.flip(this.b[s] * 128 + s); this.b[s] = 0; }
  attacked(s, by) { // is square s attacked by that side?
    const b = this.b, c = by * 8, d = by ? -16 : 16;
    if (!(s + d - 1 & 136) && b[s + d - 1] === 1 + c || !(s + d + 1 & 136) && b[s + d + 1] === 1 + c) return true;
    for (const o of KN) if (!(s + o & 136) && b[s + o] === 2 + c) return true;
    for (let i = 0; i < 8; i++) {
      const o = KD[i], x = (i < 4 ? 3 : 4) + c; let t = s + o; if (!(t & 136) && b[t] === 6 + c) return true;
      for (; !(t & 136); t += o) { const p = b[t]; if (p) { if (p === x || p === 5 + c) return true; break; } }
    }
    return false;
  }
  check(side = this.turn) { return this.attacked(this.kings[side], 1 - side); }
  moves(caps = false) { // pseudo-legal
    const out = [], b = this.b, me = this.turn, c = me * 8, up = me ? 16 : -16;
    for (let s = 0; s < 120; s++) {
      if (s & 136) { s += 7; continue; }
      const p = b[s]; if (!p || p >> 3 !== me) continue; const k = p & 7;
      if (k === 1) {
        const last = (s + up >> 4) === (me ? 7 : 0), add = (t, f) => { if (last) for (const q of [5, 2, 4, 3]) out.push(mv(s, t, q)); else out.push(mv(s, t, 0, f)); };
        for (const t of [s + up - 1, s + up + 1]) if (!(t & 136)) { if (b[t] && b[t] >> 3 !== me) add(t, 0); else if (t === this.ep) add(t, EP); }
        if (!b[s + up] && (!caps || last)) { add(s + up, 0); if (!caps && s >> 4 === (me ? 1 : 6) && !b[s + 2 * up]) out.push(mv(s, s + 2 * up, 0, DOUBLE)); }
      } else if (k === 2 || k === 6) {
        for (const o of k === 2 ? KN : KD) { const t = s + o; if (!(t & 136) && (b[t] ? b[t] >> 3 !== me : !caps)) out.push(mv(s, t)); }
        if (k === 6 && !caps && this.castle >> me * 2 & 3 && !this.attacked(s, 1 - me)) {
          if (this.castle >> me * 2 & 1 && !b[s + 1] && !b[s + 2] && !this.attacked(s + 1, 1 - me)) out.push(mv(s, s + 2, 0, CASTLE));
          if (this.castle >> me * 2 & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.attacked(s - 1, 1 - me)) out.push(mv(s, s - 2, 0, CASTLE));
        }
      } else for (const o of SLIDE[k]) for (let t = s + o; !(t & 136); t += o) { if (!b[t]) { if (!caps) out.push(mv(s, t)); continue; } if (b[t] >> 3 !== me) out.push(mv(s, t)); break; }
    }
    return out;
  }
  make(m, loose = false) { // false (and undone) when it leaves the own king in check, unless loose
    const b = this.b, me = this.turn, f = mFrom(m), t = mTo(m), fl = mFlag(m), p = b[f], cs = fl === EP ? t + (me ? -16 : 16) : t, cap = b[cs];
    this.stack.push([m, cap, this.castle, this.ep, this.half, this.lo, this.hi]);
    if (cap) this.take(cs); this.take(f); this.put(t, mPromo(m) ? mPromo(m) + me * 8 : p);
    if (fl === CASTLE) { const r = t > f ? [f + 3, f + 1] : [f - 4, f - 1], k = b[r[0]]; this.take(r[0]); this.put(r[1], k); }
    const c = this.castle & LOSE[f] & LOSE[t]; if (c !== this.castle) { this.flip(Z_CASTLE + this.castle); this.castle = c; this.flip(Z_CASTLE + c); }
    if (this.ep >= 0) this.flip(Z_EP + this.ep); this.ep = -1;
    if (fl === DOUBLE && [t - 1, t + 1].some(s => !(s & 136) && b[s] === 1 + (1 - me) * 8)) { this.ep = f + t >> 1; this.flip(Z_EP + this.ep); }
    this.half = cap || (p & 7) === 1 ? 0 : this.half + 1; if (me) this.full++;
    this.turn = 1 - me; this.flip(Z_TURN);
    if (!loose && this.check(me)) { this.undo(); return false; }
    return true;
  }
  undo() {
    const [m, cap, castle, ep, half, lo, hi] = this.stack.pop(), b = this.b, me = 1 - this.turn, f = mFrom(m), t = mTo(m), fl = mFlag(m);
    this.turn = me; if (me) this.full--;
    b[f] = mPromo(m) ? 1 + me * 8 : b[t]; b[t] = 0; if ((b[f] & 7) === 6) this.kings[me] = f;
    if (cap) b[fl === EP ? t + (me ? -16 : 16) : t] = cap;
    if (fl === CASTLE) { const r = t > f ? [f + 3, f + 1] : [f - 4, f - 1]; b[r[0]] = b[r[1]]; b[r[1]] = 0; }
    this.castle = castle; this.ep = ep; this.half = half; this.lo = lo; this.hi = hi;
    return m;
  }
  legal() { return this.moves().filter(m => { if (!this.make(m)) return false; this.undo(); return true; }); }
  // Under the loose rule a player may overlook a threat to the king, which can then be taken.
  options(loose) { return loose ? this.gone() ? [] : this.moves() : this.legal(); }
  gone() { const k = this.kings[this.turn]; return this.b[k] !== 6 + this.turn * 8; }
  kingCatch() { const k = this.kings[1 - this.turn]; return this.moves(true).find(m => mTo(m) === k) || 0; }
  repeats() { let n = 0; for (let i = this.stack.length - 2, k = this.half - 2; i >= 0 && k >= 0; i -= 2, k -= 2) if (this.stack[i][5] === this.lo && this.stack[i][6] === this.hi) n++; return n; }
  bare(side) { return !this.b.some((p, s) => !(s & 136) && p && p >> 3 === side && (p & 7) !== 6); }
  dead() { // no one can ever mate
    const l = []; for (let s = 0; s < 120; s++) if (!(s & 136) && this.b[s] && (this.b[s] & 7) !== 6) l.push([this.b[s], s]);
    if (!l.length) return true; if (l.length === 1) return [2, 3].includes(l[0][0] & 7);
    const col = ([, s]) => (s >> 4) + s & 1; return l.every(x => (x[0] & 7) === 3 && col(x) === col(l[0]));
  }
  result() { // null, or {r: reason, w: winner or -1}
    if (this.gone()) return { r: 'king', w: 1 - this.turn };
    if (this.check(1 - this.turn)) return null; // the king can be taken: play on and see
    if (!this.legal().length) return this.check() ? { r: 'mate', w: 1 - this.turn } : { r: 'stale', w: -1 };
    if (this.dead()) return { r: 'dead', w: -1 }; if (this.repeats() >= 2) return { r: 'three', w: -1 }; if (this.half >= 100) return { r: 'fifty', w: -1 };
    return null;
  }
  san(m) {
    const f = mFrom(m), t = mTo(m), k = this.b[f] & 7, cap = this.b[t] || mFlag(m) === EP; let s;
    if (mFlag(m) === CASTLE) s = t > f ? 'O-O' : 'O-O-O';
    else if (k === 1) s = (cap ? sqName(f)[0] + 'x' : '') + sqName(t) + (mPromo(m) ? '=' + '..NBRQ'[mPromo(m)] : '');
    else {
      const same = this.legal().filter(x => x !== m && mTo(x) === t && this.b[mFrom(x)] === this.b[f]).map(mFrom);
      const q = !same.length ? '' : !same.some(x => (x & 15) === (f & 15)) ? sqName(f)[0] : !same.some(x => x >> 4 === f >> 4) ? sqName(f)[1] : sqName(f);
      s = '..NBRQK'[k] + q + (cap ? 'x' : '') + sqName(t);
    }
    this.make(m, true); if (this.gone()) s += '#'; else if (this.check()) s += this.legal().length || this.check(1 - this.turn) ? '+' : '#'; this.undo(); return s;
  }
}

/* ---- Evaluation: material plus where each piece likes to stand (white's view, rank 8 first) ---- */
const VAL = [0, 100, 320, 335, 500, 950, 0];
const PST = [null,
  [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,26,26,10,5,5, 0,0,2,22,22,0,0,0, 5,-5,-8,2,2,-10,-5,5, 5,10,10,-22,-22,12,10,5, 0,0,0,0,0,0,0,0],
  [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,11,15,15,11,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-36,-30,-30,-30,-30,-36,-50],
  [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,8,0,2,2,0,8,-10, -20,-10,-13,-10,-10,-13,-10,-20],
  [0,0,0,0,0,0,0,0, 5,12,12,12,12,12,12,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,3,7,7,4,0,0],
  [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,0,-5,-10,-10,-20],
  [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-24,-24,-20,-20,-10, 18,18,-4,-8,-8,-4,18,18, 20,32,12,-2,0,8,34,20],
  [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50]];
const PASSED = [0, 90, 55, 32, 18, 8, 5, 0];
const pw = [new Int8Array(10), new Int8Array(10)], pr = [new Int8Array(10), new Int8Array(10)];
function evaluate(g) {
  const b = g.b, mat = [0, 0], sc = [0, 0], bis = [0, 0]; let force = 0;
  pw[0].fill(0); pw[1].fill(0); pr[0].fill(0); pr[1].fill(7); // pawns per file; the rearmost pawn of each side
  for (let s = 0; s < 120; s++) {
    if (s & 136) { s += 7; continue; }
    const p = b[s]; if (!p) continue; const k = p & 7, c = p >> 3, r = s >> 4, f = s & 15;
    mat[c] += VAL[k]; if (k === 3) bis[c]++; if (k > 1 && k < 6) force += VAL[k];
    if (k === 1) { pw[c][f + 1]++; if (c ? r < pr[1][f + 1] : r > pr[0][f + 1]) pr[c][f + 1] = r; }
    if (k !== 6) sc[c] += PST[k][(c ? 7 - r : r) * 8 + f];
  }
  const ph = Math.min(1, force / 6200);
  for (let c = 0; c < 2; c++) {
    const s = g.kings[c], r = s >> 4, i = (c ? 7 - r : r) * 8 + (s & 15);
    sc[c] += PST[6][i] * ph + PST[7][i] * (1 - ph) + (bis[c] > 1 ? 30 : 0);
    if (ph > .3) for (let f = Math.max(1, s & 15); f <= Math.min(8, (s & 15) + 2); f++) if (!pw[c][f]) sc[c] -= 14;
    if (mat[c] > mat[1 - c] + 300 && mat[1 - c] < 400) { // drive a lone king to the edge
      const e = g.kings[1 - c], dist = Math.max(Math.abs((s >> 4) - (e >> 4)), Math.abs((s & 15) - (e & 15)));
      sc[c] += 12 * (Math.abs((e >> 4) * 2 - 7) + Math.abs((e & 15) * 2 - 7)) / 2 + 10 * (7 - dist);
    }
  }
  for (let s = 16; s < 112; s++) {
    if (s & 136) { s += 7; continue; }
    const p = b[s]; if ((p & 7) !== 1) continue; const c = p >> 3, r = s >> 4, f = (s & 15) + 1, o = 1 - c;
    if (pw[c][f] > 1) sc[c] -= 10; if (!pw[c][f - 1] && !pw[c][f + 1]) sc[c] -= 12;
    let open = true; for (let x = f - 1; x <= f + 1; x++) if (pw[o][x] && (c ? pr[0][x] > r : pr[1][x] < r)) open = false;
    if (open) sc[c] += PASSED[c ? 7 - r : r] * (1.5 - ph * .7);
  }
  const v = mat[0] + sc[0] - mat[1] - sc[1]; return Math.round(g.turn ? -v : v) + 8;
}

/* ---- Search ---- */
const MATE = 30000, TN = 1 << 19, tK = new Int32Array(TN), tM = new Int32Array(TN), tS = new Int16Array(TN), tD = new Int8Array(TN), tF = new Uint8Array(TN);
let nodes = 0, stopAt = 0; const killers = new Int32Array(256), heur = new Int32Array(16 * 128);
const STOP = { stop: true };
function order(g, ms, first, ply) {
  const b = g.b, sc = ms.map(m => m === first ? 1e9 : b[mTo(m)] ? 1e7 + VAL[b[mTo(m)] & 7] * 16 - VAL[b[mFrom(m)] & 7] : mPromo(m) ? 9e6 + mPromo(m) : m === killers[ply * 2] || m === killers[ply * 2 + 1] ? 8e6 : heur[b[mFrom(m)] * 128 + mTo(m)]);
  return ms.map((m, i) => [m, sc[i]]).sort((x, y) => y[1] - x[1]);
}
function tick() { if ((++nodes & 1023) === 0 && Date.now() > stopAt) throw STOP; }
function quiet(g, a, z, ply) {
  tick(); const chk = g.check(); let best = -MATE + ply;
  if (!chk || ply > 40) { best = evaluate(g); if (best >= z || ply > 60) return best; if (best > a) a = best; }
  for (const [m] of order(g, g.moves(!chk), 0, 127)) { if (!g.make(m)) continue; const s = -quiet(g, -z, -a, ply + 1); g.undo(); if (s > best) { best = s; if (s > a) { a = s; if (a >= z) break; } } }
  return best;
}
function search(g, d, a, z, ply, nul) {
  if (g.half >= 100 || g.repeats() || g.dead()) return 0;
  const chk = g.check(); if (chk && ply < 40) d++; if (d <= 0) return quiet(g, a, z, ply); tick();
  const i = g.lo & TN - 1, hitT = tK[i] === g.hi; let first = 0;
  if (hitT) { first = tM[i]; if (tD[i] >= d) { let s = tS[i]; if (s > 29000) s -= ply; else if (s < -29000) s += ply; if (tF[i] === 0 || tF[i] === 1 && s >= z || tF[i] === 2 && s <= a) return s; } }
  if (nul && !chk && d >= 3 && z < 29000 && g.b.some((p, s) => !(s & 136) && p && p >> 3 === g.turn && (p & 7) > 1 && (p & 7) < 6)) {
    const ep = g.ep, lo = g.lo, hi = g.hi, h = g.half; if (ep >= 0) g.flip(Z_EP + ep); g.ep = -1; g.flip(Z_TURN); g.turn ^= 1; g.half = 0; let s;
    try { s = -search(g, d - 3, -z, -z + 1, ply + 1, false); } finally { g.turn ^= 1; g.ep = ep; g.lo = lo; g.hi = hi; g.half = h; }
    if (s >= z) return s > 29000 ? z : s;
  }
  let best = -MATE + ply, bm = 0, n = 0; const a0 = a, lo = g.lo, hi = g.hi;
  for (const [m] of order(g, g.moves(), first, ply)) {
    const calm = !g.b[mTo(m)] && !mPromo(m), pc = g.b[mFrom(m)] * 128 + mTo(m); if (!g.make(m)) continue; n++; let s;
    try {
      if (n === 1) s = -search(g, d - 1, -z, -a, ply + 1, true);
      else { const r = calm && !chk && d >= 3 && n > 4 ? (n > 12 ? 2 : 1) : 0; s = -search(g, d - 1 - r, -a - 1, -a, ply + 1, true); if (s > a && (r || s < z)) s = -search(g, d - 1, -z, -a, ply + 1, true); }
    } finally { g.undo(); }
    if (s > best) { best = s; bm = m; if (s > a) { a = s; if (a >= z) { if (calm && ply < 120) { if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; } heur[pc] += d * d; } break; } } }
  }
  if (!n) return chk ? -MATE + ply : 0;
  const j = lo & TN - 1; tK[j] = hi; tM[j] = bm; tD[j] = Math.min(100, d); tF[j] = best >= z ? 1 : best <= a0 ? 2 : 0; tS[j] = best > 29000 ? best + ply : best < -29000 ? best - ply : best;
  return best;
}
// Levels 1-3 look a fixed, short way ahead and misjudge a little; 4 and 5 think for a set time.
const LEVELS = [null, { d: 1, err: 170, slip: .3 }, { d: 2, err: 75, slip: .1 }, { d: 3, err: 28, slip: 0 }, { ms: 500 }, { ms: 2200 }];
function think(g, level) {
  const prize = g.kingCatch(); if (prize) return { m: prize, s: MATE, d: 1 };
  const L = LEVELS[level], root = g.legal(), ply0 = g.stack.length; nodes = 0; killers.fill(0); for (let i = 0; i < heur.length; i++) heur[i] >>= 3;
  if (!root.length) return null; if (root.length === 1) return { m: root[0], s: 0, d: 0 };
  if (L.d) {
    stopAt = Date.now() + 2500; if (Math.random() < L.slip) { const m = root[Math.random() * root.length | 0]; g.make(m); const gift = g.legal().some(x => g.b[mTo(x)] && VAL[g.b[mTo(x)] & 7] > 400); g.undo(); if (!gift) return { m, s: 0, d: 0 }; }
    let best = null; for (const m of root) { let s = -1e9; g.make(m); try { s = -search(g, L.d - 1, -MATE, MATE, 1, false); } catch (e) { if (e !== STOP) throw e; } while (g.stack.length > ply0) g.undo(); if (s < 29000) s += (Math.random() + Math.random() + Math.random() - 1.5) * L.err; if (!best || s > best.s) best = { m, s, d: L.d }; }
    return best;
  }
  stopAt = Date.now() + L.ms; const t0 = Date.now(); let best = { m: root[Math.random() * root.length | 0], s: 0, d: 0 }, list = root.map(m => [m, 0]);
  // vary the first few moves so that games differ
  const early = ply0 < 6 ? new Map(root.map(m => [m, Math.random() * 24 | 0])) : null;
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
  } catch (e) { if (e !== STOP) throw e; while (g.stack.length > ply0) g.undo(); }
  return best;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope)
  onmessage = ({ data: { id, moves, level } }) => { const g = new Chess(); for (const m of moves) g.make(m, true); const r = think(g, level); postMessage({ id, m: r && r.m, s: r && r.s, d: r && r.d, nodes }); };

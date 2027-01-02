/* DEAD MEN'S WAGER：ルールとコンピューターの考え方。画面のことは知らない。
   2〜4人。命がなくなった席はとばし、最後に残った席が勝つ。
   弾倉 mag は先頭が薬室。1＝実弾、0＝ダミー。act() は、起きたことを順に並べて返す */
const karRnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const KAR_ITEMS = ['light', 'pull', 'aid', 'cuff', 'nade', 'radio', 'swap'], KAR_BAG = 6;

class Kar {
  constructor({ n = 2, lives = 3, give = 2, first = 0 } = {}) { const each = f => Array.from({ length: n }, f); Object.assign(this, { lives: each(() => lives), max: lives, give, turn: first, items: each(() => []), mag: [], load: null, spent: [], cuff: each(() => 0), boost: false, know: each(() => []), winner: -1, seq: 0 }); }
  /* いま残っている席 */
  get alive() { return this.lives.map((l, i) => l > 0 ? i : -1).filter(i => i >= 0); }
  static from(o) { return Object.assign(new Kar(), o); }

  /* 2人なら2〜5発、3人なら3〜6発、4人なら4〜7発。実弾とダミーの数の差は1発まで */
  reload(out) {
    const on = this.alive, n = on.length + karRnd(4), live = n % 2 ? (n - 1) / 2 + karRnd(2) : n / 2; this.mag = Array.from({ length: n }, (_, i) => +(i < live));
    for (let i = n - 1; i > 0; i--) { const k = karRnd(i + 1);[this.mag[i], this.mag[k]] = [this.mag[k], this.mag[i]]; }
    this.load = { live, blank: n - live }; this.spent = []; this.know = this.lives.map(() => []); this.boost = false; this.cuff = this.lives.map(() => 0); const got = this.lives.map(() => []);
    for (let k = 0; k < this.give; k++) for (const s of on) if (this.items[s].length < KAR_BAG) { const it = KAR_ITEMS[karRnd(KAR_ITEMS.length)]; this.items[s].push(it); got[s].push(it); }
    this.log(out, { t: 'load', ...this.load, got });
  }
  log(out, e) { out.push({ ...e, s: this.snap() }); }
  start() { const out = []; this.reload(out); this.log(out, { t: 'turn', who: this.turn }); this.seq++; return out; }
  /* 先頭の1発を取り出す */
  take() { const r = this.mag.shift(); this.spent.push(r); for (const k of this.know) k.shift(); return r; }
  note(s, i, v) { const k = this.know[s]; while (k.length <= i) k.push(null); k[i] = v; }

  /* s がねらえる相手か */
  foe(s, t) { return Number.isInteger(t) && t !== s && this.lives[t] > 0; }
  /* a は {shoot:席} か {item:何番目, at:手錠をかける席} */
  can(s, a) { if (this.winner >= 0 || s !== this.turn || !a) return false; if (a.shoot != null) return a.shoot === s || this.foe(s, a.shoot); const it = Number.isInteger(a.item) && this.items[s][a.item]; if (!it) return false; return !(it === 'aid' && this.lives[s] >= this.max || it === 'cuff' && !(this.foe(s, a.at) && !this.cuff[a.at]) || it === 'nade' && this.boost); }
  act(s, a) {
    if (!this.can(s, a)) return null; const out = []; this.seq++;
    if (a.shoot != null) {
      const at = a.shoot, live = this.take(), dmg = live ? this.boost ? 2 : 1 : 0; this.boost = false; this.lives[at] = Math.max(0, this.lives[at] - dmg); if (!this.lives[at]) { this.items[at] = []; this.cuff[at] = 0; if (this.alive.length === 1) this.winner = this.alive[0]; }
      this.log(out, { t: 'shot', by: s, at, live, dmg }); if (this.winner >= 0) { this.log(out, { t: 'over', winner: this.winner }); return out; }
      if (live || at !== s) this.pass(out); else if (this.mag.length) this.log(out, { t: 'turn', who: s, again: true });
    } else {
      const it = this.items[s].splice(a.item, 1)[0], e = { t: 'item', it, by: s, ix: a.item };
      if (it === 'light') { e.live = this.mag[0]; this.note(s, 0, e.live); }
      if (it === 'pull') e.live = this.take();
      if (it === 'aid') this.lives[s]++;
      if (it === 'cuff') { e.at = a.at; this.cuff[a.at] = 1; }
      if (it === 'nade') this.boost = true;
      if (it === 'radio') { const n = this.mag.length; if (n > 1) { e.pos = 1 + karRnd(n - 1); e.live = this.mag[e.pos]; this.note(s, e.pos, e.live); } else e.pos = 0; }
      if (it === 'swap') { this.mag[0] = 1 - this.mag[0]; this.load.swap = (this.load.swap || 0) + 1; this.know.forEach(k => { if (k[0] != null) k[0] = 1 - k[0]; }); }
      this.log(out, e);
    }
    if (!this.mag.length) { this.reload(out); this.log(out, { t: 'turn', who: this.turn }); }
    return out;
  }
  /* 手番を次の席へ。手錠をかけられた席は1回とばす（2人なら自分に戻る） */
  pass(out) { const n = this.lives.length, next = o => { do o = (o + 1) % n; while (!this.lives[o]); return o; }; let o = next(this.turn); while (this.cuff[o]) { this.cuff[o] = 0; if (this.mag.length) this.log(out, { t: 'skip', who: o }); o = next(o); } this.turn = o; if (this.mag.length) this.log(out, { t: 'turn', who: o }); }
  snap() { return { lives: [...this.lives], max: this.max, items: this.items.map(x => [...x]), turn: this.turn, n: this.mag.length, load: { ...this.load }, spent: [...this.spent], cuff: [...this.cuff], boost: this.boost, winner: this.winner, know: this.know.map(k => [...k]) }; }
}
/* 席 s の人に見せてよい形にする。のぞいた弾と無線の中身は、使った本人だけ */
const karMask = (e, s) => { const q = { ...e, s: { ...e.s, know: e.s.know[s] } }; if (e.t === 'item' && (e.it === 'light' || e.it === 'radio') && e.by !== s) { delete q.live; delete q.pos; } return q; };

/* 先頭が実弾の見込み。見えている弾（撃った弾、知っている弾）を除いて数える */
function karOdds(v) {
  const k = v.know; if (k[0] != null) return k[0]; let live = v.load.live, all = v.load.live + v.load.blank; for (const r of v.spent) { live -= r; all--; } for (const r of k) if (r != null) { live -= r; all--; }
  return v.load.swap ? Math.min(.9, Math.max(.1, live / Math.max(1, all))) : all > 0 ? Math.min(1, Math.max(0, live / all)) : .5;
}
/* v は snap() の know を自分の分だけにしたもの。skill 0〜2 */
function karBot(v, s, skill = 1) {
  const n = v.lives.length, foes = []; for (let d = 1; d < n; d++) { const t = (s + d) % n; if (v.lives[t] > 0) foes.push(t); } // 次の番の人から順に
  const any = a => a[Math.random() * a.length | 0], dmg = v.boost ? 2 : 1, weak = foes.filter(t => v.lives[t] <= dmg), most = Math.max(...foes.map(t => v.lives[t])), foe = skill && weak.length && Math.random() < .5 ? any(weak) : Math.random() < .5 ? any(foes) : any(foes.filter(t => v.lives[t] === most)), free = foes.filter(t => !v.cuff[t]);
  const bag = v.items[s], has = k => bag.indexOf(k), use = k => ({ item: has(k) }), p = karOdds(v), sure = p === 0 || p === 1, self = { shoot: s }, hit = { shoot: foe };
  if (Math.random() < [.3, .1, 0][skill]) return Math.random() < .6 ? hit : self;
  if (has('aid') >= 0 && v.lives[s] < v.max) return use('aid');
  if (!sure) { if (has('light') >= 0) return use('light'); if (has('radio') >= 0 && v.n > 1 && skill) return use('radio'); if (has('pull') >= 0 && p < .55 && v.n > 1) return use('pull'); }
  if (p === 0) { if (has('swap') >= 0 && (weak.length || v.n === 1)) return use('swap'); return self; }
  if (p >= .5) { if (has('cuff') >= 0 && free.length && v.n > 1) return { item: has('cuff'), at: free[0] }; if (has('nade') >= 0 && !v.boost && v.lives[foe] > 1 && p > .6) return use('nade'); return hit; }
  return v.lives[s] === 1 && p > .34 ? hit : self;
}
if (typeof module !== 'undefined') module.exports = { Kar, karMask, karBot, karOdds, KAR_ITEMS, KAR_BAG };

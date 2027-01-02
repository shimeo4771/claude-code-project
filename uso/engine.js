/* SHORT FUSE：ルールとコンピューターの考え方。画面には触らない。
   カードは 'AS' のように、A・K・Q（6枚ずつ。5人が生きているあいだは8枚ずつ）か W（何にでもなるジョーカー、2枚）と、飾りのマークの2文字。 */
const USO_RANKS = ['A', 'K', 'Q'], USO_PUFFS = 6;
const usoEach = live => live > 4 ? 8 : 6; // A・K・Q それぞれの枚数
const usoBody = q => q.out && [0, 3, 7, 8, 9, 10, 11].includes(+q.gone || 0); // 遺体が残る死に方
const usoRnd = n => Math.floor(Math.random() * n);

class Uso {
  constructor(names, data, chars = [], skins = []) {
    if (data) { Object.assign(this, data); return; }
    this.seq = Date.now() % 1e9; // 局面の番号。古い局面への操作を見分ける
    this.p = names.map((name, i) => ({ name, c: chars[i] ?? i, sk: skins[i] ?? [0, 0, 0], hand: [], dealt: [], out: false, hot: usoRnd(USO_PUFFS), eaten: [] }));
    this.winner = -1;
    this.deal(usoRnd(names.length));
  }
  deal(first) {
    const each = usoEach(this.p.filter(q => !q.out).length);
    const deck = [...USO_RANKS.flatMap(r => [...'SHDCSHDC'.slice(0, each)].map(s => r + s)), 'WR', 'WB'];
    for (let i = deck.length - 1; i > 0; i--) { const j = usoRnd(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    this.rank = USO_RANKS[usoRnd(3)];
    const order = c => c[0] === this.rank ? 0 : c[0] === 'W' ? 1 : 2 + USO_RANKS.indexOf(c[0]);
    for (const q of this.p) { q.hand = q.out ? [] : deck.splice(0, 5).sort((a, b) => order(a) - order(b)); q.dealt = [...q.hand]; q.tick = false; }
    this.plays = []; // この回に出たカード { by, cards }
    this.shown = null; this.ate = null; this.loser = -1;
    this.turn = first; this.phase = 'play';
  }
  next(i, ok) { for (let k = 1; k <= this.p.length; k++) { const j = (i + k) % this.p.length; if (ok(this.p[j])) return j; } return i; }
  get last() { return this.plays.at(-1); }
  real(c) { return c[0] === this.rank || c[0] === 'W'; }
  /* ほかにカードを持つ人がいなければ、出さずに「うそだ！」と言うしかない */
  mustCall() { return !!this.last && !this.p.some((q, i) => i !== this.turn && q.hand.length); }

  /* 人の操作。正しくない操作は無視して false を返す */
  act(seat, a) {
    if (!a || typeof a !== 'object') return false;
    if (this.phase === 'play' && seat === this.turn) {
      if (a.t === 'call') {
        if (!this.last) return false;
        const lie = this.last.cards.some(c => !this.real(c));
        this.loser = lie ? this.last.by : seat;
        this.shown = { by: seat, of: this.last.by, cards: [...this.last.cards], lie };
        this.phase = 'reveal';
      } else if (a.t === 'play') {
        const hand = this.p[seat].hand, ix = a.ix;
        if (this.mustCall() || !Array.isArray(ix) || ix.length < 1 || ix.length > 3 || new Set(ix).size !== ix.length || !ix.every(i => Number.isInteger(i) && i >= 0 && i < hand.length)) return false;
        this.plays.push({ by: seat, cards: ix.map(i => hand[i]) });
        this.p[seat].hand = hand.filter((_, i) => !ix.includes(i));
        /* 突っ伏したままの遺体は、次の回が少し進んだところで黒服が引きずっていく（1手に1人ずつ） */
        if (this.plays.length > 1) { const q = this.p.find(q => !q.swept && usoBody(q)); if (q) q.swept = true; }
        this.turn = this.next(seat, q => q.hand.length);
        /* 時間差の爆弾。1手前で数字が動き出し（tick）、みんなに分かる。次の手で爆発し、その回は打ち切り */
        const z = this.p.find(q => q.late && !q.out);
        if (z && this.plays.length >= z.late) { z.late = 0; z.tick = false; z.out = true; z.gone = 8; this.loser = this.p.indexOf(z); this.ate = { i: z.hot, hot: true, gone: 8 }; this.phase = 'result'; }
        else if (z && this.plays.length >= z.late - 1) z.tick = true;
      } else return false;
    } else if (this.phase === 'eat' && seat === this.loser && a.t === 'eat') {
      const q = this.p[seat];
      if (!Number.isInteger(a.i) || a.i < 0 || a.i >= USO_PUFFS || q.eaten.includes(a.i)) return false;
      q.eaten.push(a.i);
      q.out = a.i === q.hot || q.late > 0; q.late = 0; // 時間差を抱えたまま別の線を切れば、その場で爆発
      /* 本物の6割は特別な最期。1 消滅・2 場外・3 黒服に始末される・4 UFO・5 落下・6 停電・7 棚の誘爆・8 時間差・9 死者が起きる・10 画面外からの狙撃・11 数字が0を割ったあとの狙撃・12 逃走して処分。4 と 9 はいまは出さない（重み 0）。数は100回あたり */
      const r = usoRnd(100); let sum = 0; q.gone = q.out ? 1 + [5, 4, 6, 0, 4, 6, 5, 14, 0, 5, 5, 6].findIndex(n => r < (sum += n)) : 0;
      const who = this.p.findIndex(o => o !== q && usoBody(o)); if (q.gone === 9 && who < 0) q.gone = 8; // 遺体のある死者がまだいなければ、時間差にする。運び出された死者も、戻ってくる
      if (q.gone === 8) { q.gone = 0; if (q.eaten.length < USO_PUFFS) { q.out = false; q.late = usoRnd(3) ? 2 : 3; } } // 時間差：いまは不発に見せて、次の回の途中で爆発する
      this.ate = { i: a.i, hot: q.out, gone: q.gone, ...(q.gone === 9 && { who }) };
      this.phase = 'result';
    } else return false;
    this.seq++;
    return true;
  }
  /* 見せる時間が終わったら次へ進む */
  advance() {
    if (this.phase === 'reveal') this.phase = 'eat';
    else if (this.phase === 'result') {
      const alive = this.p.filter(q => !q.out);
      if (alive.length === 1) { this.winner = this.p.indexOf(alive[0]); this.phase = 'over'; }
      else this.deal(this.p[this.loser].out ? this.next(this.loser, q => !q.out) : this.loser);
    } else return;
    this.seq++;
  }
  /* その席の人が知ってよいことだけ。ほかの人の手持ちのカードと、本物の爆弾の場所は入れない。
     ただし死んだ人には、全員の手持ちと、出たカードの中身（open）も見せる */
  view(seat) {
    return {
      seq: this.seq, me: seat, rank: this.rank, turn: this.turn, phase: this.phase, loser: this.loser, winner: this.winner,
      shown: this.shown, ate: this.ate, must: this.mustCall(), hand: [...(this.p[seat]?.hand ?? [])], dealt: [...(this.p[seat]?.dealt ?? [])],
      ...(this.p[seat]?.out && { open: { hands: this.p.map(q => q.out ? [] : [...q.hand]), plays: this.plays.flatMap(x => x.cards) } }),
      plays: this.plays.map(x => ({ by: x.by, n: x.cards.length })),
      p: this.p.map(q => ({ name: q.name, c: q.c, sk: q.sk, n: q.hand.length, out: q.out, gone: +q.gone || 0, swept: !!q.swept, tick: !!q.tick, eaten: [...q.eaten] })),
    };
  }
}

/* x枚以上が本物である確率（自分の手札をのぞく n 枚のうち k 枚が本物のとき、5枚引いて） */
function usoChance(k, x, n = 15) {
  const c = (m, r) => { if (r < 0 || r > m) return 0; let v = 1; for (let i = 1; i <= r; i++) v = v * (m - r + i) / i; return v; };
  let s = 0; for (let i = x; i <= 5; i++) s += c(k, i) * c(n - k, 5 - i);
  return s / c(n, 5);
}
/* コンピューターの手。自分の席から見えること（view）だけで決める。level：1 やさしい、2 ふつう、3 つよい */
function usoBot(v, level) {
  const real = c => c[0] === v.rank || c[0] === 'W';
  if (v.phase === 'eat') { const left = [...Array(USO_PUFFS).keys()].filter(i => !v.p[v.me].eaten.includes(i)); return { t: 'eat', i: left[usoRnd(left.length)] }; }
  if (v.must) return { t: 'call' };
  const good = [], junk = []; v.hand.forEach((c, i) => (real(c) ? good : junk).push(i));
  const last = v.plays.at(-1);
  if (last) {
    const each = usoEach(v.p.filter(q => !q.out).length);
    const claimed = v.plays.filter(x => x.by === last.by).reduce((s, x) => s + x.n, 0);
    const doubt = 1 - usoChance(each + 2 - v.dealt.filter(real).length, claimed, each * 3 - 3);
    const noise = (Math.random() - .5) * [0, .9, .4, .15][level];
    if (doubt >= .999 && level > 1 || doubt + noise > (good.length ? .62 : .42)) return { t: 'call' };
  }
  const take = (a, n) => a.slice(0, n);
  if (!good.length) return { t: 'play', ix: take(junk, Math.random() < .75 ? 1 : 2) };
  // 本物を残しておき、疑われにくい1枚出しで、たまにうそを混ぜる
  if (junk.length && Math.random() < [0, .2, .3, .38][level]) return { t: 'play', ix: [junk[0]] };
  if (junk.length && good.length === 1 && Math.random() < .2) return { t: 'play', ix: [good[0], junk[0]] };
  return { t: 'play', ix: take(good, Math.random() < .6 ? 1 : 2) };
}
/* 爆弾の表示（秒）。配線を切って 0.8 秒後から減りはじめ、3.55 秒で結果の直前まで来る。kind：0 一定、1 だんだん速く、2 途中で止まってまた動く、3 飛び飛び */
function usoCount(kind, ms) {
  const u = Math.max(0, Math.min(1, (ms - 800) / 2750)), q = u * 6;
  return 10 - 9.6 * (kind === 1 ? u ** 1.9 : kind === 2 ? (u < .42 ? u : u < .68 ? .42 : .42 + (u - .68) * .58 / .32) : kind === 3 ? (Math.floor(q) + Math.min(1, (q % 1) * 4)) / 6 : u);
}
/* 0 を割って進みつづける表示。0.9 秒は 0.00 のまま、あとは加速し、ときどき数字が乱れる */
const usoMinus = ms => ms < 900 ? 0 : -((ms % 530 < 45 && ms > 1900) ? 10 + (ms * 7.13) % 89 : .01 + 22 * ((ms - 900) / 2500) ** 3.2 + (ms - 900) / 2200);
if (typeof module !== 'undefined') module.exports = { Uso, usoBot, usoChance, usoCount, usoMinus };

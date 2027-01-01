/* SHORT FUSE：コインと店。コインと持ち物は、この端末のブラウザの中にだけ保存する。
   h 帽子、s 服、b カードの裏、g 爆弾、t 卓。どれも 0 番は最初から持っている。 */
window.SHOP = (() => {
  const g = (s, k = 1) => `<g transform="scale(${k})" stroke-linejoin="round" stroke-linecap="round">${s}</g>`;
  /* 帽子の絵は、かぶる所のまん中が (0,0)。上が負 */
  const h = [
    { n: 'なし', p: 0, svg: '' },
    { n: 'パーティー帽', p: 60, svg: g('<path d="M-15 3L0-32L15 3Q0 9-15 3z" fill="#e0637c" stroke="#7d2340" stroke-width="2"/><path d="M-11-6Q0 0 10-8M-7-16Q0-12 6-18" fill="none" stroke="#fff3c4" stroke-width="3.500"/><circle cy="-32" r="5" fill="#ffcf6b"/>') },
    { n: 'コック帽', p: 100, svg: g('<path d="M-16 4V-10Q-28-14-22-24Q-16-32-8-27Q0-38 9-27Q18-32 23-23Q27-13 16-10V4z" fill="#fffaf0" stroke="#b9a98c" stroke-width="2"/><path d="M-16-3H16M-7-10V-19M6-10V-20" stroke="#b9a98c" stroke-width="2" fill="none"/>') },
    { n: 'カウボーイ', p: 150, svg: g('<path d="M-36-4Q-22 8 0 7T36-4Q24-1 17-1L12-23Q5-27 0-22Q-5-27-12-23L-17-1Q-24-1-36-4z" fill="#9a5a2a" stroke="#4f2a10" stroke-width="2"/><path d="M-16-3Q0 2 16-3" stroke="#2a1408" stroke-width="5" fill="none"/>') },
    { n: 'アフロ', p: 200, svg: g('<path d="M-25 6Q-38-4-31-15Q-32-29-18-30Q-9-41 2-35Q16-41 22-29Q35-26 31-13Q38-2 26 6Q0-8-25 6z" fill="#3b2018" stroke="#1d0e0a" stroke-width="2"/><path d="M-18-16q4-5 8 0M-3-25q4-5 8 0M11-15q4-5 8 0M-6-10q4-5 8 0" stroke="#7a4a36" stroke-width="2" fill="none"/>') },
    { n: '魔女の帽子', p: 250, svg: g('<path d="M-34 3Q0 14 34 3Q24-4 15-5L9-22L20-35L-2-31L-15-5Q-26-4-34 3z" fill="#59408a" stroke="#2a1c48" stroke-width="2"/><path d="M-15-5Q0 1 15-5" stroke="#b9e24b" stroke-width="5" fill="none"/>') },
    { n: 'プロペラ帽', p: 300, svg: g('<path d="M-21 3Q-21-19 0-19T21 3z" fill="#2f6fa3" stroke="#173a57" stroke-width="2"/><path d="M-8 3Q-8-15 0-19T8 3z" fill="#ffc531"/><path d="M-27 4Q0-3 27 4" stroke="#d84a2b" stroke-width="5" fill="none"/><path d="M0-19V-27" stroke="#c3ced6" stroke-width="3"/><g class="prop"><ellipse cx="-11" cy="-28" rx="11" ry="3.500" fill="#d84a2b"/><ellipse cx="11" cy="-28" rx="11" ry="3.500" fill="#ffc531"/></g>') },
    { n: '悪魔の角', p: 400, svg: g('<path d="M-10 2Q-30 0-27-28Q-20-14-6-8zM10 2Q30 0 27-28Q20-14 6-8z" fill="#c4202f" stroke="#5e0c16" stroke-width="2"/>') },
    { n: '王冠', p: 800, svg: g('<path d="M-22 4L-26-22L-12-12L0-30L12-12L26-22L22 4Q0 10-22 4z" fill="#ffc531" stroke="#8a5a10" stroke-width="2"/><circle cy="-5" r="4" fill="#d84a2b"/><circle cx="-13" cy="-4" r="3" fill="#2f9c86"/><circle cx="13" cy="-4" r="3" fill="#2f9c86"/>') },
  ];
  const s = [
    { n: 'いつもの服', p: 0 }, { n: '漆黒', p: 60, c: ['#1a171f', '#b32a3c'] }, { n: '白タキシード', p: 100, c: ['#e9e1d2', '#1c1712'] }, { n: 'むらさき', p: 100, c: ['#54307c', '#ffcf6b'] },
    { n: 'ももいろ', p: 120, c: ['#d9688f', '#fff3c4'] }, { n: '毒みどり', p: 150, c: ['#6f9a16', '#3c2a55'] }, { n: '銀ラメ', p: 350, c: ['#b4bfca', '#2f6fa3'], m: 1 }, { n: '金ピカ', p: 700, c: ['#dca52c', '#8e1f30'], m: 1 },
  ];
  const b = [
    { n: 'あか', p: 0, c: ['#8e1f30', '#e9c77a', '#f4ecd8'], e: 'S' }, { n: 'あい', p: 50, c: ['#1f3b66', '#b9cfe8', '#eef3f8'], e: '♠' }, { n: 'どくろ', p: 120, c: ['#2f5a1c', '#b9e24b', '#e8f2c8'], e: '☠' },
    { n: '星空', p: 200, c: ['#1a1638', '#c9b8ff', '#d8d0f5'], e: '★' }, { n: 'くろ', p: 250, c: ['#1b1714', '#b98a3c', '#3a2f26'], e: '♦' }, { n: '金', p: 500, c: ['#c8922a', '#5a2f08', '#ffe9ae'], e: '♛' },
  ];
  const t = [
    { n: 'みどり', p: 0, c: ['#2a6b4c', '#1b4a35', '#0c2419', '#d8a548'] }, { n: '深紅', p: 80, c: ['#8c2530', '#5f1620', '#2c080d', '#e9c77a'] }, { n: '紺', p: 80, c: ['#2b4d80', '#1a3158', '#0a1529', '#c9d6e8'] },
    { n: '紫', p: 120, c: ['#5f3a86', '#40245e', '#1b0e2b', '#d9b8ff'] }, { n: 'くろ', p: 180, c: ['#3a3532', '#23201e', '#0d0b0a', '#d8a548'] }, { n: '金', p: 600, c: ['#c4923a', '#8a5f1c', '#3c2607', '#fff0b8'] },
  ];
  /* 爆弾。c：[玉, 口金, 導火線, もよう]、k：もようの種類、m：金属の光り方 */
  const g3 = [
    { n: 'いつもの', p: 0, c: ['#2a2d38', '#6a6f80', '#d9bd85', '#2a2d38'], k: '' }, { n: 'どくろ', p: 80, c: ['#2b2b33', '#6a6f80', '#d9bd85', '#f4ecd8'], k: 'skull' },
    { n: 'いちご', p: 120, c: ['#c8202f', '#3f8a2c', '#6fb043', '#ffe08a'], k: 'seed' }, { n: 'すいか', p: 150, c: ['#3f8f35', '#5a4022', '#8a6a3a', '#14401a'], k: 'melon' },
    { n: 'ビリヤード', p: 180, c: ['#15151a', '#3a3a44', '#e8dcc0', '#fffdf5'], k: 'eight' }, { n: '地球', p: 250, c: ['#1f5f9c', '#9aa4b0', '#e8dcc0', '#4f9a3c'], k: 'earth' },
    { n: '目玉', p: 300, c: ['#f4ead6', '#b04a4a', '#d98a8a', '#2f9c86'], k: 'eye' }, { n: '金', p: 600, c: ['#e0a52c', '#8a5a10', '#fff0b8', '#e0a52c'], k: '', m: 1 },
  ];
  const CAT = { h, s, b, g: g3, t }, NAME = { h: '帽子', s: '服', b: 'カード', g: '爆弾', t: '卓' }, has = (k, i) => Number.isInteger(i) && !!CAT[k][i];
  const clean = v => { // 保存した中身がおかしくても遊べるように直す
    const q = { c: Number.isSafeInteger(v?.c) && v.c > 0 ? v.c : 0, own: {}, on: {}, live: !!v?.live };
    for (const k in CAT) { q.own[k] = [...new Set((Array.isArray(v?.own?.[k]) ? v.own[k] : []).filter(i => has(k, i) && i))]; const i = v?.on?.[k]; q.on[k] = q.own[k].includes(i) ? i : 0; }
    return q;
  };
  const owns = (q, k, i) => !i || q.own[k].includes(i);
  return {
    CAT, NAME, clean, owns,
    buy(q, k, i) { if (!has(k, i) || owns(q, k, i) || q.c < CAT[k][i].p) return false; q.c -= CAT[k][i].p; q.own[k].push(i); q.on[k] = i; return true; },
    wear(q, k, i) { if (!has(k, i) || !owns(q, k, i)) return false; q.on[k] = i; return true; },
    prize: (foes, level, online) => foes * (online ? 30 : [0, 10, 20, 30][level] || 10),
    skin: q => [q.on.h, q.on.s, q.on.b, q.on.g], okSkin: a => Array.isArray(a) && (a.length === 3 || a.length === 4 && has('g', a[3])) && has('h', a[0]) && has('s', a[1]) && has('b', a[2]),
    coin: '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#ffc531" stroke="#8a5a10" stroke-width="2"/><circle cx="12" cy="12" r="6.800" fill="none" stroke="#c98a14" stroke-width="1.500"/><path d="M8.500 8h7L12.700 11.500V15h1.800v1.300h-5V15h1.800v-3.500z" fill="#8a5a10"/></svg>',
  };
})();

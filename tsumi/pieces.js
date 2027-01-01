/* 積むもの。outline がそのまま当たり判定になる。絵は outline の内側だけに塗るので、見た目と形がずれない。
   draw(ctx) は顔つき、draw(ctx,false) は顔なし（顔は ART.face で毎コマ重ねる）。 */
(root => {
const INK = '#2b1733', TAU = Math.PI * 2;

function path(c, O, r = 5) {
  const n = O.length, A = O[n - 1], B = O[0];
  c.beginPath(); c.moveTo((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = O[(i + n - 1) % n], q = O[i], s = O[(i + 1) % n];
    const a = Math.hypot(q[0] - p[0], q[1] - p[1]), b = Math.hypot(s[0] - q[0], s[1] - q[1]);
    const u = [(p[0] - q[0]) / a, (p[1] - q[1]) / a], v = [(s[0] - q[0]) / b, (s[1] - q[1]) / b];
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) / 2; // 角を丸めても辺の半分は越えない
    const d = Math.min(r / Math.tan(half), a / 2, b / 2);
    c.lineTo(q[0] + u[0] * d, q[1] + u[1] * d); c.quadraticCurveTo(q[0], q[1], q[0] + v[0] * d, q[1] + v[1] * d);
  }
  c.closePath();
}
function body(c, O, r, main, shade, inner) {
  c.save(); c.lineJoin = c.lineCap = 'round';
  path(c, O, r); c.clip(); c.fillStyle = shade; c.fill();
  c.save(); c.translate(-6, -6); path(c, O, r); c.fillStyle = main; c.fill(); c.restore();
  inner?.(c);
  path(c, O, r); c.strokeStyle = INK; c.lineWidth = 7.5; c.stroke(); c.restore();
}
const el = (c, x, y, a, b, f, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fillStyle = f; c.fill(); };
const poly = (c, P, f, s, w = 3) => { c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = w; c.stroke(); } };
const box = (c, x, y, w, h, r, f, s, lw = 3) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = lw; c.stroke(); } };
const line = (c, d, s, w = 3) => { c.strokeStyle = s; c.lineWidth = w; c.stroke(new Path2D(d)); };
const fill = (c, d, f) => { c.fillStyle = f; c.fill(new Path2D(d)); };

/* 顔。m: calm ふつう / load のせられている / fear 落ちている / joy うれしい / held 持たれている */
function eye(c, e, st) {
  const [x, y, r, lid = '#8a7a9a', kind] = e, m = st.mood, fear = m === 'fear', dx = st.dx || 0, dy = st.dy || 0;
  if (kind === 'hole') {
    if (m === 'joy') { c.beginPath(); c.arc(x, y + r * .5, r, Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = '#3a1a0c'; c.lineWidth = 4; c.stroke(); }
    else el(c, x, y, r * (fear ? 1.15 : 1), r * (st.blink ? .15 : fear ? 1.4 : m === 'load' ? .5 : .8), '#3a1a0c');
    return;
  }
  const big = kind === 'iris', R = fear && !big ? r * 1.18 : r;
  if (!big) { el(c, x, y, R, R, INK); el(c, x, y, R - 2.2, R - 2.2, st.blink || m === 'joy' ? lid : kind === 'yolk' ? '#ffb51f' : '#fff'); }
  if (big && m === 'joy') { c.beginPath(); c.moveTo(x, y + 24); c.bezierCurveTo(x - 34, y + 2, x - 24, y - 22, x - 10, y - 20); c.quadraticCurveTo(x - 2, y - 19, x, y - 10); c.quadraticCurveTo(x + 2, y - 19, x + 10, y - 20); c.bezierCurveTo(x + 24, y - 22, x + 34, y + 2, x, y + 24); c.fillStyle = '#ff3d6e'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); return; }
  if (m === 'joy' || st.blink) { c.beginPath(); if (m === 'joy') c.arc(x, y + R * .35, R * .55, Math.PI * 1.1, Math.PI * 1.9); else { c.moveTo(x - R * .6, y); c.quadraticCurveTo(x, y + R * .35, x + R * .6, y); } c.strokeStyle = INK; c.lineWidth = big ? 6 : 3; c.lineCap = 'round'; c.stroke(); return; }
  if (big) { const k = fear ? .62 : 1, X = x + dx * 15, Y = y + dy * 15; el(c, X, Y, 19, 19, '#14695b'); el(c, X, Y, 16.5, 16.5, '#27b598'); el(c, X, Y, 9.5 * k, 9.5 * k, INK); el(c, X + 6, Y - 7, 4, 4, '#fff'); return; }
  const p = R * (fear ? .26 : .5), t = R * .42; el(c, x + dx * t, y + dy * t, p, p, INK); if (!fear) el(c, x + dx * t + p * .35, y + dy * t - p * .4, p * .32, p * .32, '#fff');
  if (m === 'load') { c.save(); c.beginPath(); c.arc(x, y, R - 1, 0, TAU); c.clip(); c.fillStyle = lid; c.fillRect(x - R, y - R, R * 2, R * .72); c.fillStyle = INK; c.fillRect(x - R, y - R * .32, R * 2, 2.4); c.restore(); }
}
function face(c, P, st = {}) {
  c.save(); c.lineCap = 'round';
  for (const e of P.eyes) eye(c, e, st);
  if (P.mouth) {
    const [x, y, w, col = INK] = P.mouth, m = st.mood;
    if (m === 'fear') { el(c, x, y + 1, w * .62, w * .8, col); el(c, x, y + w * .45, w * .36, w * .26, '#ff6f86'); }
    else if (m === 'joy') { c.beginPath(); c.moveTo(x - w, y - 2); c.quadraticCurveTo(x, y + 1, x + w, y - 2); c.quadraticCurveTo(x + w * .8, y + w, x, y + w); c.quadraticCurveTo(x - w * .8, y + w, x - w, y - 2); c.fillStyle = col; c.fill(); el(c, x, y + w * .68, w * .45, w * .24, '#ff6f86'); }
    else { c.beginPath(); c.strokeStyle = col; c.lineWidth = 3.4; if (m === 'load') { c.moveTo(x - w, y + 1); for (let i = 1; i < 5; i++) c.lineTo(x - w + w * i / 2, y + (i % 2 ? -3 : 3)); } else if (m === 'held') { c.moveTo(x - w * .5, y); c.lineTo(x + w * .5, y); } else { c.moveTo(x - w * .8, y - 1); c.quadraticCurveTo(x, y + w * .7, x + w * .8, y - 1); } c.stroke(); }
  }
  c.restore();
}

const ring = (n, f) => Array.from({ length: n }, (_, i) => { const a = (i + .5) * TAU / n, r = f(i); return [+(r * Math.cos(a)).toFixed(1), +(r * Math.sin(a)).toFixed(1)]; });
const teeth = (c, list) => { for (const [x, y, w, h, a = 0] of list) { c.save(); c.translate(x, y); c.rotate(a); box(c, -w / 2, -h / 2, w, h, 4, '#fffdf2', '#c9a7a7', 2); c.restore(); } };

const L = [
 { id: 'tv', name: 'テレビ', col: '#c4703a', r: 7, eyes: [[-28, -8, 12, '#4c9c8c'], [6, -8, 13, '#4c9c8c']], mouth: [-11, 16, 11],
   outline: [[-65, -42], [-58, -49], [58, -49], [65, -42], [65, 41], [58, 48], [-58, 48], [-65, 41]],
   art: (c, O) => body(c, O, 7, '#d98345', '#a9572a', c => { box(c, -55, -38, 88, 75, 15, '#a6ecd6', INK, 4); line(c, 'M-44 -27H20M-48 28H25', '#ffffff90', 4); for (const y of [-25, -3]) { el(c, 48, y, 8.5, 8.5, INK); el(c, 48, y, 6, 6, '#ffe9b0'); } line(c, 'M48 -25V-30M48 -3L52 0', INK, 2.6); line(c, 'M41 16H55M41 23H55M41 30H55', INK, 3); }) },
 { id: 'phone', name: 'くろでんわ', col: '#3c3550', r: 6, eyes: [[-46, -33, 11, '#8a83a6'], [46, -33, 11, '#8a83a6']],
   outline: [[-64, -38], [-55, -51], [55, -51], [64, -38], [62, -16], [40, -16], [58, 34], [58, 45], [-58, 45], [-58, 34], [-40, -16], [-62, -16]],
   art: (c, O) => body(c, O, 6, '#4b4264', '#332b49', c => { line(c, 'M-40 -16Q-34 -27 -24 -28H24Q34 -27 40 -16', INK, 4); line(c, 'M-30 -43H30', '#ffffff50', 4); el(c, 0, 10, 29, 29, INK); el(c, 0, 10, 25.5, 25.5, '#fff3d6'); for (let i = 0; i < 9; i++) el(c, 18 * Math.cos(i * .62 - .6), 10 + 18 * Math.sin(i * .62 - .6), 4, 4, INK); el(c, 0, 10, 9, 9, '#ff4a5e'); }) },
 { id: 'brain', name: 'のうみそ', col: '#ff9fb8', r: 4, eyes: [[-14, -6, 10, '#ffc4d2'], [15, -7, 11, '#ffc4d2']], mouth: [0, 12, 9, '#7c2440'],
   outline: [[-47, -62], [47, -62], [47, -45], [40, -42], [40, 44], [47, 47], [47, 61], [-47, 61], [-47, 47], [-40, 44], [-40, -42], [-47, -45]],
   art: (c, O) => body(c, O, 4, '#a5efe6', '#6fcfc8', c => { fill(c, 'M0 -35Q-12 -42 -19 -34Q-32 -33 -31 -20Q-38 -11 -31 -2Q-36 10 -25 16Q-20 28 -8 23Q0 28 8 23Q20 28 25 16Q36 10 31 -2Q38 -11 31 -20Q32 -33 19 -34Q12 -42 0 -35z', '#ff9fb8'); line(c, 'M0 -35Q-12 -42 -19 -34Q-32 -33 -31 -20Q-38 -11 -31 -2Q-36 10 -25 16Q-20 28 -8 23Q0 28 8 23Q20 28 25 16Q36 10 31 -2Q38 -11 31 -20Q32 -33 19 -34Q12 -42 0 -35zM0 -34V-21M-18 -33Q-13 -26 -21 -21M18 -33Q13 -26 21 -21', '#a83a5f', 3); el(c, -24, 34, 3.5, 3.5, '#fff'); el(c, 22, 36, 4.5, 4.5, '#fff'); el(c, 29, 26, 2.5, 2.5, '#fff'); line(c, 'M-31 -34V-22', '#ffffffc0', 4); c.fillStyle = '#ffbe3b'; c.fillRect(-50, -66, 100, 23); c.fillRect(-50, 45, 100, 22); line(c, 'M-50 -43H50M-50 45H50', INK, 3.5); line(c, 'M-34 -53H10M-34 54H10', '#fff3c0', 4); }) },
 { id: 'haniwa', name: 'はにわ', col: '#e39a52', r: 7, eyes: [[-12, -44, 7, '', 'hole'], [12, -44, 7, '', 'hole']], mouth: [0, -24, 7, '#3a1a0c'],
   outline: [[-20, -71], [20, -71], [31, -57], [31, -12], [44, -20], [44, -46], [59, -46], [59, -10], [36, 9], [41, 64], [-41, 64], [-37, 16], [-43, 20], [-43, 38], [-58, 38], [-58, 7], [-31, -12], [-31, -57]],
   art: (c, O) => body(c, O, 6, '#eda661', '#bf7434', c => { line(c, 'M-31 -2Q0 8 31 -2', '#a45c22', 4); for (const x of [-18, -6, 6, 18]) el(c, x, 11, 4, 4, '#a45c22'); line(c, 'M-40 36H42M-40 46H42', '#a45c22', 4); line(c, 'M-20 -58Q0 -65 20 -58', '#a45c22', 4); }) },
 { id: 'egg', name: 'めだまやき', col: '#ffe08a', r: 9, eyes: [[-16, -12, 15, '#e89a10', 'yolk'], [18, -10, 15, '#e89a10', 'yolk']], mouth: [1, 16, 9],
   outline: [[-55, -34], [-45, -50], [45, -50], [55, -34], [51, -16], [51, 43], [44, 50], [-44, 50], [-51, 43], [-51, -16]],
   art: (c, O) => { body(c, O, 8, '#ffdc8f', '#c87f2f', c => { line(c, 'M-50 46H46V-18L50 -32', '#c87f2f', 9); fill(c, 'M-20 -38Q0 -44 16 -37Q40 -34 38 -12Q46 6 34 18Q28 36 8 33Q-10 42 -24 31Q-42 26 -38 6Q-46 -10 -35 -22Q-32 -36 -20 -38z', '#fff'); line(c, 'M-20 -38Q0 -44 16 -37Q40 -34 38 -12Q46 6 34 18Q28 36 8 33Q-10 42 -24 31Q-42 26 -38 6Q-46 -10 -35 -22Q-32 -36 -20 -38z', '#e6b670', 3); }); } },
 { id: 'teeth', name: 'いれば', col: '#ff6f8f', r: 8, eyes: [[-24, -34, 11, '#ffa3b6'], [4, -39, 12, '#ffa3b6']],
   outline: [[-62, -12], [-52, -42], [-14, -57], [36, -54], [62, -40], [62, -17], [24, -11], [-16, 1], [24, 14], [62, 20], [62, 43], [38, 54], [-22, 54], [-54, 36]],
   art: (c, O) => body(c, O, 7, '#ff7d9a', '#d44a6c', c => { fill(c, 'M-30 2L24 -14L66 -20V24L24 17z', '#8f1f45'); teeth(c, [[-14, -5, 12, 15, -.3], [0, -12, 14, 17, -.25], [16, -16, 15, 18, -.2], [33, -19, 16, 19, -.14], [51, -22, 17, 19, -.12], [-12, 9, 12, 14, .3], [3, 14, 14, 16, .25], [19, 19, 15, 17, .18], [36, 22, 16, 17, .12], [53, 25, 16, 17, .1]]); el(c, -42, 2, 7, 7, INK); el(c, -42, 2, 4, 4, '#ffd34a'); line(c, 'M-32 42Q0 46 30 43', '#ffb3c4', 4); }) },
 { id: 'sock', name: 'くつした', col: '#26b38a', r: 10, eyes: [[-25, -12, 10, '#178468'], [-3, -12, 11, '#178468']], mouth: [-13, 8, 10],
   outline: [[-38, -66], [12, -66], [12, 4], [24, 13], [52, 15], [66, 30], [65, 48], [52, 58], [-22, 58], [-36, 48], [-40, 28]],
   art: (c, O) => body(c, O, 9, '#35cb9f', '#1f9676', c => { c.fillStyle = '#fff'; c.fillRect(-46, -68, 66, 18); line(c, 'M-46 -49H20', INK, 3.5); line(c, 'M-29 -60V-54M-18 -60V-54M-7 -60V-54M4 -60V-54', '#9fd9c7', 3); line(c, 'M-46 -36H20', '#ffdf4f', 8); el(c, 55, 35, 20, 24, '#ffdf4f'); el(c, 54, 32, 10, 9, INK); el(c, 54, 32, 7.5, 6.5, '#ffc9a0'); line(c, 'M12 30L22 24M16 37L27 31', '#1f9676', 3); }) },
 { id: 'tap', name: 'じゃぐち', col: '#a9c3d4', r: 6, eyes: [[6, -15, 10, '#8aa5b7'], [30, -13, 11, '#8aa5b7']],
   outline: [[-38, -63], [38, -63], [38, -48], [9, -48], [9, -32], [44, -32], [62, -15], [62, 33], [34, 33], [34, 3], [-40, 3], [-40, 14], [-58, 14], [-58, -44], [-40, -44], [-40, -32], [-9, -32], [-9, -48], [-38, -48]],
   art: (c, O) => body(c, O, 5, '#c5dbe8', '#86a3b6', c => { c.fillStyle = '#ff4a4a'; c.fillRect(-44, -68, 90, 21); line(c, 'M-44 -48H44', INK, 3.5); line(c, 'M-28 -57H16', '#ffb0a6', 4); line(c, 'M-34 -24H-10', '#fff', 5); line(c, 'M-40 -36V8M32 22H64', INK, 3.5); el(c, 48, 42, 15, 9, '#2f8fd8'); }) },
 { id: 'finger', name: 'ゆび', col: '#ffc79c', r: 12, eyes: [[-11, -10, 9, '#eda574'], [12, -10, 10, '#eda574']], mouth: [0, 10, 8],
   outline: [[-27, 65], [-29, -36], [-25, -52], [-14, -63], [0, -67], [14, -63], [25, -52], [29, -36], [27, 65]],
   art: (c, O) => body(c, O, 10, '#ffcfa6', '#e59c6b', c => { box(c, -16, -59, 31, 30, 13, '#ff4f8b', INK, 3); line(c, 'M-8 -50V-40', '#ffc1d8', 4); line(c, 'M-15 30Q0 35 15 30M-13 37Q0 42 13 37', '#c87c4e', 3); c.fillStyle = '#fff'; c.fillRect(-40, 52, 80, 20); line(c, 'M-40 52H40', INK, 3); }) },
 { id: 'fish', name: 'さかな', col: '#4aa8e0', r: 9, eyes: [[-36, -8, 12, '#2c83bb']],
   outline: [[-70, 3], [-58, -17], [-32, -32], [2, -34], [32, -20], [46, -10], [66, -34], [75, -30], [68, 0], [75, 30], [66, 34], [46, 10], [30, 21], [0, 33], [-32, 29], [-58, 17]],
   art: (c, O) => body(c, O, 7, '#5bbcf2', '#2f83bd', c => { fill(c, 'M-80 40V12Q-30 22 46 4L40 50z', '#d9f4ff'); line(c, 'M-20 -22Q-12 0 -20 20', INK, 3); for (const [x, y] of [[-4, -16], [-4, -2], [-4, 12], [10, -9], [10, 5], [24, -3]]) line(c, `M${x} ${y - 5}q7 5 0 10`, '#1f6a9e', 3); el(c, -66, 6, 13, 10, '#ff8a7a'); line(c, 'M-76 6H-56', INK, 3); line(c, 'M54 -16L68 -24M54 0H64M54 14L68 23', '#1f6a9e', 3); }) },
 { id: 'eye', name: 'めだま', col: '#f4f0ff', r: 9, friction: .7, eyes: [[0, 0, 41, '', 'iris']],
   outline: ring(18, () => 43),
   art: (c, O) => body(c, O, 9, '#fff', '#d9cdea', c => line(c, 'M-40 -8Q-31 -8 -27 -14M-38 10Q-30 9 -27 15M38 -14Q30 -12 28 -18M39 8Q31 7 28 13M-10 39Q-8 30 -2 29M14 37Q12 29 7 28M-6 -40Q-4 -31 -10 -28', '#ff5570', 3)) },
 { id: 'moja', name: 'もじゃ', col: '#9a5be0', r: 3, eyes: [[-13, -7, 11, '#c39af0'], [14, -10, 13, '#c39af0']], mouth: [1, 15, 11],
   outline: ring(18, i => i % 2 ? 37 : 54),
   art: (c, O) => body(c, O, 3, '#a96bf0', '#7a3fc0', c => line(c, 'M-22 -26q5 -6 2 -12M24 -28q-5 -5 0 -11M-32 6q-7 0 -10 5M33 10q7 0 10 5M-16 30q0 7 -6 9M18 31q1 6 6 8', '#d9b8ff', 3)) },
 { id: 'banana', name: 'バナナ', col: '#ffd93b', r: 9, friction: .6, eyes: [[-13, 11, 9, '#d9a90f'], [11, 11, 10, '#d9a90f']],
   outline: [[-71, -40], [-59, -45], [-46, -22], [-22, -5], [8, -3], [38, -17], [55, -41], [68, -38], [70, -24], [57, 5], [33, 27], [0, 35], [-33, 27], [-57, 5]],
   art: (c, O) => body(c, O, 7, '#ffe14d', '#dfa51c', c => { line(c, 'M-60 -28Q-40 16 0 23Q40 16 62 -22', '#c98f10', 3); fill(c, 'M-76 -50H-56L-60 -30L-74 -26zM52 -48H76V-30L58 -28z', '#6b4320'); }) },
 { id: 'hammer', name: 'ピコピコハンマー', col: '#ff3f4f', r: 5, eyes: [[-14, -43, 10, '#c92539'], [14, -43, 11, '#c92539']],
   outline: [[-54, -63], [-38, -63], [-34, -58], [34, -58], [38, -63], [54, -63], [54, -23], [38, -23], [34, -28], [11, -28], [10, 66], [-10, 66], [-11, -28], [-34, -28], [-38, -23], [-54, -23]],
   art: (c, O) => body(c, O, 4, '#ff5b64', '#c92539', c => { c.fillStyle = '#ffdb3d'; c.fillRect(-60, -70, 24, 54); c.fillRect(36, -70, 24, 54); c.fillRect(-16, -27, 32, 100); line(c, 'M-36 -66V-18M36 -66V-18M-14 -27H14', INK, 3.5); line(c, 'M-46 -52V-36M45 -52V-36', '#fff6bd', 4); c.fillStyle = '#2f8fe8'; c.fillRect(-16, 30, 32, 40); line(c, 'M-14 30H14M-8 41H8M-8 50H8', INK, 3); }) },
 { id: 'cup', name: 'メロンソーダ', col: '#9be03c', r: 5, eyes: [[-14, -28, 9, '#62b31c'], [13, -28, 10, '#62b31c']], mouth: [0, -14, 7],
   outline: [[-52, -53], [52, -53], [44, -25], [24, -8], [8, -1], [8, 36], [37, 43], [37, 54], [-37, 54], [-37, 43], [-8, 36], [-8, -1], [-24, -8], [-44, -25]],
   art: (c, O) => body(c, O, 5, '#e2fbff', '#a9dbe8', c => { fill(c, 'M-60 -42H60L44 -22L20 -6H-20L-44 -22z', '#a6ea45'); line(c, 'M-60 -42H60', '#e6ffa8', 4); el(c, -32, -34, 3, 3, '#f0ffc8'); el(c, 32, -35, 4, 4, '#f0ffc8'); line(c, 'M-8 0H8', INK, 3); line(c, 'M-24 48H6', '#fff', 4); }) },
 { id: 'cactus', name: 'サボテン', col: '#4cbf4f', r: 9, eyes: [[-8, -40, 9, '#2f8f3a'], [9, -41, 10, '#2f8f3a']], mouth: [0, -23, 7],
   outline: [[-10, -72], [10, -72], [20, -60], [20, -15], [34, -17], [34, -44], [50, -44], [50, -10], [42, 1], [20, 4], [20, 17], [38, 17], [29, 62], [-29, 62], [-38, 17], [-20, 17], [-20, -60]],
   art: (c, O) => body(c, O, 7, '#62d565', '#37993f', c => { line(c, 'M-12 -8L-8 -5M3 -6L7 -3M-10 8L-6 11M8 8L12 5M40 -32L44 -29M28 -8L32 -5M-2 -60L2 -57', '#eaffd0', 3); c.fillStyle = '#ff7fa8'; c.fillRect(-44, 18, 90, 50); c.fillStyle = '#ffa8c4'; c.fillRect(-44, 18, 90, 12); line(c, 'M-44 18H44M-40 31H40', INK, 3.5); for (const x of [-16, 0, 16]) el(c, x, 45, 5, 5, '#fff'); }) },
 { id: 'daikon', name: 'だいこん', col: '#fff', r: 9, eyes: [[-11, -28, 9, '#cfe8b8'], [11, -28, 10, '#cfe8b8']], mouth: [0, -10, 9],
   outline: [[-24, -74], [24, -74], [13, -51], [31, -38], [34, -10], [29, 14], [36, 66], [16, 69], [1, 30], [-15, 69], [-35, 66], [-29, 14], [-34, -10], [-31, -38], [-13, -51]],
   art: (c, O) => body(c, O, 8, '#fff', '#cfd9e6', c => { fill(c, 'M-40 -90H40L16 -52H-16z', '#46c24e'); line(c, 'M0 -72V-54M-13 -70L-7 -55M13 -70L7 -55', '#c5f5a0', 3); line(c, 'M-15 -51H15', INK, 3); fill(c, 'M-40 -48H40L34 -36Q0 -44 -34 -36z', '#c8eda6'); line(c, 'M-31 8H-20M19 1H31M-26 34H-18M22 30H29M-31 50H-22', '#b3c1d4', 3); el(c, 0, 9, 2.5, 3.5, '#b3c1d4'); }) },
 { id: 'daruma', name: 'だるま', col: '#f0353f', r: 12, eyes: [[-15, -12, 12, '#ffe7c9'], [16, -12, 12, '#ffe7c9']], mouth: [0, 9, 9],
   outline: [[-28, 50], [-45, 34], [-52, 8], [-47, -20], [-31, -41], [-11, -50], [11, -50], [31, -41], [47, -20], [52, 8], [45, 34], [28, 50]],
   art: (c, O) => body(c, O, 11, '#ff4650', '#bd1f31', c => { el(c, 0, -5, 35, 28, INK); el(c, 0, -5, 32, 25, '#ffe7c9'); line(c, 'M-27 -24Q-16 -32 -5 -24M27 -24Q16 -32 5 -24', INK, 6); line(c, 'M-24 4Q-28 12 -20 14M24 4Q28 12 20 14', INK, 4); line(c, 'M-34 30Q-18 42 -10 28M34 30Q18 42 10 28M0 28V46', '#ffd04a', 4.5); }) },
 { id: 'tofu', name: 'とうふ', col: '#fffdf0', r: 5, friction: .45, eyes: [[-18, -4, 10, '#e6e0c8'], [16, -4, 11, '#e6e0c8']], mouth: [-1, 14, 9],
   outline: [[-54, -34], [54, -34], [56, 34], [-56, 34]],
   art: (c, O) => body(c, O, 5, '#fffef6', '#dcd6bf', c => { fill(c, 'M-60 -40H60V-22Q40 -12 26 -22Q10 -12 -6 -21Q-26 -12 -38 -21Q-50 -14 -60 -22z', '#8a4a24'); for (const [x, y] of [[-34, -28], [-14, -27], [8, -28], [30, -27], [44, -28]]) { c.save(); c.translate(x, y); c.rotate(x); box(c, -5, -2.5, 10, 5, 2, '#6fd04f'); c.restore(); } line(c, 'M-44 22V12M44 24V16', '#dcd6bf', 4); }) },
 { id: 'crown', name: 'おうかん', col: '#ffc52e', r: 4, eyes: [[-15, 11, 10, '#d99a12'], [15, 11, 11, '#d99a12']], mouth: [0, 27, 6],
   outline: [[-60, -42], [-50, -42], [-29, -8], [-5, -46], [5, -46], [29, -8], [50, -42], [60, -42], [49, 42], [-49, 42]],
   art: (c, O) => body(c, O, 4, '#ffd44d', '#d6901a', c => { line(c, 'M-54 -6L-50 20M54 -6L50 20', '#fff2b0', 4); el(c, 0, -19, 6.5, 8, INK); el(c, 0, -19, 4, 5.5, '#ff4a7a'); el(c, -42, -14, 4, 4, '#3ec6ff'); el(c, 42, -14, 4, 4, '#3ec6ff'); }) },
];
/* 絵と形は大きめに作り、ここでまとめて縮める。小さくするほど高く積める */
const K = globalThis.TSUMI_SCALE || .7, small = f => (c, ...a) => { c.save(); c.scale(K, K); f(c, ...a); c.restore(); }, faceK = small(face);
for (const p of L) { const art = p.art, O = p.outline; delete p.art; p.outline = O.map(([x, y]) => [+(x * K).toFixed(2), +(y * K).toFixed(2)]); p.draw = (c, st) => { small(art)(c, O); if (st !== false) faceK(c, p, st || {}); }; }
root.TSUMI_PIECES = L;
root.TSUMI_ART = { face: faceK, path, INK };
if (typeof module !== 'undefined') module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);

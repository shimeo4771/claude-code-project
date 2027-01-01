/* LAST SIP：3Dの舞台。ルールは知らず、言われたとおりに見せるだけ。
   Stage(canvas, D) は、3Dが使えない端末では null を返す。
   D = { CARD, GOO, SUITS, SIGN, still } */
window.Stage = (canvas, D) => {
  const T = window.THREE; if (!T) return null;
  let R; try { R = new T.WebGLRenderer({ canvas, antialias: true }); } catch { return null; }
  const S = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .05, 40), TAU = Math.PI * 2;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  S.background = new T.Color('#07110e'); S.fog = new T.Fog('#07110e', 11, 20);

  /* ---- 道具 ---- */
  const mats = {}, M = (c, o = {}) => mats[c + JSON.stringify(o)] ??= new T.MeshStandardMaterial({ color: c, roughness: .55, ...o });
  const geos = {}, G = (k, f) => geos[k] ??= f();
  const sph = r => G('s' + r, () => new T.SphereGeometry(r, 28, 20)), box = (w, h, d) => G(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d));
  const cyl = (a, b, h, n = 28, open = false) => G(`c${a},${b},${h},${n},${open}`, () => new T.CylinderGeometry(a, b, h, n, 1, open)), cap = (r, l) => G(`p${r},${l}`, () => new T.CapsuleGeometry(r, l, 8, 24));
  const tor = (r, t, a = TAU) => G(`t${r},${t},${a}`, () => new T.TorusGeometry(r, t, 10, 28, a)), cone = (r, h, n = 20) => G(`n${r},${h},${n}`, () => new T.ConeGeometry(r, h, n));
  function add(parent, geo, m, p = [0, 0, 0], s = 1, r = [0, 0, 0]) { const e = new T.Mesh(geo, typeof m === 'string' ? M(m) : m); e.position.set(...p); if (Array.isArray(s)) e.scale.set(...s); else e.scale.setScalar(s); e.rotation.set(...r); e.castShadow = true; parent.add(e); return e; }
  const grp = (parent, p = [0, 0, 0]) => { const g = new T.Group(); g.position.set(...p); parent.add(g); return g; };
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
  const EASE = { out: t => 1 - (1 - t) ** 3, in: t => t * t * t, io: t => t * t * (3 - 2 * t), back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, lin: t => t };
  let tw = []; // 動き。clear() で途中のものを全部やめる
  function run(ms, f, { delay = 0, ease = 'io', done } = {}) { if (D.still) { f(1); done?.(); return; } tw.push({ t: -delay, ms, f, e: EASE[ease], done }); if (!delay) f(0); }
  const at = (ms, f) => run(1, () => {}, { delay: ms, done: f });
  /* SVG の文字列を絵にする */
  function art(svg, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const im = new Image(); im.onload = () => { const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h); t.needsUpdate = true; }; im.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `)); return t; }

  /* ---- 部屋 ---- */
  const wall = paint(2048, 768, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#08130f'); k.addColorStop(.55, '#16362b'); k.addColorStop(1, '#0a1713'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0003'; for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 6, h);
    const C = ['#2f7d5b', '#b9e24b', '#8c3b1f', '#d8a548', '#5a7f93', '#7b1f2b', '#3f9c86', '#c98a2e'];
    for (const y of [250, 400, 550]) {
      for (let x = 14; x < w; x += 34 + (x * 7) % 15) { if ((x * 13 + y) % 9 < 1) continue; const c = C[(x * 31 + y) % C.length | 0], bw = 18 + (x * 5) % 9, bh = 66 + (x * 11 + y) % 40; const q = g.createLinearGradient(x, 0, x + bw, 0); q.addColorStop(0, '#0008'); q.addColorStop(.35, c); q.addColorStop(1, '#000a'); g.shadowColor = c; g.shadowBlur = 20; g.fillStyle = q; g.beginPath(); g.roundRect(x, y - bh, bw, bh, [8, 8, 2, 2]); g.fill(); g.fillRect(x + bw * .33, y - bh - 20, bw * .34, 24); g.shadowBlur = 0; g.fillStyle = '#f0e6cc55'; g.fillRect(x + 3, y - bh * .55, bw - 6, bh * .3); }
      g.fillStyle = '#4a2c17'; g.fillRect(0, y, w, 12); g.fillStyle = '#d8a54855'; g.fillRect(0, y, w, 2);
    }
  });
  wall.wrapS = T.RepeatWrapping; wall.repeat.x = 3;
  const room = new T.Mesh(new T.CylinderGeometry(6.4, 6.4, 6, 48, 1, true), new T.MeshBasicMaterial({ map: wall, side: T.BackSide, color: '#9a9a9a', fog: false })); room.position.y = 1.2; S.add(room);
  const floor = add(S, new T.CircleGeometry(6.4, 48), M('#1d120c', { roughness: .8 }), [0, -1.5, 0], 1, [-Math.PI / 2, 0, 0]); floor.castShadow = false;
  const neonT = paint(1024, 256, (g, w, h) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '150px Limelight,Georgia,serif'; for (const [b, c] of [[60, '#7fbf1f'], [26, '#b9e24b'], [6, '#f4ffd2']]) { g.shadowColor = c; g.shadowBlur = b; g.fillStyle = c; g.fillText('LAST SIP', w / 2, h / 2 + 8); } });
  const neonM = new T.MeshBasicMaterial({ map: neonT, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending });
  let farSign;
  for (const s of [-1, 1]) { const n = new T.Mesh(new T.PlaneGeometry(4, 1), neonM); n.position.set(0, 1.95, 5.6 * s); if (s < 0) farSign = n; n.rotation.y = s > 0 ? Math.PI : 0; S.add(n); }
  S.add(new T.HemisphereLight('#cfeadb', '#4a3020', 1.25));
  const lamp = new T.SpotLight('#ffdca0', 95, 14, .78, .6, 1.8); lamp.position.set(.3, 4.6, .8); lamp.target.position.set(0, 0, -.2); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .02; lamp.shadow.radius = 5; S.add(lamp, lamp.target);
  const rimA = new T.PointLight('#8fe04a', 9, 9, 1.7), rimB = new T.PointLight('#ff5a4a', 7, 9, 1.7); rimA.position.set(-3, 1.7, -3.4); rimB.position.set(3.2, 1.4, -2.6); S.add(rimA, rimB);
  const fill = new T.PointLight('#ffe7c0', 11, 12, 1.3); fill.position.set(0, 1.9, 2.6); S.add(fill);
  const flash = new T.PointLight('#ffb050', 0, 9, 1.4); S.add(flash);

  /* ---- 卓 ---- */
  const felt = paint(512, 512, (g, w) => { const k = g.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w / 2); k.addColorStop(0, '#2b8a67'); k.addColorStop(.7, '#1a5c46'); k.addColorStop(1, '#0f3a2d'); g.fillStyle = k; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#fff1' : '#0001'; g.fillRect(Math.random() * w, Math.random() * w, 1.5, 1.5); } g.strokeStyle = '#d8a548'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, w / 2, w * .22, 0, 7); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(w / 2, w / 2, w * .235, 0, 7); g.stroke(); });
  const table = grp(S), top = new T.Mesh(new T.CylinderGeometry(1, 1, .06, 64), [M('#3a2113'), new T.MeshStandardMaterial({ map: felt, roughness: .95 }), M('#3a2113')]); top.position.y = -.03; top.receiveShadow = true; table.add(top);
  const rim = new T.Mesh(new T.TorusGeometry(1.03, .055, 14, 72), M('#6b3c20', { roughness: .3 })); rim.rotation.x = Math.PI / 2; rim.position.y = -.01; rim.receiveShadow = rim.castShadow = true; table.add(rim);
  const brass = new T.Mesh(new T.TorusGeometry(.985, .012, 8, 72), M('#d8a548', { metalness: .8, roughness: .25 })); brass.rotation.x = Math.PI / 2; brass.position.y = .012; table.add(brass); add(table, cyl(.3, .5, 1.4), '#3a2113', [0, -.76, 0]);

  /* ---- カードと杯 ---- */
  const cardG = new T.BoxGeometry(.25, .35, .005), edge = M('#efe6d0'), faceM = {};
  const backT = paint(200, 280, (g, w, h) => { g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, w, h); g.fillStyle = '#8e1f30'; g.fillRect(12, 12, w - 24, h - 24); g.strokeStyle = '#e9c77a88'; g.lineWidth = 2; g.save(); g.beginPath(); g.rect(12, 12, w - 24, h - 24); g.clip(); for (let i = -h; i < w + h; i += 18) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.moveTo(i, 0); g.lineTo(i - h, h); g.stroke(); } g.restore(); g.fillStyle = '#8e1f30'; g.beginPath(); g.arc(w / 2, h / 2, 36, 0, 7); g.fill(); g.strokeStyle = '#e9c77a'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#e9c77a'; g.font = '44px Limelight,Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S', w / 2, h / 2 + 3); });
  const backM = new T.MeshStandardMaterial({ map: backT, roughness: .5 }), face = c => faceM[c] ??= new T.MeshBasicMaterial({ toneMapped: false, map: art(D.CARD[c].replace('aria-hidden="true">', '><rect width="60" height="84" fill="#fffdf7"/>'), 240, 336) });
  const cardMesh = c => { const m = new T.Mesh(cardG, [edge, edge, edge, edge, c ? face(c) : backM, backM]); m.castShadow = true; return m; };
  const glassM = new T.MeshStandardMaterial({ color: '#dff5ea', transparent: true, opacity: .33, roughness: .08, metalness: .1, side: T.DoubleSide, depthWrite: false }), drinkM = M('#7fc41a', { emissive: '#4f8f0c', emissiveIntensity: .5, roughness: .2 });
  const glassG = new T.LatheGeometry([[0, 0], [.05, 0], [.052, .006], [.012, .016], [.01, .07], [.03, .082], [.066, .115], [.072, .15], [.068, .15]].map(p => new T.Vector2(...p)), 24), drinkG = new T.LatheGeometry([[0, .084], [.03, .086], [.063, .117], [.067, .136], [0, .137]].map(p => new T.Vector2(...p)), 24);
  const cupMesh = () => { const g = new T.Group(); const a = new T.Mesh(glassG, glassM), b = new T.Mesh(drinkG, drinkM); b.castShadow = true; a.renderOrder = 2; g.add(b, a); g.userData.drink = b; return g; };

  /* ---- キャラ ---- */
  const signT = {}, sign = k => signT[k] ??= new T.MeshBasicMaterial({ map: art(`<svg viewBox="-1.1 -1.1 2.2 2.2">${D.SIGN[k]}</svg>`, 128, 128), transparent: true });
  const W = '#f7f0dd', K = '#15101c';
  /* 目。o: lid まぶたの色、iris 虹彩、pupil 瞳の色、white 白目の色、hole 穴だけの目 */
  function eye(H, x, y, z, r, o = {}) {
    const g = grp(H.head, [x, y, z]), side = o.side ?? Math.sign(x), e = { g, side, r };
    if (!o.hole) { const w = add(g, sph(r), M(o.white || W, { roughness: .2 })); w.receiveShadow = false; e.white = w; }
    const look = e.look = grp(g), pr = r * (o.iris ? .3 : .46);
    if (o.iris) add(look, sph(r * .5), M(o.iris, { roughness: .25 }), [0, 0, r * .62], [1, 1, .84]);
    e.p = add(look, sph(pr), M(o.hole ? '#1c0c04' : o.pupil || K, { roughness: o.hole ? 1 : .15 }), [0, 0, o.iris ? r * .97 : r * .72], o.iris ? [.55, 1.25, .5] : o.hole ? [1.7, 1.3, .7] : [1, 1, .72]); e.ps = e.p.scale.clone();
    if (!o.hole) e.hi = add(look, sph(r * .11), new T.MeshBasicMaterial({ color: '#fff' }), [r * .24, r * .26, r * 1.0]);
    const lid = new T.Mesh(G('lid' + r, () => new T.SphereGeometry(r * 1.07, 24, 12, 0, TAU, 0, Math.PI / 2)), M(o.lid || '#8a83a6', { side: T.DoubleSide })); lid.rotation.order = 'ZXY'; lid.castShadow = true; g.add(lid); e.lid = lid;
    e.sg = new T.Mesh(G('sg' + r, () => new T.CircleGeometry(r * .95, 24)), sign('love')); e.sg.position.z = r * 1.1; e.sg.visible = false; g.add(e.sg);
    e.tear = add(g, sph(r * .34), M('#6cc3f0', { roughness: .1, emissive: '#2878a8', emissiveIntensity: .4 }), [side * r * .1, -r, r * .9], [1, 1.7, .8]); e.tear.visible = false;
    H.eyes.push(e); return e;
  }
  function mouth(H, x, y, z, w, c = K) {
    const g = H.mouth = grp(H.head, [x, y, z]); H.smile = add(g, tor(w, .016, Math.PI), c, [0, w * .25, 0], [1, .55, 1], [0, 0, Math.PI]); H.frown = add(g, tor(w, .016, Math.PI), c, [0, -w * .35, 0], [1, .55, 1]);
    H.open = add(g, sph(w), '#4a0f16', [0, -w * .1, -w * .15], [1, .75, .35]); tongue(H, g, 0, -w * .2, w * .15, w / .1);
  }
  function tongue(H, parent, x, y, z, s = 1) { const g = H.tongue = grp(parent, [x, y, z]); add(g, cap(.05, .11), M('#ee5f7f', { roughness: .3 }), [0, -.07, .03], [s, s, .4 * s], [-.25, 0, 0]); add(g, box(.006, .12 * s, .004), '#b93a5c', [0, -.07, .055 + .01 * s], 1, [-.25, 0, 0]); }
  const teeth = (g, y, n, skip) => { for (let i = 0; i < n; i++) { if (i === skip) continue; const a = (i - (n - 1) / 2) * .3; add(g, box(.085, .11, .05), M('#fbf5e2', { roughness: .25 }), [Math.sin(a) * .34, y, Math.cos(a) * .3], 1, [0, a, 0]); } };
  const bumpy = (r, n, k, seed = 0) => { const g = new T.SphereGeometry(r, 56, 40), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = 1 + k * Math.sin(v.x * n / r + seed) * Math.sin(v.y * n / r + 1) * Math.cos(v.z * n / r); p.setXYZ(i, v.x * d, v.y * d, v.z * d); } g.computeVertexNormals(); return g; };
  const metal = (c, r = .25) => M(c, { metalness: .75, roughness: r });
  const HEADS = [
    H => { const h = H.head; add(h, cyl(.24, .46, .5, 4), M('#332d47', { roughness: .25, flatShading: true }), [0, -.06, 0], [1, 1, .8], [0, Math.PI / 4, 0]); add(h, cyl(.17, .17, .05), '#e9e2cf', [0, -.05, .25], 1, [Math.PI / 2 - .32, 0, 0]); const d = grp(h, [0, -.045, .283]); d.rotation.x = -.32; for (let i = 0; i < 8; i++) add(d, sph(.026), K, [.115 * Math.cos(i * .74 - 1), .115 * Math.sin(i * .74 - 1), 0], [1, 1, .4]); add(d, sph(.05), '#b32a3c', [0, 0, 0], [1, 1, .5]); const s = M('#332d47', { roughness: .25 }); add(h, cap(.075, .5), s, [0, .33, .02], 1, [0, 0, Math.PI / 2]); for (const x of [-1, 1]) { add(h, sph(.15), s, [x * .36, .25, .02]); eye(H, x * .36, .25, .1, .125, { pupil: '#a3231b' }); } tongue(H, d, 0, -.02, .03, 1.1); },
    H => { const h = H.head; const e = eye(H, 0, 0, 0, .4, { iris: '#2f9c86', lid: '#c9a58e', side: 0 }); for (let i = 0; i < 9; i++) { const a = i * .7 + .3; add(e.g, tor(.398, .006, .5), '#d8402c', [0, 0, 0], 1, [a * .7, 1.1 + a, a]); } const t = grp(h, [-.06, .34, 0]); t.rotation.z = .2; add(t, cyl(.3, .3, .03), '#2b2440', [0, .02, 0]); add(t, cyl(.2, .18, .26), '#2b2440', [0, .15, 0]); add(t, cyl(.19, .187, .06), '#b32a3c', [0, .07, 0]); tongue(H, h, -.1, -.28, .3, 1.3); },
    H => { const h = H.head, gum = M('#d9667a', { roughness: .35 }); const u = grp(h); add(u, sph(.38), gum, [0, .07, 0], [1, .5, .9]); teeth(u, -.05, 7); const l = H.jaw = grp(h, [0, -.15, 0]); add(l, sph(.37), gum, [0, -.1, 0], [1, .42, .9]); teeth(l, .01, 7, 2); add(h, sph(.31), '#3a0d16', [0, -.09, -.02], [1, .5, .8]); for (const [x, y, r] of [[-.2, .48, .13], [.21, .5, .15]]) { add(h, cap(.035, .24), gum, [x * .8, .3, 0], 1, [0, 0, -x]); eye(H, x, y, .04, r, { lid: '#d9667a' }); } tongue(H, l, 0, .04, .28, 1.4); },
    H => { const h = H.head, c = M('#7a4fa0', { roughness: .8 }); add(h, sph(.3), c); for (let i = 0; i < 110; i++) { const y = 1 - 2 * (i + .5) / 110, a = i * 2.4, r = Math.sqrt(1 - y * y), v = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); if (v.z > .62 && Math.abs(v.y) < .62) continue; const m = add(h, cone(.055, .2 + (i % 5) * .035, 6), c); m.position.copy(v).multiplyScalar(.36); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v); m.castShadow = i % 3 === 0; } eye(H, -.13, .07, .27, .11, { lid: '#a27cc4' }); eye(H, .13, .13, .25, .14, { lid: '#a27cc4' }); eye(H, .02, -.07, .31, .06, { lid: '#a27cc4' }); mouth(H, 0, -.18, .29, .11, '#2a1638'); },
    H => { const h = H.head; const gl = new T.Mesh(G('jar', () => new T.CylinderGeometry(.36, .36, .68, 36, 1, true)), new T.MeshStandardMaterial({ color: '#8fd6cf', transparent: true, opacity: .3, roughness: .05, side: T.DoubleSide, depthWrite: false })); gl.renderOrder = 3; h.add(gl); for (const y of [-.37, .37]) add(h, cyl(.39, .39, .09), metal('#c79a3b'), [0, y, 0]); add(h, bumpy(.27, 9, .1), M('#f08fa6', { roughness: .35 }), [0, .09, -.02], [1.05, .85, 1]); add(h, box(.02, .3, .3), '#a63c5a', [0, .2, -.02], [1, .7, 1]); eye(H, -.14, .03, .28, .11, { lid: '#f3b3c2' }); eye(H, .15, .04, .28, .125, { lid: '#f3b3c2' }); mouth(H, 0, -.17, .355, .08, '#4a1526'); for (const [x, y, r] of [[-.2, -.22, .02], [.22, -.15, .03], [.15, -.26, .016]]) add(h, sph(r), M('#dff7f3', { emissive: '#8fd6cf', emissiveIntensity: .4 }), [x, y, .22]); },
    H => { const h = H.head, f = '#d8794a'; add(h, sph(.39), M('#5f8fa8', { roughness: .28, metalness: .25 }), [0, 0, 0], [.92, 1, .88]); add(h, cone(.16, .34, 4), f, [0, .42, -.08], [.35, 1, 1.3], [-.5, 0, 0]); for (const s of [-1, 1]) add(h, cone(.17, .3, 4), f, [s * .46, -.04, -.08], [1, 1, .3], [0, s * .5, -s * 1.45]); for (let i = 0; i < 9; i++) add(h, tor(.05, .007, Math.PI), '#2c5063', [((i % 3) - 1) * .11 + (i > 5 ? .05 : 0), .2 + (i / 3 | 0) * .05, .33 - (i / 3 | 0) * .045], 1, [-.6, 0, Math.PI]); eye(H, -.22, .07, .25, .14, { lid: '#8db4c8' }); eye(H, .22, .08, .25, .145, { lid: '#8db4c8' }); add(h, tor(.1, .05), M('#e88a78', { roughness: .25 }), [0, -.17, .33], [1.15, .75, 1]); H.open = add(h, sph(.1), '#3a0d16', [0, -.17, .32], [1, .6, .3]); H.openMin = .35; tongue(H, h, 0, -.18, .35, 1.1); },
    H => { const h = H.head, s = M('#e8b48c', { roughness: .5 }); add(h, cap(.27, .42), s, [0, -.02, 0], [1, 1, .85]); add(h, sph(.17), M('#fbe3d6', { roughness: .2 }), [0, .27, .15], [1, 1.1, .5], [-.45, 0, 0]); for (const y of [-.25, -.29]) add(h, tor(.265, .011), '#b87a50', [0, y, 0], [1, .85, 1], [Math.PI / 2, 0, 0]); eye(H, -.115, .02, .21, .1, { lid: '#d09468' }); eye(H, .12, .02, .21, .11, { lid: '#d09468' }); mouth(H, 0, -.16, .235, .08); },
    H => { const h = H.head, c = M('#c98a4b', { roughness: .95 }), d = '#8a5426'; add(h, cap(.3, .36), c, [0, -.02, 0]); add(h, tor(.305, .03), d, [0, .2, 0], 1, [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) { add(h, tor(.085, .04), c, [s * .36, .02, 0], [.8, 1.3, 1]); add(h, sph(.04), d, [s * .36, -.13, 0]); eye(H, s * .12, .04, .23, .09, { hole: 1, lid: '#c98a4b' }); } H.open = add(h, sph(.075), '#1c0c04', [0, -.15, .285], [.9, .9, .4]); H.openMin = .7; tongue(H, h, 0, -.16, .3, .9); },
    H => { const h = H.head; add(h, box(.84, .62, .5), M('#8a5630', { roughness: .4 }), [0, 0, -.02]); add(h, box(.6, .5, .03), '#2c2a33', [-.08, 0, .235]); H.screen = add(h, sph(.27), new T.MeshStandardMaterial({ color: '#bfe3d0', emissive: '#7fc9a4', emissiveIntensity: .45, roughness: .15 }), [-.08, 0, .19], [1, .82, .34]); for (const s of [-1, 1]) { add(h, cyl(.01, .01, .38), metal('#c9c4d6'), [s * .13, .47, -.05], 1, [0, 0, -s * .6]); add(h, sph(.03), '#b32a3c', [s * .24, .63, -.05]); } for (const y of [.15, .02]) add(h, cyl(.045, .045, .04), '#f0e6cc', [.31, y, .24], 1, [Math.PI / 2, 0, 0]); for (const y of [-.1, -.15, -.2]) add(h, box(.1, .015, .02), K, [.31, y, .235]); eye(H, -.2, .06, .245, .085, { lid: '#6fa08a' }); eye(H, .04, .06, .245, .09, { lid: '#6fa08a' }); mouth(H, -.08, -.1, .285, .075); },
    H => { const h = H.head, c = metal('#c3ced6', .2); add(h, cap(.25, .24), c, [0, 0, 0], 1, [0, 0, Math.PI / 2]); add(h, cyl(.07, .07, .2), c, [0, .3, 0]); add(h, cap(.05, .46), M('#b32a3c', { roughness: .25 }), [0, .41, 0], 1, [0, 0, Math.PI / 2]); add(h, cap(.05, .3), M('#b32a3c', { roughness: .25 }), [0, .41, 0], 1, [Math.PI / 2, 0, 0]); add(h, cyl(.13, .14, .2), c, [0, -.26, .08], 1, [-.25, 0, 0]); add(h, tor(.13, .025), c, [0, -.35, .1], 1, [Math.PI / 2 - .25, 0, 0]); eye(H, -.17, .05, .2, .12, { lid: '#8d9aa3' }); eye(H, .17, .05, .2, .13, { lid: '#8d9aa3' }); H.drop = add(h, sph(.04), M('#6cc3f0', { roughness: .1, emissive: '#2878a8', emissiveIntensity: .4 }), [0, -.42, .11], [1, 1.5, 1]); tongue(H, h, 0, -.33, .2, 1); },
    H => { const h = H.head; const w = k => { const q = new T.Shape(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, d = k * (.4 + .035 * Math.sin(a * 3 + .6) + .022 * Math.sin(a * 5 + 2) + .012 * Math.sin(a * 8)); q.lineTo(Math.cos(a) * d * 1.06, Math.sin(a) * d * .95); } return new T.ExtrudeGeometry(q, { depth: .04, bevelSize: .04, bevelThickness: .05, bevelSegments: 5 }); }; add(h, w(.97), M('#fffaf0', { roughness: .3 }), [0, 0, 0]); add(h, w(1.03), '#c98d43', [0, 0, -.05]); eye(H, -.17, .06, .09, .15, { white: '#ffb81f', lid: '#f0cf7c', pupil: '#5a2a08' }); eye(H, .18, .08, .09, .165, { white: '#ffb81f', lid: '#f0cf7c', pupil: '#5a2a08' }); mouth(H, 0, -.17, .11, .09, '#8a4a14'); },
    H => { const h = H.head, c = M('#3f8f7c', { roughness: .95 }); add(h, cap(.23, .36), c, [0, -.08, 0]); add(h, sph(.3), c, [.02, .14, .03], [1.1, .92, 1]); for (const y of [-.26, -.18]) add(h, cyl(.24, .24, .04), '#f0e6cc', [0, y, 0]); add(h, sph(.1), M('#e8b48c', { roughness: .5 }), [.18, .4, .04]); add(h, sph(.055), '#fbe3d6', [.2, .45, .1], [1, 1, .5], [-.6, 0, 0]); add(h, tor(.085, .018), '#1d4a3f', [.16, .35, .04], 1, [Math.PI / 2, .5, 0]); eye(H, -.13, .15, .27, .11, { lid: '#2c6f5f' }); eye(H, .14, .16, .27, .125, { lid: '#2c6f5f' }); mouth(H, 0, -.03, .3, .12); },
  ];
  const LID = { taunt: -.1, doubt: 0, mad: -.3, cry: -.55, laugh: 1.35, sleep: 1.35 }, MOVE = { fear: 'shake', mad: 'shake', gik: 'shake', laugh: 'hop', yay: 'hop', doki: 'beat', love: 'beat', dizzy: 'sway', sleep: 'nod' };
  function setMood(H, m) {
    H.mood = m; if (m === 'out') return;
    const sp = D.SIGN[m], big = ['taunt', 'laugh', 'fear', 'gik', 'yay'].includes(m), sad = ['mad', 'cry', 'fear', 'doubt'].includes(m);
    for (const e of H.eyes) {
      e.look.visible = !sp && !['laugh', 'sleep'].includes(m); e.sg.visible = !!sp && m !== 'sleep'; if (sp) e.sg.material = sign(m);
      e.lidT = LID[m] ?? -1.25; e.lid.visible = !e.sg.visible; e.lid.rotation.z = m === 'mad' ? -e.side * .38 : m === 'cry' ? e.side * .3 : 0;
      const q = m === 'fear' || m === 'gik' ? .42 : m === 'doki' ? 1.15 : 1; e.p.scale.copy(e.ps).multiplyScalar(q); e.p.scale.z = e.ps.z;
      e.to = m === 'taunt' ? [.25, .3] : m === 'doubt' ? [.2, -.5] : m === 'away' ? [-.4, -.5] : m === 'cry' ? [.2, 0] : null; e.tear.visible = m === 'cry' || m === 'phew';
    }
    if (H.tongue) H.tongue.visible = m === 'taunt'; if (H.smile) { H.smile.visible = !sad && !big || m === 'taunt'; H.frown.visible = sad && !big; H.open.visible = big && m !== 'taunt'; } else if (H.open) H.open.scale.y = big ? .95 : H.openMin;
    if (H.jaw) H.jawT = big ? -.3 : -.17; if (H.drop) { H.drop.scale.y = sad ? 6 : 1.5; H.drop.position.y = sad ? -.6 : -.42; }
    if (H.screen) { const c = m === 'mad' ? '#ff8a70' : m === 'fear' || m === 'gik' ? '#93a8ff' : m === 'love' ? '#ff9ec0' : '#bfe3d0'; H.screen.material.color.set(c); H.screen.material.emissive.set(c).multiplyScalar(.7); }
  }
  function character(c) {
    const [suit, tie] = D.SUITS[c], g = new T.Group(), H = { c, g, eyes: [], ph: Math.random() * 9, mood: '' }, sm = M(suit, { roughness: .85 });
    const b = H.body = grp(g); add(b, sph(.46), sm, [0, -.06, 0], [1, .95, .66]); add(b, cap(.3, .5), sm, [0, -.6, 0], [1.2, 1, .8]); add(b, sph(.17), W, [0, .2, .17], [.8, 1.15, .7]); for (const s of [-1, 1]) add(b, box(.13, .34, .03), sm, [s * .12, .17, .27], 1, [-.35, s * .35, s * .42]); add(b, cone(.055, .26, 4), tie, [0, .13, .315], [1, 1, .4], [-.25 + Math.PI, 0, 0]); add(b, sph(.045), tie, [0, .27, .29], [1, .8, .7]); add(b, cyl(.1, .12, .16), W, [0, .36, 0]);
    H.hands = [-1, 1].map(s => { const a = grp(g); add(a, cap(.085, .26), sm, [s * .36, .07, .25], 1, [1.15, 0, s * .45]); add(a, sph(.085), W, [s * .2, .09, .47], [1, .9, 1.1]); return a; });
    H.head = grp(g, [0, .8, .02]); HEADS[c](H); H.fan = grp(g, [0, .26, .52]); H.fan.rotation.x = -.12;
    const w = H.wreck = grp(g, [0, .32, 0]); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; add(w, cone(.07, .3, 5), M('#14101a', { roughness: 1 }), [Math.cos(a) * .12, .07, Math.sin(a) * .1], 1, [Math.sin(a) * .6, 0, -Math.cos(a) * .6]); } for (const s of [-1, 1]) { const e = grp(w, [s * .27, -.03, .2]); add(e, sph(.075), M(W, { roughness: .2 })); for (const q of [-1, 1]) add(e, box(.07, .016, .01), K, [0, 0, .077], 1, [0, 0, q * .78]); } w.visible = false;
    setMood(H, ''); return H;
  }

  /* ---- 席と局面 ---- */
  let V = null, O = {}, P = [], cups = [], pile = [], tmp = [], rx = 1.5, rz = 1.5, area = { x: 0, y: 0, w: 1, h: 1 }, W0 = 1, H0 = 1, key = '', emo = {};
  const free = o => { o.parent?.remove(o); }, seatA = k => { const n = V.p.length; return V.me < 0 ? Math.PI + (k - (n - 1) / 2) * (n > 1 ? Math.min(1.05, 3.9 / (n - 1)) : 0) : !k ? 0 : Math.PI + (TAU * k / n - Math.PI) * (area.w / area.h < 1 ? .76 : .92); };
  const order = i => V.me < 0 ? i : (i - V.me + V.p.length) % V.p.length;
  function place() { // 画面の形に合わせて卓をのばし、席を並べる
    const as = area.w / area.h; rx = clamp(.62 + as * .6, 1, 2); rz = as < 1 ? 1.55 : 1.45; table.scale.set(rx, 1, rz);
    P.forEach((H, i) => {
      const a = seatA(order(i)), x = -Math.sin(a), z = Math.cos(a), out = .36; H.a = a; H.g.position.set(x * (rx + out), 0, z * (rz + out)); const near = order(i) === 0 && V.me >= 0;
      H.yaw = near ? Math.PI : Math.atan2(-x * (rx + out) * .75, lerp(-z * rz, 2.6, .55)); H.g.rotation.y = H.yaw;
      cups[i].forEach((c, k) => { const u = (k % 3 - 1) * .2, v = (k / 3 | 0) * .19, d = near ? .36 : .5, nx = Math.sin(H.yaw), nz = Math.cos(H.yaw), bx = x * rx * (near ? 1 : .98), bz = z * rz * .98; const sx = near ? u : u + (near ? 0 : 0); c.home = new T.Vector3(bx + nx * (d - .16 + v) + nz * sx, 0, bz + nz * (d - .16 + v) - nx * sx); c.position.copy(c.home); });
    });
  }
  function fanOut(H, n) { while (H.fan.children.length > n) free(H.fan.children.at(-1)); while (H.fan.children.length < n) { const m = cardMesh(); m.rotation.order = 'ZYX'; H.fan.add(m); } H.fan.children.forEach((m, k) => { const a = (k - (n - 1) / 2) * .2; m.position.set(-Math.sin(a) * .42, Math.cos(a) * .42 - .36, k * .007); m.rotation.set(0, Math.PI, a); m.scale.setScalar(.92); m.visible = true; }); }
  const lay = (m, i) => { m.position.set(((i * 29) % 22 - 11) * .012, .008 + i * .007, ((i * 17) % 18 - 9) * .012); m.rotation.set(m.userData.up ? -Math.PI / 2 : Math.PI / 2, 0, ((i * 47) % 44 - 22) / 30); m.scale.setScalar(1.25); };
  function sync(v, o = {}) { // 局面どおりに並べ直す。動きはこのあと別に足す
    const k = v.p.map(q => q.c).join() + '|' + v.me; const fresh = k !== key;
    V = v; O = o;
    if (fresh) { key = k; P.forEach(H => free(H.g)); cups.flat().forEach(free); P = v.p.map((q, i) => { const H = character(o.ch(i)); S.add(H.g); return H; }); cups = v.p.map(() => Array.from({ length: 6 }, () => { const c = cupMesh(); S.add(c); return c; })); emo = {}; }
    if (o.fresh || fresh) { tw = []; tmp.forEach(free); tmp = []; flash.intensity = 0; shakeP = 0; P.forEach(H => { H.head.scale.setScalar(1); H.head.position.y = .8; H.lean = 0; H.fan.visible = true; }); }
    place();
    v.p.forEach((q, i) => { const H = P[i], dead = q.out && !(o.hush && v.loser === i); H.head.visible = !dead; H.wreck.visible = dead; H.dead = dead; fanOut(H, dead ? 0 : q.n); if (dead) H.mood = 'out'; else if (H.mood === 'out') setMood(H, ''); cups[i].forEach((c, j) => { c.visible = !q.eaten.includes(j); c.rotation.set(0, 0, 0); c.scale.setScalar(1); c.userData.drink.visible = true; }); });
    const faces = o.peek?.plays, n = v.shown ? 0 : v.phase === 'play' ? v.plays.reduce((s, x) => s + x.n, 0) : 0; pile.forEach(free); pile = Array.from({ length: n }, (_, i) => { const m = cardMesh(faces?.[i]); m.userData.up = !!faces; S.add(m); lay(m, i); return m; });
    if (v.phase === 'reveal') { pile = v.shown.cards.map((c, i) => { const m = cardMesh(c); S.add(m); show(m, i, v.shown.cards.length, o.hush ? 0 : 1); return m; }); }
    if (o.fresh || fresh) shot({ cut: fresh });
  }
  function show(m, i, n, t) { const w = area.w / area.h < .8 ? .36 : .46; m.position.set((i - (n - 1) / 2) * w, .62, .25); m.rotation.set(-.42, Math.PI * (1 - t), 0, 'XYZ'); m.scale.setScalar(1.2); }

  /* ---- カメラ ---- */
  const now = { p: new T.Vector3(0, 3, 5), l: new T.Vector3(), f: 40 }, goal = { p: new T.Vector3(0, 3, 5), l: new T.Vector3(), f: 40 }; let speed = 3.2, orbit = null, shakeP = 0, mode = 'home';
  function aim(p, l, f = 40, { cut = false, sp = 3.2 } = {}) { goal.p.set(...p); goal.l.set(...l); goal.f = f; speed = sp; if (cut || D.still) { now.p.copy(goal.p); now.l.copy(goal.l); now.f = f; } }
  const ndc = new T.Vector3(), px = v => { ndc.copy(v).project(cam); return { x: (ndc.x + 1) / 2 * W0, y: (1 - ndc.y) / 2 * H0, z: ndc.z }; };
  function lens(p, l, f) { cam.position.copy(p); cam.fov = f; cam.lookAt(l); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); }
  /* pts が空いている所に全部おさまるまで離れる */
  function fit(l, dir, f, pts, min = 1.2, m = .03) { const L = new T.Vector3(...l), q = new T.Vector3(...dir).normalize(), p = new T.Vector3(); let d = min; for (; d < 11; d += .08) { p.copy(L).addScaledVector(q, d); lens(p, L, f); if (pts.every(v => { const a = px(v); return a.z < 1 && a.x > area.x + area.w * m && a.x < area.x + area.w * (1 - m) && a.y > area.y && a.y < area.y + area.h; })) break; } return p.toArray(); }
  const headAt = (i, y = .8) => new T.Vector3(0, y, 0).applyAxisAngle(new T.Vector3(0, 1, 0), P[i].yaw).add(P[i].g.position);
  function home(o = {}) {
    mode = 'home'; const pts = []; P.forEach((H, i) => { if (i === V.me) return; const q = H.g.position; for (const s of [-.46, .46]) pts.push(new T.Vector3(q.x + s, 1.38, q.z), new T.Vector3(q.x + s, .1, q.z)); }); pts.push(new T.Vector3(0, 0, rz * (V.me < 0 ? .7 : .62)), new T.Vector3(-rx * .6, 0, rz * .4), new T.Vector3(rx * .6, 0, rz * .4));
    const l = [0, .3, -.35]; aim(fit(l, [0, area.w / area.h < .9 ? .66 : .5, 1], 36, pts, 2, .012), l, 36, o);
  }
  function close(i, { far = 1, side = 0, up = .1, y = .74, ...o } = {}) { const h = headAt(i, y), a = P[i].yaw + side, d = 2.55 * far * clamp(.95 / (area.w / area.h), 1, 1.5); mode = 'face'; aim([h.x + Math.sin(a) * d, h.y + up, h.z + Math.cos(a) * d], h.toArray(), 40, { cut: true, ...o }); }
  function cupsShot(i, o) { const c = cups[i].map(c => c.home), m = c.reduce((s, v) => s.add(v), new T.Vector3()).multiplyScalar(1 / 6), H = P[i], a = H.yaw, mine = i === V.me; mode = 'cups'; if (mine) { const pts = c.flatMap(v => [v.clone().add(new T.Vector3(-.13, 0, .09)), v.clone().add(new T.Vector3(.13, .15, -.09))]); aim(fit([m.x, .05, m.z], [0, 1, .62], 36, pts, .5, .08), [m.x, .05, m.z], 36, o); } else { const h = headAt(i, .6); const d = 2.7 * clamp(.95 / (area.w / area.h), 1, 1.5); aim([h.x + Math.sin(a + .28) * d, 1.35, h.z + Math.cos(a + .28) * d], [lerp(h.x, m.x, .4), .48, lerp(h.z, m.z, .4)], 40, o); } }
  function tableShot(o) { mode = 'table'; const n = V.shown.cards.length, w = area.w / area.h < .8 ? .36 : .46, x = (n - 1) / 2 * w + .26, y = .62, z = .25; aim(fit([0, y, z], [0, .45, 1], 36, [-1, 1].flatMap(s => [new T.Vector3(s * x, y + .36, z), new T.Vector3(s * x, y - .5, z)]), 1.7, .05), [0, y, z], 36, o); }
  function shot(o) { orbit = null; if (!V) return; const p = V.phase; if (p === 'reveal') tableShot(o); else if (p === 'eat') cupsShot(V.loser, o); else if (p === 'result') close(V.loser, o); else if (p === 'over') win(V.winner); else home(o); }
  const win = i => { const h = headAt(i, .62); mode = 'win'; orbit = { h, a: P[i].yaw, d: 3 * clamp(.95 / (area.w / area.h), 1, 1.5) }; setMood(P[i], 'yay'); };

  /* ---- 出来事 ---- */
  const wpos = o => o.getWorldPosition(new T.Vector3()), wq = o => o.getWorldQuaternion(new T.Quaternion());
  function toss(m, from, q, ms, delay, high, spin = 0, done) { const p1 = m.position.clone(), q1 = m.quaternion.clone(), s1 = m.scale.x, ax = new T.Vector3(0, 1, 0), r = new T.Quaternion(); m.visible = D.still; run(ms, (e, t) => { m.visible = true; m.position.lerpVectors(from, p1, e); m.position.y += Math.sin(Math.PI * t) * high; m.quaternion.slerpQuaternions(q, q1, e).premultiply(r.setFromAxisAngle(ax, (1 - t) * spin)); m.scale.setScalar(lerp(.92, s1, e)); }, { delay, ease: 'out', done }); }
  const E = {
    deal(d = 0) { const from = new T.Vector3(0, .3, 0), deck = Array.from({ length: 12 }, (_, i) => { const m = cardMesh(); m.position.set(0, .005 + i * .006, 0); m.rotation.set(Math.PI / 2, 0, 0); m.scale.setScalar(1.2); S.add(m); tmp.push(m); return m; }); run(450, t => deck.forEach((m, i) => { m.rotation.z = Math.sin(t * Math.PI * 2 + i * .5) * .5 * (1 - t); m.position.x = Math.sin(t * Math.PI * 3) * (i % 2 ? .22 : -.22) * (1 - t); }), { delay: Math.max(0, d - 480) }); P.forEach((H, i) => H.fan.children.forEach((m, k) => { const p = m.position.clone(), r = m.rotation.clone(), l = new T.Vector3(); m.visible = false; run(420, (e, t) => { m.visible = true; l.copy(from); H.fan.worldToLocal(l); m.position.lerpVectors(l, p, e); m.position.y += Math.sin(Math.PI * t) * .35; m.rotation.set(lerp(1.4, r.x, e), r.y, r.z + (1 - e) * 6); }, { delay: d + k * 130 + i * 25, ease: 'out' }); })); at(d + 700, () => deck.forEach(free)); },
    play(by, n) { const H = P[by]; if (!H) return; const from = by === V.me ? new T.Vector3(0, .9, rz + 1.1) : wpos(H.fan), q = by === V.me ? new T.Quaternion().setFromEuler(new T.Euler(-.6, 0, 0)) : wq(H.fan); pile.slice(-n).forEach((m, k) => toss(m, from, q, 430, k * 90, .5, 5 + n)); run(420, (e, t) => { H.lean = Math.sin(t * Math.PI) * .28; }); at(390 + n * 90, () => { shake(.02 + n * .022); flash.position.set(0, .8, 0); run(260, t => { flash.intensity = (1 - t) * n * 3; }); if (n > 1) P.forEach((h, i) => { if (i !== by && !h.dead) hop(h, .05 * n); }); }); },
    /* 疑った人の顔、疑われた人の顔、めくるカードの順に切りかえる */
    call(a, b) { setMood(P[a], 'mad'); close(a, { far: .95, side: .22 }); run(700, t => { P[a].lean = .22 * EASE.back(Math.min(1, t * 2.2)); if (mode === 'face') goal.f = 40 - t * 6; }, { ease: 'lin' }); at(60, () => shake(.07)); at(720, () => { setMood(P[b], 'gik'); close(b, { far: 1, side: -.25 }); hop(P[b], .12); }); at(1420, () => { setMood(P[a], 'mad'); setMood(P[b], 'fear'); tableShot({ cut: true }); });
      pile.forEach((m, i) => { const n = pile.length; run(340, e => { show(m, i, n, e); m.position.y += Math.sin(e * Math.PI) * .14; m.scale.setScalar(1.2 + Math.sin(e * Math.PI) * .16); }, { delay: 1560 + i * 500, ease: 'io' }); }); },
    verdict() { const s = V.shown; pile.forEach((m, i) => { const bad = !O.real(s.cards[i]); m.material = m.material.slice(); m.material[4] = m.material[4].clone(); if (bad) { run(900, t => { const g = .45 + .3 * Math.abs(Math.sin(t * 9)); m.material[4].color.setRGB(1, g, g); m.rotation.z = Math.sin(t * 40) * .09 * (1 - t); }, { ease: 'lin' }); } else if (!s.lie) { run(700, t => { m.material[4].color.setRGB(1, lerp(.72, 1, t), lerp(.25, 1, t)); m.rotation.y = t * TAU; }); } }); setMood(P[V.loser], 'cry'); shake(s.lie ? .09 : .03); at(1500, () => { const w = s.lie ? s.by : s.of; setMood(P[w], 'laugh'); close(w, { side: .3, far: 1.1 }); hop(P[w], .1, 3); }); },
    sip(i, k) { const H = P[i], c = cups[i][k]; setMood(H, 'fear'); close(i, { far: 1.12, up: .02, y: .68 }); H.fan.visible = false; c.visible = true; c.position.copy(c.home); const lip = new T.Vector3(.02, .58, .5).applyAxisAngle(new T.Vector3(0, 1, 0), H.yaw).add(H.g.position), a = H.yaw; run(700, e => { c.position.lerpVectors(c.home, lip, e); c.scale.setScalar(1 + e * .7); }, { ease: 'io' }); run(650, e => { c.rotation.set(0, a, 0); c.rotateX(-1.25 * e); c.position.y = lip.y + e * .05; H.head.rotation.x = -.35 * e; if (e > .8) c.userData.drink.visible = false; }, { delay: 760 }); at(1450, () => { c.visible = false; setMood(H, 'doki'); }); run(850, t => { const s = 1 + t * t * .5; H.head.scale.set(s + Math.sin(t * 46) * .06 * t, s - Math.sin(t * 46) * .06 * t, s); H.head.rotation.z = Math.sin(t * 60) * .07 * t; goal.f = 40 - t * 7; }, { delay: 1550, ease: 'lin' }); },
    boom(i) { const H = P[i], h = headAt(i, .85), g = D.GOO[H.c].map(c => M(c, { roughness: .25 })); H.head.visible = false; H.wreck.visible = true; H.dead = true; goal.f = 46; flash.position.copy(h).add(new T.Vector3(0, .2, .3)); run(700, t => { flash.intensity = 90 * (1 - t) ** 2; }, { ease: 'lin' }); shake(.3); if (D.still) return; const f = new T.Vector3(Math.sin(H.yaw), 0, Math.cos(H.yaw));
      for (let n = 0; n < 75; n++) { const r = rnd(.02, .085), m = add(S, n % 4 ? sph(.06) : box(.1, .1, .03), g[n % 3], h.toArray(), r / .06); tmp.push(m); const v = new T.Vector3(rnd(-1, 1), rnd(-.3, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(1, 4.6)).addScaledVector(f, rnd(0, 2.2)), w = rnd(-9, 9); let last = 0; run(2300, t => { const dt = (t - last) * 2.3; last = t; v.y -= 8.5 * dt; m.position.addScaledVector(v, dt); m.rotation.x += w * dt; m.rotation.z += w * dt; const on = (m.position.x / rx) ** 2 + (m.position.z / rz) ** 2 < 1; if (on && m.position.y < .03 && v.y < 0) { m.position.y = .03; v.set(v.x * .35, -v.y * .2, v.z * .35); m.scale.y *= .8; } if (t > .85) m.scale.multiplyScalar(.9); }, { ease: 'lin', done: () => free(m) }); }
      for (let n = 0; n < 16; n++) { const m = new T.Mesh(sph(.12), new T.MeshStandardMaterial({ color: '#3a3440', transparent: true, opacity: .6, roughness: 1, depthWrite: false })); S.add(m); tmp.push(m); const v = new T.Vector3(rnd(-.5, .5), rnd(.3, 1.1), rnd(-.5, .5)); run(rnd(1200, 2400), t => { m.position.copy(h).addScaledVector(v, EASE.out(t) * 1.2); m.scale.setScalar(.7 + t * 2.4); m.material.opacity = .55 * (1 - t); }, { ease: 'lin', done: () => free(m) }); }
      at(850, () => { const s = new T.Group(), wm = new T.MeshStandardMaterial({ color: '#eaf4ff', emissive: '#9fc8ff', emissiveIntensity: .5, transparent: true, opacity: .8, depthWrite: false }); add(s, G('ghost', () => { const q = new T.LatheGeometry(new T.SplineCurve([[0, -.62], [.03, -.55], [.1, -.38], [.19, -.2], [.25, 0], [.27, .14], [.23, .28], [.13, .37], [0, .4]].map(p => new T.Vector2(...p))).getPoints(44).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 32), z = q.attributes.position; for (let i = 0; i < z.count; i++) if (z.getY(i) < 0) z.setX(i, z.getX(i) + Math.sin(z.getY(i) * 9) * .09); q.computeVertexNormals(); return q; }), wm); add(s, tor(.17, .022), M('#ffe9a8', { emissive: '#ffcf5a', emissiveIntensity: 1 }), [0, .48, 0], 1, [1.35, 0, 0]); for (const x of [-.09, .09]) for (const q of [-1, 1]) add(s, box(.09, .02, .01), K, [x, .13, .24], 1, [0, 0, q * .78]); s.rotation.y = H.yaw; S.add(s); tmp.push(s); run(3000, t => { s.position.set(h.x + Math.sin(t * 9) * .12, h.y - .15 + t * 2.1, h.z); s.scale.setScalar(.4 + Math.min(1, t * 5) * .6); wm.opacity = .8 * (1 - t ** 3); if (mode === 'face') { goal.l.y = h.y + t * .5; } }, { ease: 'lin', done: () => free(s) }); }); },
    safe(i) { const H = P[i]; H.head.rotation.set(0, 0, 0); H.head.scale.setScalar(1); setMood(H, 'taunt'); close(i, { cut: false }); hop(H, .2, 2); H.fan.visible = false; },
    emote(i, m) { const H = P[i]; if (!H || H.dead) return; setMood(H, m); clearTimeout(emo[i]); emo[i] = setTimeout(() => { if (!H.dead && H.mood === m) setMood(H, ''); }, 2300); },
  };
  const hop = (H, h, n = 1) => run(330 * n, t => { H.head.position.y = .8 + Math.abs(Math.sin(t * Math.PI * n)) * h; }, { ease: 'lin' }), shake = p => { shakeP = Math.max(shakeP, p); };

  /* ---- 毎コマ ---- */
  let last = 0, t0 = 0, slow = 0, count = 0, dpr = Math.min(2, devicePixelRatio || 1), busy = true;
  function size(a) { W0 = innerWidth; H0 = innerHeight; area = a; if (innerWidth * innerHeight > 1.6e6) dpr = Math.min(dpr, 1.25); R.setPixelRatio(dpr); R.setSize(W0, H0, false); cam.aspect = W0 / H0; cam.setViewOffset(W0, H0, W0 / 2 - a.x - a.w / 2, H0 / 2 - a.y - a.h / 2, W0, H0); cam.updateProjectionMatrix(); if (V) { place(); shot({ cut: true }); } }
  function frame(ts) {
    requestAnimationFrame(frame); if (!V || document.hidden || !busy) { last = ts; return; } const ms = Math.min(100, ts - last), dt = ms / 1000; last = ts; t0 += dt;
    if (ms > 30) slow++; if (++count === 90) { if (slow > 55) { if (dpr > 1) { dpr = Math.max(1, dpr - .5); R.setPixelRatio(dpr); R.setSize(W0, H0, false); } else if (lamp.castShadow) lamp.castShadow = false; } slow = count = 0; } // 重い端末では、細かさ、影の順に落とす
    for (const q of [...tw]) { q.t += ms; if (q.t < 0) continue; const t = Math.min(1, q.t / q.ms); q.f(q.e(t), t); if (t >= 1) { tw.splice(tw.indexOf(q), 1); q.done?.(); } }
    if (V.phase === 'reveal') for (const m of pile) m.visible = mode !== 'face';
    farSign.visible = mode !== 'home' || area.w > area.h; const on = V.phase === 'play' ? V.turn : -1;
    P.forEach((H, i) => {
      H.g.visible = !(i === V.me && (mode === 'home' || mode === 'cups' || mode === 'table')); if (H.dead) { H.g.position.y = -.05; return; } const t = t0 + H.ph, m = MOVE[H.mood], k = D.still ? 0 : 1; H.g.position.y = 0;
      H.body.scale.y = 1 + Math.sin(t * 1.7) * .012 * k; H.g.rotation.x = 0; H.g.rotation.y = H.yaw + (on === i ? Math.sin(t * 2.2) * .05 * k : 0); H.head.position.z = .02 + (H.lean || 0) * .8; H.fan.position.z = .52 + (H.lean || 0) * .8; H.fan.visible = mode !== 'face' && mode !== 'win';
      if (mode !== 'face' || H.mood !== 'fear') { H.head.rotation.x = (Math.sin(t * 1.1) * .035 + (m === 'nod' ? .22 + Math.sin(t * 2) * .14 : 0)) * k + (H.lean || 0) * .5; H.head.rotation.z = (Math.sin(t * .8) * .04 + (m === 'sway' ? Math.sin(t * 4) * .25 : 0)) * k; }
      if (k) { const b = H.head.position; b.x = m === 'shake' ? Math.sin(t * 55) * .012 : 0; if (m === 'hop') b.y = .8 + Math.abs(Math.sin(t * 8)) * .06; else if (m === 'beat') H.head.scale.setScalar(Math.max(H.head.scale.x, 1)), b.y = .8 + Math.max(0, Math.sin(t * 9)) * .025; }
      const blink = k && (t % 4.3) < .13; for (const e of H.eyes) { const g = blink && e.lidT < 0 ? 1.3 : e.lidT; e.lid.rotation.x += (g - e.lid.rotation.x) * Math.min(1, dt * 22); const [a, b] = e.to || [Math.sin(t * .7) * .1, Math.sin(t * .53) * .28]; e.look.rotation.x += (a - e.look.rotation.x) * Math.min(1, dt * 9); e.look.rotation.y += (b - e.look.rotation.y) * Math.min(1, dt * 9); if (e.tear.visible) { const q = (t * 1.4) % 1; e.tear.position.y = -e.r * (.9 + q * 1.3); } }
      if (H.tongue?.visible) H.tongue.rotation.z = Math.sin(t * 12) * .25 * k; if (H.jaw) H.jaw.position.y += ((m === 'hop' ? -.2 - Math.abs(Math.sin(t * 9)) * .12 : H.jawT) - H.jaw.position.y) * .3;
    });
    neonM.opacity = D.still ? 1 : .86 + .14 * Math.sin(t0 * 2.3) * (Math.sin(t0 * 31) > .97 ? -4 : 1); lamp.intensity = 95 * (D.still ? 1 : 1 + Math.sin(t0 * 1.3) * .03);
    if (orbit) { const a = orbit.a + Math.sin(t0 * .45) * .55, d = orbit.d; goal.p.set(orbit.h.x + Math.sin(a) * d, orbit.h.y + .35, orbit.h.z + Math.cos(a) * d); goal.l.copy(orbit.h); goal.f = 40; speed = 2.5; }
    const q = 1 - Math.exp(-dt * speed); now.p.lerp(goal.p, q); now.l.lerp(goal.l, q); now.f = lerp(now.f, goal.f, 1 - Math.exp(-dt * 6)); lens(now.p, now.l, now.f);
    if (shakeP > .001) { cam.position.x += rnd(-1, 1) * shakeP * .35; cam.position.y += rnd(-1, 1) * shakeP * .35; cam.updateMatrixWorld(); shakeP *= Math.exp(-dt * 6); }
    R.render(S, cam); api.onframe?.(mode);
  }
  const api = { sync, size, E, setMood: (i, m) => setMood(P[i], m), at: v => px(new T.Vector3(...v)),
    head(i) { if (!P[i]) return null; const h = headAt(i, .8), a = px(h), s = Math.abs(px(h.clone().add(new T.Vector3(0, .45, 0))).y - a.y) * 2; return { left: a.x - s / 2, top: a.y - s / 2, width: s, height: s }; },
    label(i) { const H = P[i]; return px(new T.Vector3(H.g.position.x, H.dead ? .78 : 1.42, H.g.position.z)); },
    cups: i => cups[i].map(c => { const a = px(c.home.clone().add(new T.Vector3(0, .07, 0))), b = px(c.home.clone().add(new T.Vector3(.1, .07, 0))); return { x: a.x, y: a.y, r: Math.abs(b.x - a.x) }; }),
    cards: () => pile.map((m, i) => { const a = px(m.position), b = px(m.position.clone().add(new T.Vector3(.15, 0, 0))), w = Math.abs(b.x - a.x) * 2; return { left: a.x - w / 2, top: a.y - w * .7, width: w, height: w * 1.4 }; }),
    shake, idle: b => { busy = !b; }, get mode() { return mode; }, debug: { get P() { return P; }, close, aim, setMood } };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); api.onlost?.(); });
  requestAnimationFrame(frame); return api;
};

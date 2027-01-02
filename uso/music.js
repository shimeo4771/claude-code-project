/* SHORT FUSE：火薬庫のBGM。音源は使わず、短調のジャズをその場で演奏する（ベース、ブラシ、ピアノ、ビブラフォン）。
   Music(ac) → { on(真偽), mood('play'|'duel'|'tense'|'sip'|'end'), pump(時刻), duck(秒) } */
window.Music = ac => {
  const BEAT = 60 / 74, SW = .64, hz = m => 440 * 2 ** ((m - 69) / 12), rnd = n => Math.floor(Math.random() * n), chance = p => Math.random() < p;
  // [根音, 和音の音] ハ短調の8小節をくり返し、後半はときどき別の進行になる
  const A = [[36, [51, 55, 58, 62]], [36, [51, 55, 57, 62]], [41, [51, 56, 60, 63]], [36, [51, 55, 58, 62]], [44, [54, 58, 60, 63]], [43, [53, 56, 59, 63]], [36, [51, 55, 57, 62]], [43, [53, 56, 59, 61]]];
  const B = [[41, [51, 56, 60, 63]], [46, [50, 56, 60, 62]], [39, [50, 55, 58, 62]], [44, [51, 55, 60, 63]], [38, [48, 53, 56, 60]], [43, [53, 56, 59, 63]], [36, [51, 55, 57, 62]], [43, [53, 56, 59, 61]]];
  const SCALE = [60, 63, 65, 66, 67, 70, 72, 75, 77, 79];
  const out = ac.createGain(), lp = ac.createBiquadFilter(), comp = ac.createDynamicsCompressor(), band = ac.createGain(), low = ac.createGain(); out.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 1900; band.connect(lp).connect(comp).connect(out).connect(low).connect(ac.destination);
  const echo = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(); echo.delayTime.value = BEAT * SW; fb.gain.value = .3; wet.gain.value = .28; echo.connect(fb).connect(echo); echo.connect(wet).connect(band);
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  function env(t, a, g, d, to = band) { const v = ac.createGain(); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0001, t + a + d); v.connect(to); return v; }
  function osc(t, f, type, d, to, det = 0) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(t + d); return o; }
  function bass(t, m, g = .5) { const v = env(t, .008, g, BEAT * 1.05), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + .3); f.connect(v); osc(t, hz(m), 'triangle', BEAT * 1.3, f); osc(t, hz(m + 12), 'sawtooth', .25, env(t, .004, .05, .12, f)); }
  function brush(t, g, f, d) { const s = ac.createBufferSource(), q = ac.createBiquadFilter(); s.buffer = noise; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = .7; s.connect(q).connect(env(t, .006, g, d)); s.start(t, Math.random() * .5); s.stop(t + d + .05); }
  function piano(t, notes, g) { for (const [i, m] of notes.entries()) { const v = env(t + i * .012, .005, g, 1.1); osc(t + i * .012, hz(m), 'triangle', 1.3, v, rnd(7) - 3); osc(t + i * .012, hz(m) * 2.001, 'sine', .6, env(t + i * .012, .004, g * .35, .4)); } }
  function vibes(t, m, g, d = 1.6) { const v = env(t, .004, g, d), tr = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); tr.gain.value = .75; l.frequency.value = 5.2; lg.gain.value = .25; l.connect(lg).connect(tr.gain); l.start(t); l.stop(t + d + .1); tr.connect(v); v.connect(echo); osc(t, hz(m), 'sine', d + .1, tr); osc(t, hz(m) * 4, 'sine', .3, env(t, .002, g * .25, .18)); }
  /* 一騎打ち：心臓のような太鼓、刻みつづける低音、震える弦。少し速い */
  function drum(t, g) { const v = env(t, .003, g, .22), o = osc(t, 95, 'sine', .3, v); o.frequency.exponentialRampToValueAtTime(38, t + .16); }
  function strings(t, notes, g, d) { const f = ac.createBiquadFilter(), v = ac.createGain(), tr = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1700, t + d); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + d * .8); v.gain.linearRampToValueAtTime(.0001, t + d + .15); tr.gain.value = .6; l.frequency.value = 11; lg.gain.value = .4; l.connect(lg).connect(tr.gain); l.start(t); l.stop(t + d + .2); f.connect(tr).connect(v).connect(band); for (const m of notes) for (const c of [-7, 7]) osc(t, hz(m), 'sawtooth', d + .2, f, c); }
  const LOW = [36, 36, 44, 43], HIGH = [[60, 63, 67], [60, 63, 68], [60, 63, 68], [59, 62, 67]], LEN = .84;
  function duelStep(t) {
    const b = beat % 4, q = (beat >> 2) % 4, half = BEAT * LEN / 2; drum(t, .5); drum(t + half * .55, .26); bass(t, LOW[q], .42); bass(t + half, LOW[q] + (b === 3 ? 1 : 0), .3);
    brush(t, .05, 6000, .04); brush(t + half, .09, 4200, .05); if (b === 2) brush(t, .2, 1900, .14);
    if (b === 0) { strings(t, HIGH[q], .05, BEAT * LEN * 3.9); piano(t, [LOW[q] + 12, ...HIGH[q]], .07); } if (q === 3 && b > 1) piano(t + half, [71 + b, 74 + b], .05); if (b === 1 && chance(.5)) vibes(t + half, [75, 79, 74, 78][rnd(4)], .07, 2);
  }
  let beat = 0, next = 0, song = A, mode = 'play', playing = false, timer = 0, note = 4, rest = 2;
  function step(t) {
    const b = beat % 4, bar = (beat >> 2) % 8, [root, ch] = song[bar], after = song[(bar + 1) % 8][0], calm = mode === 'tense' || mode === 'sip';
    if (mode === 'duel') duelStep(t); else if (!calm) {
      if (b === 0) strings(t, [root + 12, root + 19, root + (chance(.3) ? 25 : 24)], .022, BEAT * 3.9); // うしろで鳴りつづける、にごった弦
      bass(t, b === 0 ? root : b === 3 ? after + (chance(.5) ? 1 : -1) : root + [0, 3, 7, 10][1 + rnd(3)] - (chance(.3) ? 12 * (root > 41) : 0)); if (b === 3 && chance(.25)) bass(t + BEAT * SW, after + 2, .25);
      brush(t, .07, 5200, .16); if (b % 2) { brush(t, .16, 2600, .12); brush(t + BEAT * SW, .05, 6200, .07); }
      if (b === 0 ? chance(.55) : chance(.18)) piano(t + (chance(.6) ? BEAT * SW : 0), ch, .055);
      if (rest > 0) { if (b === 0) rest--; } else { for (const o of chance(.55) ? [0, SW] : [chance(.5) ? 0 : SW]) if (chance(.7)) { note = Math.max(0, Math.min(SCALE.length - 1, note + rnd(5) - 2)); vibes(t + o * BEAT, SCALE[note], .1); } if (b === 3 && chance(.45)) rest = 1 + rnd(3); }
    } else { // 爆弾を選ぶあいだ：低い音と、時計のような刻みだけが残る
      if (b === 0) { bass(t, 36, .5); if (mode === 'tense' && chance(.6)) vibes(t + BEAT * 2, [66, 61, 73][rnd(3)], .05, 2.4); } if (b === 2) bass(t, 37, .28); brush(t, .05, b % 2 ? 4200 : 3000, .03);
    }
    if (chance(.045)) for (let k = 0, n = 2 + rnd(5); k < n; k++) brush(t + k * (.05 + Math.random() * .09), .03 + Math.random() * .05, 1400 + rnd(2600), .03); // 古い受信機のような、ざらつき
    if (++beat % 32 === 0) song = song === A && chance(.6) ? B : A;
  }
  const pump = until => { while (next < until) { if (next < ac.currentTime) next = ac.currentTime + .05; step(next); next += mode === 'duel' ? BEAT * LEN : BEAT; } };
  const level = () => { const t = ac.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(playing ? { play: .55, duel: .62, tense: .6, sip: .3, end: .6 }[mode] : 0, t, .25); lp.frequency.cancelScheduledValues(t); lp.frequency.setTargetAtTime({ play: 1900, duel: 2600, tense: 900, sip: 420, end: 1900 }[mode], t, .3); };
  /* 効果音が鳴るあいだだけ曲を小さくする */
  const duck = d => { const t = ac.currentTime; low.gain.cancelScheduledValues(t); low.gain.setTargetAtTime(.35, t, .03); low.gain.setTargetAtTime(1, t + d, .25); };
  return { pump, duck, on(x) { if (x === playing) return; playing = x; level(); clearInterval(timer); if (x) { next = ac.currentTime + .1; timer = setInterval(() => { if (ac.state === 'running') pump(ac.currentTime + .7); }, 80); } }, mood(m) { if (m !== mode) { mode = m; level(); } } };
};

// data/*.json から 参考書・問題・解答 のPDFを作る
// FONT_DIR=<BIZ UDPGothicの.ttfがあるフォルダ> node build.js [出力先] [u1,u2 など一部だけ]
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const out = path.resolve(process.argv[2] || __dirname), only = process.argv[3] && process.argv[3].split(',');
const F = path.resolve(process.env.FONT_DIR || '.'), rd = n => { const f = path.join(__dirname, 'data', n + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const units = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'].map((k, i) => ({ k, n: i + 1, d: rd(k) })).filter(u => u.d && (!only || only.includes(u.k)));
const test = (!only || only.includes('test')) && rd('test');
// 記法: {3/4} 分数, {1 3/4} 帯分数, **太字**, 改行
const m = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/\{(?:([^{}\/ ]+) )?([^{}\/]+)\/([^{}\/]+)\}/g, (_, w, a, b) => `<span class="fr">${w ? `<span class="w">${w}</span>` : ''}<span class="f"><span>${a}</span><span>${b}</span></span></span>`)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
const fig = s => s ? `<div class="fig">${s}</div>` : '';
const sp = { s: 1, m: 1.6, l: 2.4 };
const qs = (items, from, pts) => {
  const rows = []; let r = [];
  for (const [i, x] of items.entries()) { const c = `<div class="q${x.wide ? ' wide' : ''}"><span class="no">${from + i}</span><div class="qb"><div>${m(x.q)}</div>${fig(x.fig)}</div><div class="an">答え<span></span></div></div>`;
    if (x.wide) { if (r.length) rows.push(r), r = []; rows.push([{ c, w: sp[x.space] || 1 }]); } else { r.push({ c, w: sp[x.space] || 1 }); if (r.length === 2) rows.push(r), r = []; } }
  if (r.length) rows.push(r);
  return rows.map(r => `<div class="row" style="flex:${Math.max(...r.map(x => x.w))} 0 auto">${r.map(x => x.c).join('')}</div>`).join('');
};
const sheet = (no, title, sub, hint, full, body) => `<section class="sh"><header><div class="h1"><i>${no}</i>${title}<small>${sub}</small></div><div class="nm">1年　　組　　番　氏名<u></u><em>／${full}</em></div>${hint ? `<p class="hint">${hint}</p>` : ''}</header><div class="rows">${body}</div></section>`;
const mondai = () => (only ? '' : cover()) + units.map(u => sheet(`第${u.n}回`, u.d.title, '基本', `わからないときは、参考書の「${u.n}　${u.d.title}」を読んでから取り組もう。`, u.d.basic.length + '問', qs(u.d.basic, 1)) + sheet(`第${u.n}回`, u.d.title, '練習', '式も書いて残そう。', u.d.practice.length + '問', qs(u.d.practice, u.d.basic.length + 1))).join('')
  + (test ? test.pages.map((p, i) => sheet('まとめテスト', `その${i + 1}`, '', `各4点。${i ? '' : '目標時間は全部で50分。'}`, p.length * 4 + '点', qs(p, i ? test.pages.slice(0, i).flat().length + 1 : 1))).join('') : '');
const cover = () => `<section class="sh cv"><h1>小学校の算数　総復習</h1><p class="c">中学1年生　4月　数学の準備</p><p class="r">1年　　　組　　　番　氏名　　　　　　　　　　　　　</p><p>中学校の数学は、小学校の算数の続きです。1回に1単元ずつ、「参考書を読む → 基本 → 練習 → 丸つけ」の順に進めましょう。まちがえた問題は、参考書にもどって確かめてから解き直します。</p><table><tr><th>回</th><th>内容</th><th>日付</th><th>基本</th><th>練習</th><th>解き直す問題</th></tr>${units.map(u => `<tr><td>第${u.n}回</td><td class="l">${u.d.title}</td><td>／</td><td>　　／${u.d.basic.length}</td><td>　　／${u.d.practice.length}</td><td></td></tr>`).join('')}<tr><td>まとめ</td><td class="l">まとめテスト</td><td>／</td><td colspan="2">　　　／100点</td><td></td></tr></table></section>`;
const ansItem = (x, n, ref) => `<div class="a"><span class="no">${n}</span><div><div class="av">${m(x.answer)}${ref ? `<small>→ 第${x.unit}回</small>` : ''}</div>${(x.steps || []).map(s => `<div class="st">${m(s)}</div>`).join('')}</div></div>`;
const kaitou = () => units.map(u => `<section class="fl"><h2><i>第${u.n}回</i>${u.d.title}</h2><h3>基本</h3><div class="cols">${u.d.basic.map((x, i) => ansItem(x, i + 1)).join('')}</div><h3>練習</h3><div class="cols">${u.d.practice.map((x, i) => ansItem(x, u.d.basic.length + i + 1)).join('')}</div></section>`).join('')
  + (test ? `<section class="fl"><h2><i>まとめテスト</i>各4点</h2><p class="lead">「→ 第○回」は、まちがえたときに復習する単元です。</p><div class="cols">${test.pages.flat().map((x, i) => ansItem(x, i + 1, 1)).join('')}</div></section>` : '');
const sanko = () => (only ? '' : `<section class="fl toc"><h1>小学校の算数　参考書</h1><p class="c">中学1年生の数学につながる8つの単元の要点まとめ</p><p class="lead">各単元は「ポイント → 例題 → よくあるまちがい → 中学ではこうなる」の順に並んでいます。問題プリントでこまったら、同じ番号の単元を開きましょう。</p><table><tr><th></th><th>単元</th><th>ここで確かめること</th></tr>${units.map(u => `<tr><td class="bn">${u.n}</td><td class="l"><b>${u.d.title}</b></td><td class="l">${m(u.d.goal)}</td></tr>`).join('')}</table></section>`)
  + units.map(u => `<section class="fl"><h2><i>${u.n}</i>${u.d.title}</h2><p class="lead">${m(u.d.goal)}</p>${u.d.points.map(p => `<div class="pt${p.fig ? ' hf' : ''}"><div><h4>${m(p.heading)}</h4><p>${m(p.body)}</p></div>${fig(p.fig)}</div>`).join('')}<h3>例題</h3>${u.d.examples.map((e, i) => `<div class="ex"><div class="eq"><b>例題${i + 1}</b><div>${m(e.q)}</div></div><div class="eb"><div>${e.steps.map(s => `<div class="st">${m(s)}</div>`).join('')}<div class="ea"><b>答え</b>　${m(e.answer)}</div></div>${fig(e.fig)}</div></div>`).join('')}<div class="mk"><h3>よくあるまちがい</h3><table><tr><th>まちがい</th><th>正しくは</th><th>なぜ</th></tr>${u.d.mistakes.map(x => `<tr><td>${m(x.wrong)}</td><td><b>${m(x.right)}</b></td><td>${m(x.why)}</td></tr>`).join('')}</table></div><div class="br"><b>中学ではこうなる</b><p>${m(u.d.bridge)}</p></div></section>`).join('');
const css = `@font-face{font-family:U;font-weight:400;src:url(file://${F}/BIZUDPGothic-Regular.ttf)}@font-face{font-family:U;font-weight:700;src:url(file://${F}/BIZUDPGothic-Bold.ttf)}
@page{size:A4;margin:0}@page flow{size:A4;margin:14mm 15mm 15mm;@bottom-center{content:counter(page);font:10pt U}}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:U;color:#1a1a1a;font-size:11pt;line-height:1.65;--b:#14588f;--p:#e9f1f8}i,em,u{font-style:normal;text-decoration:none}
.fr{display:inline-flex;align-items:center;vertical-align:middle;margin:0 .12em}.fr .w{margin-right:.1em}.f{display:inline-flex;flex-direction:column;text-align:center;line-height:1.15;font-size:.95em}.f span:first-child{border-bottom:.3mm solid currentColor;padding:0 .2em .08em}.f span:last-child{padding:.1em .2em 0}
.fig svg{display:block;max-width:100%;height:auto;font-family:U}
.sh{width:210mm;height:296.5mm;padding:12mm 14mm 11mm;display:flex;flex-direction:column;break-after:page;overflow:hidden}.sh:last-child{break-after:auto}
.sh header{border-bottom:.5mm solid var(--b);padding-bottom:2mm}.h1{font-size:16pt;font-weight:700}.h1 i{color:var(--b);margin-right:4mm;font-size:13pt}.h1 small{font-size:11pt;border:.3mm solid var(--b);color:var(--b);padding:.5mm 3mm;border-radius:1mm;margin-left:4mm;vertical-align:middle}.h1 small:empty{display:none}
.nm{display:flex;align-items:flex-end;font-size:11pt;margin-top:1mm}.nm u{flex:1}.nm em{border:.3mm solid #333;padding:0 3mm 0 16mm;font-size:12pt}.hint{font-size:9.5pt;color:#444;margin-top:1mm}
.rows{flex:1;min-height:0;display:flex;flex-direction:column}.row{display:flex;gap:8mm;border-bottom:.15mm solid #bbb;padding:2.5mm 0 1.5mm}.row:last-child{border:0}.q{flex:1 1 0;min-width:0;display:grid;grid-template:1fr auto/8mm 1fr;line-height:1.55}.q.wide{flex:1}.no{font-weight:700;color:var(--b)}.an{grid-column:2;justify-self:end;font-size:9.5pt;display:flex;align-items:flex-end;min-height:8mm}.an span{display:block;width:62mm;border-bottom:.25mm solid #333;margin-left:2mm}.q.wide .an span{width:110mm}.q .fig{margin:1.5mm 0}.q.wide .qb:has(.fig){display:flex;gap:8mm;justify-content:space-between}
.cv h1,.toc h1{text-align:center;font-size:24pt;margin:6mm 0 2mm}.c{text-align:center;font-size:12pt}.cv .r{text-align:right;margin:8mm 0}table{width:100%;border-collapse:collapse;margin-top:3mm}.cv td,.cv th,.toc td,.toc th{border:.25mm solid #666;height:13mm;text-align:center;padding:1mm 3mm}.cv th,.toc th{height:9mm;background:var(--p)}td.l{text-align:left!important}.cv th:last-child{width:42mm}.toc .bn{font-size:16pt;font-weight:700;color:var(--b);width:14mm}.toc td:nth-child(2){width:62mm}
.fl{page:flow;break-after:page}.fl:last-child{break-after:auto}h2{font-size:18pt;border-bottom:.7mm solid var(--b);padding-bottom:1mm;line-height:1.4}h2 i{color:var(--b);margin-right:4mm}.lead{margin:2mm 0 3mm}h3{font-size:12.5pt;color:var(--b);margin:4mm 0 1.5mm;break-after:avoid}
.pt{break-inside:avoid;background:var(--p);padding:2.5mm 4mm;margin-bottom:2.5mm;display:flex;gap:6mm;align-items:center;justify-content:space-between}.pt>div:first-child{flex:1;min-width:0}.pt h4{font-size:11.5pt}.pt .fig,.ex .fig{flex:none;max-width:82mm;background:#fff}.pt .fig{padding:1.5mm}
.ex{break-inside:avoid;border:.25mm solid #999;margin-bottom:3mm}.eq{display:flex;gap:4mm;padding:2mm 4mm;border-bottom:.2mm solid #999}.eq>b{color:var(--b);white-space:nowrap}.eb{display:flex;gap:6mm;padding:2mm 4mm;justify-content:space-between;align-items:center}.eb>div:first-child{flex:1;min-width:0}.ea b{color:#c0341d}
.mk{break-inside:avoid}.mk td,.mk th{border:.2mm solid #999;padding:1.2mm 2.5mm;text-align:left;font-size:10pt;vertical-align:middle}.mk th{background:#f3f3f3}.mk td:last-child{width:45%}.br{break-inside:avoid;border:.4mm solid var(--b);padding:2.5mm 4mm;margin-top:4mm}.br b{color:var(--b)}
.st:has(.fr),.ea:has(.fr){margin:.7mm 0}.a .st:has(.fr),.av:has(.fr){margin:1.2mm 0}
.cols{columns:2;column-gap:9mm}.a{break-inside:avoid;display:grid;grid-template-columns:8mm 1fr;padding:1mm 0;border-bottom:.15mm solid #ccc;font-size:10pt;line-height:1.55}.av{color:#c0341d;font-weight:700;font-size:11pt}.av small{color:#444;font-weight:400;margin-left:3mm}`;
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 794, height: 1123 } });
  for (const [name, f] of [['算数総復習_参考書', sanko], ['算数総復習_問題', mondai], ['算数総復習_解答', kaitou]]) {
    const t = path.join(out, name + '.tmp.html'); fs.writeFileSync(t, `<!doctype html><html lang="ja"><meta charset="utf-8"><title>${name}</title><style>${css}</style><body>${f()}</body></html>`);
    await pg.goto('file://' + t); await pg.evaluate(() => document.fonts.ready);
    const bad = await pg.evaluate(() => { const r = []; for (const s of document.querySelectorAll('.sh')) { const e = s.querySelector('.rows'); if (e && e.scrollHeight > e.clientHeight + 1) r.push('縦あふれ ' + Math.round(e.scrollHeight - e.clientHeight) + 'px: ' + s.querySelector('.h1').innerText); } for (const q of document.querySelectorAll('.qb,.a>div,.eb>div,.pt>div,td')) if (q.scrollWidth > q.clientWidth + 2 && !q.matches('.fig')) r.push('横あふれ: ' + q.innerText.slice(0, 30)); for (const s of document.querySelectorAll('svg')) { const v = s.getBoundingClientRect(); for (const e of s.querySelectorAll('text')) { const k = e.getBoundingClientRect(); if (k.left < v.left - 1 || k.right > v.right + 1 || k.top < v.top - 2 || k.bottom > v.bottom + 2) r.push('図の文字はみ出し: ' + e.textContent); } } return r; });
    console.log(name, bad.length ? bad : 'OK');
    await pg.pdf({ path: path.join(out, name + '.pdf'), preferCSSPageSize: true, printBackground: true }); fs.unlinkSync(t);
  }
  await b.close();
})();

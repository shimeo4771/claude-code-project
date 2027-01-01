// content.json から問題・解答のPDFを作る: KLEE_DIR=<Klee Oneの.ttfがあるフォルダ> node build.js
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'content.json'), 'utf8'));
const F = path.resolve(process.env.KLEE_DIR || '.');
const N = n => n <= 10 ? '〇一二三四五六七八九十'[n] : n < 20 ? '十' + '一二三四五六七八九'[n - 11] : '二十';
const K = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩','⑪','⑫','⑬','⑭','⑮','⑯','⑰','⑱','⑲','⑳'];
const boxes = (w, yomi, ans) => `<span class="bx"><span class="cells">${[...w].map(c => `<i>${ans ? c : ''}</i>`).join('')}</span>${yomi ? `<span class="yo">${yomi}</span>` : ''}</span>`;
const blank = (t, ans, cls = '') => `<span class="ans ${cls}"><b>（</b><em>${ans ? t : ''}</em><b>）</b></span>`;
const R = {
  read: (x, a) => `<span class="t w">${x.before}<u>${x.kanji}</u>${x.after}</span>${blank(x.yomi, a)}`,
  write: (x, a) => `<span class="t">${x.before}${boxes(x.kanji, x.yomi, a)}${x.after}</span>`,
  okuri: (x, a) => `<span class="t w">${x.before}<u>${x.yomi}</u>${x.after}</span>${blank(x.kanji, a, 'big')}`,
  yoji: (x, a) => `<span class="yj">${[...x.word].map((c, i) => x.blank.includes(i) ? `<i>${a ? `<em>${c}</em>` : ''}</i>` : `<s>${c}</s>`).join('')}</span><span class="mean">${x.meaning}</span>`,
  taigi: (x, a) => `<span class="tg">${x.word}<b class="arr">⇔</b>${boxes(x.answer, x.yomi, a)}</span>`,
};
const sec = (s, a) => `<div class="ins" >${s.mark ? `<b>${s.mark}</b>　` : ''}${s.ins}</div>` + s.items.map((x, i) => `<div class="q"><span class="no">${K[i + (s.from || 0)]}</span>${R[s.type](x, a)}</div>`).join('');
const page = (p, a) => `<section class="pg"><header><span class="ti"><small>${p.no}</small>${p.title.replace(/[1-6]/g, d => N(+d))}</span><span class="nm">${a ? '<strong>解答</strong>' + p.tiers.flat().flatMap(s => s.items.map((x, i) => x.alt ? `<span class="alt">${s.mark}の${K[i]}は「${x.alt}」も正解</span>` : '')).join('') : `一年　　組　　番　氏名<span class="ln"></span>`}<span class="sc">${a ? '' : '　'}／${p.full}</span></span></header><main>${p.tiers.map(t => `<div class="tier">${t.map(s => sec(s, a)).join('')}</div>`).join('')}</main></section>`;
const rd = '――線の漢字の読みを書きましょう。', wr = '□に合う漢字を書きましょう。';
const pages = D.rounds.map((r, i) => ({ no: `第${N(i + 1)}回`, title: r.title, full: '三十', tiers: [[{ mark: '一', ins: rd, type: 'read', items: r.read }], [{ mark: '二', ins: wr, type: 'write', items: r.write }]] }));
const S = D.special, n = pages.length;
pages.push({ no: `第${N(n + 1)}回`, title: '同じ読みの漢字', full: '二十', tiers: [[{ mark: '一', ins: '意味に合う同音異義語を書きましょう。', type: 'write', items: S.douon }], [{ mark: '二', ins: '意味に合う同訓異字を書きましょう。', type: 'write', items: S.doukun }]] });
pages.push({ no: `第${N(n + 2)}回`, title: '送りがな・熟語', full: '二十六', tiers: [[{ mark: '一', ins: '――線を漢字と送りがなに直しましょう。', type: 'okuri', items: S.okuri }], [{ mark: '二', ins: '意味に合う四字熟語を完成させましょう。', type: 'yoji', items: S.yoji }, { mark: '三', ins: '対義語を書きましょう。', type: 'taigi', items: S.taigi }]] });
pages.push({ no: 'まとめテスト', title: 'その一', full: '六十', tiers: [[{ mark: '一', ins: rd + '（各二点）', type: 'read', items: S.test_read }], [{ mark: '二', ins: '漢字と送りがなに直しましょう。（各二点）', type: 'okuri', items: S.test_okuri }, { mark: '三', ins: '対義語を漢字で書きましょう。（各二点）', type: 'taigi', items: S.test_taigi }]] });
pages.push({ no: 'まとめテスト', title: 'その二', full: '四十', tiers: [[{ mark: '四', ins: wr + '（各二点）', type: 'write', items: S.test_write.slice(0, 10) }], [{ mark: '四', ins: '（続き）', type: 'write', items: S.test_write.slice(10), from: 10 }]] });
const rows = pages.slice(0, n + 2).map((p, i) => `<tr><td>第${i + 1}回</td><td class="l">${p.title}</td><td>／</td><td class="r">／ ${i < n ? 30 : i === n ? 20 : 26}</td><td></td></tr>`).join('') + `<tr><td>まとめ</td><td class="l">まとめテスト（その一・その二）</td><td>／</td><td class="r">／ 100</td><td></td></tr>`;
const cover = `<section class="pg cov"><h1>小学校の漢字 総復習</h1><p class="sub">中学一年生　四月　国語</p><p class="name">一年　　　組　　　番　　氏名</p><p>小学校で習った漢字は全部で1026字。中学校のすべての教科の土台になります。下の順に取り組み、点数を記録しましょう。まちがえた漢字は、右のらんに書いて練習します。</p><table><thead><tr><th>回</th><th>内容</th><th>日付</th><th>点数</th><th>まちがえた漢字</th></tr></thead><tbody>${rows}</tbody></table></section>`;
const css = `@font-face{font-family:Klee;font-weight:400;src:url(file://${F}/KleeOne-Regular.ttf)}@font-face{font-family:Klee;font-weight:600;src:url(file://${F}/KleeOne-SemiBold.ttf)}
@page{size:A4 landscape;margin:0}*{box-sizing:border-box;margin:0;padding:0}body{font-family:Klee;color:#111;font-size:12pt}
i,em,u,s{font-style:normal;text-decoration:none}
.pg{width:297mm;height:209.5mm;padding:9mm 10mm;break-after:page;display:flex;flex-direction:row-reverse;gap:3mm;overflow:hidden}.pg:last-child{break-after:auto}
header{white-space:nowrap;writing-mode:vertical-rl;width:13mm;display:flex;justify-content:space-between;align-items:center;border-left:.4mm solid #111;padding-left:2mm}
.ti{font-size:17pt;font-weight:600}.ti small{font-size:12pt;margin-bottom:4mm}.nm{font-size:12pt;display:flex;align-items:center}.ln{height:30mm}.sc{margin-top:5mm;font-size:13pt;border:.3mm solid #111;padding:10mm 1mm 2mm}
main{flex:1;min-width:0;display:flex;flex-direction:column;gap:4mm}.tier{flex:1;min-height:0;display:flex;flex-direction:row-reverse}.tier:first-child{flex:0 0 101mm}.tier+.tier{border-top:.2mm dashed #999;padding-top:3mm}
.ins{writing-mode:vertical-rl;flex:none;width:8mm;font-size:11pt;font-weight:600;line-height:8mm;white-space:nowrap}.q~.ins{margin-right:3mm;margin-left:3mm}
.q{writing-mode:vertical-rl;flex:1 1 0;min-width:0;display:flex;align-items:center;white-space:nowrap;position:relative}
.no{font-size:11pt;margin-bottom:1.5mm}.t{display:flex;align-items:center}.t.w{display:block;white-space:normal;text-wrap:balance;line-height:6.2mm;flex:0 1 auto;min-height:0}.ans,.no{flex:none}u{position:relative}u::after{content:'';position:absolute;top:0;bottom:0;right:-.8mm;width:.35mm;background:#111}
.ans{margin-top:auto;display:flex;align-items:center;min-height:26mm}.ans.big{min-height:34mm}.ans b{font-weight:400}.ans em{flex:1;text-align:center}
.bx{position:relative;display:inline-flex;margin:1mm 0}.cells{display:flex}.cells i,.yj i{width:10mm;height:10mm;border:.3mm solid #111;display:flex;align-items:center;justify-content:center;font-size:19pt}.cells i+i{border-top:.15mm dashed #777}
.yo{position:absolute;left:100%;top:50%;transform:translateY(-50%);font-size:8.5pt;line-height:1;padding-left:.4mm}
.yj{display:flex;gap:.8mm;align-items:center}.yj s{width:10mm;height:10mm;display:flex;align-items:center;justify-content:center;font-size:19pt}.mean{margin-top:2.5mm;font-size:9.5pt;white-space:normal;max-height:40mm;line-height:1.25}.tg{display:flex;align-items:center;font-size:17pt}.arr{font-weight:400;font-size:13pt;margin:1.5mm 0}
.key .ans em,.key .cells i,.key .yj em{color:#d0021b;font-weight:600}.key header strong{color:#d0021b;font-size:15pt}
.alt{font-size:10pt;color:#d0021b;margin-top:4mm}.cov{display:block;padding:12mm 22mm;font-size:11.5pt}.cov h1{font-size:26pt;text-align:center}.cov .sub{text-align:center;font-size:13pt}.cov .name{text-align:right;padding-right:55mm;margin:3mm 0;font-size:13pt}.cov table{width:100%;border-collapse:collapse;margin-top:4mm}.cov td,.cov th{border:.25mm solid #444;height:9.8mm;text-align:center;padding:0 3mm}.cov .l{text-align:left;white-space:nowrap}.cov .r{text-align:right;white-space:nowrap;width:28mm}.cov th:nth-child(5){width:80mm}.cov th:nth-child(3){width:24mm}`;
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1123, height: 794 } });
  for (const a of [false, true]) {
    const h = `<!doctype html><html lang="ja"><meta charset="utf-8"><title>小学校の漢字 総復習${a ? '（解答）' : ''}</title><style>${css}</style><body class="${a ? 'key' : ''}">${a ? '' : cover}${pages.map(p => page(p, a)).join('')}</body></html>`;
    const f = path.join(require('os').tmpdir(), 'kanji.html'); fs.writeFileSync(f, h);
    await pg.goto('file://' + f); await pg.evaluate(() => document.fonts.ready);
    // はみ出し検査
    const bad = await pg.evaluate(() => [...document.querySelectorAll('.q,.ins,.cov,header')].filter(e => { const r = e.getBoundingClientRect(), p = (e.closest('.tier') || e.closest('.pg')).getBoundingClientRect(); const kids = [...e.querySelectorAll('*')].map(k => k.getBoundingClientRect()); if (kids.some(k => k.bottom > p.bottom + 1 || k.right > r.right + 9 || k.left < r.left - 2)) return true; const q = [...e.children].map(k => k.getBoundingClientRect()); return q.some((k, i) => i && e.matches('.q') && k.top < q[i - 1].bottom - 1) || (e.matches('.ins') && e.scrollHeight > p.height + 1); }).map(e => e.closest('.pg').innerText.slice(0, 12) + ' | ' + e.innerText));
    console.log(a ? '解答' : '問題', 'はみ出し', bad.length, bad);
    await pg.pdf({ path: path.join(__dirname, a ? '漢字総復習_解答.pdf' : '漢字総復習_問題.pdf'), preferCSSPageSize: true, printBackground: true });
  }
  await b.close();
})();

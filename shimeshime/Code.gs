/**
 * 〆〆会社 相談窓口の受付側（Google Apps Script）。設置手順は setup.html。
 * 投稿をスプレッドシートに保存し、スクリプトの持ち主のGmailに通知する。
 */
const SHEET = '相談';
const COLS = ['受付日時', '種類', 'カテゴリ', '件名', '名前', 'メール', '本文', '公開希望', '掲載', '運営の返信', '通知メール', 'ID', '親ID'];
const C = Object.fromEntries(COLS.map((k, i) => [k, i]));
const CATEGORIES = ['スマホ・タブレット', 'パソコン', 'Wi-Fi・ネット', 'アカウント', 'テレビ・家電', 'その他'];
const MAX = { title: 60, name: 20, email: 100, body: 2000 };
const LIMIT = 20; // 10分あたりの受付数（全体）。いたずらの連投よけ

/** 最初に1回だけ実行する。保存先のスプレッドシートを作り、通知先（自分）を覚えて、確認メールを送る。 */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('BOOK_ID')) {
    const made = SpreadsheetApp.create('〆〆会社 相談窓口');
    made.setSpreadsheetTimeZone('Asia/Tokyo');
    const s = made.getSheets()[0].setName(SHEET);
    s.appendRow(COLS);
    s.setFrozenRows(1);
    props.setProperty('BOOK_ID', made.getId());
  }
  const to = Session.getEffectiveUser().getEmail();
  props.setProperty('NOTIFY_TO', to);
  MailApp.sendEmail({ to: to, subject: '【〆〆会社】相談窓口の設定ができました', body: '相談が届くと、このアドレスに通知します。\n相談の保存先：' + book_().getUrl() });
}

/** 掲載中の相談と返信を返す。メールアドレスと非公開の投稿は決して含めない。 */
function doGet() {
  try {
    const rows = sheet_().getDataRange().getValues().slice(1).filter(isPublic_);
    const view = r => ({ id: r[C['ID']], date: new Date(r[C['受付日時']]).toISOString(), name: String(r[C['名前']]), body: String(r[C['本文']]), answer: String(r[C['運営の返信']]) });
    const replies = {};
    rows.filter(r => r[C['親ID']]).forEach(r => (replies[r[C['親ID']]] = replies[r[C['親ID']]] || []).push(view(r)));
    const threads = rows.filter(r => !r[C['親ID']]).reverse().slice(0, 200)
      .map(r => Object.assign(view(r), { title: String(r[C['件名']]), category: r[C['カテゴリ']], replies: replies[r[C['ID']]] || [] }));
    return json_({ ok: true, threads: threads });
  } catch (e) {
    console.error(e);
    return json_({ ok: false, error: '読み込めませんでした。' });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return json_({ ok: true }); // 人には見えない欄。埋めるのは自動投稿だけ
    const p = {
      parent: text_(d.parent), category: text_(d.category), title: text_(d.title).replace(/\s+/g, ' '),
      name: text_(d.name).replace(/\s+/g, ' '), email: text_(d.email), body: text_(d.body), open: d.open === true,
    };
    const error = check_(p);
    if (error) return json_({ ok: false, error: error });

    lock.waitLock(20000);
    const s = sheet_();
    if (p.parent) {
      const q = s.getDataRange().getValues().slice(1).find(r => r[C['ID']] === p.parent && !r[C['親ID']]);
      if (!q || !isPublic_(q)) return json_({ ok: false, error: 'この相談には返信できません。' });
      p.title = String(q[C['件名']]);
      p.category = q[C['カテゴリ']];
    }
    const cache = CacheService.getScriptCache(), key = 'n' + Math.floor(Date.now() / 600000), n = Number(cache.get(key)) || 0;
    if (n >= LIMIT) return json_({ ok: false, error: 'ただいま混み合っています。10分ほどたってから、もう一度お送りください。' });
    cache.put(key, String(n + 1), 1200);

    // 先頭の ' は、入力を数式や日付として扱わせないための印（セルには表示されない）
    const row = [new Date(), p.parent ? '返信' : '相談', p.category, "'" + p.title, "'" + p.name, p.email && "'" + p.email, "'" + p.body,
      p.open ? '公開' : '非公開', false, '', '', Utilities.getUuid(), p.parent];
    s.appendRow(row);
    const at = s.getLastRow();
    if (p.open) s.getRange(at, C['掲載'] + 1).insertCheckboxes();
    lock.releaseLock();

    let sent = '送信済み';
    try { notify_(p); } catch (err) { console.error(err); sent = '失敗'; } // 保存は済んでいるので受付は成功とする
    s.getRange(at, C['通知メール'] + 1).setValue(sent);
    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: '受け付けできませんでした。時間をおいて、もう一度お送りください。' });
  } finally {
    lock.releaseLock();
  }
}

function check_(p) {
  if (!p.name) return '名前を入力してください。';
  if (!p.body) return '内容を入力してください。';
  for (const k in MAX) if (p[k].length > MAX[k]) return '文字数が多すぎます。';
  if (p.email && !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(p.email)) return 'メールアドレスの形を確認してください。';
  if (p.parent) return p.open ? '' : '返信は公開のみです。';
  if (!p.title) return '件名を入力してください。';
  if (CATEGORIES.indexOf(p.category) < 0) return 'カテゴリを選んでください。';
  return '';
}

function notify_(p) {
  const mail = {
    to: PropertiesService.getScriptProperties().getProperty('NOTIFY_TO'),
    name: '〆〆会社 相談窓口',
    subject: '【相談】' + p.name + 'さん：' + (p.parent ? '返信：' : '') + p.title,
    body: [
      '種類：' + (p.parent ? '掲示板への返信' : p.category), '公開：' + (p.open ? '公開を希望（まだ掲載されていません）' : '非公開'),
      '名前：' + p.name, 'メール：' + (p.email || 'なし'), '', p.body, '', '----',
      p.open ? 'シートの「掲載」にチェックを入れると掲示板に出ます。「運営の返信」に書くと答えも出ます。' : p.email ? 'このメールに返信すると、相手に届きます。' : '返信先のメールアドレスはありません。本人に直接伝えてください。',
      book_().getUrl(),
    ].join('\n'),
  };
  if (p.email) mail.replyTo = p.email;
  MailApp.sendEmail(mail);
}

const isPublic_ = r => r[C['公開希望']] === '公開' && r[C['掲載']] === true;
const text_ = v => typeof v === 'string' ? v.trim() : '';
const json_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
function book_() {
  const id = PropertiesService.getScriptProperties().getProperty('BOOK_ID');
  if (!id) throw new Error('先に setup を実行してください');
  return SpreadsheetApp.openById(id);
}
function sheet_() {
  const s = book_().getSheetByName(SHEET);
  if (!s) throw new Error('「' + SHEET + '」のシートがありません');
  return s;
}

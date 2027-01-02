# ブラウザゲーム

- ビリヤード：https://shimeo4771.github.io/claude-code-project/
- チェス：https://shimeo4771.github.io/claude-code-project/chess/
- 将棋：https://shimeo4771.github.io/claude-code-project/shogi/
- SHORT FUSE：https://shimeo4771.github.io/claude-code-project/uso/
- DEAD MEN'S WAGER：https://shimeo4771.github.io/claude-code-project/wager/
- ヘンテコ積み：https://shimeo4771.github.io/claude-code-project/tsumi/
- 〆〆会社：https://shimeo4771.github.io/claude-code-project/shimeshime/

## ビリヤード対戦

ブラウザで遊べるビリヤード（ナインボール、エイトボール、練習）です。CPU戦、同じ画面での2人プレイ、4けたの番号を使ったオンライン対戦ができます。

ビルドは不要です。このフォルダをそのまま静的サイトとして公開すれば動きます。

- `index.html` ゲーム本体
- `net.js` オンライン対戦の通信
- `peerjs.min.js` [PeerJS](https://peerjs.com/) 1.5.4（MIT、`peerjs.LICENSE.txt`）
- `claude-artifact/index.html` claude.aiのアーティファクト版（オンライン対戦はclaude.aiへのサインインが必要）

オンライン対戦では、PeerJSの無料公開サーバーが2人を引き合わせ、その後はブラウザ同士が直接通信します。そのため、お互いのIPアドレスが相手のブラウザに伝わります。回線によってはつながらないことがあります。

## チェス対戦

5段階のCPU戦、同じ画面での2人プレイ、4けたの番号を使ったオンライン対戦ができます。通信はビリヤードと同じ `net.js` を使います。

- `chess/index.html` 画面と対局の進行
- `chess/engine.js` ルールと思考エンジン

## 将棋対戦

5段階のCPU戦、同じ画面での2人プレイ、4けたの番号を使ったオンライン対戦ができます。画面の作りはチェスと同じです。

- `shogi/index.html` 画面と対局の進行
- `shogi/engine.js` ルールと思考エンジン

## ヘンテコ積み

変な物を順番に台へ積み、落とした人から抜けていくゲームです。2〜5人で、コンピューター戦、1台を回して遊ぶ対戦、4けたの番号を使ったオンライン対戦ができます。

- `tsumi/index.html` 画面、音、オンライン対戦
- `tsumi/engine.js` 物の動き、ルール、コンピューターの考え方
- `tsumi/pieces.js` 積む物の絵と形（まとめて大きさを変えるのは `K`）

## SHORT FUSE

うそを見抜くカードゲームです。2〜5人で、コンピューター戦と、4けたの番号を使ったオンライン対戦ができます。通信は同じ `net.js` を使い、部屋を作った人のページがルールを動かします。ほかの人には、その人が見てよい情報だけを送ります。

画面は3Dで、メニューから軽い平面の表示に切り替えられます。3Dの舞台は `uso/stage.js`、BGMは `uso/music.js` にあり、BGMは音源ファイルを使わずその場で鳴らします。勝つともらえるコインと、帽子や服などの店は `uso/shop.js` にあり、コインと持ち物は各端末のブラウザにだけ保存します。3Dには [three.js](https://threejs.org/)（MITライセンス、r159）を同梱しています。

「ライアー！」の声 `uso/liar.mp3` は、Open JTalk と [HTS Voice "NIT ATR503 M001"](https://open-jtalk.sourceforge.net/)（名古屋工業大学ほか、[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）で合成し、音を低くするなどの加工をしたものです。

- `uso/index.html` 画面とオンライン対戦
- `uso/engine.js` ルールとコンピューターの考え方

## 〆〆会社

家族のIT相談を受け付ける、会社風のサイトです。相談が届くとメールで通知されます。使うにはGoogle Apps Scriptの設定が必要です。手順は [shimeshime/README.md](shimeshime/README.md) にあります。

## DEAD MEN'S WAGER

`wager/` は、戦いの終わった海辺の荒れ地で、骸骨たちと卓を囲む賭けのゲームです。銃に実弾とダミーをまぜてこめ、自分の番に相手か自分を撃ちます。撃たれても笑って起き上がり、ろうそく（1人4本）が最後まで残った人の勝ちです。一人なら、骸骨3人との4人戦か、3人と順に戦う1対1を選べ、途中の勝負は端末に保存します。オンラインは2〜4人で、空いた席には骸骨も座れます。部屋を作った人の画面だけが弾の順番を知っています。

- `wager/index.html` 画面、音、オンライン対戦
- `wager/engine.js` ルールとコンピューターの考え方
- `wager/stage.js` 3Dの舞台と動き（3Dが使えない端末では、絵なしで遊べます）
- `wager/skull.bin` 頭の骨の形のデータ
- `wager/music.js` BGM（音源ファイルは使いません）
- `wager/pa.mp3` 声。Open JTalk と [HTS Voice "NIT ATR503 M001"](https://open-jtalk.sourceforge.net/)（名古屋工業大学ほか、[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）で合成し、加工したもの

# ブラウザゲーム

- ビリヤード：https://shimeo4771.github.io/claude-code-project/
- チェス：https://shimeo4771.github.io/claude-code-project/chess/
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

## 〆〆会社

家族のIT相談を受け付ける、会社風のサイトです。相談が届くとメールで通知されます。使うにはGoogle Apps Scriptの設定が必要です。手順は [shimeshime/README.md](shimeshime/README.md) にあります。

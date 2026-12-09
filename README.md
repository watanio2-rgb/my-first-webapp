## 同じリポジトリのほかのアプリ
- [`career/`](career/) … 実績ログ & 学習トラッカー（昇給・昇格の面談準備用）

## ファイル構成
- `index.html` … 画面
- `style.css` … スマホ向けデザイン
- `calc.js` … 精算の計算ロジック
- `store.js` … データの保存先（スマホ内 / Firebase 共有）
- `app.js` … 画面の操作
- `firebase-config.js` … Firebase の設定値（未設定なら `null`）
- `firestore.rules` … Firestore のセキュリティルール
- `firebase.json` … Firebase（ルール・Hosting・エミュレーター）の設定

## テスト
- `npm test` … 計算ロジックのテスト
- `npm run test:sync` … 2台のスマホを想定した同期テスト（`npm install` 後、Firebase エミュレーター上で実行。Java が必要）

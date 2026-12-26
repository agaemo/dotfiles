# ui-check: 実画面の機械検査

axe-core（WCAG 2.2 AA まで）、横方向のはみ出しと切れ、読み込み時のレイアウトずれ、24px 未満の操作対象、コンソールと通信のエラーを調べる。

検査しないもの: hover やクリックで起きるずれ、空状態の一瞬表示、文言、構成。

## 手順

このファイルがあるフォルダを `<ここ>` とする。コマンドは対象プロジェクトのルートで実行する。

1. Google Chrome と mise が必要。どちらかがなければ、検査を省いてその旨を伝える。
2. 本体をコピーする（`node_modules` はコピーしない。`check.ts` は毎回上書きする）。
   ```sh
   mkdir -p .craft/ui-check
   cp <ここ>/check.ts <ここ>/package.json <ここ>/.gitignore .craft/ui-check/
   ```
3. `.craft/ui-check/node_modules` がなければ、npm から `axe-core` と `playwright-core` を取得してよいかを確認する。了承がなければ検査を省く。
   ```sh
   (cd .craft/ui-check && mise x bun@1.3 -- bun install)
   ```
   導入前に `check.ts` を実行しない（bun が確認なしで依存を取得するため）。
4. 開発サーバーを起動して実行する。
   ```sh
   (cd .craft/ui-check && mise x bun@1.3 -- bun check.ts http://localhost:3000 --out out)
   ```
   - `--widths 1440,390,320`（既定）、`--wait 2000`、`--click <selector>`（モーダルなどを開いた状態を検査。複数指定可）
   - 終了コード: 0=指摘なし、1=指摘あり、2=実行失敗（指摘ではない。原因を伝える）

## 結果の扱い

- 指摘は参考。一覧を示し、直すかは利用者に確認して決める。誤指摘がありうる（例: 表のセル内のリンクが「操作対象が小さい」になる）。
- 指摘なしは合格を意味しない。

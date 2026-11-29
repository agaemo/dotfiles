---
name: light-ui
description: 軽量経路で、画面UIがあるときの追加手順（デザイン・技術選定・構成・検証）。flows/light/SKILL.md から、画面UIがある場合だけ読み込まれる。
---

# light（画面UIがある場合の追加手順）

`flows/light/SKILL.md` の手順に、次を加える。UI がない場合は、このファイルを読まない。

## A. デザイン（ステップ2の確認の後、実装の前）

- `.craft/docs/design-brief.md` と `design-system.md` がある（scope で design-coach を実行済み）: そのまま使う。designer は呼ばない。
- 無い:
  READ {SKILL_DIR}/agents/designer.md
  IF READ FAILED: REPORT "フローファイルが見つかりません: {SKILL_DIR}/agents/designer.md" → STOP
  その定義に従い、メイン自身が実行する（ユーザーとの対話が要るため、サブエージェントにしない）。作るのは、デザインブリーフとデザインシステムまで。実画面レビューは行わない。
  WAIT_FOR: ユーザーの確認

## B. 技術選定（実装の前）

1. 単一スタックか判定する。UI と API を、別の言語・別プロジェクトに分ける構成（例: Go の API + React の画面）は、軽量の対象外。
   REPORT: 標準を推奨する理由を伝え、「標準に切り替える／単一スタックにする」を確認する。
   WAIT_FOR: ユーザーの回答
2. スタックを1案、推奨つき（理由1行）で提示する。データの保存・認証・サーバー側の処理が要る → Next.js（フルスタック）。要らない（画面のみ、または外部 API のみ）→ Vite + React。DB・ORM・認証ライブラリの案も、同じメッセージに含める。「その他」も添える。
   WAIT_FOR: ユーザーの承認（「おまかせ」でもよい）
3. 手順の確認: 該当する recipe を読む。
   READ {SKILL_DIR}/flows/new-project/recipes/nextjs-init.md（Next.js の場合）／ vite-react.md（Vite + React の場合）。Node のランタイムは、同じ recipes の runtime-node.md に従う。
   IF READ FAILED: REPORT "フローファイルが見つかりません: <ファイル名>" → STOP
   recipe の手順で scaffold し、`make build` が通ることを確認する。
   失敗した、または recipe と、実際の版・出力が食い違った場合だけ、その場で公式ドキュメントを調べ（WebSearch・WebFetch）、見つかった差異を、完了報告に書く。
   IMPORTANT: 毎回の技術調査（researcher）は、軽量では行わない。

## C. 構成（ステップ3に加える）

画面（ページ・コンポーネント）に、業務ルールとデータアクセスを書かない。画面は、業務ロジックの層を呼ぶ。

- Next.js: `app/`（入口。ページ・ルート・Server Actions。薄く保つ）、`lib/services`（業務ロジック）、`lib/repositories`（データ）
- Vite + React: `src/{pages,components}`（画面）、`src/services`（業務ロジック）、`src/api`（データ取得）

## D. 検証（ステップ4に加える）

- テスト: 業務ルールのテストのみ。画面の自動テスト（E2E）は、書かない。
- 認可: 認証が要る操作は、サーバー側（Server Actions・API ルート）で、権限を確認する。画面で隠すだけにしない。テストに含める（トリガー表の T7・T8）。
- 画面の確認: `make dev` で起動し、完了報告に、確認する画面と操作の一覧（5〜10行）を書く。実画面レビュー（designer）は、行わない。

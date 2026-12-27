# craft

システム開発に関する部品集。新規プロジェクト立ち上げ・既存システムの相談・各種フローを包含する。
`/craft` スキルで起動し、作業種別を選択して対応するフローに委譲する。

---

## /craft 起動フロー

```mermaid
flowchart TD
    START([/craft 起動]) --> DETECT{.craft/docs/plan.md\n存在する?}
    DETECT -->|Yes| CLASSIFY{依頼文の分類}
    CLASSIFY -->|再開であることが明確| RESUME["build フローへ委譲"]
    CLASSIFY -->|再開と無関係な\n具体的依頼| SCOPE
    CLASSIFY -->|未指定・判断できない| ASK["「実装を再開しますか？」と確認"]
    ASK -->|再開する| RESUME
    ASK -->|しない| SCOPE
    DETECT -->|No| SCOPE

    SCOPE["scope フローへ委譲\n種別の推定・確認・振り分け"]
    SCOPE --> ROUTED["static / project / app / consult などへ委譲\n新規構築以外のシステム関連の依頼は consult"]

    ROUTED --> END_SC([完了])
    RESUME --> END_R([build フローが\nすべて実装して完了])
```

---

各フローの詳細なフロー図は、それぞれの README.md を参照:

- [flows/scope/README.md](flows/scope/README.md) — 種別確認・技術カテゴリ選定
- [flows/build/README.md](flows/build/README.md) — 実装フェーズの共通エンジン（フィーチャートラックの処理を含む）
- [flows/new-static/README.md](flows/new-static/README.md) — 静的サイトセットアップ
- [flows/new-project/README.md](flows/new-project/README.md) — 動的アプリセットアップ
- [flows/consult/README.md](flows/consult/README.md) — 既存システムの相談・新規構築の相談
- [flows/qa-consult/README.md](flows/qa-consult/README.md) — QA相談
- [flows/investigate/README.md](flows/investigate/README.md) — 不具合・挙動などの調査

---

<details>
<summary>エージェントの呼び出しタイミング</summary>

```mermaid
flowchart LR
    subgraph AUTO["Claude が自律呼び出し"]
        intake --> refiner --> planner
        planner --> designer
        designer --> TRACK{planner が宣言した\nレビュートラック}
        TRACK -->|A 軽量| RA["verify → code-reviewer"]
        TRACK -->|B 標準| RB["verify → qa → code-reviewer"]
        TRACK -->|C フル| RC["verify → security-reviewer\n→ qa → code-reviewer\n→ adversarial-reviewer"]
    end

    subgraph OPT["状況に応じて追加"]
        ideator
        debugger
        tester
        architect
    end
```

レビュートラック（A/B/C）の判定基準は [agents/planner.md](agents/planner.md) の「レビュートラック」セクションを参照。

</details>

---

## 開発ランタイムの管理

ランタイム（Node.js / Bun / Python / Flutter 等）の選定・インストール・パッケージマネージャーの決定は、
プロジェクトごとに `planner` が `.craft/docs/plan.md` の「開発ランタイム」節に記録し、
`build` フロー側（ステップ0.6）が実際に構築する。ハーネステンプレート自体は特定の環境管理ツールを固定しない。

- 決定手順: [flows/new-project/recipes/planner-checklist.md](flows/new-project/recipes/planner-checklist.md) の「開発ランタイムの選定方針」
- デフォルトは `mise`（バージョン固定によるグローバル環境汚染防止のため）。既存リポジトリに
  `devbox.json` / `shell.nix` / `docker-compose.yml` がある場合や、Docker完結を希望する場合はそちらに従う
- Flutter固有の注意点（バージョン固定・依存競合等）: [flows/new-app/flutter-notes.md](flows/new-app/flutter-notes.md)
- アプリのライブラリは `pnpm add`（Node.js系）・`flutter pub add`（Flutter）等、
  各エコシステム標準のパッケージマネージャーでインストールする（環境管理ツールは関与しない）

---

## ディレクトリ構成

```
craft/
├── SKILL.md      # エントリポイント（静的サイト / 動的アプリ / 相談 の選択ルーター）
├── agents/       # サブエージェント定義（Claude が自律的に呼び出す）
├── flows/        # 実行フロー定義（new-project・new-static・consult 等のサブ手順）
├── guidelines/   # 開発ガイドライン（アーキテクチャ・設計手法・DB設計）
├── hooks/        # ツール実行前後に自動で動くスクリプト
├── gitignore     # プロジェクトの .gitignore ひな形
├── mcp.json      # MCP サーバー設定（Playwright など）
└── settings.json # Claude Code 設定（権限・フック登録など）
```

### 新規プロジェクトにコピーされるファイル

agents・guidelines は craft から直接参照するためコピーしない。
プロジェクトに展開されるのは以下のみ。

| ファイル | 展開先 |
|---|---|
| `gitignore` | `.gitignore` |
| `mcp.json` | `.mcp.json` |
| `settings.json` | `.claude/settings.json`（絶対パス埋め込み） |
| `hooks/on-session-start.sh` | `.claude/hooks/on-session-start.sh` |
| `hooks/pre-bash.sh` | `.claude/hooks/pre-bash.sh` |

---

## agents/

craft テンプレートに置かれ、Claude が状況に応じて自律呼び出しするサブエージェント。
各ファイルの `description` フィールドが「いつ呼び出すか」の判断基準になる。

### 設計フェーズ（STEP 1〜4 / 自動・順次）

| エージェント | 生成物 | 役割 |
|---|---|---|
| `ideator` | — | アイデア探索・プロジェクト方向性の提案。intake の前段。 |
| `intake` | `.craft/docs/requirements.md` | 新機能・曖昧な依頼のヒアリングと要件定義。 |
| `refiner` | `.craft/docs/stories.md` | requirements.md をユーザーストーリーと受け入れ条件に分解。 |
| `designer` | `.craft/docs/design-brief.md`<br>`.craft/docs/design-system.md` | UI/UX 設計・デザインブリーフ作成・画面構成の比較・Playwright MCP での実画面レビュー。 |
| `planner` | `.craft/docs/plan.md` | 実装計画の立案。requirements.md / stories.md を読んでから動く。 |

### 完了チェック（build フロー ステップ5 / 自動・順次）

| エージェント | 確認観点 | 役割 |
|---|---|---|
| `verify` | 要件適合 | 要件定義と実装の照合。要件漏れ・スコープ外の混入を検出。組み込みの `/verify`（アプリを実行して動作を確認するコマンド）とは別物。 |
| `security-reviewer` | セキュリティ | 認証・認可・OWASP Top 10 の観点でのセキュリティレビュー。 |
| `qa` | ユーザー観点 | テスト戦略・E2E シナリオの網羅性・ユーザー観点での動作検証。 |
| `code-reviewer` | コード品質 | バグ・セキュリティ問題・規約違反の検出。 |
| `adversarial-reviewer` | 懐疑的検証 | 設計判断・前提を疑い、コスト高・検知困難な失敗を能動的に探す。他エージェントの承認結果に関わらず独立判定。 |

### 状況対応（任意呼び出し）

| エージェント | トリガー | 役割 |
|---|---|---|
| `debugger` | テスト失敗・実行時エラー | エラーの根本原因特定と最小修正案の提示。 |
| `tester` | テストを書きたいとき | 単体・統合テストの実装、テスト環境セットアップ。 |
| `architect` | 設計の大規模見直し | アーキテクチャ評価・テックデット特定・大規模リファクタ方針。 |

### シナリオ別ガイド

| やりたいこと | 修正するエージェント |
|---|---|
| ヒアリング項目・質問の仕方を変えたい | `intake` |
| ユーザーストーリーの粒度・形式を変えたい | `refiner` |
| デザインの評価基準・確認項目を変えたい | `designer` |
| 実装計画の構成・並列トラック分け方針を変えたい | `planner` |
| セキュリティチェックの観点を追加したい | `security-reviewer` |
| テスト戦略・E2E シナリオの方針を変えたい | `qa` |
| コードレビューの観点を追加・変更したい | `code-reviewer` |
| 懐疑的レビューの攻撃対象領域を変えたい | `adversarial-reviewer` |
| 要件適合チェックの基準を変えたい | `verify` |
| デバッグの手順・深さを変えたい | `debugger` |
| 呼び出しタイミングを変えたい | 該当エージェントの `description` フィールドを編集 |
| モデルを変えたい | 該当エージェントの `model` フィールドを編集（`opus` / `sonnet` / `haiku`） |
| 推論の深さを変えたい | 該当エージェントの `effort` フィールドを編集（検証・レビュー系は `high`）。エージェントは general-purpose として起動されるため、build フローが Agent ツールの effort パラメータに frontmatter の値を渡す。実装トラックは `medium` |
| 新しいエージェントを追加したい | `_TEMPLATE.md` をコピーして作る |

全エージェント一覧は上記3テーブル（設計フェーズ・完了チェック・状況対応）を参照。
それ以外は `_TEMPLATE`（新規エージェント作成用のひな形）のみ。

---

## flows/

`/craft` スキルが内部で READ して実行するサブ手順書。
Claude Code のスキルとしては認識されず、メインの SKILL.md からの明示的な READ によって動作する。

| フロー | 役割 | 詳細図 |
|---|---|---|
| `scope` | 種別（kind）の推定・確認・振り分けを一括で担当する。ヒアリング後、対応表と照合して new-static / new-project / new-app / new-runtime / iac / consult のいずれかへ委譲する。対応レシピがない技術（GAS等）はTODOとして報告し、consultへの相談・近いカテゴリでの妥協・終了を選んでもらう。 | [README](flows/scope/README.md) |
| `new-project` | Webアプリ（言語は問わない）のセットアップ手順（ハーネス構築〜設計フェーズ）。実装フェーズは `build` に委譲する。 | [README](flows/new-project/README.md) |
| `light` | 軽量経路。scope から、new-project で画面UIがなく「軽量」が選ばれたときだけ読み込まれる。業務ルールの確認（8観点、5問前後を1回）と、層構造の方針（入口・業務ロジック・データアクセス。依存は内側へ）だけで実装する。要件定義書・ストーリー・計画は省く。 | [SKILL](flows/light/SKILL.md) |
| `new-static` | 静的サイト（LP・PoC）のセットアップ手順。ヒアリング・デザインブリーフ・初期plan.md生成までを担当し、実装フェーズは `build` に委譲する。 | [README](flows/new-static/README.md) |
| `new-app` | クロスプラットフォームアプリ（Flutter・React Native・Expo等）のセットアップ手順（ハーネス構築〜設計フェーズ）。Firebase 未取得時のモック実装分岐・`riverpod_generator` + `hive_generator` 競合の注記を含む。実装フェーズは `build` に委譲する。 | （README未作成） |
| `new-runtime` | 特定の言語・ランタイム自体の学習・検証用環境構築（サイト・アプリの制作が目的ではない軽量フロー）。ヒアリング→開発ランタイム確定（researcher呼び出し含む）→plan.md作成→`build`委譲。 | （README未作成） |
| `build` | `.craft/docs/plan.md` に基づいて実装を進める共通エンジン。new-project・new-static・new-app の設計フェーズ完了後、または別セッションでの再開時に呼ばれる。開発ランタイムの構築（plan.mdの「開発ランタイム」節から）・Makefile準備を最初に行い、フィーチャートラック設計の有無でフェーズ1〜3またはシンプルループを選び、レビューチェーン・CLAUDE.md生成までを担当する。 | [README](flows/build/README.md) |
| `consult` | 既存システムへの課題相談、または新規構築だが対応レシピがない技術の相談（SIer的に型にはまらない依頼を受け持つ）。移行・リファクタ・現状維持／自前構築・近いカテゴリで妥協・対応しないを整理し、実行まで進める。テスト・品質・QA、DBマイグレーション、リリース計画、IaC、健全性評価、LP公開、不具合・挙動の調査は相談内容から判定して各専用フローに委譲する。 | [README](flows/consult/README.md) |
| `db-migration` | DBスキーマ変更（テーブル追加・カラム変更）の安全な実行手順。`consult`から委譲される。 | （README未作成） |
| `iac` | Terraform/OpenTofu によるインフラ管理の導入・設計・運用手順。AWS/GCP/Azure対応、researcher呼び出しによるprovider最新情報の確認を含む。`scope`から直接（アプリ開発を伴わない場合）、または`consult`から委譲される。新規プロジェクトの本番クラウド公開は`planner`が「インフラ構成」を決定した後、実装完了後にこのフローでコード化する。 | [README](flows/iac/README.md) |
| `qa` | 既存プロジェクトのQA基盤構築。テスト方針策定・フレームワーク導入・優先実装・CI組み込みまで一貫して進める。`agents/qa.md`（コードレビュー用エージェント）とは別物。`consult`から委譲される。 | （README未作成） |
| `qa-consult` | テスト計画・戦略立案、QA体制・プロセス構築、品質指標・バグ管理など、実装を伴わないQA相談。`qa`フローとは別物（相談中に実装が必要と判明したら`qa`に切り替える）。`consult`から委譲される。 | [README](flows/qa-consult/README.md) |
| `scorer` | コードベースの健全性を 6 観点で定期評価。スコアと改善タスクの一覧を返す。`consult`から委譲される。 | （README未作成） |
| `release-planner` | リリース戦略・デプロイ計画・ロールバック手順の策定。`consult`から委譲される。 | （README未作成） |
| `lp-publish` | LP・静的サイトの本番公開準備（ホスティング・ドメイン・SEOファイル）をガイドする。`consult`から委譲される。 | （README未作成） |
| `investigate` | 不具合・障害の原因、コード・仕様・影響範囲の理解、技術の実現可能性、性能問題など「何が起きているか」を調べ、根拠と確度を付けて報告する（修正は行わない）。種別ごとの手順は `flows/investigate/types/` に分離し、必要な種別だけ読み込む。調査後は、終了／直接修正／issue 化して `issue-triage`／`consult` の選択肢整理のいずれかへ引き渡す。`consult`から委譲される。 | [README](flows/investigate/README.md) |
| `_TEMPLATE` | 新規フロー作成用のひな形。 | — |

---

## guidelines/

開発の指針として参照するガイドライン。直接呼び出すものではない。

| ファイル | 用途 |
|---|---|
| `tdd.md` | TDD（テスト駆動開発）の red-green-refactor サイクルと適用指針。 |
| `ddd.md` | DDD エッセンシャル。CQRS の適用指針を含む。 |
| `layered.md` | レイヤードアーキテクチャの構成。 |
| `modular-monolith.md` | モジュラーモノリスの構成。レイヤードの次のステップ。 |
| `onion.md` | オニオンアーキテクチャの構成。 |
| `db-design.md` | DB スキーマ設計ガイドライン。 |
| `api-design.md` | REST API 設計規約（命名・HTTP メソッド・エラーフォーマット・ページネーション）。 |
| `observability.md` | ログ・トレーシング・ヘルスチェックの設計と実装指針。 |
| `adr-template.md` | ADR（アーキテクチャ決定記録）のテンプレート。`planner` が該当判断時に読み込む。 |
| `cloud-native-tools.md` | Kubernetes導入後の周辺ツールカタログ。`flows/iac` が段階3選択時に読み込む。 |
| `datastore-selection.md` | DBエンジン選定・キャッシュ/セッションストア（Redis等）の要否判断。`planner` が参照する。 |

---

## hooks/

`settings.json` に登録され、ツール実行の前後などに自動で動くシェルスクリプト（`sh` で実行）。

| ファイル | タイミング | 役割 |
|---|---|---|
| `pre-bash.sh` | Bash 実行前 | `deny` で表せない危険なコマンド（`rm -rf /`・`DROP TABLE`・`> .env`）のブロック。 |
| `on-session-start.sh` | セッション開始時 | git状態表示・`.mise.toml` が存在する場合のみ `mise install` 実行。 |
| `on-stop-complete.sh` | 停止時 | build フローの完了処理中（`.craft/docs/.completing` がある間）だけ、CLAUDE.md・README.md・plan.md の存在を確認し、欠けていれば差し戻す（終了コード2。連続の差し戻しは Claude Code 側の上限で打ち切られる）。 |

`git reset --hard`・`git push --force` などの破壊的な git 操作と、`.env`・`secrets/` の読み取りは、フックではなく `settings.json` の `permissions.deny` で禁止している（`deny` はどの権限モードでも有効で、フックより迂回されにくい）。

フォーマッタ（PostToolUse）と型チェック・リント（Stop）は技術スタックによって内容が変わるため、テンプレートには含めない。
新規プロジェクト作成時に `planner` エージェントが技術スタックに応じて生成する（上記の `on-stop-complete.sh` とは別のファイル名にすること）。

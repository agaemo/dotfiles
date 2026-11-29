---
name: build
description: .craft/docs/plan.md に基づいて実装を進める共通エンジン。設計フェーズ（intake〜planner、またはヒアリング→design-brief）完了直後の初回実装、または別セッションでの再開時に呼び出される。new-project・new-static・new-app から共通で利用する。
---

# build（実装フェーズ・共通エンジン）

```
SKILL_DIR = このSKILL.md（craft/flows/build/SKILL.md）のパスから2階層上の絶対パス
  # このファイルを /Users/alice/.claude/skills/craft/flows/build/SKILL.md で読んだ場合
  #      → SKILL_DIR = /Users/alice/.claude/skills/craft

入力（呼び出し元が渡す変数。設計フェーズ完了直後の呼び出しでは必須。渡された場合は下記 AUTO-DETECT より優先する）:
  STACK            = "node" | "flutter" | "static" | その他の言語識別子（例: "rust"・"go"。
                      plan.md の「開発ランタイム」節の STACK識別子に由来する。この3値以外は
                      本ファイル内で汎用パス（分岐なし）を通る）
  HAS_REVIEW_CHAIN = true（static以外） / false（static）
  HAS_FRONTEND     = true / false（フロントエンドUIがあるか）

IF 変数が渡されていない（再開時・トップレベル SKILL.md から直接呼ばれた場合のみ）:
  AUTO-DETECT:
    IF EXISTS(pubspec.yaml):                                  SET STACK = "flutter"
    ELIF EXISTS(.craft/docs/design-brief.md) AND NOT EXISTS(.craft/docs/stories.md): SET STACK = "static"
    ELIF EXISTS(.craft/docs/plan.md) の「開発ランタイム」節に STACK識別子がある: SET STACK = その値
    ELSE:                                                      SET STACK = "node"
  SET HAS_REVIEW_CHAIN = (STACK != "static")
  SET HAS_FRONTEND     = EXISTS(.craft/docs/design-brief.md) OR EXISTS(.craft/docs/design-system.md)
ENDIF

ASSERT EXISTS(.craft/docs/plan.md)
IF NOT EXISTS:
  REPORT: "plan.mdが見つかりません。設計フェーズ（intake〜planner、またはヒアリング→design-brief）を先に完了してください。"
  STOP

IMPORTANT: .craft/docs/plan.md は呼び出し元フローで既にユーザー承認済みの計画である前提のため、
  本フロー内の実装・commit・ファイル生成・public/ クリーンアップはユーザーへの確認なしに進めること。
  PROHIBITED: plan.md に記載のないファイル・スコープ外の変更を加えること
IMPORTANT: 外向きの自動動作（dependabot・renovate、リポジトリの公開、タグ、リポジトリ設定の変更）は、
  plan.md にあっても、実行前にユーザーへ確認する。dependabot を追加する場合は、
  `open-pull-requests-limit`・`groups`・major の除外を標準にする（予告なしに更新の PR が複数開いた例がある）
```

---

## 手順

### ステップ 0: 前提確認

```
READ .craft/docs/plan.md
READ .craft/docs/design-system.md（存在すれば）
  NOTE: plan.md が大きい（目安200行超）ときは、`grep -n '^#'` で見出しの位置を把握し、必要な節だけを
    範囲指定（offset・limit）で読む。何度も全文を読み直さない（コンテキストを消費する）。
    サブエージェントには、必要な節（と、その行番号）だけを案内する。

REPORT TO USER: 完了状況
  - 完了済みのステップ（対応するコード・ファイルが存在するか確認）
  - 未着手のステップ
  - 外部依存で未接続のもの（Firebase・外部API・認証基盤等）
  - git の状態（再開時のみ。git リポジトリでなければ省略）: `git status --short` で未コミットの変更を、
    `git log --oneline -10` で plan.md の作成以降のコミットを確認し、別セッションや他者の変更で
    plan.md と食い違う可能性のある箇所があれば挙げる

IF plan.md に「技術調査の結果」等、外部システムの仕様（API・イベント名・機能の存在有無等）に
   ついてplanner（WebSearch）が断定した記述があり、かつその前提が基本設計の中核を占める
   （例: 通信方式・検知可否の判断がその調査結果に丸ごと依存している）:
  IMPORTANT: 実装へ進む前に、その断定内容を最低1回、メインのClaude自身が独立にWebSearch等で
    裏付けを取ること。特に「当初の懸念・制約をすべて都合よく解消する」ような調査結果は、
    確証バイアス・ハルシネーションのリスクが高いため必ず再検証すること
    （planner自身の自己申告のみで進めない。verify等の後続レビューはコードのレビューであり、
    この種の前提の正しさまでは検証しない）
  IF 独立検証で食い違いが見つかった:
    REPORT TO USER: 食い違いの内容と、plan.mdの修正が必要な旨
    WAIT_FOR: ユーザーの判断
    PROHIBITED: 未検証のまま、または食い違いを無視して実装を進めること
```

### ステップ 0.5: 完成条件の実現可能性チェック（該当する場合のみ）

```
READ .craft/docs/plan.md・.craft/docs/design-brief.md（存在すれば）の完成条件を確認する

IF 完成条件が「特定の出力・振る舞いが得られること」を明記しており、
   かつその達成が今から設計する新規のロジック・アルゴリズム・独自フォーマット・DSL等
   （このプロジェクトで初めて作る核となる仕組み）に依存する:
   # 例: 独自の記法・エンコード方式・ゲームルール・計算アルゴリズムなど、
   #     ライブラリやフレームワークの標準機能だけでは実現できないもの
   # 該当しない例: 標準的なCRUD画面・フォーム・一覧表示

  IMPORTANT: セクション単位のUI実装に入る前に、その核となる仕組みを最小構成で試作し、
    完成条件を満たせることをスクリプト等で検証すること。
    PROHIBITED: 検証しないまま完成条件に合わせたUI（サンプル読み込みボタン等）を作り込むこと
    理由: 後から「仕様上その出力が原理的に出せない」と判明すると、UI実装が手戻りになる

  IF 検証できた:
    .craft/docs/plan.md に検証方法・結果を1〜2文で記録してから通常の実装に進む
  IF 検証できなかった（完成条件を満たせない、または見積もりで大幅な追加設計が必要と分かった）:
    REPORT TO USER: 検証結果（何が・なぜ困難か）と選択肢
      1. 完成条件を実現可能な範囲に調整する
      2. 設計（核となる仕組み）を見直す
      3. 追加コスト（時間・複雑さ）を許容してこのまま進める
    WAIT_FOR: ユーザーの判断
    PROHIBITED: ユーザーの判断を待たずに実装へ進むこと
ENDIF
```

### ステップ 0.6: 開発ランタイムの構築（初回実装時のみ。再開時はスキップ）

```
IMPORTANT: このステップも言語・ランタイムマネージャー・Docker利用有無に関わらず共通で実行する。
  対応するのは planner が「開発ランタイム」節に書くセットアップコマンドの中身だけであり、
  このファイル（build/SKILL.md）自体は変更しない。

READ .craft/docs/plan.md の「開発ランタイム」セクション
  # フォーマット（agents/planner.md の出力テンプレート参照）:
  #   STACK識別子: <値> / 環境管理ツール: <値（mise・devbox・nix-shell・Docker等）>
  #   セットアップコマンド: ```bash ... ```（複数行、上から順に実行）
  #   検証コマンド: <値>（単一コマンド）

IF セクションが存在しない、または空欄（旧形式のplan.md等）:
  NOTE: 環境構築の情報源がない。既に環境構築済みの可能性が高い（再開時）。
  SKIP → ステップ0.7へ

ELIF 「環境管理ツール」の設定ファイル（.mise.toml〈mise〉・devbox.json〈devbox〉・
      shell.nix〈nix-shell〉・docker-compose.yml〈Docker〉等、記載された環境管理ツールに
      対応するファイル）が既に存在する:
  ASSERT: 「検証コマンド」が成功すること
  IF 成功: SKIP（再開時。既に構築済みのため再実行しない）→ ステップ0.7へ
  IF 失敗: GOTO 下記 ELSE節（「初回」ブロック）の IF FAILED 以降を実行する
    （RUNは実行せず、IF FAILED以降のエラー処理（自己診断・軽微な修正・エスカレーション）のみ適用する）

ELSE（初回。環境管理ツールの設定ファイルがまだ存在しない）:
  RUN: 「セットアップコマンド」に記載のコマンドをそのまま実行する
    （ランタイムのインストール・（フロントエンドがあれば）フレームワークのscaffold等を含む）
  ASSERT: 「検証コマンド」が成功すること
  CHECK（scaffold を使った場合。問題があれば直し、plan.md のセットアップコマンドにも反映する）:
    - package.json の `name` がプロジェクト名になっているか（一時ディレクトリで生成すると
      一時ディレクトリ名になることがある）
    - ホストにパッケージストア（`node_modules/.pnpm-store` 等）や不要なファイルが生成されていないか
      （Docker で実行する場合、ストアはコンテナ内に閉じる。ホストに出ていたら削除する）
    - 型定義（例: `@types/node`）のメジャーバージョンが、実行するランタイムと、テストランナーの
      peer 依存の範囲に合っているか
    - 依存を含む場合は、下記「依存を追加するとき」の確認も、この時点で行う

  IF FAILED:
    NOTE: 「開発ランタイム」節は planner 呼び出し時点の想定に基づく設計判断であり、
      実際に構築して初めて判明する相性問題（バージョン指定がレジストリに存在しない・
      OS/アーキテクチャ依存のビルド失敗等）が起こりうる。設計ミスとは限らないため、
      即座にユーザーへ丸投げせず、まず自己診断・軽微な修正を試みること（最大2回まで）。

    ANALYZE: エラー内容から原因を推定する（バージョン指定ミス・レジストリ未登録・
      OS依存のビルド失敗・ネットワーク等）
    IF 原因を特定でき、修正が軽微（バージョン変更・コマンドの誤り修正等）と判断できる:
      FIX: .craft/docs/plan.md の「開発ランタイム」節を実際に機能する内容に更新する
        （例: 固定バージョンをレジストリに実在する値に修正する）
      RETRY: セットアップコマンドを再実行する
      IF 2回試しても解決しない、または原因が特定できない:
        FOLLOW: 下記「エスカレーション」
    ELSE:
      FOLLOW: 下記「エスカレーション」

    --- エスカレーション ---
    REPORT TO USER: 何が・なぜ失敗したか（試した内容を含む）と選択肢
      1. 別のバージョン・ランタイムマネージャーに変更して再試行する
      2. 環境構築なしで進められる範囲（型チェック無し等）に一時的に縮小する
      3. 手動で環境構築してから再開する
    WAIT_FOR: ユーザーの判断
    IF 1（変更して再試行）:
      .craft/docs/plan.md の「開発ランタイム」節をユーザー指定の内容に更新してから、RUN（セットアップコマンド）から再開する
      IF このエスカレーション自体が3回目以上（ユーザー指定の内容でも解決しない）:
        REPORT: "ユーザー指定の内容でも解決しませんでした。手動での環境構築を推奨します。"
        STOP
    PROHIBITED: ユーザーの判断を待たずに次のステップへ進むこと
```

### ステップ 0.7: Makefile の準備

```
IMPORTANT: このステップは言語・ランタイムマネージャー・Docker利用有無に関わらず共通で実行する。
  以降のステップ（動作確認・ビルド確認・実画面レビュー等）は、言語別に分岐せず
  常に `make <target>` を呼ぶ。新しい言語・ランタイム・仮想化パターンが増えても、
  対応するのは planner が「開発コマンド」表に書く実行コマンドの中身だけであり、
  このファイル（build/SKILL.md）自体は変更しない。
  IMPORTANT: この原則はMakefile生成直後だけでなく、build フロー実行中ずっと守ること。
  `mise exec -- <コマンド>`・`cargo ...`・`pnpm ...`等を Makefile 経由せず直接実行しないこと。
  IMPORTANT: Makefile生成後に、表に無いコマンド（例: 音源・アセット再生成、特定のサブコマンド等）が
  実装中に必要になった場合は、直接実行せず対応するMakefileターゲットを追加してから使うこと。
  「Makefileにターゲットが無いから直接実行した」は誤り — 無ければ追加する。

NOTE（Docker を使う場合）:
  - macOS の Docker Desktop では、`docker-credential-desktop` が PATH に無く `docker pull` が失敗する
    ことがある。Makefile の先頭で `export PATH := $(PATH):/Applications/Docker.app/Contents/Resources/bin`
    のように補う（Docker の設定ファイルは変更しない）。シェルから docker を直接使うときも同様に PATH を補う。
  - 開発サーバーとビルドが同じ出力ディレクトリ（例: Next.js の `.next`）を共有していると、開発サーバーの
    起動中に `make build` を実行して表示が崩れることがある。ビルド用に出力先やボリュームを分ける。
    分けない場合は、README に「ビルド前に開発サーバーを止める」旨を書く。

READ .craft/docs/plan.md の「開発コマンド」セクション

IF EXISTS(Makefile):
  既存のMakefileを尊重する（上書きしない）。
  plan.mdの「開発コマンド」表とターゲット名が食い違う場合は、plan.md側を実態に合わせて修正する。

ELIF 「開発コマンド」セクションが存在し、表の「実行コマンド」列が埋まっている:
  表の内容から Makefile を生成する（dev/build/test/fmt/lint の5ターゲット、パターンは共通）:
    .PHONY: dev build test fmt lint
    <ターゲット名>:
    	<表の `make <ターゲット名>` 行の実行コマンド>
    （dev/build/test/fmt/lint の5つ全てについて上記パターンを展開する）

  VERIFY: 生成した Makefile に対して `make build` を試しに実行し、コマンド自体が見つかる
    （"No such file or directory" 等のシェルレベルのエラーにならない）ことを確認する。
    ビルド自体の成否は問わない（実装前のため失敗は正常）。シェルコマンドの記述自体が
    不正な場合は、該当行をユーザーに提示し修正を依頼する。

ELIF 「開発コマンド」セクションが存在するが、表の「実行コマンド」列が一部のみ埋まっている:
  埋まっている項目のみで Makefile を生成する。空欄のターゲットは
  `@echo '<ターゲット名>: plan.mdの開発コマンドセクションに実行コマンドが未記載です' && exit 1`
  をコマンドにする。
  REPORT TO USER: 空欄だったターゲット名を伝え、plan.mdの更新を提案する。

ELSE （「開発コマンド」セクションが無い、または完全に空欄 — 旧形式のplan.md・再開時等）:
  Makefileを生成しない。以降のステップでは下記「ステップ2 #フォールバック」の
  STACK別コマンドを使う。
```

### ステップ 1: テスト戦略の決定（STACK != "static" の場合のみ）

```
IF テスト環境が未セットアップ:
  RUN: tester エージェントを Agent ツール（サブエージェント、fresh general-purpose 等）で呼び出して
       テスト環境をセットアップする（vitest / pytest のセットアップ手順を案内する。Node.js のデフォルトは vitest 推奨）
       NOTE: tester はユーザーとの対話（ヒアリング）を必要としない機械的なタスクのため、
         Agent ツールでサブエージェントとして起動する（intake・designer とは異なり、
         メインClaudeが直接担当しない）。プロンプトにはこのセッションで把握済みの
         要件・技術スタック等を渡し、対象プロジェクトへのパスを明記すること。
  NOTE: 後付けでテスト環境を追加するとモック設計が困難になり、テストの書けないコードが残る。

  NOTE: tester は `subagent_type` として登録されていない。Agent ツールで general-purpose を起動し、
    プロンプトで `{SKILL_DIR}/agents/tester.md` を Read して定義に従うよう指示する
    （または定義の全文を貼る）。同じ tester を使い続ける場合は SendMessage で再開してよい。
    Agent ツールの effort パラメータには、`agents/tester.md` の frontmatter の `effort`（high）を指定する
    （general-purpose として起動するため、frontmatter の値は自動では適用されない）。
  IMPORTANT: tester（およびすべてのサブエージェント）の自己申告を信用しない。
    Red（失敗）・Green（成功）・テスト件数は、必ずメインが自分で `make test` / `make e2e` を実行して実測する
    （自己申告の件数が実測とずれた例がある。Red の確認を省略して実装に進まないこと）。

  READ {SKILL_DIR}/flows/build/tdd-policy.md ← 対象別のTDD必須/推奨判断を確認してから実装する
  IF READ FAILED:
    WARN: "tdd-policy.md が見つかりません。"
    以下の基準で代替判断する: ビジネスロジック・API・DB操作を含むステップは実装前にtester（TDDモード）を呼ぶ。UIコンポーネント・外部サービスの薄いラッパーは実装後にtester（補完モード）で良い。
```

### ステップ 2: 実装

```
IF .craft/docs/plan.md に「フィーチャートラック設計」セクションがある:
  FOLLOW: 下記「A. フェーズ実装（トラック設計あり）」
ELSE （トラック設計なし・小規模、または static）:
  FOLLOW: 下記「B. シンプルループ（トラック設計なし）」
```

NOTE（A・B 共通。再開用のメモ）: トラック設計ありは各フェーズ（1・2・3）の完了コミット時、シンプルループ（B）は区切りの良い
  ステップごとに、`.craft/docs/resume-notes.md` を更新する（現在地・次にやること・テストとビルドの結果。
  下記「中断する場合」の内容に準じる）。初回の作成時に、plan.md の冒頭へ「再開する前に resume-notes.md を読むこと」の
  1行も追記する（中断の手順3と同じ）。会話が長くなったときは、区切りの良いところ（フェーズの境目など）で、
  ユーザーに中断を提案する（利用枠やコンテキストの上限に達する前に、安全に中断できる状態にしておくため）。

#### A. フェーズ実装（トラック設計あり）

```
--- フェーズ1: クリティカルパス（シリアル） ---

.craft/docs/plan.md の「フェーズ1」ステップを順番に実装する。
各ステップ完了ごとに `make build` で型エラーがないことを確認する（Makefileが無い場合は
下記「#フォールバック」を参照）。

フェーズ1完了後:
  1. `make dev` で開発サーバーを起動し、ログイン〜基本ナビゲーションが動作することを確認する
  2. バグが見つかった場合は Bug-fix TDD 手順（{SKILL_DIR}/flows/build/tdd-policy.md）で修正してから commit すること
  3. 問題なければフェーズ1の成果を git commit する（フェーズ2の起点になる）

  git add -p  # 変更を確認しながらステージング
  git commit -m "フェーズ1: クリティカルパス実装完了"
  # 実際に実装した内容に合わせてメッセージを調整すること

--- フェーズ2: 並列フィーチャートラック（worktree 分離） ---

.craft/docs/plan.md の「フェーズ2」に定義された各トラックを、
**isolation: "worktree" + run_in_background: true** でバックグラウンド並列実行する。

worktree は新しいチェックアウトのため、`.env` など gitignore 対象のファイルは存在しない（依存関係も未インストール）。
  IF トラックの実装・テストに gitignore 対象のファイル（`.env`・ローカル設定等）が必要:
    リポジトリのルートの `.worktreeinclude` に列挙する（構文は `.gitignore` と同じ。作成する worktree にコピーされる）。
    小さいファイルだけにする（`node_modules` のような大きいディレクトリは入れない）。
    依存のインストールコマンドは CLAUDE.md（または plan.md の開発コマンド）に書かれているものを、各トラックが最初に実行する。
    PROHIBITED: 本番の認証情報・APIキーを `.worktreeinclude` に載せること

各トラックに渡すプロンプト:
READ {SKILL_DIR}/flows/new-project/phase2-prompt.md  ← フェーズ2開始直前に読む
IF READ FAILED:
  REPORT: "phase2-prompt.md が見つかりません。フェーズ2を開始できません。"
  STOP
（テンプレート内の [TRACK_NAME]・[ABSOLUTE_PATH]・[ORIGINAL_ROOT]（元のプロジェクトルート）・{SKILL_DIR} 等を実際の値に展開してから渡すこと）
各トラックの Agent 起動では、effort パラメータに medium を指定する。
  実装は中程度の推論で素早く出し、検証・レビュー系（ステップ1・5）は high で詰める分担にするため
  （検証とエッジケースの確認には高い effort が効き、実装そのものには過剰になりやすい）。

WAIT_FOR: 全トラックエージェントの完了報告を受け取ってから続きに進む
NOTE: トラックやバックグラウンド処理の完了を待つ間は、メインが読み取りだけの作業（文書、次のステップの準備）を進める。
  CI を使う案件では、CI の待機に `gh run watch` を使う。

全トラック完了後:
  FOR EACH completed_track:
    1. worktree で作成されたブランチの差分を確認する
    2. main ブランチにマージする
    3. コンフリクトがあれば解消する
    4. `make build` で統合ビルドを確認する

--- フェーズ3: 統合確認 ---

全トラックのマージ完了後:
  1. `make dev` で開発サーバーを起動する
  2. 主要フローを実機で確認する（一覧→登録→詳細→操作→ダッシュボード）
     IF 認証機能を含む:
       確認前にテストアカウントを作成し、メールアドレス・パスワード（またはログインURL）を
       ユーザーに提示すること。「ログインして確認してください」とだけ伝えて、
       ログイン可能なアカウントの提示を怠らないこと。
     IF デスクトップアプリ（Tauri・Electron 等）で、macOS 上で確認する場合:
       ユーザーに実機確認を頼む前に、`{SKILL_DIR}/flows/new-project/recipes/desktop-verify.md` を Read し、
       自動でできる範囲（ショートカット・ウィンドウ・トレイ・DB の確認）を済ませる。
       自動で確認できなかった項目だけを、ユーザーに頼む。他の OS は、手動確認表に回す。
  3. バグが見つかった場合は Bug-fix TDD 手順で修正すること:
     READ {SKILL_DIR}/flows/build/tdd-policy.md の「Bug-fix TDD 手順」
  4. `git commit` で統合完了を記録する

フェーズ3完了後は、ステップ3（HAS_FRONTEND が true の場合の実画面レビュー）以降を、番号順に進める。
```

#### 依存を追加するとき（A・B 共通。初回のセットアップ時、および実装中の追加時）

```
追加した依存の組み合わせが、実装を始める前にビルドできることを、空のプロジェクト（または最小の呼び出しだけ）で
確認する（Rust は `cargo check`）。必須の feature の見落とし（無いとコンパイルエラーになる crate など）は、
実装の途中で発覚すると手戻りが大きい。planner の計画に feature の指定が無い場合は、docs.rs 等で必須の feature を確認する。
```

#### 実装時の確認項目（A・B 共通。UI・日付・非同期通信を含む場合）

```
NOTE: 次の問題は、実装後のレビューで初めて見つかると手戻りが大きい（E2E の追加や状態管理の作り直し）。
  実装・テスト計画の段階で、該当するものを確認項目にして、実装と同時にテストを書くこと。
- 非同期の一覧再取得: 応答に世代番号を付け、古い応答は捨てる。変更系（追加・更新・削除）の実行中や、
  再取得の開始後に完了した変更があるときは、その応答で状態を上書きしない（完了後に取り直す）。
  `await` をまたいで state を読まない（ref で同期的に読む）。
- 送信中の状態: 二重送信を防ぐ。ダイアログは送信中に Esc・背景クリックで閉じない。ボタンを `disabled` に
  するとフォーカスが外れるため、フォーカスを保ちたい要素は `aria-disabled` と押下の無視にする。
  再試行時は古いエラー表示を消す。要素が消える操作（削除など）の後は、フォーカスの行き先を明示する。
- 日付・時刻: ブラウザ（ローカル）とサーバー（UTC）のずれ、日付またぎ（0 時前後）、タイムゾーンの変更で
  日付が戻る場合を扱う。画面に表示する日付は、同じ応答から同時に更新する（行ごとにずれない）。
  タブを開いたまま日付が変わる場合は、定期検知と操作前の検知で全体を更新する。
  テストは時計を固定して境界（0 時台・月またぎ・うるう日）を確認する。
- 文字列入力: Unicode 正規化（NFC）、見えない文字だけの入力、対の無いサロゲートを扱う。
- 非同期の再現テスト（E2E）: ネットワークの応答を保留・手動で解放する方式で書く（固定 sleep は使わない）。
  保留の状態を数えるヘルパーは、値をその場で読み直す（呼び出し時点の値を固定で比較しない）。
```

#### B. シンプルループ（トラック設計なし）

```
REPEAT:
  未着手のステップを .craft/docs/plan.md の順番で1件選ぶ
  実装する
    IF STACK == "static":
      セクション単位（.astro コンポーネント）で実装する。
      一気に全セクションを実装しない（問題の原因特定が困難になるため）。
      レスポンシブ対応は必ずモバイルファーストで実装する:
        - iPhone の論理ピクセル幅は 375〜430px。`@media (max-width: 480px)` は機能しないことがある
        - ブレークポイントは `768px`（タブレット境界）を基準にする
        - `width` / `max-width` に CSS カスタムプロパティを `calc()` で使う場合は展開後の値で検証する
        - CTA ボタンが画面幅を超えない保証: `max-width: 90%` + `box-sizing: border-box` を基本形にする
    IF 外部依存（Firebase・外部API・認証基盤等）が未接続:
      モックで実装し、CLAUDE.md に接続手順を記録する

  動作確認: `make dev` で起動・表示確認（Makefileが無い場合は下記「#フォールバック」）

  `make build` を実行する
  IF 失敗:
    REPORT: エラー内容を報告する
    修正してから次に進む

  IF .craft/docs/plan.md の該当ステップを「完了」にマークする

  IF STACK == "static" かつ 今回のステップでユーザーが直接目にする画面要素
     （新規ページ・大きな新規コンポーネント・見た目や操作が変わる変更）を実装した:
    IF Playwright MCP が使える:
      スクリーンショットを撮影してユーザーに共有する
    ELSE:
      dev サーバーが未起動なら起動してから（既に起動中ならそのまま使う）、URLと
      何を確認できる状態か（例:「◯◯セクションが表示できます」）を1〜2文で共有する
    NOTE: 大がかりな承認は不要。全セクション実装し終えてから初めて画面を見せる、という
      進め方を避け、進捗が随時見える状態を保つことが目的。ユーザーからの割り込み・
      軌道修正があれば都度反映してから次のステップに進む
    IF 認証機能を含む画面を実装した:
      確認前にテストアカウントを作成し、メールアドレス・パスワード（またはログインURL）を
      ユーザーに提示すること。「ログインして確認してください」とだけ伝えないこと。
UNTIL 未着手のステップがなくなる
```

#### フォールバック（.craft/docs/plan.md に「開発コマンド」セクションが無い場合のみ）

ステップ0.7でMakefileが生成できなかった場合（旧形式のplan.md・再開時等）に限り使う。
通常は `make build` / `make dev` を使うこと。

| STACK | ビルド確認 | 補足 |
|---|---|---|
| node | `mise exec -- pnpm build` | Node.js固有の再開時注意点: `{SKILL_DIR}/flows/new-project/agent-chain.md` の「Node.js / Webアプリ固有の再開時注意点」を参照 |
| flutter | `mise exec -- flutter analyze` | コマンド読み替え・既知の依存競合: `{SKILL_DIR}/flows/new-app/flutter-notes.md` を参照 |
| static | `mise exec -- pnpm build` | — |
| その他（Rust等） | 言語標準のビルドコマンド（例: `cargo build`）をmise経由等で実行 | plan.mdの「開発コマンド」セクションが本来の情報源。フォールバックが発生した場合はplan.mdの再生成を検討する |

### ステップ 3: 実画面レビュー（HAS_FRONTEND == true の場合）

```
IF STACK == "static":
  全セクション完了後、Playwright MCP が使える場合はスクリーンショットで最終確認する
ELSE （フロントエンドあり）:
  RUN: designer エージェントを呼び出す
    NOTE: designer は Agent ツール（サブエージェント）で起動禁止。メインClaudeが直接担当する
      （ユーザーとの対話・デザイン判断の連続性が必要なため。intake と同じ扱い）。
    a. Playwright MCP でスクリーンショットを撮影
    b. デザインブリーフ・デザインシステムとの差異を確認・修正する

IF Playwright MCP が使えない（未起動・未承認等）:
  NOTE: Chrome 拡張は、ウィンドウ幅を変えても表示幅が変わらない。狭い幅は、同一オリジンの `iframe`（幅 390px、
    `position:fixed`）に dev サーバーのページを読み込み、`contentDocument` の `scrollWidth` と `clientWidth`、
    見出しの左端、文字サイズ・コントラストを JS で測る（static の最終確認の代替になる）。
  NOTE: Chrome 拡張（claude-in-chrome）はウィンドウ幅を変えても表示幅（viewport）が変わらず、
    スマホ幅（400px 前後）やダークモード（prefers-color-scheme）の確認に使えない。
    これらの確認が必要なときは、拡張に頼らず、次の Playwright 代替を使う。
  IF E2E の基盤（Playwright）がある:
    FALLBACK（優先）: E2E 実行環境（Docker の Playwright イメージ等）で一時スクリプトを実行し、
      ビューポート幅（例: 900 / 400）× 配色（light / dark）の組み合わせでスクリーンショットを撮って
      Read で目視確認する。スクリプトと画像は git 管理外の場所（.craft/shots/ 等）に置き、
      `document.documentElement.scrollWidth` と `clientWidth` を記録して横スクロールの有無も確認する。
      撮影用のデータは、ブラウザと同じタイムゾーン・日付で作る（コンテナの UTC のままだと日付がずれる）。
  ELSE:
    FALLBACK: `make dev` でサーバーを起動し、curl 等でHTTPレベルの動作確認を行う
    （リクエスト送信 → レスポンスのステータス・本文に想定した要素が含まれるかを確認）
  REPORT TO USER: スクリーンショットではなくHTTPフロー確認で代替したことを明記する
  IF 認証機能を含む:
    テストアカウントを作成し、メールアドレス・パスワードをユーザーに提示してから確認すること
```

### ステップ 4: 深いレビューの案内（オプション、HAS_REVIEW_CHAIN == true の場合のみ）

```
NOTE: `/code-review ultra`（旧 `/ultrareview`）は、ユーザーだけが起動できる課金コマンドで、
  Claude からは起動できない。ここでは実行せず、完了報告に1行で案内するだけにする。
SET ULTRA_HINT = true
  # ステップ6の完了報告に「より深いレビューが必要なら `/code-review ultra` を実行できます
  # （課金あり・ユーザー操作）。観点: コンポーネント設計・アクセシビリティ・型安全性」と1行添える
CONTINUE: ステップ5へ（待たない）
```

### ステップ 5: レビューチェーン（HAS_REVIEW_CHAIN == true の場合のみ）

```
.craft/docs/plan.md 冒頭の「レビュートラック」宣言（A/B/C）を確認する。
IF 宣言が見つからない（トラック未宣言の計画）:
  SET レビュートラック = "C"（安全側に倒し、フルチェーンを適用する）

レビュートラックに応じて以下の順に呼び出す（各エージェントは直列に、前の完了を待ってから次を呼び出す。並列実行はしない）:
  A（軽量）: verify → code-reviewer
  B（標準）: verify → qa → code-reviewer
  C（フル）: verify → security-reviewer → qa → code-reviewer → adversarial-reviewer（条件つき。下記）

qa の省略（B・C）: plan.md の「テスト」にトリガー行の一覧があり、次の3つが全て確認できる場合は、qa を起動しない。
  1. 一覧の全行について、テスト名に `T<番号>_` を含むテストが、grep で見つかる
  2. 全テストが通っている（ステップ2の結果）
  3. 一覧の行に、異常系のテストが含まれる
  省略した場合は、完了報告に「qa を省略（トリガー行の充足を確認）」と書く。1つでも欠ければ、通常どおり起動する。

NOTE: これらのレビュー系エージェントは全て Agent ツール（サブエージェント、fresh general-purpose 等）
  で起動すること。intake・designer と異なりユーザーとの対話を必要とせず、むしろ
  「このセッションでの実装の経緯を知らない、独立した視点」であることが指摘の質に直結する
  （特に adversarial-reviewer は他エージェントの結果を参照せず自身の分析のみで判断する設計）。

レビューの起動前に行うこと（番号順）:
  1. 実機でしか分からない確認項目（ウィンドウ・トレイ・ショートカット・見た目・OS 固有の挙動など、
     コードを読むだけでは分からないもの）の手動確認表を作り、ユーザーに渡す。レビューにはこの種の不具合の
     発見を期待しない（実機で見つかった不具合を、レビューが見つけられなかった例がある）。
  2. メインが `make test` と `make lint`（E2E があれば `make e2e`）を1回だけ実行し、結果（成否・件数・失敗の抜粋）を得る。
     依存の監査や `actionlint` のターゲット（`make` 経由）があれば、同様に1回だけ実行する。
     失敗がある場合は、レビューを起動する前に修正する（Bug-fix TDD）。修正しない既知の失敗は、依頼文の「既知の事項」に入れる。
     レビュー側は再実行しない（重いビルドを、レビューの本数分、繰り返さないため。例外は review-common.md に従う）。
  3. `{SKILL_DIR}/agents/review-common.md` を Read し、その内容（担当範囲の排他、出力の表、低の指摘の扱い、
     未確認のルール）を、各依頼文に貼り込む（`{SKILL_DIR}` は展開済みの絶対パスにして渡す。
     サブエージェントはプレースホルダーを解決できない）。
  4. 各依頼文に入れるもの（探索を減らすため）:
     - 役割定義（agents/<name>.md）と、対象プロジェクトの絶対パス
     - 変更したファイルの一覧（`git diff --stat` や、フェーズごとのコミット範囲）
     - モジュール構成（CLAUDE.md の「構成」節への参照）
     - 既知の事項（意図的な設計判断、ADR の場所、すでに対応済みの指摘）
     - 今回実行するレビューの一覧（例: verify、qa、code-reviewer。code-reviewer が security-reviewer の実行有無を判断するため）
     - 手順2の実行結果（「実行済み」と明記）
     - 「`.craft/docs/resume-notes.md` と他のレビューの結果は読まない」の一文（resume-notes.md はフェーズごとに
       更新され、レビュー時には常に存在する。他のレビューの結果は、レビュー対象のディレクトリに置かない）
     - 前段エージェントの指摘内容（再レビュー時のみ。adversarial-reviewer には渡さない）
  5. Agent ツールの `effort` と `model` パラメータには、呼び出すエージェントファイル（agents/<name>.md）の
     frontmatter の `effort`（verify・qa・code-reviewer・security-reviewer・adversarial-reviewer は high）と
     `model`（verify は haiku、他は sonnet）を指定する。
     general-purpose として起動するため、frontmatter の値は自動では適用されない。

NOTE: adversarial-reviewer（トラックCのみ）は、暗号・OS の権限（キーチェーン、管理者権限、アクセシビリティ権限など）・
  配布ワークフロー（署名・リリース）のいずれかが変更に関わるときだけ実行する。変更ファイルの一覧と plan.md の
  リスクから判定し、判断に迷う場合は実行する。関わらないときは、security-reviewer と重複するので省略する。
  実行する場合は、他エージェントの承認結果に関わらず独立して判定するため、先行エージェントが全て承認済みでも省略しないこと。

IF いずれかのエージェントの判定が、review-common.md の「判定の区分」で「承認」以外（条件つき承認、要対応）だった:
  REPORT TO USER: 指摘内容の要約と、対応してからステップ6に進むか・現状のまま進めるかの確認
  WAIT_FOR: ユーザーの判断
  IF 対応する: 修正してから該当エージェントを再度呼び出し、承認を得てからステップ6へ進む
    再レビューは、前回のレビュー以降の差分だけを対象にする（全体を読み直させない）。
    確認するのは、前回の指摘が実際に直ったかと、修正が新しい欠陥を入れていないかの2点。
    省略しないこと（修正後の再レビューを省略し、リスクが残った例がある）。
```

### ステップ 6: CLAUDE.md・README.md 生成 + クリーンアップ

```
# Stop フック（.claude/hooks/on-stop-complete.sh）の対象にするため、完了処理の開始を記録する。
# このマーカーがある間、CLAUDE.md・README.md・plan.md が欠けたままではターンを終えられない
# （フックが差し戻す。連続の差し戻しは Claude Code 側の上限で打ち切られる）
RUN: mkdir -p .craft/docs && touch .craft/docs/.completing

--- CLAUDE.md ---

NOTE(STACK == "static"): `pnpm create astro@latest` はCLAUDE.md（AGENTS.mdへのsymlink）を
  必ず生成するため、NOT EXISTS のみで判定すると常にスキップされプロジェクト固有の記載が
  一切残らない。EXISTS の場合でも中身を確認し、プロジェクト名・目的など固有の情報が
  含まれていなければ「汎用スキャフォールドのみ」とみなし追記対象とする。

IF NOT EXISTS(CLAUDE.md) OR （EXISTS するが プロジェクト名・目的など固有の情報を含まない汎用スキャフォールドのみ）:
  IF EXISTS(CLAUDE.md):
    READ CLAUDE.md（symlink先。通常は AGENTS.md）
    PREPEND（既存内容の前に、プロジェクト固有セクションとして挿入する。既存の汎用ガイドは保持する）
  ELSE:
    WRITE CLAUDE.md based on actual session context.

  INCLUDE（実際の値のみ。プレースホルダー禁止）:
    - プロジェクト名・目的（1〜2文）
    - スタック（実際に使う言語・フレームワーク・主要ライブラリ）
    - 開発コマンド（`make dev`/`make test`/`make build`等。.craft/docs/plan.md の「開発コマンド」セクション参照）
      起動・動作確認の依頼では、runスキル（内蔵の`/run`、および`.claude/skills/run-*`）ではなく
      上記コマンドを直接使うよう明記する
    - IF HAS_REVIEW_CHAIN: アーキテクチャ（採用パターン名・ディレクトリ構造のポイント・レイヤー間の依存の向き）
    - プロジェクト固有の制約（DBエンジン・実行環境の制限など）
    - .craft/docs/plan.md を参照するよう一言書く
    - IF STACK == "flutter": Flutter/Firebase 固有の記載事項
      READ {SKILL_DIR}/flows/new-app/flutter-notes.md の「CLAUDE.md に含める Flutter/Firebase 固有の記載事項」

  OMIT（書かない）:
    - 本番の認証情報・APIキー・パスワード・実在するユーザー情報
    - TODO・プレースホルダー
    - IF STACK == "static": DB・API・TDD・リリースプランナーなど不要なルール

  LIMIT: STACK == "static" なら40行以内、それ以外は60行以内
  ASSERT EXISTS(CLAUDE.md)

--- README.md ---

IF NOT EXISTS(README.md) OR （EXISTS するが scaffold の汎用 README のまま。例: Astro の "Astro Starter Kit"、プロジェクト名・目的の記載なし）:
  WRITE README.md based on actual session context（汎用 README は置き換える）。

  INCLUDE:
    - 概要（1〜2文）
    - 前提条件（mise・実際のランタイムバージョン）
    - セットアップ手順（git clone 〜 依存インストール 〜 .env 設定（あれば）。一度だけ行う導入作業）
    - コマンド一覧（dev / build / test 等）
    - IF STACK == "node": 環境変数（キー名と説明のみ。実際の値は書かない）
    - IF HAS_FRONTEND == true、またはCLIツール等の実行体がある場合:
      「使い方」をセットアップ手順とは独立した節にする。
      IMPORTANT: セットアップ手順（一度だけの導入作業）と混同しないこと。
      内容は「できあがったものを実際にどう使うか」:
        - デスクトップアプリ: 起動後の見た目・常駐の仕方・主要な操作・終了方法
        - CLIツール: 主要なサブコマンドと使用例
        - Webアプリ: 主要画面への到達方法・ログイン要否
        - 外部イベント/Webhookで動く実装（本アプリ自身がHooks等の受け口を持つ場合）:
          何がどう起きると反応するのか、本番の引き金を実際に発生させて確認する手順
          （上記「検証の真正性」で未検証だった場合は特に重要）

  OMIT: 本番の認証情報・APIキー・パスワード
  ASSERT EXISTS(README.md)

--- .craft/docs/plan.md の更新 ---

完了したステップをすべて「完了」にマークしてから保存する。
resume-notes.md がある場合は、完了の記録に書き換え、plan.md 冒頭の再開用の1行を外す。
NOTE: build フローの再開（/craft で「続きをお願いします」）は .craft/docs/plan.md の存在に依存する。

--- public/ クリーンアップ（HAS_FRONTEND == true かつ STACK == "node" の場合） ---

FOREACH file IN [vercel.svg, next.svg, window.svg, file.svg, globe.svg]:
  IF EXISTS(public/<file>):
    IF NOT REFERENCED IN src/（Grep による静的文字列一致。動的パス構築の参照は検出できない場合がある）:
      候補に追加
    ENDIF
  ENDIF
ENDFOREACH
IF 削除候補が1件以上ある:
  REPORT TO USER: 削除候補ファイル一覧と「Grepでの参照チェックのみのため、動的にパスを組み立てて参照している場合は検出できない」旨を伝える
  WAIT_FOR: ユーザーの承認
  IF 承認: 候補を削除する

--- 検証の真正性（完了報告の前に必ず自問する） ---

「この機能が実際に使われるとき、引き金を引くのは誰か・何か？」を自問する。

- 答えが「このセッション自身（ツール呼び出しで直接発火できる）」→ 通常の動作確認でよい
- 答えが「別プロセス・別セッション・外部サービス・実際のユーザー操作など、
  このセッションから直接は発火できないもの」→ curl・テスト用ペイロード送信・
  モック呼び出し等での確認は「受信側の実装が正しいことの確認」にすぎない。
  「本番の引き金から本当に届くか」はまだ確認できていない
  （Webhook・Hook・cron・外部センサー・他ユーザーの操作等、個々のシナリオを
  列挙してルール化するのではなく、常にこの自問1つで判定すること）

IF 引き金が現在のセッションから直接発火できない:
  完了報告で以下を明確に分けて記載する（詳細は下記「完了報告」参照）:
    - 検証済み: [対象]の受信・処理ロジックは正しく動作する（検証方法: [curl等の手段]）
    - 未検証: 本番の引き金（[具体的に誰が・何をすれば発生するか]）からの動作
  IMPORTANT: 未検証の項目を「動作確認済み」「完了」と表現しないこと。
  ユーザー自身が本番の引き金を実際に発生させて確認できる具体的な手順
  （何をすればよいか・成功をどう見分けるか）を完了報告に含めること

--- 完了報告 ---

ASSERT: CLAUDE.md・README.md・.craft/docs/plan.md が全て存在すること（自己検証。いずれか欠けている場合は該当セクションに戻って再実行する）
RUN: rm -f .craft/docs/.completing   # Stop フックの確認対象から外す（以降は通常の会話）

IF HAS_FRONTEND == true:
  ENSURE: 開発サーバーが起動中であること
    IF 停止中: `make dev` をバックグラウンドで起動してから続ける
    IF 起動中: そのまま続ける
  NOTE: 「完了しました」と伝える時点でサーバーが止まっていると、ユーザーがブラウザを
    開いても確認できない。起動状態を必ず揃えてから報告すること。

  IF 認証機能を含む（plan.md に認証・ログイン・セッション等の記述がある）:
    RUN: `make seed` でテストユーザーを作成する
      IF `make seed` が存在しない:
        NOTE: curl・psql・seed スクリプト等、利用可能な手段でテストユーザーを1件作成する
    ASSERT: テストユーザーの作成に成功したこと（既存ユーザーとして出力された場合も許容）

REPORT TO USER:
  実装が完了しました。
  IF HAS_FRONTEND == true:
    - サーバー起動中: {plan.md の APP_PORT または 8080 等の実際のポート番号で URL を明示}
      例: http://localhost:8080
    IF 認証機能を含む:
      - テストユーザー: ユーザー名 / パスワード（make seed の出力をそのまま掲載）
    - 停止方法を明記すること（例: 「Ctrl+Cで終了」「`pkill -f <プロセス名>`」等、実際に有効な手段）。
      停止を頼まれたら、停止コマンドの後に `lsof -ti :<ポート>` でポートが空いたことを確認する（`astro dev stop` の後もプロセスが残ることがあった）。
      なお、完了報告の時点でサーバーを止めたままにしないこと（上の ENSURE。ユーザーが確認する前に停止しない）。
      IMPORTANT: デスクトップアプリ（Tauri/Electron等）でウィンドウを閉じてもプロセスが
      常駐し続ける設計の場合は特に必須。「ウィンドウを閉じれば終わる」と誤解されないよう、
      実際に必要な操作（アプリメニューから終了・プロセスをkill等）を伝えること
  NOTE: サーバー状態（起動中 or 停止中）を必ず明記すること。
    「動作確認できます」だけでは不十分。
  IF ULTRA_HINT（ステップ4で設定）:
    1行添える: 「より深いレビューが必要なら `/code-review ultra` を実行できます（課金あり・ユーザー操作）」
  IF 上記「検証の真正性」で未検証の項目があった:
    「検証済み」と「未検証（本番の引き金からの動作）」を項目ごとに分けて明記し、
    未検証分の具体的な確認手順（誰が・何をすればよいか）を併記すること。
    IMPORTANT: 未検証の項目が残る状態を「完了しました」の一言だけで済ませないこと。

--- 完成物の解説ガイド（任意） ---

REPORT TO USER後、追加で確認する:
「プロジェクトの仕組みを説明するガイドを作りますか？」

IF ユーザーが希望した:
  インストールされているスキル一覧を確認し、ドキュメント・ガイド生成用途に
  使えるスキル（description に HTML/Markdown 生成・ブリーフィング等の記載があるもの）を探す。
  IF 該当するスキルが見つかった:
    「[スキル名]スキルでガイドを作成しますが、よいですか？」とユーザーに確認してから使う
  ELSE:
    Claude自身の判断で簡潔なMarkdown（概要・アーキテクチャ・使い方）を直接Writeする

  IF 未完了タスクが残っている状態で終了する場合:
    SAVE TO MEMORY（auto-memory に記録）は不要（.craft/docs/plan.md に記録済みのため）
```

### 中断する場合（コンテキスト・利用枠の上限、ユーザーの都合など）

```
IF 実装の途中でユーザーが中断を希望した、または、コンテキストや利用枠の残りが少なく
   次の大きなステップを完了できない見込みの場合:
  1. 現在のテスト・lint・ビルドが通る状態にして、変更を git commit する（コミットしてよいか確認する）
  2. `.craft/docs/resume-notes.md` を作成（または更新）する。内容:
     - 再開の仕方（作業ディレクトリ、「/craft plan.md の実装を再開して」と依頼すること）
     - 現在地（完了したステップ、次のステップ、テスト・ビルドの結果、開発サーバーの状態、git の状態）
     - 次にやること（回答待ちの質問があればその内容と推奨案を含める）
     - 環境メモ（コマンドの実行方法、PATH の補完、後片付けの方法）
     - 手順上の注意（サブエージェントの自己申告は実測で確認する、など）
  3. `.craft/docs/plan.md` の冒頭に「再開する前に `.craft/docs/resume-notes.md` を読むこと」と1行追記する
     （build フローは必ず plan.md を読むため、メモの存在を見落とさない）
  4. 起動中の開発サーバー・コンテナを停止する
  5. 区切り行（`[craft] build フローを〇〇の途中で一時中断しました`）を出す
再開して完了したら、メモを完了の記録に書き換え、plan.md の再開用の1行を外す。
```


# 図解・HTML詳細（output-briefから参照）

出力形式がHTML、または図解（Mermaid/viz-*）を含める場合にのみ読む。CSV/JSON/プレーンMarkdownでは不要。

## 図解を含める場合

**HTML出力の場合、まず `$SKILL_DIR/assets/component-library.html` の viz-*コンポーネント（外部ライブラリ不使用・CSS/HTML/インラインSVGのみ）で代替できないか検討する。保存先を問わず（Artifact公開でもファイル保存でも）こちらを優先する:**

| 図の種類 | 代替コンポーネント |
|---|---|
| 線形フロー | `.flow`/`.flow-step`/`.flow-arrow`（既存）または 9番の分岐パターンを直線に簡略化 |
| 条件分岐（if/else） | component-library.html 9番（`.viz-diagram` + SVG） |
| シーケンス図 | component-library.html 10番 |
| 階層・組織図 | component-library.html 11番（`.viz-tree`、ネストした`<ul>`） |
| 状態遷移図 | component-library.html 12番 |
| ガントチャート | component-library.html 13番（`.viz-gantt`） |
| 画面遷移図 | component-library.html 14番 |
| クラス図（UML） | component-library.html 15番 |
| ER図（エンティティ関連図） | component-library.html 16番 |
| ユースケース図（UML） | component-library.html 17番 |
| アクティビティ図（UML） | component-library.html 18番 |
| コンポーネント図（UML） | component-library.html 19番 |

`Read` で component-library.html を参照し、該当するSVG/HTMLパターンをコピーして、ノード・ラベル・座標を内容に合わせて調整する。クラスは `viz-` 名前空間なのでレイアウトサンプルの既存クラスと衝突しない。CSS変数（--accent 等）を通じて選択済みのカラーテーマに自動追従するため色指定は不要。

**上記でカバーできない図（クラス図・ER図・複雑な依存関係グラフ等）が必要な場合、またはMarkdown出力の場合のみ**、以下の通りMermaidを検討する:

IF 保存先が「Artifactとして公開」を含む:
  **PROHIBITED: MermaidのCDN読み込み（`<script src="https://cdn.jsdelivr.net/...">`）を使うこと。**
  理由: SKILL.md Step4のArtifact外部CDN禁止ルールに同じ（CSPでブロックされ、同じ`<script>`ブロック内の他の初期化コードも巻き添えで止まる）。
  viz-*コンポーネントでも表現できない図が必要な場合は、Mermaid図を諦めるかArtifact公開を諦めるかをユーザーに確認する。
ELSE:
  - **HTML**: `<head>` に `<script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>` を追加し、本文に `<div class="mermaid">...</div>` で図を記述する。出力用 `<script>` に `mermaid.initialize({startOnLoad:true, theme:'neutral'})` を含める。
  - **Markdown**: ` ```mermaid ` フェンスドコードブロックで記述する（GitHub/GitLab 等のビューアでネイティブ表示される）。Markdown出力ではviz-*コンポーネント（HTML/CSS）が使えないため、図解が必要な場合は常にMermaidを使う。
  - 図の種類（flowchart / sequenceDiagram / classDiagram 等）は内容に応じて選択する。
  - **quadrantChart の文字エンコーディング**: title・axis・quadrant・ポイント名に日本語等のUnicode文字を使う場合はダブルクォートで囲む（`"テキスト"`）。囲まないと `Syntax error in text` になる（flowchart 等の他の図種では不要）。
  - **HTML でのキャプション**: 図の読み方や補足を添える場合は `<div class="mermaid">` の直後に `<span class="mermaid-caption">補足テキスト</span>` を置く。CSS は全テーマに組み込み済み。

### AWS/GCPアーキテクチャ構成図

AWS/GCPのサービス構成図・アーキテクチャ図が必要な場合、viz-diagram（矢印・ノード枠・ラベルの手描きSVG）のノードの中に、AWS/GCP公式アイコンを**改変せずそのまま**配置する方式を使う（汎用のviz-diagramノードより実サービスとして正確に伝わる）。

**IMPORTANT: ライセンス制約（AWS/GCPとも公式に詳細な利用規約文書は存在しないが、以下を守れば「アーキテクチャ図作成用に提供している」という両社の提供意図の範囲内に収まる）**
- **PROHIBITED: アイコンの改変**（色・比率・パスの変更。ノードサイズに合わせた `scale()` 変換のみ許可）
- **PROHIBITED: アイコンを単体で抽出・再配布可能な形で提供すること**（常にアーキテクチャ図の一部として埋め込む。アイコンファイル単体をユーザーに渡す用途では使わない）
- アーキテクチャ図の文脈でのみ使用する（サービスと無関係な装飾用途に使わない）

**同梱アイコン**（`$SKILL_DIR/assets/aws-icons/` `$SKILL_DIR/assets/gcp-icons/`。`Read` して `<g id="art">...</g>` 部分を viz-diagram のノード内に `<g transform="translate(x,y) scale(s)">` で埋め込む）:

AWS（80×80 viewBox、サービスカテゴリ色の正方形背景+白アイコン。背景ごと配置すればよい）:

| サービス | ファイル | サービス | ファイル |
|---|---|---|---|
| EC2 | `ec2.svg` | Route 53 | `route53.svg` |
| Auto Scaling | `auto-scaling.svg` | SQS | `sqs.svg` |
| Lambda | `lambda.svg` | SNS | `sns.svg` |
| RDS | `rds.svg` | ECS | `ecs.svg` |
| DynamoDB | `dynamodb.svg` | EKS | `eks.svg` |
| ElastiCache | `elasticache.svg` | IAM | `iam.svg` |
| VPC | `vpc.svg` | CloudWatch | `cloudwatch.svg` |
| ALB (Elastic Load Balancing) | `alb.svg` | S3 | `s3.svg` |
| CloudFront | `cloudfront.svg` | API Gateway | `api-gateway.svg` |

GCP（512×512 viewBox、透明背景+複数色。2025年のアイコン刷新で個別サービスアイコンは主要コアプロダクトのみに整理され、それ以外は同一カテゴリ内で1つのアイコンを共有する）:

| コアプロダクト（サービス固有） | ファイル |
|---|---|
| Compute Engine | `compute-engine.svg` |
| Cloud Storage | `cloud-storage.svg` |
| Cloud Run | `cloud-run.svg` |
| GKE | `gke.svg` |
| BigQuery | `bigquery.svg` |
| Cloud SQL | `cloud-sql.svg` |
| Cloud Spanner | `cloud-spanner.svg` |
| AlloyDB | `alloydb.svg` |

**IMPORTANT: 「コアプロダクト」は公式PDF（`google-cloud-product-icons.pdf`、Google Cloud公式サイトで配布）内で `*` 表記されたサービスで、専用のユニークアイコンを持つ。カテゴリアイコンで代用してよいのは、そのサービスがコアプロダクト一覧に含まれない場合のみ。同梱にない `*` 付きサービスが必要な場合は、カテゴリアイコンで済ませず後述の「同梱にないアイコンの取得」で `Unique Icons/` 配下から専用アイコンを探す。**

| カテゴリ（複数サービス共有） | 該当サービス例 | ファイル |
|---|---|---|
| Networking | Cloud Load Balancing, Cloud CDN, Cloud VPN 等 | `networking.svg` |
| Databases | Firestore, Memorystore, Bigtable, Datastore 等（Cloud SQL/Spanner/AlloyDBはコアプロダクトのため上表を使う） | `databases.svg` |
| Serverless Computing | Cloud Functions, App Engine 等 | `serverless-computing.svg` |
| Containers | GKE以外のコンテナ関連サービス | `containers.svg` |
| Security Identity | Cloud IAM, Secret Manager 等 | `security-identity.svg` |
| Storage | Filestore, Persistent Disk 等 | `storage.svg` |
| Integration Services | Pub/Sub, Workflows 等 | `integration-services.svg` |
| DevOps | Artifact Registry, Cloud Build, Cloud Deploy, Container Registry 等 | `devops.svg` |
| Management Tools | Cloud Monitoring, Cloud Logging 等 | `management-tools.svg` |
| AI/Machine Learning | Vertex AI以外のAI/ML関連サービス | `ai-machine-learning.svg` |

同一カテゴリを複数サービスに使う図（例: FirestoreとMemorystoreを両方使う図）では、同じアイコンが重複してもラベルテキストで区別する。

**同梱にないアイコンの取得**（`SCRATCH_DIR` にダウンロードし、同一セッション内は再取得しない）:

AWS:
```bash
ZIP_URL=$(curl -sL "https://aws.amazon.com/architecture/icons/" | grep -oE 'https://d1\.awsstatic\.com[^"]*Icon-package[^"]*\.zip' | head -1)
curl -sL "$ZIP_URL" -o "$SCRATCH_DIR/aws-icons.zip"
unzip -l "$SCRATCH_DIR/aws-icons.zip" | grep -i "<検索したいサービス名>_64.svg"
unzip -o -j "$SCRATCH_DIR/aws-icons.zip" "<上記で見つかったパス>" -d "$SCRATCH_DIR/aws-icons/"
```

GCP:
```bash
curl -sL "https://services.google.com/fh/files/misc/core-products-icons.zip" -o "$SCRATCH_DIR/gcp-core.zip"
curl -sL "https://services.google.com/fh/files/misc/category-icons.zip" -o "$SCRATCH_DIR/gcp-category.zip"
unzip -l "$SCRATCH_DIR/gcp-core.zip" "$SCRATCH_DIR/gcp-category.zip" | grep -i "<検索したいサービス名>"
```

**IMPORTANT: GCPアイコンのクラス名衝突**
GCPアイコンSVGは `<style>` 内で `.st0`〜`.st4` 等の汎用クラス名を使っており、複数アイコンを同一HTML文書に埋め込むとクラス名が衝突し、意図しない色が適用される。同梱アイコン（`assets/gcp-icons/`）はファイル名由来のprefixで既にユニーク化済み（例: `.compute-engine-st1`）なのでそのまま使えるが、都度ダウンロードしたアイコンを使う場合は埋め込み前に同様のprefix化を行う:
```bash
sed -i '' -E "s/\.st([0-9])/.<ユニークな接頭辞>-st\1/g; s/class=\"st([0-9])\"/class=\"<ユニークな接頭辞>-st\1\"/g" "<対象SVGファイル>"
```
AWSアイコンはクラス名を使わないため、この対策は不要。

**ノードへのアイコン配置（上下余白のバランス）**
ノード枠（高さ80pxを想定）内にアイコン+ラベルを配置する際、上下の余白が均等になるよう座標を計算する（目安、ノード上端を0とした相対座標）:
- アイコン（40×40）: y=8〜48
- ラベル（1行、サービス名のみ）: baseline y=70
- 上余白8px・下余白8px（`80 - 70`にテキストのディセンダー分を加味した近似値）

サブラベルの行を追加する場合は、追加した行数分ノード高さを広げてから余白を再計算する（安易に既存の80px内へ詰め込むと下寄りになりやすい）。配置後は他のviz-diagram同様、必ずスクリーンショットで上下余白の対称性を確認する。

**ノード内のラベルはサービス名のみにする**
GCPは2025年のアイコン刷新で「コアプロダクト（サービス固有アイコン）」と「カテゴリ（複数サービスで共有するアイコン）」が混在する。ノードごとに「コンテナアプリ」のような説明文をサブラベルとして付けると、他ノードの公式カテゴリ名（Networking・Databases等）と表記の粒度が揃わず、かつ非公式な呼称を作り出してしまう。ノード内はサービス名のみとし、コア/カテゴリの区別や補足が必要な場合は図の下（`figcaption`）に注記としてまとめる。

## HTML の場合

レイアウト選択 → カラー選択の **2 段階** で行う。

**ステップ 2-1: レイアウト選択**

まず各レイアウトのプレビュー画像（`light` カラー）を `Read` ツールで読み込んで表示し、視覚的にイメージを伝える:
- `$SKILL_DIR/assets/previews/simple-list-light.png`
- `$SKILL_DIR/assets/previews/panel-light.png`
- `$SKILL_DIR/assets/previews/article-light.png`
- `$SKILL_DIR/assets/previews/table-light.png`
- `$SKILL_DIR/assets/previews/slide-light.png`
- `$SKILL_DIR/assets/previews/editor-light.png`
IF 画像が読み込めない場合は表示をスキップし、テキストでレイアウトの特徴を説明する。

次に番号リストでレイアウトを選んでもらう:
- `simple-list` — 一覧・縦。テキスト中心・情報量が多いコンテンツ向き
- `panel` — 一覧・カード。同程度の重要度の項目を視覚的に並べる向き
- `article` — 文書。見出し・本文・コード・引用など Markdown 的な構造向き
- `table` — 表。複数項目を列で比較するデータ表向き
- `slide` — プレゼン資料。1セクション1枚の枠付きカードを横スクロール（矢印キー可）で送るスライド形式。全画面表示トグル（Fキー / 右上ボタン）付き。提案・報告・ピッチ向き
- `editor` — 対話型エディタ。ドラッグ分類・設定編集・値の調整など、操作した結果を Claude Code に貼り戻す使い捨て編集UI向き（SKILL.md ステップ1の用途が「操作して結果を戻す」のとき推奨）

**`editor` レイアウトの必須ルール**
- **IMPORTANT: 必ずエクスポートボタンを付ける**（`Copy as JSON` / `Copy as prompt` / `Copy diff` 等、内容に合うもの）。UI上の操作結果を Claude Code に貼り戻せる形にするのがこのレイアウトの目的であり、エクスポートの無い編集UIは作らない。
- 1つのデータ専用の使い捨てUIとして作る（汎用ツール化しない）。外部通信（fetch/XHR・外部CDN）は使わず、状態はページ内のJSで完結させる。
- クリップボード書き込みの失敗時は出力欄を選択状態にして手動コピーを促す（テンプレート実装済み）。
- 骨格は `samples/editor-<color>.html` のボード（`.ed-board` / `.ed-col` / `.ed-card`）・ツールバー（`.ed-btn`）・出力欄（`.ed-out`）を流用し、列名・カード・エクスポート文面を内容に合わせて差し替える。分類以外の編集（フォーム・スライダー等）が要る場合は、同じツールバー・出力欄を残したまま中央の部品だけを差し替える。

**ステップ 2-2: カラー選択**

レイアウトが決まったら、ステップ2-1で選択した layout 値を `<layout>` に代入して全 6 色プレビューを `Read` ツールで読み込んで表示する:
- `$SKILL_DIR/assets/previews/<layout>-warm.png`
- `$SKILL_DIR/assets/previews/<layout>-cool.png`
- `$SKILL_DIR/assets/previews/<layout>-blue.png`
- `$SKILL_DIR/assets/previews/<layout>-green.png`
- `$SKILL_DIR/assets/previews/<layout>-dark.png`
- `$SKILL_DIR/assets/previews/<layout>-light.png`
IF 画像が読み込めない場合は表示をスキップし、テキストでカラーテーマの特徴を説明する。

次に番号リストで6色すべてを一度に提示してカラーテーマを選んでもらう:
```
[1]: warm — オレンジ・ベージュ。温かみがある
[2]: cool — パープル・ラベンダー。落ち着いた印象
[3]: blue — 青系。清潔感・信頼感
[4]: green — 緑系。自然・安心感
[5]: dark — 暗い背景。モダン・集中感
[6]: light — 白ベース。シンプル・クリーン
```

全 36 種のサンプルは `$SKILL_DIR/assets/samples/<layout>-<color>.html` に保存されている。
`open "$SKILL_DIR/assets/samples/<layout>-<color>.html"` でブラウザから詳細確認できることをユーザーに伝える。

**グラフィック要素（viz-* コンポーネント）**

外部ライブラリ不使用（CSS/HTML/インラインSVGのみ）のグラフィカル要素一式が、全レイアウト・全カラーの `<style>` に組み込み済み（`viz-` 名前空間、既存クラスと衝突しない）。内容に数値・進捗・状態・階層・手順など可視化できる要素が含まれる場合、装飾の追加として使ってよい:

| 種別 | クラス | 用途 |
|---|---|---|
| 統計タイル | `.viz-stat` / `.viz-stat-row` | 数値＋ラベル＋前月比の要約 |
| メーター | `.viz-meter` / `.viz-meter-fill` | 進捗・達成率 |
| ドーナツ | `.viz-donut`（`conic-gradient`） | 単一割合の強調表示 |
| 簡易棒グラフ | `.viz-barchart` | 単系列の比較 |
| スパークライン | `.viz-sparkline`（インラインSVG） | 文中の小さなトレンド表示 |
| 星評価 | `.viz-stars` | 5段階評価 |
| ヒートマップ | `.viz-heatmap` | 強弱のグリッド表示 |
| ステータスバッジ | `.viz-badge-good` / `-warn` / `-crit` | 正常・要確認・エラーの状態表示 |
| 分岐フロー図・シーケンス図・状態遷移図・画面遷移図・クラス図・ER図・ユースケース図・アクティビティ図・コンポーネント図 | `.viz-diagram`（インラインSVG） | Mermaid代替（詳細は上記参照） |
| 階層ツリー | `.viz-tree` | 組織図・カテゴリ階層 |
| ガントチャート風 | `.viz-gantt` | 期間・スケジュール |
| 注釈付きdiff | `.viz-diff` / `.viz-diff-line` / `.viz-diff-note` | コードレビュー・PR解説。行を `.add`/`.del`、ノートを `.crit`/`.warn`/`.good` で色分け（blocking / nit / ok） |
| 比較グリッド | `.viz-compare` / `.viz-compare-card` | 複数案の並列比較（3案以上、または図的に見せたいとき）。2項目だけの比較は表（`.tbl` 等）にする。各カードに `.viz-compare-tradeoff` を必ず書く。推奨案は `.pick` |
| タブ（CSSのみ） | `.viz-tabs` | 設定例・結果・注意点などの切り替え（最大4つ。`input` と `section.viz-tabs-panel` を同順で並べる） |
| 目次 / TL;DR | `.viz-toc` / `.viz-tldr` | 長文の冒頭。結論を先に示しページ内リンクを置く。折りたたみは既存の `<details>` |
| 画像・図の拡大表示 | `figure.viz-zoomable` / `.viz-gallery` | 本文に `<img>` や `.viz-diagram` を置くとき**必ず付ける**。クリックでライトボックス拡大（Esc・背景クリックで閉じる、同一 `.viz-gallery` 内は矢印キー・スワイプで前後移動）。CSS（25番の節）と末尾の `<script>` を一緒にコピーする。`alt` と `figcaption` は必須 |

具体的なマークアップは `$SKILL_DIR/assets/component-library.html` を `Read` して参照する（全25種のコード例が1ページにまとまっている。9〜19番は図解、20〜23番は注釈付きdiff・比較グリッド・タブ・目次/TL;DR、24番は editor 部品、25番は画像・図の拡大表示。詳細な対応表は上記参照）。CSS変数（--accent, --good/--warn/--crit 等）を通じて選択済みのカラーテーマに自動追従するため、コピーする際に色の指定は不要。無理に全種類を使う必要はなく、内容に合うものだけを選ぶ。

**viz-diagram（複数ノードのインラインSVG手描き図）の検証**

分岐フロー・シーケンス・状態遷移・階層ツリー・ガントチャートなど、ノードや矢印を複数含む図は座標を手計算で配置するため、ノード数が増えるほど描画ミス（矢印が対象ノードまで届いていない、要素がviewBox外にはみ出して非表示になる等）が起きやすい。自分の目視確認だけでは「全体が大きく崩れていないか」しか追えず、個々の矢印の接続先までは見逃すことがある。

以下の手順で確認してから完成として扱う:
1. `Bash` + Playwright でレンダリング結果をスクリーンショットする（`SCRATCH_DIR` 配下に一時インストールして実行）。インストールに失敗した場合は、目視確認（座標のみのレビュー）で代替する旨をユーザーに一言添えてから先に進む。
2. `Read` でスクリーンショットを読み込み、矢印が実際に対象ノードへ到達しているか、要素が枠内に収まっているかを1つずつ確認する
3. 問題があれば座標を修正し、1〜2を再実行する
4. 確認後のスクリーンショットをユーザーに提示し、意図通りに表示されているか確認を得る

WAIT_FOR: ユーザーの確認。修正が必要な場合は座標を直して再度提示する。
**PROHIBITED: スクリーンショットで自己確認しただけで「確認済み」とユーザーに報告し、画像を見せずに次に進むこと。**
単純な線形フロー（`.flow`系）やノード1〜2個程度の単純な図はこの限りではない。

**ページ構成・文字の規則（批評で確認済みの基準）**

- 再訪・参照して使うページ（調整表、手順、チェックリスト、トラブルシュート）は、「症状・結論 → 手順 → 解説・背景」の順に並べる。最も頻繁に引く情報を、本文の先頭付近（TL;DR の直後）に置き、TL;DR からそこへリンクする。通読前提の解説ページはこの限りではない。
- 目次（サイドバー）は第1階層（h2）のみ。項目数は8前後を目安にし、同じ主題が複数セクションに分かれていれば1つにまとめる。`article` のテンプレートは h2 のみを目次に出す。h3 を出す場合は、項目数が増えすぎないか確認する。
- 折りたたみ（`<details>` に「詳しく読む」を置き、見出しと要点1行だけを常時表示する）は、全セクションには使わない。目次があるので、下段を一律に畳む必要はない。補足的で長いセクション（背景説明、参考資料、細かい手順など）だけに使う。畳むセクションには、本文を開かなくても要点が分かる1行を必ず添える。印刷・ページ内検索で本文が出ない場合があるため、主要な内容は畳まない。
- 文字に使うアクセント色は `--accent-text` を使う（`--accent` は背景・線・塗り用）。小さい文字は背景に対して 4.5:1 以上が必要で、緑・暖色系では `--accent` 自体が基準を満たさない。
- 文字サイズは 12px 以上にする（CSS、インラインstyle、SVG内の文字とも）。補助テキスト（`--text-muted`）はアクセント背景（TL;DR、`.pick`）の上でも 4.5:1 を保つ。
- SVG の図は、幅390pxでは縮小表示されて文字が小さくなる。スマホで読ませたい図は、文字を大きめに設定するか、図を表や箇条書きで代替する。

**カスタマイズ範囲**

ステップ2-1で選択した layout 値とステップ2-2で選択した color 値を代入した
`$SKILL_DIR/assets/samples/<layout>-<color>.html` を Read してサンプルの構造を参照し、以下の範囲でカスタマイズしてよい:
- フォントファミリー・サイズ・行間
- 余白（padding / margin）
- アイコン・装飾（リストマーカー・ボーダー・シャドウ）
- セクション構成（追加・削除・並び替え）
- グラフィック要素（viz-*コンポーネント）の追加

**PROHIBITED: レイアウト骨格（グリッド・サイドバー有無・ヘッダー構造）を変更すること。**
**PROHIBITED: カラーテーマのパレット（色相・彩度）を大幅に変えること（アクセントカラーの微調整のみ許容。`--accent-text` と `--text-muted` は 4.5:1 の基準を満たす値を維持する）。**

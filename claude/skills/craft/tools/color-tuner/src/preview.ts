import { vars, type Colors } from './palette';

/** 見本の画面。ボタンの中に置くため、すべて span で組む。 */
export const sample = (colors: Colors) => `
  <span class="view" style="${vars(colors)}">
    <span class="row head"><span class="title">備品の貸出</span><span class="btn primary">貸し出す</span></span>
    <span class="text">返却期限を過ぎた備品があります。<span class="link">詳しく見る</span></span>
    <span class="muted">2026年12月21日まで（管理番号 PC-002）</span>
    <span class="list">
      <span class="item"><span><b>ノートPC 14インチ</b></span><span class="badge">期限切れ</span></span>
      <span class="item hover"><span><b>ミラーレスカメラ</b></span><span class="muted">貸出中</span></span>
      <span class="item"><span><b>モニター 24インチ</b></span><span>貸出可</span></span>
    </span>
    <span class="row"><span class="btn outline">編集</span><span class="btn outline danger">削除</span></span>
  </span>`;

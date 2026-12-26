// 実画面の機械検査。インストール済みの Chrome で開き、axe・はみ出し・レイアウトずれ・操作対象の寸法・エラーを調べる。
import { chromium, type Browser } from 'playwright-core';
import type { AxeResults } from 'axe-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

type Shift = { value: number; sources: string[] };
type Violation = { id: string; impact: string; help: string; nodes: string[] };
type Overflow = { pageScroll: number; outside: string[]; clipped: string[] };
type Result = {
  width: number;
  axe: Violation[];
  overflow: Overflow;
  layoutShift: { total: number; sources: string[] };
  smallTargets: string[];
  errors: string[];
};

declare global {
  interface Window {
    __shifts: Shift[];
    axe: typeof import('axe-core');
  }
}

const USAGE = `使い方: bun check.ts <URL|HTMLファイル> [オプション]
  --widths 1440,390,320  検査する画面幅
  --wait 2000            読み込み後に待つ時間(ms)
  --click <selector>     検査前に順に押す要素（複数指定可。モーダルなどを開いた状態の検査用）
  --out ui-check-out     スクリーンショットと report.json の出力先
終了コード: 0=指摘なし / 1=指摘あり / 2=実行失敗`;

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    widths: { type: 'string', default: '1440,390,320' },
    wait: { type: 'string', default: '2000' },
    click: { type: 'string', multiple: true, default: [] },
    out: { type: 'string', default: 'ui-check-out' },
    help: { type: 'boolean', short: 'h' },
  },
});

/** ページの読み込み前に仕込み、操作起因でないレイアウトずれを記録する。 */
function recordShifts() {
  window.__shifts = [];
  const name = (n: Node | null) => {
    const el = n && (n instanceof Element ? n : n.parentElement);
    if (!el) return '(削除された要素)';
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '';
    return el.tagName.toLowerCase() + (el.id ? `#${el.id}` : cls ? `.${cls}` : '');
  };
  new PerformanceObserver((list) => {
    // LayoutShift は標準の型定義にないため、使う項目だけを宣言する
    type LayoutShift = PerformanceEntry & { value: number; hadRecentInput: boolean; sources: { node: Node | null }[] };
    for (const e of list.getEntries() as LayoutShift[]) {
      if (!e.hadRecentInput) window.__shifts.push({ value: e.value, sources: e.sources.map((s) => name(s.node)) });
    }
  }).observe({ type: 'layout-shift', buffered: true });
}

/** 画面の右端を越える要素と、中身が隠れて切れている要素を返す。横スクロール枠の内側は除く。 */
function findOverflow(): Overflow {
  const label = (el: Element) => {
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '';
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 20);
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : cls ? `.${cls}` : ''} "${text}"`;
  };
  const view = document.documentElement.clientWidth;
  const inScroller = (el: Element) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== 'visible') return true;
    }
    return false;
  };
  const outside: string[] = [];
  const clipped: string[] = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden') continue;
    if (r.right > view + 1 && !inScroller(el)) outside.push(`${label(el)} +${Math.round(r.right - view)}px`);
    // 1px 角は読み上げ専用テキストの定番の隠し方なので除く
    if (s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis' && el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1) {
      clipped.push(`${label(el)} +${el.scrollWidth - el.clientWidth}px`);
    }
  }
  return { pageScroll: document.documentElement.scrollWidth - view, outside: outside.slice(0, 10), clipped: clipped.slice(0, 10) };
}

/** 24px 未満の操作対象を返す（WCAG 2.5.8 の目安。文中のリンクは除く。間隔による例外は判定しない）。 */
function findSmallTargets() {
  const found: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('a[href],button,input:not([type=hidden]),select,textarea,[role=button]')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || (r.width >= 24 && r.height >= 24)) continue;
    const inText = el.tagName === 'A' && getComputedStyle(el).display === 'inline'
      && [...(el.parentElement?.childNodes ?? [])].some((n) => n.nodeType === 3 && n.textContent?.trim());
    if (inText) continue;
    const text = (el.textContent || el.getAttribute('aria-label') || el.getAttribute('type') || '').trim().slice(0, 20);
    found.push(`${el.tagName.toLowerCase()} "${text}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return found;
}

/** 指定した幅で1回開き、検査結果を返す。 */
async function inspect(browser: Browser, url: string, width: number): Promise<Result> {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  const errors: string[] = [];
  // 読み込み失敗は URL が分かる response / requestfailed 側で拾う
  page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text().slice(0, 200)));
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url()}`));
  page.on('requestfailed', (r) => errors.push(`読み込み失敗 ${r.url()}`));
  await page.addInitScript(recordShifts);
  const response = await page.goto(url, { waitUntil: 'load' });
  if (response && !response.ok() && response.status() >= 400) throw new Error(`ページを取得できません: HTTP ${response.status()}`);
  await page.waitForTimeout(Number(opt.wait));
  // 操作前に取る。クリックで起きるずれは読み込み時の指標に含めない
  const shifts = await page.evaluate(() => window.__shifts);
  for (const selector of opt.click) {
    await page.locator(selector).first().click({ timeout: 5000 });
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: `${opt.out}/${width}.png`, fullPage: true });
  const overflow = await page.evaluate(findOverflow);
  const smallTargets = await page.evaluate(findSmallTargets);
  await page.addScriptTag({ path: Bun.resolveSync('axe-core/axe.min.js', import.meta.dir) });
  const violations = await page.evaluate(async () => {
    const r: AxeResults = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      rules: { 'target-size': { enabled: true } },
    });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact ?? '不明', help: v.help, nodes: v.nodes.map((n) => n.target.join(' ')) }));
  });
  await context.close();
  return {
    width,
    axe: violations,
    overflow,
    layoutShift: { total: Number(shifts.reduce((s, e) => s + e.value, 0).toFixed(4)), sources: [...new Set(shifts.flatMap((e) => e.sources))] },
    smallTargets,
    errors: [...new Set(errors)],
  };
}

/** 1幅ぶんの結果を表示し、指摘の件数を返す。 */
function report(r: Result) {
  const lines: string[] = [];
  for (const v of r.axe) lines.push(`[axe:${v.impact}] ${v.id} ${v.nodes.length}件: ${v.nodes.slice(0, 3).join(', ')}`);
  if (r.overflow.pageScroll > 0) lines.push(`[はみ出し] 横スクロール +${r.overflow.pageScroll}px`);
  for (const o of r.overflow.outside.slice(0, 5)) lines.push(`[はみ出し] ${o}`);
  for (const c of r.overflow.clipped.slice(0, 5)) lines.push(`[切れ] ${c}`);
  // 0.01 未満は目に見えないずれとして指摘にしない（経験則）
  if (r.layoutShift.total >= 0.01) lines.push(`[レイアウトずれ] 合計 ${r.layoutShift.total}: ${r.layoutShift.sources.join(', ')}`);
  for (const t of r.smallTargets.slice(0, 10)) lines.push(`[操作対象が小さい] ${t}`);
  for (const e of r.errors) lines.push(`[エラー] ${e}`);
  console.log(`\n## 幅 ${r.width}px: ${lines.length ? `${lines.length}件` : '指摘なし'}`);
  // 同じ内容の行は1行にまとめる
  const counts = lines.reduce((m, l) => m.set(l, (m.get(l) ?? 0) + 1), new Map<string, number>());
  for (const [l, n] of counts) console.log(`- ${l}${n > 1 ? ` (x${n})` : ''}`);
  return lines.length;
}

const target = positionals[0];
const widths = opt.widths.split(',').map(Number);
if (opt.help || !target || widths.some((w) => !(w > 0)) || !(Number(opt.wait) >= 0)) {
  console.log(USAGE);
  process.exit(opt.help ? 0 : 2);
}
const url = /^(https?|file):/.test(target) ? target : pathToFileURL(resolve(target)).href;

let browser: Browser | undefined;
try {
  mkdirSync(opt.out, { recursive: true });
  browser = await chromium.launch({ channel: 'chrome' });
  const results: Result[] = [];
  for (const width of widths) results.push(await inspect(browser, url, width));
  writeFileSync(`${opt.out}/report.json`, JSON.stringify({ url, results }, null, 2));
  const count = results.reduce((n, r) => n + report(r), 0);
  console.log(`\nスクリーンショットと詳細: ${resolve(opt.out)}`);
  console.log('指摘なしは合格を意味しない（自動で検出できるのは問題の一部）。');
  process.exitCode = count ? 1 : 0;
} catch (e) {
  console.error(`実行できませんでした: ${(e instanceof Error ? e.message : String(e)).split('\n')[0]}`);
  process.exitCode = 2;
} finally {
  await browser?.close();
}

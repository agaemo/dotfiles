import { build, fromSeed, toHandoff, vars, type Params } from './palette';
import { sample } from './preview';
import { STEPS, type Choice } from './steps';

const KEY = 'color-tuner-v2';
/** 2周目以降は、変える幅を半分にする。 */
type State = { seed: string; params: Params; step: number; scale: number; history: { params: Params; step: number }[] };

const $ = (id: string) => document.getElementById(id)!;
/** URL で渡された開始値。別の値で開き直したら、途中経過は使わない。 */
const seed = location.search;
const fresh = (): State => ({ seed, params: fromSeed(seed), step: 0, scale: 1, history: [] });
let state = load();

/** 保存した途中経過を読む。壊れていれば最初から。 */
function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null;
    const ok = saved && saved.seed === seed && Array.isArray(saved.history) && Number.isInteger(saved.step) && saved.scale > 0
      && Object.keys(fromSeed(seed)).every((k) => k in saved.params);
    return ok ? saved : fresh();
  } catch {
    return fresh();
  }
}

/** 今の配色と見た目が同じになる候補を除く。 */
function candidates(): Choice[] {
  const step = STEPS[state.step]!;
  const seen = new Set<string>();
  return step.choices(state.params, state.scale).filter((c) => {
    const key = vars(build({ ...state.params, ...c.patch }, 'light'));
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function render() {
  // 選ぶ余地がない質問は飛ばす
  while (state.step < STEPS.length && candidates().length < 2) state.step++;
  localStorage.setItem(KEY, JSON.stringify(state));
  const done = state.step >= STEPS.length;
  $('asking').hidden = done;
  $('done').hidden = !done;
  $('back').toggleAttribute('disabled', state.history.length === 0);
  $('message').textContent = '';
  if (done) {
    $('result').innerHTML = `<figure><figcaption>明るい画面</figcaption>${sample(build(state.params, 'light'))}</figure>
      <figure><figcaption>暗い画面（自動で作成）</figcaption>${sample(build(state.params, 'dark'))}</figure>`;
    return;
  }
  $('progress').textContent = `${state.step + 1} / ${STEPS.length}`;
  $('question').textContent = STEPS[state.step]!.question;
  $('choices').innerHTML = candidates().map((c, i) => `
    <button class="choice" data-index="${i}">
      <span class="label">${c.label}</span>${sample(build({ ...state.params, ...c.patch }, 'light'))}
    </button>`).join('');
}

$('choices').addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('.choice');
  if (!button) return;
  const choice = candidates()[Number(button.dataset.index)]!;
  state.history.push({ params: state.params, step: state.step });
  state.params = { ...state.params, ...choice.patch };
  state.step++;
  render();
  window.scrollTo(0, 0);
});
$('back').addEventListener('click', () => {
  const last = state.history.pop();
  if (!last) return;
  state.params = last.params;
  state.step = last.step;
  render();
});
$('again').addEventListener('click', () => {
  state.step = 1;
  state.scale /= 2;
  render();
});
$('restart').addEventListener('click', () => {
  state = fresh();
  render();
});
$('copy').addEventListener('click', async () => {
  const text = toHandoff(state.params);
  const fallback = $('fallback') as HTMLTextAreaElement;
  try {
    await navigator.clipboard.writeText(text);
    $('message').textContent = 'コピーしました。Claude との会話に貼り付けてください';
  } catch {
    fallback.hidden = false;
    fallback.value = text;
    fallback.select();
    $('message').textContent = '自動でコピーできませんでした。下の文章を選んでコピーしてください';
  }
});

render();
// 描き終えてから表示し、読み込み中のレイアウトずれを防ぐ
document.querySelector('main')!.style.visibility = '';

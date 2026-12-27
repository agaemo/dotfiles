import type { Params } from './palette';

export type Choice = { label: string; patch: Partial<Params> };
export type Step = { question: string; choices: (p: Params, scale: number) => Choice[] };

const keep: Choice = { label: '今の色', patch: {} };
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const STEPS: Step[] = [
  {
    question: 'メインの色は、どれが好きですか',
    choices: (p) => [keep, ...([['緑', 155], ['青緑', 200], ['青', 255], ['紫', 300], ['ピンク', 355], ['橙', 60]] as const)
      .filter(([, hue]) => hue !== p.hue).map(([label, hue]) => ({ label, patch: { hue } }))],
  },
  {
    question: 'ボタンの色の濃さは、どれが見やすいですか',
    choices: (p, s) => [keep,
      { label: '明るめ', patch: { lightness: clamp(p.lightness + 0.07 * s, 0.3, 0.65) } },
      { label: '暗め', patch: { lightness: clamp(p.lightness - 0.09 * s, 0.3, 0.65) } }],
  },
  {
    question: '色の鮮やかさは、どれが好きですか',
    choices: (p, s) => [keep,
      { label: '鮮やか', patch: { chroma: clamp(p.chroma * (1 + 0.7 * s), 0.02, 0.22) } },
      { label: '落ち着き', patch: { chroma: clamp(p.chroma * (1 - 0.5 * s), 0.02, 0.22) } }],
  },
  {
    question: '背景の雰囲気は、どれが好きですか',
    choices: () => [keep,
      { label: '暖かめ', patch: { bgHue: 80, bgChroma: 0.012 } },
      { label: '冷ため', patch: { bgHue: 250, bgChroma: 0.012 } },
      { label: '色を付けない', patch: { bgChroma: 0 } }],
  },
  {
    question: '背景の明るさは、どれが見やすいですか',
    choices: (p, s) => [keep,
      { label: '白っぽい', patch: { bgLightness: clamp(p.bgLightness + 0.02 * s, 0.93, 0.99) } },
      { label: '少し沈める', patch: { bgLightness: clamp(p.bgLightness - 0.025 * s, 0.93, 0.99) } }],
  },
  {
    question: '文字の濃さは、どれが読みやすいですか',
    choices: (p, s) => [keep,
      { label: 'くっきり', patch: { textLightness: clamp(p.textLightness - 0.07 * s, 0.17, 0.36) } },
      { label: 'やわらかい', patch: { textLightness: clamp(p.textLightness + 0.08 * s, 0.17, 0.36) } }],
  },
  {
    question: '区切り線は、どれが見やすいですか',
    choices: (p, s) => [keep,
      { label: 'はっきり', patch: { borderLightness: clamp(p.borderLightness - 0.08 * s, 0.76, 0.94) } },
      { label: 'ひかえめ', patch: { borderLightness: clamp(p.borderLightness + 0.04 * s, 0.76, 0.94) } }],
  },
];

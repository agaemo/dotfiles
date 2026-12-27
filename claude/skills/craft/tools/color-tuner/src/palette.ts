import { contrast, fitGamut, format, parseColor, toHex, type Oklch } from './color';

/** 利用者の好みを表す値。色はすべてここから作る。 */
export type Params = {
  hue: number;
  lightness: number;
  chroma: number;
  /** 背景の色み。null はメインの色に合わせる */
  bgHue: number | null;
  bgChroma: number;
  bgLightness: number;
  textLightness: number;
  borderLightness: number;
};

export const DEFAULT: Params = {
  hue: 155, lightness: 0.47, chroma: 0.09, bgHue: null, bgChroma: 0.008, bgLightness: 0.965, textLightness: 0.25, borderLightness: 0.89,
};

/**
 * URL のクエリ（primary・bg・text・border。#rrggbb か oklch()）から開始値を作る。
 * 指定がない項目や読めない値は初期値のまま。範囲は、選択肢で動かせる幅に丸める。
 */
export function fromSeed(query: string): Params {
  const q = new URLSearchParams(query);
  const read = (name: string) => parseColor(q.get(name) ?? '');
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  const p: Params = { ...DEFAULT };
  const primary = read('primary');
  if (primary) {
    p.hue = Math.round(primary.h);
    p.lightness = clamp(primary.l, 0.3, 0.65);
    p.chroma = clamp(primary.c, 0, 0.22);
  }
  const bg = read('bg');
  if (bg) {
    p.bgHue = bg.c < 0.002 ? null : Math.round(bg.h);
    p.bgChroma = clamp(bg.c, 0, 0.03);
    p.bgLightness = clamp(bg.l, 0.93, 0.99);
  }
  const text = read('text');
  if (text) p.textLightness = clamp(text.l, 0.17, 0.36);
  const border = read('border');
  if (border) p.borderLightness = clamp(border.l, 0.76, 0.94);
  return p;
}

export const ROLES = [
  ['bg', 'ページの背景'], ['surface', 'カード・表の面'], ['hover', 'hover・選択の面'], ['text', '本文'], ['muted', '補足の文字'],
  ['border', '区切り線'], ['primary', '主ボタン・リンク'], ['on-primary', '主ボタンの文字'], ['danger', '警告の文字'], ['danger-bg', '警告バッジの面'],
] as const;

export type Role = (typeof ROLES)[number][0];
export type Theme = 'light' | 'dark';
export type Colors = Record<Role, Oklch>;

/** [文字, 背景, 必要なコントラスト比] */
export const PAIRS: [Role, Role, number][] = [
  ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['text', 'hover', 4.5],
  ['muted', 'bg', 4.5], ['muted', 'surface', 4.5], ['muted', 'hover', 4.5],
  ['primary', 'bg', 4.5], ['primary', 'surface', 4.5], ['on-primary', 'primary', 4.5],
  ['danger', 'surface', 4.5], ['danger', 'hover', 4.5], ['danger', 'danger-bg', 4.5],
];

const ratio = (a: Oklch, b: Oklch) => contrast(toHex(a), toHex(b));

/** 好みの値から配色を作り、読めない組み合わせは明度を動かして直す。 */
export function build(p: Params, theme: Theme): Colors {
  const dark = theme === 'dark';
  const bgHue = p.bgHue ?? p.hue;
  const neutral = (l: number, c: number): Oklch => fitGamut({ l, c, h: bgHue });
  const colors: Colors = {
    bg: neutral(dark ? 0.18 : p.bgLightness, p.bgChroma),
    surface: neutral(dark ? 0.23 : Math.min(1, p.bgLightness + 0.035), p.bgChroma * 0.4),
    hover: neutral(dark ? 0.28 : p.bgLightness - 0.025, p.bgChroma * 1.5),
    text: neutral(dark ? 1.18 - p.textLightness : p.textLightness, 0.015),
    muted: neutral(dark ? 0.97 - p.textLightness : p.textLightness + 0.23, 0.015),
    border: neutral(dark ? 1.23 - p.borderLightness : p.borderLightness, Math.max(0.006, p.bgChroma)),
    primary: fitGamut({ l: dark ? p.lightness + 0.29 : p.lightness, c: p.chroma, h: p.hue }),
    'on-primary': { l: 1, c: 0, h: 0 },
    danger: fitGamut({ l: dark ? 0.77 : 0.49, c: dark ? 0.12 : 0.17, h: 30 }),
    'danger-bg': fitGamut({ l: dark ? 0.31 : 0.945, c: dark ? 0.05 : 0.025, h: 30 }),
  };

  /** 背景から離れる方向へ、条件を満たすまで明度を動かす。 */
  const fix = (role: Role, against: [Role, number][]) => {
    for (let i = 0; i < 100 && against.some(([bg, min]) => ratio(colors[role], colors[bg]) < min); i++) {
      const color = colors[role];
      colors[role] = fitGamut({ ...color, l: Math.min(1, Math.max(0, color.l + (dark ? 0.005 : -0.005))) });
    }
  };
  for (const role of ['text', 'muted', 'primary', 'danger'] as const) {
    fix(role, PAIRS.filter(([fg]) => fg === role).map(([, bg, min]) => [bg, min]));
  }

  const ink: Oklch = fitGamut({ l: 0.18, c: 0.02, h: p.hue });
  const white: Oklch = { l: 1, c: 0, h: 0 };
  colors['on-primary'] = ratio(white, colors.primary) >= ratio(ink, colors.primary) ? white : ink;
  return colors;
}

/** 見本に渡す CSS 変数（画面に出る #rrggbb）。 */
export function vars(colors: Colors): string {
  return ROLES.map(([r]) => `--${r}:${toHex(colors[r])}`).join(';');
}

/** craft の design-system.md の雛形の名前と、この道具の役割の対応。 */
const TEMPLATE_NAMES: [string, Role, string][] = [
  ['primary-700', 'primary', 'ボタン・リンク'], ['on-primary', 'on-primary', '主ボタンの文字'], ['primary-100', 'hover', 'hover・選択の背景'],
  ['neutral-900', 'text', '本文テキスト'], ['neutral-600', 'muted', 'サブテキスト'], ['neutral-300', 'border', 'ボーダー'],
  ['neutral-100', 'bg', '背景'], ['white', 'surface', 'カード・モーダル背景（ダークでは面の色）'],
  ['error', 'danger', 'エラー・期限切れなどの例外'], ['error-bg', 'danger-bg', '例外バッジの背景'],
];

/** design-coach・craft に渡す文章。選んでいない色は作らない。 */
export function toHandoff(p: Params): string {
  const light = build(p, 'light');
  const dark = build(p, 'dark');
  const rows = TEMPLATE_NAMES.map(([name, role, use]) => {
    const cell = (c: Colors) => `\`${format(c[role])}\` (${toHex(c[role])})`;
    return `| ${name} | ${cell(light)} | ${cell(dark)} | ${use} |`;
  });
  return ['次の配色に決めました。design-system.md の色に反映してください。',
    'この表にない色（primary-900・500・300、success・warning・info）は未決定です。同じ色相で補い、補ったと分かるようにしてください。', '',
    '| 名前 | ライト | ダーク | 用途 |', '|------|--------|--------|------|', ...rows, ''].join('\n');
}

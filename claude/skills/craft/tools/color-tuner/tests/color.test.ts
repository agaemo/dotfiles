import { expect, test } from 'bun:test';
import { contrast, fitGamut, inGamut, toHex } from '../src/color';
import { DEFAULT, PAIRS, build, fromSeed, toHandoff, type Params } from '../src/palette';
import { STEPS } from '../src/steps';

test('範囲外の色は L と H を保って C を下げる', () => {
  const fitted = fitGamut({ l: 0.6, c: 0.37, h: 150 });
  expect(inGamut(fitted)).toBe(true);
  expect([fitted.l, fitted.h]).toEqual([0.6, 150]);
});

test('どの選択を組み合わせても、文字は読める', () => {
  let all: Params[] = [DEFAULT];
  for (const step of STEPS) {
    all = all.flatMap((p) => step.choices(p, 1).map((c) => ({ ...p, ...c.patch })));
  }
  const failed = new Set<string>();
  for (const p of all) {
    for (const theme of ['light', 'dark'] as const) {
      const colors = build(p, theme);
      for (const [fg, bg, min] of PAIRS) {
        if (contrast(toHex(colors[fg]), toHex(colors[bg])) < min) failed.add(`${theme} ${fg}/${bg} hue=${p.hue}`);
      }
    }
  }
  expect(all.length).toBeGreaterThan(1000);
  expect([...failed]).toEqual([]);
}, 60000);

test('渡す文章は雛形の名前を使う', () => {
  const text = toHandoff(DEFAULT);
  for (const name of ['primary-700', 'neutral-900', 'neutral-600', 'error']) expect(text).toContain(`| ${name} |`);
});

test('URL の開始値を反映し、読めない値は初期値にする', () => {
  const p = fromSeed('?primary=%23336699&bg=oklch(0.95%200.01%2080)&text=red');
  expect(p.hue).toBeGreaterThan(230);
  expect(p.hue).toBeLessThan(270);
  expect(p.bgHue).toBe(80);
  expect(p.textLightness).toBe(DEFAULT.textLightness);
  expect(fromSeed('')).toEqual(DEFAULT);
});

test('明るすぎる開始色でも、文字は読める', () => {
  for (const seed of ['?primary=%23ffdd00', '?primary=%23ffffff&bg=%23000000&text=%23ffffff', '?primary=%23000000']) {
    for (const theme of ['light', 'dark'] as const) {
      const colors = build(fromSeed(seed), theme);
      for (const [fg, bg, min] of PAIRS) expect(contrast(toHex(colors[fg]), toHex(colors[bg]))).toBeGreaterThanOrEqual(min);
    }
  }
});

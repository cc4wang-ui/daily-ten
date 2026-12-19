/* data-guardian：v4.vitality.days[日期].pfBest（骨盆底肌節奏遊戲當天最佳準確度，D35，選填欄位）。
   契約：runs/pf-rhythm/contract.md STOP 6。舊資料沒有這欄不受影響；壞值丟掉；備份與匯入照常。全部是假資料。 */
import { test, expect } from '@playwright/test';
import { STORAGE_KEY, loadState, getState, saveState } from '../js/state/store.js';
import { buildBackup, parseImport } from '../js/state/backup.js';
import { defaultV4, ensureV4, parseVitality, VITALITY_LIMITS, setVitalityPf, setVitalityPfBest, setVitalityAerobic } from '../js/state/v4.js';
import { readFixture, NOW, MemoryStorage, installGlobals, clearGlobals, useTokyoTime } from './state.helpers.js';

useTokyoTime(test);
test.afterEach(() => clearGlobals());
const D = '2026-12-19';
const day = (d) => parseVitality({ days: { [D]: d } }).days[D] ?? null;

test('範圍：pfBest 是 1–100', () => { expect(VITALITY_LIMITS.pfBest).toEqual([1, 100]); });

test('讀取：有組數且值合格才帶 pfBest；沒有這欄的舊資料逐欄不變', () => {
  expect(day({ pf: 2, aerobicMin: 0 })).toStrictEqual({ pf: 2, aerobicMin: 0, aerobicKind: null });
  expect(day({ pf: 2, pfBest: 87 })).toStrictEqual({ pf: 2, aerobicMin: 0, aerobicKind: null, pfBest: 87 });
  expect(day({ pf: 1, pfBest: 1 }).pfBest).toBe(1);
  expect(day({ pf: 1, pfBest: 100 }).pfBest).toBe(100);
});
test('讀取：壞值不帶（不猜、不四捨五入）；沒有組數時不帶', () => {
  for (const bad of [0, -1, 101, 87.5, '87', null, NaN, Infinity, true, {}, []]) expect('pfBest' in day({ pf: 1, pfBest: bad })).toBe(false);
  expect(day({ pf: 0, aerobicMin: 20, aerobicKind: 'steady', pfBest: 90 })).toStrictEqual({ pf: 0, aerobicMin: 20, aerobicKind: 'steady' });
  expect(day({ pf: 0, pfBest: 90 })).toBe(null);
});

test('寫入：當天有組數才能寫；0＝清掉；壞值不寫、state 逐字不變', () => {
  const v4 = defaultV4(NOW);
  expect(setVitalityPfBest(v4, D, 80)).toBe(false);
  expect(v4.vitality.days[D]).toBeUndefined();
  setVitalityPf(v4, D, 1);
  expect(setVitalityPfBest(v4, D, 80)).toBe(true);
  expect(v4.vitality.days[D]).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null, pfBest: 80 });
  const before = JSON.stringify(v4);
  for (const bad of [-1, 101, 80.5, '80', null, undefined, NaN]) expect(setVitalityPfBest(v4, D, bad)).toBe(false);
  for (const badDate of ['2026-02-30', '', null]) expect(setVitalityPfBest(v4, badDate, 90)).toBe(false);
  expect(setVitalityPfBest(null, D, 90)).toBe(false);
  expect(JSON.stringify(v4)).toBe(before);
  expect(setVitalityPfBest(v4, D, 0)).toBe(true);
  expect(v4.vitality.days[D]).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null });
});
test('寫入：改組數、記有氧都不會弄丟 pfBest；組數歸零時一起清掉', () => {
  const v4 = defaultV4(NOW);
  setVitalityPf(v4, D, 1); setVitalityPfBest(v4, D, 92);
  setVitalityPf(v4, D, 2);
  setVitalityAerobic(v4, D, { minutes: 30, kind: 'steady' });
  expect(v4.vitality.days[D]).toStrictEqual({ pf: 2, aerobicMin: 30, aerobicKind: 'steady', pfBest: 92 });
  setVitalityPf(v4, D, 0);
  expect(v4.vitality.days[D]).toStrictEqual({ pf: 0, aerobicMin: 30, aerobicKind: 'steady' });
  setVitalityAerobic(v4, D, { minutes: 0 });
  expect(v4.vitality.days[D]).toBeUndefined();
});

test('舊資料：沒有 pfBest 的 fixture 讀進來、存回去，vitality.days 不多出任何鍵', async () => {
  const st = JSON.parse(readFixture('v4-no-nutrition.json'));
  st.v4.vitality = { enabled: true, showOnHome: true, showSs: true, safety: null, baseline: null, measures: [], days: { [D]: { pf: 2, aerobicMin: 0, aerobicKind: null } }, ss: { stage: 1, sessions: [] }, quiz: {} };
  const local = new MemoryStorage({ [STORAGE_KEY]: JSON.stringify(st) });
  installGlobals({ local });
  await loadState({ now: NOW });
  expect(ensureV4(getState()).v4.vitality.days[D]).toStrictEqual({ pf: 2, aerobicMin: 0, aerobicKind: null });
  await saveState();
  expect(JSON.parse(local.getItem(STORAGE_KEY)).v4.vitality.days[D]).toStrictEqual({ pf: 2, aerobicMin: 0, aerobicKind: null });
});
test('備份與匯入：pfBest 跟著走', async () => {
  const local = new MemoryStorage({ [STORAGE_KEY]: readFixture('v4-no-nutrition.json') });
  installGlobals({ local });
  await loadState({ now: NOW });
  const v4 = ensureV4(getState()).v4;
  setVitalityPf(v4, D, 3); setVitalityPfBest(v4, D, 77);
  await saveState();
  const { text } = buildBackup(getState(), NOW);
  expect(JSON.parse(text).v4.vitality.days[D]).toStrictEqual({ pf: 3, aerobicMin: 0, aerobicKind: null, pfBest: 77 });
  const r = parseImport(text, { now: NOW });
  expect(JSON.stringify(r)).toContain('"pfBest":77');
  expect(parseVitality(JSON.parse(text).v4.vitality).days[D].pfBest).toBe(77);
});

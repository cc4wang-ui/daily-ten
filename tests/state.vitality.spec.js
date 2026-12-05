/* data-guardian：v4.vitality（活力訓練，2026-12-05）單元測試（純 Node）。
   契約：runs/vitality-training/contract.md〈介面 → state.v4.vitality〉。fixture 說明：tests/fixtures/README.md 第 6 節。全部是假資料。 */
import { test, expect } from '@playwright/test';
import { STORAGE_KEY, loadState, getState, saveState } from '../js/state/store.js';
import { buildBackup, parseImport, applyImport } from '../js/state/backup.js';
import { defaultV4, defaultVitality, ensureV4, parseV4, parseVitality, VITALITY_LIMITS,
  setVitalityFlags, setVitalitySafety, setVitalityBaseline, upsertVitalityMeasure, removeVitalityMeasure,
  setVitalityPf, setVitalityAerobic, addVitalitySs, removeVitalitySs, setVitalitySsStage, setVitalityQuiz } from '../js/state/v4.js';
import { readFixture, loadFixture, NOW, MemoryStorage, installGlobals, clearGlobals, useTokyoTime } from './state.helpers.js';

useTokyoTime(test);
test.afterEach(() => clearGlobals());

const D = '2026-12-08';
const T = new Date('2026-12-08T07:20:00+09:00');
const AT = '2026-12-08T07:20:00+09:00';
const EMPTY = { enabled: false, showOnHome: true, showSs: true, safety: null, baseline: null, measures: [], days: {}, ss: { stage: 1, sessions: [] }, quiz: {} };
const OLD_FIXTURES = ['v4-no-nutrition.json', 'v4-entries.json', 'v4-entries-bad.json', 'v4-entries-wrong-type.json'];
const BAD_DATES = ['2026-02-30', '20261208', '2026-13-01', '', null, undefined, 20261208];

async function loadCurrent(name) {
  const local = new MemoryStorage({ [STORAGE_KEY]: readFixture(name) });
  installGlobals({ local });
  const result = await loadState({ now: NOW });
  return { local, result };
}
/* 不合格的寫入：回傳值符合預期，而且 v4 逐字不變 */
function expectNoWrite(v4, fn, expected) {
  const before = JSON.stringify(v4);
  expect(fn()).toBe(expected);
  expect(JSON.stringify(v4)).toBe(before);
}

test.describe('預設值與舊資料', () => {
  test('defaultV4 帶 vitality 預設（模組關閉）；v4 版本不升；每次都是新物件', () => {
    expect(defaultV4().vitality).toStrictEqual(EMPTY);
    expect(defaultVitality()).toStrictEqual(EMPTY);
    expect(defaultV4().version).toBe(1);
    expect(defaultV4().vitality).not.toBe(defaultV4().vitality);
    expect(parseV4({ v4: defaultV4() }).vitality).toStrictEqual(EMPTY);
    expect(parseV4({}).vitality).toStrictEqual(EMPTY);
    expect(parseV4(null).vitality).toStrictEqual(EMPTY);
  });

  for (const name of OLD_FIXTURES) {
    test(`${name}（沒有 vitality）：載入 ok、不寫入、只在記憶體補預設、其他 v4 欄位不變、冪等`, async () => {
      const raw = readFixture(name);
      const before = JSON.parse(raw).v4;
      expect('vitality' in before).toBe(false);
      const parsedBefore = parseV4({ v4: JSON.parse(raw).v4 });
      const { local, result } = await loadCurrent(name);
      expect(result).toStrictEqual({ status: 'ok', error: null });
      expect(getState().version).toBe(3); // 容器版本不升
      expect(parseV4(getState()).vitality).toStrictEqual(EMPTY); // parse 不需要先補
      const { v4, created } = ensureV4(getState());
      expect(created).toBe(false); // app.js 只在 created 時存檔 → 舊資料打開不寫入
      expect(v4.version).toBe(1);
      expect(v4.vitality).toStrictEqual(EMPTY);
      const { vitality, nutrition, ...rest } = v4;
      const { nutrition: nutritionBefore, ...restBefore } = before;
      expect(vitality).toBeDefined();
      expect(rest).toStrictEqual(restBefore);
      if (name === 'v4-entries.json') expect(nutrition).toStrictEqual(nutritionBefore);
      expect(local.snapshot()).toStrictEqual({ [STORAGE_KEY]: raw });
      // 引擎看到的其他欄位與補之前逐欄相同
      const { vitality: pv, ...parsedRest } = parseV4(getState());
      const { vitality: pvBefore, ...parsedRestBefore } = parsedBefore;
      expect(pv).toStrictEqual(pvBefore);
      expect(parsedRest).toStrictEqual(parsedRestBefore);
      const once = JSON.stringify(getState());
      ensureV4(getState());
      expect(JSON.stringify(getState())).toBe(once);
    });
  }

  test('vitality 只有部分欄位：補缺的，已有的不動；型別錯的容器換成空的', () => {
    const state = loadFixture('v4-no-nutrition.json');
    state.v4.vitality = { enabled: true, baseline: { age: 40, startDate: '2026-12-01' }, measures: 'x', ss: { stage: 3 } };
    ensureV4(state);
    expect(state.v4.vitality).toStrictEqual({ enabled: true, showOnHome: true, showSs: true, safety: null, baseline: { age: 40, startDate: '2026-12-01' }, measures: [], days: {}, ss: { stage: 3, sessions: [] }, quiz: {} });
    const once = JSON.stringify(state);
    ensureV4(state);
    expect(JSON.stringify(state)).toBe(once);
  });

  test('ensureV4 對既有 v4 的判斷不變：vitality 是壞的也不重建 v4', () => {
    for (const bad of [null, 'x', 7, [], true]) {
      const state = loadFixture('v4-entries.json');
      const stretch = JSON.stringify(state.v4.stretch);
      state.v4.vitality = bad;
      const r = ensureV4(state);
      expect(r.created).toBe(false);
      expect(r.moved).toBeNull();
      expect(JSON.stringify(state.v4.stretch)).toBe(stretch);
      expect(state.v4.vitality).toStrictEqual(EMPTY);
    }
  });
});

test.describe('parseVitality', () => {
  test('v4-vitality.json：好資料原樣通過（形狀、順序都不變），不改動傳入資料；冪等', () => {
    const state = loadFixture('v4-vitality.json');
    const v = parseV4(state).vitality;
    expect(v).toStrictEqual(state.v4.vitality);
    expect(v).not.toBe(state.v4.vitality);
    expect(Object.keys(v)).toEqual(['enabled', 'showOnHome', 'showSs', 'safety', 'baseline', 'measures', 'days', 'ss', 'quiz']);
    expect(v.measures.map((m) => m.date)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);
    expect(Object.keys(v.days)).toEqual(['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']);
    expect(parseVitality(v)).toStrictEqual(v);
    expect(JSON.stringify(state)).toBe(JSON.stringify(loadFixture('v4-vitality.json')));
    // 回傳的是副本：改它不會動到 state
    v.measures[0].ehs = 1; v.days[D].pf = 9; v.ss.sessions.pop(); v.quiz.ch1.correct = 0; v.baseline.age = 99; v.safety.pelvicFlag = true;
    expect(JSON.stringify(state)).toBe(JSON.stringify(loadFixture('v4-vitality.json')));
  });

  test('v4-vitality-bad.json：壞值過濾、不丟例外、不改動傳入資料', () => {
    const state = loadFixture('v4-vitality-bad.json');
    const before = JSON.stringify(state);
    const v = parseV4(state).vitality;
    expect(JSON.stringify(state)).toBe(before);
    expect(v).toStrictEqual({
      enabled: false, // 'yes' 不是 true
      showOnHome: true, // 0 不是 false
      showSs: false,
      safety: null, // passedAt 'yesterday'
      baseline: null, // age 17
      measures: [
        { date: '2026-11-24', ehs: 1, ejSec: 7200, waistCm: null, weightKg: null, at: null },
        { date: '2026-12-08', ehs: 4, ejSec: null, waistCm: 40, weightKg: 400, at: AT }, // 同一天取最後一筆；ejSec 1.5 → null
        { date: '2026-12-15', ehs: null, ejSec: null, waistCm: 200, weightKg: 20, at: null }
      ],
      days: {
        '2026-12-01': { pf: 3, aerobicMin: 30, aerobicKind: 'steady' },
        '2026-12-04': { pf: 0, aerobicMin: 40, aerobicKind: null },
        '2026-12-05': { pf: 10, aerobicMin: 0, aerobicKind: null },
        '2026-12-09': { pf: 0, aerobicMin: 300, aerobicKind: 'interval' },
        '2026-12-11': { pf: 0, aerobicMin: 20, aerobicKind: null }
      },
      ss: { stage: 1, sessions: [
        { id: 's1', date: '2026-12-09', stage: 1, stops: 4, seconds: 420, at: AT },
        { id: 's6', date: '2026-12-10', stage: 5, stops: 0, seconds: 0, at: null },
        { id: 's8', date: '2026-12-11', stage: 1, stops: 50, seconds: 7200, at: AT }
      ] },
      quiz: { ch1: { correct: 3, total: 3, at: AT }, ch4: { correct: 0, total: 3, at: null } }
    });
    expect(JSON.stringify(v)).not.toContain('base64');
    expect(JSON.stringify(v)).not.toContain('不認得');
    expect(parseVitality(v)).toStrictEqual(v);
  });

  test('任何型別的 vitality 與子欄位都不丟例外', () => {
    for (const raw of [undefined, null, 0, 'x', [], true, {}, { measures: null }, { measures: 'x' }, { measures: {} }, { measures: [[], 1, null] },
      { days: [] }, { days: 'x' }, { days: { [D]: null } }, { days: { [D]: 7 } }, { ss: null }, { ss: [] }, { ss: 'x' }, { ss: { sessions: {} } },
      { ss: { sessions: [null, 1, 'x', []] } }, { quiz: [] }, { quiz: 'x' }, { quiz: { a: null, b: 1, c: [] } }, { safety: 'x' }, { safety: [] },
      { baseline: 'x' }, { baseline: [] }, { baseline: {} }, { safety: {} }, { enabled: 1, showOnHome: null, showSs: 'no' }]) {
      expect(parseVitality(raw), JSON.stringify(raw)).toStrictEqual(EMPTY);
      expect(parseV4({ v4: { ...defaultV4(), vitality: raw } }).vitality).toStrictEqual(EMPTY);
    }
    const proto = JSON.parse('{"quiz":{"__proto__":{"correct":1,"total":1},"constructor":{"correct":1,"total":1}},"days":{"__proto__":{"pf":1}}}');
    const v = parseVitality(proto);
    expect(Object.keys(v.quiz)).toEqual(['constructor']);
    expect(Object.getPrototypeOf(v.quiz)).toBe(Object.prototype);
    expect(v.days).toStrictEqual({});
  });

  test('safety：passedAt 要是含 offset 的 ISO、pelvicFlag 要是布林，否則 null（重做安全檢查）', () => {
    const s = (safety) => parseVitality({ safety }).safety;
    expect(s({ passedAt: AT, pelvicFlag: true, extra: 1 })).toStrictEqual({ passedAt: AT, pelvicFlag: true });
    expect(s({ passedAt: AT, pelvicFlag: false })).toStrictEqual({ passedAt: AT, pelvicFlag: false });
    for (const bad of [{ passedAt: AT }, { passedAt: AT, pelvicFlag: 'no' }, { passedAt: AT, pelvicFlag: 0 }, { passedAt: '2026-12-08T07:20:00', pelvicFlag: false },
      { passedAt: '2026-12-08', pelvicFlag: false }, { passedAt: null, pelvicFlag: false }, { pelvicFlag: true }]) expect(s(bad), JSON.stringify(bad)).toBeNull();
  });

  test('baseline：age 18–99 的整數、startDate 真實日期；任一欄壞掉 → 整個 null', () => {
    const b = (baseline) => parseVitality({ baseline }).baseline;
    expect(b({ age: 18, startDate: '2026-12-01', x: 1 })).toStrictEqual({ age: 18, startDate: '2026-12-01' });
    expect(b({ age: 99, startDate: '2028-02-29' })).toStrictEqual({ age: 99, startDate: '2028-02-29' });
    for (const bad of [{ age: 17, startDate: D }, { age: 100, startDate: D }, { age: 40.5, startDate: D }, { age: '40', startDate: D }, { age: NaN, startDate: D },
      { age: 40 }, { startDate: D }, { age: 40, startDate: '2026-02-30' }, { age: 40, startDate: '2027-02-29' }, { age: 40, startDate: AT }]) expect(b(bad), JSON.stringify(bad)).toBeNull();
  });

  test('measures 邊界：ehs 1–4、ejSec 1–7200（整數）、waistCm 40–200、weightKg 20–400；壞欄 → null；四欄全 null → 丟掉', () => {
    const one = (extra) => parseVitality({ measures: [{ date: D, at: AT, ...extra }] }).measures[0] ?? null;
    expect(one({ ehs: 1, ejSec: 1, waistCm: 40, weightKg: 20 })).toStrictEqual({ date: D, ehs: 1, ejSec: 1, waistCm: 40, weightKg: 20, at: AT });
    expect(one({ ehs: 4, ejSec: 7200, waistCm: 200, weightKg: 400 })).toMatchObject({ ehs: 4, ejSec: 7200, waistCm: 200, weightKg: 400 });
    expect(one({ ehs: 2, waistCm: 88.5, weightKg: 79.9 })).toMatchObject({ ehs: 2, ejSec: null, waistCm: 88.5, weightKg: 79.9 });
    expect(one({ ehs: 0, ejSec: 0, waistCm: 39.99, weightKg: 19.99 })).toBeNull();
    expect(one({ ehs: 5, ejSec: 7201, waistCm: 200.01, weightKg: 400.01 })).toBeNull();
    expect(one({ ehs: 2.5, ejSec: 90.5, waistCm: '90', weightKg: Infinity })).toBeNull();
    expect(one({})).toBeNull();
    expect(one({ ehs: 0, ejSec: 60 })).toMatchObject({ ehs: null, ejSec: 60 });
    expect(one({ ehs: 3, at: 'bad' })).toMatchObject({ ehs: 3, at: null });
    expect(parseVitality({ measures: [{ date: '2026-02-30', ehs: 3 }, { date: '2026-12-8', ehs: 3 }] }).measures).toEqual([]);
  });

  test('measures：一天一筆取最後一筆、依日期排序', () => {
    const m = parseVitality({ measures: [{ date: '2026-12-15', ehs: 2 }, { date: '2026-12-01', ehs: 1 }, { date: '2026-12-15', ehs: 4 }, { date: '2026-12-08', ehs: 3 }, { date: '2026-12-01', ehs: 9 }] }).measures;
    // 最後一筆 12-01 四欄都不合格 → 那筆丟掉，前一筆合格的 12-01 留著
    expect(m.map((x) => [x.date, x.ehs])).toEqual([['2026-12-01', 1], ['2026-12-08', 3], ['2026-12-15', 4]]);
  });

  test('days 邊界：pf 0–10、aerobicMin 0–300（整數）；三欄都是 0／null → 不帶出', () => {
    const day = (d) => parseVitality({ days: { [D]: d } }).days[D] ?? null;
    expect(day({ pf: 10, aerobicMin: 300, aerobicKind: 'interval' })).toStrictEqual({ pf: 10, aerobicMin: 300, aerobicKind: 'interval' });
    expect(day({ pf: 1, aerobicMin: 0, aerobicKind: null })).toStrictEqual({ pf: 1, aerobicMin: 0, aerobicKind: null });
    expect(day({ pf: 0, aerobicMin: 1, aerobicKind: 'steady' })).toStrictEqual({ pf: 0, aerobicMin: 1, aerobicKind: 'steady' });
    expect(day({ pf: 0, aerobicMin: 0, aerobicKind: null })).toBeNull();
    expect(day({ pf: 0, aerobicMin: 0, aerobicKind: 'steady' })).toBeNull(); // 0 分鐘的種類不算紀錄
    expect(day({ pf: 11, aerobicMin: 301 })).toBeNull();
    expect(day({ pf: -1, aerobicMin: 30.5 })).toBeNull();
    expect(day({ pf: 11, aerobicMin: 30, aerobicKind: 'steady' })).toStrictEqual({ pf: 0, aerobicMin: 30, aerobicKind: 'steady' });
    expect(day({ pf: 2, aerobicMin: 301, aerobicKind: 'steady' })).toStrictEqual({ pf: 2, aerobicMin: 0, aerobicKind: null });
    expect(day({ pf: 2, aerobicMin: 30, aerobicKind: 'walk' })).toStrictEqual({ pf: 2, aerobicMin: 30, aerobicKind: null });
    expect(day({})).toBeNull();
  });

  test('ss 邊界：stage 1–5、stops 0–50、seconds 0–7200；sessions 最多帶出最後 2000 筆', () => {
    const ok = { id: 'a', date: D, stage: 1, stops: 0, seconds: 0, at: AT };
    const one = (extra) => parseVitality({ ss: { stage: 1, sessions: [{ ...ok, ...extra }] } }).ss.sessions[0] ?? null;
    expect(one({})).toStrictEqual(ok);
    expect(one({ stage: 5, stops: 50, seconds: 7200 })).toMatchObject({ stage: 5, stops: 50, seconds: 7200 });
    for (const bad of [{ stage: 0 }, { stage: 6 }, { stage: 1.5 }, { stops: -1 }, { stops: 51 }, { stops: 1.5 }, { seconds: -1 }, { seconds: 7201 }, { seconds: 0.5 },
      { seconds: '60' }, { date: '2026-02-30' }, { id: '' }, { id: 5 }, { id: 'x'.repeat(81) }]) expect(one(bad), JSON.stringify(bad)).toBeNull();
    expect(one({ id: 'x'.repeat(80) })).not.toBeNull();
    for (const [stage, want] of [[1, 1], [5, 5], [0, 1], [6, 1], [2.5, 1], ['3', 1], [null, 1]]) expect(parseVitality({ ss: { stage, sessions: [] } }).ss.stage).toBe(want);

    expect(VITALITY_LIMITS.maxSessions).toBe(2000);
    const many = Array.from({ length: 2003 }, (_, i) => ({ ...ok, id: `s${i}` }));
    const kept = parseVitality({ ss: { stage: 1, sessions: many } }).ss.sessions;
    expect(kept).toHaveLength(2000);
    expect(kept[0].id).toBe('s3');
    expect(kept.at(-1).id).toBe('s2002');
    expect(parseVitality({ ss: { stage: 1, sessions: many.slice(0, 2000) } }).ss.sessions).toHaveLength(2000);
  });

  test('quiz：0 ≤ correct ≤ total、total ≥ 1 的整數才留', () => {
    const q = (v) => parseVitality({ quiz: { ch1: v } }).quiz.ch1 ?? null;
    expect(q({ correct: 0, total: 3, at: AT })).toStrictEqual({ correct: 0, total: 3, at: AT });
    expect(q({ correct: 3, total: 3, at: 'x', extra: 1 })).toStrictEqual({ correct: 3, total: 3, at: null });
    for (const bad of [{ correct: 4, total: 3 }, { correct: -1, total: 3 }, { correct: 1, total: 0 }, { correct: 1.5, total: 3 }, { correct: '1', total: 3 }, { total: 3 }, { correct: 1 }]) expect(q(bad), JSON.stringify(bad)).toBeNull();
    expect(parseVitality({ quiz: { ['x'.repeat(41)]: { correct: 1, total: 1 } } }).quiz).toStrictEqual({});
  });
});

test.describe('寫入函式', () => {
  test('setVitalityFlags：只改有給的布林；不合格不寫', () => {
    const v4 = defaultV4();
    expect(setVitalityFlags(v4, { enabled: true })).toBe(true);
    expect(v4.vitality).toMatchObject({ enabled: true, showOnHome: true, showSs: true });
    expect(setVitalityFlags(v4, { showOnHome: false, showSs: false })).toBe(true);
    expect(v4.vitality).toMatchObject({ enabled: true, showOnHome: false, showSs: false });
    expect(setVitalityFlags(v4, { enabled: false, showOnHome: true, showSs: true })).toBe(true);
    expect(v4.vitality).toStrictEqual(EMPTY);
    for (const bad of [undefined, null, {}, 'x', [], { enabled: 1 }, { enabled: true, showSs: 'no' }, { showOnHome: null }, { other: true }]) expectNoWrite(v4, () => setVitalityFlags(v4, bad), false);
    expect(setVitalityFlags(null, { enabled: true })).toBe(false);
  });

  test('關閉模組後紀錄保留', () => {
    const v4 = loadFixture('v4-vitality.json').v4;
    const before = JSON.parse(JSON.stringify(v4.vitality));
    expect(setVitalityFlags(v4, { enabled: false })).toBe(true);
    expect(v4.vitality).toStrictEqual({ ...before, enabled: false });
  });

  test('setVitalitySafety：passed=true 寫 passedAt（含 offset）與 pelvicFlag；passed=false → null', () => {
    const v4 = defaultV4();
    expect(setVitalitySafety(v4, { passed: true, pelvicFlag: false, now: T })).toBe(true);
    expect(v4.vitality.safety).toStrictEqual({ passedAt: AT, pelvicFlag: false });
    expect(setVitalitySafety(v4, { passed: true, pelvicFlag: true, now: T })).toBe(true);
    expect(v4.vitality.safety).toStrictEqual({ passedAt: AT, pelvicFlag: true });
    for (const bad of [undefined, null, {}, { passed: true }, { passed: true, pelvicFlag: 'no' }, { passed: 1, pelvicFlag: false }, { pelvicFlag: false }, { passed: 'false' }]) expectNoWrite(v4, () => setVitalitySafety(v4, bad), false);
    expect(setVitalitySafety(v4, { passed: false, pelvicFlag: true, now: T })).toBe(true);
    expect(v4.vitality.safety).toBeNull();
    expect(setVitalitySafety(v4, { passed: false })).toBe(true); // 可重做
    expect(v4.vitality.safety).toBeNull();
    expect(parseVitality(v4.vitality)).toStrictEqual(EMPTY);
  });

  test('setVitalityBaseline：age 18／99 可寫；17、100、小數、字串、壞日期不寫', () => {
    const v4 = defaultV4();
    expect(setVitalityBaseline(v4, { age: 18, startDate: '2026-12-01' })).toBe(true);
    expect(v4.vitality.baseline).toStrictEqual({ age: 18, startDate: '2026-12-01' });
    expect(setVitalityBaseline(v4, { age: 99, startDate: D, extra: 1 })).toBe(true);
    expect(v4.vitality.baseline).toStrictEqual({ age: 99, startDate: D });
    for (const bad of [undefined, null, {}, { age: 17, startDate: D }, { age: 100, startDate: D }, { age: 40.5, startDate: D }, { age: '40', startDate: D }, { age: 40 },
      ...BAD_DATES.map((startDate) => ({ age: 40, startDate }))]) expectNoWrite(v4, () => setVitalityBaseline(v4, bad), false);
  });

  test('upsertVitalityMeasure：一天一筆、重記整筆覆蓋、依日期排序；回傳寫入的那筆', () => {
    const v4 = defaultV4();
    expect(upsertVitalityMeasure(v4, { date: '2026-12-15', ehs: 3, ejSec: 150, waistCm: 89.5, weightKg: 79.5, now: T })).toStrictEqual({ date: '2026-12-15', ehs: 3, ejSec: 150, waistCm: 89.5, weightKg: 79.5, at: AT });
    expect(upsertVitalityMeasure(v4, { date: '2026-12-01', ehs: 1, now: T })).toStrictEqual({ date: '2026-12-01', ehs: 1, ejSec: null, waistCm: null, weightKg: null, at: AT });
    upsertVitalityMeasure(v4, { date: D, ehs: 4, ejSec: 7200, waistCm: 200, weightKg: 400, now: T });
    const got = upsertVitalityMeasure(v4, { date: '2026-12-15', waistCm: 40, weightKg: 20, ejSec: 1, now: T });
    expect(v4.vitality.measures.map((m) => m.date)).toEqual(['2026-12-01', D, '2026-12-15']);
    expect(v4.vitality.measures[2]).toStrictEqual({ date: '2026-12-15', ehs: null, ejSec: 1, waistCm: 40, weightKg: 20, at: AT }); // 覆蓋，不是合併
    got.ehs = 4; // 回傳的是副本
    expect(v4.vitality.measures[2].ehs).toBeNull();
    expect(parseVitality(v4.vitality).measures).toStrictEqual(v4.vitality.measures);
  });

  test('upsertVitalityMeasure：不合格 → null，什麼都不寫（原有的當天紀錄也不動）', () => {
    const v4 = defaultV4();
    upsertVitalityMeasure(v4, { date: D, ehs: 3, now: T });
    for (const bad of [{ ehs: 0 }, { ehs: 5 }, { ehs: 2.5 }, { ehs: '3' }, { ejSec: 0 }, { ejSec: 7201 }, { ejSec: 60.5 }, { waistCm: 39.9 }, { waistCm: 200.1 }, { waistCm: '90' },
      { weightKg: 19.9 }, { weightKg: 400.1 }, { weightKg: NaN }, { ehs: 3, weightKg: Infinity }, {}, { ehs: null, ejSec: null, waistCm: null, weightKg: null }]) {
      expectNoWrite(v4, () => upsertVitalityMeasure(v4, { date: D, now: T, ...bad }), null);
    }
    for (const date of BAD_DATES) expectNoWrite(v4, () => upsertVitalityMeasure(v4, { date, ehs: 3, now: T }), null);
    expectNoWrite(v4, () => upsertVitalityMeasure(v4), null);
    expectNoWrite(v4, () => upsertVitalityMeasure(v4, null), null);
  });

  test('removeVitalityMeasure：刪到 true、刪不到 false', () => {
    const v4 = loadFixture('v4-vitality.json').v4;
    expectNoWrite(v4, () => removeVitalityMeasure(v4, '2026-12-02'), false);
    for (const date of BAD_DATES) expectNoWrite(v4, () => removeVitalityMeasure(v4, date), false);
    expect(removeVitalityMeasure(v4, D)).toBe(true);
    expect(removeVitalityMeasure(v4, D)).toBe(false);
    expect(v4.vitality.measures.map((m) => m.date)).toEqual(['2026-12-01', '2026-12-15']);
  });

  test('setVitalityPf：0–10 的整數；0 且當天沒有有氧 → 拿掉日期；不動有氧', () => {
    const v4 = defaultV4();
    expect(setVitalityPf(v4, D, 1)).toBe(true);
    expect(v4.vitality.days).toStrictEqual({ [D]: { pf: 1, aerobicMin: 0, aerobicKind: null } });
    expect(setVitalityPf(v4, D, 10)).toBe(true);
    expect(v4.vitality.days[D].pf).toBe(10);
    for (const bad of [-1, 11, 1.5, '2', null, undefined, NaN]) expectNoWrite(v4, () => setVitalityPf(v4, D, bad), false);
    for (const date of BAD_DATES) expectNoWrite(v4, () => setVitalityPf(v4, date, 1), false);
    expect(setVitalityPf(v4, D, 0)).toBe(true);
    expect(v4.vitality.days).toStrictEqual({});
    expect(setVitalityPf(v4, D, 0)).toBe(true); // 本來就沒有：不會留下空的日期
    expect(v4.vitality.days).toStrictEqual({});
    setVitalityAerobic(v4, D, { minutes: 30, kind: 'steady' });
    setVitalityPf(v4, D, 2);
    setVitalityPf(v4, D, 0);
    expect(v4.vitality.days).toStrictEqual({ [D]: { pf: 0, aerobicMin: 30, aerobicKind: 'steady' } });
  });

  test('setVitalityAerobic：1–300 分鐘＋種類；minutes=0 → 清掉；不動 pf', () => {
    const v4 = defaultV4();
    expect(setVitalityAerobic(v4, D, { minutes: 40, kind: 'interval' })).toBe(true);
    expect(v4.vitality.days).toStrictEqual({ [D]: { pf: 0, aerobicMin: 40, aerobicKind: 'interval' } });
    expect(setVitalityAerobic(v4, D, { minutes: 300, kind: 'steady' })).toBe(true);
    expect(v4.vitality.days[D]).toStrictEqual({ pf: 0, aerobicMin: 300, aerobicKind: 'steady' });
    expect(setVitalityAerobic(v4, D, { minutes: 1 })).toBe(true); // 沒給種類 → null
    expect(v4.vitality.days[D]).toStrictEqual({ pf: 0, aerobicMin: 1, aerobicKind: null });
    for (const bad of [undefined, null, {}, { minutes: -1, kind: 'steady' }, { minutes: 301, kind: 'steady' }, { minutes: 30.5, kind: 'steady' }, { minutes: '30', kind: 'steady' },
      { minutes: 30, kind: 'walk' }, { minutes: 30, kind: 1 }, { kind: 'steady' }]) expectNoWrite(v4, () => setVitalityAerobic(v4, D, bad), false);
    for (const date of BAD_DATES) expectNoWrite(v4, () => setVitalityAerobic(v4, date, { minutes: 30, kind: 'steady' }), false);
    setVitalityPf(v4, D, 3);
    expect(setVitalityAerobic(v4, D, { minutes: 0, kind: 'steady' })).toBe(true);
    expect(v4.vitality.days).toStrictEqual({ [D]: { pf: 3, aerobicMin: 0, aerobicKind: null } });
    setVitalityPf(v4, D, 0);
    expect(v4.vitality.days).toStrictEqual({});
    setVitalityAerobic(v4, D, { minutes: 30, kind: 'steady' });
    expect(setVitalityAerobic(v4, D, { minutes: 0 })).toBe(true);
    expect(v4.vitality.days).toStrictEqual({});
    expect(parseVitality(v4.vitality)).toStrictEqual(EMPTY);
  });

  test('當天原本是壞資料：寫入時整理成合格形狀', () => {
    const v4 = loadFixture('v4-vitality-bad.json').v4;
    expect(setVitalityPf(v4, '2026-12-04', 2)).toBe(true);
    expect(v4.vitality.days['2026-12-04']).toStrictEqual({ pf: 2, aerobicMin: 40, aerobicKind: null });
    expect(setVitalityAerobic(v4, '2026-12-06', { minutes: 20, kind: 'steady' })).toBe(true);
    expect(v4.vitality.days['2026-12-06']).toStrictEqual({ pf: 0, aerobicMin: 20, aerobicKind: 'steady' });
  });

  test('addVitalitySs：回傳 id（由 now 決定，可重現）；同一個 now 連加不重複；不改 ss.stage', () => {
    const v4 = defaultV4();
    const id = addVitalitySs(v4, { date: D, stage: 1, stops: 4, seconds: 420, now: T });
    expect(id).toBe(`ss-${T.getTime().toString(36)}-0`);
    expect(v4.vitality.ss).toStrictEqual({ stage: 1, sessions: [{ id, date: D, stage: 1, stops: 4, seconds: 420, at: AT }] });
    const id2 = addVitalitySs(v4, { date: D, stage: 5, stops: 50, seconds: 7200, now: T });
    const id3 = addVitalitySs(v4, { date: D, stage: 2, stops: 0, seconds: 0, now: T, note: '多餘的參數' });
    expect([id2, id3]).toEqual([`ss-${T.getTime().toString(36)}-1`, `ss-${T.getTime().toString(36)}-2`]);
    expect(Object.keys(v4.vitality.ss.sessions[2])).toEqual(['id', 'date', 'stage', 'stops', 'seconds', 'at']);
    expect(v4.vitality.ss.stage).toBe(1);
    expect(removeVitalitySs(v4, id2)).toBe(true);
    const id4 = addVitalitySs(v4, { date: D, stage: 1, stops: 1, seconds: 60, now: T });
    expect(new Set([id, id3, id4]).size).toBe(3);
    expect(parseVitality(v4.vitality).ss.sessions).toStrictEqual(v4.vitality.ss.sessions);
    // 另一個 defaultV4 上同樣的輸入 → 同樣的 id
    expect(addVitalitySs(defaultV4(), { date: D, stage: 1, stops: 4, seconds: 420, now: T })).toBe(id);
  });

  test('addVitalitySs：不合格 → null，什麼都不寫', () => {
    const v4 = defaultV4();
    const ok = { date: D, stage: 1, stops: 4, seconds: 420, now: T };
    for (const bad of [{ stage: 0 }, { stage: 6 }, { stage: 1.5 }, { stage: '1' }, { stops: -1 }, { stops: 51 }, { stops: 2.5 }, { stops: null }, { seconds: -1 }, { seconds: 7201 },
      { seconds: 59.5 }, { seconds: undefined }, ...BAD_DATES.map((date) => ({ date }))]) expectNoWrite(v4, () => addVitalitySs(v4, { ...ok, ...bad }), null);
    expectNoWrite(v4, () => addVitalitySs(v4), null);
    expectNoWrite(v4, () => addVitalitySs(v4, null), null);
    expect(typeof addVitalitySs(v4, { ...ok, now: 'not a date' })).toBe('string'); // now 不是 Date → 用現在時間，不丟例外
  });

  test('removeVitalitySs：刪到 true、刪不到 false', () => {
    const v4 = loadFixture('v4-vitality.json').v4;
    for (const bad of ['nope', '', null, undefined, 5]) expectNoWrite(v4, () => removeVitalitySs(v4, bad), false);
    expect(removeVitalitySs(v4, 'ss-mj0a1b00-0')).toBe(true);
    expect(removeVitalitySs(v4, 'ss-mj0a1b00-0')).toBe(false);
    expect(v4.vitality.ss.sessions.map((s) => s.id)).toEqual(['ss-mixkd000-0', 'ss-mj2c3d00-0']);
    expect(v4.vitality.ss.stage).toBe(2);
  });

  test('setVitalitySsStage：1–5 的整數', () => {
    const v4 = defaultV4();
    for (const n of [5, 1, 3]) { expect(setVitalitySsStage(v4, n)).toBe(true); expect(v4.vitality.ss.stage).toBe(n); }
    for (const bad of [0, 6, 2.5, '2', null, undefined, NaN]) expectNoWrite(v4, () => setVitalitySsStage(v4, bad), false);
  });

  test('setVitalityQuiz：每章一筆、重考覆蓋；已全對的不被較差的結果蓋掉', () => {
    const v4 = defaultV4();
    const later = new Date('2026-12-09T12:00:00+09:00');
    expect(setVitalityQuiz(v4, 'ch1', { correct: 1, total: 3, now: T })).toBe(true);
    expect(v4.vitality.quiz).toStrictEqual({ ch1: { correct: 1, total: 3, at: AT } });
    expect(setVitalityQuiz(v4, 'ch1', { correct: 0, total: 3, now: later })).toBe(true); // 還沒全對：照最新的
    expect(v4.vitality.quiz.ch1).toStrictEqual({ correct: 0, total: 3, at: '2026-12-09T12:00:00+09:00' });
    expect(setVitalityQuiz(v4, 'ch1', { correct: 3, total: 3, now: T })).toBe(true);
    expect(setVitalityQuiz(v4, 'ch1', { correct: 2, total: 3, now: later })).toBe(true);
    expect(setVitalityQuiz(v4, 'ch1', { correct: 3, total: 3, now: later })).toBe(true);
    expect(v4.vitality.quiz.ch1).toStrictEqual({ correct: 3, total: 3, at: AT }); // 保留第一次全對與它的時間
    expect(setVitalityQuiz(v4, 'ch2', { correct: 0, total: 3, now: T })).toBe(true);
    expect(Object.keys(v4.vitality.quiz)).toEqual(['ch1', 'ch2']);
    for (const bad of [undefined, null, {}, { correct: 4, total: 3 }, { correct: -1, total: 3 }, { correct: 1.5, total: 3 }, { correct: 1, total: 0 }, { correct: '1', total: 3 }, { correct: 1 }]) {
      expectNoWrite(v4, () => setVitalityQuiz(v4, 'ch2', bad), false);
    }
    for (const id of ['', null, undefined, 5, 'x'.repeat(41), '__proto__']) expectNoWrite(v4, () => setVitalityQuiz(v4, id, { correct: 1, total: 3, now: T }), false);
    expect(parseVitality(v4.vitality).quiz).toStrictEqual(v4.vitality.quiz);
  });

  test('舊資料（沒有 vitality）與壞的 vitality：每個寫入函式都能直接用，不丟例外，不動其他 v4 欄位', () => {
    for (const make of [() => loadFixture('v4-no-nutrition.json').v4, () => ({ ...loadFixture('v4-entries.json').v4, vitality: 'x' }),
      () => ({ ...loadFixture('v4-entries.json').v4, vitality: { measures: 'x', days: [], ss: null, quiz: 7 } }), () => ({})]) {
      const v4 = make();
      const restBefore = JSON.parse(JSON.stringify(v4));
      delete restBefore.vitality;
      expect(setVitalityFlags(v4, { enabled: true })).toBe(true);
      expect(setVitalitySafety(v4, { passed: true, pelvicFlag: false, now: T })).toBe(true);
      expect(setVitalityBaseline(v4, { age: 40, startDate: '2026-12-01' })).toBe(true);
      expect(upsertVitalityMeasure(v4, { date: D, ehs: 3, now: T })).not.toBeNull();
      expect(setVitalityPf(v4, D, 2)).toBe(true);
      expect(setVitalityAerobic(v4, D, { minutes: 30, kind: 'steady' })).toBe(true);
      const id = addVitalitySs(v4, { date: D, stage: 1, stops: 3, seconds: 300, now: T });
      expect(typeof id).toBe('string');
      expect(setVitalitySsStage(v4, 2)).toBe(true);
      expect(setVitalityQuiz(v4, 'ch1', { correct: 3, total: 3, now: T })).toBe(true);
      const { vitality, ...rest } = v4;
      expect(rest).toStrictEqual(restBefore);
      expect(parseVitality(vitality)).toStrictEqual({
        enabled: true, showOnHome: true, showSs: true, safety: { passedAt: AT, pelvicFlag: false }, baseline: { age: 40, startDate: '2026-12-01' },
        measures: [{ date: D, ehs: 3, ejSec: null, waistCm: null, weightKg: null, at: AT }], days: { [D]: { pf: 2, aerobicMin: 30, aerobicKind: 'steady' } },
        ss: { stage: 2, sessions: [{ id, date: D, stage: 1, stops: 3, seconds: 300, at: AT }] }, quiz: { ch1: { correct: 3, total: 3, at: AT } }
      });
      expect(removeVitalityMeasure(v4, D)).toBe(true);
      expect(removeVitalitySs(v4, id)).toBe(true);
    }
    const bad = loadFixture('v4-vitality-bad.json').v4;
    expect(typeof addVitalitySs(bad, { date: D, stage: 1, stops: 3, seconds: 300, now: T })).toBe('string');
    expect(removeVitalitySs(bad, 's1')).toBe(true); // 重複 id 的兩筆一起刪
    expect(upsertVitalityMeasure(bad, { date: D, ehs: 2, now: T })).not.toBeNull();
    expect(parseVitality(bad.vitality).measures.map((m) => [m.date, m.ehs])).toEqual([['2026-11-24', 1], [D, 2], ['2026-12-15', null]]);
    for (const fn of [setVitalityFlags, setVitalitySafety, setVitalityBaseline, removeVitalityMeasure, setVitalityPf, setVitalityAerobic, removeVitalitySs, setVitalitySsStage, setVitalityQuiz]) {
      for (const v of [null, undefined, 'x', []]) expect(fn(v, D, {})).toBe(false);
    }
    for (const fn of [upsertVitalityMeasure, addVitalitySs]) for (const v of [null, undefined, 'x', []]) expect(fn(v, { date: D, ehs: 3, stage: 1, stops: 1, seconds: 1 })).toBeNull();
  });
});

test.describe('載入、備份、匯入（容器不認得 v4，原樣保留）', () => {
  test('v4-vitality.json：載入 ok、不寫入、v4 原樣', async () => {
    const raw = readFixture('v4-vitality.json');
    const { local, result } = await loadCurrent('v4-vitality.json');
    expect(result).toStrictEqual({ status: 'ok', error: null });
    expect(getState().v4).toStrictEqual(JSON.parse(raw).v4);
    expect(ensureV4(getState()).created).toBe(false);
    expect(getState().v4).toStrictEqual(JSON.parse(raw).v4); // 完整資料：fillMissing 不改任何東西
    expect(local.snapshot()).toStrictEqual({ [STORAGE_KEY]: raw });
  });

  test('備份 → 匯入 → 套用：vitality 逐欄相同（含存檔後重新載入）', async () => {
    const { local } = await loadCurrent('v4-vitality.json');
    const v4 = ensureV4(getState()).v4;
    const id = addVitalitySs(v4, { date: '2026-12-14', stage: 2, stops: 3, seconds: 480, now: T });
    upsertVitalityMeasure(v4, { date: '2026-12-22', ehs: 4, ejSec: 200, waistCm: 88, weightKg: 79, now: T });
    setVitalityPf(v4, '2026-12-12', 3);
    setVitalityAerobic(v4, '2026-12-12', { minutes: 40, kind: 'interval' });
    setVitalityQuiz(v4, 'ch3', { correct: 2, total: 3, now: T });
    expect(await saveState()).toBe(true);
    const expected = JSON.parse(JSON.stringify(v4));
    const { text, stamped, filename } = buildBackup(getState(), NOW);
    expect(filename).toBe('daily-ten-backup-2026-10-02.json');
    expect(stamped.v4).toStrictEqual(expected);
    expect(JSON.parse(text).v4.vitality).toStrictEqual(expected.vitality);

    // 換一台裝置（目前是沒有 vitality 的舊資料）匯入
    await loadCurrent('v4-no-nutrition.json');
    const r = parseImport(text, { now: NOW });
    expect(r.ok).toBe(true);
    expect(r.incoming.v4).toStrictEqual(expected);
    expect(getState().v4.vitality).toBeUndefined(); // 預覽階段不覆蓋
    expect(await applyImport(r.incoming)).toBe(true);
    for (const key of Object.keys(expected.vitality)) expect(getState().v4.vitality[key], key).toStrictEqual(expected.vitality[key]);
    expect(Object.keys(getState().v4.vitality)).toEqual(Object.keys(expected.vitality));
    expect(getState().v4).toStrictEqual(expected);

    const stored = globalThis.localStorage.getItem(STORAGE_KEY);
    installGlobals({ local: new MemoryStorage({ [STORAGE_KEY]: stored }) });
    expect((await loadState({ now: NOW })).status).toBe('ok');
    const parsed = parseV4(getState()).vitality;
    expect(parsed).toStrictEqual(expected.vitality);
    expect(parsed.ss.sessions.at(-1)).toMatchObject({ id, stage: 2, stops: 3, seconds: 480 });
    expect(local.getItem(STORAGE_KEY)).not.toBe(stored); // 原裝置的資料沒被動到
  });

  test('v4-vitality-bad.json：載入不出錯卡、不寫入；匯入不丟例外（壞值原樣保留，讀取時才過濾）；之後照常可寫', async () => {
    const raw = readFixture('v4-vitality-bad.json');
    const { local, result } = await loadCurrent('v4-vitality-bad.json');
    expect(result).toStrictEqual({ status: 'ok', error: null });
    expect(local.snapshot()).toStrictEqual({ [STORAGE_KEY]: raw });
    expect(() => parseV4(getState())).not.toThrow();
    const cleaned = parseV4(getState()).vitality;

    await loadCurrent('v4-vitality.json');
    const r = parseImport(raw, { now: NOW });
    expect(r.ok).toBe(true);
    expect(r.incoming.v4.vitality).toStrictEqual(JSON.parse(raw).v4.vitality);
    expect(await applyImport(r.incoming)).toBe(true);
    const { v4, created } = ensureV4(getState());
    expect(created).toBe(false);
    expect(parseV4(getState()).vitality).toStrictEqual(cleaned);
    expect(typeof addVitalitySs(v4, { date: D, stage: 1, stops: 2, seconds: 200, now: T })).toBe('string');
    expect(await saveState()).toBe(true);
  });
});

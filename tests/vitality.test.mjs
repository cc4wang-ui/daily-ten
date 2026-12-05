/* Daily Ten — 活力訓練引擎單元測試（node --test）：週次、心率、週次處方、計時分段、今日任務的鎖定、停－動進階、小測驗、XP 與 summarize 併入、數字白名單。
   個人數值不進 repo：這裡的年齡、量測全部是假數字。 */
process.env.TZ = 'Asia/Tokyo';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summarize } from '../js/game/core.js';
import { defaultV4, parseV4, logStretch } from '../js/state/v4.js';
import { vitalityWeek, hrZones, planForWeek, pfSegments, aerobicSegments, vitalityToday, ssAdvice, weeklySeries, gradeQuiz, vitalityXpEvents } from '../js/game/vitality.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const rules = read('game'), ach = read('achievements').items, data = read('vitality');
const START = '2026-09-07';
const day = (n) => new Date(Date.UTC(2026, 8, 7 + n)).toISOString().slice(0, 10); // 開始日 + n 天
const vit = (over = {}) => ({
  enabled: true, showOnHome: true, showSs: true,
  safety: { passedAt: '2026-09-07T08:00:00+09:00', pelvicFlag: false },
  baseline: { age: 40, startDate: START },
  measures: [], days: {}, ss: { stage: 1, sessions: [] }, quiz: {},
  ...over
});
const sumSec = (segs) => segs.reduce((a, s) => a + s.seconds, 0);
const count = (segs, kind) => segs.filter((s) => s.kind === kind).length;
const ids = (t) => t.tasks.map((x) => x.id);

test('週次：開始日當天是第 0 週，每 7 天加 1；還沒到開始日回 null', () => {
  assert.equal(vitalityWeek(START, START), 0);
  assert.equal(vitalityWeek(START, day(6)), 0);
  assert.equal(vitalityWeek(START, day(7)), 1);
  assert.equal(vitalityWeek(START, day(13)), 1);
  assert.equal(vitalityWeek(START, day(14)), 2);
  assert.equal(vitalityWeek(START, day(84)), 12);
  assert.equal(vitalityWeek(START, day(-1)), null);
  assert.equal(vitalityWeek(null, START), null);
  assert.equal(vitalityWeek('壞掉', START), null);
  assert.equal(vitalityWeek(START, undefined), null);
});

test('心率：40 歲 → 180、99、126、142（與手冊換算一致）；64% 自行算', () => {
  const z = hrZones(40, data);
  assert.deepEqual(z, { max: 180, p55: 99, p64: 115, p70: 126, p79: 142 });
  const ex = data.hr.example;
  assert.deepEqual({ max: z.max, p55: z.p55, p70: z.p70, p79: z.p79 }, { max: ex.max, p55: ex.p55, p70: ex.p70, p79: ex.p79 });
  assert.equal(hrZones(30, data).max, 190);
  assert.equal(hrZones(null, data), null);
  assert.equal(hrZones(40.5, data), null);
});

test('週次處方：有氧、骨盆底肌、阻力各取對應的列', () => {
  const p0 = planForWeek(0, data);
  assert.equal(p0.label, '第 0 週'); assert.equal(p0.aerobic.perWeek, 0); assert.equal(p0.pf.slow, null); assert.equal(p0.resist, null);
  const p1 = planForWeek(1, data);
  assert.equal(p1.aerobic.perWeek, 3); assert.deepEqual(p1.aerobic.minutes, { min: 30, max: 30 }); assert.deepEqual(p1.aerobic.hr, { lo: 55, hi: 64 });
  assert.equal(p1.pf.setsPerDay, 3); assert.equal(p1.resist, null);
  assert.equal(planForWeek(4, data).aerobic.perWeek, 4);
  assert.equal(planForWeek(4, data).resist, null);
  const p5 = planForWeek(5, data);
  assert.deepEqual(p5.aerobic.minutes, { min: 35, max: 40 }); assert.deepEqual(p5.aerobic.hr, { lo: 55, hi: 70 });
  assert.deepEqual(p5.resist.sets, { min: 1, max: 2 }); assert.deepEqual(p5.resist.reps, { min: 12, max: 15 });
  const p9 = planForWeek(9, data);
  assert.deepEqual(p9.aerobic.intervalPerWeek, { min: 1, max: 1 }); assert.deepEqual(p9.resist.reps, { min: 10, max: 12 });
  const p13 = planForWeek(13, data);
  assert.deepEqual(p13.aerobic.intervalPerWeek, { min: 1, max: 2 }); assert.equal(p13.pf.setsPerDay, 1); assert.deepEqual(p13.resist.sets, { min: 2, max: 3 });
  assert.equal(p13.past, false);
  const p30 = planForWeek(30, data);
  assert.equal(p30.past, true, '超過第 24 週沿用最後一列');
  assert.equal(p30.aerobic.from, 13); assert.equal(p30.pf.from, 13); assert.equal(p30.resist.from, 13);
  assert.equal(planForWeek(null, data).week, null);
  assert.equal(planForWeek(null, data).pf, null);
});

test('骨盆底肌分段：每個週次列的總秒數與次數', () => {
  assert.deepEqual(pfSegments(0, data), [], '第 0 週只找肌肉');
  assert.deepEqual(pfSegments(null, data), []);
  const cases = [
    // [週, 慢收次數, 收秒, 放秒, 快收次數, 總秒數]
    [1, 6, 5, 5, 10, 6 * (5 + 5) + 10],
    [2, 6, 5, 5, 10, 70],
    [3, 10, 5, 5, 10, 110],
    [4, 10, 5, 5, 10, 110],
    [5, 8, 8, 8, 10, 138],
    [8, 8, 8, 8, 10, 138],
    [9, 10, 10, 10, 10, 210],
    [12, 10, 10, 10, 10, 210],
    [13, 10, 10, 10, 10, 210],
    [40, 10, 10, 10, 10, 210]
  ];
  for (const [w, slow, hold, relax, fast, total] of cases) {
    const s = pfSegments(w, data);
    assert.equal(count(s, 'hold'), slow, `第 ${w} 週慢收次數`);
    assert.equal(count(s, 'relax'), slow);
    assert.equal(count(s, 'fast'), fast, `第 ${w} 週快收次數`);
    assert.equal(s[0].kind, 'hold'); assert.equal(s[0].seconds, hold); assert.equal(s[1].kind, 'relax'); assert.equal(s[1].seconds, relax);
    assert.deepEqual(s[2 * slow], { kind: 'fast', seconds: 1, rep: 1, of: fast }, '慢收後接快收，每秒 1 下');
    assert.equal(sumSec(s), total, `第 ${w} 週總秒數`);
    assert.deepEqual(s[2 * slow - 1], { kind: 'relax', seconds: relax, rep: slow, of: slow });
  }
});

test('骨盆底肌分段：可調的範圍只在來源寫的範圍內', () => {
  const alt = pfSegments(1, data, { hold: 3 });
  assert.equal(alt[0].seconds, 3); assert.equal(alt[1].seconds, 3); assert.equal(sumSec(alt), 6 * (3 + 3) + 10);
  assert.equal(pfSegments(1, data, { hold: 9 })[0].seconds, 5, '來源沒寫的秒數不收');
  assert.equal(pfSegments(3, data, { hold: 3 })[0].seconds, 5, '第 3 週沒有 3 秒的選項');
  const top = pfSegments(5, data, { slowReps: 12, fastReps: 20 });
  assert.equal(count(top, 'hold'), 12); assert.equal(count(top, 'fast'), 20); assert.equal(sumSec(top), 12 * 16 + 20);
  const over = pfSegments(5, data, { slowReps: 99, fastReps: 99 });
  assert.equal(count(over, 'hold'), 12); assert.equal(count(over, 'fast'), 20);
  const under = pfSegments(5, data, { slowReps: 1, fastReps: 1 });
  assert.equal(count(under, 'hold'), 8); assert.equal(count(under, 'fast'), 10);
  assert.equal(count(pfSegments(1, data, { fastReps: 20 }), 'fast'), 10, '第 1–2 週快收上限 10 下');
});

test('有氧分段：間歇課 5＋5×(4＋2)＋5＝40 分＝2400 秒；一般課單段', () => {
  const z = hrZones(40, data);
  const iv = aerobicSegments('interval', 0, data, z);
  assert.equal(sumSec(iv), 2400);
  assert.equal(iv.length, 12);
  assert.deepEqual(iv.map((s) => s.seconds), [300, 240, 120, 240, 120, 240, 120, 240, 120, 240, 120, 300]);
  assert.equal(iv[0].hr, null);
  assert.deepEqual(iv[1].hr, { lo: null, hi: 142 }, '間歇段只有上限');
  assert.equal(iv[1].hrText, '不超過 142 下／分鐘');
  assert.equal(iv[1].talk, data.hr.talk.high);
  assert.equal(iv[2].hr, null);
  assert.deepEqual([iv[9].round, iv[9].of], [5, 5]);
  assert.equal(sumSec(aerobicSegments('interval', 999, data, null)), 2400, '間歇課長度固定');

  const w1 = aerobicSegments('steady', 30, data, z, { week: 1 });
  assert.equal(w1.length, 1); assert.equal(w1[0].seconds, 1800);
  assert.deepEqual(w1[0].hr, { lo: 99, hi: 115 }); assert.equal(w1[0].hrText, '99–115 下／分鐘'); assert.equal(w1[0].talk, data.hr.talk.moderate);
  const w5 = aerobicSegments('steady', 35, data, z, { week: 5 });
  assert.equal(w5[0].seconds, 2100); assert.deepEqual(w5[0].hr, { lo: 99, hi: 126 });
  assert.deepEqual(aerobicSegments('steady', 40, data, z)[0].hr, { lo: 99, hi: 126 }, '沒給週次用平日範圍');
  assert.equal(aerobicSegments('steady', 40, data, null)[0].hr, null, '沒有年齡就不帶心率');
  assert.deepEqual(aerobicSegments('steady', 0, data, z), []);
});

test('今日任務：未開啟、沒過安全檢查、沒基線、還沒到開始日 → 全鎖', () => {
  for (const v of [undefined, null, {}, vit({ enabled: false })]) {
    const t = vitalityToday(v, data, day(10));
    assert.equal(t.locked.all, true); assert.equal(t.locked.reason, 'disabled'); assert.deepEqual(t.tasks, []); assert.equal(t.week, null);
  }
  const noSafety = vitalityToday(vit({ safety: null }), data, day(10));
  assert.equal(noSafety.locked.all, true); assert.equal(noSafety.locked.reason, 'safety'); assert.equal(noSafety.locked.needSafety, true); assert.deepEqual(noSafety.tasks, []);
  const noBase = vitalityToday(vit({ baseline: null }), data, day(10));
  assert.equal(noBase.locked.all, true); assert.equal(noBase.locked.reason, 'baseline'); assert.equal(noBase.locked.needBaseline, true); assert.deepEqual(noBase.tasks, []);
  const early = vitalityToday(vit(), data, day(-3));
  assert.equal(early.locked.reason, 'notStarted'); assert.deepEqual(early.tasks, []);
});

test('今日任務：第 0 週只有量現況；之後照週次列任務', () => {
  const t0 = vitalityToday(vit(), data, day(3));
  assert.equal(t0.week, 0); assert.equal(t0.locked.all, false); assert.deepEqual(ids(t0), ['measure']);
  assert.equal(t0.tasks[0].done, false); assert.ok(t0.notes.length >= 2);
  const t0done = vitalityToday(vit({ measures: [{ date: day(1), ehs: 3, ejSec: 200, waistCm: 88, weightKg: 75, at: `${day(1)}T08:00:00+09:00` }] }), data, day(3));
  assert.equal(t0done.tasks[0].done, true);

  const t1 = vitalityToday(vit(), data, day(8));
  assert.equal(t1.week, 1); assert.deepEqual(ids(t1), ['pf', 'aerobic', 'ss', 'measure']);
  const by = Object.fromEntries(t1.tasks.map((x) => [x.id, x]));
  assert.deepEqual(by.pf.progress, { done: 0, target: 3, unit: '組' });
  assert.equal(by.aerobic.title, '有氧 30 分鐘'); assert.deepEqual(by.aerobic.progress, { done: 0, target: 3, unit: '次／週' });
  assert.deepEqual(by.ss.progress, { done: 0, target: 2, max: 3, unit: '次／週' });
  assert.equal(by.measure.done, false);
  for (const x of t1.tasks) { assert.equal(x.locked, false); assert.equal(x.checkable, true); assert.equal(typeof x.sub, 'string'); assert.ok(x.handbook); }

  assert.deepEqual(ids(vitalityToday(vit({ showSs: false }), data, day(8))), ['pf', 'aerobic', 'measure'], 'showSs=false 不列停－動');
  assert.equal(vitalityToday(vit(), data, day(5 * 7)).tasks.find((x) => x.id === 'aerobic').title, '有氧 35–40 分鐘');
});

test('今日任務：完成狀態與本訓練週的進度', () => {
  const v = vit({
    days: { [day(7)]: { pf: 3, aerobicMin: 30, aerobicKind: 'steady' }, [day(8)]: { pf: 2, aerobicMin: 0, aerobicKind: null }, [day(6)]: { pf: 0, aerobicMin: 30, aerobicKind: 'steady' } },
    ss: { stage: 1, sessions: [{ id: 'a', date: day(7), stage: 1, stops: 3, seconds: 300, at: `${day(7)}T22:00:00+09:00` }, { id: 'b', date: day(8), stage: 1, stops: 3, seconds: 320, at: `${day(8)}T22:00:00+09:00` }, { id: 'c', date: day(2), stage: 1, stops: 3, seconds: 100, at: `${day(2)}T22:00:00+09:00` }] },
    measures: [{ date: day(9), ehs: 3, ejSec: null, waistCm: null, weightKg: null, at: `${day(9)}T08:00:00+09:00` }]
  });
  const by = (d) => Object.fromEntries(vitalityToday(v, data, d).tasks.map((x) => [x.id, x]));
  const d7 = by(day(7));
  assert.equal(d7.pf.done, true); assert.equal(d7.aerobic.done, true); assert.equal(d7.ss.done, true); assert.equal(d7.measure.done, true, '本訓練週有量測就算完成');
  assert.deepEqual(d7.aerobic.progress, { done: 1, target: 3, unit: '次／週' }, '上一個訓練週的有氧不算進本週');
  assert.equal(d7.ss.progress.done, 2, '停－動顯示本訓練週做了幾次');
  const d8 = by(day(8));
  assert.equal(d8.pf.done, false); assert.equal(d8.pf.progress.done, 2); assert.equal(d8.aerobic.done, false); assert.equal(d8.ss.done, true);
  const d10 = by(day(10));
  assert.equal(d10.pf.done, false); assert.equal(d10.ss.done, false); assert.equal(d10.ss.progress.done, 2);
  assert.equal(vitalityToday({ ...v, ss: { ...v.ss, stage: 2 } }, data, day(8)).tasks.find((x) => x.id === 'ss').progress.target, 3, '階段 2 每週至少 3 次');
});

test('今日任務：骨盆項目被勾 → 骨盆底肌與停－動鎖住，其他照常', () => {
  const v = vit({ safety: { passedAt: '2026-09-07T08:00:00+09:00', pelvicFlag: true }, days: { [day(8)]: { pf: 3, aerobicMin: 0, aerobicKind: null } } });
  const t = vitalityToday(v, data, day(8));
  assert.equal(t.locked.all, false); assert.equal(t.locked.pf, true); assert.equal(t.locked.ss, true);
  const by = Object.fromEntries(t.tasks.map((x) => [x.id, x]));
  for (const id of ['pf', 'ss']) { assert.equal(by[id].locked, true); assert.equal(by[id].checkable, false); assert.equal(by[id].done, false); assert.equal(by[id].sub, data.safety.results.pelvic); }
  assert.equal(by.aerobic.locked, false); assert.equal(by.measure.locked, false);
});

test('今日任務：阻力從第 5 週起顯示當週處方，不可勾', () => {
  assert.equal(ids(vitalityToday(vit(), data, day(4 * 7 + 6))).includes('resist'), false);
  const t = vitalityToday(vit(), data, day(5 * 7));
  const r = t.tasks.find((x) => x.id === 'resist');
  assert.ok(r); assert.equal(r.checkable, false); assert.equal(r.done, false); assert.equal(r.progress, null);
  assert.ok(r.sub.includes('由健身房 4 次／週涵蓋')); assert.ok(r.sub.includes('12–15 下'));
  assert.ok(vitalityToday(vit(), data, day(9 * 7)).tasks.find((x) => x.id === 'resist').sub.includes('10–12 下'));
  assert.ok(vitalityToday(vit(), data, day(13 * 7)).tasks.find((x) => x.id === 'resist').sub.includes('8–12 下'));
});

test('第 12 週後的就醫提示：只在符合門檻時出現，文字是一般性說法', () => {
  const m = (d, ehs, ejSec) => ({ date: d, ehs, ejSec, waistCm: null, weightKg: null, at: `${d}T08:00:00+09:00` });
  assert.equal(vitalityToday(vit({ measures: [m(day(70), 2, 40)] }), data, day(80)).advice, null, '第 12 週前不提示');
  assert.equal(vitalityToday(vit({ measures: [m(day(70), 2, 40)] }), data, day(90)).advice, null, '第 12 週後沒有新量測不提示');
  const low = vitalityToday(vit({ measures: [m(day(85), 2, 300), m(day(86), 3, 400)] }), data, day(90)).advice;
  assert.deepEqual(low.reasons, ['ehs']); assert.equal(low.text, data.referral.advice.ehs); assert.equal(low.route, data.referral.route);
  assert.equal(vitalityToday(vit({ measures: [m(day(85), 3, 300), m(day(86), 3, 400)] }), data, day(90)).advice, null, '平均等於 3 不提示');
  const ej = vitalityToday(vit({ measures: [m(day(85), 4, 50), m(day(86), 4, 60)] }), data, day(90)).advice;
  assert.deepEqual(ej.reasons, ['ej']);
  assert.equal(vitalityToday(vit({ measures: [m(day(85), 4, 50), m(day(86), 4, 61)] }), data, day(90)).advice, null, '不是每次都在 1 分鐘內');
  const both = vitalityToday(vit({ measures: [m(day(85), 1, 30)] }), data, day(90)).advice;
  assert.deepEqual(both.reasons, ['ehs', 'ej']); assert.equal(both.texts.length, 2);
  assert.equal(vitalityToday(vit({ measures: [m(day(85), 1, 30), m(day(92), 4, 300)] }), data, day(95)).advice, null, '看最近一週的量測');
  for (const t of Object.values(data.referral.advice)) assert.ok(/可以找泌尿科談談/.test(t));
});

test('停－動進階：最近一次同階段 ≥600 秒 → 可進；最後一個階段不再進', () => {
  const s = (id, d, stage, seconds) => ({ id, date: d, stage, stops: 3, seconds, at: `${d}T22:00:00+09:00` });
  assert.deepEqual([ssAdvice(undefined, data).stage, ssAdvice(undefined, data).canAdvance], [1, false]);
  assert.equal(ssAdvice(vit(), data).canAdvance, false);
  const a = ssAdvice(vit({ ss: { stage: 1, sessions: [s('a', day(7), 1, 300), s('b', day(9), 1, 600)] } }), data);
  assert.equal(a.canAdvance, true); assert.equal(a.stage, 1); assert.equal(a.lastSeconds, 600); assert.equal(a.evidence, '單一研究，證據低'); assert.equal(a.text, data.ss.advanceText); assert.equal(a.minWeeksMet, false);
  assert.equal(ssAdvice(vit({ ss: { stage: 1, sessions: [s('a', day(7), 1, 300), s('b', day(9), 1, 599)] } }), data).canAdvance, false);
  assert.equal(ssAdvice(vit({ ss: { stage: 1, sessions: [s('a', day(7), 1, 700), s('b', day(9), 1, 400)] } }), data).canAdvance, false, '只看最近一次');
  assert.equal(ssAdvice(vit({ ss: { stage: 2, sessions: [s('a', day(7), 1, 700)] } }), data).canAdvance, false, '別的階段的紀錄不算');
  assert.equal(ssAdvice(vit({ ss: { stage: 1, sessions: [s('b', day(9), 1, 400), s('c', day(9), 2, 900), s('a', day(7), 1, 700)] } }), data).canAdvance, false, '不靠陣列順序');
  const five = ssAdvice(vit({ ss: { stage: 5, sessions: [s('a', day(7), 5, 900)] } }), data);
  assert.equal(five.canAdvance, false); assert.equal(five.stage, 5); assert.equal(five.text, '');
  assert.equal(ssAdvice(vit({ ss: { stage: 1, sessions: [s('a', day(7), 1, 300), s('b', day(21), 1, 650)] } }), data).minWeeksMet, true);
});

test('每週序列：平均、最後一筆、完成率＝（達標天數＋有氧次數）÷（7＋有氧目標），上限 1', () => {
  assert.deepEqual(weeklySeries(undefined, data, day(10)), []);
  assert.deepEqual(weeklySeries(vit({ baseline: null }), data, day(10)), []);
  const days = {};
  for (let i = 7; i < 14; i++) days[day(i)] = { pf: i < 11 ? 3 : 2, aerobicMin: i < 9 ? 30 : 0, aerobicKind: i < 9 ? 'steady' : null }; // 第 1 週：4 天達標、2 次有氧
  for (let i = 14; i < 21; i++) days[day(i)] = { pf: 5, aerobicMin: 30, aerobicKind: 'steady' }; // 第 2 週：全滿
  const v = vit({
    days,
    measures: [
      { date: day(1), ehs: 2, ejSec: 100, waistCm: 90, weightKg: 80, at: `${day(1)}T08:00:00+09:00` },
      { date: day(8), ehs: 3, ejSec: 120, waistCm: null, weightKg: null, at: `${day(8)}T08:00:00+09:00` },
      { date: day(10), ehs: 4, ejSec: 181, waistCm: 89, weightKg: 79, at: `${day(10)}T08:00:00+09:00` }
    ]
  });
  const s = weeklySeries(v, data, day(22));
  assert.deepEqual(s.map((x) => x.week), [0, 1, 2, 3]);
  assert.deepEqual([s[0].ehs, s[0].ejSec, s[0].waistCm, s[0].completion], [2, 100, 90, null]);
  assert.deepEqual([s[1].ehs, s[1].ejSec, s[1].waistCm, s[1].weightKg], [3.5, 151, 89, 79]);
  assert.equal(s[1].completion, (4 + 2) / (7 + 3));
  assert.equal(s[2].completion, 1, '上限 1');
  assert.deepEqual([s[2].ehs, s[2].ejSec, s[2].waistCm], [null, null, null]);
  assert.equal(s[3].completion, 0);
});

test('小測驗：6 章 × 3 題，每題 3–4 個選項、1 個正解、解說、證據等級、手冊章名', () => {
  const H2 = ['怎麼用這本手冊', '先看你在哪裡：正常比你想的短', '有氧：每週 4 次，照表做 24 週', '阻力訓練與減重：輔助，但要做', '骨盆底肌：先找對肌肉，再練 12 週', '延長時間：分 5 個階段練控制', '什麼時候該看醫生'];
  const ch = data.quiz.chapters;
  assert.deepEqual(ch.map((c) => c.title), ['量現況與正常範圍', '有氧', '阻力與減重', '骨盆底肌', '延長時間', '何時就醫']);
  assert.equal(new Set(ch.map((c) => c.id)).size, 6);
  const seen = new Set();
  for (const c of ch) {
    assert.ok(H2.includes(c.handbook));
    assert.equal(c.questions.length, 3);
    for (const q of c.questions) {
      assert.ok(!seen.has(q.id)); seen.add(q.id);
      assert.ok(q.options.length >= 3 && q.options.length <= 4, q.id);
      assert.equal(new Set(q.options).size, q.options.length);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, q.id);
      assert.ok(q.q && q.explain && q.level && q.src, q.id);
      assert.ok(H2.includes(q.handbook), q.id);
      assert.ok(/^(高|中|低|合併建議|指引)/.test(q.level), `${q.id} 等級 ${q.level}`);
    }
  }
});

test('小測驗批改', () => {
  const c = data.quiz.chapters[0];
  const right = c.questions.map((q) => q.answer);
  const all = gradeQuiz(c, right);
  assert.equal(all.correct, 3); assert.equal(all.total, 3); assert.equal(all.chapterId, 'measure');
  assert.deepEqual(Object.keys(all.items[0]).sort(), ['answer', 'answerText', 'explain', 'handbook', 'id', 'level', 'ok', 'picked', 'q']);
  assert.equal(all.items[0].answerText, c.questions[0].options[c.questions[0].answer]);
  const one = gradeQuiz(c, [right[0], (right[1] + 1) % 3]);
  assert.equal(one.correct, 1); assert.deepEqual(one.items.map((x) => x.ok), [true, false, false]); assert.equal(one.items[2].picked, null);
  assert.equal(gradeQuiz(c, undefined).correct, 0);
  assert.deepEqual(gradeQuiz(null, []), { chapterId: null, correct: 0, total: 0, items: [] });
});

/* ---------- XP ---------- */
const xpFixture = () => vit({
  days: {
    [day(3)]: { pf: 3, aerobicMin: 20, aerobicKind: 'steady' }, // 第 0 週：沒有組數目標 → 只有有氧
    [day(7)]: { pf: 3, aerobicMin: 30, aerobicKind: 'steady' }, // 第 1 週：達標
    [day(8)]: { pf: 2, aerobicMin: 0, aerobicKind: null }, // 沒達標
    [day(91)]: { pf: 1, aerobicMin: 40, aerobicKind: 'interval' } // 第 13 週：每天至少 1 組
  },
  ss: { stage: 1, sessions: [
    { id: 'a', date: day(7), stage: 1, stops: 3, seconds: 300, at: `${day(7)}T22:00:00+09:00` },
    { id: 'b', date: day(7), stage: 1, stops: 2, seconds: 200, at: `${day(7)}T23:00:00+09:00` },
    { id: 'c', date: day(9), stage: 1, stops: 3, seconds: 400, at: `${day(9)}T22:00:00+09:00` }
  ] },
  measures: [
    { date: day(0), ehs: 3, ejSec: 200, waistCm: 88, weightKg: 75, at: `${day(0)}T08:00:00+09:00` },
    { date: day(2), ehs: 3, ejSec: 210, waistCm: null, weightKg: null, at: `${day(2)}T08:00:00+09:00` },
    { date: day(9), ehs: 3, ejSec: 220, waistCm: null, weightKg: null, at: `${day(9)}T08:00:00+09:00` }
  ],
  quiz: {
    measure: { correct: 3, total: 3, at: `${day(1)}T21:00:00+09:00` },
    aerobic: { correct: 2, total: 3, at: `${day(1)}T21:05:00+09:00` },
    pf: { correct: 3, total: 3, at: `${day(3)}T02:00:00+09:00` }, // 凌晨 2 點 → 前一個遊戲日
    nope: { correct: 3, total: 3, at: `${day(1)}T21:00:00+09:00` }, // 不存在的章
    ss: { correct: 2, total: 2, at: `${day(1)}T21:00:00+09:00` } // 題數不符
  }
});

test('XP 事件：pf 20、有氧 30、停－動 20（一天一次）、每週量測 10、小測驗每章全對 10', () => {
  const X = rules.habits.vitality.xp;
  assert.deepEqual(X, { pf: 20, aerobic: 30, ss: 20, measure: 10, quiz: 10 });
  assert.equal(rules.habits.vitality.label, '活力訓練');
  const ev = vitalityXpEvents(xpFixture(), data, rules);
  const pick = (kind) => ev.filter((e) => e.kind === kind).map((e) => e.date);
  assert.deepEqual(pick('pf'), [day(7), day(91)]);
  assert.deepEqual(pick('aerobic'), [day(3), day(7), day(91)]);
  assert.deepEqual(pick('ss'), [day(7), day(9)]);
  assert.deepEqual(pick('measure'), [day(0), day(9)]);
  assert.deepEqual(pick('quiz'), [day(1), day(2)]);
  assert.equal(ev.reduce((a, e) => a + e.xp, 0), 2 * 20 + 3 * 30 + 2 * 20 + 2 * 10 + 2 * 10);
  assert.deepEqual(ev.map((e) => e.date), ev.map((e) => e.date).slice().sort(), '依日期排序');
  for (const e of ev) { assert.equal(e.habit, 'vitality'); assert.equal(e.xp, X[e.kind]); assert.ok(e.label); }
});

test('XP 事件：未開啟、沒有資料、壞輸入都回空陣列；沒有基線時不給 pf 與量測', () => {
  assert.deepEqual(vitalityXpEvents(undefined, data, rules), []);
  assert.deepEqual(vitalityXpEvents(null, data, rules), []);
  assert.deepEqual(vitalityXpEvents({ ...xpFixture(), enabled: false }, data, rules), []);
  assert.deepEqual(vitalityXpEvents({ ...xpFixture(), enabled: 'yes' }, data, rules), []);
  assert.deepEqual(vitalityXpEvents(xpFixture(), null, rules), []);
  assert.deepEqual(vitalityXpEvents({ enabled: true }, data, rules), []);
  assert.deepEqual(vitalityXpEvents(xpFixture(), data, {}), [], '沒有 XP 規則就沒有事件');
  const kinds = new Set(vitalityXpEvents({ ...xpFixture(), baseline: null }, data, rules).map((e) => e.kind));
  assert.deepEqual([...kinds].sort(), ['aerobic', 'quiz', 'ss']);
  const before = JSON.stringify(xpFixture());
  const v = xpFixture(); vitalityXpEvents(v, data, rules); vitalityToday(v, data, day(8)); weeklySeries(v, data, day(30)); ssAdvice(v, data);
  assert.equal(JSON.stringify(v), before, '不改動輸入');
});

/* ---------- summarize 併入 ---------- */
const NOW = new Date(`${day(9)}T20:00:00+09:00`);
const baseV4 = () => {
  const v4 = defaultV4();
  for (const i of [0, 1, 2, 4, 5, 7, 8, 9]) logStretch(v4, { date: day(i), variant: i % 2 ? 'short' : 'full', now: new Date(`${day(i)}T08:00:00+09:00`), seconds: 900 });
  v4.explore.log.push({ date: day(8), taskId: 'x', title: '測試', category: '音樂', interest: 4, note: '', at: `${day(8)}T12:00:00+09:00` });
  return v4;
};
const run = (vitalityField, opts = {}) => {
  const parsed = parseV4({ v4: baseV4() });
  if (vitalityField === undefined) delete parsed.vitality; else parsed.vitality = vitalityField;
  return summarize(parsed, { rules, achievements: ach, now: NOW, vitality: data, ...opts });
};
const stripVit = (s) => { const c = structuredClone(s); delete c.xp.by.vitality; return c; };

test('summarize 不變性：沒有 vitality、未開啟、沒傳資料檔 → 除 xp.by.vitality: 0 外逐欄相同', () => {
  const none = run(undefined);
  assert.equal(none.xp.by.vitality, 0);
  assert.ok(none.xp.total > 0);
  const variants = {
    'vitality 是 null': run(null),
    '空的預設值': run({ enabled: false, showOnHome: true, showSs: true, safety: null, baseline: null, measures: [], days: {}, ss: { stage: 1, sessions: [] }, quiz: {} }),
    '有紀錄但未開啟': run({ ...xpFixture(), enabled: false }),
    '開啟但沒傳資料檔': run(xpFixture(), { vitality: undefined }),
    '開啟但沒有紀錄': run(vit())
  };
  for (const [name, s] of Object.entries(variants)) {
    assert.equal(s.xp.by.vitality, 0, name);
    assert.deepEqual(Object.keys(s).sort(), Object.keys(none).sort(), name);
    for (const k of Object.keys(none)) assert.deepEqual(stripVit(s)[k], stripVit(none)[k], `${name}：${k}`);
  }
  /* 舊呼叫方式（不傳 vitality 選項）也一樣 */
  const parsed = parseV4({ v4: baseV4() });
  const old = summarize(parsed, { rules, achievements: ach, now: NOW });
  assert.deepEqual(stripVit(old), stripVit(none));
});

test('summarize 併入：XP 進總計、今日、xp.by.vitality；連續、活動日、Perfect Day、週目標、成就不變', () => {
  const none = run(undefined), on = run(xpFixture());
  const ev = vitalityXpEvents(xpFixture(), data, rules).filter((e) => e.date <= day(9)); // 今天之後的不算
  const vx = ev.reduce((a, e) => a + e.xp, 0);
  assert.equal(vx, 20 + 2 * 30 + 2 * 20 + 2 * 10 + 2 * 10);
  assert.equal(on.xp.by.vitality, vx);
  assert.equal(on.xp.total, none.xp.total + vx);
  const todayVx = ev.filter((e) => e.date === day(9)).reduce((a, e) => a + e.xp, 0);
  assert.equal(todayVx, 20 + 10);
  assert.equal(on.xp.today, none.xp.today + todayVx);
  assert.equal(on.today.xp, none.today.xp + todayVx);
  for (const k of ['gym', 'stretch', 'explore', 'bonus']) assert.equal(on.xp.by[k], none.xp.by[k]);
  assert.equal(on.xp.events.length, none.xp.events.length + ev.length);
  assert.deepEqual(on.xp.events.filter((e) => e.habit !== 'vitality'), none.xp.events, '原本的事件與順序不變');
  assert.deepEqual(on.xp.events.map((e) => e.date), on.xp.events.map((e) => e.date).slice().sort());
  assert.ok(on.level.lv >= none.level.lv);
  for (const k of ['streak', 'perfectDays', 'perfectWeeks', 'week', 'weeks', 'achievements', 'counts', 'prs', 'bests', 'sessions', 'nextLabel']) assert.deepEqual(on[k], none[k], k);
  assert.deepEqual({ ...on.today, xp: 0 }, { ...none.today, xp: 0 });
});

test('summarize 併入：只有活力訓練紀錄的日子不算活動日，也不救連續天數', () => {
  const v4 = defaultV4();
  logStretch(v4, { date: day(5), variant: 'full', now: new Date(`${day(5)}T08:00:00+09:00`), seconds: 900 });
  const parsed = parseV4({ v4 });
  const off = summarize(parsed, { rules, achievements: ach, now: NOW, vitality: data });
  parsed.vitality = vit({ days: { [day(6)]: { pf: 0, aerobicMin: 30, aerobicKind: 'steady' }, [day(9)]: { pf: 3, aerobicMin: 30, aerobicKind: 'steady' } } });
  const on = summarize(parsed, { rules, achievements: ach, now: NOW, vitality: data });
  assert.deepEqual(on.streak, off.streak);
  assert.deepEqual(on.streak.activeDates, [day(5)]);
  assert.equal(on.xp.by.vitality, 30 + 20 + 30);
  assert.equal(on.today.xp, 50);
  assert.equal(on.today.perfect, false);
});

test('summarize 併入：等級含活力訓練 XP，但「等級」成就照不含的等級判斷', () => {
  const days = {};
  for (let i = 7; i < 80; i++) days[day(i)] = { pf: 3, aerobicMin: 30, aerobicKind: 'steady' };
  const now = new Date(`${day(80)}T20:00:00+09:00`);
  const parsed = parseV4({ v4: baseV4() });
  const off = summarize(parsed, { rules, achievements: ach, now, vitality: data });
  parsed.vitality = vit({ days });
  const on = summarize(parsed, { rules, achievements: ach, now, vitality: data });
  assert.ok(on.level.lv >= 5 && off.level.lv < 5);
  assert.deepEqual(on.achievements, off.achievements);
});

/* ---------- 資料檔 ---------- */
const SKIP = new Set(['version', '_notes', 'handbookUrl', 'src', 'fastSrc', 'advanceSrc', 'id', 'answer']); // 不是健康數字：版本、說明、網址、出處標記、代號、正解索引
const walk = (v, path, fn) => {
  if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, fn));
  else if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) if (!SKIP.has(k)) walk(x, `${path}.${k}`, fn); }
  else fn(v, path);
};

test('數字白名單：data/vitality.json 的每個數字都能在 content.py 找到', () => {
  /* 值 → content.py 出處（圖表鍵或內文句子開頭）。資料檔出現這張表以外的數字就失敗。 */
  const ALLOW = new Map([
    ['0', 'plan／aero／pf12 列 1「第 0 週」'],
    ['0.5', 'weight 列 3「每週 0.5–1 公斤」'],
    ['1', 'pf12「每秒 1 下」「至少 1 組」「確認 1 次」；resist「1–2 組」；aero「1 次改間歇」；stage「1 自己練」；EHS 1–4；「1 分鐘內射精」；pfe「每週最多 1 次」'],
    ['2', 'aero「第 1–2 週」；BODY「2 分鐘輕鬆」；resist「2 天」「2 組」「休息 2–3 分鐘」；stage「至少 2 週」「2–3 次」；aero「1–2 次間歇」'],
    ['3', 'aero「每週 3 次」「第 3–4 週」；pf12「收 3 秒、放 3 秒」「3 組」；drill「重複 3 次」；stage「至少 3 次」；BODY「EHS 平均仍低於 3」「可拆成 3 段」；doc「3 個月以上」'],
    ['4', 'aero「每週 4 次」；BODY「4 分鐘較費力」；drill「第 4 次才射精」；weight「每 4 週」；BODY「EHS 有 4 級」；stage「階段 4–5」；h2「有氧：每週 4 次」'],
    ['5', 'BODY「先熱身 5 分鐘」「重複 5 組」「緩和 5 分鐘」「熱身 5–10 分鐘」；pf12「收 5 秒、放 5 秒」；aero／resist「第 5–8 週」；stage 5 個階段'],
    ['6', 'pf12「每組 6 下」；resist「6–8 個動作」；BODY「Borg 量表從 6 分到 20 分」'],
    ['7', 'stage 列 1「能撐到 7–10 分鐘」'],
    ['8', 'pf12「收 8 秒、放 8 秒，每組 8–12 下」；resist「6–8 個動作」「8–12 下」；aero「第 5–8 週」'],
    ['9', 'aero／pf12／resist「第 9–12 週」'],
    ['10', 'pf12「收 10 秒」「每組 10 下」「上限 10 下」「每組 10–20 下」；BODY「熱身 5–10 分鐘」「每段 10 分鐘」「連續撐 10 分鐘以上」「每天總時間約 10 分鐘內」；resist「10–12 下」「先熱身 10 分鐘」'],
    ['12', 'aero「第 9–12 週」；pf12「8–12 下」；resist「12–15 下」「10–12 下」「8–12 下」；BODY「第 12 週 EHS 平均」「中等強度約是 12–13 分」'],
    ['13', 'aero「第 13–24 週」；pf12「第 13 週起」；resist「Borg 13 以下」'],
    ['15', 'resist 列 1「12–15 下」'],
    ['20', 'pf12「每組 10–20 下」；BODY「Borg 量表從 6 分到 20 分」'],
    ['24', 'aero／resist／plan「第 13–24 週」；h2「照表做 24 週」'],
    ['30', 'aero「30 分鐘快走」；drill／stage「停約 30 秒」'],
    ['35', 'aero 列 4「35–40 分鐘」'],
    ['40', 'aero「35–40 分鐘」「40 分鐘」；BODY「間歇課一次 40 分鐘」；inten「心率範例（40 歲）」'],
    ['48', 'resist 列 3「間隔至少 48 小時」'],
    ['50', 'pf12 列 3「走路時輕收約 50%」'],
    ['55', 'aero／inten「最大心率的 55–64%」「55–70%」'],
    ['64', 'aero 列 2「最大心率的 55–64%」'],
    ['70', 'aero／inten「55–70%」'],
    ['79', 'inten「上限是最大心率的 79%」'],
    ['90', 'weight 列 1「男性腰圍小於 90 公分」'],
    ['99', 'inten 列 4「約 99–126 下／分鐘」'],
    ['126', 'inten 列 4「約 99–126 下／分鐘」'],
    ['142', 'inten 列 4「上限約 142 下／分鐘」'],
    ['180', 'BODY「例如 40 歲，最大心率約 180 下」'],
    ['220', 'BODY「估算法是 220 減年齡」'],
    ['600', 'BODY「能連續撐 10 分鐘以上」的秒數換算（契約 ss.advanceSec）']
  ]);
  const found = new Set(), bad = [];
  walk(data, '', (v, path) => {
    const list = typeof v === 'number' ? [String(v)] : typeof v === 'string' ? v.match(/\d+(?:\.\d+)?/g) || [] : [];
    for (const n of list) { found.add(n); if (!ALLOW.has(n)) bad.push(`${path}：${n}`); }
  });
  assert.deepEqual(bad, [], '資料檔出現白名單以外的數字');
  assert.deepEqual([...ALLOW.keys()].filter((n) => !found.has(n)), [], '白名單沒有用不到的項目');
});

test('資料檔：每個數字區塊帶 src；結構與契約一致', () => {
  for (const k of ['weeks', 'safety', 'hr', 'aerobic', 'pf', 'resist', 'ss', 'quiz', 'measures', 'referral']) assert.ok(typeof data[k].src === 'string' && data[k].src, `${k}.src`);
  for (const k of ['aerobic', 'pf', 'resist']) for (const r of data[k].plan) assert.ok(r.src && r.label && Number.isInteger(r.from), `${k} 第 ${r.from} 週`);
  for (const s of data.ss.stages) assert.ok(s.src);
  for (const i of data.safety.items) assert.ok(i.src && ['block', 'pelvic'].includes(i.effect));
  assert.ok(/^https:\/\/claude\.ai\/artifact\//.test(data.handbookUrl));
  const I = data.aerobic.interval;
  assert.deepEqual([I.warm, I.work, I.easy, I.rounds, I.cool], [5, 4, 2, 5, 5]);
  assert.equal(I.warm + I.rounds * (I.work + I.easy) + I.cool, I.totalMin);
  assert.deepEqual(data.hr.pct, { p55: 55, p64: 64, p70: 70, p79: 79 });
  assert.equal(data.hr.formulaBase, 220);
  assert.equal(data.ss.pauseSec, 30); assert.equal(data.ss.advanceSec, 600); assert.equal(data.ss.advanceSec, data.ss.advanceMin * 60);
  assert.deepEqual(data.ss.stages.map((s) => s.stage), [1, 2, 3, 4, 5]);
  assert.deepEqual(data.measures.ehs.levels.map((l) => l.score), [1, 2, 3, 4]);
  assert.equal(data.referral.week, 12); assert.equal(data.referral.ehsBelow, 3);
  /* 週次列連續、不重疊 */
  for (const rows of [data.weeks.rows, data.aerobic.plan, data.pf.plan]) {
    assert.equal(rows[0].from, 0);
    for (let i = 1; i < rows.length; i++) assert.equal(rows[i].from, rows[i - 1].to + 1);
  }
  for (const r of data.pf.plan.filter((x) => x.slow)) assert.ok(r.slow.relax >= r.slow.hold, '放鬆時間不短於收緊時間');
});

test('資料檔文字：每句 ≤30 字、用手冊的用詞、沒有問卷與產品', () => {
  const texts = [];
  walk(data, '', (v, path) => { if (typeof v === 'string') texts.push([path, v]); });
  const all = texts.map(([, t]) => t).join('\n');
  for (const [path, t] of texts) for (const part of t.split(/(?<=[。！？])/)) assert.ok([...part].length <= 30, `${path}（${[...part].length} 字）：${part}`);
  /* content.py TERMS 的「不用」詞，加上契約排除的內容 */
  const banned = ['堅挺度', '持久時間', '靈敏度', '恥骨尾骨肌', '陽痿', '不舉', '勃起功能障礙', '快槍俠', '早發性射精', '停動法', '停止開始法', '最高心率',
    'IIEF', '興奮度', '噴劑', '藥膏', '保險套', 'lidocaine', 'prilocaine', 'benzocaine', 'dapoxetine', 'Fortacin', 'Promescent', 'Priligy', '威而鋼', '犀利士',
    '時長', '窗口', '設置', '撤銷', '視頻', '信息', '數據'];
  for (const w of banned) assert.ok(!all.includes(w), `不該出現「${w}」`);
  for (const [path, t] of texts) assert.ok(!/你有.{0,8}(病|症|障礙)|你是.{0,6}患者|確診/.test(t), `診斷語氣：${path}`);
  assert.ok(/泌尿科/.test(data.referral.desensitize.text));
});

test('ssAdvice：沒計時的紀錄（0 秒）不蓋掉上一次有計時的結果', async () => {
  const { readFileSync } = await import('node:fs');
  const { ssAdvice } = await import('../js/game/vitality.js');
  const data = JSON.parse(readFileSync(new URL('../data/vitality.json', import.meta.url), 'utf8'));
  const vit = { ss: { stage: 1, sessions: [
    { id: 'a', date: '2026-12-01', stage: 1, stops: 3, seconds: data.ss.advanceSec, at: '2026-12-01T21:00:00+08:00' },
    { id: 'b', date: '2026-12-03', stage: 1, stops: 0, seconds: 0, at: '2026-12-03T21:00:00+08:00' }
  ] } };
  const r = ssAdvice(vit, data);
  assert.equal(r.canAdvance, true);
  assert.equal(r.lastSeconds, data.ss.advanceSec);
  assert.equal(r.sessions, 2);
});

/* ---------- 第 2 輪：表外週次的標籤、停－動每週上限 ---------- */
test('第 25 週起：標籤改成 pastLabel，內容沿用最後一列；表內的週次不受影響', () => {
  const p24 = planForWeek(24, data);
  assert.equal(p24.past, false); assert.equal(p24.label, '第 13–24 週'); assert.equal(p24.aerobic.label, '第 13–24 週'); assert.equal(p24.resist.label, '第 13–24 週');
  const p25 = planForWeek(25, data);
  assert.equal(p25.past, true);
  assert.equal(p25.label, data.weeks.pastLabel);
  assert.equal(p25.aerobic.label, data.weeks.pastLabel);
  assert.equal(p25.resist.label, data.weeks.pastLabel);
  assert.equal(p25.pf.label, '第 13 週起', '骨盆底肌最後一列本來就沒有結束週');
  const strip = (r) => ({ ...r, label: null });
  assert.deepEqual(strip(p25.aerobic), strip(p24.aerobic));
  assert.deepEqual(strip(p25.resist), strip(p24.resist));
  assert.equal(data.aerobic.plan[data.aerobic.plan.length - 1].label, '第 13–24 週', '不改動資料檔');
  assert.equal(vitalityToday(vit(), data, day(25 * 7)).label, data.weeks.pastLabel);
});

test('停－動每週上限：進度算天數；到上限算本週完成；XP 每週最多給到上限', () => {
  const ses = (n, stage = 1) => ({ id: `s${n}`, date: day(n), stage, stops: 0, seconds: 0, at: `${day(n)}T21:00:00+09:00` });
  const max = data.ss.stages[0].perWeek.max;
  assert.equal(max, 3);
  const X = rules.habits.vitality.xp.ss;
  /* 第 1 週（day 7–13）七天都練 */
  const all = vit({ ss: { stage: 1, sessions: [7, 8, 8, 9, 10, 11, 12, 13].map((n) => ses(n)) } });
  const ev = vitalityXpEvents(all, data, rules).filter((e) => e.kind === 'ss');
  assert.deepEqual(ev.map((e) => e.date), [day(7), day(8), day(9)], '同一個訓練週只給前 3 天');
  assert.equal(ev.reduce((a, e) => a + e.xp, 0), max * X);
  /* 跨週重新計 */
  const two = vit({ ss: { stage: 1, sessions: [7, 8, 9, 10, 14, 15].map((n) => ses(n)) } });
  assert.deepEqual(vitalityXpEvents(two, data, rules).filter((e) => e.kind === 'ss').map((e) => e.date), [day(7), day(8), day(9), day(14), day(15)]);
  /* 階段 2 只寫「至少」：沒有上限 */
  const s2 = vit({ ss: { stage: 2, sessions: [7, 8, 9, 10, 11].map((n) => ses(n, 2)) } });
  assert.equal(vitalityXpEvents(s2, data, rules).filter((e) => e.kind === 'ss').length, 5);
  /* 今日任務 */
  const t2 = vitalityToday(vit({ ss: { stage: 1, sessions: [ses(7), ses(8), ses(8)] } }), data, day(9)).tasks.find((x) => x.id === 'ss');
  assert.equal(t2.progress.done, 2, '同一天兩筆算 1 天'); assert.equal(t2.done, false); assert.equal(t2.weekFull, false);
  const t3 = vitalityToday(vit({ ss: { stage: 1, sessions: [ses(7), ses(8), ses(9)] } }), data, day(10)).tasks.find((x) => x.id === 'ss');
  assert.equal(t3.progress.done, 3); assert.equal(t3.done, true); assert.equal(t3.weekFull, true);
  assert.ok(t3.sub.includes(data.ss.weekFullText));
  const tNext = vitalityToday(vit({ ss: { stage: 1, sessions: [ses(7), ses(8), ses(9)] } }), data, day(14)).tasks.find((x) => x.id === 'ss');
  assert.equal(tNext.done, false, '下一個訓練週重新開始'); assert.equal(tNext.progress.done, 0);
  const tS2 = vitalityToday(vit({ ss: { stage: 2, sessions: [7, 8, 9, 10].map((n) => ses(n, 2)) } }), data, day(11)).tasks.find((x) => x.id === 'ss');
  assert.equal(tS2.done, false, '階段 2 沒有上限'); assert.equal(tS2.weekFull, false);
});

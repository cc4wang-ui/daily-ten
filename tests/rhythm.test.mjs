/* Daily Ten — 骨盆底肌節奏遊戲（D35）單元測試（node --test）：譜面、單一音符計分、總結、參數防呆。
   契約：runs/pf-rhythm/contract.md。重點：譜面的秒數與次數＝pfSegments()（data/vitality.json），遊戲不新增健康數字。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pfSegments } from '../js/game/vitality.js';
import { rhythmConfig, rhythmChart, phaseAt, noteDeadline, restDeadline, scoreNote, rhythmSummary } from '../js/game/rhythm.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const rules = read('game'), data = read('vitality');
const cfg = rhythmConfig(rules);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const HOLD = { type: 'hold', t0: 10000, t1: 15000 };
const TAP = { type: 'tap', t0: 10000, t1: 11000 };
const s = (note, presses, now) => scoreNote(note, presses, cfg, now);

test('參數：data/game.json 的值原樣讀出，比重加起來是 1', () => {
  const r = rules.habits.vitality.rhythm;
  assert.equal(cfg.beatsPerSecond, r.beatsPerSecond);
  assert.equal(cfg.leadSeconds, r.leadSeconds);
  assert.deepEqual(cfg.slow, r.windowMs.slow);
  assert.deepEqual(cfg.fast, r.windowMs.fast);
  near(cfg.weights.start + cfg.weights.cover + cfg.weights.release, 1);
  assert.deepEqual(cfg.grades.map((g) => g.label), ['S', 'A', 'B', 'C']);
  assert.ok(cfg.fast.good * 2 < 1000, '快收判定範圍要小於半秒，相鄰兩下才不會重疊');
});
test('參數防呆：沒有設定或壞值也能跑', () => {
  for (const bad of [undefined, null, {}, { habits: { vitality: { rhythm: { beatsPerSecond: 'x', weights: { start: 0, cover: 0, release: 0 }, grades: 'no', windowMs: { slow: { perfect: 900, good: 100 } } } } } }]) {
    const c = rhythmConfig(bad);
    assert.ok(c.beatsPerSecond >= 1 && c.leadSeconds >= 0);
    assert.ok(c.slow.good >= c.slow.perfect && c.fast.good >= c.fast.perfect);
    near(c.weights.start + c.weights.cover + c.weights.release, 1);
    assert.ok(c.grades.length >= 1);
  }
});

test('譜面：每一週的秒數與次數都等於 pfSegments()；只多了預備拍', () => {
  for (const row of data.pf.plan) {
    const week = row.from;
    const variants = row.slow ? [{}, { slowReps: row.slow.reps.max, fastReps: row.fast ? row.fast.reps.max : 0 }, ...(row.slow.altHold || []).map((h) => ({ hold: h }))] : [{}];
    for (const opts of variants) {
      const segs = pfSegments(week, data, opts);
      const chart = rhythmChart(segs, cfg);
      const sec = segs.reduce((a, x) => a + x.seconds, 0);
      assert.equal(chart.total, (cfg.leadSeconds + sec) * 1000, `${row.label} 總長`);
      assert.equal(chart.notes.filter((n) => n.type === 'hold').length, segs.filter((x) => x.kind === 'hold').length);
      assert.equal(chart.notes.filter((n) => n.type === 'tap').length, segs.filter((x) => x.kind === 'fast').length);
      let t = cfg.leadSeconds * 1000, i = 0;
      for (const x of segs) {
        if (x.kind !== 'relax') { const n = chart.notes[i++]; assert.equal(n.t0, t); assert.equal(n.t1 - n.t0, x.seconds * 1000); assert.equal(n.rep, x.rep); assert.equal(n.of, x.of); }
        t += x.seconds * 1000;
      }
      if (!segs.length) assert.equal(chart.notes.length, 0);
    }
  }
});
test('譜面：phaseAt 找得到每一段；超出範圍回 null', () => {
  const chart = rhythmChart(pfSegments(1, data), cfg);
  assert.equal(phaseAt(chart, 0).kind, 'lead');
  assert.equal(phaseAt(chart, chart.lead).kind, 'hold');
  assert.equal(phaseAt(chart, chart.lead + data.pf.plan[1].slow.hold * 1000).kind, 'relax');
  assert.equal(phaseAt(chart, chart.total - 1).kind, 'fast');
  assert.equal(phaseAt(chart, chart.total), null);
  assert.equal(phaseAt(chart, -1), null);
  assert.equal(rhythmChart(pfSegments(1, data), { leadSeconds: 0 }).spans[0].kind, 'hold');
});

test('慢收：準時按下、撐滿、準時放開＝滿分「完美」', () => {
  const r = s(HOLD, [{ down: 10000, up: 15000 }], 16000);
  near(r.score, 1); assert.equal(r.label, 'perfect');
  assert.equal(s(HOLD, [{ down: 10000 - cfg.slow.perfect, up: 15000 + cfg.slow.perfect }], 16000).label, 'perfect');
});
test('慢收：晚一點按下、早一點放開＝「不錯」；完全沒按＝「漏掉」0 分', () => {
  const late = s(HOLD, [{ down: 10000 + cfg.slow.good, up: 15000 - cfg.slow.good }], 16000);
  assert.equal(late.parts.start, cfg.goodScore); assert.equal(late.parts.release, cfg.goodScore);
  near(late.parts.cover, (5000 - 2 * cfg.slow.good) / 5000);
  assert.equal(late.label, 'good');
  const none = s(HOLD, [], 16000);
  assert.equal(none.score, 0); assert.equal(none.label, 'miss');
  assert.equal(s(HOLD, [{ down: 2000, up: 3000 }, { down: 20000, up: 21000 }], 22000).score, 0, '別段的按壓不算');
});
test('慢收：只撐一半＝撐住那一項拿一半，太早放開那一項 0 分', () => {
  const r = s(HOLD, [{ down: 10000, up: 12500 }], 16000);
  assert.equal(r.parts.start, 1); near(r.parts.cover, 0.5); assert.equal(r.parts.release, 0);
  near(r.score, cfg.weights.start + cfg.weights.cover * 0.5);
});
test('慢收：手指滑掉再按回去，按著的時間合計', () => {
  const r = s(HOLD, [{ down: 10000, up: 12000 }, { down: 12500, up: 15000 }], 16000);
  near(r.parts.cover, 0.9); assert.equal(r.parts.start, 1); assert.equal(r.parts.release, 1);
});
test('慢收：手滑容許 slipsAllowed 次；連點不算撐住（超過的每一次都打折）', () => {
  const taps = (k) => Array.from({ length: k }, (_, i) => ({ down: 10000 + i * (5000 / k), up: 10000 + i * (5000 / k) + (5000 / k) * 0.9 }));
  near(s(HOLD, taps(1 + cfg.slipsAllowed), 16000).parts.cover, 0.9);
  near(s(HOLD, taps(2 + cfg.slipsAllowed), 16000).parts.cover, 0.9 / 2);
  const spam = s(HOLD, taps(20), 16000);
  assert.ok(spam.parts.cover < 0.1 && spam.label === 'miss', `連點 20 下的分數 ${spam.score}`);
});
test('放鬆：放鬆時段按著多久就扣多少；整段按著＝這一條 0 分；還沒走到的時段不算', () => {
  const N = { type: 'hold', t0: 10000, t1: 15000, rest: { t0: 15000, t1: 20000 } };
  const G = cfg.slow.good, win = 5000 - 2 * G;
  const good = [{ down: 10000, up: 15000 }];
  near(s(N, good, 21000).score, 1);
  near(s(N, [...good, { down: 15000 + G, up: 20000 - G }], 21000).score, 0);
  const half = s(N, [...good, { down: 15000 + G, up: 15000 + G + win / 2 }], 21000);
  near(half.parts.rest, 0.5); near(half.score, 0.5);
  near(s(N, [...good, { down: 15000 + G, up: null }], noteDeadline(N, cfg)).parts.rest, 1, '剛定案時放鬆時段還沒開始');
  near(s(N, [...good, { down: 15000 + G, up: null }], 15000 + G + win / 4).parts.rest, 0.75);
  near(s(N, [...good, { down: 20000 - G, up: 25000 }], 26000).parts.rest, 1, '下一下的提早按不算沒放鬆');
  assert.equal(restDeadline(N, cfg), 20000 - G);
  assert.equal(restDeadline(HOLD, cfg), null);
  assert.equal(restDeadline(TAP, cfg), null);
  const chart = rhythmChart(pfSegments(1, data), cfg);
  for (const n of chart.notes.filter((x) => x.type === 'hold')) { assert.equal(n.rest.t0, n.t1); assert.equal(n.rest.t1 - n.rest.t0, data.pf.plan[1].slow.relax * 1000); }
  assert.ok(chart.notes.filter((x) => x.type === 'tap').every((x) => !x.rest));
});
test('快收：同一拍點了 n 次，分數除以 n', () => {
  assert.equal(s(TAP, [{ down: 10000, up: 10050 }, { down: 10200, up: 10250 }]).score, 0.5);
  assert.equal(s(TAP, [{ down: 10000, up: 10050 }, { down: 10200, up: 10250 }]).label, 'miss');
  assert.equal(s(TAP, [{ down: 9500, up: 9550 }, { down: 10000, up: 10050 }, { down: 10499, up: 10500 }]).score, 1 / 3);
  assert.equal(s(TAP, [{ down: 9499, up: 9550 }, { down: 10000, up: 10050 }, { down: 10500, up: 10600 }]).score, 1, '上一拍和下一拍的按壓不算這一拍');
});
test('整輪模擬：不看譜、每 0.25 秒亂點＝拿不到 A；收的時候照譜但放鬆時按著＝慢收全部 0 分', () => {
  const chart = rhythmChart(pfSegments(1, data), cfg);
  const spam = []; for (let t = 37; t < chart.total; t += 250) spam.push({ down: t, up: t + 125 });
  const a = rhythmSummary(chart.notes.map((n) => scoreNote(n, spam, cfg, chart.total)), cfg);
  assert.ok(!['S', 'A'].includes(a.grade), `亂點拿到 ${a.accuracy}% ${a.grade}`);
  const G = cfg.slow.good, lazy = [];
  for (const n of chart.notes) { lazy.push({ down: n.t0, up: n.type === 'hold' ? n.t1 : n.t0 + 100 }); if (n.rest) lazy.push({ down: n.t1 + G, up: n.rest.t1 - G }); }
  const res = chart.notes.map((n) => scoreNote(n, lazy, cfg, chart.total));
  assert.ok(res.filter((r) => r.type === 'hold').every((r) => r.score === 0));
  assert.ok(res.filter((r) => r.type === 'tap').every((r) => r.score === 1));
});
test('慢收：從上一段一路按著沒放（沒有放鬆）＝按下那一項 0 分；放太晚＝放開 0 分', () => {
  const carried = s(HOLD, [{ down: 5000, up: 15000 }], 16000);
  assert.equal(carried.parts.start, 0); near(carried.parts.cover, 1); assert.equal(carried.parts.release, 1);
  const stuck = s(HOLD, [{ down: 10000, up: 15000 + cfg.slow.good + 1 }], 17000);
  assert.equal(stuck.parts.release, 0);
});
test('慢收：還按著沒放開（up 是 null）用現在的時間算', () => {
  const r = s(HOLD, [{ down: 10000, up: null }], 15000);
  near(r.parts.cover, 1); assert.equal(r.parts.release, 1);
  assert.equal(s(HOLD, [{ down: 10000, up: null }], noteDeadline(HOLD, cfg) + 1).parts.release, 0);
});
test('快收：離拍點多近決定分數；一次按下不會同時算到相鄰兩下', () => {
  assert.equal(s(TAP, [{ down: 10000, up: 10100 }]).label, 'perfect');
  assert.equal(s(TAP, [{ down: 10000 + cfg.fast.perfect, up: 10300 }]).score, 1);
  assert.equal(s(TAP, [{ down: 10000 - cfg.fast.good, up: 10000 }]).score, cfg.goodScore);
  assert.equal(s(TAP, [{ down: 10000 + cfg.fast.good + 1, up: 10500 }]).label, 'miss');
  const one = [{ down: 10000, up: 10100 }];
  assert.equal(s({ type: 'tap', t0: 11000, t1: 12000 }, one).score, 0);
  assert.equal(noteDeadline(TAP, cfg), 10000 + cfg.fast.good);
  assert.equal(noteDeadline(HOLD, cfg), 15000 + cfg.slow.good);
});
test('壞輸入不丟例外', () => {
  for (const p of [null, undefined, 'x', [null, {}, { down: 'a' }, { down: NaN, up: 3 }]]) assert.equal(s(HOLD, p, 16000).score, 0);
  assert.deepEqual(rhythmChart(null, cfg).notes, []);
  assert.deepEqual(rhythmChart([null, { kind: 'hold', seconds: -1 }, { kind: 'hold' }], cfg).notes, []);
});

test('總結：準確度＝平均分數；連續數遇到漏掉歸零；等級照門檻', () => {
  const P = { score: 1, label: 'perfect' }, G = { score: 0.7, label: 'good' }, M = { score: 0, label: 'miss' };
  const a = rhythmSummary([P, P, G, M, P, P, P], cfg);
  assert.equal(a.notes, 7); assert.equal(a.accuracy, Math.round((5 + 0.7) / 7 * 100));
  assert.deepEqual(a.counts, { perfect: 5, good: 1, miss: 1 });
  assert.equal(a.maxCombo, 3); assert.equal(a.combo, 3);
  assert.equal(rhythmSummary([P, P], cfg).grade, 'S');
  assert.equal(rhythmSummary([M, M], cfg).grade, 'C');
  assert.equal(rhythmSummary([], cfg).accuracy, 0);
  for (const g of rules.habits.vitality.rhythm.grades) assert.equal(rhythmSummary([{ score: g.min / 100, label: 'good' }], cfg).grade, g.label);
});
test('整輪模擬：照譜面準時按＝100%、S；完全不按＝0%、C', () => {
  const chart = rhythmChart(pfSegments(3, data), cfg);
  const presses = chart.notes.map((n) => ({ down: n.t0, up: n.type === 'hold' ? n.t1 : n.t0 + 150 }));
  const all = rhythmSummary(chart.notes.map((n) => scoreNote(n, presses, cfg, chart.total)), cfg);
  assert.equal(all.accuracy, 100); assert.equal(all.grade, 'S'); assert.equal(all.maxCombo, chart.notes.length);
  const none = rhythmSummary(chart.notes.map((n) => scoreNote(n, [], cfg, chart.total)), cfg);
  assert.equal(none.accuracy, 0); assert.equal(none.counts.miss, chart.notes.length);
});
test('程式檔沒有寫死收放秒數：rhythm.js 與 rhythm-audio.js 不讀 data/vitality.json 以外的健康數字', () => {
  for (const f of ['../js/game/rhythm.js', '../js/ui/rhythm-audio.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.ok(!/hold\s*[:=]\s*\d|relax\s*[:=]\s*\d|slowReps\s*[:=]\s*\d|fastReps\s*[:=]\s*\d/.test(src), `${f} 不該寫死收放秒數或次數`);
  }
});

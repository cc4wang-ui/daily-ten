/* Daily Ten — 骨盆底肌節奏遊戲（太鼓式，D36）單元測試（node --test）：譜面、判定、長條拍分、放鬆罰則、準確度加權、防亂按、參數防呆。
   契約：runs/pf-taiko/contract.md。重點：譜面的秒數與次數＝pfSegments()（data/vitality.json），遊戲不新增健康數字；
   期望值都從 data/game.json 讀，這裡不重寫數字。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pfSegments } from '../js/game/vitality.js';
import { rhythmConfig, rhythmChart, phaseAt, createRhythmGame, playRhythm } from '../js/game/rhythm.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const rules = read('game'), data = read('vitality');
const R = rules.habits.vitality.rhythm;
const cfg = rhythmConfig(rules);
const BEAT = 1000 / cfg.beatsPerSecond;
const weeks = data.pf.plan.filter((r) => r.slow).map((r) => r.from);
const chartOf = (week, opts) => rhythmChart(pfSegments(week, data, opts), cfg);
const gradeIdx = (label) => cfg.grades.findIndex((g) => g.label === label); // 0＝最高
const TAP = 60; // 模擬的手指按下多久才放開（毫秒）

/* 照譜面玩。o.shift＝每一下晚幾毫秒；o.skip(note)＝這顆不打；o.tapHolds＝長條用點的；o.neverRelease＝長條按下後整輪不放 */
function script(chart, o = {}) {
  const ev = [], d = o.shift || 0;
  for (const n of chart.notes) {
    if (o.skip && o.skip(n)) continue;
    if (n.type === 'head') {
      if (o.tapHolds) ev.push({ t: n.t + d, kind: 'don', type: 'down' }, { t: n.t + d + TAP, kind: 'don', type: 'up' });
      else ev.push({ t: n.t + d, kind: 'don', type: 'down' }, { t: o.neverRelease ? chart.total + 1 : n.t1 - 10, kind: 'don', type: 'up' });
    } else ev.push({ t: n.t + d, kind: n.color, type: 'down' }, { t: n.t + d + TAP, kind: n.color, type: 'up' });
  }
  return ev;
}
/* 不看譜亂點：每秒 hz 下，照 kinds 輪流 */
function mash(chart, hz, phase, kinds) {
  const ev = [];
  let k = 0;
  for (let t = phase; t < chart.total; t += 1000 / hz) { const kind = kinds[k++ % kinds.length]; ev.push({ t, kind, type: 'down' }, { t: t + Math.min(TAP, 400 / hz), kind, type: 'up' }); }
  return ev;
}

test('參數：data/game.json 的值原樣讀出', () => {
  assert.equal(cfg.beatsPerSecond, R.beatsPerSecond);
  assert.equal(cfg.leadSeconds, R.leadSeconds);
  assert.equal(cfg.outroBeats, R.outroBeats);
  assert.equal(cfg.scrollPxPerSec, R.scrollPxPerSec);
  assert.equal(cfg.hitLinePct, R.hitLinePct);
  assert.deepEqual(cfg.windowMs, R.windowMs);
  assert.deepEqual(cfg.points, R.points);
  assert.deepEqual(cfg.weights, R.weights);
  assert.deepEqual(cfg.combo, R.combo);
  assert.deepEqual(cfg.gauge, R.gauge);
  assert.deepEqual(cfg.breath, R.breath);
  assert.deepEqual(cfg.fast, R.fast);
  assert.equal(cfg.relaxGraceBeats, R.relaxGraceBeats);
  assert.equal(cfg.slipsAllowed, R.slipsAllowed);
  assert.deepEqual(cfg.grades, [...R.grades].sort((a, b) => b.min - a.min));
  assert.deepEqual(cfg.songs, R.songs);
});
test('參數的合理性：長條開頭比點擊寬鬆；點擊的判定範圍不會同時蓋到兩顆同色音符；至少兩首曲子；捲動速度大約看得到 2 秒', () => {
  assert.ok(cfg.windowMs.holdStart.good > cfg.windowMs.tap.good && cfg.windowMs.holdStart.ok > cfg.windowMs.tap.ok, '肌肉收縮比手指慢');
  assert.ok(cfg.windowMs.tap.ok < cfg.breath.pickupBeats * BEAT, '「咔咔」兩顆的判定範圍不能互相吃掉');
  assert.ok(cfg.windowMs.release.ok + cfg.windowMs.tap.ok < cfg.breath.firstBeat * BEAT, '長條結尾與第一顆呼吸拍分得開');
  assert.ok(cfg.songs.length >= 2);
  const visibleSec = (375 * (1 - cfg.hitLinePct / 100)) / cfg.scrollPxPerSec;
  assert.ok(visibleSec >= 1.5 && visibleSec <= 2.5, `375px 寬看得到 ${visibleSec.toFixed(2)} 秒`);
  assert.ok(cfg.gauge.clearAt > 0 && cfg.gauge.clearAt < 1);
});
test('參數防呆：沒有設定或壞值也能跑', () => {
  for (const bad of [undefined, null, {}, { habits: { vitality: { rhythm: { beatsPerSecond: 'x', points: { good: -5, ok: 999 }, weights: { don: 0 }, grades: 'no', songs: [{ id: 3 }], windowMs: { tap: { good: 900, ok: 100 } }, gauge: { fill: 0, miss: 5 }, breath: { stepBeats: 0 }, fast: { kaAt: 7 } } } } }]) {
    const c = rhythmConfig(bad);
    assert.ok(c.beatsPerSecond >= 1 && c.leadSeconds >= 0 && c.scrollPxPerSec > 0);
    for (const w of Object.values(c.windowMs)) assert.ok(w.ok >= w.good && w.good > 0);
    assert.ok(c.points.good > 0 && c.points.ok <= c.points.good);
    assert.ok(Object.values(c.weights).every((v) => v > 0));
    assert.ok(c.gauge.fill > 0 && c.gauge.miss <= 0 && c.breath.stepBeats > 0 && c.fast.kaAt > 0 && c.fast.kaAt < 1);
    assert.ok(c.grades.length >= 1 && c.songs.length >= 2);
    const chart = rhythmChart(pfSegments(1, data), c);
    const r = playRhythm(chart, c, script(chart));
    assert.equal(r.accuracy, 100);
  }
});

test('譜面：每一週的秒數與次數都等於 pfSegments()；只多了預備拍', () => {
  for (const row of data.pf.plan) {
    const week = row.from;
    const variants = row.slow ? [{}, { slowReps: row.slow.reps.max, fastReps: row.fast ? row.fast.reps.max : 0 }, ...(row.slow.altHold || []).map((h) => ({ hold: h }))] : [{}];
    for (const opts of variants) {
      const segs = pfSegments(week, data, opts);
      const chart = rhythmChart(segs, cfg);
      if (!segs.length) { assert.equal(chart.notes.length, 0); assert.equal(chart.total, 0); continue; }
      const sec = segs.reduce((a, x) => a + x.seconds, 0);
      assert.equal(chart.total, (cfg.leadSeconds + sec) * 1000, `${row.label} 總長`);
      assert.deepEqual(chart.spans.filter((s) => s.kind !== 'lead').map((s) => [s.kind, (s.t1 - s.t0) / 1000, s.rep, s.of]), segs.map((x) => [x.kind, x.seconds, x.rep, x.of]), `${row.label} 每一段`);
      assert.equal(chart.holds.length, segs.filter((x) => x.kind === 'hold').length);
      assert.equal(chart.notes.filter((n) => n.type === 'don').length, segs.filter((x) => x.kind === 'fast').length);
      assert.equal(chart.notes.filter((n) => n.type === 'ka').length, segs.filter((x) => x.kind === 'fast').length);
      let t = cfg.leadSeconds * 1000, h = 0;
      for (const x of segs) {
        if (x.kind === 'hold') {
          const hold = chart.holds[h++], head = chart.notes[hold.head], rel = chart.notes[hold.release];
          assert.deepEqual([hold.t0, hold.t1], [t, t + x.seconds * 1000]);
          assert.deepEqual([head.type, head.color, head.t, head.t1], ['head', 'don', t, t + x.seconds * 1000]);
          assert.deepEqual([rel.type, rel.color, rel.t, rel.big], ['release', 'ka', t + x.seconds * 1000, true]);
          assert.equal(hold.ticks.length, x.seconds * cfg.beatsPerSecond - 1, '開頭與結尾之間每一拍一個拍分');
          hold.ticks.forEach((T, k) => assert.equal(T, t + (k + 1) * BEAT));
        }
        t += x.seconds * 1000;
      }
    }
  }
});
test('譜面：音符照時間排序；快收＝每一下一顆咚接一顆咔；放鬆時段只有藍色音符，照 breath 的規則排', () => {
  for (const week of weeks) {
    const chart = chartOf(week);
    for (let i = 1; i < chart.notes.length; i++) assert.ok(chart.notes[i].t >= chart.notes[i - 1].t);
    for (const s of chart.spans) {
      const inside = chart.notes.filter((n) => n.t >= s.t0 && n.t < s.t1 && n.type !== 'release');
      if (s.kind === 'lead') assert.equal(inside.length, 0, '預備拍沒有音符');
      if (s.kind === 'fast') assert.deepEqual(inside.map((n) => [n.type, n.t]), [['don', s.t0], ['ka', s.t0 + cfg.fast.kaAt * (s.t1 - s.t0)]]);
      if (s.kind === 'relax') {
        assert.ok(inside.length > 0 && inside.every((n) => n.type === 'breath' && n.color === 'ka'));
        const main = inside.filter((n) => !n.pickup);
        main.forEach((n, k) => assert.equal(n.t, s.t0 + (cfg.breath.firstBeat + k * cfg.breath.stepBeats) * BEAT));
        assert.ok(main[main.length - 1].t <= s.t1 - cfg.breath.endGapBeats * BEAT, '最後一顆離下一個音符夠遠');
        assert.equal(inside.filter((n) => n.pickup).length, cfg.breath.pickupEvery ? Math.floor(main.length / cfg.breath.pickupEvery) : 0);
      }
    }
  }
});
test('譜面：整輪任何時候，下一顆音符離現在不超過 2 秒（預備拍與長條進行中除外）', () => {
  for (const row of data.pf.plan.filter((r) => r.slow)) {
    for (const opts of [{}, { slowReps: row.slow.reps.max, fastReps: row.fast ? row.fast.reps.max : 0 }, ...(row.slow.altHold || []).map((h) => ({ hold: h }))]) {
      const chart = chartOf(row.from, opts);
      for (let i = 1; i < chart.notes.length; i++) {
        const a = chart.notes[i - 1], b = chart.notes[i];
        if (a.type === 'head' && b.type === 'release') continue;
        assert.ok(b.t - a.t <= 2000, `${row.label}：${a.type}@${a.t} → ${b.type}@${b.t}`);
      }
      assert.ok(chart.total - chart.notes[chart.notes.length - 1].t <= 2000);
      const perSec = chart.notes.length / ((chart.total - chart.lead) / 1000);
      assert.ok(perSec >= 0.6, `${row.label}：每秒 ${perSec.toFixed(2)} 顆（上一版約 0.2）`);
    }
  }
});
test('譜面：phaseAt 找得到每一段；超出範圍回 null', () => {
  const chart = chartOf(1);
  assert.equal(phaseAt(chart, 0).kind, 'lead');
  assert.equal(phaseAt(chart, chart.lead).kind, 'hold');
  assert.equal(phaseAt(chart, chart.holds[0].t1).kind, 'relax');
  assert.equal(phaseAt(chart, chart.total - 1).kind, 'fast');
  assert.equal(phaseAt(chart, chart.total), null);
  assert.equal(phaseAt(chart, -1), null);
});

test('照譜全良：100%、最高等級、過關、全部連擊；完全不按：0%、最低等級、沒過關', () => {
  for (const week of weeks) {
    const chart = chartOf(week);
    const ticks = chart.holds.reduce((a, h) => a + h.ticks.length, 0);
    const p = playRhythm(chart, cfg, script(chart));
    assert.equal(p.accuracy, 100, `第 ${week} 週`);
    assert.equal(p.grade, cfg.grades[0].label);
    assert.equal(p.clear, true);
    assert.deepEqual(p.counts, { good: chart.notes.length, ok: 0, miss: 0 });
    assert.deepEqual(p.ticks, { hit: ticks, total: ticks });
    assert.equal(p.maxCombo, chart.notes.length + ticks);
    assert.equal(p.wrong, 0);
    assert.ok(p.score > chart.possible, '連擊有加成');
    const none = playRhythm(chart, cfg, []);
    assert.equal(none.accuracy, 0);
    assert.equal(none.score, 0);
    assert.equal(none.grade, cfg.grades[cfg.grades.length - 1].label);
    assert.equal(none.clear, false);
    assert.deepEqual(none.counts, { good: 0, ok: 0, miss: chart.notes.length });
    assert.equal(none.maxCombo, 0);
  }
});
test('判定：點擊的音符在 good 內＝良、ok 內＝可、之外＝空打（過期才記不可）', () => {
  const chart = chartOf(1), W = cfg.windowMs.tap;
  const i = chart.notes.findIndex((n) => n.type === 'breath'), n = chart.notes[i];
  const judgeAt = (d) => { const g = createRhythmGame(chart, cfg); return g.press('ka', n.t + d).find((e) => e.type === 'judge' && e.i === i)?.label ?? null; };
  assert.equal(judgeAt(0), 'good');
  assert.equal(judgeAt(W.good), 'good');
  assert.equal(judgeAt(-W.good), 'good');
  assert.equal(judgeAt(W.good + 1), 'ok');
  assert.equal(judgeAt(-W.ok), 'ok');
  assert.equal(judgeAt(-W.ok - 1), null, '太早：空打，不罰');
  const g = createRhythmGame(chart, cfg);
  const late = g.press('ka', n.t + W.ok + 1);
  assert.equal(late.find((e) => e.type === 'judge' && e.i === i).label, 'miss', '太晚：音符已經過期');
  assert.ok(late.some((e) => e.type === 'empty'), '這一下算空打');
  const g2 = createRhythmGame(chart, cfg);
  assert.equal(g2.press('don', n.t).some((e) => e.type === 'judge' && e.i === i), false, '顏色不對打不到');
});
test('判定：長條開頭的範圍比點擊寬；開頭只認「咚」', () => {
  const chart = chartOf(1), H = cfg.windowMs.holdStart, head = chart.notes[chart.holds[0].head];
  const judgeAt = (d) => createRhythmGame(chart, cfg).press('don', head.t + d).find((e) => e.type === 'judge')?.label ?? null;
  assert.equal(judgeAt(H.good), 'good');
  assert.equal(judgeAt(-H.good), 'good');
  assert.equal(judgeAt(H.ok), 'ok');
  assert.equal(judgeAt(-H.ok), 'ok');
  assert.equal(judgeAt(cfg.windowMs.tap.ok + 1), judgeAt(H.good), '點擊會漏掉的時間差，長條開頭還算得到');
  assert.equal(createRhythmGame(chart, cfg).press('ka', head.t).some((e) => e.type === 'judge'), false);
});
test('長條：按著的每一拍記一次拍分、連擊 +1；放開之後的拍沒有', () => {
  const chart = chartOf(1), h = chart.holds[0];
  const g = createRhythmGame(chart, cfg);
  g.press('don', h.t0);
  const ev = g.advance(h.t0 + 3 * BEAT + 1);
  assert.deepEqual(ev.filter((e) => e.type === 'tick').map((e) => e.hit), [true, true, true]);
  assert.equal(g.summary().combo, 4, '開頭 1＋3 拍');
  assert.equal(g.holdAt(h.t0 + 10), 0);
  assert.equal(g.donDown, true);
  g.release('don', h.t0 + 3 * BEAT + 2);
  assert.equal(g.donDown, false);
  const rest = g.advance(h.t1 - 1).filter((e) => e.type === 'tick');
  assert.equal(rest.length, h.ticks.length - 3);
  assert.ok(rest.every((e) => !e.hit));
  assert.equal(g.summary().combo, 0, '漏拍連擊歸零');
  assert.deepEqual(g.summary().ticks, { hit: 3, total: chart.holds.reduce((a, x) => a + x.ticks.length, 0) });
});
test('長條：連點代替按住拿不到拍分；手滑重按 slipsAllowed 次以內照算', () => {
  const chart = chartOf(3), h = chart.holds[0], n = h.ticks.length;
  const taps = [];
  for (let t = h.t0; t < h.t1; t += BEAT) taps.push({ t, kind: 'don', type: 'down' }, { t: t + BEAT * 0.9, kind: 'don', type: 'up' });
  const tapped = playRhythm(chart, cfg, taps);
  assert.ok(tapped.ticks.hit <= cfg.slipsAllowed && tapped.ticks.hit < n / 2, `每一拍前放開再按：只認前幾次按壓（拿到 ${tapped.ticks.hit} / ${n}）`);
  const fastTap = [];
  for (let t = h.t0; t < h.t1; t += BEAT) fastTap.push({ t: t - 20, kind: 'don', type: 'down' }, { t: t + BEAT * 0.9, kind: 'don', type: 'up' });
  assert.ok(playRhythm(chart, cfg, fastTap).ticks.hit <= cfg.slipsAllowed + 1, '壓著拍點連點：只認前幾次按壓');
  const slips = [{ t: h.t0, kind: 'don', type: 'down' }];
  for (let k = 1; k <= cfg.slipsAllowed; k++) slips.push({ t: h.t0 + k * BEAT + 100, kind: 'don', type: 'up' }, { t: h.t0 + k * BEAT + 200, kind: 'don', type: 'down' });
  slips.push({ t: h.t1 - 10, kind: 'don', type: 'up' });
  assert.equal(playRhythm(chart, cfg, slips).ticks.hit, n, '手滑重按在容許次數內：拍分全拿');
  const more = [...slips.slice(0, -1), { t: h.t0 + (cfg.slipsAllowed + 1) * BEAT + 100, kind: 'don', type: 'up' }, { t: h.t0 + (cfg.slipsAllowed + 1) * BEAT + 200, kind: 'don', type: 'down' }, { t: h.t1 - 10, kind: 'don', type: 'up' }];
  assert.equal(playRhythm(chart, cfg, more).ticks.hit, cfg.slipsAllowed + 1, '再多一次就當連點：之後的拍分沒有');
});
test('長條結尾：放開「咚」再打「咔」＝良；還按著「咚」就打「咔」最多只有可', () => {
  const chart = chartOf(1), h = chart.holds[0];
  const a = createRhythmGame(chart, cfg);
  a.press('don', h.t0); a.release('don', h.t1 - 30);
  const ja = a.press('ka', h.t1).find((e) => e.type === 'judge');
  assert.deepEqual([ja.note.type, ja.label, ja.held], ['release', 'good', false]);
  const b = createRhythmGame(chart, cfg);
  b.press('don', h.t0);
  const jb = b.press('ka', h.t1).find((e) => e.type === 'judge');
  assert.deepEqual([jb.label, jb.held], ['ok', true]);
});
test('放鬆罰則：放鬆時段按「咚」＝連擊歸零、量表倒扣、準確度扣分；在下一個紅色音符的判定範圍內不罰；空打「咔」不罰', () => {
  const chart = chartOf(1), h = chart.holds[0], next = chart.holds[1];
  const base = script(chart);
  const clean = playRhythm(chart, cfg, base);
  const mid = (h.t1 + next.t0) / 2 + 30;
  const g = createRhythmGame(chart, cfg);
  for (const e of base.filter((x) => x.t < mid).sort((x, y) => x.t - y.t)) { if (e.type === 'up') g.release(e.kind, e.t); else g.press(e.kind, e.t); }
  const before = g.summary();
  const ev = g.press('don', mid);
  assert.ok(ev.some((e) => e.type === 'wrong' && e.why === 'press'));
  const after = g.summary();
  assert.ok(before.combo > 0);
  assert.equal(after.combo, 0);
  assert.ok(after.gauge < before.gauge);
  assert.equal(after.wrong, 1);
  const withWrong = playRhythm(chart, cfg, [...base, { t: mid, kind: 'don', type: 'down' }, { t: mid + TAP, kind: 'don', type: 'up' }]);
  assert.equal(withWrong.wrong, 1);
  assert.ok(withWrong.accuracy < clean.accuracy && withWrong.accuracy >= 95, '一次失誤扣得到，但不會毀掉整輪');
  const early = base.map((e) => (e.kind === 'don' && e.type === 'down' && e.t === next.t0 ? { ...e, t: next.t0 - cfg.windowMs.holdStart.ok } : e));
  assert.equal(playRhythm(chart, cfg, early).wrong, 0, '提早按下一條長條（在判定範圍內）不算沒放鬆');
  const emptyKa = [...base, ...[0.25, 0.3, 0.35].map((f) => ({ t: chart.lead * f, kind: 'ka', type: 'down' }))];
  const k = playRhythm(chart, cfg, emptyKa);
  assert.deepEqual([k.accuracy, k.wrong, k.maxCombo], [clean.accuracy, 0, clean.maxCombo], '空打「咔」不罰');
  const leadDon = [...base, { t: 10, kind: 'don', type: 'down' }, { t: 60, kind: 'don', type: 'up' }];
  assert.equal(playRhythm(chart, cfg, leadDon).wrong, 0, '預備拍亂按「咚」不罰');
});
test('放鬆罰則：長條結束後一直按著不放＝每一拍記一次沒放鬆；整輪不放過不了關', () => {
  const chart = chartOf(1), h = chart.holds[0];
  const g = createRhythmGame(chart, cfg);
  g.press('don', h.t0);
  const calm = g.advance(h.t1 + cfg.relaxGraceBeats * BEAT - 1).filter((e) => e.type === 'wrong');
  assert.equal(calm.length, 0, '剛結束的幾拍內還沒放開不罰');
  const ev = g.advance(chart.holds[1].t0 - cfg.windowMs.holdStart.ok).filter((e) => e.type === 'wrong');
  assert.ok(ev.length >= 2 && ev.every((e) => e.why === 'hold'));
  for (const week of weeks) {
    const c = chartOf(week), r = playRhythm(c, cfg, script(c, { neverRelease: true }));
    assert.equal(r.clear, false, `第 ${week} 週`);
    assert.ok(r.accuracy < 50 && r.wrong > c.holds.length);
  }
});
test('準確度：依可得分數加權（長條依拍數），不是每顆音符平均', () => {
  const chart = chartOf(3);
  const P = cfg.points, W = cfg.weights;
  const hold = chart.holds[0], holdPts = P.good * W.head + hold.ticks.length * P.tick + P.good * W.release;
  const expectPossible = chart.holds.length * holdPts + chart.notes.filter((n) => n.type === 'breath').length * P.good * W.breath + chart.notes.filter((n) => n.type === 'don').length * P.good * W.don + chart.notes.filter((n) => n.type === 'ka').length * P.good * W.ka;
  assert.equal(chart.possible, expectPossible);
  const skipHold = playRhythm(chart, cfg, script(chart, { skip: (n) => n.hold === 0 }));
  const skipTap = playRhythm(chart, cfg, script(chart, { skip: (n) => n === chart.notes.find((x) => x.type === 'don') }));
  assert.equal(skipHold.accuracy, Math.round(((chart.possible - holdPts) / chart.possible) * 100));
  assert.equal(skipTap.accuracy, Math.round(((chart.possible - P.good * W.don) / chart.possible) * 100));
  assert.ok(100 - skipHold.accuracy > 100 - skipTap.accuracy, '漏一條長條扣得比漏一顆點擊多');
  assert.ok(holdPts > P.good * W.don * 3);
  const allOk = playRhythm(chart, cfg, script(chart, { shift: cfg.windowMs.tap.ok }));
  assert.ok(allOk.counts.ok > allOk.counts.good && allOk.accuracy < 100 && allOk.accuracy > 0, '全部晚一點＝可：分數打折');
});
test('連擊：每 every 個連擊分數多 step 倍、最多 maxBonus；到整數關卡有慶祝事件', () => {
  const chart = chartOf(1);
  const r = playRhythm(chart, cfg, script(chart));
  const cheers = r.events.filter((e) => e.type === 'cheer').map((e) => e.combo);
  assert.deepEqual(cheers.slice(0, 3), [1, 2, 3].map((k) => k * cfg.combo.cheerEvery));
  assert.equal(cheers.length, Math.floor(r.maxCombo / cfg.combo.cheerEvery));
  assert.equal(r.multiplier, 1 + Math.min(cfg.combo.maxBonus, Math.floor(r.maxCombo / cfg.combo.every) * cfg.combo.step));
  assert.ok(r.score <= chart.possible * (1 + cfg.combo.maxBonus) + chart.notes.length);
});
test('多指：兩指都按著「咚」時放開一指還算按著；多指輪流打快收每一下都算', () => {
  const chart = chartOf(1), h = chart.holds[0];
  const g = createRhythmGame(chart, cfg);
  g.press('don', h.t0); g.press('don', h.t0 + 100); g.release('don', h.t0 + 200);
  assert.equal(g.donDown, true);
  assert.ok(g.advance(h.t0 + BEAT + 1).some((e) => e.type === 'tick' && e.hit));
  g.release('don', h.t0 + BEAT + 2);
  assert.equal(g.donDown, false);
  g.releaseAll(h.t0 + BEAT + 3);
  assert.equal(g.donDown, false);
});

test('防亂按：兩顆鼓面輪流亂點（各種速度與起點）過不了關，等級拿不到 A 以上', () => {
  const aIdx = gradeIdx('A');
  assert.ok(aIdx >= 0, '等級表有 A');
  for (const week of weeks) {
    const chart = chartOf(week);
    let best = 0;
    for (const hz of [2, 3, 4, 5, 6, 8, 10, 12, 16]) for (let ph = 0; ph < 500; ph += 50) for (const kinds of [['don', 'ka'], ['ka', 'don'], ['don', 'don', 'ka', 'ka'], ['don'], ['ka']]) {
      const r = playRhythm(chart, cfg, mash(chart, hz, ph, kinds));
      assert.equal(r.clear, false, `第 ${week} 週 ${kinds.join('')} 每秒 ${hz} 下（起點 ${ph}）不該過關`);
      assert.ok(gradeIdx(r.grade) > aIdx, `第 ${week} 週 ${kinds.join('')} 每秒 ${hz} 下拿到 ${r.grade}（${r.accuracy}%）`);
      best = Math.max(best, r.accuracy);
    }
    assert.ok(best < 60, `亂點最高 ${best}%`);
  }
});
test('防亂按：長條改用點的、其他照譜全良，等級拿不到 A 以上、過不了關', () => {
  for (const week of weeks) {
    const chart = chartOf(week);
    const r = playRhythm(chart, cfg, script(chart, { tapHolds: true }));
    assert.equal(r.ticks.hit, 0);
    assert.ok(gradeIdx(r.grade) > gradeIdx('A'), `第 ${week} 週拿到 ${r.grade}（${r.accuracy}%）`);
    assert.equal(r.clear, false, `第 ${week} 週`);
  }
});
test('照做的人過得了關：全部晚 120 毫秒、或完全不打呼吸拍，都過關', () => {
  for (const week of weeks) {
    const chart = chartOf(week);
    assert.equal(playRhythm(chart, cfg, script(chart, { shift: 120 })).clear, true, `第 ${week} 週晚 120 毫秒`);
    assert.equal(playRhythm(chart, cfg, script(chart, { shift: -120 })).clear, true, `第 ${week} 週早 120 毫秒`);
    const noBreath = playRhythm(chart, cfg, script(chart, { skip: (n) => n.type === 'breath' }));
    assert.equal(noBreath.clear, true, `第 ${week} 週不打呼吸拍（量表 ${noBreath.gauge.toFixed(2)}）`);
  }
});
test('時間不會往回走；不認得的輸入不出錯；結束後還沒定案的全部結算', () => {
  const chart = chartOf(1);
  const g = createRhythmGame(chart, cfg);
  assert.deepEqual(g.press('x', 0), []);
  const head = chart.notes[0];
  g.advance(head.t - 1);
  const ev = g.press('don', 0); // 比上一次早：當成現在（剛好在開頭的判定範圍內）
  assert.equal(ev.find((e) => e.type === 'judge').i, 0);
  assert.equal(g.judgedAt(0), 'good');
  g.finish();
  assert.ok(chart.notes.every((_, i) => g.judgedAt(i)));
  assert.equal(g.summary().notes, chart.notes.length);
  const empty = rhythmChart([], cfg);
  assert.deepEqual([empty.total, empty.notes.length, empty.possible], [0, 0, 0]);
  assert.equal(playRhythm(empty, cfg, []).accuracy, 0);
});

test('過關：長條沒按住（改用連點）就算量表過線也不算過關；收 3 秒也一樣', () => {
  const chart = rhythmChart(pfSegments(1, data, { hold: Math.min(...data.pf.plan.find((r) => r.from === 1).slow.altHold) }), cfg);
  const make = (mash) => {
    const ev = [];
    for (const n of chart.notes) {
      if (n.type === 'head') {
        if (!mash) ev.push({ t: n.t, kind: 'don', type: 'down' }, { t: n.t1 - 1, kind: 'don', type: 'up' });
        else for (let t = n.t; t < n.t1 - 100; t += mash) ev.push({ t, kind: 'don', type: 'down' }, { t: t + mash / 2, kind: 'don', type: 'up' });
      } else ev.push({ t: n.t, kind: n.color, type: 'down' }, { t: n.t + 60, kind: n.color, type: 'up' });
    }
    return playRhythm(chart, cfg, ev);
  };
  assert.equal(make(0).clear, true);
  for (const m of [120, 250, 400, 500]) { const r = make(m); assert.equal(r.clear, false, `每 ${m} 毫秒連點：按住 ${r.ticks.hit}/${r.ticks.total}`); assert.equal(r.heldEnough, false); }
});

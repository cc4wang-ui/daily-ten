/* Daily Ten — 引擎單元測試（node --test）：遊戲日、週、等級、XP、連續／Freeze／回歸、Perfect Day／Week、PR、成就、v4 清理與舊資料搬移。 */
process.env.TZ = 'Asia/Tokyo';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gameDay, weekStartOf, levelFromXp, sessionResult, summarize, estimate1RM, pickCoachLine } from '../js/game/core.js';
import { defaultV4, parseV4, ensureV4, logStretch, migrateLegacy } from '../js/state/v4.js';
import { buildDraft, buildExercise, progression, templateFor, setCount, restSeconds, repsOf, estimateSeconds, focusSets } from '../js/game/gym.js';
import { gymAlternatives, stretchAlternatives, resolveGymTemplate, resolveStretchItem, applyStretchSwaps, validateSwaps, cleanSwapMap, activeSwapCounts } from '../js/game/swap.js';
import { pickTask, candidates } from '../js/game/explore.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const rules = read('game'), ach = read('achievements').items, gymData = read('gym'), stretchData = read('stretch'), explore = read('explore').items, coach = read('coach'), videos = read('videos'), swaps = read('swaps');
const NOW = new Date('2026-11-04T20:00:00+09:00');
const sum = (v4, now = NOW) => summarize(parseV4({ v4 }), { rules, achievements: ach, now });
const fullSession = (id, date, label = 'Upper A', weight = 20, reps = 8) => {
  const d = buildDraft(label, gymData, [], rules, { id, date, startedAt: `${date}T18:00:00+09:00` });
  d.exercises.forEach((e) => e.sets.forEach((s) => { s.done = true; s.weight = weight; s.reps = reps; }));
  d.finishedAt = `${date}T19:00:00+09:00`;
  return d;
};
const stretch = (v4, date, variant = 'full') => logStretch(v4, { date, variant, now: new Date(`${date}T08:00:00+09:00`), seconds: 900 });

test('遊戲日 04:00 換日；一週從週一開始', () => {
  assert.equal(gameDay(new Date('2026-11-04T03:59:00+09:00'), rules), '2026-11-03');
  assert.equal(gameDay(new Date('2026-11-04T04:00:00+09:00'), rules), '2026-11-04');
  assert.equal(weekStartOf('2026-11-04', rules), '2026-11-02');
  assert.equal(weekStartOf('2026-11-08', rules), '2026-11-02');
  assert.equal(weekStartOf('2026-11-09', rules), '2026-11-09');
});

test('等級曲線 200 + 50×(lv−1)', () => {
  assert.deepEqual(levelFromXp(0, rules), { lv: 1, into: 0, need: 200, pct: 0 });
  assert.deepEqual(levelFromXp(200, rules), { lv: 2, into: 0, need: 250, pct: 0 });
  assert.equal(levelFromXp(450, rules).lv, 3);
  assert.equal(levelFromXp(449, rules).lv, 2);
});

test('課表結果：complete／partial／none', () => {
  const s = fullSession('a', '2026-11-04');
  assert.equal(sessionResult(s, rules).result, 'complete');
  s.exercises[0].sets.forEach((x) => { x.done = false; });
  assert.equal(sessionResult(s, rules).result, 'partial');
  s.exercises.forEach((e) => e.sets.forEach((x) => { x.done = false; }));
  assert.equal(sessionResult(s, rules).result, 'none');
  s.exercises[0].sets[0].done = true;
  assert.equal(sessionResult(s, rules).result, 'none', '完成組數不到一半不計');
});

test('XP：伸展 40／20、健身房 100、Perfect Day 30、探索 60；今日 XP 與總 XP', () => {
  const v4 = defaultV4();
  stretch(v4, '2026-11-03', 'short');
  stretch(v4, '2026-11-04');
  v4.gym.sessions.push(fullSession('g1', '2026-11-04'));
  v4.explore.log.push({ date: '2026-11-04', taskId: 'x', title: '測試', category: '音樂', interest: 4, note: '', at: '2026-11-04T12:00:00+09:00' });
  const s = sum(v4);
  assert.equal(s.xp.total, 20 + 40 + 100 + 30 + 60 + 50, '含探索週目標 +50');
  assert.equal(s.today.xp, 40 + 100 + 30 + 60 + 50);
  assert.equal(s.today.perfect, true);
  assert.equal(s.xp.by.gym, 100); assert.equal(s.xp.by.stretch, 60); assert.equal(s.xp.by.explore, 60); assert.equal(s.xp.by.bonus, 80);
  assert.equal(s.week.gym.count, 1); assert.equal(s.week.stretch.count, 2); assert.equal(s.week.explore.count, 1);
  assert.equal(s.nextLabel, 'Lower A');
});

test('同一天伸展只算一次，短版不覆蓋完整版', () => {
  const v4 = defaultV4();
  stretch(v4, '2026-11-04');
  stretch(v4, '2026-11-04', 'short');
  assert.equal(v4.stretch.log.length, 1);
  assert.equal(v4.stretch.log[0].variant, 'full');
  const v2 = defaultV4();
  stretch(v2, '2026-11-04', 'short');
  stretch(v2, '2026-11-04');
  assert.equal(sum(v2).xp.total, 40);
});

test('連續天數、Freeze 自動補、回歸 XP、今天未做不算漏', () => {
  const v4 = defaultV4();
  for (let d = 20; d <= 27; d++) stretch(v4, `2026-10-${d}`); // 8 天 → 得 1 張 Freeze
  // 10-28 漏 → Freeze 補；10-29、10-30 有做
  stretch(v4, '2026-10-29'); stretch(v4, '2026-10-30');
  let s = sum(v4, new Date('2026-10-30T20:00:00+09:00'));
  assert.equal(s.streak.current, 10);
  assert.deepEqual(s.streak.frozen, ['2026-10-28']);
  assert.equal(s.streak.tokens, 0);
  // 10-31、11-01 漏（沒 Freeze）→ 歸零；11-02 回來 → 回歸 +20
  stretch(v4, '2026-11-02');
  s = sum(v4, new Date('2026-11-02T20:00:00+09:00'));
  assert.equal(s.streak.current, 1);
  assert.equal(s.streak.best, 10);
  assert.ok(s.xp.events.some((e) => e.kind === 'comeback' && e.date === '2026-11-02'));
  assert.equal(s.achievements.unlocked['comeback-1'], '2026-11-02');
  // 11-03 沒做、今天 11-04 還沒做 → comebackDue
  s = sum(v4, new Date('2026-11-04T09:00:00+09:00'));
  assert.equal(s.streak.current, 0);
  assert.equal(s.streak.comebackDue, true);
  // 今天還沒做不算漏：連續維持
  s = sum(v4, new Date('2026-11-03T09:00:00+09:00'));
  assert.equal(s.streak.current, 1);
});

test('暫停日不斷連續、不耗 Freeze', () => {
  const v4 = defaultV4();
  stretch(v4, '2026-11-01'); stretch(v4, '2026-11-02');
  v4.pauses.push({ from: '2026-11-03', to: '2026-11-03', kind: 'rest' });
  stretch(v4, '2026-11-04');
  const s = sum(v4);
  assert.equal(s.streak.current, 3);
  assert.equal(s.streak.frozen.length, 0);
});

test('每週目標與 Perfect Week（健身房 4、伸展 6、探索 1）', () => {
  const v4 = defaultV4();
  const days = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07'];
  days.forEach((d) => stretch(v4, d));
  ['2026-11-02', '2026-11-03', '2026-11-05', '2026-11-06'].forEach((d, i) => v4.gym.sessions.push(fullSession(`g${i}`, d, ['Upper A', 'Lower A', 'Upper B', 'Lower B'][i])));
  v4.explore.log.push({ date: '2026-11-07', taskId: 'x', title: 't', category: 'c', interest: 3, note: '', at: '2026-11-07T12:00:00+09:00' });
  const s = sum(v4, new Date('2026-11-07T20:00:00+09:00'));
  assert.equal(s.week.perfect, true);
  assert.deepEqual(s.perfectWeeks, ['2026-11-02']);
  assert.equal(s.week.goalHit.gym, '2026-11-06');
  assert.equal(s.week.goalHit.stretch, undefined, '伸展週目標是 7 天；Perfect Week 只要 6');
  assert.ok(s.xp.events.some((e) => e.kind === 'perfectWeek' && e.xp === 200));
  assert.equal(s.xp.events.filter((e) => e.kind === 'weeklyGoal').length, 2);
  assert.equal(s.nextLabel, 'Upper A', '四次完整課後回到 Upper A');
  assert.equal(s.achievements.unlocked['perfect-week-1'], '2026-11-07');
});

test('PR：第一次是基準，之後估計 1RM 創新高才算、每課每動作最多 1 次、+10 XP', () => {
  const v4 = defaultV4();
  v4.gym.sessions.push(fullSession('g1', '2026-11-02', 'Upper A', 20, 8));
  v4.gym.sessions.push(fullSession('g2', '2026-11-04', 'Upper B', 22.5, 8));
  const s = sum(v4);
  assert.equal(s.prs.length, 7, '7 個動作各 1 個 PR');
  assert.equal(s.prs[0].exerciseId !== undefined, true);
  assert.ok(s.xp.events.some((e) => e.kind === 'pr' && e.xp === 70));
  assert.equal(estimate1RM(100, 10), 133.3);
  assert.equal(s.achievements.unlocked['pr-1'], '2026-11-04');
});

test('成就：count／streak／earlyStretch／categories 的進度', () => {
  const v4 = defaultV4();
  for (let d = 1; d <= 3; d++) stretch(v4, `2026-11-0${d}`);
  v4.explore.log.push({ date: '2026-11-02', taskId: 'a', title: 'a', category: '音樂', interest: 3, note: '', at: '2026-11-02T12:00:00+09:00' });
  v4.explore.log.push({ date: '2026-11-03', taskId: 'b', title: 'b', category: '手作', interest: 3, note: '', at: '2026-11-03T12:00:00+09:00' });
  const s = sum(v4, new Date('2026-11-03T20:00:00+09:00'));
  assert.equal(s.achievements.unlocked['streak-3'], '2026-11-03');
  assert.equal(s.achievements.unlocked['first-stretch'], '2026-11-01');
  assert.equal(s.achievements.unlocked['first-explore'], '2026-11-02');
  assert.equal(s.counts.earlyStretch, 3);
  const cats = s.achievements.locked.find((x) => x.id === 'explore-cats-4');
  assert.equal(cats.progress, 2);
  assert.ok(ach.length >= 30);
  assert.ok(ach.every((a) => a.id && a.name && a.desc && a.type && Number.isFinite(a.n)));
});

test('parseV4 丟掉壞資料、不丟例外；ensureV4 冪等', () => {
  const raw = { v4: { version: 1, gym: { sessions: [{ id: 'x', date: 'bad', exercises: [] }, { id: 'y', date: '2026-11-04', finishedAt: 'nope', exercises: [] }, fullSession('ok', '2026-11-04')] }, stretch: { log: [{ date: '2026-11-04', variant: 'nope' }, { date: '2026-11-04', variant: 'short' }] }, explore: { log: [{ date: '2026-11-04' }], current: { taskId: 5 } }, pauses: [{ from: '2026-11-05', to: '2026-11-04' }] } };
  const p = parseV4(raw);
  assert.equal(p.gym.sessions.length, 1);
  assert.equal(p.stretch.log.length, 1);
  assert.equal(p.explore.log.length, 0);
  assert.equal(p.explore.current, null);
  assert.equal(p.pauses.length, 0);
  assert.equal(p.settings.identity.length > 0, true);
  const st = { version: 3 };
  const a = ensureV4(st); const b = ensureV4(st);
  assert.equal(a.created, true); assert.equal(b.created, false); assert.equal(st.v4, b.v4);
  assert.doesNotThrow(() => summarize(parseV4({ v4: { gym: 1, stretch: null, explore: 'x' } }), { rules, achievements: ach, now: NOW }));
});

test('parseV4：draft 的進行中休息只保留給未完成的草稿，且須是合法數字', () => {
  const draft = (rest, finishedAt = null) => ({ id: 'd', date: '2026-11-04', label: 'Upper A', startedAt: '2026-11-04T15:00:00+09:00', finishedAt, exercises: [], rest });
  // 合法：未完成草稿保留 deadline／total（2026-11-08 休息倒數修復：draft.rest）
  let p = parseV4({ v4: { gym: { draft: draft({ deadline: 1790000000000, total: 150 }) } } });
  assert.deepEqual(p.gym.draft.rest, { deadline: 1790000000000, total: 150 });
  // 已完成的課不帶 rest
  p = parseV4({ v4: { gym: { draft: draft({ deadline: 1790000000000, total: 150 }, '2026-11-04T16:00:00+09:00') } } });
  assert.equal(p.gym.draft.rest, undefined);
  // 壞資料：deadline 不是數字、total 不是正整數、rest 不是物件 → 全部丟掉
  for (const bad of [{ deadline: 'x', total: 150 }, { deadline: 1790000000000, total: 0 }, { deadline: 1790000000000, total: 1.5 }, { deadline: 1790000000000 }, 'x', null]) {
    p = parseV4({ v4: { gym: { draft: draft(bad) } } });
    assert.equal(p.gym.draft.rest, undefined);
  }
});

test('舊 Phase 0／1 資料搬進 v4：健身房組數、伸展、探索', () => {
  const st = { version: 3, phase1: { gymSets: [
    { date: '2026-10-30', label: 'Upper A', exercise: '上斜臥推', sets: [{ weight: 20, reps: 8 }, { weight: 20, reps: 8 }] },
    { date: '2026-10-30', label: 'Upper A', exercise: '平板臥推', sets: [{ weight: 40, reps: 6 }] },
    { date: 'bad', label: 'Upper A', exercise: '側平舉', sets: [{ weight: 5, reps: 12 }] }
  ] }, phase0: { stretch: { '2026-10-30': 'full', '2026-10-31': 'short', 'x': 'full' }, exploreTries: [{ date: '2026-10-31', taskId: 'origami' }] } };
  const { v4, created, moved } = ensureV4(st);
  assert.equal(created, true);
  assert.deepEqual(moved, { gym: 1, stretch: 2, explore: 1 });
  const s = sum(v4, new Date('2026-10-31T20:00:00+09:00'));
  assert.equal(s.counts.gym, 1);
  assert.equal(s.sessions[0].exercises[0].id, 'incline-db-press');
  assert.equal(s.counts.stretch, 2);
  assert.equal(s.counts.explore, 1);
  assert.equal(s.nextLabel, 'Lower A');
  assert.doesNotThrow(() => migrateLegacy({ phase1: { gymSets: 'x' }, phase0: { stretch: null } }, defaultV4()));
});

test('健身房：模板、預填、漸進建議', () => {
  assert.equal(templateFor('Lower B', gymData).type, 'lower');
  assert.equal(templateFor('nope', gymData).label, 'Upper A');
  assert.equal(setCount('2–3'), 2); assert.equal(setCount(2), 2); assert.equal(setCount('x'), 2);
  const prev = fullSession('g1', '2026-11-02', 'Upper A', 20, 10);
  const d = buildDraft('Upper B', gymData, [prev], rules, { id: 'g2', date: '2026-11-04', startedAt: '2026-11-04T18:00:00+09:00' });
  assert.equal(d.exercises[0].sets[0].weight, 20);
  assert.equal(d.exercises[0].sets[0].done, false);
  assert.match(d.exercises[0].suggestion, /加 2\.5 kg/);
  const low = progression(gymData.templates.lower[0], [{ weight: 60, reps: 10 }, { weight: 60, reps: 10 }], 'lower', rules);
  assert.equal(low.kind, 'weight'); assert.equal(low.weight, 65);
  const reps = progression(gymData.templates.upper[0], [{ weight: 20, reps: 8 }], 'upper', rules);
  assert.equal(reps.kind, 'reps'); assert.equal(reps.reps, 9);
  assert.equal(progression(gymData.templates.upper[0], null, 'upper', rules).kind, 'start');
});

test('探索：洗牌不重複、做過的排後面', () => {
  const log = explore.slice(0, explore.length - 2).map((t) => ({ taskId: t.id }));
  const c = candidates(explore, log, [], null);
  assert.equal(c.length, 2);
  const t = pickTask(explore, [], [], explore[0].id, () => 0);
  assert.notEqual(t.id, explore[0].id);
  assert.ok(explore.length >= 40);
  assert.ok(explore.every((x) => x.id && x.title && x.category && x.twoMinute && x.finish));
  assert.ok(explore.every((x) => !/https?:\/\//.test(JSON.stringify(x))), '任務池不含網址');
});

test('資料檔一致：伸展 900／300 秒、每個動作與伸展項目都有示範 Short', () => {
  const full = stretchData.items.reduce((a, b) => a + b.full, 0), short = stretchData.items.reduce((a, b) => a + b.short, 0);
  assert.equal(full, rules.stretch.fullMinutes * 60);
  assert.equal(short, rules.stretch.shortMinutes * 60);
  const ids = new Set(videos.items.filter((v) => typeof v.youtubeId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(v.youtubeId)).map((v) => v.id));
  for (const e of [...gymData.templates.upper, ...gymData.templates.lower, ...(gymData.templates.home || [])]) assert.ok(ids.has(e.id), `缺示範 Short：${e.id}`);
  for (const s of stretchData.items) assert.ok(ids.has(s.id), `缺示範：${s.id}`);
  assert.ok(videos.items.every((v) => Number.isInteger(v.views) && v.views > 0 && v.shortsStatus === 200));
});

test('教練一句話：同一天固定、依狀態桶', () => {
  const v4 = defaultV4();
  const s = sum(v4, new Date('2026-11-04T08:00:00+09:00'));
  const a = pickCoachLine(coach, s, new Date('2026-11-04T08:00:00+09:00'));
  const b = pickCoachLine(coach, s, new Date('2026-11-04T09:30:00+09:00'));
  assert.equal(a, b);
  assert.ok(coach.buckets.morning.includes(a));
});

/* ---------- 換動作（2026-11-08） ---------- */
test('換動作：備用表自我檢查全過（每項 ≥3 個備用、id 不重複不衝突）', () => {
  assert.deepEqual(validateSwaps(swaps, gymData, stretchData), []);
  for (const e of [...gymData.templates.upper, ...gymData.templates.lower]) {
    assert.ok(gymAlternatives(swaps, e.id).length >= 3, `${e.id} 備用不到 3 個`);
  }
  for (const it of stretchData.items) {
    assert.ok(stretchAlternatives(swaps, it.id).length >= 3, `${it.id} 備用不到 3 個`);
  }
});

test('換動作：備用與原動作同一量級（組數相同、次數 6–15 下、kind 合法）', () => {
  for (const e of [...gymData.templates.upper, ...gymData.templates.lower]) {
    for (const a of gymAlternatives(swaps, e.id)) {
      assert.equal(setCount(a.sets), setCount(e.sets), `${e.id} → ${a.id} 組數不同`);
      const m = /^(\d{1,3})\s*[–-]\s*(\d{1,3})$/.exec(a.reps);
      assert.ok(m, `${a.id} reps 格式不對`);
      assert.ok(Number(m[1]) >= 6 && Number(m[2]) <= 15, `${a.id} 次數範圍超出 6–15`);
      assert.ok(a.kind === 'compound' || a.kind === 'isolation');
    }
  }
});

test('換動作：resolve（原動作、備用、不存在的對應、伸展沿用秒數）', () => {
  const orig = gymData.templates.upper[0]; // 上斜臥推
  assert.deepEqual(resolveGymTemplate(orig, null, swaps).swappedFrom, null);
  assert.equal(resolveGymTemplate(orig, {}, swaps).id, 'incline-db-press');
  const alt = resolveGymTemplate(orig, { 'incline-db-press': 'incline-machine-press' }, swaps);
  assert.equal(alt.id, 'incline-machine-press');
  assert.equal(alt.swappedFrom, 'incline-db-press');
  assert.equal(alt.kind, 'compound');
  assert.equal(resolveGymTemplate(orig, { 'incline-db-press': '不存在的動作' }, swaps).id, 'incline-db-press');
  assert.equal(resolveGymTemplate(orig, { 'bench-press': 'incline-machine-press' }, swaps).id, 'incline-db-press', '別人的對應不影響這個動作');
  const st = stretchData.items[0]; // 貓牛式 90／60
  const rst = resolveStretchItem(st, { 'cat-cow': 'seated-cat-cow' }, swaps);
  assert.equal(rst.id, 'seated-cat-cow');
  assert.equal(rst.swappedFrom, 'cat-cow');
  assert.equal(rst.full, 90); assert.equal(rst.short, 60);
  assert.equal(resolveStretchItem(st, { 'cat-cow': '不存在的項目' }, swaps).id, 'cat-cow');
});

test('換動作：伸展備用沿用原項目秒數（完整版 900 秒、短版 300 秒不變）', () => {
  const map = { 'cat-cow': 'standing-cat-cow', 'hip-90-90': 'butterfly', 'down-dog-child': 'child-pose' };
  const full = applyStretchSwaps(stretchData.items, map, swaps);
  assert.equal(full.reduce((a, b) => a + b.full, 0), 900);
  assert.equal(full.reduce((a, b) => a + b.short, 0), 300);
  assert.equal(full[0].id, 'standing-cat-cow');
  assert.equal(full[0].swappedFrom, 'cat-cow');
  assert.equal(applyStretchSwaps(stretchData.items, {}, swaps)[0].id, 'cat-cow');
});

test('換動作：buildDraft 套用對應，備用動作查自己的上次紀錄', () => {
  // 上次做過腿推 100kg × 10 下兩組；深蹲換成腿推後，預填應是腿推的紀錄、建議加 5kg
  const prev = fullSession('g0', '2026-11-02', 'Lower A', 100, 10);
  prev.exercises[0].id = 'leg-press'; prev.exercises[0].name = '腿推';
  const d = buildDraft('Lower A', gymData, [prev], rules, { id: 'g1', date: '2026-11-04', startedAt: '2026-11-04T18:00:00+09:00', swaps: { squat: 'leg-press' }, swapsData: swaps });
  assert.equal(d.exercises[0].id, 'leg-press');
  assert.equal(d.exercises[0].swappedFrom, 'squat');
  assert.equal(d.exercises[0].sets[0].weight, 100);
  assert.match(d.exercises[0].suggestion, /加 5 kg/);
  const d2 = buildDraft('Lower A', gymData, [prev], rules, { id: 'g2', date: '2026-11-04', startedAt: '2026-11-04T18:00:00+09:00' });
  assert.equal(d2.exercises[0].id, 'squat');
  assert.equal(d2.exercises[0].swappedFrom, null);
});

test('換動作：buildExercise 重建單一動作（課表進行中換動作共用）', () => {
  const prev = fullSession('g0', '2026-11-02', 'Upper A', 12, 12);
  prev.exercises[2].id = 'machine-lateral-raise'; prev.exercises[2].name = '器械側平舉';
  const tpl = resolveGymTemplate(gymData.templates.upper[2], { 'lateral-raise': 'machine-lateral-raise' }, swaps);
  const ex = buildExercise(tpl, [prev], 'upper', rules);
  assert.equal(ex.id, 'machine-lateral-raise');
  assert.equal(ex.swappedFrom, 'lateral-raise');
  assert.equal(ex.sets[0].weight, 12);
  assert.equal(ex.sets.every((s) => s.done === false), true);
});

test('換動作：對應表清理（不存在的備用 id 會被清掉）', () => {
  assert.deepEqual(cleanSwapMap({ squat: 'leg-press', 'bench-press': '不存在的動作', 'rdl': 5 }, 'gym', swaps), { squat: 'leg-press' });
  assert.deepEqual(cleanSwapMap(null, 'gym', swaps), {});
  assert.deepEqual(cleanSwapMap({ 'cat-cow': 'cobra' }, 'stretch', swaps), {}, '健身房備用不能當伸展備用');
});

test('換動作：defaultV4 與 fillMissing 有 swaps 欄位；舊資料不丟', () => {
  const v4 = defaultV4();
  assert.deepEqual(v4.gym.swaps, {});
  assert.deepEqual(v4.stretch.swaps, {});
  const old = defaultV4();
  delete old.gym.swaps; delete old.stretch.swaps;
  old.gym.swaps = undefined;
  const { v4: fixed } = ensureV4({ v4: old });
  assert.deepEqual(fixed.gym.swaps, {});
  assert.deepEqual(fixed.stretch.swaps, {});
});

test('換動作：換過的課照常計分（sessionResult 不認動作 id）', () => {
  const d = buildDraft('Upper A', gymData, [], rules, { id: 'g9', date: '2026-11-04', startedAt: '2026-11-04T18:00:00+09:00', swaps: { 'lat-pulldown': 'machine-pulldown' }, swapsData: swaps });
  d.exercises.forEach((e) => e.sets.forEach((s) => { s.done = true; s.weight = 20; s.reps = 8; }));
  d.finishedAt = '2026-11-04T19:00:00+09:00';
  assert.equal(sessionResult(d, rules).result, 'complete');
  const cleaned = parseV4({ v4: { ...defaultV4(), gym: { sessions: [d], draft: null } } });
  assert.equal(cleaned.gym.sessions[0].exercises[1].id, 'machine-pulldown');
  assert.equal(sum({ ...defaultV4(), gym: { sessions: [d], draft: null } }).xp.by.gym, 100);
});

test('上半身／腿日切換：使用者選的優先；完成後依上一次的類型換另一類，A／B 各自輪流', async () => {
  const { nextGymLabel, gymLabelFor } = await import('../js/game/core.js');
  const seq = ['Upper A', 'Lower A', 'Upper B', 'Lower B'];
  const done = (label) => ({ label, result: 'complete' });
  assert.equal(nextGymLabel(seq, [], null), 'Upper A');
  assert.equal(nextGymLabel(seq, [], 'Lower A'), 'Lower A', '還沒練過就能直接選腿日');
  assert.equal(nextGymLabel(seq, [], 'nope'), 'Upper A', '不認得的標籤當成沒選');
  assert.equal(gymLabelFor(seq, [], 'lower'), 'Lower A');
  // 該練上半身時改練了腿日：下一次回到上半身，不會再排一次腿日
  assert.equal(nextGymLabel(seq, [done('Lower A')], null), 'Upper A');
  assert.equal(gymLabelFor(seq, [done('Lower A')], 'lower'), 'Lower B', '腿日練過一次，下一個腿日是 B');
  // 連練兩次上半身後換腿日
  assert.equal(nextGymLabel(seq, [done('Upper A'), done('Upper B')], null), 'Lower A');
  // 部分完成不算
  assert.equal(nextGymLabel(seq, [{ label: 'Upper A', result: 'partial' }], null), 'Upper A');
  // 照順序做與舊規則一致
  const order = []; const ss = [];
  for (let i = 0; i < 5; i++) { const l = nextGymLabel(seq, ss, null); order.push(l); ss.push(done(l)); }
  assert.deepEqual(order, ['Upper A', 'Lower A', 'Upper B', 'Lower B', 'Upper A']);
});

/* ---------- 居家全身（2026-11-30）：沒有健身房時的替代課 ---------- */
const HOME = gymData.homeLabel;
function homeSession(id, date, reps = 10) {
  const d = buildDraft(HOME, gymData, [], rules, { id, date, startedAt: `${date}T18:00:00+09:00` });
  for (const ex of d.exercises) for (const s of ex.sets) { s.reps = reps; s.done = true; }
  return { ...d, finishedAt: `${date}T18:40:00+09:00` };
}
test('居家全身：標籤兩處一致、模板是 home、7 個動作都有示範與 ≥3 個備用', () => {
  assert.equal(rules.habits.gym.homeLabel, HOME);
  const t = templateFor(HOME, gymData);
  assert.equal(t.type, 'home'); assert.equal(t.exercises.length, 7);
  const ids = new Set(videos.items.map((v) => v.id));
  for (const e of t.exercises) { assert.ok(ids.has(e.id), `缺示範：${e.id}`); assert.ok(gymAlternatives(swaps, e.id).length >= 3, `備用不足：${e.id}`); }
});
test('居家全身：算健身房習慣（100 XP、本週 +1、Perfect Day），不影響上半身／腿日輪替', () => {
  const v4 = defaultV4();
  v4.gym.sessions.push(fullSession('g1', '2026-11-02', 'Upper A'));
  v4.gym.sessions.push(homeSession('h1', '2026-11-03'));
  v4.stretch.log.push({ date: '2026-11-03', variant: 'full', at: '2026-11-03T07:00:00+09:00', seconds: 900 });
  let s = summarize(parseV4({ v4 }), { rules, achievements: ach, now: new Date('2026-11-04T08:00:00+09:00') });
  assert.equal(s.week.gym.count, 2);
  assert.equal(s.xp.by.gym, 200);
  assert.ok(s.xp.events.some((e) => e.date === '2026-11-03' && e.kind === 'perfectDay'));
  assert.equal(s.today.gym.nextLabel, 'Lower A'); // 居家課不算進輪替：上一次健身房課是 Upper A
  assert.equal(s.prs.length, 0);
  v4.gym.place = 'home';
  s = summarize(parseV4({ v4 }), { rules, achievements: ach, now: new Date('2026-11-04T08:00:00+09:00') });
  assert.equal(s.today.gym.nextLabel, HOME);
  assert.equal(parseV4({ v4: { gym: { place: 'x' } } }).gym.place, null);
  const off = structuredClone(rules); off.habits.gym.homeCounts = false;
  s = summarize(parseV4({ v4 }), { rules: off, achievements: ach, now: new Date('2026-11-04T08:00:00+09:00') });
  assert.equal(s.week.gym.count, 1); assert.equal(s.xp.by.gym, 200);
});
test('居家全身：建議只看次數（不提 kg）、休息秒數用居家值', () => {
  const tpl = gymData.templates.home[0]; // 伏地挺身 8–15
  assert.equal(progression(tpl, null, 'home', rules).kind, 'start');
  const more = progression(tpl, [{ weight: 0, reps: 9 }, { weight: 0, reps: 8 }], 'home', rules);
  assert.equal(more.kind, 'reps'); assert.equal(more.reps, 9); assert.ok(!/kg/.test(more.text));
  const hard = progression(tpl, [{ weight: 0, reps: 15 }, { weight: 0, reps: 15 }], 'home', rules);
  assert.equal(hard.kind, 'harder'); assert.ok(!/kg/.test(hard.text));
  assert.equal(restSeconds('compound', rules, 'home'), rules.rest.homeCompoundSec);
  assert.equal(restSeconds('compound', rules), rules.rest.compoundSec);
  const d = buildDraft(HOME, gymData, [homeSession('h0', '2026-11-01', 9)], rules, { id: 'h2', date: '2026-11-04', startedAt: '2026-11-04T18:00:00+09:00' });
  assert.equal(d.type, 'home'); assert.equal(d.exercises[0].sets[0].reps, 9); assert.equal(repsOf({ exercises: d.exercises.map((e) => ({ sets: e.sets.map((x) => ({ ...x, done: true })) })) }), 9 * 18);
});

/* ---------- 肩背加強＋小腿不用提踵機（2026-12-09，D33；runs/shoulder-back-calf/contract.md） ---------- */
/* 改版前的課表（main 7fcec83），只留算時間與組數需要的欄位。改版前沒有 muscle 欄位，肌群照新版同一套分類：
   彈力帶開肩和反向飛鳥是同一種動作（手臂往兩側打開，主要練後三角），都算肩。 */
const OLD = {
  upper: [['chest', 2, 'compound'], ['chest', 2, 'compound'], ['shoulders', 2, 'isolation'], ['back', 2, 'compound'], ['back', 2, 'compound'], ['arms', 2, 'isolation'], ['arms', 2, 'isolation']],
  lower: [['legs', '2–3', 'compound'], ['legs', '2–3', 'compound'], ['calves', '2–3', 'isolation'], ['legs', '2–3', 'isolation'], ['legs', '2–3', 'isolation'], ['legs', '2–3', 'isolation']],
  home: [['chest', 3, 'compound'], ['back', 3, 'compound'], ['legs', 3, 'compound'], ['legs', 3, 'compound'], ['shoulders', 2, 'compound'], ['shoulders', 2, 'isolation'], ['core', 2, 'isolation']],
};
const oldTpl = (type) => OLD[type].map(([muscle, sets, kind]) => ({ muscle, sets, kind }));
const sets = (type, muscle, tpl = gymData.templates[type]) => focusSets(tpl, [muscle]);

test('D33 預估時間：上半身與居家不比改版前長（同一公式）；腿日 D34 起 +150 秒', () => {
  assert.equal(estimateSeconds(oldTpl('upper'), rules, 'upper'), 2630);
  assert.equal(estimateSeconds(oldTpl('lower'), rules, 'lower'), 2040);
  assert.equal(estimateSeconds(oldTpl('home'), rules, 'home'), 2640);
  for (const type of ['upper', 'home']) {
    const now = estimateSeconds(gymData.templates[type], rules, type), before = estimateSeconds(oldTpl(type), rules, type);
    assert.ok(now <= before, `${type}：${now} 秒 > 改版前 ${before} 秒`);
  }
  assert.equal(estimateSeconds(gymData.templates.upper, rules, 'upper'), 2555);
  /* D34（2026-12-11）：小腿推（孤立，休息 75 秒）換成保加利亞分腿蹲（複合，休息 150 秒）：2 組 × 75 秒＝+150 秒。⚠️ 代理的假設：這次以有效為先。 */
  assert.equal(estimateSeconds(gymData.templates.lower, rules, 'lower'), 2190);
  assert.equal(estimateSeconds(gymData.templates.home, rules, 'home'), 2640);
  assert.equal(estimateSeconds([], rules, 'upper'), 0);
  assert.equal(estimateSeconds(gymData.templates.upper, { rest: rules.rest }, 'upper'), 2555, '沒有 estimate 規則時用預設 40／60 秒');
});

test('D33 肩、背分開算：上半身與居家的肩和背「各自」都比改版前多；讓出的是胸、手臂、核心', () => {
  assert.deepEqual(gymData.focus.map((f) => [f.label, f.muscles]), [['肩', ['shoulders']], ['背', ['back']]]);
  for (const type of ['upper', 'lower', 'home']) for (const e of gymData.templates[type]) assert.ok(['chest', 'back', 'shoulders', 'arms', 'legs', 'calves', 'core'].includes(e.muscle), `${e.id} 缺 muscle`);
  const before = (type, m) => sets(type, m, oldTpl(type));
  /* 上半身：肩 2→5、背 4→5；胸 4→2、手臂 4→2 */
  assert.deepEqual(['shoulders', 'back', 'chest', 'arms'].map((m) => [before('upper', m), sets('upper', m)]), [[2, 5], [4, 5], [4, 2], [4, 2]]);
  /* 居家：肩 4→5、背 3→4；胸 3→2、核心 2→1；腿不動 */
  assert.deepEqual(['shoulders', 'back', 'chest', 'core', 'legs'].map((m) => [before('home', m), sets('home', m)]), [[4, 5], [3, 4], [3, 2], [2, 1], [6, 6]]);
  for (const type of ['upper', 'home']) for (const m of ['shoulders', 'back']) assert.ok(sets(type, m) > before(type, m), `${type} ${m} 沒有增加`);
  /* 一週 2 堂上半身：肩、背各 ≥10 組（改版前肩 4、背 8） */
  assert.ok(2 * sets('upper', 'shoulders') >= 10 && 2 * sets('upper', 'back') >= 10);
  assert.equal(focusSets(gymData.templates.lower, ['shoulders', 'back']), 0, '腿日不動');
  assert.equal(gymData.templates.upper.length, 7);
  assert.ok(!gymData.templates.upper.some((e) => e.id === 'bench-press'), '平板臥推移出課表');
  assert.equal(focusSets(null, ['back']), 0);
});

/* ---------- 腿日換分腿蹲（2026-12-11，D34；runs/leg-split-squat/contract.md） ---------- */
const LUNGE = /分腿蹲|弓箭步|lunge|split-squat/;
test('D34 腿日：小腿推換成保加利亞分腿蹲（複合、練腿）；腿日沒有小腿動作', () => {
  const lower = gymData.templates.lower;
  assert.deepEqual(lower.map((e) => e.id), ['squat', 'rdl', 'bulgarian-split-squat', 'adductor-machine', 'leg-curl', 'leg-extension']);
  assert.equal(lower.filter((e) => e.muscle === 'calves').length, 0);
  assert.ok(!lower.some((e) => /小腿推|提踵|calf/.test(`${e.name} ${e.id}`)));
  const bss = lower[2];
  assert.deepEqual([bss.name, bss.kind, bss.muscle, bss.sets, bss.reps], ['保加利亞分腿蹲', 'compound', 'legs', '2–3', '8–12']);
  assert.match(bss.cue, /每一邊/); assert.match(bss.cue, /兩個啞鈴加起來/);
  assert.match(gymData.changeNotes.lower, /保加利亞分腿蹲/);
  assert.match(gymData.changeNotes.lower, /34→37 分/);
  assert.equal(Math.round(estimateSeconds(lower, rules, 'lower') / 60), 37);
});

test('D34 分腿蹲的備用：≥3 個、都是分腿蹲／弓箭步、sets／reps 照原動作；腿前伸展的備用不再有分腿蹲或弓箭步', () => {
  const alts = gymAlternatives(swaps, 'bulgarian-split-squat');
  assert.deepEqual(alts.map((a) => a.id), ['forward-lunge', 'walking-lunge', 'db-reverse-lunge']);
  for (const a of alts) {
    assert.match(`${a.name} ${a.id}`, LUNGE, `${a.id} 不是同一動作模式`);
    assert.deepEqual([a.kind, a.sets, a.reps], ['compound', '2–3', '8–12'], a.id);
    assert.match(a.cue, /每一邊/, a.id);
  }
  const le = gymAlternatives(swaps, 'leg-extension');
  assert.deepEqual(le.map((a) => a.id), ['single-leg-extension', 'sissy-squat', 'heel-elevated-goblet-squat']);
  for (const a of le) {
    assert.doesNotMatch(`${a.name} ${a.id}`, LUNGE, `${a.id} 會讓同一堂做兩次分腿蹲／弓箭步`);
    assert.deepEqual([a.sets, a.reps], ['2–3', '10–15'], a.id);
  }
  assert.ok(le.every((a) => /大腿前側/.test(a.cue) || a.id === 'single-leg-extension'), '腿前伸展的備用都練大腿前側');
  assert.equal(gymAlternatives(swaps, 'leg-press-calf-press').length, 0, '小腿推的備用表已移除');
  assert.deepEqual(validateSwaps(swaps, gymData, stretchData), []);
});

test('D34 換過分腿蹲的舊紀錄：預填到新的分腿蹲；加重照腿日的 5 kg（兩個啞鈴合計）', () => {
  const prev = { id: 'g0', date: '2026-12-01', label: 'Lower A', type: 'lower', startedAt: '2026-12-01T18:00:00+09:00', finishedAt: '2026-12-01T19:00:00+09:00', exercises: [{ id: 'bulgarian-split-squat', name: '保加利亞分腿蹲', kind: 'compound', sets: [{ weight: 20, reps: 12, done: true }, { weight: 20, reps: 12, done: true }] }] };
  const d = buildDraft('Lower A', gymData, [prev], rules, { id: 'g1', date: '2026-12-11', startedAt: '2026-12-11T18:00:00+09:00' });
  const ex = d.exercises[2];
  assert.equal(ex.id, 'bulgarian-split-squat'); assert.equal(ex.swappedFrom, null);
  assert.deepEqual(ex.sets.map((x) => [x.weight, x.reps, x.done]), [[20, 12, false], [20, 12, false]]);
  assert.match(ex.suggestion, /加 5 kg（25 kg）/);
  /* 換成行走弓箭步：用自己的 id 查紀錄，第一次從頭開始 */
  const w = buildDraft('Lower A', gymData, [prev], rules, { id: 'g2', date: '2026-12-11', startedAt: '2026-12-11T18:00:00+09:00', swaps: { 'bulgarian-split-squat': 'walking-lunge' }, swapsData: swaps });
  assert.equal(w.exercises[2].id, 'walking-lunge'); assert.equal(w.exercises[2].swappedFrom, 'bulgarian-split-squat');
  assert.equal(w.exercises[2].sets.length, 2); assert.equal(w.exercises[2].last, null);
  /* 西斯深蹲沒抱槓片（0 kg）也能照次數進步 */
  const sissy = resolveGymTemplate(gymData.templates.lower[5], { 'leg-extension': 'sissy-squat' }, swaps);
  assert.equal(sissy.id, 'sissy-squat');
  assert.equal(progression(sissy, [{ weight: 0, reps: 11 }, { weight: 0, reps: 12 }], 'lower', rules).reps, 12);
});

test('D33 平板臥推變成上斜臥推的備用：換過去時舊的平板臥推紀錄照樣預填', () => {
  const alt = gymAlternatives(swaps, 'incline-db-press').find((a) => a.id === 'bench-press');
  assert.ok(alt, '上斜臥推的備用有平板臥推');
  const prev = { id: 'g0', date: '2026-11-02', label: 'Upper A', type: 'upper', startedAt: '2026-11-02T18:00:00+09:00', finishedAt: '2026-11-02T19:00:00+09:00', exercises: [{ id: 'bench-press', name: '平板臥推', kind: 'compound', sets: [{ weight: 60, reps: 8, done: true }, { weight: 60, reps: 7, done: true }] }] };
  const d = buildDraft('Upper A', gymData, [prev], rules, { id: 'g1', date: '2026-11-04', startedAt: '2026-11-04T18:00:00+09:00', swaps: { 'incline-db-press': 'bench-press' }, swapsData: swaps });
  assert.equal(d.exercises[0].id, 'bench-press');
  assert.equal(d.exercises[0].swappedFrom, 'incline-db-press');
  assert.equal(d.exercises[0].sets[0].weight, 60);
  assert.match(d.exercises[0].suggestion, /60 kg/);
});

test('D33 舊資料：舊的換動作對應（平板臥推、提踵）不影響新課表，也不算進「已換」數（資料不刪）', () => {
  const old = { 'bench-press': 'dumbbell-bench-press', 'calf-raise': 'seated-calf-raise', 'lateral-raise': 'machine-lateral-raise' };
  const up = buildDraft('Upper A', gymData, [], rules, { id: 'u', date: '2026-12-09', startedAt: '2026-12-09T18:00:00+09:00', swaps: old, swapsData: swaps });
  assert.deepEqual(up.exercises.map((e) => e.id), ['incline-db-press', 'lat-pulldown', 'machine-lateral-raise', 'upper-back-row', 'reverse-fly', 'bicep-curl', 'tricep-extension']);
  assert.equal(up.exercises[2].sets.length, 3, '側平舉的備用也是 3 組');
  const lo = buildDraft('Lower A', gymData, [], rules, { id: 'l', date: '2026-12-09', startedAt: '2026-12-09T18:00:00+09:00', swaps: old, swapsData: swaps });
  assert.equal(lo.exercises[2].id, 'bulgarian-split-squat', 'D34 起腿日第 3 個是分腿蹲');
  /* D34 舊資料：小腿推的換動作對應、把腿前伸展換成分腿蹲／前弓箭步的對應 → 都失效、回到課表原動作（資料不刪） */
  const d34 = { 'leg-press-calf-press': 'tibialis-raise', 'leg-extension': 'bulgarian-split-squat' };
  const lo2 = buildDraft('Lower A', gymData, [], rules, { id: 'l2', date: '2026-12-11', startedAt: '2026-12-11T18:00:00+09:00', swaps: d34, swapsData: swaps });
  assert.deepEqual(lo2.exercises.map((e) => e.id), ['squat', 'rdl', 'bulgarian-split-squat', 'adductor-machine', 'leg-curl', 'leg-extension']);
  assert.equal(new Set(lo2.exercises.map((e) => e.id)).size, 6, '同一堂沒有重複動作');
  assert.deepEqual(cleanSwapMap({ ...d34, 'leg-extension': 'forward-lunge' }, 'gym', swaps), {});
  assert.deepEqual(activeSwapCounts(d34, {}, swaps), { gym: 0, stretch: 0, total: 0 });
  const legacyLower = { id: 'y', date: '2026-12-10', label: 'Lower A', type: 'lower', startedAt: '2026-12-10T18:00:00+09:00', finishedAt: '2026-12-10T19:00:00+09:00', exercises: [{ id: 'squat', name: '深蹲或腿推', kind: 'compound', sets: [{ weight: 80, reps: 8, done: true }] }, { id: 'leg-press-calf-press', name: '腿推機小腿推', kind: 'isolation', sets: [{ weight: 100, reps: 12, done: true }] }] };
  assert.equal(sessionResult(legacyLower, rules).result, 'complete');
  assert.equal(parseV4({ v4: { ...defaultV4(), gym: { sessions: [legacyLower], draft: { ...legacyLower, finishedAt: null } } } }).gym.draft.exercises[1].id, 'leg-press-calf-press');
  assert.deepEqual(cleanSwapMap(old, 'gym', swaps), { 'lateral-raise': 'machine-lateral-raise' });
  assert.deepEqual(activeSwapCounts(old, { 'cat-cow': 'seated-cat-cow', gone: 'x' }, swaps), { gym: 1, stretch: 1, total: 2 });
  assert.deepEqual(activeSwapCounts(null, undefined, swaps), { gym: 0, stretch: 0, total: 0 });
  assert.equal(Object.keys(old).length, 3, '計數不改動原本的對應表');
  /* 進行中的舊課表（有平板臥推、提踵）照樣能完成計分 */
  const legacy = { id: 'x', date: '2026-12-08', label: 'Upper A', type: 'upper', startedAt: '2026-12-08T18:00:00+09:00', finishedAt: '2026-12-08T19:00:00+09:00', exercises: [{ id: 'bench-press', name: '平板臥推', kind: 'compound', sets: [{ weight: 60, reps: 8, done: true }] }, { id: 'calf-raise', name: '提踵', kind: 'isolation', sets: [{ weight: 40, reps: 12, done: true }] }] };
  assert.equal(sessionResult(legacy, rules).result, 'complete');
  const cleaned = parseV4({ v4: { ...defaultV4(), gym: { sessions: [legacy], draft: { ...legacy, finishedAt: null } } } });
  assert.equal(cleaned.gym.sessions[0].exercises[0].id, 'bench-press');
  assert.equal(cleaned.gym.draft.exercises[1].id, 'calf-raise');
});

test('返工 2026-12-09：D33 的 8 個動作都有查證過的 Short（反向飛鳥、腿推機小腿推＋小腿／後三角備用）', () => {
  const byId = new Map(videos.items.map((v) => [v.id, v]));
  /* D34 起小腿推與它的 3 個備用不在課表與備用表，但影片登錄保留（舊課程卡照樣看得到示範）。 */
  const d33 = ['reverse-fly', 'leg-press-calf-press', ...gymAlternatives(swaps, 'reverse-fly').map((a) => a.id), 'tiptoe-farmer-walk', 'tibialis-raise', 'pogo-hop'];
  assert.equal(d33.length, 8);
  /* D34：分腿蹲、它的 3 個備用、腿前伸展的 2 個新備用，都有查證過的 Short（不用 YouTube 搜尋） */
  const d34 = ['bulgarian-split-squat', ...gymAlternatives(swaps, 'bulgarian-split-squat').map((a) => a.id), 'sissy-squat', 'heel-elevated-goblet-squat'];
  assert.equal(d34.length, 6);
  for (const id of [...d33, ...d34]) {
    const v = byId.get(id);
    assert.ok(v, `${id} 沒有 Short`);
    assert.match(v.youtubeId, /^[A-Za-z0-9_-]{11}$/);
    assert.ok(Number.isInteger(v.views) && v.views > 0 && v.shortsStatus === 200 && v.thumbnailStatus === 200, `${id} 查核欄位不完整`);
    assert.ok(Array.isArray(v.queries) && v.queries.length >= 2, `${id} 查詢字少於 2 個`);
    assert.ok(Array.isArray(v.alternates) && v.alternates.length >= 1, `${id} 沒有備選`);
  }
});

test('D33 只用體重的健身房動作（bodyweight: true）：做到頂端時建議換難一點的做法，不寫加幾 kg', () => {
  /* D34 起備用表裡沒有只用體重的健身房動作了（原地彈跳、脛前肌抬起隨小腿推移除）；規則留著，用同樣欄位的動作測。 */
  assert.deepEqual(Object.values(swaps.gym).flat().filter((a) => a.bodyweight === true), []);
  const pogo = { id: 'pogo-hop', name: '原地彈跳', sets: '2–3', reps: '10–15', kind: 'isolation', bodyweight: true, cue: '只用腳踝彈跳。' };
  const top = progression(pogo, [{ weight: 0, reps: 15 }, { weight: 0, reps: 15 }], 'lower', rules);
  assert.equal(top.kind, 'harder');
  assert.doesNotMatch(top.text, /kg/);
  assert.match(top.text, /單腳/);
  const mid = progression(pogo, [{ weight: 0, reps: 11 }, { weight: 0, reps: 12 }], 'lower', rules);
  assert.equal(mid.kind, 'reps'); assert.equal(mid.reps, 12); assert.doesNotMatch(mid.text, /kg/);
  /* 要拿啞鈴的照原本加重量 */
  assert.equal(progression({ ...pogo, bodyweight: false }, [{ weight: 20, reps: 15 }, { weight: 20, reps: 15 }], 'lower', rules).kind, 'weight');
  /* 居家仍是原本的說法（彈力帶握短） */
  assert.match(progression(gymData.templates.home[0], [{ weight: 0, reps: 15 }], 'home', rules).text, /彈力帶握短/);
});

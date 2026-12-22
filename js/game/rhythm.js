/* Daily Ten — 骨盆底肌節奏遊戲（太鼓式，D36；契約 runs/pf-taiko/contract.md）的譜面與計分。不碰 DOM、時鐘、聲音、儲存。
   秒數與次數來自 pfSegments()（data/vitality.json）；這裡不寫任何健康數字。遊戲參數全部在 data/game.json habits.vitality.rhythm。
   對外：rhythmConfig、rhythmChart、phaseAt、createRhythmGame、playRhythm。
   時間單位一律毫秒，從這一輪開始（含預備拍）起算。

   兩種輸入：'don'（咚，紅色鼓面＝收）與 'ka'（咔，藍色鼓邊＝放）。
   音符（chart.notes，照時間排序）：
     head    紅色長條的開頭：按下「咚」並按住。判定範圍比點擊寬（肌肉收縮比手指慢）。
     release 長條結尾的大藍色音符：放開「咚」並打「咔」。打的時候還按著「咚」最多只有「可」。
     breath  放鬆時段的藍色小音符（呼吸拍）：輕打「咔」。
     don／ka 快收：一下「咚」（收）接一下「咔」（放）。
   長條按著的每一拍記一次拍分（tick）：那一拍「咚」是按著的才算；同一條長條只認前 1＋slipsAllowed 次按壓（連點代替按住拿不到）。
   放鬆時段按「咚」（不在紅色音符的判定範圍內），或長條結束後還按著不放＝沒放鬆：連擊歸零、量表倒扣、準確度扣分。
   空打「咔」不罰。
   準確度＝（得到的分數 − 沒放鬆的扣分）÷ 可得的分數；都不含連擊加成。長條的可得分數＝開頭＋每一拍＋結尾，所以越長的長條佔越多。 */
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v, d) => (fin(v) ? v : d);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clamp01 = (v) => clamp(v, 0, 1);
const SEC = 1000;
const EPS = 1e-6;

/* 預設值：只在 data/game.json 缺欄位或壞值時用，讓遊戲照樣能跑（正常情況一律以 game.json 為準）。 */
const DEF = {
  beatsPerSecond: 2, leadSeconds: 4, outroBeats: 2, scrollPxPerSec: 156, hitLinePct: 20,
  tap: [90, 180], holdStart: [250, 500], release: [250, 500],
  points: { good: 100, ok: 50, tick: 50, wrongDon: 100 },
  weights: { don: 1, ka: 1, breath: 0.5, head: 1, release: 2 },
  combo: { every: 10, step: 0.1, maxBonus: 1, cheerEvery: 10 },
  gauge: { fill: 1.3, ok: 0.5, miss: -0.3, tickMiss: -1, wrongDon: -2, clearAt: 0.7, holdClearAt: 0.5 },
  breath: { firstBeat: 2, stepBeats: 2, endGapBeats: 2, pickupEvery: 2, pickupBeats: 0.5 },
  fastKaAt: 0.5, relaxGraceBeats: 2, slipsAllowed: 1,
  songs: [{ id: 'matsuri', label: '祭典' }, { id: 'denon', label: '電音' }]
};

/* 遊戲參數：不合理的組合在這裡夾住。 */
export function rhythmConfig(rules) {
  const r = isObj(rules?.habits?.vitality?.rhythm) ? rules.habits.vitality.rhythm : {};
  const win = (w, [g, o]) => { const good = Math.max(1, num(w?.good, g)); return { good, ok: Math.max(good, num(w?.ok, o)) }; };
  const pos = (v, d) => { const x = num(v, d); return x > 0 ? x : d; };
  const nonNeg = (v, d) => Math.max(0, num(v, d));
  const P = isObj(r.points) ? r.points : {}, W = isObj(r.weights) ? r.weights : {}, C = isObj(r.combo) ? r.combo : {};
  const G = isObj(r.gauge) ? r.gauge : {}, B = isObj(r.breath) ? r.breath : {}, F = isObj(r.fast) ? r.fast : {};
  const good = pos(P.good, DEF.points.good);
  const grades = (Array.isArray(r.grades) ? r.grades : [])
    .filter((g) => isObj(g) && fin(g.min) && typeof g.label === 'string' && g.label)
    .map((g) => ({ min: g.min, label: g.label }))
    .sort((a, b) => b.min - a.min);
  const songs = (Array.isArray(r.songs) ? r.songs : [])
    .filter((s) => isObj(s) && typeof s.id === 'string' && s.id && typeof s.label === 'string' && s.label)
    .map((s) => ({ id: s.id, label: s.label }));
  const stepBeats = pos(B.stepBeats, DEF.breath.stepBeats);
  const kaAt = num(F.kaAt, DEF.fastKaAt);
  return {
    beatsPerSecond: clamp(Math.round(num(r.beatsPerSecond, DEF.beatsPerSecond)), 1, 4),
    leadSeconds: clamp(num(r.leadSeconds, DEF.leadSeconds), 0, 10),
    outroBeats: clamp(num(r.outroBeats, DEF.outroBeats), 0, 16),
    scrollPxPerSec: clamp(num(r.scrollPxPerSec, DEF.scrollPxPerSec), 60, 400),
    hitLinePct: clamp(num(r.hitLinePct, DEF.hitLinePct), 10, 40),
    windowMs: { tap: win(r.windowMs?.tap, DEF.tap), holdStart: win(r.windowMs?.holdStart, DEF.holdStart), release: win(r.windowMs?.release, DEF.release) },
    points: { good, ok: clamp(num(P.ok, DEF.points.ok), 0, good), tick: nonNeg(P.tick, DEF.points.tick), wrongDon: nonNeg(P.wrongDon, DEF.points.wrongDon) },
    weights: Object.fromEntries(Object.keys(DEF.weights).map((k) => [k, pos(W[k], DEF.weights[k])])),
    combo: { every: Math.max(1, Math.round(num(C.every, DEF.combo.every))), step: nonNeg(C.step, DEF.combo.step), maxBonus: nonNeg(C.maxBonus, DEF.combo.maxBonus), cheerEvery: Math.max(1, Math.round(num(C.cheerEvery, DEF.combo.cheerEvery))) },
    gauge: { fill: pos(G.fill, DEF.gauge.fill), ok: clamp01(num(G.ok, DEF.gauge.ok)), miss: Math.min(0, num(G.miss, DEF.gauge.miss)), tickMiss: Math.min(0, num(G.tickMiss, DEF.gauge.tickMiss)), wrongDon: Math.min(0, num(G.wrongDon, DEF.gauge.wrongDon)), clearAt: clamp(num(G.clearAt, DEF.gauge.clearAt), 0.05, 1), holdClearAt: clamp01(num(G.holdClearAt, DEF.gauge.holdClearAt)) },
    breath: { firstBeat: pos(B.firstBeat, DEF.breath.firstBeat), stepBeats, endGapBeats: nonNeg(B.endGapBeats, DEF.breath.endGapBeats), pickupEvery: Math.max(0, Math.round(num(B.pickupEvery, DEF.breath.pickupEvery))), pickupBeats: clamp(num(B.pickupBeats, DEF.breath.pickupBeats), 0, stepBeats) },
    fast: { kaAt: kaAt > 0 && kaAt < 1 ? kaAt : DEF.fastKaAt },
    relaxGraceBeats: Math.max(1, Math.round(num(r.relaxGraceBeats, DEF.relaxGraceBeats))),
    slipsAllowed: Math.max(0, Math.round(num(r.slipsAllowed, DEF.slipsAllowed))),
    grades: grades.length ? grades : [{ min: 0, label: 'C' }],
    songs: songs.length ? songs : DEF.songs.map((s) => ({ ...s }))
  };
}

/* 譜面：預備拍之後照 segs 的順序排。回 { lead, total, beat, spans, notes, holds, possible }。
   spans＝每一段 { kind:'lead'|'hold'|'relax'|'fast', t0, t1, rep, of }；holds＝每條長條 { t0, t1, head, release, ticks:[拍點時間] }。 */
export function rhythmChart(segs, cfg) {
  const beat = SEC / cfg.beatsPerSecond;
  const lead = Math.round(num(cfg.leadSeconds, 0) * SEC);
  const W = cfg.weights, B = cfg.breath;
  const list = (Array.isArray(segs) ? segs : []).filter((s) => isObj(s) && fin(s.seconds) && s.seconds > 0 && ['hold', 'relax', 'fast'].includes(s.kind));
  const spans = [], notes = [], holds = [];
  if (lead > 0 && list.length) spans.push({ kind: 'lead', t0: 0, t1: lead });
  let t = list.length ? lead : 0;
  list.forEach((s) => {
    const t1 = t + Math.round(s.seconds * SEC);
    spans.push({ kind: s.kind, t0: t, t1, rep: s.rep, of: s.of });
    if (s.kind === 'hold') {
      const ticks = [];
      for (let k = 1; t + k * beat < t1 - EPS; k++) ticks.push(t + k * beat);
      holds.push({ t0: t, t1, head: notes.length, release: notes.length + 1, ticks });
      notes.push({ type: 'head', color: 'don', t, t1, weight: W.head, hold: holds.length - 1, rep: s.rep, of: s.of });
      notes.push({ type: 'release', color: 'ka', t: t1, big: true, weight: W.release, hold: holds.length - 1, rep: s.rep, of: s.of });
    } else if (s.kind === 'relax') {
      const last = t1 - B.endGapBeats * beat;
      for (let n = 0; ; n++) {
        const tt = t + (B.firstBeat + n * B.stepBeats) * beat;
        if (tt > last + EPS) break;
        if (B.pickupEvery > 0 && (n + 1) % B.pickupEvery === 0 && B.pickupBeats > 0 && B.pickupBeats < B.stepBeats) notes.push({ type: 'breath', color: 'ka', t: tt - B.pickupBeats * beat, pickup: true, weight: W.breath });
        notes.push({ type: 'breath', color: 'ka', t: tt, weight: W.breath });
      }
    } else {
      notes.push({ type: 'don', color: 'don', t, weight: W.don, rep: s.rep, of: s.of });
      notes.push({ type: 'ka', color: 'ka', t: t + Math.round(cfg.fast.kaAt * (t1 - t)), weight: W.ka, rep: s.rep, of: s.of });
    }
    t = t1;
  });
  const possible = notes.reduce((a, n) => a + cfg.points.good * n.weight, 0) + holds.reduce((a, h) => a + h.ticks.length * cfg.points.tick, 0);
  return { lead: list.length ? lead : 0, total: t, beat, spans, notes, holds, possible };
}

/* 這個時間點在譜面的哪一段。回 { kind, t0, t1, index }；超出範圍回 null。 */
export function phaseAt(chart, t) {
  const spans = chart?.spans || [];
  for (let i = 0; i < spans.length; i++) if (t >= spans[i].t0 && t < spans[i].t1) return { ...spans[i], index: i };
  return null;
}

/* 一輪遊戲。press／release／advance 都回「這次呼叫產生的事件」（給畫面與聲音用）：
     { type:'judge', i, label:'good'|'ok'|'miss', note, d, combo, held }   音符定案（d＝按下時間 − 音符時間；過期的沒有 d）
     { type:'tick', hit, hold, combo }                                     長條的一拍
     { type:'wrong', why:'press'|'hold', t }                               沒放鬆
     { type:'cheer', combo }                                               連擊到了整數關卡
     { type:'empty', kind }                                                空打
   呼叫順序要照時間（t 不能往回走）。同一個 kind 可以多指同時按；「咚」只要還有一指按著就算按著。 */
export function createRhythmGame(chart, cfg) {
  const notes = chart.notes, P = cfg.points, G = cfg.gauge;
  const judged = notes.map(() => null);
  const winOf = (n) => (n.type === 'head' ? cfg.windowMs.holdStart : n.type === 'release' ? cfg.windowMs.release : cfg.windowMs.tap);
  const timeline = [];
  notes.forEach((n, i) => timeline.push({ t: n.t + winOf(n).ok, k: 0, i }));
  chart.holds.forEach((h, hi) => h.ticks.forEach((T) => timeline.push({ t: T, k: 1, h: hi })));
  for (const s of chart.spans) {
    if (s.kind !== 'relax') continue;
    for (let k = cfg.relaxGraceBeats; s.t0 + k * chart.beat < s.t1 - cfg.windowMs.holdStart.ok - EPS; k++) timeline.push({ t: s.t0 + k * chart.beat, k: 2 });
  }
  timeline.sort((a, b) => a.t - b.t || a.k - b.k);
  const tickTotal = chart.holds.reduce((a, h) => a + h.ticks.length, 0);
  const unit = chart.possible > 0 ? G.fill / chart.possible : 0;
  const presses = []; // 「咚」按著的區間 { down, up }（up 是 null＝還按著）
  const down = { don: 0, ka: 0 };
  const counts = { good: 0, ok: 0, miss: 0 };
  let ptr = 0, firstOpen = 0, score = 0, earned = 0, penalty = 0, combo = 0, maxCombo = 0, gauge = 0, ticksHit = 0, wrong = 0, last = 0, out = [];

  const addGauge = (d) => { gauge = clamp01(gauge + d * unit); };
  const mult = () => 1 + Math.min(cfg.combo.maxBonus, Math.floor(combo / cfg.combo.every) * cfg.combo.step);
  function hit(base) {
    combo += 1;
    if (combo > maxCombo) maxCombo = combo;
    earned += base;
    score += Math.round(base * mult());
    if (combo % cfg.combo.cheerEvery === 0) out.push({ type: 'cheer', combo });
  }
  function judge(i, label, d, held) {
    const n = notes[i], full = P.good * n.weight;
    judged[i] = label;
    counts[label] += 1;
    if (label === 'good') { hit(full); addGauge(full); }
    else if (label === 'ok') { hit(P.ok * n.weight); addGauge(full * G.ok); }
    else { combo = 0; addGauge(full * G.miss); }
    out.push({ type: 'judge', i, label, note: n, d, combo, held: !!held });
    while (firstOpen < notes.length && judged[firstOpen]) firstOpen += 1;
  }
  function violation(t, why) {
    wrong += 1; combo = 0; penalty += P.wrongDon;
    addGauge(P.wrongDon * G.wrongDon);
    out.push({ type: 'wrong', why, t });
  }
  /* T 這一刻「咚」是不是按著：回那一次按壓的索引，沒有回 -1 */
  function covering(T) {
    for (let i = presses.length - 1; i >= 0; i--) {
      const p = presses[i];
      if (p.down <= T) return p.up == null || p.up > T ? i : -1;
    }
    return -1;
  }
  function tick(h, T) {
    const idx = covering(T);
    let ok = idx >= 0;
    if (ok) {
      let rank = 0;
      for (let j = 0; j < idx; j++) if (presses[j].up > h.t0) rank += 1;
      ok = rank <= cfg.slipsAllowed;
    }
    if (ok) { ticksHit += 1; hit(P.tick); addGauge(P.tick); } else { combo = 0; addGauge(P.tick * G.tickMiss); }
    out.push({ type: 'tick', hit: ok, hold: chart.holds.indexOf(h), combo });
  }
  function run(t, inclusive) {
    while (ptr < timeline.length && (timeline[ptr].t < t || (inclusive && timeline[ptr].t <= t))) {
      const e = timeline[ptr++];
      if (e.k === 0) { if (!judged[e.i]) judge(e.i, 'miss'); }
      else if (e.k === 1) tick(chart.holds[e.h], e.t);
      else if (covering(e.t) >= 0) violation(e.t, 'hold');
    }
    if (t > last) last = t;
  }
  function find(kind, t) {
    for (let i = firstOpen; i < notes.length; i++) {
      const n = notes[i];
      if (n.t - t > cfg.windowMs.holdStart.ok + cfg.windowMs.release.ok) break;
      if (judged[i] || n.color !== kind) continue;
      if (Math.abs(t - n.t) <= winOf(n).ok) return i;
    }
    return -1;
  }
  const flush = () => { const e = out; out = []; return e; };
  const at = (t) => (fin(t) ? Math.max(t, last) : last);

  return {
    chart,
    press(kind, time) {
      if (kind !== 'don' && kind !== 'ka') return [];
      const t = at(time);
      run(t, false);
      down[kind] += 1;
      if (kind === 'don' && down.don === 1) presses.push({ down: t, up: null });
      const i = find(kind, t);
      if (i >= 0) {
        const n = notes[i], d = t - n.t, held = n.type === 'release' && down.don > 0;
        judge(i, Math.abs(d) <= winOf(n).good && !held ? 'good' : 'ok', d, held);
      } else if (kind === 'don' && phaseAt(chart, t)?.kind === 'relax') violation(t, 'press');
      else out.push({ type: 'empty', kind });
      return flush();
    },
    release(kind, time) {
      if (kind !== 'don' && kind !== 'ka') return [];
      const t = at(time);
      run(t, false);
      if (down[kind] > 0) down[kind] -= 1;
      if (kind === 'don' && down.don === 0) { const p = presses[presses.length - 1]; if (p && p.up == null) p.up = t; }
      return flush();
    },
    /* 全部手指放開（暫停、切走時用） */
    releaseAll(time) {
      const t = at(time);
      run(t, false);
      down.ka = 0;
      if (down.don > 0) { down.don = 0; const p = presses[presses.length - 1]; if (p && p.up == null) p.up = t; }
      return flush();
    },
    advance(time) { run(at(time), false); return flush(); },
    /* 整輪結束：還沒定案的全部結算 */
    finish() { run(Infinity, true); return flush(); },
    get donDown() { return down.don > 0; },
    get kaDown() { return down.ka > 0; },
    judgedAt(i) { return judged[i]; },
    /* t 這一刻正在進行的長條（還沒到結尾）：回索引，沒有回 -1 */
    holdAt(t) { return chart.holds.findIndex((h) => t >= h.t0 && t < h.t1); },
    summary() {
      const accuracy = chart.possible > 0 ? Math.round(clamp01((earned - penalty) / chart.possible) * 100) : 0;
      const grade = (cfg.grades.find((g) => accuracy >= g.min) || cfg.grades[cfg.grades.length - 1]).label;
      /* 過關要兩個條件：量表過線，而且長條的拍按住了 holdClearAt 以上（這是收緊的練習，沒按住不算過關） */
      const held = tickTotal > 0 ? ticksHit / tickTotal : 1, heldEnough = held >= G.holdClearAt - EPS;
      return { score, accuracy, grade, counts: { ...counts }, notes: notes.length, combo, maxCombo, gauge, clear: gauge >= G.clearAt - EPS && heldEnough, heldEnough, wrong, ticks: { hit: ticksHit, total: tickTotal }, multiplier: mult() };
    }
  };
}

/* 把一串輸入照時間跑完，回總結（測試與模擬用）。inputs＝[{ t, kind:'don'|'ka', type:'down'|'up' }]，不必先排序。 */
export function playRhythm(chart, cfg, inputs) {
  const g = createRhythmGame(chart, cfg);
  const list = (Array.isArray(inputs) ? inputs : []).filter((e) => isObj(e) && fin(e.t)).map((e, i) => ({ ...e, i })).sort((a, b) => a.t - b.t || a.i - b.i);
  const events = [];
  for (const e of list) events.push(...(e.type === 'up' ? g.release(e.kind, e.t) : g.press(e.kind, e.t)));
  events.push(...g.finish());
  return { ...g.summary(), events };
}

/* Daily Ten — 骨盆底肌節奏遊戲的譜面與計分（D35，契約 runs/pf-rhythm/contract.md）。純函式：不碰 DOM、時間、聲音、儲存。
   秒數與次數來自 pfSegments()（data/vitality.json）；這裡不寫任何健康數字。遊戲參數在 data/game.json habits.vitality.rhythm。
   對外：rhythmConfig、rhythmChart、phaseAt、noteDeadline、restDeadline、scoreNote、rhythmSummary。
   時間單位一律毫秒，從這一輪開始（含預備拍）起算。按壓紀錄 presses＝[{ down, up }]，up 是 null＝還按著。 */
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v, d) => (fin(v) ? v : d);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const SEC = 1000;

/* 遊戲參數：缺欄位或壞值時用保守的預設（讓遊戲照樣能跑）。不合理的組合也在這裡夾住。 */
export function rhythmConfig(rules) {
  const r = isObj(rules?.habits?.vitality?.rhythm) ? rules.habits.vitality.rhythm : {};
  const win = (w, p, g) => {
    const perfect = Math.max(1, num(w?.perfect, p));
    return { perfect, good: Math.max(perfect, num(w?.good, g)) };
  };
  const W = isObj(r.weights) ? r.weights : {};
  let ws = Math.max(0, num(W.start, 0.3)), wc = Math.max(0, num(W.cover, 0.5)), wr = Math.max(0, num(W.release, 0.2));
  const sum = ws + wc + wr;
  if (sum <= 0) { ws = 0.3; wc = 0.5; wr = 0.2; } else { ws /= sum; wc /= sum; wr /= sum; }
  const grades = (Array.isArray(r.grades) ? r.grades : [])
    .filter((g) => isObj(g) && fin(g.min) && typeof g.label === 'string' && g.label)
    .map((g) => ({ min: g.min, label: g.label }))
    .sort((a, b) => b.min - a.min);
  return {
    beatsPerSecond: Math.max(1, Math.min(4, Math.round(num(r.beatsPerSecond, 2)))),
    leadSeconds: Math.max(0, Math.min(10, num(r.leadSeconds, 4))),
    slow: win(r.windowMs?.slow, 350, 800),
    fast: win(r.windowMs?.fast, 160, 380),
    weights: { start: ws, cover: wc, release: wr },
    goodScore: clamp01(num(r.goodScore, 0.6)),
    perfectAt: clamp01(num(r.perfectAt, 0.9)),
    goodAt: clamp01(num(r.goodAt, 0.55)),
    slipsAllowed: Math.max(0, Math.round(num(r.slipsAllowed, 1))),
    grades: grades.length ? grades : [{ min: 0, label: 'C' }]
  };
}

/* 譜面：預備拍之後，照 segs 的順序排。hold＝一條長音符（按住到結束）；fast＝一個點（點 1 下）。
   relax 沒有音符，但記在前一條長音符的 rest＝{ t0, t1 }：放鬆時段按著會扣那一條的分數。 */
export function rhythmChart(segs, cfg) {
  const lead = Math.round(num(cfg?.leadSeconds, 0) * SEC);
  const notes = [], spans = [];
  let t = lead;
  if (lead > 0) spans.push({ kind: 'lead', t0: 0, t1: lead });
  for (const s of Array.isArray(segs) ? segs : []) {
    if (!isObj(s) || !fin(s.seconds) || s.seconds <= 0) continue;
    const t1 = t + Math.round(s.seconds * SEC);
    spans.push({ kind: s.kind, t0: t, t1, rep: s.rep, of: s.of });
    if (s.kind === 'hold') notes.push({ type: 'hold', t0: t, t1, rep: s.rep, of: s.of });
    else if (s.kind === 'fast') notes.push({ type: 'tap', t0: t, t1, rep: s.rep, of: s.of });
    else if (s.kind === 'relax') { const last = notes[notes.length - 1]; if (last && last.type === 'hold' && last.t1 === t) last.rest = { t0: t, t1 }; }
    t = t1;
  }
  return { lead, total: t, notes, spans };
}

/* 這個時間點在譜面的哪一段。回 { kind, t0, t1, index }；超出範圍回 null。 */
export function phaseAt(chart, t) {
  const spans = chart?.spans || [];
  for (let i = 0; i < spans.length; i++) if (t >= spans[i].t0 && t < spans[i].t1) return { ...spans[i], index: i };
  return null;
}

/* 一個音符什麼時候可以定案：長音符要等放開的判定範圍過完；點要等判定範圍過完。 */
export function noteDeadline(note, cfg) {
  return note.type === 'hold' ? note.t1 + cfg.slow.good : note.t0 + cfg.fast.good;
}

/* 長音符後面的放鬆時段什麼時候可以結算（下一個音符的判定範圍開始之前）；沒有放鬆時段回 null */
export function restDeadline(note, cfg) {
  return note.type === 'hold' && note.rest ? note.rest.t1 - cfg.slow.good : null;
}

const timing = (err, w, cfg) => (err <= w.perfect ? 1 : err <= w.good ? cfg.goodScore : 0);
const label = (score, cfg) => (score >= cfg.perfectAt ? 'perfect' : score >= cfg.goodAt ? 'good' : 'miss');
const upOf = (p, now) => (p.up == null ? now : p.up);

/* 單一音符的分數（0–1）。now＝評分當下的時間，用來處理還沒放開的按壓；now 還沒到的時段不算。
   長音符：按下（離開頭多近）＋撐住（按著的時間佔多少）＋放開（離結尾多近）三項加權，再乘上「放鬆」。
           從上一段一路按過來沒放開 → 按下那一項 0 分。
           中途放開再按回去：容許 slipsAllowed 次（手滑）；超過的每一次都讓「撐住」那一項再打折（連點不算撐住）。
           放鬆：後面的放鬆時段裡按著的時間佔多少，就扣掉多少（整段按著＝這一條 0 分）。放鬆是訓練的一半。
   點：離拍點最近的那一次按下；同一拍點了 n 次，分數除以 n（每下只點 1 次）。 */
export function scoreNote(note, presses, cfg, now) {
  const list = (Array.isArray(presses) ? presses : []).filter((p) => isObj(p) && fin(p.down));
  const at = fin(now) ? now : Infinity;
  if (note.type === 'tap') {
    const half = Math.max(1, (note.t1 - note.t0) / 2);
    let best = Infinity, n = 0;
    for (const p of list) {
      best = Math.min(best, Math.abs(p.down - note.t0));
      if (p.down >= note.t0 - half && p.down < note.t0 + half) n += 1;
    }
    const start = timing(best, cfg.fast, cfg);
    const score = start / Math.max(1, n);
    return { type: 'tap', score, label: label(score, cfg), parts: { start, presses: n } };
  }
  const W = cfg.slow, dur = Math.max(1, note.t1 - note.t0);
  const first = list.find((p) => p.down >= note.t0 - W.good && p.down < note.t1);
  const carried = list.some((p) => p.down < note.t0 - W.good && upOf(p, at) > note.t0);
  const start = carried || !first ? 0 : timing(Math.abs(first.down - note.t0), W, cfg);
  let held = 0, lastUp = null, n = 0;
  for (const p of list) {
    const up = upOf(p, at);
    const a = Math.max(p.down, note.t0), b = Math.min(up, note.t1);
    if (b > a) { held += b - a; lastUp = up; n += 1; }
  }
  const extra = Math.max(0, n - 1 - cfg.slipsAllowed);
  const cover = clamp01(held / dur) / (1 + extra);
  const release = lastUp == null ? 0 : timing(Math.abs(lastUp - note.t1), W, cfg);
  let rest = 1;
  if (note.rest) {
    const a = note.t1 + W.good, b = note.rest.t1 - W.good;
    if (b > a) {
      let pressed = 0;
      for (const p of list) { const x = Math.max(p.down, a), y = Math.min(upOf(p, at), b, at); if (y > x) pressed += y - x; }
      rest = 1 - clamp01(pressed / (b - a));
    }
  }
  const w = cfg.weights;
  const score = clamp01(w.start * start + w.cover * cover + w.release * release) * rest;
  return { type: 'hold', score, label: label(score, cfg), parts: { start, cover, release, rest } };
}

/* 一輪的總結。results＝每個音符的 scoreNote 結果（照順序；還沒定案的不放進來）。
   accuracy＝平均分數（0–100 的整數）；combo＝目前連續沒漏的數；maxCombo＝最多連續幾個。 */
export function rhythmSummary(results, cfg) {
  const list = (Array.isArray(results) ? results : []).filter((r) => isObj(r) && fin(r.score));
  const counts = { perfect: 0, good: 0, miss: 0 };
  let sum = 0, combo = 0, maxCombo = 0;
  for (const r of list) {
    sum += r.score;
    counts[r.label] = (counts[r.label] || 0) + 1;
    combo = r.label === 'miss' ? 0 : combo + 1;
    if (combo > maxCombo) maxCombo = combo;
  }
  const accuracy = list.length ? Math.round((sum / list.length) * 100) : 0;
  const grade = (cfg.grades.find((g) => accuracy >= g.min) || cfg.grades[cfg.grades.length - 1]).label;
  return { notes: list.length, accuracy, counts, combo, maxCombo, grade };
}

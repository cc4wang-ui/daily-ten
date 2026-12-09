/* Daily Ten — 健身房規則（純函式）：課表模板、下一次課、上次數字預填、雙重漸進建議、休息秒數、預估時間、肩背組數。
   模板在 data/gym.json；A＝B（不發明差異）。進階規則：全部正式組都做到次數範圍頂端才加最小增量，否則先加次數。
   換動作（2026-11-08）：data/swaps.json 是備用表；v4.gym.swaps 是 {原動作 id: 備用 id}。
   buildDraft 會先把課表動作換成備用（js/game/swap.js 的 resolveGymTemplate），再依備用動作查上次紀錄與漸進建議；
   課表進行中換動作時，畫面層用 buildExercise 重建單一動作（同樣的邏輯）。 */
import { resolveGymTemplate } from './swap.js';

export function setCount(tplSets) {
  if (Number.isInteger(tplSets)) return Math.max(1, Math.min(10, tplSets));
  const m = typeof tplSets === 'string' ? /^(\d{1,2})\s*[–-]\s*(\d{1,2})$/.exec(tplSets.trim()) : null;
  return m ? Math.max(1, Number(m[1])) : 2;
}
export function repRange(reps) {
  const m = typeof reps === 'string' ? /^(\d{1,3})\s*[–-]\s*(\d{1,3})$/.exec(reps.trim()) : null;
  return m ? { min: Number(m[1]), max: Number(m[2]) } : { min: 6, max: 10 };
}
export function templateFor(label, gymData) {
  if (gymData.homeLabel && label === gymData.homeLabel && gymData.templates.home) return { label, type: 'home', exercises: gymData.templates.home };
  const seq = gymData.sequence;
  const idx = seq.indexOf(label);
  const type = idx >= 0 && idx % 2 === 1 ? 'lower' : 'upper';
  return { label: idx >= 0 ? label : seq[0], type, exercises: gymData.templates[type] };
}
/* 最近一次同動作的組數（任一課）。回 [{weight,reps}] 或 null */
export function lastSetsFor(sessions, exerciseId) {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i];
    const ex = (s.exercises || []).find((e) => e.id === exerciseId);
    if (!ex) continue;
    const done = (ex.sets || []).filter((st) => st.done && (st.weight > 0 || st.reps > 0));
    if (done.length) return done.map((st) => ({ weight: st.weight || 0, reps: st.reps }));
  }
  return null;
}
/* 漸進建議：所有上次組數都做到頂端 → 建議加最小增量；否則建議加次數（一次只建議一種改變） */
export function progression(tpl, lastSets, type, rules) {
  const r = repRange(tpl.reps);
  /* 居家全身與健身房裡只用體重的備用動作（data/swaps.json bodyweight: true，例：原地彈跳）：不加重量，只看次數。 */
  if (type === 'home' || (tpl && tpl.bodyweight === true)) {
    if (!lastSets || !lastSets.length) return { kind: 'start', text: `第一次：每組做到 ${r.min}–${r.max} 下之間，留 1–2 下餘力。` };
    const lo = Math.min(...lastSets.map((s) => s.reps));
    const harder = type === 'home' ? '放慢、頂端停 1 秒、彈力帶握短' : '放慢、頂端停 1 秒，或改單腳';
    if (lastSets.every((s) => s.reps >= r.max)) return { kind: 'harder', text: `上次全部做到 ${r.max} 下：這次換難一點的做法（${harder}），次數回到 ${r.min}。`, weight: 0, reps: r.min };
    return { kind: 'reps', text: `每組比上次多 1 下（目標 ${Math.min(lo + 1, r.max)}）。`, weight: 0, reps: Math.min(lo + 1, r.max) };
  }
  if (!lastSets || !lastSets.length) return { kind: 'start', text: '第一次：選一個能做到次數範圍下限、還留 1–2 下餘力的重量。' };
  const allTop = lastSets.every((s) => s.reps >= r.max);
  const w = Math.max(...lastSets.map((s) => s.weight));
  if (allTop) {
    const inc = type === 'lower' ? rules.progression.lowerIncrementKg : rules.progression.upperIncrementKg;
    return { kind: 'weight', text: `上次全部做到 ${r.max} 下：這次加 ${inc} kg（${w + inc} kg），次數回到 ${r.min}。`, weight: w + inc, reps: r.min };
  }
  const minReps = Math.min(...lastSets.map((s) => s.reps));
  return { kind: 'reps', text: `重量不變（${w} kg），每組比上次多 1 下（目標 ${Math.min(minReps + 1, r.max)}）。`, weight: w, reps: Math.min(minReps + 1, r.max) };
}
/* 開新課：每個動作預填上次的重量與次數（未勾選）。opts.swaps／opts.swapsData 有給時，先換成備用動作再建。 */
export function buildExercise(tpl, sessions, type, rules) {
  const last = lastSetsFor(sessions, tpl.id);
  const n = Math.max(setCount(tpl.sets), last ? last.length : 0);
  const sug = progression(tpl, last, type, rules);
  const sets = Array.from({ length: Math.min(n, 10) }, (_, i) => {
    const prev = last ? last[Math.min(i, last.length - 1)] : null;
    /* 居家全身第一次沒有上次紀錄：預填次數範圍下限，直接按勾也不會記成 0 下（只有次數一欄，1 次點擊就要有合理的數字）。 */
    return { weight: prev ? prev.weight : 0, reps: prev ? prev.reps : (type === 'home' ? repRange(tpl.reps).min : 0), done: false };
  });
  return { id: tpl.id, name: tpl.name, kind: tpl.kind, reps: tpl.reps, cue: tpl.cue, alt: tpl.alt || null, swappedFrom: tpl.swappedFrom || null, suggestion: sug.text, last: last || null, sets };
}
export function buildDraft(label, gymData, sessions, rules, { id, date, startedAt, swaps = null, swapsData = null }) {
  const t = templateFor(label, gymData);
  const exercises = t.exercises.map((tpl) => buildExercise(resolveGymTemplate(tpl, swaps, swapsData) || tpl, sessions, t.type, rules));
  return { id, date, label: t.label, type: t.type, startedAt, finishedAt: null, exercises };
}
export function restSeconds(kind, rules, type) {
  if (type === 'home') return kind === 'isolation' ? (rules.rest.homeIsolationSec || rules.rest.isolationSec) : (rules.rest.homeCompoundSec || rules.rest.compoundSec);
  return kind === 'isolation' ? rules.rest.isolationSec : rules.rest.compoundSec;
}
/* 課表預估時間（秒，不含熱身）：每組（做的時間＋該組休息）＋每個動作的準備時間。規則在 data/game.json estimate。
   只拿來比較改版前後、在課表卡顯示「約 N 分」；不是計時器。exercises 用換過動作後的清單（備用動作的 kind 可能不同）。 */
export function estimateSeconds(exercises, rules, type) {
  const est = (rules && rules.estimate) || {};
  const work = Number.isFinite(est.workSecPerSet) ? est.workSecPerSet : 40;
  const setup = Number.isFinite(est.setupSecPerExercise) ? est.setupSecPerExercise : 60;
  let sec = 0;
  for (const e of Array.isArray(exercises) ? exercises : []) sec += setCount(e.sets) * (work + restSeconds(e.kind, rules, type)) + setup;
  return sec;
}
/* 指定肌群的正式組數（例：肩背）。muscle 寫在 data/gym.json 的課表動作；備用動作同肌群，所以用原課表算。 */
export function focusSets(exercises, muscles) {
  const want = new Set(Array.isArray(muscles) ? muscles : []);
  return (Array.isArray(exercises) ? exercises : []).reduce((n, e) => n + (e && want.has(e.muscle) ? setCount(e.sets) : 0), 0);
}
/* 完成的總次數（居家全身不記重量，用它取代訓練量）。 */
export function repsOf(session) {
  let n = 0;
  for (const ex of session?.exercises || []) for (const s of ex.sets || []) if (s.done) n += (s.reps || 0);
  return n;
}
export function volumeOf(session) {
  let v = 0;
  for (const ex of session.exercises || []) for (const s of ex.sets || []) if (s.done) v += (s.weight || 0) * (s.reps || 0);
  return Math.round(v);
}
export function fmtDuration(startIso, endIso) {
  const a = Date.parse(startIso), b = Date.parse(endIso);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return '';
  const m = Math.round((b - a) / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分`;
}

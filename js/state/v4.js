/* Daily Ten — v4 資料命名空間（redo-v1）。localStorage key 不變（daily-ten-state，容器仍是 v3；store／migrate／backup 原樣保留，
   不認得的欄位會原樣保留與匯入）。新版的三個習慣全部放在 state.v4：
   state.v4 = {
     version: 1,
     settings: { identity, gymDays: [1,2,4,5]（0=日…6=六，Cross 自選一週 4 天）, sound: true },
     gym: { sessions: [ { id, date, label, startedAt, finishedAt, exercises: [ { id, name, kind, sets: [ { weight, reps, done } ] } ] } ],
            draft: null | 進行中的課（同 session 形狀，finishedAt null）,
            swaps: { 原動作 id: 備用 id }（換動作，2026-11-08；刪掉一項＝換回原動作）,
            pick: 選填｜使用者指定的下一課標籤（上半身／腿日切換，2026-11-23；沒選就沒有這個欄位，完成一次課後刪掉）,
            place: 選填｜'home'＝現在練居家全身（自重＋彈力帶，2026-11-30；沒有這個欄位＝健身房。切回健身房就刪掉） },
     stretch: { log: [ { date, variant: 'full'|'short', at: ISO, seconds } ],
                swaps: { 原項目 id: 備用 id }（換動作，2026-11-08；備用沿用原項目的秒數） },
     explore: { current: null | { taskId, weekStart, pickedAt }, log: [ { date, taskId, title, category, interest: 1–5|null, note, at } ], skipped: [taskId] },
     pauses: [ { from, to, kind } ],
     nutrition: { meals: { 'YYYY-MM-DD'（遊戲日）: [餐 id] }（營養工具卡，2026-11-19；別天的打勾不算＝隔天自動重置）,
                  weights: [ { date（遊戲日）, kg, at: ISO } ]（一天一筆，重記覆蓋）,
                  entries: { 'YYYY-MM-DD'（遊戲日）: [ { id, at: ISO, slot: 餐 id|null, name(1–40), kcal: 整數 1–5000,
                             proteinG|fatG: 整數 0–500|null, carbG: 整數 0–1000|null, source: 'photo'|'manual' } ] }
                           （實際吃的，2026-11-20 D30；每天最多 20 筆；只存文字與數字，照片不進 state） }
                 （舊資料沒有 nutrition 或 entries → fillMissing 補空值，只改記憶體；容器版本不升）,
     vitality: { enabled: false, showOnHome: true, showSs: true（活力訓練，2026-12-05；預設關閉。契約 runs/vitality-training/contract.md）,
                 safety: null | { passedAt: ISO, pelvicFlag: boolean }（pelvicFlag＝只鎖骨盆底肌與停－動）,
                 baseline: null | { age: 整數 18–99, startDate: 'YYYY-MM-DD' },
                 measures: [ { date, ehs: 整數 1–4|null, ejSec: 整數 1–7200|null, waistCm: 40–200|null, weightKg: 20–400|null, at: ISO } ]（一天一筆，重記覆蓋，依日期排序）,
                 days: { 'YYYY-MM-DD'（遊戲日）: { pf: 整數 0–10, aerobicMin: 整數 0–300, aerobicKind: 'steady'|'interval'|null, pfBest?: 整數 1–100（選填，D35：當天節奏遊戲最佳準確度） } },
                 ss: { stage: 1–5, sessions: [ { id, date, stage: 1–5, stops: 整數 0–50, seconds: 整數 0–7200, at: ISO } ] }（讀取時最多帶出最後 2000 筆）,
                 quiz: { 章 id: { correct: 整數, total: 整數, at: ISO } } }
               （舊資料沒有 vitality → fillMissing 補預設值，只改記憶體；容器版本不升）,
     seen: { level, perfectDay, perfectWeek, achievements: [ids] }
   }
   第一次載入（state.v4 不存在）時由 ensureV4 建立，並把舊 Phase 0／1 的紀錄搬進來（冪等：只在 v4 不存在時做）：
     phase1.gymSets[{date,label,exercise,sets[{weight,reps}]}] → 依 date+label 合併成完整課（全部組數視為完成）；
     phase0.stretch{date: 'full'|'short'} → stretch.log；phase0.exploreTries[{date,taskId}] → explore.log（interest null）。
   parseV4(state) 回傳清理過的乾淨副本給引擎（壞資料過濾、不丟例外）。 */
import { isValidDateStr, isoLocal, isIsoWithOffset } from './time.js';

export const V4_VERSION = 1;
export const DEFAULT_IDENTITY = '我是獨立、自律、持續成長的人。';
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

export function defaultV4() {
  return {
    version: V4_VERSION,
    settings: { identity: DEFAULT_IDENTITY, gymDays: [1, 2, 4, 5], sound: true },
    gym: { sessions: [], draft: null, swaps: {} },
    stretch: { log: [], swaps: {} },
    explore: { current: null, log: [], skipped: [] },
    pauses: [],
    nutrition: { meals: {}, weights: [], entries: {} },
    vitality: defaultVitality(),
    seen: { level: null, perfectDay: null, perfectWeek: null, achievements: [] }
  };
}

export function defaultVitality() {
  return { enabled: false, showOnHome: true, showSs: true, safety: null, baseline: null, measures: [], days: {}, ss: { stage: 1, sessions: [] }, quiz: {} };
}

/* 從舊 Phase 0／1 搬資料；回傳搬了幾筆（給交付報告） */
export function migrateLegacy(state, v4) {
  const moved = { gym: 0, stretch: 0, explore: 0 };
  const p1 = isObj(state?.phase1) ? state.phase1 : {};
  if (Array.isArray(p1.gymSets)) {
    const groups = new Map();
    for (const e of p1.gymSets) {
      if (!isObj(e) || !isValidDateStr(e.date) || typeof e.exercise !== 'string') continue;
      const key = `${e.date}|${str(e.label, 20) || 'Upper A'}`;
      if (!groups.has(key)) groups.set(key, { id: `legacy-${key.replace('|', '-').replace(/\s/g, '')}`, date: e.date, label: str(e.label, 20) || 'Upper A', startedAt: null, finishedAt: `${e.date}T12:00:00+09:00`, exercises: [], legacy: true });
      const sets = (Array.isArray(e.sets) ? e.sets : []).filter((s) => isObj(s) && fin(s.weight) && Number.isInteger(s.reps) && s.reps > 0).map((s) => ({ weight: s.weight, reps: s.reps, done: true }));
      if (!sets.length) continue;
      groups.get(key).exercises.push({ id: legacyExerciseId(e.exercise), name: e.exercise, kind: 'compound', sets });
    }
    for (const g of groups.values()) if (g.exercises.length) { v4.gym.sessions.push(g); moved.gym += 1; }
  }
  const p0 = isObj(state?.phase0) ? state.phase0 : {};
  if (isObj(p0.stretch)) {
    for (const [d, v] of Object.entries(p0.stretch)) {
      if (!isValidDateStr(d) || (v !== 'full' && v !== 'short')) continue;
      v4.stretch.log.push({ date: d, variant: v, at: `${d}T08:00:00+09:00`, seconds: v === 'full' ? 900 : 300, legacy: true });
      moved.stretch += 1;
    }
  }
  if (Array.isArray(p0.exploreTries)) {
    for (const e of p0.exploreTries) {
      if (!isObj(e) || !isValidDateStr(e.date) || typeof e.taskId !== 'string') continue;
      v4.explore.log.push({ date: e.date, taskId: e.taskId, title: str(e.title, 60) || e.taskId, category: '', interest: null, note: '', at: `${e.date}T12:00:00+09:00`, legacy: true });
      moved.explore += 1;
    }
  }
  return moved;
}
const LEGACY_IDS = { '上斜臥推': 'incline-db-press', '平板臥推': 'bench-press', '側平舉': 'lateral-raise', '滑輪下拉': 'lat-pulldown', '上背划船（手肘外展）': 'upper-back-row', '二頭彎舉': 'bicep-curl', '三頭伸展': 'tricep-extension', '深蹲或腿推': 'squat', '羅馬尼亞硬舉（髖鉸鏈）': 'rdl', '提踵': 'calf-raise', '內收肌器械': 'adductor-machine', '腿後彎舉': 'leg-curl', '腿前伸展': 'leg-extension' };
function legacyExerciseId(name) { return LEGACY_IDS[name] || `legacy-${name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}`; }

/* 確保 state.v4 存在（只改記憶體；呼叫端決定要不要 saveState）。回傳 {v4, created, moved} */
export function ensureV4(state) {
  if (!isObj(state)) return { v4: defaultV4(), created: true, moved: null };
  if (isObj(state.v4) && isObj(state.v4.gym) && isObj(state.v4.stretch) && isObj(state.v4.explore)) {
    fillMissing(state.v4);
    return { v4: state.v4, created: false, moved: null };
  }
  const v4 = defaultV4();
  const moved = migrateLegacy(state, v4);
  state.v4 = v4;
  return { v4, created: true, moved };
}
function fillMissing(v4) {
  const d = defaultV4();
  if (!isObj(v4.settings)) v4.settings = d.settings;
  if (!Array.isArray(v4.settings.gymDays)) v4.settings.gymDays = d.settings.gymDays;
  if (typeof v4.settings.identity !== 'string') v4.settings.identity = d.settings.identity;
  if (!Array.isArray(v4.gym.sessions)) v4.gym.sessions = [];
  if (!('draft' in v4.gym)) v4.gym.draft = null;
  if (!isObj(v4.gym.swaps)) v4.gym.swaps = {};
  if (!Array.isArray(v4.stretch.log)) v4.stretch.log = [];
  if (!isObj(v4.stretch.swaps)) v4.stretch.swaps = {};
  if (!Array.isArray(v4.explore.log)) v4.explore.log = [];
  if (!Array.isArray(v4.explore.skipped)) v4.explore.skipped = [];
  if (!('current' in v4.explore)) v4.explore.current = null;
  if (!Array.isArray(v4.pauses)) v4.pauses = [];
  if (!isObj(v4.nutrition)) v4.nutrition = d.nutrition;
  if (!isObj(v4.nutrition.meals)) v4.nutrition.meals = {};
  if (!Array.isArray(v4.nutrition.weights)) v4.nutrition.weights = [];
  if (!isObj(v4.nutrition.entries)) v4.nutrition.entries = {};
  if (!isObj(v4.seen)) v4.seen = d.seen;
  if (!Array.isArray(v4.seen.achievements)) v4.seen.achievements = [];
  fillVitality(v4);
}
/* 活力訓練的補缺（寫入函式只需要這一段，不依賴 v4 其他欄位） */
function fillVitality(v4) {
  const d = defaultVitality();
  if (!isObj(v4.vitality)) v4.vitality = d;
  const vit = v4.vitality;
  for (const k of ['enabled', 'showOnHome', 'showSs']) if (typeof vit[k] !== 'boolean') vit[k] = d[k];
  if (!('safety' in vit)) vit.safety = null;
  if (!('baseline' in vit)) vit.baseline = null;
  if (!Array.isArray(vit.measures)) vit.measures = [];
  if (!isObj(vit.days)) vit.days = {};
  if (!isObj(vit.ss)) vit.ss = d.ss;
  if (!Array.isArray(vit.ss.sessions)) vit.ss.sessions = [];
  if (!('stage' in vit.ss)) vit.ss.stage = 1;
  if (!isObj(vit.quiz)) vit.quiz = {};
}

/* ---------- 清理後的副本（引擎用） ---------- */
export function cleanSession(s) {
  if (!isObj(s) || !isValidDateStr(s.date)) return null;
  const exercises = (Array.isArray(s.exercises) ? s.exercises : []).map((ex) => {
    if (!isObj(ex) || typeof ex.id !== 'string') return null;
    const sets = (Array.isArray(ex.sets) ? ex.sets : []).map((st) => (isObj(st) ? { weight: fin(st.weight) && st.weight >= 0 ? st.weight : 0, reps: Number.isInteger(st.reps) && st.reps >= 0 ? st.reps : 0, done: st.done === true } : null)).filter(Boolean).slice(0, 10);
    return { id: ex.id, name: str(ex.name, 40) || ex.id, kind: ex.kind === 'isolation' ? 'isolation' : 'compound', sets };
  }).filter(Boolean).slice(0, 20);
  const finishedAt = isIsoWithOffset(s.finishedAt) ? s.finishedAt : null;
  // draft 的進行中休息（2026-11-08 修復）：只保留給未完成的草稿，期限與總秒數
  // 須為合法數字；完成的課不帶 rest（finish() 也會先刪掉）。
  const rest = !finishedAt && isObj(s.rest) && Number.isFinite(s.rest.deadline) && Number.isInteger(s.rest.total) && s.rest.total > 0 ? { deadline: s.rest.deadline, total: s.rest.total } : null;
  return { id: str(s.id, 80) || `${s.date}-${str(s.label, 20)}`, date: s.date, label: str(s.label, 20) || 'Upper A', startedAt: isIsoWithOffset(s.startedAt) ? s.startedAt : null, finishedAt, exercises, ...(rest ? { rest } : {}) };
}
const GYM_SEQUENCE = ['Upper A', 'Lower A', 'Upper B', 'Lower B'];
export function parseV4(state) {
  const raw = isObj(state?.v4) ? state.v4 : defaultV4();
  const d = defaultV4();
  const settings = isObj(raw.settings) ? raw.settings : d.settings;
  const gymDays = Array.isArray(settings.gymDays) ? [...new Set(settings.gymDays.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : d.settings.gymDays;
  const sessions = (Array.isArray(raw.gym?.sessions) ? raw.gym.sessions : []).map(cleanSession).filter((s) => s && s.finishedAt !== null).slice(-5000);
  const stretchLog = (Array.isArray(raw.stretch?.log) ? raw.stretch.log : []).filter((e) => isObj(e) && isValidDateStr(e.date) && (e.variant === 'full' || e.variant === 'short')).map((e) => ({ date: e.date, variant: e.variant, at: typeof e.at === 'string' ? e.at : null, seconds: fin(e.seconds) ? e.seconds : 0 }));
  const exploreLog = (Array.isArray(raw.explore?.log) ? raw.explore.log : []).filter((e) => isObj(e) && isValidDateStr(e.date) && typeof e.taskId === 'string').map((e) => ({ date: e.date, taskId: e.taskId, title: str(e.title, 60), category: str(e.category, 20), interest: Number.isInteger(e.interest) && e.interest >= 1 && e.interest <= 5 ? e.interest : null, note: str(e.note, 500), at: typeof e.at === 'string' ? e.at : null }));
  const pauses = (Array.isArray(raw.pauses) ? raw.pauses : []).filter((p) => isObj(p) && isValidDateStr(p.from) && isValidDateStr(p.to) && p.from <= p.to).map((p) => ({ from: p.from, to: p.to, kind: str(p.kind, 20) || 'rest' }));
  const current = isObj(raw.explore?.current) && typeof raw.explore.current.taskId === 'string' ? { taskId: raw.explore.current.taskId, weekStart: isValidDateStr(raw.explore.current.weekStart) ? raw.explore.current.weekStart : null } : null;
  const seen = isObj(raw.seen) ? raw.seen : d.seen;
  return {
    settings: { identity: str(settings.identity, 80) || d.settings.identity, gymDays, sound: settings.sound !== false },
    gym: { sessions, draft: isObj(raw.gym?.draft) ? cleanSession(raw.gym.draft) : null, sequence: GYM_SEQUENCE, pick: GYM_SEQUENCE.includes(raw.gym?.pick) ? raw.gym.pick : null, place: raw.gym?.place === 'home' ? 'home' : null },
    stretch: { log: stretchLog },
    explore: { current, log: exploreLog, skipped: Array.isArray(raw.explore?.skipped) ? raw.explore.skipped.filter((x) => typeof x === 'string') : [] },
    pauses,
    nutrition: parseNutrition(raw.nutrition),
    vitality: parseVitality(raw.vitality),
    seen: { level: Number.isInteger(seen.level) ? seen.level : null, perfectDay: isValidDateStr(seen.perfectDay) ? seen.perfectDay : null, perfectWeek: isValidDateStr(seen.perfectWeek) ? seen.perfectWeek : null, achievements: Array.isArray(seen.achievements) ? seen.achievements.filter((x) => typeof x === 'string') : [] }
  };
}

/* 營養：壞資料過濾、不丟例外。體重只收 20–400 kg 的有限數字（畫面再依 data/nutrition.json 的範圍把關）；同一天取最後一筆；依日期排序。
   entries（實際吃的）：日期不是真實的 YYYY-MM-DD → 整天丟掉；每筆要有 id、名稱（去空白後 1–40 字，太長截斷）、kcal（四捨五入後 1–5000）才留；
   三大營養素不是數字或超出範圍 → null（不猜）；slot 不是字串 → null；source 不是 'photo' 就當 'manual'；at 不是含 offset 的 ISO → null；
   同一天 id 重複只留第一筆；每天最多留前 20 筆；不認得的欄位（例如圖片）一律不帶出。 */
export const ENTRY_LIMITS = Object.freeze({ perDay: 20, nameMax: 40, kcal: [1, 5000], proteinG: [0, 500], fatG: [0, 500], carbG: [0, 1000] });
const entryName = (v) => (typeof v === 'string' ? [...v.trim()].slice(0, ENTRY_LIMITS.nameMax).join('').trim() : '');
const entryKcal = (v) => { const n = fin(v) ? Math.round(v) : NaN; return n >= ENTRY_LIMITS.kcal[0] && n <= ENTRY_LIMITS.kcal[1] ? n : null; };
const entryMacro = (v, [min, max]) => { const n = fin(v) ? Math.round(v) : NaN; return n >= min && n <= max ? n : null; };
const entrySlot = (v) => (typeof v === 'string' && v.length > 0 && v.length <= 40 ? v : null);
function cleanEntry(e) {
  if (!isObj(e) || typeof e.id !== 'string' || !e.id || e.id.length > 40) return null;
  const name = entryName(e.name);
  const kcal = entryKcal(e.kcal);
  if (!name || kcal === null) return null;
  return { id: e.id, at: isIsoWithOffset(e.at) ? e.at : null, slot: entrySlot(e.slot), name, kcal, proteinG: entryMacro(e.proteinG, ENTRY_LIMITS.proteinG), fatG: entryMacro(e.fatG, ENTRY_LIMITS.fatG), carbG: entryMacro(e.carbG, ENTRY_LIMITS.carbG), source: e.source === 'photo' ? 'photo' : 'manual' };
}
export function parseNutrition(raw) {
  const meals = {};
  if (isObj(raw?.meals)) {
    for (const [d, ids] of Object.entries(raw.meals)) {
      if (!isValidDateStr(d) || !Array.isArray(ids)) continue;
      const clean = [...new Set(ids.filter((x) => typeof x === 'string' && x.length > 0 && x.length <= 40))].slice(0, 20);
      if (clean.length) meals[d] = clean;
    }
  }
  const byDate = new Map();
  for (const w of Array.isArray(raw?.weights) ? raw.weights : []) {
    if (!isObj(w) || !isValidDateStr(w.date) || !fin(w.kg) || w.kg < 20 || w.kg > 400) continue;
    byDate.set(w.date, { date: w.date, kg: w.kg, at: typeof w.at === 'string' ? w.at : null });
  }
  const weights = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-5000);
  const entries = {};
  if (isObj(raw?.entries)) {
    for (const [d, list] of Object.entries(raw.entries)) {
      if (!isValidDateStr(d) || !Array.isArray(list)) continue;
      const seen = new Set();
      const clean = [];
      for (const e of list) {
        if (clean.length >= ENTRY_LIMITS.perDay) break;
        const c = cleanEntry(e);
        if (!c || seen.has(c.id)) continue;
        seen.add(c.id);
        clean.push(c);
      }
      if (clean.length) entries[d] = clean;
    }
  }
  return { meals, weights, entries };
}

/* 活力訓練：壞資料過濾、不丟例外；不改動傳入資料。範圍只有契約列的那些（VITALITY_LIMITS）。
   開關：enabled 只有 true 才算開；showOnHome／showSs 只有 false 才算關。
   safety：passedAt 不是含 offset 的 ISO，或 pelvicFlag 不是布林 → null（保守：重做安全檢查，不猜成「沒有骨盆問題」）。
   baseline：age 或 startDate 任一不合格 → 整個 null。
   measures：日期不是真實的 YYYY-MM-DD → 丟掉；各欄不合格 → null（不猜、不四捨五入）；四欄都是 null → 丟掉；同一天取最後一筆；依日期排序。
   days：日期不對 → 丟掉；pf／aerobicMin 不合格 → 0；aerobicMin 是 0 → aerobicKind null；三欄都是 0／null → 不帶出。
         pfBest（選填，D35）：當天節奏遊戲的最佳準確度，1–100 的整數；pf 是 0 或值不合格 → 不帶這個鍵。
   ss：stage 不合格 → 1；sessions 任一欄不合格 → 整筆丟掉（at 例外：不合格 → null）；id 重複只留第一筆；最多帶出最後 2000 筆。
   quiz：章 id 要是 1–40 字的字串；correct／total 要是整數且 0 ≤ correct ≤ total、1 ≤ total ≤ 100，否則丟掉。
   不認得的欄位一律不帶出。 */
export const VITALITY_LIMITS = Object.freeze({ age: [18, 99], ehs: [1, 4], ejSec: [1, 7200], waistCm: [40, 200], weightKg: [20, 400], pf: [0, 10], pfBest: [1, 100], aerobicMin: [0, 300], stage: [1, 5], stops: [0, 50], seconds: [0, 7200], maxSessions: 2000, maxMeasures: 5000, quizTotal: [1, 100], idMax: 80, chapterIdMax: 40 });
const VL = VITALITY_LIMITS;
const intIn = (v, [min, max]) => Number.isInteger(v) && v >= min && v <= max;
const numIn = (v, [min, max]) => fin(v) && v >= min && v <= max;
const aerobicKind = (v) => (v === 'steady' || v === 'interval' ? v : null);
const chapterIdOk = (v) => typeof v === 'string' && v.length > 0 && v.length <= VL.chapterIdMax && v !== '__proto__';
function cleanMeasure(m) {
  if (!isObj(m) || !isValidDateStr(m.date)) return null;
  const out = { date: m.date, ehs: intIn(m.ehs, VL.ehs) ? m.ehs : null, ejSec: intIn(m.ejSec, VL.ejSec) ? m.ejSec : null, waistCm: numIn(m.waistCm, VL.waistCm) ? m.waistCm : null, weightKg: numIn(m.weightKg, VL.weightKg) ? m.weightKg : null, at: isIsoWithOffset(m.at) ? m.at : null };
  return out.ehs === null && out.ejSec === null && out.waistCm === null && out.weightKg === null ? null : out;
}
function cleanVitalityDay(d) {
  const aerobicMin = isObj(d) && intIn(d.aerobicMin, VL.aerobicMin) ? d.aerobicMin : 0;
  const out = { pf: isObj(d) && intIn(d.pf, VL.pf) ? d.pf : 0, aerobicMin, aerobicKind: aerobicMin > 0 ? aerobicKind(d.aerobicKind) : null };
  if (out.pf > 0 && intIn(d.pfBest, VL.pfBest)) out.pfBest = d.pfBest; // 選填（D35 節奏遊戲）：有做組數才帶；沒有或壞值就不帶這個鍵
  return out;
}
function cleanSs(s) {
  if (!isObj(s) || typeof s.id !== 'string' || !s.id || s.id.length > VL.idMax || !isValidDateStr(s.date)) return null;
  if (!intIn(s.stage, VL.stage) || !intIn(s.stops, VL.stops) || !intIn(s.seconds, VL.seconds)) return null;
  return { id: s.id, date: s.date, stage: s.stage, stops: s.stops, seconds: s.seconds, at: isIsoWithOffset(s.at) ? s.at : null };
}
function cleanQuiz(q) {
  if (!isObj(q) || !intIn(q.total, VL.quizTotal) || !intIn(q.correct, [0, q.total])) return null;
  return { correct: q.correct, total: q.total, at: isIsoWithOffset(q.at) ? q.at : null };
}
export function parseVitality(raw) {
  const r = isObj(raw) ? raw : {};
  const safety = isObj(r.safety) && isIsoWithOffset(r.safety.passedAt) && typeof r.safety.pelvicFlag === 'boolean' ? { passedAt: r.safety.passedAt, pelvicFlag: r.safety.pelvicFlag } : null;
  const baseline = isObj(r.baseline) && intIn(r.baseline.age, VL.age) && isValidDateStr(r.baseline.startDate) ? { age: r.baseline.age, startDate: r.baseline.startDate } : null;
  const byDate = new Map();
  for (const m of Array.isArray(r.measures) ? r.measures : []) {
    const c = cleanMeasure(m);
    if (c) byDate.set(c.date, c);
  }
  const measures = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-VL.maxMeasures);
  const days = {};
  if (isObj(r.days)) {
    for (const [date, d] of Object.entries(r.days)) {
      if (!isValidDateStr(date)) continue;
      const c = cleanVitalityDay(d);
      if (c.pf > 0 || c.aerobicMin > 0) days[date] = c;
    }
  }
  const seenIds = new Set();
  const sessions = [];
  for (const s of Array.isArray(r.ss?.sessions) ? r.ss.sessions : []) {
    const c = cleanSs(s);
    if (!c || seenIds.has(c.id)) continue;
    seenIds.add(c.id);
    sessions.push(c);
  }
  const quiz = {};
  if (isObj(r.quiz)) {
    for (const [id, q] of Object.entries(r.quiz)) {
      const c = chapterIdOk(id) ? cleanQuiz(q) : null;
      if (c) quiz[id] = c;
    }
  }
  return { enabled: r.enabled === true, showOnHome: r.showOnHome !== false, showSs: r.showSs !== false, safety, baseline, measures, days,
    ss: { stage: intIn(r.ss?.stage, VL.stage) ? r.ss.stage : 1, sessions: sessions.slice(-VL.maxSessions) }, quiz };
}

/* ---------- 寫入（只改記憶體中的 state.v4；呼叫端 saveState） ---------- */
/* 活力訓練的寫入：不合格的輸入一律不寫（state 逐字不變），回 false／null。範圍＝VITALITY_LIMITS；整數欄位不四捨五入（給小數就是不合格）。 */
const when = (now) => (now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date());
/* 開關：只收布林；有任何一個給了不是布林的值 → 全部不寫、回 false；三個都沒給 → false */
export function setVitalityFlags(v4, opts) {
  const { enabled, showOnHome, showSs } = isObj(opts) ? opts : {};
  const given = Object.entries({ enabled, showOnHome, showSs }).filter(([, v]) => v !== undefined);
  if (!isObj(v4) || !given.length || given.some(([, v]) => typeof v !== 'boolean')) return false;
  fillVitality(v4);
  for (const [k, v] of given) v4.vitality[k] = v;
  return true;
}
/* 安全檢查：passed=false → safety=null（回 true）；passed=true 時 pelvicFlag 必須是布林（不猜） */
export function setVitalitySafety(v4, opts) {
  const { passed, pelvicFlag, now } = isObj(opts) ? opts : {};
  if (!isObj(v4) || typeof passed !== 'boolean' || (passed && typeof pelvicFlag !== 'boolean')) return false;
  fillVitality(v4);
  v4.vitality.safety = passed ? { passedAt: isoLocal(when(now)), pelvicFlag } : null;
  return true;
}
export function setVitalityBaseline(v4, opts) {
  const { age, startDate } = isObj(opts) ? opts : {};
  if (!isObj(v4) || !intIn(age, VL.age) || !isValidDateStr(startDate)) return false;
  fillVitality(v4);
  v4.vitality.baseline = { age, startDate };
  return true;
}
/* 量測：一天一筆，重記整筆覆蓋；回傳寫入的那筆（副本）。沒給或 null 的欄位存 null；
   有給但不合格（超出範圍、型別不對、ehs／ejSec 不是整數）、日期不對、四欄都是 null → 回 null、不寫 */
export function upsertVitalityMeasure(v4, opts) {
  const { date, ehs = null, ejSec = null, waistCm = null, weightKg = null, now } = isObj(opts) ? opts : {};
  if (!isObj(v4) || !isValidDateStr(date)) return null;
  const ok = (v, range, check) => v === null || check(v, range);
  if (!ok(ehs, VL.ehs, intIn) || !ok(ejSec, VL.ejSec, intIn) || !ok(waistCm, VL.waistCm, numIn) || !ok(weightKg, VL.weightKg, numIn)) return null;
  if (ehs === null && ejSec === null && waistCm === null && weightKg === null) return null;
  fillVitality(v4);
  const entry = { date, ehs, ejSec, waistCm, weightKg, at: isoLocal(when(now)) };
  v4.vitality.measures = v4.vitality.measures.filter((m) => !(isObj(m) && m.date === date));
  v4.vitality.measures.push(entry);
  v4.vitality.measures.sort((a, b) => (String(a?.date) < String(b?.date) ? -1 : 1));
  return { ...entry };
}
/* 量測：刪掉那一天，回傳是否刪到 */
export function removeVitalityMeasure(v4, date) {
  if (!isObj(v4) || typeof date !== 'string') return false;
  fillVitality(v4);
  const rest = v4.vitality.measures.filter((m) => !(isObj(m) && m.date === date));
  if (rest.length === v4.vitality.measures.length) return false;
  v4.vitality.measures = rest;
  return true;
}
function writeVitalityDay(v4, date, patch) {
  fillVitality(v4);
  const next = { ...cleanVitalityDay(v4.vitality.days[date]), ...patch };
  if (!(next.pf > 0)) delete next.pfBest;
  if (next.pf > 0 || next.aerobicMin > 0) v4.vitality.days[date] = next; else delete v4.vitality.days[date];
  return true;
}
/* 骨盆底肌：設定當天做完的組數（0–10 的整數；0＝清掉）。當天沒有任何紀錄時拿掉那個日期 */
export function setVitalityPf(v4, date, n) {
  if (!isObj(v4) || !isValidDateStr(date) || !intIn(n, VL.pf)) return false;
  return writeVitalityDay(v4, date, { pf: n });
}
/* 骨盆底肌節奏遊戲：設定當天的最佳準確度（1–100 的整數；0＝清掉）。當天還沒有組數 → 不寫、回 false */
export function setVitalityPfBest(v4, date, pct) {
  if (!isObj(v4) || !isValidDateStr(date) || !(pct === 0 || intIn(pct, VL.pfBest))) return false;
  fillVitality(v4);
  const day = cleanVitalityDay(v4.vitality.days[date]);
  if (!(day.pf > 0)) return false;
  if (pct === 0) delete day.pfBest; else day.pfBest = pct;
  v4.vitality.days[date] = day;
  return true;
}
/* 有氧：設定當天的分鐘數（0–300 的整數）與種類。minutes=0 → 清掉（kind 不看）；minutes>0 時 kind 要是 'steady'｜'interval'｜null（沒給＝null） */
export function setVitalityAerobic(v4, date, opts) {
  const { minutes, kind = null } = isObj(opts) ? opts : {};
  if (!isObj(v4) || !isValidDateStr(date) || !intIn(minutes, VL.aerobicMin)) return false;
  if (minutes === 0) return writeVitalityDay(v4, date, { aerobicMin: 0, aerobicKind: null });
  if (kind !== null && aerobicKind(kind) === null) return false;
  return writeVitalityDay(v4, date, { aerobicMin: minutes, aerobicKind: kind });
}
/* 停－動：加一筆，回傳 id（`ss-{時間 base36}-{序號}`，同一個 now 連加也不重複；可決定性測試）。不合格 → 回 null、不寫。
   不改 ss.stage（由 setVitalitySsStage 決定）。這裡不刪舊紀錄；超過 2000 筆時 parseVitality 只帶出最後 2000 筆 */
export function addVitalitySs(v4, opts) {
  const { date, stage, stops, seconds, now } = isObj(opts) ? opts : {};
  if (!isObj(v4) || !isValidDateStr(date) || !intIn(stage, VL.stage) || !intIn(stops, VL.stops) || !intIn(seconds, VL.seconds)) return null;
  fillVitality(v4);
  const list = v4.vitality.ss.sessions;
  const ids = new Set(list.filter(isObj).map((s) => s.id));
  const base = `ss-${when(now).getTime().toString(36)}`;
  let n = 0;
  let id = `${base}-${n}`;
  while (ids.has(id)) { n += 1; id = `${base}-${n}`; }
  list.push({ id, date, stage, stops, seconds, at: isoLocal(when(now)) });
  return id;
}
/* 停－動：刪一筆，回傳是否刪到 */
export function removeVitalitySs(v4, id) {
  if (!isObj(v4) || typeof id !== 'string' || !id) return false;
  fillVitality(v4);
  const rest = v4.vitality.ss.sessions.filter((s) => !(isObj(s) && s.id === id));
  if (rest.length === v4.vitality.ss.sessions.length) return false;
  v4.vitality.ss.sessions = rest;
  return true;
}
export function setVitalitySsStage(v4, n) {
  if (!isObj(v4) || !intIn(n, VL.stage)) return false;
  fillVitality(v4);
  v4.vitality.ss.stage = n;
  return true;
}
/* 小測驗：記這一章的結果（每章一筆，重考覆蓋）。已經有全對的紀錄時，較差的結果不覆蓋（保留第一次全對與它的時間；仍回 true） */
export function setVitalityQuiz(v4, chapterId, opts) {
  const { correct, total, now } = isObj(opts) ? opts : {};
  if (!isObj(v4) || !chapterIdOk(chapterId) || !intIn(total, VL.quizTotal) || !intIn(correct, [0, total])) return false;
  fillVitality(v4);
  const prev = Object.hasOwn(v4.vitality.quiz, chapterId) ? cleanQuiz(v4.vitality.quiz[chapterId]) : null;
  if (prev && prev.correct === prev.total) return true;
  v4.vitality.quiz[chapterId] = { correct, total, at: isoLocal(when(now)) };
  return true;
}
/* 營養打勾：1 次點擊切換；回傳切換後是否已打勾 */
export function toggleMeal(v4, date, mealId) {
  fillMissing(v4);
  const list = Array.isArray(v4.nutrition.meals[date]) ? v4.nutrition.meals[date] : [];
  const on = !list.includes(mealId);
  const next = on ? [...list, mealId] : list.filter((x) => x !== mealId);
  if (next.length) v4.nutrition.meals[date] = next; else delete v4.nutrition.meals[date];
  return on;
}
/* 實際吃的：加一筆，回傳 id；不合格（日期不對、名稱去空白後是空的、kcal 四捨五入後不在 1–5000、當天已滿 20 筆）→ 回 null，什麼都不寫。
   數字四捨五入成整數；三大營養素不是數字或超出範圍 → null。slot 有值時，同時把該餐在 meals[date] 的打勾拿掉（避免重複計算）。
   當天原本的清單若有壞項目（不是物件、沒有 id）會順手清掉；合格與否仍由 parseNutrition 把關。 */
export function addEntry(v4, { date, slot = null, name, kcal, proteinG = null, fatG = null, carbG = null, source = 'manual', now = new Date() } = {}) {
  fillMissing(v4);
  const cleanName = entryName(name);
  const cleanKcal = entryKcal(kcal);
  if (!isValidDateStr(date) || !cleanName || cleanKcal === null) return null;
  const day = (Array.isArray(v4.nutrition.entries[date]) ? v4.nutrition.entries[date] : []).filter((e) => isObj(e) && typeof e.id === 'string');
  if (day.length >= ENTRY_LIMITS.perDay) return null;
  const ids = new Set(day.map((e) => e.id));
  const base = `e-${now.getTime().toString(36)}`;
  let n = day.length;
  let id = `${base}-${n}`;
  while (ids.has(id)) { n += 1; id = `${base}-${n}`; }
  const cleanSlot = entrySlot(slot);
  day.push({ id, at: isoLocal(now), slot: cleanSlot, name: cleanName, kcal: cleanKcal, proteinG: entryMacro(proteinG, ENTRY_LIMITS.proteinG), fatG: entryMacro(fatG, ENTRY_LIMITS.fatG), carbG: entryMacro(carbG, ENTRY_LIMITS.carbG), source: source === 'photo' ? 'photo' : 'manual' });
  v4.nutrition.entries[date] = day;
  if (cleanSlot !== null && Array.isArray(v4.nutrition.meals[date])) {
    const rest = v4.nutrition.meals[date].filter((x) => x !== cleanSlot);
    if (rest.length) v4.nutrition.meals[date] = rest; else delete v4.nutrition.meals[date];
  }
  return id;
}
/* 實際吃的：刪一筆，回傳是否刪到（不會把打勾加回去；當天刪光就拿掉那個日期） */
export function removeEntry(v4, date, id) {
  fillMissing(v4);
  const day = v4.nutrition.entries[date];
  if (!Array.isArray(day) || typeof id !== 'string') return false;
  const rest = day.filter((e) => !(isObj(e) && e.id === id));
  if (rest.length === day.length) return false;
  if (rest.length) v4.nutrition.entries[date] = rest; else delete v4.nutrition.entries[date];
  return true;
}
/* 體重：一天一筆，重記覆蓋；kg 為 null 時刪掉當天那筆 */
export function setWeight(v4, { date, kg, now = new Date() }) {
  fillMissing(v4);
  v4.nutrition.weights = v4.nutrition.weights.filter((w) => !(isObj(w) && w.date === date));
  if (fin(kg)) { v4.nutrition.weights.push({ date, kg, at: isoLocal(now) }); v4.nutrition.weights.sort((a, b) => (String(a?.date) < String(b?.date) ? -1 : 1)); }
}
export function logStretch(v4, { date, variant, now = new Date(), seconds = 0 }) {
  const idx = v4.stretch.log.findIndex((e) => e && e.date === date);
  const entry = { date, variant, at: isoLocal(now), seconds };
  if (idx >= 0) {
    const prev = v4.stretch.log[idx];
    if (prev.variant === 'full' && variant === 'short') return prev; // 已有完整版就不降級
    v4.stretch.log[idx] = entry;
  } else v4.stretch.log.push(entry);
  return entry;
}
export function removeStretch(v4, date) {
  const idx = v4.stretch.log.findIndex((e) => e && e.date === date);
  if (idx >= 0) v4.stretch.log.splice(idx, 1);
}
export function addGymSession(v4, session) { v4.gym.sessions.push(session); v4.gym.draft = null; }
export function removeGymSession(v4, id) { v4.gym.sessions = v4.gym.sessions.filter((s) => s && s.id !== id); }
export function logExplore(v4, entry) { v4.explore.log.push(entry); v4.explore.current = null; }
export function removeExplore(v4, at) { v4.explore.log = v4.explore.log.filter((e) => e && e.at !== at); }
export function newId(prefix, now = new Date()) { return `${prefix}-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 6)}`; }

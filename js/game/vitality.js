/* Daily Ten — 活力訓練引擎（2026-12-05，契約 runs/vitality-training/contract.md）。
   純函式、決定性：不讀時鐘（today 由呼叫端傳入遊戲日字串）、不碰 DOM／localStorage／網路、不改動輸入。
   健康數字全部來自 data/vitality.json（data）；XP 來自 data/game.json 的 habits.vitality（rules）。這個檔不寫任何健康數字。
   輸入 vit 的形狀見 js/state/v4.js 的 parseV4(state).vitality；vit 是 undefined／null 時當成未開啟。
   對外：vitalityWeek、hrZones、planForWeek、pfSegments、aerobicSegments、vitalityToday、ssAdvice、weeklySeries、gradeQuiz、vitalityXpEvents */
import { dayNumber, dayNumberToStr } from '../state/time.js';

const DAYS_PER_WEEK = 7; // 曆法常數，不是健康數字
const SEC_PER_MIN = 60;
const MAX_SERIES_WEEKS = 520; // 壞日期的防呆上限，不是健康數字
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const arr = (v) => (Array.isArray(v) ? v : []);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rangeText = (r, unit = '') => (!isObj(r) ? '' : r.max == null ? `至少 ${r.min}${unit}` : r.min === r.max ? `${r.min}${unit}` : `${r.min}–${r.max}${unit}`);
const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const round1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

/* 週次：開始日當天起算第 0 週，每 7 天加 1；還沒到開始日（或日期無效）回 null。 */
export function vitalityWeek(startDate, today) {
  const a = dayNumber(String(startDate ?? '')), b = dayNumber(String(today ?? ''));
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  return Math.floor((b - a) / DAYS_PER_WEEK);
}

/* 心率：最大心率＝公式基數 − 年齡；各百分比四捨五入到整數。年齡無效回 null。 */
export function hrZones(age, data) {
  const base = num(data?.hr?.formulaBase, NaN);
  if (!Number.isFinite(base) || !Number.isInteger(age) || age <= 0 || age >= base) return null;
  const max = base - age;
  const out = { max };
  for (const [key, pct] of Object.entries(data.hr.pct || {})) out[key] = Math.round((max * num(pct)) / 100);
  return out;
}

/* 找出涵蓋這一週的列；超過最後一列（例：第 24 週以後）沿用最後一列。 */
function rowFor(rows, week) {
  const list = arr(rows);
  if (!Number.isInteger(week) || week < 0 || !list.length) return null;
  const hit = list.find((r) => week >= r.from && (r.to == null || week <= r.to));
  if (hit) return hit;
  const last = list[list.length - 1];
  return week > num(last.to, Infinity) ? last : null;
}

/* 當週處方。past＝已超過整合執行表的最後一週（沿用最後一列）。 */
export function planForWeek(week, data) {
  const w = Number.isInteger(week) && week >= 0 ? week : null;
  if (w == null) return { week: null, label: '', focus: '', notes: [], record: '', ssHint: null, past: false, aerobic: null, pf: null, resist: null };
  const rows = arr(data?.weeks?.rows);
  const row = rowFor(rows, w);
  const lastTo = rows.length ? rows[rows.length - 1].to : null;
  const past = lastTo != null && w > lastTo;
  /* 表外的週次（來源沒寫之後怎麼做）：沿用最後一列的內容，但標籤改成 data.weeks.pastLabel，不再寫成表內的週次範圍。 */
  const pastLabel = past ? data?.weeks?.pastLabel || '' : '';
  const relabel = (r) => (r && pastLabel && r.to != null && w > r.to ? { ...r, label: pastLabel } : r);
  return {
    week: w,
    label: pastLabel || row?.label || '',
    focus: row?.focus || '',
    notes: arr(row?.notes).slice(),
    record: (past && data?.weeks?.pastRecord) || row?.record || '',
    ssHint: row?.ss || null,
    past,
    aerobic: relabel(rowFor(data?.aerobic?.plan, w)),
    pf: relabel(rowFor(data?.pf?.plan, w)),
    resist: relabel(rowFor(data?.resist?.plan, w))
  };
}

/* 骨盆底肌一組的分段：慢收（收→放）× 次數，接著快收 × 次數。
   opts.hold 只接受該週列出的秒數（預設值或 altHold）；放鬆秒數跟著收緊秒數（來源：放鬆時間不短於收緊時間）。
   opts.slowReps／fastReps 夾在該週的範圍內；沒給就取下限。第 0 週（只找肌肉）回空陣列。 */
export function pfSegments(week, data, opts = {}) {
  const row = rowFor(data?.pf?.plan, week);
  if (!row || !row.slow) return [];
  const o = isObj(opts) ? opts : {};
  const holds = [row.slow.hold, ...arr(row.slow.altHold)];
  const hold = holds.includes(o.hold) ? o.hold : row.slow.hold;
  const relax = hold === row.slow.hold ? row.slow.relax : hold;
  const pick = (v, r) => (Number.isInteger(v) ? clamp(v, r.min, r.max) : r.min);
  const slowReps = pick(o.slowReps, row.slow.reps);
  const fastReps = row.fast ? pick(o.fastReps, row.fast.reps) : 0;
  const fastSec = num(data.pf.fastSecPerRep, 1);
  const out = [];
  for (let i = 1; i <= slowReps; i++) {
    out.push({ kind: 'hold', seconds: hold, rep: i, of: slowReps });
    out.push({ kind: 'relax', seconds: relax, rep: i, of: slowReps });
  }
  for (let i = 1; i <= fastReps; i++) out.push({ kind: 'fast', seconds: fastSec, rep: i, of: fastReps });
  return out;
}

/* 有氧課的分段。
   kind 'interval'：熱身＋（較費力＋輕鬆）× 組數＋緩和，長度固定，不看 minutes。
   其他：單段倒數 minutes 分鐘（熱身與緩和只用文字提示，見 data.aerobic.warmup／cooldown）。
   zones 是 hrZones() 的結果；沒有就不帶心率。hr.lo 可能是 null（來源只寫上限）；hrText 是可直接顯示的字。
   opts.week：一般課依這一週的強度範圍；沒給就用表內最後一列（平日範圍）。 */
export function aerobicSegments(kind, minutes, data, zones, opts = {}) {
  const A = data?.aerobic;
  if (!A) return [];
  const z = isObj(zones) ? zones : null;
  const zone = (pct) => (z && pct != null && Number.isFinite(z[`p${pct}`]) ? z[`p${pct}`] : null);
  const seg = (name, min, lo, hi, talk) => {
    const h = zone(hi), l = zone(lo);
    const hr = h == null ? null : { lo: l, hi: h };
    const hrText = !hr ? '' : l == null ? `不超過 ${h} 下／分鐘` : `${l}–${h} 下／分鐘`;
    return { name, seconds: Math.round(min * SEC_PER_MIN), hr, hrText, talk: talk || '' };
  };
  if (kind === 'interval') {
    const I = A.interval, out = [];
    out.push(seg(I.names.warm, I.warm, null, null, I.talk.warm));
    for (let i = 1; i <= I.rounds; i++) {
      out.push({ ...seg(I.names.work, I.work, null, I.capPct, I.talk.work), round: i, of: I.rounds });
      out.push({ ...seg(I.names.easy, I.easy, null, null, I.talk.easy), round: i, of: I.rounds });
    }
    out.push(seg(I.names.cool, I.cool, null, null, I.talk.cool));
    return out;
  }
  const m = Math.floor(num(minutes));
  if (m <= 0) return [];
  const plan = arr(A.plan);
  const wk = isObj(opts) ? opts.week : null;
  const row = (Number.isInteger(wk) ? rowFor(plan, wk) : null) || plan[plan.length - 1] || null;
  const range = row?.hr || plan[plan.length - 1]?.hr || null;
  return [seg(A.steadyName || '主課', m, range?.lo ?? null, range?.hi ?? null, data.hr?.talk?.moderate)];
}

/* 停－動每週次數（來源：每個階段寫每週幾次）。max 是 null＝來源只寫「至少」，沒有上限。 */
function ssPerWeek(data, stageNo) {
  const stages = arr(data?.ss?.stages);
  const stage = stages.find((s) => s.stage === stageNo) || stages[0] || null;
  const per = stage?.perWeek || data?.ss?.perWeek || null;
  return { stage, per, max: Number.isInteger(per?.max) ? per.max : null };
}

/* 訓練週（由開始日起算）內的紀錄 */
function weekStats(vit, start, week) {
  const a = dayNumber(start) + week * DAYS_PER_WEEK;
  const dates = Array.from({ length: DAYS_PER_WEEK }, (_, i) => dayNumberToStr(a + i));
  const inWeek = new Set(dates);
  const days = isObj(vit.days) ? vit.days : {};
  return {
    dates,
    days: dates.map((d) => (isObj(days[d]) ? days[d] : null)),
    aerobic: dates.filter((d) => num(days[d]?.aerobicMin) > 0).length,
    ss: arr(vit.ss?.sessions).filter((s) => inWeek.has(s?.date)),
    measures: arr(vit.measures).filter((m) => inWeek.has(m?.date))
  };
}

/* 第 12 週後的就醫提示（一般性說法，不是診斷）。
   各取「最近一個有該項紀錄的訓練週」（要在門檻週之後）：EHS 週平均低於門檻，或該週每一筆射精時間都在門檻分鐘內。 */
function referralAdvice(vit, data, start, week) {
  const R = data?.referral;
  if (!R || week == null || week < num(R.week, Infinity)) return null;
  const latest = (key) => {
    const byWeek = new Map();
    for (const m of arr(vit.measures)) {
      const w = vitalityWeek(start, m?.date);
      if (w == null || w < R.week || w > week || typeof m[key] !== 'number') continue;
      if (!byWeek.has(w)) byWeek.set(w, []);
      byWeek.get(w).push(m[key]);
    }
    return byWeek.size ? byWeek.get(Math.max(...byWeek.keys())) : [];
  };
  const ehs = latest('ehs'), ej = latest('ejSec');
  const reasons = [];
  if (ehs.length && avg(ehs) < R.ehsBelow) reasons.push('ehs');
  if (ej.length && ej.every((s) => s <= R.ejWithinMin * SEC_PER_MIN)) reasons.push('ej');
  if (!reasons.length) return null;
  return { reasons, texts: reasons.map((r) => R.advice[r]), text: reasons.map((r) => R.advice[r]).join(''), route: R.route };
}

/* 今日任務。
   locked.reason：'disabled'（未開啟）｜'safety'（還沒過安全檢查）｜'baseline'（還沒設年齡與開始日）｜'notStarted'（還沒到開始日）｜null。
   locked.all＝true 時 tasks 是空的。locked.pf／locked.ss＝true（安全檢查勾到骨盆項目）時，該任務仍列出但 locked、不可勾。
   第 0 週只有「量現況」；阻力從 data.resist.startWeek 起顯示，不可勾、不給 XP。showSs === false 不列停－動。 */
export function vitalityToday(vit, data, today) {
  const v = isObj(vit) ? vit : null;
  const base = (reason, extra = {}) => ({
    week: null, label: '',
    locked: { all: true, pf: true, ss: true, needSafety: false, needBaseline: false, reason, ...extra },
    tasks: [], notes: [], advice: null
  });
  if (!v || v.enabled !== true) return base('disabled');
  if (!isObj(v.safety)) return base('safety', { needSafety: true });
  if (!isObj(v.baseline)) return base('baseline', { needBaseline: true });
  const start = v.baseline.startDate;
  const week = vitalityWeek(start, today);
  if (week == null) return base('notStarted');

  const pelvic = v.safety.pelvicFlag === true;
  const plan = planForWeek(week, data);
  const st = weekStats(v, start, week);
  const day = isObj(v.days?.[today]) ? v.days[today] : {};
  const T = data.tasks || {};
  const pelvicText = data.safety?.results?.pelvic || '';
  const tasks = [];
  const add = (id, t) => tasks.push({ id, title: T[id]?.title || id, sub: '', done: false, progress: null, locked: false, checkable: true, handbook: T[id]?.handbook || '', ...t });

  if (week > 0 && plan.pf?.slow) {
    const target = num(plan.pf.setsPerDay), n = num(day.pf);
    add('pf', {
      sub: pelvic ? pelvicText : `${plan.pf.atLeast ? '每天至少' : '每天'} ${target} 組・${plan.pf.text}`,
      done: !pelvic && target > 0 && n >= target,
      progress: { done: n, target, unit: '組' },
      locked: pelvic, checkable: !pelvic
    });
  }
  if (week > 0 && plan.aerobic && num(plan.aerobic.perWeek) > 0) {
    const a = plan.aerobic, min = num(day.aerobicMin);
    add('aerobic', {
      title: `${T.aerobic?.title || '有氧'} ${rangeText(a.minutes, ' 分鐘')}`,
      sub: a.text,
      done: min > 0,
      progress: { done: st.aerobic, target: a.perWeek, unit: '次／週' }
    });
  }
  if (week > 0 && v.showSs !== false) {
    const { stage, per, max } = ssPerWeek(data, v.ss?.stage);
    /* 每週進度算「有練的天數」；到來源寫的每週上限就算本週完成，今天不再列為未完成（不鼓勵做得比來源多）。 */
    const ssDays = new Set(st.ss.map((s) => s?.date)).size;
    const weekFull = max != null && ssDays >= max;
    const today1 = arr(v.ss?.sessions).some((s) => s?.date === today);
    add('ss', {
      sub: pelvic ? pelvicText : stage ? `階段 ${stage.stage}：${stage.name}・每週 ${rangeText(per, ' 次')}${weekFull && !today1 ? `・${data.ss?.weekFullText || ''}` : ''}` : '',
      done: !pelvic && (today1 || weekFull),
      weekFull: !pelvic && weekFull,
      progress: { done: ssDays, target: num(per?.min), max: per?.max ?? null, unit: '次／週' },
      locked: pelvic, checkable: !pelvic
    });
  }
  add('measure', {
    sub: plan.record,
    done: st.measures.length > 0,
    progress: { done: st.measures.length ? 1 : 0, target: 1, unit: '次／週' }
  });
  if (plan.resist && week >= num(data.resist?.startWeek, Infinity)) {
    add('resist', { sub: `${plan.resist.text}${data.resist.coveredBy}`, checkable: false });
  }

  return {
    week, label: plan.label,
    locked: { all: false, pf: pelvic, ss: pelvic, needSafety: false, needBaseline: false, reason: null },
    tasks, notes: plan.notes,
    advice: referralAdvice(v, data, start, week)
  };
}

/* 停－動：目前階段最近一次練習的連續秒數達門檻 → 可以試下一階段（最後一個階段不再進）。
   minWeeksMet 只是附帶資訊（來源另寫「每個階段至少練幾週」）：這個階段第一次到最近一次練習的間隔是否已滿。 */
export function ssAdvice(vit, data) {
  const S = data?.ss || {};
  const stages = arr(S.stages);
  const lastStage = stages.length ? stages[stages.length - 1].stage : 1;
  const stage = Number.isInteger(vit?.ss?.stage) ? clamp(vit.ss.stage, 1, lastStage) : 1;
  const mine = arr(vit?.ss?.sessions).filter((s) => isObj(s) && s.stage === stage)
    .slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.at || '').localeCompare(String(b.at || ''))));
  /* 沒計時的紀錄（今日清單 1 次點擊，seconds 為 0）不知道撐了多久：不拿來判斷能不能進階，也不蓋掉上一次有計時的結果。 */
  const timed = mine.filter((s) => num(s.seconds) > 0);
  const last = timed[timed.length - 1] || null;
  const reached = !!last && num(last.seconds) >= num(S.advanceSec, Infinity);
  const span = mine.length ? dayNumber(mine[mine.length - 1].date) - dayNumber(mine[0].date) : NaN;
  return {
    stage,
    canAdvance: reached && stage < lastStage,
    lastSeconds: last ? num(last.seconds) : null,
    sessions: mine.length,
    minWeeksMet: Number.isFinite(span) && span >= num(S.minWeeksPerStage, 0) * DAYS_PER_WEEK,
    evidence: S.evidence || '',
    text: reached && stage < lastStage ? S.advanceText || '' : ''
  };
}

/* 每週序列（進度圖用），從第 0 週到本週。ehs／ejSec 是該週平均、waistCm／weightKg 取該週最後一筆；沒紀錄是 null。
   completion 是顯示用比例，不是健康數字：
     （骨盆底肌達標天數＋有氧次數）÷（7＋當週有氧次數目標），上限 1。
   第 0 週沒有訓練任務，completion 是 null。 */
export function weeklySeries(vit, data, today) {
  const v = isObj(vit) ? vit : null;
  const start = v?.baseline?.startDate;
  const now = vitalityWeek(start, today);
  if (!v || now == null) return [];
  const out = [];
  for (let w = Math.max(0, now - MAX_SERIES_WEEKS + 1); w <= now; w++) {
    const st = weekStats(v, start, w), plan = planForWeek(w, data);
    const vals = (k) => st.measures.map((m) => m[k]).filter((x) => typeof x === 'number');
    const last = (k) => { const l = vals(k); return l.length ? l[l.length - 1] : null; };
    const ej = avg(vals('ejSec'));
    const pfTarget = num(plan.pf?.setsPerDay), aeroTarget = num(plan.aerobic?.perWeek);
    const pfDays = pfTarget > 0 ? st.days.filter((d) => num(d?.pf) >= pfTarget).length : 0;
    out.push({
      week: w, label: plan.label,
      ehs: round1(avg(vals('ehs'))),
      ejSec: ej == null ? null : Math.round(ej),
      waistCm: last('waistCm'), weightKg: last('weightKg'),
      pfDays, aerobicCount: st.aerobic, aerobicTarget: aeroTarget,
      completion: w === 0 ? null : Math.min(1, (pfDays + st.aerobic) / (DAYS_PER_WEEK + aeroTarget))
    });
  }
  return out;
}

/* 小測驗批改。chapter 是 data.quiz.chapters 的一章；answers 是每題選的選項索引（沒答是 null／undefined）。 */
export function gradeQuiz(chapter, answers) {
  const qs = arr(chapter?.questions), picked = arr(answers);
  const items = qs.map((q, i) => {
    const p = Number.isInteger(picked[i]) ? picked[i] : null;
    return { id: q.id, q: q.q, picked: p, answer: q.answer, ok: p === q.answer, answerText: q.options[q.answer], explain: q.explain, level: q.level, handbook: q.handbook };
  });
  return { chapterId: chapter?.id ?? null, correct: items.filter((x) => x.ok).length, total: items.length, items };
}

/* ISO（含 offset）時間 → 遊戲日。直接取字串上的當地日期與小時（跨時區以記錄當下的當地時間為準），不讀時鐘、不受執行環境時區影響。 */
function gameDayOfIso(at, rules) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2})/.exec(typeof at === 'string' ? at : '');
  if (!m) return null;
  const n = dayNumber(m[1]);
  if (!Number.isFinite(n)) return null;
  const h = Number.isInteger(rules?.day?.boundaryHour) ? rules.day.boundaryHour : 0;
  return dayNumberToStr(Number(m[2]) < h ? n - 1 : n);
}

/* XP 事件（只有 enabled === true 才給；XP 數值在 rules.habits.vitality.xp）。
   pf：當日組數達到當週「每天組數」（要有開始日才知道週次；第 0 週沒有組數目標）。
   aerobic：當日有氧分鐘數 > 0。ss：當日有停－動紀錄（一天最多一次；每個訓練週到 data.ss 的每週上限為止）。
   measure：每個訓練週第一筆量測。quiz：該章全對（紀錄的題數要等於資料檔的題數）。
   回傳依日期排序；每筆 {date, kind, habit: 'vitality', xp, label}。 */
export function vitalityXpEvents(vit, data, rules) {
  if (!isObj(vit) || vit.enabled !== true || !isObj(data)) return [];
  const X = rules?.habits?.vitality?.xp || {};
  const T = data.tasks || {};
  const out = [];
  const push = (date, kind, xp, label) => { if (Number.isFinite(dayNumber(String(date))) && num(xp) > 0) out.push({ date, kind, habit: 'vitality', xp, label }); };
  const start = vit.baseline?.startDate;

  for (const date of Object.keys(isObj(vit.days) ? vit.days : {}).sort()) {
    const d = vit.days[date];
    if (!isObj(d)) continue;
    const target = num(rowFor(data.pf?.plan, vitalityWeek(start, date))?.setsPerDay);
    if (target > 0 && num(d.pf) >= target) push(date, 'pf', X.pf, `${T.pf?.title || '骨盆底肌'} ${target} 組`);
    if (num(d.aerobicMin) > 0) push(date, 'aerobic', X.aerobic, `${T.aerobic?.title || '有氧'} ${d.aerobicMin} 分鐘`);
  }
  /* 停－動：一天最多一次；同一個訓練週給到來源寫的每週上限為止（看當天第一筆的階段；只寫「至少」的階段沒有上限）。沒有開始日就不分週。 */
  const ssFirst = new Map();
  for (const s of arr(vit.ss?.sessions)) if (isObj(s) && typeof s.date === 'string' && !ssFirst.has(s.date)) ssFirst.set(s.date, s.stage);
  const ssPerWeekCount = new Map();
  for (const date of [...ssFirst.keys()].sort()) {
    const w = vitalityWeek(start, date);
    const { max } = ssPerWeek(data, ssFirst.get(date));
    const n = w == null ? 0 : ssPerWeekCount.get(w) || 0;
    if (w != null && max != null && n >= max) continue;
    if (w != null) ssPerWeekCount.set(w, n + 1);
    push(date, 'ss', X.ss, T.ss?.title || '停－動練習');
  }
  const seenWeeks = new Set();
  for (const m of arr(vit.measures).slice().sort((a, b) => (String(a?.date) < String(b?.date) ? -1 : 1))) {
    const w = vitalityWeek(start, m?.date);
    if (w == null || seenWeeks.has(w)) continue;
    seenWeeks.add(w);
    push(m.date, 'measure', X.measure, '每週量測');
  }
  for (const ch of arr(data.quiz?.chapters)) {
    const q = isObj(vit.quiz) && Object.hasOwn(vit.quiz, ch.id) ? vit.quiz[ch.id] : null;
    if (!isObj(q) || q.total !== ch.questions.length || q.correct !== q.total) continue;
    push(gameDayOfIso(q.at, rules), 'quiz', X.quiz, `小測驗：${ch.title}`);
  }
  return out.map((e, i) => [e, i]).sort((a, b) => (a[0].date < b[0].date ? -1 : a[0].date > b[0].date ? 1 : a[1] - b[1])).map(([e]) => e);
}

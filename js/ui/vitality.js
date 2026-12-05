/* Daily Ten — 活力訓練（選用模組，預設關閉；契約 runs/vitality-training/contract.md）。
   今日頁入口卡 vitalityCard()（enabled && showOnHome 才有；文字中性）→ 畫面 s-vitality。
   畫面由 vitalityToday().locked.reason 決定：safety（安全檢查）→ baseline（年齡與開始日）→ notStarted → 解鎖後的主畫面：
   本週標題、今日任務（1 次點擊完成＋10 秒內可復原）、怎麼做（教學卡）、一般性提示、量測表單、進度圖（純 SVG）、小測驗、阻力處方、降敏感（只有泌尿科路徑）、頁尾。
   健康數字與說明文字全部來自 data/vitality.json；計算在 js/game/vitality.js；寫入在 js/state/v4.js。這個檔只有版面與按鈕字。
   只給 XP：不算連續天數、Perfect Day、每週三環。資料只在這台裝置。一般性參考，不是醫療建議。 */
import { $, esc } from './dom.js';
import { icon } from './icons.js';
import { goTo } from './nav.js';
import { summary, vitalityData, v4, commit, now } from './model.js';
import { setVitalitySafety, setVitalityBaseline, upsertVitalityMeasure, removeVitalityMeasure, setVitalityPf, setVitalityAerobic, addVitalitySs, removeVitalitySs, setVitalityQuiz, VITALITY_LIMITS as VL } from '../state/v4.js';
import { dayNumber } from '../state/time.js';
import { vitalityToday, hrZones, planForWeek, weeklySeries, gradeQuiz } from '../game/vitality.js';
import { showToast } from './toast.js';
import { vit, vitDay, fmtClock, whyLink, recordWithUndo, startVitalityGuide } from './vitality-guide.js';

const MIN = 60;
const GUIDED = new Set(['pf', 'aerobic', 'ss']);
/* 畫面暫存（不進 state）：safetyOpen＝重做安全檢查中；picked＝勾選的題目；blocked＝剛才勾到先就醫的項目；
   baselineOpen＝改基線中；ehs＝量測表單選的等級（undefined＝還沒動過，用今天已記的值）；quiz＝{id, answers[], result} */
const view = { safetyOpen: false, picked: new Set(), blocked: false, baselineOpen: false, ehs: undefined, quiz: null };
const num1 = (n) => String(Math.round(n * 10) / 10);
const xpNow = () => Number(summary().xp?.by?.vitality || 0);

/* ---------- 今日頁入口卡 ---------- */
export function vitalityCard() {
  const D = vitalityData();
  if (!D) return '';
  const v = vit();
  if (!v.enabled || !v.showOnHome) return '';
  const T = vitalityToday(v, D, vitDay());
  const list = T.tasks.filter((t) => t.checkable && !t.locked);
  const done = list.filter((t) => t.done).length;
  const all = list.length > 0 && done === list.length;
  const meta = T.locked.reason === 'safety' || T.locked.reason === 'baseline' ? '還沒設定，點這裡開始'
    : T.locked.reason === 'notStarted' ? '還沒到開始日'
      : `第 ${T.week} 週 · ${done}/${list.length} 完成`;
  return `<button type="button" class="tool vit${all ? ' done' : ''}" id="vit-home-card" data-s="s-vitality">`
    + `<span class="vit-dial" style="--p:${(list.length ? done / list.length : 0).toFixed(3)}"><span class="circle">${icon(all ? 'check' : 'spark')}</span></span>`
    + `<span class="body"><p class="name">活力訓練</p><p class="meta" id="vit-home-sum">${esc(meta)}</p></span>`
    + `<span class="chev">${icon('chevron', { size: 18 })}</span></button>`;
}

/* ---------- 安全檢查 ---------- */
function safetyHtml(D, redo) {
  const S = D.safety;
  const doctor = (D.quiz?.chapters || []).find((c) => c.id === 'doctor');
  return `<section class="card" id="vit-safety" aria-labelledby="vit-safety-t"><div class="card-head"><h3 class="card-title" id="vit-safety-t">安全檢查</h3></div>
    <p class="small">${esc(S.intro)}</p>
    <div class="vit-checks">${S.items.map((it) => `<button type="button" class="vit-safety-item" data-id="${esc(it.id)}" aria-pressed="${view.picked.has(it.id)}"><span class="box">${icon('check', { size: 18 })}</span><span class="txt">${esc(it.text)}</span></button>`).join('')}</div>
    <div class="banner${view.blocked ? ' warn' : ''}" id="vit-safety-result" role="status">${view.blocked ? esc(S.results.block) : ''}</div>
    <button type="button" class="btn btn-primary" id="vit-safety-pass"${view.picked.size ? ' disabled' : ''}>都沒有，開始</button>
    <div class="btn-row"><button type="button" class="btn" id="vit-safety-submit"${view.picked.size ? '' : ' disabled'}>有勾選，送出</button>${redo ? '<button type="button" class="btn" id="vit-safety-cancel">取消</button>' : ''}</div>
    <p class="vit-links">${whyLink(doctor ? doctor.handbook : D.tasks.measure.handbook)}</p></section>`;
}
function wireSafety(D) {
  const S = D.safety;
  const body = $('vitality-body');
  body.querySelectorAll('.vit-safety-item').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.id;
      if (view.picked.has(id)) view.picked.delete(id); else view.picked.add(id);
      b.setAttribute('aria-pressed', String(view.picked.has(id)));
      $('vit-safety-pass').disabled = view.picked.size > 0;
      $('vit-safety-submit').disabled = view.picked.size === 0;
    };
  });
  const done = async (passed, pelvicFlag) => {
    setVitalitySafety(v4(), { passed, pelvicFlag, now: now() });
    view.blocked = !passed;
    if (passed) { view.safetyOpen = false; view.picked = new Set(); }
    await commit();
    renderVitality();
    window.scrollTo(0, 0);
    if (passed) showToast(pelvicFlag ? S.results.pelvic : S.results.pass);
  };
  $('vit-safety-pass').onclick = () => { if (!view.picked.size) done(true, false); };
  $('vit-safety-submit').onclick = () => {
    const effects = S.items.filter((it) => view.picked.has(it.id)).map((it) => it.effect);
    if (!effects.length) return;
    if (effects.includes('block')) done(false, false); else done(true, true);
  };
  if ($('vit-safety-cancel')) $('vit-safety-cancel').onclick = () => { view.safetyOpen = false; view.picked = new Set(); view.blocked = false; renderVitality(); };
}

/* ---------- 基線 ---------- */
function hrHtml(age, D) {
  const z = Number.isInteger(age) ? hrZones(age, D) : null;
  if (!z) return '<p class="small">填年齡就會算出心率。</p>';
  /* 顯示哪幾個百分比由資料檔的範例欄決定（55、70、79），不在這裡寫數字 */
  const keys = Object.keys(D.hr.example || {}).filter((k) => D.hr.pct && D.hr.pct[k] != null && z[k] != null);
  return `<div class="vit-hr-grid"><div><span class="k">最大心率</span><b class="num">${z.max}</b></div>${keys.map((k) => `<div><span class="k">${D.hr.pct[k]}%</span><b class="num">${z[k]}</b></div>`).join('')}</div><p class="small">單位：下／分鐘</p>`;
}
function baselineHtml(D, v, editing) {
  const b = v.baseline;
  return `<section class="card" id="vit-baseline" aria-labelledby="vit-base-t"><div class="card-head"><h3 class="card-title" id="vit-base-t">年齡與開始日</h3></div>
    <div class="field"><label for="vit-base-age">年齡（${VL.age[0]}–${VL.age[1]}）</label><input type="number" id="vit-base-age" inputmode="numeric" min="${VL.age[0]}" max="${VL.age[1]}" step="1" value="${b ? b.age : ''}"></div>
    <div id="vit-hr" aria-live="polite">${hrHtml(b ? b.age : null, D)}</div>
    <p class="small">${esc(D.hr.formulaText)}</p><p class="small">${esc(D.hr.note)}</p>
    <div class="field"><label for="vit-base-start">開始日期</label><input type="date" id="vit-base-start" value="${esc(b ? b.startDate : vitDay())}"></div>
    <p class="small">開始日起算第 0 週，先量現況。</p>
    <p class="small vit-msg" id="vit-base-msg" role="status"></p>
    <button type="button" class="btn btn-primary" id="vit-base-save">儲存</button>
    ${editing ? '<div class="btn-row"><button type="button" class="btn" id="vit-base-cancel">取消</button></div>' : ''}</section>`;
}
function wireBaseline(D) {
  const ageOf = () => { const s = $('vit-base-age').value.trim(); return s === '' ? null : Number(s); };
  $('vit-base-age').oninput = () => { $('vit-hr').innerHTML = hrHtml(ageOf(), D); };
  $('vit-base-save').onclick = async () => {
    const age = ageOf(), startDate = $('vit-base-start').value;
    if (!Number.isInteger(age) || age < VL.age[0] || age > VL.age[1]) { $('vit-base-msg').textContent = `年齡請填 ${VL.age[0]}–${VL.age[1]} 的整數。`; return; }
    if (!setVitalityBaseline(v4(), { age, startDate })) { $('vit-base-msg').textContent = '請選一個開始日期。'; return; }
    view.baselineOpen = false;
    await commit();
    renderVitality();
    window.scrollTo(0, 0);
    showToast('已儲存');
  };
  if ($('vit-base-cancel')) $('vit-base-cancel').onclick = () => { view.baselineOpen = false; renderVitality(); };
}

/* ---------- 今日任務 ---------- */
function progressText(p) {
  if (!p) return '';
  const target = p.max != null && p.max !== p.target ? `${p.target}–${p.max}` : p.target;
  return `${p.done}/${target} ${p.unit}`;
}
function taskHtml(t) {
  const check = t.locked
    ? `<span class="vit-task-lock" role="img" aria-label="未開放">${icon('lock', { size: 20 })}</span>`
    : t.checkable
      ? `<button type="button" class="vit-task-check" data-id="${esc(t.id)}" aria-pressed="${t.done}" aria-label="${esc(t.title)}：${t.done ? '已完成' : t.id === 'measure' ? '打開量測表單' : '點一下記錄'}">${icon(t.done ? 'check' : t.id === 'measure' ? 'plus' : 'check', { size: 22 })}</button>`
      : `<span class="vit-task-lock plain" aria-hidden="true">${icon('gym', { size: 20 })}</span>`;
  const guide = GUIDED.has(t.id) && !t.locked ? `<button type="button" class="btn btn-sm vit-task-guide" data-id="${esc(t.id)}">${icon('play', { size: 16 })}開始引導</button>` : '';
  const tag = t.locked ? '<span class="tag">未開放</span>' : t.done ? '<span class="tag vit">完成</span>' : '';
  const prog = !t.locked && t.progress ? `<span class="tag num">${esc(progressText(t.progress))}</span>` : '';
  return `<div class="vit-task${t.done ? ' done' : ''}${t.locked ? ' locked' : ''}" data-id="${esc(t.id)}">${check}<div class="body"><p class="t">${esc(t.title)} ${prog} ${tag}</p><p class="s">${esc(t.sub)}</p><div class="vit-task-acts">${guide}${whyLink(t.handbook)}</div></div></div>`;
}
async function checkTask(id) {
  const D = vitalityData(), v = vit(), date = vitDay();
  const T = vitalityToday(v, D, date);
  const t = T.tasks.find((x) => x.id === id);
  if (!t || !t.checkable || t.locked) return;
  if (id === 'measure') { const f = $('vit-measure-form'); if (f) { f.scrollIntoView({ block: 'start' }); const first = f.querySelector('.vit-ehs'); if (first) first.focus({ preventScroll: true }); } return; }
  if (t.done) return;
  const plan = planForWeek(T.week, D);
  if (id === 'pf') {
    const cur = v.days[date]?.pf || 0;
    const next = Math.min(cur + 1, VL.pf[1]);
    if (next === cur) return;
    await recordWithUndo(`${t.title} 第 ${next} 組`, () => setVitalityPf(v4(), date, next), () => setVitalityPf(v4(), date, cur));
  } else if (id === 'aerobic') {
    const minutes = plan.aerobic?.minutes?.min;
    if (!Number.isInteger(minutes)) return;
    await recordWithUndo(`${D.tasks.aerobic.title} ${minutes} 分鐘`, () => setVitalityAerobic(v4(), date, { minutes, kind: 'steady' }), () => setVitalityAerobic(v4(), date, { minutes: 0 }));
  } else if (id === 'ss') {
    /* 1 次點擊：記一筆沒有計時的練習（停 0 次、0 秒）；要計時就用「開始引導」 */
    await recordWithUndo(t.title, () => addVitalitySs(v4(), { date, stage: v.ss.stage, stops: 0, seconds: 0, now: now() }), (sid) => removeVitalitySs(v4(), sid));
  }
}

/* ---------- 怎麼做（教學卡；內容全部來自 data/vitality.json，這裡只有小標） ---------- */
function learnHtml(D, T, v) {
  const li = (list) => (list || []).filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('');
  const topic = (id, title, inner, open) => `<details class="vit-learn" id="vit-learn-${id}"${open ? ' open' : ''}><summary><span>${esc(title)}</span>${icon('chevron', { size: 18 })}</summary><div class="vit-learn-body">${inner}</div></details>`;
  const P = D.pf, A = D.aerobic, S = D.ss;
  const out = [];
  if (P && !T.locked.pf) {
    out.push(topic('pf', `${D.tasks.pf.title}：怎麼找、怎麼練`, `<p class="vit-k">找肌肉</p><ol class="vit-list">${li(P.find)}</ol>
      <p class="vit-k">鏡子自查</p><p>${esc(P.mirror || '')}</p><p>${esc(P.mirrorFail || '')}</p>
      <p class="vit-k">常見錯誤</p><ul class="vit-list">${(P.mistakes || []).map((m) => `<li><b>${esc(m.mistake)}</b>：${esc(m.fix)}</li>`).join('')}</ul>
      <p class="vit-k">日常練習</p><ul class="vit-list">${li(P.functional?.items)}</ul>
      <p class="vit-links">${whyLink(D.tasks.pf.handbook)}</p>`, T.week === 0));
  }
  if (A) {
    out.push(topic('aerobic', `${D.tasks.aerobic.title}：怎麼做、怎麼加`, `<p class="vit-k">每一次</p><ul class="vit-list">${li([A.warmup?.text, D.hr?.talk?.moderate, A.cooldown?.text])}</ul>
      <p class="vit-k">往上加</p><ul class="vit-list">${li(A.rules)}</ul>
      <p class="vit-k">出現這些情況就停</p><ul class="vit-list">${li(A.stop?.signs)}<li><b>${esc(A.stop?.action || '')}</b></li></ul>
      <p class="vit-links">${whyLink(D.tasks.aerobic.handbook)}</p>`, false));
  }
  if (S && !T.locked.ss && v.showSs !== false && T.tasks.some((t) => t.id === 'ss')) {
    out.push(topic('ss', `${D.tasks.ss.title}：步驟`, `<p class="vit-k">開始前</p><p>${esc(S.precheck || '')}</p>
      <p class="vit-k">做法</p><ol class="vit-list">${li(S.steps)}</ol><p class="small">${esc(S.evidence || '')}</p>
      <p class="vit-links">${whyLink(D.tasks.ss.handbook)}</p>`, false));
  }
  if (!out.length) return '';
  return `<section class="card" id="vit-learn" aria-labelledby="vit-learn-t"><div class="card-head"><h3 class="card-title" id="vit-learn-t">怎麼做</h3><span class="small">點開看步驟</span></div>${out.join('')}</section>`;
}

/* ---------- 量測表單 ---------- */
function measureHtml(D, v) {
  const M = D.measures, day = vitDay();
  const cur = v.measures.find((m) => m.date === day) || null;
  const ehs = view.ehs === undefined ? (cur ? cur.ehs : null) : view.ehs;
  const ej = cur && cur.ejSec != null ? cur.ejSec : null;
  const summary = cur ? `<p class="small" id="vit-measure-today">今天已記一筆。再存一次會覆蓋。</p>` : '';
  return `<section class="card" id="vit-measure-form" aria-labelledby="vit-measure-t"><div class="card-head"><h3 class="card-title" id="vit-measure-t">量現況</h3><span class="small">全部選填</span></div>${summary}
    <p class="vit-k">EHS（${M.ehs.min}–${M.ehs.max}）</p><p class="small">${esc(M.ehs.when)}${esc(M.ehs.goal)}</p>
    <div class="vit-ehs-list" role="group" aria-label="EHS">${M.ehs.levels.map((l) => `<button type="button" class="vit-ehs" data-v="${l.score}" aria-pressed="${ehs === l.score}"><b class="num">${l.score}</b><span>${esc(l.text)}</span></button>`).join('')}</div>
    <p class="vit-k">射精時間</p><p class="small">${esc(M.ejSec.how)}</p>
    <div class="vit-two"><div class="field"><label for="vit-ej-min">分</label><input type="number" id="vit-ej-min" inputmode="numeric" min="0" step="1" value="${ej == null ? '' : Math.floor(ej / MIN)}"></div>
      <div class="field"><label for="vit-ej-sec">秒</label><input type="number" id="vit-ej-sec" inputmode="numeric" min="0" max="${MIN - 1}" step="1" value="${ej == null ? '' : ej % MIN}"></div></div>
    <p class="vit-k">腰圍與體重</p><p class="small">${esc(M.body.how)}${esc(M.body.waistText)}</p>
    <div class="vit-two"><div class="field"><label for="vit-waist">腰圍 cm</label><input type="number" id="vit-waist" inputmode="decimal" step="0.1" value="${cur && cur.waistCm != null ? cur.waistCm : ''}"></div>
      <div class="field"><label for="vit-weight">體重 kg</label><input type="number" id="vit-weight" inputmode="decimal" step="0.1" value="${cur && cur.weightKg != null ? cur.weightKg : ''}"></div></div>
    <p class="small vit-msg" id="vit-measure-msg" role="status"></p>
    <button type="button" class="btn btn-primary" id="vit-measure-save">儲存今天的量測</button>
    <p class="vit-links">${whyLink(D.tasks.measure.handbook)}</p></section>`;
}
function wireMeasure(D, v) {
  const day = vitDay();
  const cur = v.measures.find((m) => m.date === day) || null;
  if (view.ehs === undefined) view.ehs = cur ? cur.ehs : null;
  const body = $('vitality-body');
  body.querySelectorAll('.vit-ehs').forEach((b) => {
    b.onclick = () => {
      const n = Number(b.dataset.v);
      view.ehs = view.ehs === n ? null : n;
      body.querySelectorAll('.vit-ehs').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.v) === view.ehs)));
    };
  });
  $('vit-measure-save').onclick = async () => {
    const msg = (t) => { $('vit-measure-msg').textContent = t; };
    const val = (id) => { const s = $(id).value.trim(); return s === '' ? null : Number(s); };
    const m = val('vit-ej-min'), s = val('vit-ej-sec');
    const inRange = (x, r) => Number.isFinite(x) && x >= r[0] && x <= r[1];
    let ejSec = null;
    if (m !== null || s !== null) {
      ejSec = (m || 0) * MIN + (s || 0);
      if (!Number.isInteger(m || 0) || !Number.isInteger(s || 0) || (m || 0) < 0 || (s || 0) < 0 || !inRange(ejSec, VL.ejSec)) { msg('射精時間請填整數的分與秒。'); return; }
    }
    const waistCm = val('vit-waist'), weightKg = val('vit-weight');
    if (waistCm !== null && !inRange(waistCm, VL.waistCm)) { msg(`腰圍請填 ${VL.waistCm[0]}–${VL.waistCm[1]} cm。`); return; }
    if (weightKg !== null && !inRange(weightKg, VL.weightKg)) { msg(`體重請填 ${VL.weightKg[0]}–${VL.weightKg[1]} kg。`); return; }
    const ehs = view.ehs ?? null;
    if (ehs === null && ejSec === null && waistCm === null && weightKg === null) { msg('至少填一項再儲存。'); return; }
    const date = vitDay();
    const prev = vit().measures.find((x) => x.date === date) || null;
    view.ehs = undefined;
    const ok = await recordWithUndo('量測', () => upsertVitalityMeasure(v4(), { date, ehs, ejSec, waistCm, weightKg, now: now() }), () => {
      if (prev) upsertVitalityMeasure(v4(), { date, ehs: prev.ehs, ejSec: prev.ejSec, waistCm: prev.waistCm, weightKg: prev.weightKg, now: now() });
      else removeVitalityMeasure(v4(), date);
      view.ehs = undefined;
    });
    if (!ok && $('vit-measure-msg')) msg('數字不在範圍內，請再檢查。');
  };
}

/* ---------- 進度圖（純 SVG） ---------- */
const CW = 300, CH = 84, PAD = 10;
function chartFrame(title, latest, inner, range) {
  return `<div class="vit-chart"><div class="vit-chart-head"><span class="k">${esc(title)}</span><span class="v num">${esc(latest)}</span></div>${inner}${range ? `<div class="vit-chart-x small"><span>第 ${range[0]} 週</span><span>第 ${range[1]} 週</span></div>` : ''}</div>`;
}
function chartHtml(series, key, title, { fmt, min = null, max = null, bars = false, span }) {
  const pts = series.filter((s) => typeof s[key] === 'number');
  if (!pts.length) return chartFrame(title, '', '<p class="small vit-chart-empty">還沒有紀錄</p>', null);
  const w0 = series[0].week, w1 = Math.max(series[series.length - 1].week, w0 + span - 1, w0 + 1);
  const vals = pts.map((p) => p[key]);
  let lo = min ?? Math.min(...vals), hi = max ?? Math.max(...vals);
  if (lo === hi) { lo -= 1; hi += 1; }
  const x = (w) => PAD + ((w - w0) / (w1 - w0)) * (CW - PAD * 2);
  const y = (val) => PAD + (1 - (val - lo) / (hi - lo)) * (CH - PAD * 2);
  const label = `${title}：${pts.map((p) => `第 ${p.week} 週 ${fmt(p[key])}`).join('、')}`;
  const slot = (CW - PAD * 2) / (w1 - w0);
  const marks = bars
    ? pts.map((p) => { const h = Math.max(2, CH - PAD - y(p[key])); return `<rect class="bar" x="${(x(p.week) - Math.min(8, slot * .35)).toFixed(1)}" y="${(CH - PAD - h).toFixed(1)}" width="${(Math.min(16, slot * .7)).toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>`; }).join('')
    : `${pts.length > 1 ? `<polyline class="line" points="${pts.map((p) => `${x(p.week).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ')}"/>` : ''}${pts.map((p) => `<circle class="dot" cx="${x(p.week).toFixed(1)}" cy="${y(p[key]).toFixed(1)}" r="3.5"/>`).join('')}`;
  const svg = `<svg viewBox="0 0 ${CW} ${CH}" role="img" aria-label="${esc(label)}" preserveAspectRatio="none"><line class="axis" x1="${PAD}" y1="${CH - PAD}" x2="${CW - PAD}" y2="${CH - PAD}"/>${marks}</svg>`;
  return chartFrame(title, `最近 ${fmt(pts[pts.length - 1][key])}`, svg, [w0, w1]);
}
function chartsHtml(D, v) {
  const rows = D.weeks?.rows || [];
  const lastTo = rows.length ? rows[rows.length - 1].to : null;
  const span = Number.isInteger(lastTo) ? lastTo + 1 : 12; // 視窗寬度＝整合執行表的週數（顯示用）
  const series = weeklySeries(v, D, vitDay()).slice(-span);
  const E = D.measures.ehs;
  const charts = [
    chartHtml(series, 'ehs', '每週 EHS', { fmt: num1, min: E.min, max: E.max, span }),
    chartHtml(series, 'ejSec', '射精時間', { fmt: fmtClock, min: 0, span }),
    chartHtml(series, 'waistCm', '腰圍 cm', { fmt: num1, span }),
    chartHtml(series, 'completion', '完成率', { fmt: (c) => `${Math.round(c * 100)}%`, min: 0, max: 1, bars: true, span })
  ];
  return `<section class="card" id="vit-charts" aria-labelledby="vit-charts-t"><div class="card-head"><h3 class="card-title" id="vit-charts-t">進度</h3><span class="small">每週一點</span></div><div class="vit-chart-grid">${charts.join('')}</div></section>`;
}

/* ---------- 小測驗 ---------- */
function quizHtml(D, v) {
  const chapters = D.quiz?.chapters || [];
  const list = chapters.map((c) => {
    const q = v.quiz[c.id];
    const open = view.quiz && view.quiz.id === c.id;
    return `<button type="button" class="vit-quiz-ch${open ? ' on' : ''}" data-id="${esc(c.id)}" aria-expanded="${!!open}"><span class="body"><span class="t">${esc(c.title)}</span><span class="s">${q ? `答對 ${q.correct}/${q.total}` : '還沒做'}</span></span>${q && q.correct === q.total ? '<span class="tag vit">全對</span>' : ''}<span class="chev">${icon('chevron', { size: 18 })}</span></button>`;
  }).join('');
  const ch = view.quiz ? chapters.find((c) => c.id === view.quiz.id) : null;
  let panel = '';
  if (ch && view.quiz.result) {
    const r = view.quiz.result;
    panel = `<div id="vit-quiz-result" class="vit-quiz-panel" role="status"><p class="vit-k">${esc(ch.title)}：答對 ${r.correct}/${r.total}</p>${r.items.map((it, i) => `<div class="vit-quiz-item ${it.ok ? 'ok' : 'no'}"><p class="q">${i + 1}. ${esc(it.q)}</p><p class="a"><span class="tag ${it.ok ? 'vit' : 'miss'}">${it.ok ? '答對' : '答錯'}</span> 正解：${esc(it.answerText)}</p><p class="small">${esc(it.explain)}</p><p class="small">證據等級：${esc(it.level)}</p>${whyLink(it.handbook)}</div>`).join('')}
      <div class="btn-row"><button type="button" class="btn" id="vit-quiz-again">再做一次</button><button type="button" class="btn" id="vit-quiz-close">收起</button></div></div>`;
  } else if (ch) {
    panel = `<div class="vit-quiz-panel" id="vit-quiz-panel"><p class="vit-k">${esc(ch.title)}</p>${ch.questions.map((q, qi) => `<fieldset class="vit-quiz-q"><legend>${qi + 1}. ${esc(q.q)}</legend>${q.options.map((o, oi) => `<button type="button" class="vit-quiz-opt" data-q="${qi}" data-i="${oi}" data-qid="${esc(q.id)}" aria-pressed="${view.quiz.answers[qi] === oi}">${esc(o)}</button>`).join('')}</fieldset>`).join('')}
      <button type="button" class="btn btn-primary" id="vit-quiz-submit"${view.quiz.answers.every((a) => Number.isInteger(a)) ? '' : ' disabled'}>送出</button>
      <p class="small">每題選一個，都選了才能送出。</p></div>`;
  }
  return `<section class="card" id="vit-quiz" aria-labelledby="vit-quiz-t"><div class="card-head"><h3 class="card-title" id="vit-quiz-t">小測驗</h3><span class="small">${chapters.length} 章</span></div><div class="vit-quiz-list">${list}</div>${panel}</section>`;
}
function wireQuiz(D) {
  const body = $('vitality-body');
  const chapters = D.quiz?.chapters || [];
  const reopen = (scroll) => { renderVitality(); const el = $('vit-quiz-panel') || $('vit-quiz-result'); if (scroll && el) el.scrollIntoView({ block: 'start' }); };
  body.querySelectorAll('.vit-quiz-ch').forEach((b) => {
    b.onclick = () => {
      const ch = chapters.find((c) => c.id === b.dataset.id);
      if (!ch) return;
      view.quiz = view.quiz && view.quiz.id === ch.id ? null : { id: ch.id, answers: ch.questions.map(() => null), result: null };
      reopen(true);
    };
  });
  body.querySelectorAll('.vit-quiz-opt').forEach((b) => {
    b.onclick = () => {
      const qi = Number(b.dataset.q), oi = Number(b.dataset.i);
      view.quiz.answers[qi] = oi;
      body.querySelectorAll(`.vit-quiz-opt[data-q="${qi}"]`).forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.i) === oi)));
      $('vit-quiz-submit').disabled = !view.quiz.answers.every((a) => Number.isInteger(a));
    };
  });
  if ($('vit-quiz-submit')) $('vit-quiz-submit').onclick = async () => {
    const ch = chapters.find((c) => c.id === view.quiz.id);
    if (!ch || !view.quiz.answers.every((a) => Number.isInteger(a))) return;
    const r = gradeQuiz(ch, view.quiz.answers);
    view.quiz.result = r;
    const before = xpNow();
    setVitalityQuiz(v4(), ch.id, { correct: r.correct, total: r.total, now: now() });
    await commit();
    reopen(true);
    const xp = xpNow() - before;
    showToast(xp > 0 ? `小測驗全對 +${xp} XP` : `答對 ${r.correct}/${r.total}`);
  };
  if ($('vit-quiz-again')) $('vit-quiz-again').onclick = () => { const ch = chapters.find((c) => c.id === view.quiz.id); view.quiz = { id: ch.id, answers: ch.questions.map(() => null), result: null }; reopen(true); };
  if ($('vit-quiz-close')) $('vit-quiz-close').onclick = () => { view.quiz = null; reopen(false); };
}

/* ---------- 阻力處方、降敏感、頁尾 ---------- */
function resistHtml(D, week) {
  const R = D.resist, row = planForWeek(week, D).resist;
  const started = row && week >= R.startWeek;
  const head = started ? `<p class="vit-k">${esc(row.label)}</p><p>${esc(row.text)}</p><p class="small">強度：${esc(row.intensity)}</p>` : `<p>第 ${R.startWeek} 週開始，每週 ${R.daysPerWeek} 天。</p>`;
  return `<section class="card" id="vit-resist" aria-labelledby="vit-resist-t"><div class="card-head"><h3 class="card-title" id="vit-resist-t">${esc(D.tasks.resist.title)}</h3><span class="tag">不另外計時</span></div>${head}
    <p class="small">${esc(R.role)}${esc(R.coveredBy)}</p>
    <ul class="vit-list small">${(R.rules || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul><p class="small">${esc(R.borg)}</p>
    <p class="vit-links">${whyLink(D.tasks.resist.handbook)}</p></section>`;
}
function referralHtml(D) {
  const F = D.referral, d = F.desensitize;
  return `<section class="card" id="vit-referral" aria-labelledby="vit-referral-t"><div class="card-head"><h3 class="card-title" id="vit-referral-t">${esc(d.title)}</h3></div><p>${esc(d.text)}</p><p class="small">${esc(F.route)}</p><p class="vit-links">${whyLink(d.handbook)}</p></section>`;
}
function footerHtml(v) {
  return `<div class="vit-foot"><div class="btn-row"><button type="button" class="btn" id="vit-redo-safety">重做安全檢查</button>${v.baseline ? '<button type="button" class="btn" id="vit-edit-baseline">改年齡與開始日</button>' : ''}</div>
    <p class="version" id="vit-disclaimer">資料只在這台裝置。一般性參考，不是醫療建議。</p></div>`;
}
function wireFooter() {
  if ($('vit-redo-safety')) $('vit-redo-safety').onclick = () => { view.safetyOpen = true; view.picked = new Set(); view.blocked = false; renderVitality(); window.scrollTo(0, 0); };
  if ($('vit-edit-baseline')) $('vit-edit-baseline').onclick = () => { view.baselineOpen = true; renderVitality(); window.scrollTo(0, 0); };
}

/* ---------- 畫面 ---------- */
export function renderVitality() {
  $('vitality-back-ic').innerHTML = icon('back');
  $('vitality-back').onclick = () => goTo('s-home');
  const body = $('vitality-body');
  const D = vitalityData();
  if (!D) { body.innerHTML = '<section class="card"><p class="small" style="margin:0">讀不到這個模組的資料。連上網路後重新打開 App。</p></section>'; return; }
  const v = vit();
  const day = vitDay();
  const T = vitalityToday(v, D, day);
  const reason = T.locked.reason;

  if (reason === 'disabled') {
    body.innerHTML = '<section class="card"><div class="card-head"><h3 class="card-title">模組還沒開啟</h3></div><p class="small">到設定開啟後就能使用。紀錄會保留。</p><button type="button" class="btn btn-primary" id="vit-go-settings">前往設定</button></section>';
    $('vit-go-settings').onclick = () => goTo('s-settings');
    return;
  }
  if (reason === 'safety' || view.safetyOpen) {
    body.innerHTML = safetyHtml(D, view.safetyOpen && reason !== 'safety');
    wireSafety(D);
    return;
  }
  const pelvic = v.safety && v.safety.pelvicFlag ? `<div class="banner warn" id="vit-pelvic" role="status">${esc(D.safety.results.pelvic)}</div>` : '';
  if (reason === 'baseline' || view.baselineOpen) {
    body.innerHTML = pelvic + baselineHtml(D, v, view.baselineOpen && reason !== 'baseline') + footerHtml({ baseline: null });
    wireBaseline(D);
    wireFooter();
    return;
  }
  if (reason === 'notStarted') {
    const days = dayNumber(v.baseline.startDate) - dayNumber(day);
    body.innerHTML = `${pelvic}<section class="card" id="vit-wait"><div class="card-head"><h3 class="card-title">還沒到開始日</h3><span class="tag vit">還有 ${days} 天</span></div><p class="small" style="margin:0">開始日：${esc(v.baseline.startDate)}。到那天會出現第 0 週的任務。</p></section>${footerHtml(v)}`;
    wireFooter();
    return;
  }

  const plan = planForWeek(T.week, D);
  const head = `<section class="card vit-week" id="vit-week"><div class="card-head"><h3 class="card-title">第 ${T.week} 週</h3><span class="tag vit">${esc(plan.label)}</span></div><p class="vit-focus">${esc(plan.focus)}</p>
    ${plan.past && D.weeks.pastNote ? `<p class="small" id="vit-past">${esc(D.weeks.pastNote)}</p>` : ''}
    ${T.notes.length ? `<ul class="vit-list">${T.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    ${plan.pf && plan.pf.functional && !T.locked.pf ? `<p class="small">日常練習：${esc(plan.pf.functional)}</p>` : ''}</section>`;
  const tasks = `<section class="card" aria-labelledby="vit-tasks-t"><div class="card-head"><h3 class="card-title" id="vit-tasks-t">今日任務</h3><span class="small">點左邊圓圈記錄</span></div><div id="vit-tasks">${T.tasks.map(taskHtml).join('')}</div></section>`;
  const advice = T.advice ? `<section class="card vit-advice" id="vit-advice" role="status"><div class="card-head"><h3 class="card-title">一般性提示</h3></div>${T.advice.texts.map((t) => `<p>${esc(t)}</p>`).join('')}<p class="small">${esc(T.advice.route)}</p></section>` : '';

  body.innerHTML = pelvic + head + tasks + learnHtml(D, T, v) + advice + measureHtml(D, v) + chartsHtml(D, v) + quizHtml(D, v) + resistHtml(D, T.week) + referralHtml(D) + footerHtml(v);
  body.querySelectorAll('.vit-task-check').forEach((b) => { b.onclick = () => checkTask(b.dataset.id); });
  body.querySelectorAll('.vit-task-guide').forEach((b) => { b.onclick = () => startVitalityGuide(b.dataset.id); });
  wireMeasure(D, v);
  wireQuiz(D);
  wireFooter();
}

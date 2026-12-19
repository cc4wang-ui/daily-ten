/* Daily Ten — 活力訓練的三個引導（共用 #guide 浮層與 .inner.guide 版型；契約 runs/vitality-training/contract.md）。
   骨盆底肌：開始前一頁（姿勢、口令、當週可調的選項）→ 照 pfSegments() 逐段跑（收＝圓圈縮小、放＝放大、快收＝脈動）→ 記 1 組。
   有氧：選一般課／間歇課 → 照 aerobicSegments() 逐段跑（段名、段倒數、總剩餘、目標心率、談話測試）→ 記分鐘數；可提早結束。
   停－動：選階段 → 總時間正計時、按「停」開始倒數並計次 → 結束並記錄。畫面上沒有任何興奮度分數。
   時間：倒數與正計時一律由時間戳換算（同 stretch.js）：elapsed＝有效現在 − base；暫停時有效現在凍結在 pausedAt，繼續時 base 往後移。
   健康數字（秒數、次數、分鐘、百分比）與說明文字全部來自 data/vitality.json；這個檔只有按鈕字與版面。
   螢幕恆亮：三個引導跑起來時要求 Wake Lock，不支援就顯示提示（見 wakeOn）。
   完成 → 寫入 state.v4.vitality → toast「+N XP」＋10 秒內可復原 → 回 s-vitality。
   節奏遊戲（D35，契約 runs/pf-rhythm/contract.md）：骨盆底肌的另一種跑法。同一份 pfSegments()，前面加預備拍；
   音符軌往下掉到線上＝該收了。收的時候按住大按鈕、放的時候鬆手、快收每下點 1 次；計分在 js/game/rhythm.js，音樂在 rhythm-audio.js。
   手機量不到肌肉：分數只代表手指的節奏，不影響組數與 XP。做完一樣記 1 組，另存當天最佳準確度（pfBest）。 */
import { $, esc, activeScreen } from './dom.js';
import { icon } from './icons.js';
import { goTo } from './nav.js';
import { summary, rules, vitalityData, v4, commit, now } from './model.js';
import { parseVitality, setVitalityPf, setVitalityPfBest, setVitalityAerobic, addVitalitySs, removeVitalitySs, setVitalitySsStage, VITALITY_LIMITS as VL } from '../state/v4.js';
import { gameDay } from '../game/core.js';
import { vitalityWeek, hrZones, planForWeek, pfSegments, aerobicSegments, ssAdvice } from '../game/vitality.js';
import { rhythmConfig, rhythmChart, noteDeadline, restDeadline, scoreNote, rhythmSummary } from '../game/rhythm.js';
import { createRhythmAudio } from './rhythm-audio.js';
import { showToast, undoMs } from './toast.js';

const TICK_MS = 200; // 畫面更新間隔（不是健康數字）
const SEC = 1000, MIN = 60;
let run = null; // {kind:'pf'|'aerobic'|'ss', mode:'setup'|'run', week, timer, base, paused, pausedAt, …}
export function vitalityGuideOpen() { return !!run; }

/* ---------- 共用（vitality.js 也用） ---------- */
export const vit = () => parseVitality(v4().vitality);
export const vitDay = () => gameDay(now(), rules());
export const fmtClock = (s) => `${Math.floor(s / MIN)}:${String(Math.floor(s % MIN)).padStart(2, '0')}`;
export function whyLink(chapter) {
  const D = vitalityData();
  if (!D || !D.handbookUrl || !chapter) return '';
  return `<a class="vit-why" href="${esc(D.handbookUrl)}" target="_blank" rel="noopener">${icon('external', { size: 16 })}<span>看手冊：〈${esc(chapter)}〉</span></a>`;
}
const xpNow = () => Number(summary().xp?.by?.vitality || 0);
const rerender = () => { const s = activeScreen(); if (s) goTo(s); };
/* 寫入＋存檔＋toast（多拿到的 XP 由 summary 前後相減，不自己算）＋10 秒內可復原。write 回 false／null＝沒寫成。 */
export async function recordWithUndo(label, write, undo) {
  const before = xpNow();
  const res = write();
  if (res === false || res === null) { showToast('沒有記錄，請再試一次'); return false; }
  await commit();
  const gained = xpNow() - before;
  showToast(gained > 0 ? `${label} +${gained} XP` : `${label}，已記錄`, {
    ms: undoMs(),
    action: { label: '復原', run: async () => { undo(res); await commit(); rerender(); } }
  });
  rerender();
  return true;
}

function beep(times) {
  if (v4().settings.sound === false) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = beep.ac || (beep.ac = new AC());
    for (let i = 0; i < times; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = .08; o.connect(g); g.connect(ac.destination); const t = ac.currentTime + i * .18; o.start(t); o.stop(t + .12); }
  } catch { /* 沒聲音也沒關係 */ }
}

/* 螢幕恆亮：引導跑起來才要求 Wake Lock；回到前景時重新要求（系統在切到背景時會自動放掉）。
   不支援或被拒絕（舊版 iOS、省電模式）→ 顯示一行提示。倒數本來就由時間戳換算，螢幕鎖住再回來會自動跟上。 */
let wake = null, wakePending = false; // wakePending：request 還沒回來時不再送第二個（否則會多握一個沒人放的鎖）
const wakeSupported = () => typeof navigator !== 'undefined' && !!navigator.wakeLock && typeof navigator.wakeLock.request === 'function';
function paintWake(ok) { const el = $('vg-wake'); if (el) { el.hidden = ok; el.textContent = ok ? '' : '這台裝置不能保持螢幕恆亮。回到 App 時間會自動跟上。'; } }
async function wakeOn() {
  if (!run || run.mode !== 'run') return;
  if (!wakeSupported()) { paintWake(false); return; }
  try {
    if (wake || wakePending) return;
    wakePending = true;
    let w;
    try { w = await navigator.wakeLock.request('screen'); } finally { wakePending = false; }
    if (!run || run.mode !== 'run' || wake) { try { await w.release(); } catch { /* 已放掉 */ } return; }
    wake = w;
    w.addEventListener('release', () => { if (wake === w) wake = null; });
    paintWake(true);
  } catch { wake = null; paintWake(false); }
}
function wakeOff() { const w = wake; wake = null; if (w) { try { const p = w.release(); if (p && p.catch) p.catch(() => {}); } catch { /* 已放掉 */ } } }
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !run || run.mode !== 'run') return;
    sync(); // 鎖螢幕或切走再回來：先用時間戳把畫面追上
    wakeOn();
  });
}
const WAKE_HINT = '<p class="small vg-wake" id="vg-wake" role="status" hidden></p>';
function tickStart() { sync(); if (!run || run.mode !== 'run') return; run.timer = setInterval(sync, TICK_MS); wakeOn(); }

const effNow = () => (run.paused && run.pausedAt != null ? run.pausedAt : Date.now());
const elapsedMs = () => Math.max(0, effNow() - run.base);
function close() { if (run && run.timer) clearInterval(run.timer); stopRhythm(0.15); run = null; wakeOff(); $('guide').hidden = true; $('guide').innerHTML = ''; }
function exit() { close(); goTo('s-vitality'); }
function togglePause() {
  if (!run || run.mode !== 'run') return;
  if (!run.paused) { run.paused = true; run.pausedAt = Date.now(); }
  else {
    const dt = Date.now() - (run.pausedAt ?? Date.now());
    run.base += dt;
    if (run.stopUntil != null) run.stopUntil += dt;
    run.paused = false; run.pausedAt = null;
  }
  const b = $('vg-pause');
  if (b) { b.innerHTML = `${icon(run.paused ? 'play' : 'pause', { size: 20 })}${run.paused ? '繼續' : '暫停'}`; b.setAttribute('aria-pressed', String(run.paused)); }
  const c = $('vg-circle'); if (c) c.classList.toggle('paused', run.paused);
  if (run.rhythm) { if (run.paused) pressUp(); else if (run.rhythm.audio) run.rhythm.audio.resume(); }
  sync();
}
const frame = (body) => `<div class="inner guide vg"><div class="bar"><button type="button" class="icon-btn" id="vg-exit" aria-label="離開">${icon('close')}</button><span class="timer num" id="vg-bar"></span><span style="width:44px"></span></div>${body}</div>`;
const pauseBtn = () => `<button type="button" class="btn" id="vg-pause" aria-pressed="false">${icon('pause', { size: 20 })}暫停</button>`;
function show(html) {
  $('guide').hidden = false;
  $('guide').innerHTML = frame(html);
  $('guide').scrollTop = 0;
  $('vg-exit').onclick = exit;
  if ($('vg-pause')) $('vg-pause').onclick = togglePause;
}
const setText = (id, text) => { const el = $(id); if (el && el.textContent !== text) el.textContent = text; };
const stepper = (key, label, value, range) => `<div class="vg-opt"><span>${esc(label)}</span><span class="vg-stepper"><button type="button" class="btn" data-step="${key}" data-d="-1" aria-label="${esc(label)}減少"${value <= range.min ? ' disabled' : ''}>−</button><b class="num" id="vg-${key}">${value}</b><button type="button" class="btn" data-step="${key}" data-d="1" aria-label="${esc(label)}增加"${value >= range.max ? ' disabled' : ''}>＋</button></span></div>`;
function wireSteppers(ranges, repaint) {
  $('guide').querySelectorAll('[data-step]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.step, r = ranges[k];
      run.opts[k] = Math.max(r.min, Math.min(r.max, run.opts[k] + Number(b.dataset.d)));
      repaint();
    };
  });
}
function startRun(segs, extra = {}) {
  let acc = 0;
  const ends = segs.map((s) => (acc += s.seconds * SEC));
  Object.assign(run, { mode: 'run', segs, ends, total: acc, base: Date.now(), paused: false, pausedAt: null, idx: -1 }, extra);
}
function sync() {
  if (!run || run.mode !== 'run') return;
  if (run.kind === 'ss') syncSs(); else syncSegments();
}
function syncSegments() {
  const el = elapsedMs();
  if (el >= run.total) { if (run.rhythm) finishRhythm(); else if (run.kind === 'pf') finishPf(); else finishAerobic(false); return; }
  const i = run.ends.findIndex((e) => e > el);
  if (i !== run.idx) {
    const prev = run.idx < 0 ? null : run.segs[run.idx];
    run.idx = i;
    const seg = run.segs[i];
    if (run.rhythm) paintPfSegment(seg); // 節奏遊戲：音樂就是提示，不另外嗶
    else if (run.kind === 'pf') { paintPfSegment(seg); if (prev && seg.kind !== 'fast') beep(1); else if (prev && prev.kind !== 'fast') beep(2); }
    else { paintAerobicSegment(seg, i); if (prev) beep(1); }
  }
  const seg = run.segs[i];
  const left = Math.ceil((run.ends[i] - el) / SEC);
  if (run.kind === 'pf') setText('vg-count', String(seg.kind === 'fast' ? Math.ceil((run.total - el) / SEC) : left));
  else setText('vg-count', fmtClock(left));
  const totalLeft = `剩 ${fmtClock(Math.ceil((run.total - el) / SEC))}`;
  setText('vg-total', totalLeft);
  const bar = $('vg-prog'); if (bar) bar.style.setProperty('--p', (el / run.total).toFixed(3));
  if (run.rhythm) paintRhythm(el);
}

/* ---------- 骨盆底肌 ---------- */
function pfRelax(row, hold) { return hold === row.slow.hold ? row.slow.relax : hold; }
function paintPfSetup() {
  const D = vitalityData(), row = run.row, o = run.opts, C = D.pf.cues || {};
  const holds = [row.slow.hold, ...(row.slow.altHold || [])];
  const segs = pfSegments(run.week, D, o);
  const total = segs.reduce((a, s) => a + s.seconds, 0);
  const holdPick = holds.length > 1 ? `<div class="vg-opt col"><span>慢收節奏</span><div class="vg-choice" role="group" aria-label="慢收節奏">${holds.map((h) => `<button type="button" class="btn" data-hold="${h}" aria-pressed="${o.hold === h}">收 ${h} 秒、放 ${pfRelax(row, h)} 秒</button>`).join('')}</div></div>` : '';
  const slow = row.slow.reps.max > row.slow.reps.min ? stepper('slowReps', '慢收次數', o.slowReps, row.slow.reps) : '';
  const fast = row.fast && row.fast.reps.max > row.fast.reps.min ? stepper('fastReps', '快收次數', o.fastReps, row.fast.reps) : '';
  show(`<p class="step">${esc(row.label)}・${esc(D.tasks.pf.title)}</p><h2>開始前</h2>
    <div class="vg-card"><p class="vg-k">姿勢</p><p class="vg-v">${esc(row.posture)}</p>
      <p class="vg-k">口令重點</p><ul class="vg-list">${[C.hold, C.body, C.breath, C.rule].filter(Boolean).map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <p class="vg-k">這一組</p><p class="vg-v" id="vg-plan">慢收：收 ${o.hold} 秒、放 ${pfRelax(row, o.hold)} 秒 × ${o.slowReps} 下${row.fast ? `<br>快收：${o.fastReps} 下` : ''}<br>約 ${fmtClock(total)}</p>
      ${holdPick}${slow}${fast}</div>
    <div class="vg-card" id="rg-how"><p class="vg-k">節奏遊戲怎麼玩</p><ul class="vg-list">
      <li>長條碰到線：收緊，同時按住大按鈕。長條走完：放鬆，同時鬆手。</li>
      <li>放鬆時手指離開按鈕。放鬆時還按著，那一下會扣分。</li>
      <li>圓點碰到線：快收 1 下，同時點 1 下。連點不算。</li>
      <li>手指跟著肌肉走。手機量不到肌肉，分數只看節奏。</li>
      <li>音樂跟著設定頁的「提示音」。手機開靜音時沒有聲音，照樣能玩。</li></ul>${bestEver() ? `<p class="vg-v" id="rg-setup-best">歷來最佳 <span class="num">${bestEver()}%</span></p>` : ''}</div>
    <button type="button" class="btn btn-primary" id="vg-rhythm">${icon('play', { size: 20 })}開始節奏遊戲</button>
    <button type="button" class="btn" id="vg-start">${icon('play', { size: 20 })}安靜計時（不用按）</button>
    <ul class="vg-list small">${(D.pf.limits || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="vg-links">${whyLink(D.tasks.pf.handbook)}</p>`);
  $('guide').querySelectorAll('[data-hold]').forEach((b) => { b.onclick = () => { run.opts.hold = Number(b.dataset.hold); paintPfSetup(); }; });
  wireSteppers({ slowReps: row.slow.reps, fastReps: row.fast ? row.fast.reps : { min: 0, max: 0 } }, paintPfSetup);
  $('vg-start').onclick = startPf;
  $('vg-rhythm').onclick = startPfRhythm;
}
function startPf() {
  const D = vitalityData();
  const segs = pfSegments(run.week, D, run.opts);
  if (!segs.length) return;
  startRun(segs);
  show(`<p class="step" id="vg-step"></p>
    <div class="ringbar" aria-hidden="true"><i id="vg-prog"></i></div>
    <div class="vg-stage"><i class="vg-circle" id="vg-circle" aria-hidden="true"></i><div class="vg-center"><span id="vg-phase" aria-live="assertive"></span><span id="vg-count" class="num"></span></div></div>
    <p class="vg-rep" id="vg-rep"></p>
    <p class="cue" id="vg-cue"></p>
    <p class="next">${esc(D.pf.cues?.body || '')}${esc(D.pf.cues?.breath || '')}</p>
    <p class="next num" id="vg-total"></p>
    <div class="btn-row">${pauseBtn()}</div>${WAKE_HINT}`);
  tickStart();
}
function paintPfSegment(seg) {
  const C = vitalityData().pf.cues || {};
  const word = seg.kind === 'hold' ? '收' : seg.kind === 'relax' ? '放' : seg.kind === 'lead' ? '預備' : '快收';
  setText('vg-step', seg.kind === 'fast' ? '快收' : seg.kind === 'lead' ? '預備' : '慢收');
  setText('vg-phase', word);
  setText('vg-cue', seg.kind === 'hold' ? C.hold || '' : seg.kind === 'relax' ? C.relax || '' : seg.kind === 'lead' ? '聽倒數的拍子，長條碰到線就開始。' : C.fast || '');
  setText('rg-hint', seg.kind === 'hold' ? '按住' : seg.kind === 'relax' ? '鬆手' : seg.kind === 'lead' ? '先不要按' : '每下點 1 次');
  const c = $('vg-circle');
  if (c) {
    c.style.setProperty('--vg-dur', `${seg.seconds}s`);
    c.classList.toggle('hold', seg.kind === 'hold');
    c.classList.toggle('fast', seg.kind === 'fast');
  }
  const p = $('vg-phase');
  if (p) { p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); }
  paintPfRep();
}
function paintPfRep() {
  const seg = run.segs[run.idx];
  setText('vg-rep', seg.kind === 'lead' ? '' : `第 ${seg.rep} / ${seg.of} 下`);
}
async function finishPf() {
  const date = vitDay();
  const cur = vit().days[date]?.pf || 0;
  const next = Math.min(cur + 1, VL.pf[1]);
  const title = vitalityData().tasks.pf.title;
  close();
  goTo('s-vitality');
  if (next === cur) { showToast('今天的組數已到上限'); return; }
  await recordWithUndo(`${title} 第 ${next} 組`, () => setVitalityPf(v4(), date, next), () => setVitalityPf(v4(), date, cur));
}

/* ---------- 骨盆底肌：節奏遊戲（D35） ---------- */
const LANE_PPS = 36; // 音符軌每秒走幾 px（版面數字，不是健康數字）
const JUDGE = { perfect: '完美', good: '不錯', miss: '漏掉' };
const bestEver = () => Math.max(0, ...Object.values(vit().days).map((d) => d.pfBest || 0));
function startPfRhythm() {
  const D = vitalityData();
  const pf = pfSegments(run.week, D, run.opts);
  if (!pf.length) return;
  const cfg = rhythmConfig(rules());
  const chart = rhythmChart(pf, cfg);
  const audio = v4().settings.sound === false ? null : createRhythmAudio(chart, cfg);
  if (audio) audio.resume(); // 要在這次點擊裡啟動，iOS 才會出聲
  startRun(cfg.leadSeconds > 0 ? [{ kind: 'lead', seconds: cfg.leadSeconds }, ...pf] : pf, { rhythm: { cfg, chart, audio, presses: [], results: [], next: 0, restNext: 0, down: false }, raf: null });
  const px = (ms) => ((ms * LANE_PPS) / SEC).toFixed(1);
  const notes = chart.notes.map((n, i) => (n.type === 'hold'
    ? `<i class="rg-note hold" data-i="${i}" style="bottom:${px(n.t0)}px;height:${px(n.t1 - n.t0)}px"></i>`
    : `<i class="rg-note tap" data-i="${i}" style="bottom:${px(n.t0)}px"></i>`)).join('');
  show(`<p class="step" id="vg-step"></p>
    <div class="ringbar" aria-hidden="true"><i id="vg-prog"></i></div>
    <div class="rg-hud"><span class="rg-acc">準確 <b class="num" id="rg-acc">0%</b></span><span id="rg-judge" aria-live="polite"></span><span class="num" id="rg-combo"></span></div>
    <div class="rg-lane" id="rg-lane" aria-hidden="true" data-audio="${audio ? 'on' : 'off'}"><div class="rg-track" id="rg-track">${notes}</div><i class="rg-line"></i></div>
    <button type="button" class="rg-pad" id="rg-pad" aria-label="收的時候按住，放的時候鬆手"><span id="vg-phase"></span><span id="vg-count" class="num"></span><span id="rg-hint"></span></button>
    <p class="vg-rep" id="vg-rep"></p>
    <p class="cue" id="vg-cue"></p>
    <p class="next num" id="vg-total"></p>
    <div class="btn-row">${pauseBtn()}</div>${WAKE_HINT}`);
  const pad = $('rg-pad');
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch { /* 舊瀏覽器 */ } pressDown(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, pressUp);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('keydown', onRhythmKey);
  document.addEventListener('keyup', onRhythmKey);
  tickStart();
  rafLoop();
}
function rafLoop() {
  if (!run || !run.rhythm || run.mode !== 'run') return;
  sync();
  if (run && run.rhythm && run.mode === 'run') run.raf = requestAnimationFrame(rafLoop);
}
/* 鍵盤：空白鍵＝大按鈕（焦點在其他按鈕上時不搶） */
function onRhythmKey(e) {
  if (e.code !== 'Space' || !run || !run.rhythm || run.mode !== 'run') return;
  const b = e.target && e.target.closest ? e.target.closest('button') : null;
  if (b && b.id !== 'rg-pad') return;
  e.preventDefault();
  if (e.type === 'keydown') { if (!e.repeat) pressDown(); } else pressUp();
}
function pressDown() {
  if (!run || !run.rhythm || run.mode !== 'run' || run.paused || run.rhythm.down) return;
  const R = run.rhythm;
  R.down = true;
  R.presses.push({ down: elapsedMs(), up: null });
  if (R.audio) R.audio.resume();
  const pad = $('rg-pad'); if (pad) pad.classList.add('down');
}
function pressUp() {
  if (!run || !run.rhythm || !run.rhythm.down) return;
  const R = run.rhythm, last = R.presses[R.presses.length - 1];
  R.down = false;
  if (last && last.up == null) last.up = Math.min(elapsedMs(), run.total);
  const pad = $('rg-pad'); if (pad) pad.classList.remove('down');
}
function paintHud(i, res, text) {
  const R = run.rhythm, s = rhythmSummary(R.results, R.cfg);
  setText('rg-acc', `${s.accuracy}%`);
  setText('rg-combo', s.combo > 1 ? `連續 ${s.combo}` : '');
  const j = $('rg-judge');
  if (j) { j.textContent = text || JUDGE[res.label]; j.dataset.l = res.label; j.classList.remove('in'); void j.offsetWidth; j.classList.add('in'); }
  const n = $('rg-track') && $('rg-track').querySelector(`[data-i="${i}"]`);
  if (n) { n.classList.remove('perfect', 'good', 'miss'); n.classList.add(res.label); }
}
function judgeNext(el) {
  const R = run.rhythm, i = R.next;
  const res = scoreNote(R.chart.notes[i], R.presses, R.cfg, el);
  R.results.push(res);
  R.next = i + 1;
  paintHud(i, res);
}
/* 放鬆時段結算：已經定案的長音符，後面的放鬆時段走完時再算一次；放鬆時按著 → 那一條的分數往下改，畫面寫「放鬆時不要按」。
   force＝整輪結束，不等時間，全部結算。 */
function settleRests(el, force) {
  const R = run.rhythm;
  while (R.restNext < R.next) {
    const i = R.restNext, note = R.chart.notes[i], d = restDeadline(note, R.cfg);
    if (d != null && el < d && !force) break;
    R.restNext = i + 1;
    if (d == null) continue;
    const res = scoreNote(note, R.presses, R.cfg, el);
    if (res.score < R.results[i].score) { R.results[i] = res; paintHud(i, res, '放鬆時不要按'); }
  }
}
function paintRhythm(el) {
  const R = run.rhythm;
  const tr = $('rg-track'); if (tr) tr.style.transform = `translateY(${((el * LANE_PPS) / SEC).toFixed(1)}px)`;
  if (R.audio && !run.paused) R.audio.tick(el);
  while (R.next < R.chart.notes.length && el >= noteDeadline(R.chart.notes[R.next], R.cfg)) judgeNext(el);
  settleRests(el, false);
}
function stopRhythm(fadeSec) {
  if (!run || !run.rhythm) return;
  if (run.raf) cancelAnimationFrame(run.raf);
  run.raf = null;
  if (run.rhythm.audio) run.rhythm.audio.stop(fadeSec);
  document.removeEventListener('keydown', onRhythmKey);
  document.removeEventListener('keyup', onRhythmKey);
}
/* 一輪結束：先把還沒定案的音符算完 → 記 1 組與當天最佳 → 顯示結果頁（引導不關，上面有「復原」）。
   按「完成」或離開才回 s-vitality，並跳出一般的 toast（10 秒內可復原）。toast 在浮層底下看不到，所以結果頁自己放復原鈕。 */
async function finishRhythm() {
  const R = run.rhythm, el = run.total, row = run.row;
  pressUp();
  if (R.audio) R.audio.tick(el);
  while (R.next < R.chart.notes.length) judgeNext(el);
  settleRests(el, true);
  const sum = rhythmSummary(R.results, R.cfg);
  if (run.timer) clearInterval(run.timer);
  run.timer = null;
  stopRhythm(2.5);
  wakeOff();
  run.mode = 'result';
  const D = vitalityData(), title = D.tasks.pf.title, date = vitDay();
  const day = vit().days[date] || {};
  const cur = day.pf || 0, prevBest = day.pfBest || 0, next = Math.min(cur + 1, VL.pf[1]);
  const c = sum.counts;
  show(`<p class="step">${esc(row.label)}・節奏遊戲</p><h2>這一組做完了</h2>
    <div class="rg-grade" id="rg-grade">${esc(sum.grade)}</div>
    <div class="count num" id="rg-final">${sum.accuracy}%</div>
    <p class="vg-rep" id="rg-stats">完美 ${c.perfect}・不錯 ${c.good}・漏掉 ${c.miss}・最多連續 ${sum.maxCombo} 下</p>
    <p class="cue" id="rg-best"></p>
    <p class="next" id="rg-saved" role="status"></p>
    <p class="next">分數只看手指的節奏。肌肉有沒有收對，用鏡子確認。</p>
    <div class="btn-row"><button type="button" class="btn btn-primary" id="rg-done">完成</button></div>
    <div class="btn-row" id="rg-more"><button type="button" class="btn" id="rg-again">再玩一組</button><button type="button" class="btn" id="rg-undo" hidden>復原這一組</button></div>`);
  const isResult = () => !!run && run.mode === 'result' && run.rhythm === R;
  const paintBest = () => { const today = vit().days[date]?.pfBest || 0, ever = bestEver(); setText('rg-best', ever ? `今天最佳 ${today}%・歷來最佳 ${ever}%` : ''); };
  let saved = null; // { label }：這一組有記進去而且還沒復原
  const undo = async () => {
    if (!saved) return;
    saved = null;
    setVitalityPf(v4(), date, cur);
    setVitalityPfBest(v4(), date, prevBest);
    await commit();
    if (isResult()) { setText('rg-saved', '已復原，這一組沒有記錄。'); paintBest(); const u = $('rg-undo'); if (u) u.hidden = true; }
  };
  const leave = () => {
    const s = saved;
    close();
    goTo('s-vitality');
    if (s) showToast(s.label, { ms: undoMs(), action: { label: '復原', run: async () => { await undo(); rerender(); } } });
  };
  $('vg-exit').onclick = leave;
  $('rg-done').onclick = leave;
  $('rg-undo').onclick = undo;
  $('rg-again').onclick = () => { close(); if (!startVitalityGuide('pf')) goTo('s-vitality'); };
  if (next === cur) { setText('rg-saved', '今天的組數已到上限，這一組沒有記錄。'); paintBest(); return; }
  const before = xpNow();
  if (!setVitalityPf(v4(), date, next)) { setText('rg-saved', '沒有記錄，請再試一次。'); paintBest(); return; }
  if (sum.accuracy > prevBest && sum.accuracy >= VL.pfBest[0]) setVitalityPfBest(v4(), date, Math.min(sum.accuracy, VL.pfBest[1]));
  await commit();
  const gained = xpNow() - before;
  saved = { label: gained > 0 ? `${title} 第 ${next} 組 +${gained} XP` : `${title} 第 ${next} 組，已記錄` };
  if (!isResult()) return;
  setText('rg-saved', `已記錄：今天第 ${next} 組${gained > 0 ? `，+${gained} XP` : ''}。`);
  const u = $('rg-undo'); if (u) u.hidden = false;
  paintBest();
}

/* ---------- 有氧 ---------- */
function aerobicSegs() {
  const D = vitalityData();
  return aerobicSegments(run.opts.kind, run.opts.minutes, D, run.zones, { week: run.week });
}
function stopSignsHtml() {
  const S = vitalityData().aerobic.stop;
  if (!S) return '';
  return `<ul class="vg-list small vg-stopsigns" id="vg-stopsigns">${(S.signs || []).map((t) => `<li>${esc(t)}</li>`).join('')}<li><b>${esc(S.action || '')}</b></li></ul>`;
}
function paintAerobicSetup() {
  const D = vitalityData(), A = D.aerobic, row = run.row, o = run.opts, I = A.interval;
  const hasInterval = !!row.intervalPerWeek;
  const kinds = hasInterval ? `<div class="vg-choice" role="group" aria-label="課程">
      <button type="button" class="btn" data-kind="steady" aria-pressed="${o.kind === 'steady'}">一般課 ${o.minutes} 分鐘</button>
      <button type="button" class="btn" data-kind="interval" aria-pressed="${o.kind === 'interval'}">間歇課 ${I.totalMin} 分鐘</button></div>` : '';
  const segs = aerobicSegs();
  const detail = o.kind === 'interval'
    ? `${esc(I.names.warm)} ${I.warm} 分 →（${esc(I.names.work)} ${I.work} 分＋${esc(I.names.easy)} ${I.easy} 分）× ${I.rounds} → ${esc(I.names.cool)} ${I.cool} 分`
    : `${esc(A.steadyName)} ${o.minutes} 分鐘`;
  const hr = segs.map((s) => s.hrText).find(Boolean);
  const talk = o.kind === 'interval' ? I.talk.work : D.hr.talk.moderate;
  show(`<p class="step">${esc(row.label)}・${esc(D.tasks.aerobic.title)}</p><h2>開始前</h2>
    <div class="vg-card">${kinds}
      ${o.kind === 'steady' && row.minutes.max > row.minutes.min ? stepper('minutes', '分鐘數', o.minutes, row.minutes) : ''}
      <p class="vg-k">這一課</p><p class="vg-v">${detail}</p>
      ${hr ? `<p class="vg-k">目標心率</p><p class="vg-v">${esc(hr)}</p>` : ''}
      <p class="vg-k">談話測試</p><p class="vg-v">${esc(talk)}</p>
      <ul class="vg-list">${[o.kind === 'steady' ? A.warmup?.text : '', o.kind === 'steady' ? A.cooldown?.text : '', D.hr.note].filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
    <button type="button" class="btn btn-primary" id="vg-start">${icon('play', { size: 20 })}開始</button>
    <p class="vg-k left">出現這些情況就停</p>${stopSignsHtml()}
    <p class="vg-links">${whyLink(D.tasks.aerobic.handbook)}</p>`);
  $('guide').querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { run.opts.kind = b.dataset.kind; paintAerobicSetup(); }; });
  wireSteppers({ minutes: row.minutes }, paintAerobicSetup);
  $('vg-start').onclick = startAerobic;
}
function startAerobic() {
  const segs = aerobicSegs();
  if (!segs.length) return;
  startRun(segs);
  show(`<p class="step" id="vg-step"></p>
    <div class="ringbar" aria-hidden="true"><i id="vg-prog"></i></div>
    <h2 id="vg-phase" aria-live="polite"></h2>
    <p class="vg-rep" id="vg-rep"></p>
    <div class="count num" id="vg-count" aria-live="off"></div>
    <p class="vg-hr" id="vg-hr"></p>
    <p class="cue" id="vg-talk"></p>
    <p class="next" id="vg-next"></p>
    <p class="next num" id="vg-total"></p>
    <div class="btn-row">${pauseBtn()}<button type="button" class="btn" id="vg-finish">提早結束</button></div>${WAKE_HINT}
    ${stopSignsHtml()}`);
  $('vg-finish').onclick = () => finishAerobic(true);
  tickStart();
}
function paintAerobicSegment(seg, i) {
  const next = run.segs[i + 1];
  setText('vg-step', `第 ${i + 1} / ${run.segs.length} 段`);
  setText('vg-phase', seg.name);
  setText('vg-rep', seg.round ? `第 ${seg.round} / ${seg.of} 回` : '');
  setText('vg-hr', seg.hrText ? `目標心率：${seg.hrText}` : '');
  setText('vg-talk', seg.talk || '');
  setText('vg-next', next ? `下一段：${next.name} ${fmtClock(next.seconds)}` : '最後一段');
}
async function finishAerobic(early) {
  const minutes = Math.floor((early ? Math.min(elapsedMs(), run.total) : run.total) / SEC / MIN);
  const kind = run.opts.kind;
  const date = vitDay();
  const day = vit().days[date] || {};
  const prev = day.aerobicMin || 0, prevKind = day.aerobicKind || null;
  const title = vitalityData().tasks.aerobic.title;
  close();
  goTo('s-vitality');
  if (minutes < 1) { showToast('不到 1 分鐘，沒有記錄'); return; }
  const total = Math.min(prev + minutes, VL.aerobicMin[1]);
  await recordWithUndo(`${title} ${minutes} 分鐘`, () => setVitalityAerobic(v4(), date, { minutes: total, kind }), () => setVitalityAerobic(v4(), date, { minutes: prev, kind: prevKind }));
}

/* ---------- 停－動 ---------- */
function paintSsSetup() {
  const D = vitalityData(), S = D.ss, v = vit();
  const stage = S.stages.find((s) => s.stage === v.ss.stage) || S.stages[0];
  const adv = ssAdvice(v, D);
  run.stage = stage.stage;
  show(`<p class="step">${esc(D.tasks.ss.title)}</p><h2>選階段</h2>
    <div class="vg-stages" role="group" aria-label="階段">${S.stages.map((s) => `<button type="button" class="btn" data-stage="${s.stage}" aria-pressed="${s.stage === stage.stage}" aria-label="階段 ${s.stage}：${esc(s.name)}">${s.stage}</button>`).join('')}</div>
    <div class="vg-card"><p class="vg-k">階段 ${stage.stage}：${esc(stage.name)}</p><p class="vg-v">${esc(stage.how)}</p><p class="vg-v">${esc(stage.rounds)}</p>
      <p class="vg-k">進下一階段</p><p class="vg-v">${esc(stage.advance)}</p>
      ${adv.canAdvance ? `<p class="vg-advice" id="vg-advance">${esc(adv.text)}<br><span class="tag">${esc(adv.evidence)}</span></p>` : ''}</div>
    <button type="button" class="btn btn-primary" id="vg-start">${icon('play', { size: 20 })}開始</button>
    <div class="vg-card"><p class="vg-k">開始前</p><p class="vg-v">${esc(S.precheck || '')}</p><p class="vg-k">做法</p><ol class="vg-list">${(S.steps || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      <p class="small">${esc(S.evidence || '')}</p></div>
    <p class="vg-links">${whyLink(D.tasks.ss.handbook)}</p>`);
  $('guide').querySelectorAll('[data-stage]').forEach((b) => {
    b.onclick = async () => {
      const n = Number(b.dataset.stage);
      if (n === run.stage) return;
      if (setVitalitySsStage(v4(), n)) await commit();
      if (run && run.kind === 'ss' && run.mode === 'setup') paintSsSetup();
    };
  });
  $('vg-start').onclick = startSs;
}
function startSs() {
  const D = vitalityData(), S = D.ss;
  const stage = S.stages.find((s) => s.stage === run.stage) || S.stages[0];
  Object.assign(run, { mode: 'run', base: Date.now(), paused: false, pausedAt: null, stops: 0, stopUntil: null, stopBeeped: false });
  show(`<p class="step">階段 ${stage.stage}：${esc(stage.name)}</p>
    <p class="vg-k">總時間</p>
    <div class="count num" id="vg-total" aria-live="off">0:00</div>
    <p class="vg-rep" id="vg-phase" aria-live="polite"></p>
    <p class="vg-pausecount num" id="vg-count" aria-live="off"></p>
    <button type="button" class="btn btn-primary vg-stopbtn" id="vg-stop">停</button>
    <p class="vg-rep">已停 <b class="num" id="vg-stops">0</b> 次</p>
    <div class="btn-row">${pauseBtn()}<button type="button" class="btn" id="vg-finish">結束並記錄</button></div>${WAKE_HINT}`);
  $('vg-stop').onclick = () => {
    if (run.stopUntil == null) {
      run.stops = Math.min(run.stops + 1, VL.stops[1]);
      run.stopUntil = effNow() + S.pauseSec * SEC;
      run.stopBeeped = false;
    } else run.stopUntil = null;
    sync();
  };
  $('vg-finish').onclick = finishSs;
  tickStart();
}
function syncSs() {
  setText('vg-total', fmtClock(Math.floor(elapsedMs() / SEC)));
  setText('vg-stops', String(run.stops));
  if (run.stopUntil == null) {
    setText('vg-phase', '進行中');
    setText('vg-count', '');
    setText('vg-stop', '停');
    return;
  }
  const left = Math.max(0, Math.ceil((run.stopUntil - effNow()) / SEC));
  if (left <= 0) {
    if (!run.stopBeeped) { run.stopBeeped = true; beep(2); }
    setText('vg-phase', '可以繼續');
    setText('vg-count', '0');
    setText('vg-stop', '繼續');
  } else {
    setText('vg-phase', '停');
    setText('vg-count', String(left));
    setText('vg-stop', '提早繼續');
  }
}
async function finishSs() {
  const seconds = Math.min(Math.floor(elapsedMs() / SEC), VL.seconds[1]);
  const stops = Math.min(run.stops, VL.stops[1]);
  const stage = run.stage;
  const date = vitDay();
  const title = vitalityData().tasks.ss.title;
  close();
  goTo('s-vitality');
  await recordWithUndo(`${title} ${fmtClock(seconds)}`, () => addVitalitySs(v4(), { date, stage, stops, seconds, now: now() }), (id) => removeVitalitySs(v4(), id));
}

/* ---------- 入口 ---------- */
export function startVitalityGuide(id) {
  const D = vitalityData();
  if (!D || run) return false;
  const v = vit();
  if (!v.enabled || !v.safety || !v.baseline) return false;
  const week = vitalityWeek(v.baseline.startDate, vitDay());
  if (week == null) return false;
  const plan = planForWeek(week, D);
  if (id === 'pf') {
    if (v.safety.pelvicFlag || !plan.pf || !plan.pf.slow) return false;
    const row = plan.pf;
    run = { kind: 'pf', mode: 'setup', week, row, timer: null, opts: { hold: row.slow.hold, slowReps: row.slow.reps.min, fastReps: row.fast ? row.fast.reps.min : 0 } };
    paintPfSetup();
    return true;
  }
  if (id === 'aerobic') {
    if (!plan.aerobic || !plan.aerobic.minutes) return false;
    const row = plan.aerobic;
    run = { kind: 'aerobic', mode: 'setup', week, row, timer: null, zones: hrZones(v.baseline.age, D), opts: { kind: 'steady', minutes: row.minutes.min } };
    paintAerobicSetup();
    return true;
  }
  if (id === 'ss') {
    if (v.safety.pelvicFlag || v.showSs === false || !D.ss || !Array.isArray(D.ss.stages) || !D.ss.stages.length) return false;
    run = { kind: 'ss', mode: 'setup', week, timer: null, stage: v.ss.stage };
    paintSsSetup();
    return true;
  }
  return false;
}

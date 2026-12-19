/* Daily Ten — 骨盆底肌節奏遊戲的畫面（太鼓式，D36；契約 runs/pf-taiko/contract.md）。
   上面：過關量表、分數。中間：橫向音符軌，音符由右往左流向左邊的判定圈；圈上方跳「良／可／不可」，圈下方是連擊數。
   下面：一面鼓。中間紅色大圓「咚」＝收；左右藍色鼓邊「咔」＝放。兩手拇指可以玩。鍵盤：F／J／空白＝咚，D／K＝咔。
   這個檔只管畫面與輸入：譜面與計分在 js/game/rhythm.js，音樂與打擊音在 rhythm-audio.js，時間、暫停、存檔在 vitality-guide.js。
   音符：只建立畫面內的元素，每一格更新各自的 transform（不做一條很寬的軌道）。動畫只動 transform／opacity。
   減少動態（prefers-reduced-motion）：判定圈不脈動、打中不爆開；音符軌照走（它是計時指示，不是裝飾）。
   所有數字（捲動速度、判定圈位置）來自 data/game.json；收放秒數來自譜面。這裡沒有健康數字。 */
import { $, esc } from './dom.js';
import { icon } from './icons.js';
import { phaseAt } from '../game/rhythm.js';

const JUDGE = { good: '良', ok: '可', miss: '不可' };
const PHASE = { lead: '預備', hold: '收', relax: '放', fast: '快收' };
const KEYS = { KeyF: ['don', 'rg-don'], KeyJ: ['don', 'rg-don'], Space: ['don', 'rg-don'], KeyD: ['ka', 'rg-ka-l'], KeyK: ['ka', 'rg-ka-r'] };
/* 版面與過場的數字（px、毫秒），不是健康數字 */
const EDGE = 90, CAP = 48, CAP_PAD = 21, GRID = 6, JUDGE_MS = 560, BANNER_MS = 950, PULSE = 0.1, BURSTS = 3, SOUND_CHECK_MS = 250, SEC = 1000;

const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

/* 開始前頁的「節奏遊戲」卡：圖例、曲子、聲音狀態。按鈕由 vitality-guide.js 接上。 */
export function rhythmSetupHtml({ songs, song, best }) {
  return `<div class="vg-card rg-how" id="rg-how"><p class="vg-k">節奏遊戲怎麼玩</p>
    <ul class="rg-legend">
      <li><span class="rg-ico" aria-hidden="true"><i class="rg-dot don">收</i><i class="rg-dash don"></i></span><span><b>紅色＝收。</b>碰到圈圈時按中間的「咚」。長條要按住，按到走完。</span></li>
      <li><span class="rg-ico" aria-hidden="true"><i class="rg-dot ka">放</i></span><span><b>藍色＝放。</b>碰到圈圈時打旁邊的「咔」。長條結尾的大藍圈：放開「咚」，再打「咔」。</span></li>
    </ul>
    <ul class="vg-list small">
      <li>放鬆時不要碰「咚」。碰了連擊歸零，量表倒扣。</li>
      <li>手指跟著肌肉走。手機量不到肌肉，分數只看節奏。</li></ul>
    <p class="vg-k">曲子</p>
    <div class="rg-songs" role="group" aria-label="曲子">${songs.map((s) => `<button type="button" class="btn" data-song="${esc(s.id)}" aria-pressed="${s.id === song}">${esc(s.label)}</button>`).join('')}</div>
    <div class="rg-soundrow" id="rg-soundrow"></div>
    ${best ? `<p class="vg-v" id="rg-setup-best">歷來最佳 <span class="num">${best}%</span></p>` : ''}</div>`;
}
/* 聲音狀態列：關著的時候寫明，並給一顆就地打開的按鈕 */
export function rhythmSoundRowHtml(soundOn) {
  return soundOn
    ? `<span id="rg-sound-state">${icon('check', { size: 18 })}音樂：開。iPhone 開靜音也會出聲。</span>`
    : '<span id="rg-sound-state">音樂關閉中（設定頁的「提示音」是關的）。</span><button type="button" class="btn btn-sm" id="rg-sound-on">打開音樂</button>';
}

/* 遊戲畫面。audio＝'on'（有音樂）｜'off'（提示音關閉）｜'none'（這台裝置不能合成聲音） */
export function rhythmStageHtml({ cfg, audio }) {
  const line = Math.round(cfg.gauge.clearAt * 100);
  return `<div class="rg" id="rg-stage" data-phase="lead" data-audio="${audio}">
    <div class="rg-top">
      <span class="rg-gauge-k" id="rg-gauge-k">過關</span>
      <div class="rg-gauge" id="rg-gauge" role="progressbar" aria-label="過關量表" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="rg-gauge-bar"><i id="rg-gauge-fill"></i></span><b class="rg-gauge-line" style="left:${line}%"></b></div>
      <div class="rg-score"><span>分數</span><b class="num" id="rg-score">0</b></div>
    </div>
    <div class="rg-lanewrap">
      <div class="rg-over"><span class="rg-judge" id="rg-judge"></span><span class="rg-banner" id="rg-banner" aria-live="polite"></span></div>
      <div class="rg-lane" id="rg-lane" aria-hidden="true">
        <i class="rg-tint don"></i><i class="rg-tint ka"></i><i class="rg-flash" id="rg-flash"></i>
        ${'<i class="rg-grid"></i>'.repeat(GRID)}
        <div class="rg-notes" id="rg-notes"></div>
        <i class="rg-fade"></i>
        ${'<i class="rg-burst"></i>'.repeat(BURSTS)}
        <div class="rg-ring" id="rg-ring"><i class="rg-ring-glow"></i><span class="num" id="rg-hold-left"></span></div>
        <span class="rg-paused" id="rg-paused">暫停中</span>
      </div>
    </div>
    <div class="rg-info">
      <span class="rg-combo num" id="rg-combo"></span>
      <span class="rg-phase"><b id="vg-phase"></b><span class="num" id="vg-count"></span></span>
      <span class="rg-rep" id="vg-rep"></span>
    </div>
    <p class="rg-cue" id="vg-cue"></p>
    <div class="rg-drum" id="rg-drum">
      <button type="button" class="rg-pad ka l" id="rg-ka-l" data-k="ka" aria-label="咔（放）：左邊鼓邊"><b>咔</b><span>放</span></button>
      <button type="button" class="rg-pad ka r" id="rg-ka-r" data-k="ka" aria-label="咔（放）：右邊鼓邊"><b>咔</b><span>放</span></button>
      <button type="button" class="rg-pad don" id="rg-don" data-k="don" aria-label="咚（收）：長條要按住"><b>咚</b><span>收</span></button>
      <i class="rg-ripple" id="rg-ripple"></i>
    </div>
  </div>`;
}

/* 把畫面接上遊戲。o＝{ chart, cfg, game, audio, songLabel, cues, elapsed(), active() }
   elapsed()＝這一輪已經過了幾毫秒（暫停時停住）；active()＝正在進行而且沒有暫停。
   回 { frame(el), releaseAll(), setPaused(bool), destroy() }。 */
export function mountRhythmStage(o) {
  const { chart, cfg, game, audio } = o;
  const stage = $('rg-stage'), lane = $('rg-lane'), layer = $('rg-notes'), ring = $('rg-ring'), judgeEl = $('rg-judge'), banner = $('rg-banner');
  const bursts = [...lane.querySelectorAll('.rg-burst')], grid = [...lane.querySelectorAll('.rg-grid')];
  const pads = [...stage.querySelectorAll('.rg-pad')];
  const notes = chart.notes, els = new Array(notes.length).fill(null), gone = new Array(notes.length).fill(false);
  const pps = cfg.scrollPxPerSec / SEC, reduced = reducedMotion();
  const pointers = new Map(), keys = new Map();
  let laneW = 0, hitX = 0, lo = 0, spanIdx = -2, judgeUntil = 0, bannerUntil = 0, flashUntil = 0, burstNext = 0, shown = { score: -1, combo: -1, gauge: -1, count: '', left: '', sound: '' }, soundAt = -SOUND_CHECK_MS, dead = false, lastEl = 0;

  function measure() {
    laneW = lane.clientWidth || 0;
    hitX = Math.round((laneW * cfg.hitLinePct) / 100);
    stage.style.setProperty('--rg-hit', `${hitX}px`);
  }
  const setText = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  /* ----- 音符 ----- */
  function makeNote(i) {
    const n = notes[i], el = document.createElement('i');
    if (n.type === 'head') {
      const h = chart.holds[n.hold];
      el.className = 'rg-bar';
      el.style.width = `${Math.round((h.t1 - h.t0) * pps) + CAP}px`;
      el.innerHTML = `<b>收</b>${h.ticks.map((t) => `<u style="left:${(CAP_PAD + (t - h.t0) * pps).toFixed(1)}px"></u>`).join('')}`;
    } else {
      el.className = `rg-n ${n.color}${n.big ? ' big' : ''}${n.type === 'breath' ? ' breath' : ''}`;
      if (n.type !== 'breath') el.innerHTML = `<b>${n.color === 'don' ? '收' : '放'}</b>`;
    }
    el.dataset.i = String(i);
    const j = game.judgedAt(i);
    if (j === 'miss') el.classList.add('miss');
    layer.appendChild(el);
    return el;
  }
  function drop(i) { if (els[i]) { els[i].remove(); els[i] = null; } gone[i] = true; }
  function layout(el) {
    /* 拍線：每一拍一條，跟音符一起走（沒有音符時也看得出速度） */
    const first = Math.ceil((el - hitX / pps) / chart.beat);
    for (let k = 0; k < grid.length; k++) grid[k].style.transform = `translate3d(${(hitX + ((first + k) * chart.beat - el) * pps).toFixed(1)}px,0,0)`;
    while (lo < notes.length && gone[lo]) lo += 1;
    for (let i = lo; i < notes.length; i++) {
      const n = notes[i], x = hitX + (n.t - el) * pps;
      if (x > laneW + EDGE) break;
      if (gone[i]) continue;
      const tail = n.type === 'head' ? hitX + (n.t1 - el) * pps : x;
      if (tail < -EDGE) { drop(i); continue; }
      const node = els[i] || (els[i] = makeNote(i));
      node.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    }
  }

  /* ----- 回饋 ----- */
  function burst(kind) {
    if (reduced) return;
    const b = bursts[burstNext++ % bursts.length];
    b.dataset.l = kind;
    restart(b, 'go');
  }
  function showJudge(label, text) {
    judgeEl.textContent = text || JUDGE[label];
    judgeEl.dataset.l = label;
    restart(judgeEl, 'show');
    judgeUntil = lastEl + JUDGE_MS;
  }
  function showBanner(text, kind) {
    banner.textContent = text;
    banner.dataset.l = kind;
    restart(banner, 'show');
    bannerUntil = lastEl + BANNER_MS;
  }
  function apply(events) {
    if (!events.length) return;
    for (const e of events) {
      if (e.type === 'judge') {
        const node = els[e.i];
        if (e.label === 'miss') { if (node) node.classList.add('miss'); showJudge('miss'); }
        else {
          if (e.note.type === 'head') { if (node) node.classList.add('hit'); } else drop(e.i);
          burst(e.note.big ? `${e.label}-big` : e.label);
          showJudge(e.label, e.held ? '可（先放開咚）' : '');
        }
      } else if (e.type === 'tick') { if (e.hit) burst('tick'); }
      else if (e.type === 'wrong') {
        showJudge('miss', '放鬆');
        showBanner(e.why === 'hold' ? '放開「咚」，放鬆' : '放鬆時不要碰「咚」', 'wrong');
        if (!reduced) { restart($('rg-flash'), 'go'); flashUntil = lastEl + JUDGE_MS; }
      } else if (e.type === 'cheer') showBanner(`連擊 ${e.combo}！`, 'cheer');
    }
    hud();
  }
  function hud() {
    const s = game.summary();
    if (s.score !== shown.score) { shown.score = s.score; setText($('rg-score'), String(s.score)); }
    if (s.combo !== shown.combo) {
      shown.combo = s.combo;
      const c = $('rg-combo');
      setText(c, s.combo >= 2 ? `連擊 ${s.combo}` : '');
      if (s.combo >= 2 && !reduced) restart(c, 'pop');
    }
    const g = Math.round(s.gauge * 100);
    if (g !== shown.gauge) {
      shown.gauge = g;
      $('rg-gauge-fill').style.transform = `scaleX(${(g / 100).toFixed(2)})`;
      $('rg-gauge').setAttribute('aria-valuenow', String(g));
      stage.classList.toggle('clear', s.clear);
    }
  }
  function paintPhase(span, el) {
    const kind = span ? span.kind : el >= chart.total ? 'done' : 'lead';
    stage.dataset.phase = kind;
    setText($('vg-phase'), kind === 'done' ? '完成' : PHASE[kind] || '');
    setText($('vg-cue'), kind === 'done' ? '' : (o.cues && o.cues[kind]) || '');
    setText($('vg-rep'), span && span.rep ? `第 ${span.rep} / ${span.of} 下` : '');
    if (kind === 'done') showBanner('完成！', 'cheer');
  }
  function paintSound(el) {
    if ((el - soundAt < SOUND_CHECK_MS && shown.sound) || stage.classList.contains('paused')) return; // 暫停時音樂本來就停著，不用提醒
    soundAt = el;
    const b = $('rg-sound');
    if (!b) return;
    const state = !audio ? stage.dataset.audio : audio.running ? 'on' : 'tap';
    if (state === shown.sound) return;
    shown.sound = state;
    b.dataset.s = state;
    b.disabled = state !== 'tap';
    b.textContent = state === 'on' ? `♪ ${o.songLabel || '音樂'}` : state === 'tap' ? '點一下開聲音' : state === 'off' ? '音樂關閉中' : '這台裝置沒有音樂';
  }

  /* ----- 每一格 ----- */
  function frame(el) {
    if (dead) return;
    lastEl = el;
    apply(game.advance(el));
    layout(el);
    if (!reduced) ring.style.transform = `scale(${(1 + PULSE * (1 - (el % chart.beat) / chart.beat) ** 2).toFixed(3)})`;
    const span = phaseAt(chart, el), idx = span ? span.index : el >= chart.total ? -3 : -1;
    if (idx !== spanIdx) { spanIdx = idx; paintPhase(span, el); }
    let count = '';
    if (span && span.kind === 'lead') { const beats = Math.ceil((span.t1 - el) / chart.beat); count = beats <= 4 ? String(beats) : ''; }
    else if (span && span.kind === 'fast') count = '';
    else if (span) count = String(Math.ceil((span.t1 - el) / SEC));
    if (count !== shown.count) { shown.count = count; setText($('vg-count'), count); }
    const hi = game.holdAt(el), on = hi >= 0 && game.donDown;
    ring.classList.toggle('on', on);
    const left = on ? String(Math.ceil((chart.holds[hi].t1 - el) / SEC)) : '';
    if (left !== shown.left) { shown.left = left; setText($('rg-hold-left'), left); }
    if (hi >= 0) { const bar = els[chart.holds[hi].head]; if (bar) bar.classList.toggle('on', on); }
    if (judgeUntil && el >= judgeUntil) { judgeUntil = 0; judgeEl.classList.remove('show'); }
    if (bannerUntil && el >= bannerUntil) { bannerUntil = 0; banner.classList.remove('show'); }
    if (flashUntil && el >= flashUntil) { flashUntil = 0; $('rg-flash').classList.remove('go'); }
    paintSound(el);
  }

  /* ----- 輸入：按下的瞬間就出聲、就判定 ----- */
  function input(kind, down) {
    const t = o.elapsed();
    lastEl = Math.max(lastEl, t);
    if (!down) { apply(game.release(kind, t)); return; }
    if (audio) { audio.resume(); audio.hit(kind); }
    if (kind === 'don' && !reduced) restart($('rg-ripple'), 'go');
    apply(game.press(kind, t));
  }
  const padDown = (pad) => pad.classList.add('down');
  const padUp = (pad) => { if (![...pointers.values()].some((p) => p.pad === pad) && ![...keys.values()].some((k) => k.pad === pad)) pad.classList.remove('down'); };
  function onDown(e) {
    const pad = e.currentTarget;
    e.preventDefault();
    if (audio) audio.resume();
    if (!o.active() || pointers.has(e.pointerId)) return;
    try { pad.setPointerCapture(e.pointerId); } catch { /* 舊瀏覽器或測試送的事件 */ }
    pointers.set(e.pointerId, { kind: pad.dataset.k, pad });
    padDown(pad);
    input(pad.dataset.k, true);
  }
  function onUp(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    padUp(p.pad);
    input(p.kind, false);
  }
  function onKey(e) {
    const map = KEYS[e.code];
    if (!map || e.ctrlKey || e.metaKey || e.altKey) return;
    const btn = e.target && e.target.closest ? e.target.closest('button,a,input,select,textarea') : null;
    if (btn && !btn.classList.contains('rg-pad')) return; // 焦點在其他按鈕上時不搶（空白鍵照樣能按暫停）
    e.preventDefault();
    if (e.type === 'keydown') {
      if (e.repeat || keys.has(e.code) || !o.active()) return;
      const pad = $(map[1]);
      keys.set(e.code, { kind: map[0], pad });
      padDown(pad);
      input(map[0], true);
    } else {
      const k = keys.get(e.code);
      if (!k) return;
      keys.delete(e.code);
      padUp(k.pad);
      input(k.kind, false);
    }
  }
  const noMenu = (e) => e.preventDefault();
  for (const pad of pads) {
    pad.addEventListener('pointerdown', onDown);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, onUp);
    pad.addEventListener('contextmenu', noMenu);
    pad.addEventListener('click', noMenu);
  }
  $('rg-drum').addEventListener('touchstart', noMenu, { passive: false }); // iOS：不捲動、不放大、不跳選單
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKey);
  window.addEventListener('resize', measure);
  const sound = $('rg-sound');
  if (sound) sound.onclick = () => { if (audio) audio.resume(); };

  measure();
  hud();
  frame(o.elapsed());

  return {
    frame,
    /* 全部手指放開（暫停、切走、結束時用） */
    releaseAll() {
      pointers.clear(); keys.clear();
      for (const pad of pads) pad.classList.remove('down');
      apply(game.releaseAll(o.elapsed()));
    },
    setPaused(paused) { stage.classList.toggle('paused', !!paused); },
    destroy() {
      if (dead) return;
      dead = true;
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKey);
      window.removeEventListener('resize', measure);
    }
  };
}

/* 結果頁的內容（按鈕與存檔由 vitality-guide.js 接上） */
export function rhythmResultHtml({ label, sum, clearAt }) {
  const c = sum.counts;
  return `<p class="step">${esc(label)}・節奏遊戲</p>
    <h2 id="rg-result" data-clear="${sum.clear ? '1' : '0'}">${sum.clear ? '過關！' : '這一組做完了，再挑戰'}</h2>
    <div class="rg-res">
      <div class="rg-grade" id="rg-grade" data-g="${esc(sum.grade)}">${esc(sum.grade)}</div>
      <dl class="rg-res-main">
        <div><dt>分數</dt><dd class="num" id="rg-final-score">${sum.score}</dd></div>
        <div><dt>準確度</dt><dd class="num" id="rg-final">${sum.accuracy}%</dd></div>
        <div><dt>最大連擊</dt><dd class="num" id="rg-max-combo">${sum.maxCombo}</dd></div>
      </dl>
    </div>
    <p class="vg-rep rg-stats" id="rg-stats"><span data-l="good">良 ${c.good}</span><span data-l="ok">可 ${c.ok}</span><span data-l="miss">不可 ${c.miss}</span></p>
    <p class="next" id="rg-stats2">按住的拍 ${sum.ticks.hit} / ${sum.ticks.total}${sum.wrong ? `・沒放鬆 ${sum.wrong} 次` : ''}・量表 ${Math.round(sum.gauge * 100)}%（過關線 ${Math.round(clearAt * 100)}%）</p>
    <p class="cue" id="rg-best"></p>
    <p class="next" id="rg-saved" role="status"></p>
    <p class="next">分數只看手指的節奏。肌肉有沒有收對，用鏡子確認。</p>
    <div class="btn-row"><button type="button" class="btn btn-primary" id="rg-done">完成</button></div>
    <div class="btn-row" id="rg-more"><button type="button" class="btn" id="rg-again">再玩一組</button><button type="button" class="btn" id="rg-undo" hidden>復原這一組</button></div>`;
}

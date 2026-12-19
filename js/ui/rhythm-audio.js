/* Daily Ten — 骨盆底肌節奏遊戲的音樂（D35）。全部用 Web Audio 即時合成：不下載任何檔案，離線可用。
   結構跟著譜面走，讓耳朵聽得出現在該做什麼：
     預備＝倒數 4 拍；收＝鼓、貝斯、往上爬的琶音，越接近結尾越亮，最後一拍小鼓連打；
     放＝鼓停下來，只剩往下掉的鐘聲與長低音，最後 3 拍倒數；快收＝每秒一個重拍。
   排程：tick(現在的毫秒) 每次把「接下來 0.3 秒內」的八分音符排進 AudioContext 的時鐘；已經過去的不補播（切走再回來不會一次爆出來）。
   這個檔沒有健康數字：拍速來自 data/game.json habits.vitality.rhythm，收放秒數來自譜面。 */
import { phaseAt } from '../game/rhythm.js';

const AHEAD = 0.3, LATE = 0.05; // 秒：往前排多遠、遲到多少以內還播
const STEPS_PER_BEAT = 2;       // 八分音符
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
/* 和弦進行（Am7 → Fmaj7 → C → G）：root＝貝斯音，tones＝由低到高的四個音（MIDI 音高） */
const CHORDS = [
  { root: 45, tones: [57, 60, 64, 67] },
  { root: 41, tones: [53, 57, 60, 64] },
  { root: 48, tones: [55, 60, 64, 67] },
  { root: 43, tones: [55, 59, 62, 67] }
];

export function createRhythmAudio(chart, cfg) {
  const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
  if (!AC || !chart || !Array.isArray(chart.spans)) return null;
  let ac;
  try { ac = new AC(); } catch { return null; }
  const stepMs = 1000 / (cfg.beatsPerSecond * STEPS_PER_BEAT);
  const master = ac.createGain();
  master.gain.value = 1;
  const comp = ac.createDynamicsCompressor();
  master.connect(comp); comp.connect(ac.destination);
  const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  /* 每一段配一個和弦：收的那一段換和弦，放沿用同一個；快收每 4 下換一次 */
  let ci = -1, taps = 0;
  const chordOf = chart.spans.map((s) => {
    if (s.kind === 'hold') ci += 1;
    else if (s.kind === 'fast') { if (taps % 4 === 0) ci += 1; taps += 1; }
    return CHORDS[Math.max(0, ci) % CHORDS.length];
  });

  function tone(midi, when, dur, { type = 'sine', gain = 0.15, attack = 0.006, cutoff = 0 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = mtof(midi);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    if (cutoff > 0) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); f.connect(g); } else o.connect(g);
    g.connect(master);
    o.start(when); o.stop(when + dur + 0.05);
  }
  function kick(when, gain = 0.5) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(180, when);
    o.frequency.exponentialRampToValueAtTime(50, when + 0.12);
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.24);
    o.connect(g); g.connect(master);
    o.start(when); o.stop(when + 0.3);
    noise(when, 0.03, gain * 0.3, 'lowpass', 1400); // 手機喇叭放不出低音：加一點敲擊聲，重拍才聽得到
  }
  function noise(when, dur, gain, kind, freq) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = kind; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(when); s.stop(when + dur + 0.02);
  }
  const hat = (when, gain = 0.06) => noise(when, 0.05, gain, 'highpass', 7000);
  const clap = (when, gain = 0.16) => noise(when, 0.14, gain, 'bandpass', 1800);
  const tick = (when, midi) => tone(midi, when, 0.09, { type: 'triangle', gain: 0.22, attack: 0.002 });
  const bell = (when, midi, gain = 0.14) => { tone(midi, when, 1.4, { gain, attack: 0.004 }); tone(midi + 12, when, 0.7, { gain: gain * 0.35, attack: 0.004 }); };
  const pad = (when, chord, dur, cutoff, gain = 0.05) => { for (const m of chord.tones) tone(m, when, dur, { type: 'sawtooth', gain, attack: Math.min(0.25, dur / 3), cutoff }); };

  function playStep(tMs, when) {
    const ph = phaseAt(chart, tMs + 1);
    if (!ph) return;
    const chord = chordOf[ph.index];
    const rel = Math.round((tMs - ph.t0) / stepMs);
    const steps = Math.max(1, Math.round((ph.t1 - ph.t0) / stepMs));
    const left = steps - rel, onBeat = rel % STEPS_PER_BEAT === 0, beatsLeft = left / STEPS_PER_BEAT;
    const segSec = (ph.t1 - ph.t0) / 1000, progress = rel / steps;
    const nextKind = chart.spans[ph.index + 1]?.kind;
    const countIn = onBeat && (nextKind === 'hold' || nextKind === 'fast') ? beatsLeft : 0;
    if (ph.kind === 'lead') {
      if (rel === 0) pad(when, chord, segSec, 700, 0.035);
      if (countIn >= 1 && countIn <= 4) tick(when, countIn === 1 ? 88 : 81); else if (onBeat) hat(when, 0.05);
    } else if (ph.kind === 'hold') {
      if (rel === 0) { noise(when, 0.6, 0.1, 'highpass', 5000); bell(when, chord.tones[3] + 12, 0.1); }
      if (rel % (4 * STEPS_PER_BEAT) === 0) pad(when, chord, Math.min(segSec - rel * stepMs / 1000, 4 * STEPS_PER_BEAT * stepMs / 1000) + 0.1, 600 + 2600 * progress);
      if (onBeat) kick(when); else hat(when, 0.07);
      if (rel % (2 * STEPS_PER_BEAT) === STEPS_PER_BEAT) clap(when);
      tone(chord.root + (rel % 2 ? 12 : 0), when, 0.2, { type: 'triangle', gain: 0.2, attack: 0.004 });
      tone(chord.tones[rel % 4] + 12 * (Math.floor(rel / 4) % 2), when, 0.22, { type: 'square', gain: 0.03 + 0.05 * progress, cutoff: 1800 + 2200 * progress });
      if (left <= STEPS_PER_BEAT) noise(when, 0.09, 0.14, 'bandpass', 2600); // 最後一拍：小鼓連打＝快要放了
    } else if (ph.kind === 'relax') {
      if (rel === 0) {
        [3, 1, 0].forEach((k, i) => bell(when + i * 0.13, chord.tones[k] + 12));
        tone(chord.root, when, Math.min(2.4, segSec), { gain: 0.14, attack: 0.02 }); tone(chord.root + 12, when, Math.min(2, segSec), { type: 'triangle', gain: 0.08, attack: 0.02 });
        pad(when, chord, segSec, 500, 0.03);
      } else if (rel % (2 * STEPS_PER_BEAT) === 0 && !(countIn >= 1 && countIn <= 3)) bell(when, chord.tones[(rel / (2 * STEPS_PER_BEAT)) % 4], 0.07);
      if (countIn >= 1 && countIn <= 3) tick(when, countIn === 1 ? 88 : 81); else if (onBeat) hat(when, 0.03);
    } else if (ph.kind === 'fast') {
      const q = rel % (2 * STEPS_PER_BEAT);
      if (rel === 0) { kick(when, 0.55); clap(when, 0.12); for (const m of chord.tones) tone(m + 12, when, 0.18, { type: 'sawtooth', gain: 0.05, cutoff: 3200 }); tone(chord.root, when, 0.2, { type: 'triangle', gain: 0.22 }); }
      else if (q === STEPS_PER_BEAT) { hat(when, 0.08); tone(chord.root + 12, when, 0.14, { type: 'triangle', gain: 0.14 }); }
      else hat(when, 0.04);
    }
  }

  let next = 0, ended = false, closed = false, played = 0;
  return {
    get played() { return played; },
    get running() { return !closed && ac.state === 'running'; },
    /* 一定要在使用者的點擊裡呼叫一次（iOS 規定）；之後每次按下也可以再叫，被系統暫停時會恢復 */
    resume() { if (closed || ac.state === 'running') return; try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* 沒聲音也能玩 */ } },
    tick(elMs) {
      if (closed) return;
      const elS = elMs / 1000, stepS = stepMs / 1000;
      try {
        while (next * stepS <= elS + AHEAD) {
          const tMs = next * stepMs, dt = tMs / 1000 - elS;
          next += 1;
          if (ac.state !== 'running' || dt < -LATE) continue;
          if (tMs >= chart.total) continue;
          playStep(tMs, ac.currentTime + Math.max(0, dt));
          played += 1;
        }
        if (!ended && elMs >= chart.total && ac.state === 'running') {
          ended = true;
          const c = chordOf[chordOf.length - 1] || CHORDS[0], when = ac.currentTime + 0.02;
          pad(when, c, 2.2, 2400, 0.05); bell(when, c.tones[0] + 12); bell(when + 0.12, c.tones[2] + 12); kick(when, 0.4);
        }
      } catch { /* 聲音出錯不影響遊戲 */ }
    },
    stop(fadeSec = 0.15) {
      if (closed) return;
      closed = true;
      try {
        master.gain.setTargetAtTime(0.0001, ac.currentTime, Math.max(0.01, fadeSec / 3));
        setTimeout(() => { try { const p = ac.close(); if (p && p.catch) p.catch(() => {}); } catch { /* 已關 */ } }, (fadeSec + 0.1) * 1000);
      } catch { /* 已關 */ }
    }
  };
}

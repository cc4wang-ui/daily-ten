/* Daily Ten — 骨盆底肌節奏遊戲的音樂與打擊音（太鼓式，D36）。全部用 Web Audio 即時合成：沒有音檔、不連網、離線可用。
   兩首原創曲（旋律、節奏型都是這個檔自己寫的，沒有取材任何現成歌曲或音效）：
     matsuri 祭典：D 五聲音階的笛子旋律、太鼓、鉦（チャンチキ的十六分音符）、撥弦和聲與低音。
     denon   電音：A 小調，四四拍大鼓、反拍 hi-hat、十六分 hi-hat、鋸齒波主奏、跟著大鼓起伏的和聲與滾動低音。
   編曲跟著譜面走：預備＝鼓棒數拍；收（長條）＝全編制，最後一拍過門；放＝拿掉大鼓、變輕，但旋律與節奏不停，藍色音符的位置有邊擊；
   快收＝咚的位置大鼓、咔的位置小鼓；結尾＝鈸＋和弦。每一段從自己的第一拍重新起小節，尾巴不足一小節就當過門。
   手機喇叭放不出 150Hz 以下：大鼓有敲擊聲，低音疊高八度；總輸出接壓縮器＋限幅（峰值不超過 CLIP_PEAK）。
   排程：tick(現在的毫秒) 每次把接下來 AHEAD 秒內的十六分音符排進 AudioContext 的時鐘；過去的不補播；暫停時不排。
   打擊音 hit('don'|'ka')：按下的瞬間直接在 ac.currentTime 播，不經過排程。
   iPhone 靜音鍵：開始時 startMedia() 把音訊類型設成 playback，並循環播一段程式產生的靜音 <audio>，Web Audio 才會走媒體通道；stop() 會停掉並釋放。
   這個檔沒有健康數字：拍速來自 data/game.json habits.vitality.rhythm，收放秒數來自譜面。 */
const AHEAD = 0.3, LATE = 0.06, RESYNC = 0.04; // 秒：往前排多遠、遲到多少以內還播、時鐘偏差多少就重新對時
const STEPS_PER_BEAT = 4, BAR = 16;           // 十六分音符；一小節 4 拍
const CLIP_PEAK = 0.94;
const LEAD_CHORDS = [0, 3];                 // 預備拍用第 1、第 4 個和弦（接回第 1 個和弦開始）
const BUS_GAIN = 0.5, MAKEUP = 1.25;       // 進壓縮器前的總音量、壓縮後的補償
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

/* ---------- 曲子資料：trim＝這首曲子的總音量（讓兩首一樣大聲）；和弦（root＝低音，tones＝和聲）；旋律（[第幾個十六分音符, MIDI 音高, 長度]） ---------- */
const SONGS = {
  matsuri: {
    trim: 0.86,
    chords: [
      { root: 38, tones: [62, 69, 74] },
      { root: 43, tones: [62, 67, 71] },
      { root: 40, tones: [64, 67, 71] },
      { root: 45, tones: [64, 69, 74] }
    ],
    hold: [
      [[0, 81, 2], [2, 81, 1], [3, 83, 1], [4, 81, 2], [6, 79, 2], [8, 76, 2], [10, 79, 2], [12, 81, 4]],
      [[0, 83, 2], [2, 86, 2], [4, 83, 2], [6, 81, 2], [8, 79, 3], [11, 81, 1], [12, 83, 4]],
      [[0, 88, 3], [3, 86, 1], [4, 83, 2], [6, 86, 2], [8, 83, 2], [10, 81, 2], [12, 79, 2], [14, 76, 2]],
      [[0, 81, 2], [2, 83, 1], [3, 81, 1], [4, 79, 2], [6, 81, 2], [8, 86, 4], [14, 81, 1], [15, 83, 1]]
    ],
    relax: [
      [[0, 74, 4], [4, 76, 4], [8, 79, 6], [14, 76, 2]],
      [[0, 79, 4], [4, 81, 4], [8, 83, 8]],
      [[0, 83, 4], [4, 81, 4], [8, 79, 4], [12, 76, 4]],
      [[0, 81, 6], [6, 79, 2], [8, 76, 4], [12, 74, 4]]
    ],
    end: { root: 38, tones: [62, 69, 74, 86] }
  },
  denon: {
    trim: 1.22,
    chords: [
      { root: 45, tones: [60, 64, 69] },
      { root: 41, tones: [60, 65, 69] },
      { root: 48, tones: [60, 64, 67] },
      { root: 43, tones: [59, 62, 67] }
    ],
    hold: [
      [[0, 76, 2], [3, 76, 1], [4, 74, 2], [6, 72, 2], [8, 69, 3], [11, 72, 1], [12, 74, 2], [14, 76, 2]],
      [[0, 81, 3], [3, 79, 1], [4, 76, 2], [6, 74, 2], [8, 72, 3], [11, 74, 1], [12, 72, 2], [14, 69, 2]],
      [[0, 79, 2], [3, 79, 1], [4, 76, 2], [6, 79, 2], [8, 81, 3], [11, 79, 1], [12, 76, 2], [14, 74, 2]],
      [[0, 74, 3], [3, 76, 1], [4, 74, 2], [6, 71, 2], [8, 74, 2], [10, 79, 2], [12, 76, 2], [14, 74, 1], [15, 76, 1]]
    ],
    relax: [
      [[0, 76, 4], [4, 72, 4], [8, 74, 4], [12, 76, 4]],
      [[0, 72, 6], [6, 69, 2], [8, 72, 8]],
      [[0, 76, 4], [4, 79, 4], [8, 76, 4], [12, 74, 4]],
      [[0, 74, 6], [6, 71, 2], [8, 74, 4], [12, 76, 4]]
    ],
    end: { root: 45, tones: [60, 64, 69, 81] }
  }
};
export const SONG_IDS = Object.keys(SONGS);

/* 0.5 秒的靜音 WAV（22.05 kHz、單聲道、16 bit；資料全是 0）：只用來讓 iPhone 把 Web Audio 當成媒體播放 */
function silentWavUrl() {
  const rate = 22050, bytes = rate, b = new Uint8Array(44 + bytes), v = new DataView(b.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, bytes, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}

/* 樂器：全部接到 bus（進壓縮器）；duck＝會跟著大鼓起伏的那一路（電音的和聲、低音、主奏）。 */
function makeKit(ac, bus, duck) {
  const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const filt = (type, f, q) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return x; };
  /* 打擊類：很快到頂，指數衰減 */
  function osc(type, f0, when, dur, peak, { f1 = 0, sweep = dur, attack = 0.002, dest = bus, lp = 0 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, when);
    if (f1 > 0) o.frequency.exponentialRampToValueAtTime(f1, when + sweep);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    if (lp > 0) { const f = filt('lowpass', lp); o.connect(f); f.connect(g); } else o.connect(g);
    g.connect(dest);
    o.start(when); o.stop(when + dur + 0.03);
  }
  function noise(when, dur, peak, type, freq, { q = 0.7, attack = 0.001, dest = bus, f1 = 0, swell = false } = {}) {
    const s = ac.createBufferSource(), f = filt(type, freq, q), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true;
    if (f1 > 0) { f.frequency.setValueAtTime(freq, when); f.frequency.exponentialRampToValueAtTime(f1, when + dur); }
    g.gain.setValueAtTime(0.0001, when);
    if (swell) { g.gain.exponentialRampToValueAtTime(peak, when + dur * 0.96); g.gain.linearRampToValueAtTime(0.0001, when + dur); }
    else { g.gain.linearRampToValueAtTime(peak, when + attack); g.gain.exponentialRampToValueAtTime(0.0001, when + dur); }
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(when, Math.random() * 0.5); s.stop(when + dur + 0.03);
  }
  /* 持續音：起音 → 維持 → 放掉。types＝要疊的波形 [[type, 音分偏移, 音量比]]；lp＝低通（f0 → f1） */
  function tone(midi, when, dur, peak, { types = [['sine', 0, 1]], attack = 0.012, release = 0.07, dest = bus, lp = null, vib = 0 } = {}) {
    const d = Math.max(dur, attack + 0.01), g = ac.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + attack);
    g.gain.setValueAtTime(peak, when + d);
    g.gain.linearRampToValueAtTime(0.0001, when + d + release);
    let head = g;
    if (lp) {
      const f = filt('lowpass', lp.f0, lp.q || 0.7);
      if (lp.f1) { f.frequency.setValueAtTime(lp.f0, when); f.frequency.exponentialRampToValueAtTime(lp.f1, when + (lp.t || d)); }
      f.connect(g); head = f;
    }
    let wob = null; // 顫音：過 0.25 秒才慢慢出來（單位＝音分）
    if (vib > 0 && d > 0.3) { const lfo = ac.createOscillator(); wob = ac.createGain(); lfo.frequency.value = 5.6; wob.gain.setValueAtTime(0, when); wob.gain.linearRampToValueAtTime(vib, when + 0.25); lfo.connect(wob); lfo.start(when); lfo.stop(when + d + release + 0.03); }
    for (const [type, cents, ratio] of types) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type; o.frequency.value = mtof(midi); o.detune.value = cents; og.gain.value = ratio;
      if (wob) wob.connect(o.detune);
      o.connect(og); og.connect(head);
      o.start(when); o.stop(when + d + release + 0.03);
    }
    g.connect(dest);
  }
  const K = {
    /* 電子大鼓：低頻下滑＋中頻的身體＋敲擊聲（手機喇叭靠後兩個聽到重拍） */
    kick(when, g = 1) {
      osc('sine', 150, when, 0.26, 0.95 * g, { f1: 48, sweep: 0.1 });
      osc('triangle', 300, when, 0.11, 0.42 * g, { f1: 95, sweep: 0.07 });
      osc('sawtooth', 210, when, 0.09, 0.22 * g, { f1: 90, sweep: 0.07, lp: 1000 });
      noise(when, 0.022, 0.5 * g, 'bandpass', 2400, { q: 0.8 });
    },
    /* 太鼓：比電子大鼓長、鼓皮的拍擊聲比較多 */
    taiko(when, g = 1) {
      osc('sine', 128, when, 0.42, 0.9 * g, { f1: 60, sweep: 0.16 });
      osc('triangle', 256, when, 0.2, 0.5 * g, { f1: 118, sweep: 0.12 });
      osc('sawtooth', 190, when, 0.13, 0.22 * g, { f1: 92, sweep: 0.1, lp: 900 });
      noise(when, 0.06, 0.55 * g, 'lowpass', 1100);
      noise(when, 0.014, 0.4 * g, 'bandpass', 2600, { q: 0.9 });
    },
    snare(when, g = 1) {
      noise(when, 0.17, 0.5 * g, 'highpass', 1400);
      noise(when, 0.07, 0.35 * g, 'bandpass', 2300, { q: 1 });
      osc('triangle', 215, when, 0.1, 0.4 * g, { f1: 165 });
    },
    clap(when, g = 1) {
      for (const dt of [0, 0.011, 0.023]) noise(when + dt, 0.03, 0.34 * g, 'bandpass', 1700, { q: 1.1 });
      noise(when + 0.03, 0.16, 0.4 * g, 'bandpass', 1900, { q: 0.9 });
    },
    hat(when, g = 1, open = false) { noise(when, open ? 0.2 : 0.045, (open ? 0.2 : 0.16) * g, 'highpass', open ? 6200 : 7400); },
    /* 邊擊／木魚：兩個不成倍數的高音＋一點敲擊聲 */
    rim(when, g = 1) {
      osc('sine', 1040, when, 0.06, 0.5 * g);
      osc('triangle', 1675, when, 0.045, 0.36 * g);
      noise(when, 0.012, 0.3 * g, 'highpass', 3200);
    },
    /* 鉦：金屬聲（不成倍數的方波疊起來過帶通）。long＝チャン，短＝チキ */
    kane(when, g = 1, long = false) {
      const d = long ? 0.24 : 0.07, f = filt('bandpass', 3900, 1.4), out = ac.createGain();
      out.gain.setValueAtTime(0.0001, when);
      out.gain.linearRampToValueAtTime(0.4 * g, when + 0.002);
      out.gain.exponentialRampToValueAtTime(0.0001, when + d);
      for (const hz of [2093, 3136, 4410, 5290]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = hz; o.connect(f); o.start(when); o.stop(when + d + 0.03); }
      f.connect(out); out.connect(bus);
    },
    tom(when, midi, g = 1) { const f = mtof(midi); osc('sine', f * 1.7, when, 0.22, 0.75 * g, { f1: f, sweep: 0.08 }); osc('triangle', f * 3.2, when, 0.08, 0.3 * g, { f1: f * 2 }); noise(when, 0.02, 0.3 * g, 'bandpass', 1800); },
    crash(when, g = 1) { noise(when, 1.3, 0.3 * g, 'highpass', 4200); noise(when, 0.5, 0.22 * g, 'bandpass', 2800, { q: 0.6 }); },
    riser(when, dur, g = 1) { noise(when, dur, 0.26 * g, 'bandpass', 500, { q: 1.6, f1: 6500, swell: true }); },
    stick(when, g = 1, hi = false) { osc('sine', hi ? 2480 : 1860, when, 0.09, 0.9 * g); osc('triangle', hi ? 3720 : 2790, when, 0.05, 0.45 * g); noise(when, 0.016, 0.5 * g, 'highpass', 4000); },
    /* 撥弦（三味線般的聲音）：鋸齒波，濾波器很快關起來 */
    pluck(when, midi, dur, g = 1, dest = bus) { tone(midi, when, 0.02, 0.22 * g, { types: [['sawtooth', 0, 1], ['square', 1200, 0.25]], attack: 0.003, release: Math.max(0.08, dur), dest, lp: { f0: 5200, f1: 900, t: 0.16, q: 1.2 } }); },
    /* 笛子：正弦波＋一點高八度＋顫音，起音帶一點氣聲 */
    flute(when, midi, dur, g = 1) {
      tone(midi, when, dur, 0.3 * g, { types: [['sine', 0, 1], ['triangle', 0, 0.35], ['sine', 1200, 0.16]], attack: 0.028, release: 0.06, vib: 14 });
      noise(when, 0.07, 0.06 * g, 'bandpass', mtof(midi) * 2, { q: 2.5, attack: 0.01 });
    },
    /* 鐘琴般的主奏（放鬆時用）：正弦＋高八度，像撥一下讓它自己衰減 */
    bell(when, midi, dur, g = 1, dest = bus) { tone(midi, when, 0.02, 0.26 * g, { types: [['sine', 0, 1], ['sine', 1200, 0.3], ['triangle', 1902, 0.1]], attack: 0.004, release: Math.max(0.2, dur * 1.4), dest }); },
    /* 鋸齒波主奏（電音）：兩個微微走音的鋸齒波＋低八度方波 */
    lead(when, midi, dur, g = 1, dest = bus) { tone(midi, when, dur * 0.86, 0.17 * g, { types: [['sawtooth', -9, 1], ['sawtooth', 9, 1], ['square', -1200, 0.4]], attack: 0.006, release: 0.05, dest, lp: { f0: 6000, f1: 2600, t: 0.18, q: 1 } }); },
    /* 低音：鋸齒波過低通＋高八度方波（手機喇叭靠高八度聽到） */
    bass(when, midi, dur, g = 1, dest = bus) { tone(midi, when, dur, 0.34 * g, { types: [['sawtooth', 0, 1], ['square', 1200, 0.5], ['triangle', 2400, 0.22]], attack: 0.005, release: 0.04, dest, lp: { f0: 1500, f1: 620, t: 0.12, q: 1.1 } }); },
    pad(when, tones, dur, g = 1, cutoff = 1800, dest = bus) { for (const m of tones) tone(m, when, dur, 0.06 * g, { types: [['sawtooth', -7, 1], ['sawtooth', 8, 1]], attack: Math.min(0.12, dur / 3), release: 0.12, dest, lp: { f0: cutoff } }); },
    /* 大鼓響的那一下把 duck 那一路壓下去再放開：聽起來整首歌跟著大鼓一起呼吸 */
    pump(when, depth = 0.3, back = 0.24) { const p = duck.gain; p.setValueAtTime(1, when); p.linearRampToValueAtTime(depth, when + 0.012); p.linearRampToValueAtTime(1, when + back); },
    /* 玩家的打擊音（不進壓縮器，直接到限幅前）：咚＝低沉的鼓聲＋敲擊聲；咔＝清脆的邊擊 */
    don(when, dest) {
      osc('sine', 176, when, 0.24, 1, { f1: 66, sweep: 0.11, dest });
      osc('triangle', 352, when, 0.12, 0.55, { f1: 130, sweep: 0.08, dest });
      osc('sawtooth', 230, when, 0.1, 0.3, { f1: 100, sweep: 0.08, lp: 1100, dest });
      noise(when, 0.03, 0.6, 'lowpass', 1300, { dest });
      noise(when, 0.012, 0.42, 'bandpass', 2700, { q: 0.9, dest });
    },
    ka(when, dest) {
      osc('sine', 1180, when, 0.055, 0.62, { dest });
      osc('triangle', 1890, when, 0.04, 0.46, { dest });
      osc('square', 2950, when, 0.018, 0.1, { dest });
      noise(when, 0.014, 0.42, 'highpass', 3400, { dest });
    }
  };
  return K;
}

/* 旋律：這個十六分音符上有音就交給 voice 唱（長度不超過這一段剩下的時間） */
function sing(c, phrase, voice) {
  for (const [s, m, len] of phrase) if (s === c.st) voice(c.when, m, Math.min(len, c.left) * c.stepS);
}
/* 最後一拍的過門：十六分音符越打越大聲 */
const fillGain = (c) => 0.45 + 0.18 * (STEPS_PER_BEAT - c.left);

const ARRANGE = {
  /* ===== 祭典 ===== */
  matsuri: {
    lead(c, K) {
      const st = c.st, beat = st % STEPS_PER_BEAT === 0, beatsLeft = c.left / STEPS_PER_BEAT;
      if (c.rel === 0) { K.taiko(c.when, 0.9); for (const m of c.chord.tones) K.pluck(c.when, m, 0.5, 0.9); }
      if (beat && beatsLeft <= 4) K.stick(c.when, 1.2, beatsLeft === 1); else if (beat && (c.rel / STEPS_PER_BEAT) % 2 === 0) K.stick(c.when, 1);
      if (st % 4 === 0) K.kane(c.when, 0.7, true); else if (st % 4 !== 1) K.kane(c.when, 0.5);
      if (st % 8 === 0) K.bass(c.when, c.chord.root, c.stepS * 3, 0.7);
      if (st % 4 === 2) for (const m of c.chord.tones) K.pluck(c.when, m, 0.2, 0.55);
      if (c.left <= STEPS_PER_BEAT) { K.taiko(c.when, fillGain(c) * 0.8); K.flute(c.when, [76, 79, 81, 83][STEPS_PER_BEAT - c.left], c.stepS, 0.8); }
    },
    hold(c, K, S) {
      const st = c.st, fill = c.left <= STEPS_PER_BEAT, odd = c.bar % 2 === 1;
      if (c.rel === 0) { K.crash(c.when, 0.7); K.kane(c.when, 1.1, true); }
      if (fill) { K.taiko(c.when, fillGain(c)); if (c.left <= 2) K.rim(c.when, 0.9); }
      else {
        const soft = odd ? [10] : [3], ka = odd ? [2, 6, 7, 13, 14, 15] : [10, 11, 14];
        if (st % 4 === 0) K.taiko(c.when, st === 0 ? 1 : 0.85);
        if (soft.includes(st)) K.taiko(c.when, 0.5);
        if (ka.includes(st)) K.rim(c.when, 0.75);
      }
      if (st % 4 === 0) K.kane(c.when, 0.8, true); else if (st % 4 !== 1) K.kane(c.when, 0.55 + 0.2 * c.p);
      if (st % 2 === 1) K.hat(c.when, 0.35 + 0.3 * c.p);
      if ([0, 6, 8, 14].includes(st)) K.bass(c.when, c.chord.root + (st === 14 ? 12 : 0), c.stepS * (st === 0 || st === 8 ? 3 : 1.6), 1);
      if (st === 4 || st === 12) K.bass(c.when, c.chord.root + 12, c.stepS * 1.6, 0.8);
      if (st % 4 === 2) for (const m of c.chord.tones) K.pluck(c.when, m, 0.22, 0.75);
      if (st % 4 === 0 && c.p > 0.45) K.pluck(c.when, c.chord.tones[2] + 12, 0.18, 0.6);
      sing(c, S.hold[c.bar % S.hold.length], (w, m, d) => { K.flute(w, m, d, 1); if (c.p > 0.5) K.pluck(w, m - 12, 0.16, 0.5); if (c.late) K.flute(w, m + 12, d, 0.3); });
    },
    relax(c, K, S) {
      const st = c.st, lastBeat = c.left <= STEPS_PER_BEAT && c.nextKind;
      if (c.rel === 0) { K.kane(c.when, 1, true); K.rim(c.when, 0.8); for (const m of c.chord.tones) K.pluck(c.when, m + 12, 0.5, 0.7); }
      if (c.note) K.rim(c.when, 0.85);
      if (st === 0) { K.bass(c.when, c.chord.root, c.stepS * 5, 0.55); K.kane(c.when, 0.5, true); }
      if (st === 8) K.bass(c.when, c.chord.root + 7, c.stepS * 3, 0.4);
      if (st % 4 === 2) K.kane(c.when, 0.35);
      if (st % 2 === 0) K.hat(c.when, st % 4 === 0 ? 0.25 : 0.35);
      if (st % 2 === 0 && !lastBeat) K.pluck(c.when, c.chord.tones[[0, 1, 2, 1][(st / 2) % 4]] + (st % 8 === 6 ? 12 : 0), 0.3, 0.5);
      if (lastBeat) K.tom(c.when, [50, 53, 57, 62][STEPS_PER_BEAT - c.left], fillGain(c));
      else sing(c, S.relax[c.bar % S.relax.length], (w, m, d) => K.flute(w, m, d, 0.5));
    },
    fast(c, K, S) {
      const st = c.st;
      if (c.rel === 0) { K.crash(c.when, 0.7); K.kane(c.when, 1.1, true); }
      if (c.note === 'don') K.taiko(c.when, 1);
      if (c.note === 'ka') { K.snare(c.when, 0.8); K.rim(c.when, 0.9); }
      if (st === 14 || st === 15) K.tom(c.when, st === 14 ? 55 : 50, 0.5);
      if (st % 4 === 0) K.kane(c.when, 0.8, true); else K.kane(c.when, 0.6);
      if (st % 2 === 1) K.hat(c.when, 0.6);
      if (st % 2 === 0) K.bass(c.when, c.chord.root + (st % 4 === 2 ? 12 : 0), c.stepS * 1.5, 0.95);
      if (st % 4 === 2) for (const m of c.chord.tones) K.pluck(c.when, m, 0.2, 0.75);
      sing(c, S.hold[c.bar % S.hold.length], (w, m, d) => { K.flute(w, m, d, 1); K.pluck(w, m - 12, 0.16, 0.55); });
    },
    end(c, K, S) {
      const w = c.when, b = c.stepS * 2;
      K.taiko(w, 1); K.taiko(w + b, 1.1); K.crash(w + b, 0.9); K.kane(w + b, 1.2, true);
      for (const m of S.end.tones) K.pluck(w + b, m, 1.6, 1);
      K.bass(w + b, S.end.root, 1.4, 1); K.flute(w + b, S.end.tones[S.end.tones.length - 1], 1.2, 0.9);
    }
  },
  /* ===== 電音 ===== */
  denon: {
    lead(c, K, S, duck) {
      const st = c.st, beat = st % STEPS_PER_BEAT === 0, beatsLeft = c.left / STEPS_PER_BEAT, build = c.left <= BAR;
      if (st === 0) K.pad(c.when, c.chord.tones, Math.min(BAR, c.left) * c.stepS, 1, 1400 + 2400 * c.p, duck);
      if (beat && beatsLeft <= 4) K.stick(c.when, 1.2, beatsLeft === 1); else if (beat && (c.rel / STEPS_PER_BEAT) % 2 === 0) K.stick(c.when, 1);
      if (build && beat) { K.kick(c.when, 0.8); K.pump(c.when, 0.45); }
      if (st % 2 === 0) K.hat(c.when, beat ? 0.4 : 0.8, build && !beat);
      K.pluck(c.when, c.chord.tones[st % 3] + 12, 0.12, 0.45);
      if (build && st % 4 >= 2) K.bass(c.when, c.chord.root, c.stepS * 0.9, 0.8, duck);
      if (c.left === 2 * STEPS_PER_BEAT) K.riser(c.when, 2 * STEPS_PER_BEAT * c.stepS, 1);
      if (c.left <= STEPS_PER_BEAT) K.snare(c.when, fillGain(c) * 0.8);
    },
    hold(c, K, S, duck) {
      const st = c.st, fill = c.left <= STEPS_PER_BEAT;
      if (c.rel === 0) K.crash(c.when, 0.8);
      if (st % 4 === 0) { K.kick(c.when, 1); K.pump(c.when); }
      if (fill) K.snare(c.when, fillGain(c));
      else if (st === 4 || st === 12) { K.clap(c.when, 0.9); K.snare(c.when, 0.5); }
      K.hat(c.when, st % 4 === 2 ? 0.95 : 0.4 + 0.2 * c.p, st % 4 === 2);
      if (st % 4 >= 2) K.bass(c.when, c.chord.root + (st % 4 === 3 ? 12 : 0), c.stepS * 0.9, 1, duck);
      if (st === 0) K.pad(c.when, c.chord.tones, Math.min(BAR, c.left) * c.stepS, 1, 1500 + 2200 * c.p, duck);
      if (c.p > 0.4) K.pluck(c.when, c.chord.tones[st % 3] + 12 + (st % 8 >= 4 ? 12 : 0), 0.12, 0.42);
      sing(c, S.hold[c.bar % S.hold.length], (w, m, d) => { K.lead(w, m, d, 1, duck); if (c.late) K.bell(w, m + 12, d, 0.45, duck); });
    },
    relax(c, K, S, duck) {
      const st = c.st, lastBeat = c.left <= STEPS_PER_BEAT && c.nextKind, last2 = c.left === 2 * STEPS_PER_BEAT && c.nextKind;
      if (c.rel === 0) { K.crash(c.when, 0.45); K.clap(c.when, 0.7); }
      if (c.note) { K.rim(c.when, 0.85); K.hat(c.when, 0.6); }
      if (st === 0) { K.pad(c.when, c.chord.tones, Math.min(BAR, c.left) * c.stepS, 0.6, 1300, duck); K.bass(c.when, c.chord.root, c.stepS * 5, 0.5, duck); }
      if (st === 8) K.bass(c.when, c.chord.root + 12, c.stepS * 3, 0.35, duck);
      if (st % 4 === 2) K.hat(c.when, 0.55);
      if (st % 2 === 0) K.pluck(c.when, c.chord.tones[[0, 1, 2, 1][(st / 2) % 4]] + 12, 0.22, 0.5);
      if (last2) K.riser(c.when, 2 * STEPS_PER_BEAT * c.stepS, 0.9);
      if (lastBeat) K.snare(c.when, fillGain(c) * 0.75);
      else sing(c, S.relax[c.bar % S.relax.length], (w, m, d) => K.bell(w, m + 12, d, 0.7));
    },
    fast(c, K, S, duck) {
      const st = c.st;
      if (c.rel === 0) K.crash(c.when, 0.8);
      if (c.note === 'don') { K.kick(c.when, 1); K.pump(c.when); }
      if (c.note === 'ka') { K.snare(c.when, 0.9); K.clap(c.when, 0.8); }
      K.hat(c.when, st % 4 === 2 ? 0.9 : 0.5, st % 4 === 2);
      if (st % 4 >= 2 || st % 8 === 4) K.bass(c.when, c.chord.root + (st % 4 === 3 ? 12 : 0), c.stepS * 0.9, 1, duck);
      if (st === 0) K.pad(c.when, c.chord.tones, Math.min(BAR, c.left) * c.stepS, 1, 3200, duck);
      K.pluck(c.when, c.chord.tones[st % 3] + 12 + (st % 8 >= 4 ? 12 : 0), 0.12, 0.42);
      sing(c, S.hold[c.bar % S.hold.length], (w, m, d) => K.lead(w, m, d, 1, duck));
    },
    end(c, K, S) {
      const w = c.when;
      K.kick(w, 1); K.crash(w, 1); K.clap(w, 0.8);
      K.pad(w, S.end.tones, 1.5, 1.4, 3000); K.bass(w, S.end.root, 1.3, 1); K.lead(w, S.end.tones[S.end.tones.length - 1], 0.9, 0.9);
    }
  }
};

/* chart＝rhythmChart() 的結果；cfg＝rhythmConfig()。opts.song＝曲子 id；opts.context＝外面給的 AudioContext（量測用的 OfflineAudioContext）。
   沒有 Web Audio 回 null（遊戲照常，只是沒聲音）。 */
export function createRhythmAudio(chart, cfg, opts = {}) {
  if (!chart || !Array.isArray(chart.spans) || !chart.spans.length) return null;
  const offline = !!opts.context;
  let ac = opts.context || null;
  if (!ac) {
    const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    if (!AC) return null;
    try { ac = new AC({ latencyHint: 'interactive' }); } catch { try { ac = new AC(); } catch { return null; } }
  }
  const songId = SONGS[opts.song] ? opts.song : SONG_IDS[0];
  const S = SONGS[songId], A = ARRANGE[songId];
  const stepMs = 1000 / (cfg.beatsPerSecond * STEPS_PER_BEAT), stepS = stepMs / 1000;
  let K, bus, duck, hits;
  try {
    /* 訊號路徑：樂器 → bus → 高通（去掉喇叭放不出來的超低頻）→ 壓縮器 → 補償增益 ┐
                                                        打擊音 hits ────────────┴→ 限幅（軟削波，峰值 ≤ CLIP_PEAK）→ 輸出 */
    bus = ac.createGain(); duck = ac.createGain(); hits = ac.createGain();
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 42;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.12;
    const makeup = ac.createGain(); makeup.gain.value = MAKEUP;
    bus.gain.value = BUS_GAIN * S.trim;
    const clip = ac.createWaveShaper();
    { const n = 2049, curve = new Float32Array(n), k = 1.25, norm = Math.tanh(k); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = (Math.tanh(k * x) / norm) * CLIP_PEAK; } clip.curve = curve; }
    hits.gain.value = 0.8;
    duck.connect(bus); bus.connect(hp); hp.connect(comp); comp.connect(makeup); makeup.connect(clip); hits.connect(clip); clip.connect(ac.destination);
    K = makeKit(ac, bus, duck);
  } catch { if (!offline) { try { ac.close(); } catch { /* 已關 */ } } return null; }

  /* 段落：連續的快收合成一段（小節連著算）；每一段記住從第幾個小節開始（和弦與旋律接著往下走） */
  const sections = [];
  for (const s of chart.spans) {
    const prev = sections[sections.length - 1];
    if (s.kind === 'fast' && prev && prev.kind === 'fast') prev.t1 = s.t1; else sections.push({ kind: s.kind, t0: s.t0, t1: s.t1 });
  }
  let bars = 0;
  for (const s of sections) { s.steps = Math.max(1, Math.round((s.t1 - s.t0) / stepMs)); s.bar0 = bars; if (s.kind !== 'lead') bars += Math.ceil(s.steps / BAR); }
  /* 譜面上的音符落在哪一個十六分音符：編曲在那裡加重音 */
  const noteAt = new Map();
  for (const n of chart.notes) noteAt.set(Math.round(n.t / stepMs), n.type === 'don' || n.type === 'head' ? 'don' : n.type === 'breath' ? 'breath' : 'ka');
  const endStep = Math.round(chart.total / stepMs);

  function playStep(n, when) {
    if (n === endStep) { A.end({ when, stepS }, K, S, duck); return; }
    if (n > endStep) return;
    const tMs = n * stepMs;
    const si = sections.findIndex((s) => tMs >= s.t0 - 1 && tMs < s.t1 - 1);
    if (si < 0) return;
    const s = sections[si], rel = Math.round((tMs - s.t0) / stepMs), bar = s.bar0 + Math.floor(rel / BAR);
    const chord = S.chords[(s.kind === 'lead' ? LEAD_CHORDS[bar % LEAD_CHORDS.length] : bar) % S.chords.length];
    A[s.kind]({ when, stepS, rel, st: rel % BAR, bar, steps: s.steps, left: s.steps - rel, p: rel / s.steps, late: tMs > chart.total / 2, chord, note: noteAt.get(n) || null, nextKind: sections[si + 1]?.kind || null }, K, S, duck);
  }

  let next = 0, closed = false, played = 0, anchor = null, media = null, mediaUrl = null;
  const running = () => !closed && (offline || ac.state === 'running');
  return {
    song: songId,
    get played() { return played; },
    get running() { return running(); },
    get state() { return closed ? 'closed' : offline ? 'running' : ac.state; },
    /* iPhone：把聲音切到媒體通道（靜音鍵開著也有聲音）。一定要在使用者的點擊裡呼叫。失敗就算了，照樣能玩。 */
    startMedia() {
      if (offline || closed || media) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 舊版 iOS 沒有這個 API */ }
      try {
        mediaUrl = silentWavUrl();
        media = new Audio();
        media.loop = true; media.preload = 'auto';
        media.setAttribute('playsinline', ''); media.setAttribute('webkit-playsinline', '');
        media.src = mediaUrl;
        const p = media.play();
        if (p && p.catch) p.catch(() => {});
      } catch { media = null; }
    },
    /* 一定要在使用者的點擊裡呼叫一次（iOS 規定）；之後每次按下也可以再叫，被系統暫停時會恢復 */
    resume() {
      if (closed || offline) return;
      try { if (ac.state !== 'running') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } } catch { /* 沒聲音也能玩 */ }
      try { if (media && media.paused) { const p = media.play(); if (p && p.catch) p.catch(() => {}); } } catch { /* 同上 */ }
    },
    /* 暫停：立刻安靜（已經排進去的也停住） */
    suspend() { if (closed || offline) return; anchor = null; try { if (media) media.pause(); } catch { /* 沒關係 */ } try { const p = ac.suspend(); if (p && p.catch) p.catch(() => {}); } catch { /* 沒關係 */ } },
    tick(elMs) {
      if (closed) return;
      const elS = elMs / 1000;
      if (!running()) { anchor = null; next = Math.max(next, Math.ceil((elS - LATE) / stepS)); return; }
      if (offline) anchor = 0.05;
      else { const est = ac.currentTime - elS; if (anchor == null || Math.abs(est - anchor) > RESYNC) anchor = est; }
      try {
        while (next * stepS <= elS + AHEAD) {
          const n = next, tS = n * stepS;
          next += 1;
          if (tS < elS - LATE) continue;
          playStep(n, offline ? anchor + tS : Math.max(ac.currentTime, anchor + tS));
          played += 1;
        }
      } catch { /* 聲音出錯不影響遊戲 */ }
    },
    /* 玩家的打擊音：現在就響 */
    hit(kind) {
      if (!running()) return;
      try { if (kind === 'don') K.don(ac.currentTime, hits); else if (kind === 'ka') K.ka(ac.currentTime, hits); } catch { /* 沒關係 */ }
    },
    /* 停掉並釋放。fadeSec 秒內淡出（結尾的和弦要留一點時間響完），之後才關掉 AudioContext 與靜音的 <audio> */
    stop(fadeSec = 0.15) {
      if (closed) return;
      closed = true;
      const release = () => {
        try { if (media) { media.pause(); media.removeAttribute('src'); media.load(); } } catch { /* 已停 */ }
        media = null;
        try { if (mediaUrl) URL.revokeObjectURL(mediaUrl); } catch { /* 已釋放 */ }
        mediaUrl = null;
        if (offline) return;
        try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* 沒有這個 API */ }
        try { const p = ac.close(); if (p && p.catch) p.catch(() => {}); } catch { /* 已關 */ }
      };
      if (offline) { release(); return; }
      try {
        bus.gain.setTargetAtTime(0.0001, ac.currentTime, Math.max(0.01, fadeSec / 3));
        hits.gain.setTargetAtTime(0.0001, ac.currentTime, Math.max(0.01, fadeSec / 3));
      } catch { /* 已關 */ }
      setTimeout(release, (fadeSec + 0.1) * 1000);
    }
  };
}

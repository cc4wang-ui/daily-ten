/* 開發用（不是 App 檔，不進預快取）：把節奏遊戲的每首曲子離線轉成 WAV 並量測，給聽不到聲音的開發流程用。
   用法：PW_CHROMIUM_PATH=/usr/bin/google-chrome node tools/dev/rhythm-preview.mjs [--week 3] [--reps 3] [--fast 6] [--hits] [--out /tmp]
   做法：開本機伺服器 → 瀏覽器裡用 OfflineAudioContext 跑 js/ui/rhythm-audio.js（同一份編曲，沒有另外寫一套）→ 取回取樣 → Node 這邊算數字、存檔。
   譜面＝pfSegments(week) 的前 reps 下慢收＋前 fast 下快收（縮短試聽；秒數照 data/vitality.json）。--hits＝加上照譜全良的打擊音。
   量測（契約 runs/pf-taiko/contract.md STOP 6）：整體 RMS ≥ 0.12、峰值 ≤ 0.98、300–4000 Hz 能量佔比 ≥ 35%、收的 RMS ＞ 放的 RMS、沒有超過 1 秒的無聲。
   不過關時結束碼是 1。 */
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { startServer } from '../serve.mjs';

const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : d; };
const WEEK = Number(arg('week', 3)), REPS = Number(arg('reps', 3)), FAST = Number(arg('fast', 6)), OUT = arg('out', '/tmp'), HITS = process.argv.includes('--hits');
const RATE = 44100, PORT = Number(process.env.PORT || 4197), TAIL_MS = 2500;
const LIMITS = { rms: 0.12, peak: 0.98, mid: 0.35, silence: 1 };
const SILENT = 0.004, WIN_MS = 50; // 無聲的定義：50 毫秒視窗的 RMS 低於 0.004

const srv = await startServer(new URL('../../', import.meta.url).pathname, PORT);
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || '/opt/pw-browsers/chromium' });
let failed = false;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { failed = true; console.error('pageerror:', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { failed = true; console.error('console:', m.text()); } });
  const base = `http://127.0.0.1:${PORT}`;
  await page.route('**/__preview', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,"><title>rhythm preview</title>' }));
  await page.goto(`${base}/__preview`);
  const songs = await page.evaluate(async (b) => (await import(`${b}/js/game/rhythm.js`)).rhythmConfig(await (await fetch(`${b}/data/game.json`)).json()).songs, base);
  for (const song of songs) {
    const r = await page.evaluate(async ({ b, song, WEEK, REPS, FAST, RATE, TAIL_MS, HITS }) => {
      const [{ rhythmConfig, rhythmChart }, { pfSegments }, { createRhythmAudio }] = await Promise.all([import(`${b}/js/game/rhythm.js`), import(`${b}/js/game/vitality.js`), import(`${b}/js/ui/rhythm-audio.js`)]);
      const rules = await (await fetch(`${b}/data/game.json`)).json(), data = await (await fetch(`${b}/data/vitality.json`)).json();
      const cfg = rhythmConfig(rules);
      const segs = pfSegments(WEEK, data).filter((s) => (s.kind === 'fast' ? s.rep <= FAST : s.rep <= REPS));
      const chart = rhythmChart(segs, cfg);
      const total = chart.total + TAIL_MS;
      const ctx = new OfflineAudioContext(1, Math.ceil((total / 1000) * RATE), RATE);
      const audio = createRhythmAudio(chart, cfg, { song: song.id, context: ctx });
      if (!audio) throw new Error('createRhythmAudio 回 null');
      const hitAt = HITS ? chart.notes.map((n) => ({ t: n.t, kind: n.color })) : [];
      /* 打擊音在真機是「現在就響」；離線時把 currentTime 換成那一下的時間 */
      let now = 0;
      if (HITS) Object.defineProperty(ctx, 'currentTime', { get: () => now, configurable: true });
      let h = 0;
      for (let el = 0; el <= total; el += 25) {
        while (h < hitAt.length && hitAt[h].t <= el) { now = 0.05 + hitAt[h].t / 1000; audio.hit(hitAt[h].kind); h += 1; }
        now = 0.05 + el / 1000;
        audio.tick(el);
      }
      if (HITS) delete ctx.currentTime;
      const buf = await ctx.startRendering();
      const f = buf.getChannelData(0), pcm = new Int16Array(f.length);
      for (let i = 0; i < f.length; i++) pcm[i] = Math.max(-32768, Math.min(32767, Math.round(f[i] * 32767)));
      let bin = ''; const u8 = new Uint8Array(pcm.buffer);
      for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      return { pcm: btoa(bin), spans: chart.spans, total: chart.total, steps: audio.played, notes: chart.notes.length };
    }, { b: base, song, WEEK, REPS, FAST, RATE, TAIL_MS, HITS });
    const raw = Buffer.from(r.pcm, 'base64');
    const pcm = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
    const x = Float64Array.from(pcm, (v) => v / 32767);
    const OFF = 0.05; // 排程時整體往後 0.05 秒
    const idx = (ms) => Math.max(0, Math.min(x.length, Math.round((ms / 1000 + OFF) * RATE)));
    const rms = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
    let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
    const musicEnd = idx(r.total + 1200);
    const overall = rms(idx(0), musicEnd);
    const byKind = {};
    for (const s of r.spans) { const k = (byKind[s.kind] ||= { sum: 0, n: 0 }); for (let i = idx(s.t0); i < idx(s.t1); i++) { k.sum += x[i] * x[i]; k.n += 1; } }
    const kind = (k) => (byKind[k] ? Math.sqrt(byKind[k].sum / byKind[k].n) : 0);
    /* 最長無聲：只看樂曲進行中（開始到最後一拍） */
    const win = Math.round((WIN_MS / 1000) * RATE); let quiet = 0, longest = 0;
    for (let i = idx(0); i + win <= idx(r.total); i += win) { if (rms(i, i + win) < SILENT) { quiet += WIN_MS; longest = Math.max(longest, quiet); } else quiet = 0; }
    /* 每 250 毫秒的 RMS 最小值：看有沒有哪裡突然變空 */
    let minQ = Infinity, minAt = 0; const q = Math.round(0.25 * RATE);
    for (let i = idx(0); i + q <= idx(r.total); i += q) { const v = rms(i, i + q); if (v < minQ) { minQ = v; minAt = i / RATE - OFF; } }
    let hot = 0; for (const v of x) if (Math.abs(v) > 0.9) hot += 1;
    const mid = bandShare(x.subarray(idx(0), musicEnd), RATE, 300, 4000);
    const low = bandShare(x.subarray(idx(0), musicEnd), RATE, 0, 150);
    const file = `${OUT}/taiko-${song.id}${HITS ? '-hits' : ''}.wav`;
    writeFileSync(file, wav(pcm, RATE));
    const ok = overall >= LIMITS.rms && peak <= LIMITS.peak && mid >= LIMITS.mid && kind('hold') > kind('relax') && longest / 1000 <= LIMITS.silence;
    if (!ok) failed = true;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${song.label}（${song.id}）${(r.total / 1000).toFixed(0)} 秒、${r.notes} 顆音符、${r.steps} 個十六分音符｜RMS ${overall.toFixed(3)}｜峰值 ${peak.toFixed(3)}｜300–4000Hz ${(mid * 100).toFixed(1)}%｜150Hz 以下 ${(low * 100).toFixed(1)}%｜預備 ${kind('lead').toFixed(3)}・收 ${kind('hold').toFixed(3)}・放 ${kind('relax').toFixed(3)}・快收 ${kind('fast').toFixed(3)}｜最長無聲 ${(longest / 1000).toFixed(2)} 秒｜最安靜的 0.25 秒 RMS ${minQ.toFixed(3)}（在 ${minAt.toFixed(2)} 秒）｜貼近峰值的取樣 ${((hot / x.length) * 100).toFixed(2)}%｜${file}`);
  }
} finally {
  await browser.close();
  srv.close();
}
process.exit(failed ? 1 : 0);

/* 某個頻段佔全部能量的比例（Hann 視窗、4096 點 FFT、重疊一半，功率譜加總） */
function bandShare(x, rate, lo, hi) {
  const N = 4096, hop = N / 2, re = new Float64Array(N), im = new Float64Array(N), hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  let band = 0, all = 0;
  for (let off = 0; off + N <= x.length; off += hop) {
    for (let i = 0; i < N; i++) { re[i] = x[off + i] * hann[i]; im[i] = 0; }
    fft(re, im);
    for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k], f = (k * rate) / N; all += p; if (f >= lo && f < hi) band += p; }
  }
  return all > 0 ? band / all : 0;
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
function wav(pcm, rate) {
  const b = Buffer.alloc(44 + pcm.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + pcm.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(pcm.length * 2, 40);
  Buffer.from(pcm.buffer, pcm.byteOffset, pcm.length * 2).copy(b, 44);
  return b;
}

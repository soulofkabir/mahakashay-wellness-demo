/**
 * Kubios-style HRV Analytics Engine for browser rPPG waveforms.
 * Extracts systolic peaks from the BVP trace, filters artifacts, and computes:
 * - Time-domain: Mean RR, Mean HR, SDNN, RMSSD
 * - Nonlinear: Poincaré SD1, SD2, Baevsky Stress Index (sqrt(SI))
 * - Frequency-domain (4 Hz resampled DFT): LF power (ms²), HF power (ms²), LF/HF (n.u. %), LF/HF ratio
 * - Composite Autonomic Indices: PNS Index & SNS Index (Kubios-style z-score estimates)
 */

export interface KubiosHrvMetrics {
  beatCount: number;
  meanHrBpm: number | null;
  meanRrMs: number | null;
  sdnnMs: number | null;
  rmssdMs: number | null;
  sd1Ms: number | null;
  sd2Ms: number | null;
  stressIndex: number | null; // sqrt(Baevsky SI), typical resting range 5–15
  respiratoryRateBrpm: number | null;
  lfPowerMs2: number | null;
  hfPowerMs2: number | null;
  lfNuPct: number | null;
  hfNuPct: number | null;
  lfHfRatio: number | null;
  pnsIndex: number | null; // centered at 0 (typically -3 to +3)
  snsIndex: number | null; // centered at 0 (typically -3 to +3)
  rrIntervalsMs: number[];
}

export interface RawWavePoint {
  t: number; // timestamp in ms
  v: number; // pulse signal intensity
}

/**
 * Rolling BVP buffer that deduplicates trace snapshots from Elata SDK
 * so we can accumulate up to 60+ seconds of continuous waveform.
 */
export class BvpAccumulator {
  private points: RawWavePoint[] = [];
  private lastTs = -Infinity;

  reset(): void {
    this.points = [];
    this.lastTs = -Infinity;
  }

  ingest(snapshotPoints: Array<{ timestampMs?: number; timeMs?: number; intensity?: number; value?: number }>): void {
    const now = performance.now();
    const n = snapshotPoints.length;
    if (n === 0) return;

    for (let i = 0; i < n; i++) {
      const p = snapshotPoints[i];
      const v = typeof p.intensity === "number" ? p.intensity : typeof p.value === "number" ? p.value : NaN;
      if (!Number.isFinite(v)) continue;

      const t =
        typeof p.timestampMs === "number"
          ? p.timestampMs
          : typeof p.timeMs === "number"
            ? p.timeMs
            : now - (n - 1 - i) * 33.33;

      if (t > this.lastTs + 5) {
        this.points.push({ t, v });
        this.lastTs = t;
      }
    }

    // Keep last 70 seconds max
    const cutoff = this.lastTs - 70_000;
    while (this.points.length > 0 && this.points[0].t < cutoff) {
      this.points.shift();
    }
  }

  getPoints(): RawWavePoint[] {
    return this.points;
  }
}

/**
 * Simple zero-phase moving average smoothing + detrending to isolate cardiac band (~0.6–3.0 Hz).
 */
function preprocessWaveform(points: RawWavePoint[]): RawWavePoint[] {
  const n = points.length;
  if (n < 30) return [];

  // 1. Subtract slow moving baseline (~1.2s window ~ 36 samples at 30fps)
  const slowHalf = 18;
  const detrended = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let cnt = 0;
    const lo = Math.max(0, i - slowHalf);
    const hi = Math.min(n - 1, i + slowHalf);
    for (let j = lo; j <= hi; j++) {
      sum += points[j].v;
      cnt++;
    }
    detrended[i] = points[i].v - sum / cnt;
  }

  // 2. Smooth high-frequency camera jitter (~5 samples)
  const out: RawWavePoint[] = [];
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let cnt = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) {
      sum += detrended[j];
      cnt++;
    }
    out.push({ t: points[i].t, v: sum / cnt });
  }
  return out;
}

/**
 * Detects systolic peaks and returns artifact-filtered RR intervals in milliseconds.
 */
function extractCleanRrIntervals(points: RawWavePoint[]): { rr: number[]; peakTimes: number[] } {
  const sig = preprocessWaveform(points);
  if (sig.length < 45) return { rr: [], peakTimes: [] };

  // Compute signal std for adaptive prominence threshold
  let mean = 0;
  for (const p of sig) mean += p.v;
  mean /= sig.length;
  let varSum = 0;
  for (const p of sig) varSum += (p.v - mean) * (p.v - mean);
  const std = Math.sqrt(varSum / sig.length) || 1;
  const minAmp = mean + std * 0.25;

  const rawPeaks: number[] = [];
  const minRefractoryMs = 340; // <= 176 BPM
  let lastPeakT = -Infinity;

  for (let i = 2; i < sig.length - 2; i++) {
    const v = sig[i].v;
    if (
      v > minAmp &&
      v >= sig[i - 1].v &&
      v >= sig[i - 2].v &&
      v > sig[i + 1].v &&
      v >= sig[i + 2].v
    ) {
      // Parabolic interpolation for sub-frame peak timing precision
      const y1 = sig[i - 1].v;
      const y2 = v;
      const y3 = sig[i + 1].v;
      const denom = y1 - 2 * y2 + y3;
      let dt = 0;
      if (Math.abs(denom) > 1e-9) {
        const delta = Math.max(-0.5, Math.min(0.5, 0.5 * ((y1 - y3) / denom)));
        const stepMs = (sig[i + 1].t - sig[i - 1].t) / 2;
        dt = delta * stepMs;
      }
      const peakT = sig[i].t + dt;
      if (peakT - lastPeakT >= minRefractoryMs) {
        rawPeaks.push(peakT);
        lastPeakT = peakT;
      }
    }
  }

  if (rawPeaks.length < 5) return { rr: [], peakTimes: rawPeaks };

  // Raw RR intervals within physiological bounds (380 ms to 1500 ms => 40–158 BPM)
  const rawRr: number[] = [];
  for (let i = 1; i < rawPeaks.length; i++) {
    const d = rawPeaks[i] - rawPeaks[i - 1];
    if (d >= 380 && d <= 1500) rawRr.push(d);
  }
  if (rawRr.length < 4) return { rr: rawRr, peakTimes: rawPeaks };

  // Artifact filter: remove intervals deviating > 24% from median RR
  const sorted = [...rawRr].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const cleanRr = rawRr.filter((d) => Math.abs(d - median) / median <= 0.24);

  return { rr: cleanRr, peakTimes: rawPeaks };
}

/**
 * Baevsky Stress Index (square-root scaled as in Kubios HRV):
 * SI = AMo(%) / (2 * Mo(s) * MxDMn(s)), returned as sqrt(SI).
 */
function computeBaevskyStressIndex(rrMs: number[]): number | null {
  if (rrMs.length < 8) return null;
  const binWidthMs = 50;
  const minRr = Math.min(...rrMs);
  const maxRr = Math.max(...rrMs);
  const rangeSec = (maxRr - minRr) / 1000;
  if (rangeSec < 0.01) return null;

  const bins = new Map<number, number>();
  for (const r of rrMs) {
    const b = Math.floor(r / binWidthMs) * binWidthMs;
    bins.set(b, (bins.get(b) ?? 0) + 1);
  }

  let modeBin = 0;
  let maxCount = 0;
  for (const [b, c] of bins.entries()) {
    if (c > maxCount) {
      maxCount = c;
      modeBin = b + binWidthMs / 2;
    }
  }

  const amoPct = (maxCount / rrMs.length) * 100;
  const modeSec = modeBin / 1000;
  if (modeSec <= 0) return null;

  const si = amoPct / (2 * modeSec * rangeSec);
  return Math.sqrt(Math.max(0, si));
}

/**
 * Resamples RR tachogram at 4 Hz (linear interpolation + Hann window) and computes
 * LF (0.04–0.15 Hz) and HF (0.15–0.40 Hz) spectral power in ms² via DFT.
 */
function computeFrequencyDomain(rrMs: number[]): {
  lf: number | null;
  hf: number | null;
  lfNu: number | null;
  hfNu: number | null;
  ratio: number | null;
} {
  // Need at least ~18 seconds of beats for meaningful LF/HF estimation
  const totalSec = rrMs.reduce((a, b) => a + b, 0) / 1000;
  if (rrMs.length < 16 || totalSec < 16) {
    return { lf: null, hf: null, lfNu: null, hfNu: null, ratio: null };
  }

  // Cumulative beat timestamps (sec)
  const times: number[] = [];
  let acc = 0;
  for (const r of rrMs) {
    acc += r / 1000;
    times.push(acc);
  }

  const fs = 4; // 4 Hz standard HRV resampling
  const nSamples = Math.floor((times[times.length - 1] - times[0]) * fs);
  if (nSamples < 32) {
    return { lf: null, hf: null, lfNu: null, hfNu: null, ratio: null };
  }

  // Linear interpolation onto uniform 4 Hz grid
  const uniform = new Float64Array(nSamples);
  let meanVal = 0;
  let j = 0;
  for (let i = 0; i < nSamples; i++) {
    const t = times[0] + i / fs;
    while (j < times.length - 2 && times[j + 1] < t) j++;
    const t0 = times[j];
    const t1 = times[j + 1];
    const frac = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
    const val = rrMs[j] + frac * (rrMs[j + 1] - rrMs[j]);
    uniform[i] = val;
    meanVal += val;
  }
  meanVal /= nSamples;

  // Remove mean & apply Hann window
  let winNorm = 0;
  for (let i = 0; i < nSamples; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (nSamples - 1)));
    uniform[i] = (uniform[i] - meanVal) * w;
    winNorm += w * w;
  }

  // Compute PSD via DFT over 0.04–0.40 Hz
  const df = fs / nSamples;
  const kMin = Math.max(1, Math.floor(0.04 / df));
  const kMax = Math.min(Math.floor(nSamples / 2), Math.ceil(0.4 / df));

  let lf = 0;
  let hf = 0;

  for (let k = kMin; k <= kMax; k++) {
    const freq = k * df;
    let re = 0;
    let im = 0;
    const angleStep = (-2 * Math.PI * k) / nSamples;
    for (let n = 0; n < nSamples; n++) {
      const a = angleStep * n;
      re += uniform[n] * Math.cos(a);
      im += uniform[n] * Math.sin(a);
    }
    // One-sided PSD (ms² / Hz) * df => band power (ms²)
    const psd = (2 * (re * re + im * im)) / (fs * winNorm);
    const power = psd * df;
    if (freq >= 0.04 && freq < 0.15) lf += power;
    else if (freq >= 0.15 && freq <= 0.4) hf += power;
  }

  const sum = lf + hf;
  if (sum <= 1e-6) {
    return { lf: null, hf: null, lfNu: null, hfNu: null, ratio: null };
  }

  return {
    lf: Number(lf.toFixed(1)),
    hf: Number(hf.toFixed(1)),
    lfNu: Number(((lf / sum) * 100).toFixed(1)),
    hfNu: Number(((hf / sum) * 100).toFixed(1)),
    ratio: hf > 0.5 ? Number((lf / hf).toFixed(2)) : null,
  };
}

/**
 * Computes full Kubios-style HRV suite from accumulated BVP waveform,
 * optionally blending with Elata SDK's live BPM, RMSSD, and respiration estimates.
 */
export function computeKubiosMetrics(
  points: RawWavePoint[],
  elataBpm?: number | null,
  elataRmssd?: number | null,
  elataResp?: number | null
): KubiosHrvMetrics {
  const { rr } = extractCleanRrIntervals(points);

  if (rr.length < 6) {
    return {
      beatCount: rr.length,
      meanHrBpm: elataBpm ?? null,
      meanRrMs: elataBpm ? Number((60000 / elataBpm).toFixed(1)) : null,
      sdnnMs: null,
      rmssdMs: elataRmssd ?? null,
      sd1Ms: elataRmssd ? Number((elataRmssd / Math.SQRT2).toFixed(1)) : null,
      sd2Ms: null,
      stressIndex: null,
      respiratoryRateBrpm: elataResp ?? null,
      lfPowerMs2: null,
      hfPowerMs2: null,
      lfNuPct: null,
      hfNuPct: null,
      lfHfRatio: null,
      pnsIndex: null,
      snsIndex: null,
      rrIntervalsMs: rr,
    };
  }

  const meanRr = rr.reduce((a, b) => a + b, 0) / rr.length;
  const meanHr = elataBpm ?? 60000 / meanRr;

  // SDNN
  const sdnn = Math.sqrt(
    rr.reduce((acc, r) => acc + (r - meanRr) * (r - meanRr), 0) / Math.max(1, rr.length - 1)
  );

  // RMSSD
  let sqDiffSum = 0;
  for (let i = 1; i < rr.length; i++) {
    const diff = rr[i] - rr[i - 1];
    sqDiffSum += diff * diff;
  }
  const peakRmssd = Math.sqrt(sqDiffSum / Math.max(1, rr.length - 1));
  const rmssd =
    elataRmssd != null && Number.isFinite(elataRmssd) && elataRmssd > 2
      ? 0.5 * elataRmssd + 0.5 * peakRmssd
      : peakRmssd;

  // Poincaré SD1 & SD2
  const sd1 = rmssd / Math.SQRT2;
  const sd2 = Math.sqrt(Math.max(0, 2 * sdnn * sdnn - sd1 * sd1));

  // Baevsky Stress Index (sqrt)
  const stressIndex = computeBaevskyStressIndex(rr);

  // Frequency domain (LF, HF, LF/HF)
  const freq = computeFrequencyDomain(rr);

  // Kubios-style PNS & SNS composite z-score indices (population norms: MeanRR ~926±90ms, RMSSD ~42±19ms, SD1 ~30±14ms, MeanHR ~66±9bpm, SI ~10±4, SD2 ~65±22ms)
  const zRr = (meanRr - 926) / 90;
  const zRmssd = (rmssd - 42) / 19;
  const zSd1 = (sd1 - 30) / 14;
  const pnsIndex = Math.max(-3.5, Math.min(3.5, (zRr + zRmssd + zSd1) / 3));

  const zHr = (meanHr - 66) / 9;
  const zSi = stressIndex != null ? (stressIndex - 10) / 4 : 0;
  const zSd2Inv = -(sd2 - 65) / 22;
  const snsIndex = Math.max(
    -3.5,
    Math.min(3.5, (zHr + zSi + zSd2Inv) / (stressIndex != null ? 3 : 2))
  );

  return {
    beatCount: rr.length,
    meanHrBpm: Number(meanHr.toFixed(1)),
    meanRrMs: Number(meanRr.toFixed(1)),
    sdnnMs: Number(sdnn.toFixed(1)),
    rmssdMs: Number(rmssd.toFixed(1)),
    sd1Ms: Number(sd1.toFixed(1)),
    sd2Ms: Number(sd2.toFixed(1)),
    stressIndex: stressIndex != null ? Number(stressIndex.toFixed(2)) : null,
    respiratoryRateBrpm: elataResp != null ? Number(elataResp.toFixed(1)) : null,
    lfPowerMs2: freq.lf,
    hfPowerMs2: freq.hf,
    lfNuPct: freq.lfNu,
    hfNuPct: freq.hfNu,
    lfHfRatio: freq.ratio,
    pnsIndex: Number(pnsIndex.toFixed(2)),
    snsIndex: Number(snsIndex.toFixed(2)),
    rrIntervalsMs: rr,
  };
}

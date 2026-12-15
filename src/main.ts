import "./style.css";
import rppgWasmJsUrl from "@elata-biosciences/rppg-web/pkg/rppg_wasm.js?url";
import rppgWasmBinaryUrl from "@elata-biosciences/rppg-web/pkg/rppg_wasm_bg.wasm?url";
import {
  createRppgSession,
  normalizeRppgError,
  type RppgSession,
  type RppgSessionDiagnostics,
  type Metrics,
} from "@elata-biosciences/rppg-web";
import {
  analyzeTongueImage,
  type OverlayMode,
  type TongueAnalysisResult,
} from "./tongueAnalyzer";
import { evaluateAyurvedicRubric, type AyurvedicReport } from "./ayurvedaRubric";

const SCAN_DURATION_SEC = 60;
type ScannerMode = "hrv" | "tongue";

// ===================== SHARED / TAB ELEMENTS =====================
const tabHrv = document.getElementById("tab-hrv") as HTMLButtonElement;
const tabTongue = document.getElementById("tab-tongue") as HTMLButtonElement;
const viewHrv = document.getElementById("view-hrv") as HTMLDivElement;
const viewTongue = document.getElementById("view-tongue") as HTMLDivElement;
const backendBadge = document.getElementById("backend-badge") as HTMLSpanElement;
const btnExportCombined = document.getElementById("btn-export-combined") as HTMLButtonElement;
const btnGoTongue = document.getElementById("btn-go-tongue") as HTMLButtonElement;

// ===================== HRV ELEMENTS =====================
const videoEl = document.getElementById("camera-video") as HTMLVideoElement;
const btnStart = document.getElementById("btn-start") as HTMLButtonElement;
const btnStop = document.getElementById("btn-stop") as HTMLButtonElement;
const btnBreath = document.getElementById("btn-breath") as HTMLButtonElement;
const btnExport = document.getElementById("btn-export") as HTMLButtonElement;
const toggleFaceMesh = document.getElementById("toggle-facemesh") as HTMLInputElement;

const scanTimerEl = document.getElementById("scan-timer") as HTMLDivElement;
const progressFill = document.getElementById("progress-fill") as HTMLDivElement;
const statusDot = document.getElementById("status-dot") as HTMLSpanElement;
const statusText = document.getElementById("status-text") as HTMLSpanElement;
const faceOval = document.querySelector(".face-oval") as HTMLDivElement;
const guideCaption = document.getElementById("guide-caption") as HTMLDivElement;
const coachingBanner = document.getElementById("coaching-banner") as HTMLDivElement;
const roiLabel = document.getElementById("roi-label") as HTMLSpanElement;
const breathPhaseEl = document.getElementById("breath-phase") as HTMLSpanElement;

const valBpm = document.getElementById("val-bpm") as HTMLSpanElement;
const subBpm = document.getElementById("sub-bpm") as HTMLDivElement;
const valHrv = document.getElementById("val-hrv") as HTMLSpanElement;
const subHrv = document.getElementById("sub-hrv") as HTMLDivElement;
const valResp = document.getElementById("val-resp") as HTMLSpanElement;
const subResp = document.getElementById("sub-resp") as HTMLDivElement;
const valQuality = document.getElementById("val-quality") as HTMLSpanElement;
const subQuality = document.getElementById("sub-quality") as HTMLDivElement;

const sampleStats = document.getElementById("sample-stats") as HTMLSpanElement;
const waveformCanvas = document.getElementById("waveform-canvas") as HTMLCanvasElement;
const waveformCtx = waveformCanvas.getContext("2d");
const diagPre = document.getElementById("diag-pre") as HTMLPreElement;

const summaryBox = document.getElementById("summary-box") as HTMLDivElement;
const summaryGrid = document.getElementById("summary-grid") as HTMLDivElement;
const summaryNote = document.getElementById("summary-note") as HTMLParagraphElement;

// ===================== TONGUE ELEMENTS =====================
const tongueVideo = document.getElementById("tongue-video") as HTMLVideoElement;
const tongueCanvas = document.getElementById("tongue-result-canvas") as HTMLCanvasElement;
const tongueGuide = document.getElementById("tongue-guide") as HTMLDivElement;
const tongueStatusDot = document.getElementById("tongue-status-dot") as HTMLSpanElement;
const tongueStatusText = document.getElementById("tongue-status-text") as HTMLSpanElement;
const tongueCountdown = document.getElementById("tongue-countdown") as HTMLDivElement;
const tongueLightingBadge = document.getElementById("tongue-lighting-badge") as HTMLSpanElement;
const overlayTabs = document.getElementById("overlay-tabs") as HTMLDivElement;
const overlayButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".overlay-btn")
);

const btnTongueCam = document.getElementById("btn-tongue-cam") as HTMLButtonElement;
const btnTongueCapture = document.getElementById("btn-tongue-capture") as HTMLButtonElement;
const btnTongueNow = document.getElementById("btn-tongue-now") as HTMLButtonElement;
const tongueFileInput = document.getElementById("tongue-file-input") as HTMLInputElement;
const btnTongueExport = document.getElementById("btn-tongue-export") as HTMLButtonElement;

const tongueEmptyState = document.getElementById("tongue-empty-state") as HTMLDivElement;
const tongueReportContainer = document.getElementById("tongue-report-container") as HTMLDivElement;
const tDominant = document.getElementById("t-dominant") as HTMLDivElement;
const tAma = document.getElementById("t-ama") as HTMLDivElement;
const barVata = document.getElementById("bar-vata") as HTMLDivElement;
const barPitta = document.getElementById("bar-pitta") as HTMLDivElement;
const barKapha = document.getElementById("bar-kapha") as HTMLDivElement;
const pctVata = document.getElementById("pct-vata") as HTMLSpanElement;
const pctPitta = document.getElementById("pct-pitta") as HTMLSpanElement;
const pctKapha = document.getElementById("pct-kapha") as HTMLSpanElement;
const tGroveName = document.getElementById("t-grove-name") as HTMLElement;
const tGroveRationale = document.getElementById("t-grove-rationale") as HTMLParagraphElement;

const tColorSwatch = document.getElementById("t-color-swatch") as HTMLSpanElement;
const tBodyColor = document.getElementById("t-body-color") as HTMLSpanElement;
const tBodySub = document.getElementById("t-body-sub") as HTMLDivElement;
const tCoating = document.getElementById("t-coating") as HTMLDivElement;
const tCoatingSub = document.getElementById("t-coating-sub") as HTMLDivElement;
const tCracks = document.getElementById("t-cracks") as HTMLDivElement;
const tCracksSub = document.getElementById("t-cracks-sub") as HTMLDivElement;
const tMoisture = document.getElementById("t-moisture") as HTMLDivElement;
const tScallopSub = document.getElementById("t-scallop-sub") as HTMLDivElement;
const tZonesGrid = document.getElementById("t-zones-grid") as HTMLDivElement;
const tRulesList = document.getElementById("t-rules-list") as HTMLUListElement;
const tJsonPre = document.getElementById("t-json-pre") as HTMLPreElement;

// ===================== STATE =====================
interface HrvSessionSummary {
  timestamp: string;
  durationSec: number;
  avgBpm: number | null;
  avgHrvRmssdMs: number | null;
  avgRespirationBrpm: number | null;
  avgSignalQualityPct: number;
  faceTrackingMode: string;
  validSamples: number;
}

let activeMode: ScannerMode = "hrv";

// HRV state
let session: RppgSession | null = null;
let hrvStream: MediaStream | null = null;
let pollTimer: number | null = null;
let scanStartMs = 0;
let lastDiagnostics: RppgSessionDiagnostics | null = null;
let lastHrvSummary: HrvSessionSummary | null = null;
let bpmSamples: number[] = [];
let hrvSamples: number[] = [];
let respSamples: number[] = [];
let qualitySamples: number[] = [];

// Prana pacer state
let breathEnabled = false;
let breathTimer: number | null = null;
let breathStartMs = 0;

// Tongue state
let tongueStream: MediaStream | null = null;
let countdownTimer: number | null = null;
let lastTongueAnalysis: TongueAnalysisResult | null = null;
let lastTongueReport: AyurvedicReport | null = null;
let currentOverlay: OverlayMode = "zones";

// ===================== HELPERS =====================
function downloadJson(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function updateCombinedExportVisibility(): void {
  btnExportCombined.hidden = !(lastHrvSummary && lastTongueAnalysis && lastTongueReport);
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.min(SCAN_DURATION_SEC, Math.floor(sec)));
  const m = String(Math.floor(clamped / 60)).padStart(2, "0");
  const s = String(clamped % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function mean(arr: number[]): number | null {
  if (!arr.length) return null;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function setHrvStatus(mode: "idle" | "warmup" | "live" | "error", text: string): void {
  statusDot.className = "status-dot" + (mode === "idle" ? "" : ` ${mode}`);
  statusText.textContent = text;
}

function setTongueStatus(mode: "idle" | "warmup" | "live" | "error", text: string): void {
  tongueStatusDot.className = "status-dot" + (mode === "idle" ? "" : ` ${mode}`);
  tongueStatusText.textContent = text;
}

// ===================== MODE SWITCHING (STRICT MUTUAL EXCLUSION) =====================
async function switchMode(nextMode: ScannerMode): Promise<void> {
  if (activeMode === nextMode) return;

  // Always release whichever camera/scanner is currently running
  if (activeMode === "hrv") {
    await stopHrvScan(false);
  } else {
    stopTongueCamera();
  }

  activeMode = nextMode;
  const isHrv = nextMode === "hrv";

  tabHrv.classList.toggle("active", isHrv);
  tabHrv.setAttribute("aria-selected", String(isHrv));
  tabTongue.classList.toggle("active", !isHrv);
  tabTongue.setAttribute("aria-selected", String(!isHrv));

  viewHrv.hidden = !isHrv;
  viewTongue.hidden = isHrv;
  backendBadge.textContent = "Camera: Idle";
}

// ===================== FACIAL HRV SCANNER =====================
function getCoachingTip(diag: RppgSessionDiagnostics | null, m: Metrics | null): string | null {
  const issues = new Set([...(diag?.issues ?? []), ...(m?.reason_codes ?? [])]);
  if (issues.has("backend_unavailable")) {
    return "WASM backend did not initialize. Refresh or check browser WebAssembly support.";
  }
  if (issues.has("excessive_motion") || issues.has("high_motion")) {
    return "Hold still — subtle head movement disrupts HRV peak timing.";
  }
  if (issues.has("high_clipping")) {
    return "Lighting is too bright on your face — reduce direct glare or step slightly back.";
  }
  if (issues.has("low_skin_ratio")) {
    return "Move closer and face a soft, even light source so your forehead and cheeks are visible.";
  }
  if (issues.has("insufficient_window")) {
    return "Calibrating pulse window (~10s)… breathe naturally and stay steady.";
  }
  return null;
}

function drawWaveform(points: Array<{ intensity?: number; value?: number }>): void {
  if (!waveformCtx) return;
  const w = waveformCanvas.width;
  const h = waveformCanvas.height;
  waveformCtx.clearRect(0, 0, w, h);

  waveformCtx.strokeStyle = "rgba(217, 185, 120, 0.14)";
  waveformCtx.lineWidth = 1;
  waveformCtx.beginPath();
  waveformCtx.moveTo(0, h / 2);
  waveformCtx.lineTo(w, h / 2);
  waveformCtx.stroke();

  if (points.length < 4) return;
  const vals = points.map((p) => (typeof p.intensity === "number" ? p.intensity : (p.value ?? 0)));
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const span = maxVal - minVal || 1;

  waveformCtx.strokeStyle = "#4fd1a5";
  waveformCtx.lineWidth = 2;
  waveformCtx.beginPath();
  vals.forEach((v, idx) => {
    const x = (idx / (vals.length - 1)) * w;
    const norm = (v - minVal) / span;
    const y = h - 14 - norm * (h - 28);
    if (idx === 0) waveformCtx.moveTo(x, y);
    else waveformCtx.lineTo(x, y);
  });
  waveformCtx.stroke();
}

function renderHrvSummary(elapsedSec: number): void {
  const avgBpm = mean(bpmSamples);
  const avgHrv = mean(hrvSamples);
  const avgResp = mean(respSamples);
  const avgQual = Math.round((mean(qualitySamples) ?? 0) * 100);

  lastHrvSummary = {
    timestamp: new Date().toISOString(),
    durationSec: Math.round(elapsedSec),
    avgBpm: avgBpm ? Number(avgBpm.toFixed(1)) : null,
    avgHrvRmssdMs: avgHrv ? Number(avgHrv.toFixed(1)) : null,
    avgRespirationBrpm: avgResp ? Number(avgResp.toFixed(1)) : null,
    avgSignalQualityPct: avgQual,
    faceTrackingMode: lastDiagnostics?.faceTrackingMode ?? "unknown",
    validSamples: bpmSamples.length,
  };

  summaryGrid.innerHTML = `
    <div class="summary-cell">
      Avg Heart Rate
      <strong>${lastHrvSummary.avgBpm !== null ? `${lastHrvSummary.avgBpm} BPM` : "—"}</strong>
    </div>
    <div class="summary-cell">
      Avg HRV (RMSSD)
      <strong>${lastHrvSummary.avgHrvRmssdMs !== null ? `${lastHrvSummary.avgHrvRmssdMs} ms` : "—"}</strong>
    </div>
    <div class="summary-cell">
      Respiration
      <strong>${lastHrvSummary.avgRespirationBrpm !== null ? `${lastHrvSummary.avgRespirationBrpm} BrPM` : "—"}</strong>
    </div>
  `;

  if (lastHrvSummary.avgHrvRmssdMs !== null) {
    const tone =
      lastHrvSummary.avgHrvRmssdMs >= 50
        ? "Higher RMSSD reflects calm parasympathetic readiness — well suited for restorative forest contemplation."
        : lastHrvSummary.avgHrvRmssdMs >= 25
          ? "Moderate RMSSD — try a 2-minute Prana breathing session in the Jivaniya or Medhya grove."
          : "Lower RMSSD reading (or noisy capture) — repeat in steady front light while sitting still for 60 seconds.";
    summaryNote.textContent = `${tone} (Avg signal quality: ${avgQual}%.)`;
  } else {
    summaryNote.textContent =
      "Not enough steady beats were captured for an RMSSD summary. Try a full 60-second scan with bright, even front lighting.";
  }

  summaryBox.hidden = false;
  updateCombinedExportVisibility();
}

async function stopHrvScan(showSummary = true): Promise<void> {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }

  const elapsedSec = scanStartMs ? (performance.now() - scanStartMs) / 1000 : 0;

  if (session) {
    try {
      await session.dispose();
    } catch {
      // ignore cleanup errors
    }
    session = null;
  }

  if (hrvStream) {
    for (const track of hrvStream.getTracks()) {
      track.stop();
    }
    hrvStream = null;
  }
  videoEl.srcObject = null;

  btnStart.disabled = false;
  btnStop.disabled = true;
  toggleFaceMesh.disabled = false;
  faceOval.classList.remove("good");
  coachingBanner.hidden = true;
  backendBadge.textContent = "Camera: Idle";
  setHrvStatus("idle", showSummary && elapsedSec >= 12 ? "Scan complete" : "Ready to scan");

  if (showSummary && elapsedSec >= 12) {
    renderHrvSummary(elapsedSec);
  }
}

async function startHrvScan(): Promise<void> {
  stopTongueCamera();
  await stopHrvScan(false);

  bpmSamples = [];
  hrvSamples = [];
  respSamples = [];
  qualitySamples = [];
  lastDiagnostics = null;
  summaryBox.hidden = true;

  valBpm.textContent = "--";
  valHrv.textContent = "--";
  valResp.textContent = "--";
  valQuality.textContent = "--";
  subBpm.textContent = "Warmup takes ~10 seconds";
  subHrv.textContent = "Stabilizes after 20–30s";
  subResp.textContent = "Estimated from pulse modulation";
  subQuality.textContent = "Confidence: --%";
  progressFill.style.width = "0%";
  scanTimerEl.textContent = "00:00 / 01:00";

  btnStart.disabled = true;
  btnStop.disabled = false;
  toggleFaceMesh.disabled = true;
  setHrvStatus("warmup", "Requesting camera…");

  try {
    hrvStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30 },
      },
      audio: false,
    });
    videoEl.srcObject = hrvStream;
    await videoEl.play();

    setHrvStatus("warmup", "Loading WASM rPPG engine…");

    session = await createRppgSession({
      video: videoEl,
      sampleRate: 30,
      windowSec: 20,
      backend: "auto",
      faceMesh: toggleFaceMesh.checked ? "auto" : "off",
      wasmJsUrl: rppgWasmJsUrl,
      wasmBinaryUrl: rppgWasmBinaryUrl,
      onDiagnostics: (diag) => {
        lastDiagnostics = diag;
      },
      onError: (err) => {
        const norm = normalizeRppgError(err, lastDiagnostics ?? undefined);
        setHrvStatus("error", norm?.message ?? err.message);
        coachingBanner.textContent = norm?.guidance ?? err.message;
        coachingBanner.hidden = false;
      },
    });

    scanStartMs = performance.now();
    backendBadge.textContent = `HRV: ${session.backendMode.toUpperCase()}`;

    if (session.backendMode === "unavailable") {
      setHrvStatus("error", "WASM backend unavailable");
      coachingBanner.textContent =
        "The rPPG WASM runtime failed to load. Check the browser console for details.";
      coachingBanner.hidden = false;
      return;
    }

    setHrvStatus("warmup", "Calibrating (~10s)…");
    guideCaption.textContent = "Keep your face centered and breathe calmly";

    pollTimer = window.setInterval(() => {
      if (!session) return;
      const elapsedSec = (performance.now() - scanStartMs) / 1000;
      scanTimerEl.textContent = `${formatClock(elapsedSec)} / 01:00`;
      progressFill.style.width = `${Math.min(100, (elapsedSec / SCAN_DURATION_SEC) * 100)}%`;

      const metrics = session.getMetrics();
      const diag = session.getDiagnostics();
      lastDiagnostics = diag;

      roiLabel.textContent = `Tracking: ${diag.faceTrackingMode} (${diag.processorMethod ?? "rPPG"})`;
      sampleStats.textContent = `${diag.totalSamplesReceived} frames · ${Math.round(diag.windowDurationMs / 1000)}s window`;

      const qualPct = Math.round((metrics.signal_quality ?? 0) * 100);
      const confPct = Math.round((metrics.confidence ?? 0) * 100);
      valQuality.textContent = String(qualPct);
      subQuality.textContent = `Confidence: ${confPct}%${metrics.snr != null ? ` · SNR ${metrics.snr.toFixed(1)}` : ""}`;
      qualitySamples.push(metrics.signal_quality ?? 0);

      faceOval.classList.toggle("good", qualPct >= 45 && confPct >= 40);

      if (metrics.bpm != null && metrics.confidence >= 0.35) {
        valBpm.textContent = metrics.bpm.toFixed(0);
        subBpm.textContent =
          metrics.confidence >= 0.6 ? "Steady pulse lock" : "Refining pulse estimate…";
        bpmSamples.push(metrics.bpm);
        setHrvStatus("live", "Live HRV scan");
      } else {
        setHrvStatus("warmup", elapsedSec < 12 ? "Calibrating (~10s)…" : "Acquiring clean signal…");
      }

      if (metrics.hrv_rmssd != null && Number.isFinite(metrics.hrv_rmssd)) {
        valHrv.textContent = metrics.hrv_rmssd.toFixed(0);
        subHrv.textContent = "Live RMSSD from pulse intervals";
        hrvSamples.push(metrics.hrv_rmssd);
      } else if (elapsedSec >= 15) {
        subHrv.textContent = "Gathering inter-beat intervals…";
      }

      if (metrics.respiration_rate != null && Number.isFinite(metrics.respiration_rate)) {
        valResp.textContent = metrics.respiration_rate.toFixed(1);
        subResp.textContent =
          metrics.respiration_confidence != null
            ? `Confidence: ${Math.round(metrics.respiration_confidence * 100)}%`
            : "Pulse-derived breathing rate";
        respSamples.push(metrics.respiration_rate);
      }

      const tip = getCoachingTip(diag, metrics);
      if (tip) {
        coachingBanner.textContent = tip;
        coachingBanner.hidden = false;
      } else {
        coachingBanner.hidden = true;
      }

      try {
        const trace = session.getTraceSnapshot(240);
        drawWaveform(trace.points ?? []);
      } catch {
        // trace may not be ready in first frames
      }

      diagPre.textContent = JSON.stringify(
        {
          state: diag.state.status,
          backendMode: diag.backendMode,
          faceTrackingMode: diag.faceTrackingMode,
          issues: diag.issues,
          bpm: metrics.bpm ?? null,
          hrv_rmssd: metrics.hrv_rmssd ?? null,
          respiration_rate: metrics.respiration_rate ?? null,
          confidence: Number((metrics.confidence ?? 0).toFixed(2)),
          signal_quality: Number((metrics.signal_quality ?? 0).toFixed(2)),
        },
        null,
        2
      );

      if (elapsedSec >= SCAN_DURATION_SEC) {
        void stopHrvScan(true);
      }
    }, 350);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    setHrvStatus("error", "Camera or SDK error");
    coachingBanner.textContent = `Could not start scan: ${msg}`;
    coachingBanner.hidden = false;
    btnStart.disabled = false;
    btnStop.disabled = true;
    toggleFaceMesh.disabled = false;
  }
}

function toggleBreathPacer(): void {
  breathEnabled = !breathEnabled;
  if (!breathEnabled) {
    if (breathTimer !== null) window.clearInterval(breathTimer);
    breathTimer = null;
    breathPhaseEl.textContent = "Off";
    btnBreath.textContent = "Enable Pacer";
    return;
  }
  breathStartMs = performance.now();
  btnBreath.textContent = "Disable Pacer";
  breathTimer = window.setInterval(() => {
    const cycleSec = ((performance.now() - breathStartMs) / 1000) % 10;
    if (cycleSec < 5) {
      breathPhaseEl.textContent = `Inhale slowly… (${Math.ceil(5 - cycleSec)}s)`;
    } else {
      breathPhaseEl.textContent = `Exhale gently… (${Math.ceil(10 - cycleSec)}s)`;
    }
  }, 200);
}

// ===================== JIHVA PARIKSHA (TONGUE SCANNER) =====================
function stopTongueCamera(): void {
  if (countdownTimer !== null) {
    window.clearInterval(countdownTimer);
    countdownTimer = null;
  }
  tongueCountdown.hidden = true;

  if (tongueStream) {
    for (const track of tongueStream.getTracks()) {
      track.stop();
    }
    tongueStream = null;
  }
  tongueVideo.srcObject = null;
  btnTongueCam.textContent = "Start Tongue Camera";
  btnTongueCapture.disabled = true;
  btnTongueNow.disabled = true;
  if (activeMode === "tongue") {
    backendBadge.textContent = "Camera: Idle";
    if (!lastTongueAnalysis) {
      setTongueStatus("idle", "Camera off — start webcam or upload a photo");
    }
  }
}

async function toggleTongueCamera(): Promise<void> {
  if (tongueStream) {
    stopTongueCamera();
    return;
  }

  // Ensure HRV camera is fully stopped before opening tongue camera
  await stopHrvScan(false);

  tongueCanvas.hidden = true;
  tongueVideo.hidden = false;
  tongueGuide.hidden = false;
  overlayTabs.hidden = true;
  setTongueStatus("warmup", "Opening camera…");

  try {
    tongueStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 960 },
        height: { ideal: 720 },
      },
      audio: false,
    });
    tongueVideo.srcObject = tongueStream;
    await tongueVideo.play();

    btnTongueCam.textContent = "Stop Camera";
    btnTongueCapture.disabled = false;
    btnTongueNow.disabled = false;
    backendBadge.textContent = "Tongue: Camera Live";
    setTongueStatus("live", "Align tongue inside the guide, then capture");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    setTongueStatus("error", `Camera error: ${msg}`);
  }
}

function drawTongueOverlay(mode: OverlayMode): void {
  if (!lastTongueAnalysis) return;
  currentOverlay = mode;
  tongueCanvas.width = lastTongueAnalysis.width;
  tongueCanvas.height = lastTongueAnalysis.height;
  const ctx = tongueCanvas.getContext("2d");
  if (!ctx) return;
  ctx.putImageData(lastTongueAnalysis.overlays[mode], 0, 0);

  for (const btn of overlayButtons) {
    btn.classList.toggle("active", btn.dataset.overlay === mode);
  }
}

function runTonguePipelineFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  source: "webcam" | "upload"
): void {
  const analysis = analyzeTongueImage(sourceCanvas, source);
  const report = evaluateAyurvedicRubric(analysis.features);

  lastTongueAnalysis = analysis;
  lastTongueReport = report;

  // Show analyzed canvas & overlay controls
  tongueVideo.hidden = true;
  tongueGuide.hidden = true;
  tongueCanvas.hidden = false;
  overlayTabs.hidden = false;
  drawTongueOverlay(currentOverlay);

  const f = analysis.features;
  tongueLightingBadge.textContent = `Lighting: ${f.lightingQuality} (L=${f.meanLuminance})`;
  setTongueStatus("live", `Analyzed (${source}) — switch overlays below`);

  // Render Ayurvedic Report
  tongueEmptyState.hidden = true;
  tongueReportContainer.hidden = false;
  btnTongueExport.disabled = false;

  tDominant.textContent = report.dominantTendency;
  tAma.textContent = `Ama: ${report.amaLevel}`;

  barVata.style.width = `${report.doshaScores.vata}%`;
  barPitta.style.width = `${report.doshaScores.pitta}%`;
  barKapha.style.width = `${report.doshaScores.kapha}%`;
  pctVata.textContent = `${report.doshaScores.vata}%`;
  pctPitta.textContent = `${report.doshaScores.pitta}%`;
  pctKapha.textContent = `${report.doshaScores.kapha}%`;

  tGroveName.textContent = `${report.recommendedGrove.sanskrit} — ${report.recommendedGrove.english}`;
  tGroveRationale.textContent = report.recommendedGrove.rationale;

  tColorSwatch.style.background = f.bodyColor.hex;
  tBodyColor.textContent = f.bodyColor.label;
  tBodySub.textContent = `${f.bodyColor.hex} · Redness ${f.bodyColor.rednessIndex}/100`;

  tCoating.textContent = `${f.coating.coveragePct}% (${f.coating.thickness})`;
  tCoatingSub.textContent = `Tint: ${f.coating.tint}`;

  tCracks.textContent = `${f.cracks.score} / 10`;
  tCracksSub.textContent = `${f.cracks.severity} (${f.cracks.crackPixelPct}% valley area)`;

  tMoisture.textContent = f.moisture.label;
  tScallopSub.textContent = `Margins: ${f.edgeScalloping.label} (${f.edgeScalloping.score}/10)`;

  tZonesGrid.innerHTML = f.zones
    .map(
      (z) => `
      <div class="zone-card">
        <strong>${z.label} (${z.sanskrit})</strong>
        <div class="zone-organs">${z.organs}</div>
        <div>Coating: <span class="mono">${z.coatingPct}%</span> · Red: <span class="mono">${z.rednessScore}</span></div>
      </div>
    `
    )
    .join("");

  tRulesList.innerHTML = report.triggeredRules
    .map(
      (r) =>
        `<li><code>${r.ruleId}</code> — <strong>${r.observation}:</strong> ${r.ayurvedicMeaning}</li>`
    )
    .join("");

  tJsonPre.textContent = JSON.stringify({ features: f, ayurvedicReport: report }, null, 2);
  updateCombinedExportVisibility();
}

function captureTongueFrameNow(): void {
  if (!tongueStream || !tongueVideo.videoWidth) return;
  const snap = document.createElement("canvas");
  snap.width = tongueVideo.videoWidth;
  snap.height = tongueVideo.videoHeight;
  const ctx = snap.getContext("2d");
  if (!ctx) return;

  // Mirror to match preview
  ctx.translate(snap.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(tongueVideo, 0, 0, snap.width, snap.height);

  stopTongueCamera();
  runTonguePipelineFromCanvas(snap, "webcam");
}

function captureTongueWithCountdown(): void {
  if (!tongueStream) return;
  if (countdownTimer !== null) window.clearInterval(countdownTimer);

  let remaining = 3;
  tongueCountdown.textContent = String(remaining);
  tongueCountdown.hidden = false;
  btnTongueCapture.disabled = true;
  btnTongueNow.disabled = true;

  countdownTimer = window.setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      if (countdownTimer !== null) window.clearInterval(countdownTimer);
      countdownTimer = null;
      tongueCountdown.hidden = true;
      captureTongueFrameNow();
    } else {
      tongueCountdown.textContent = String(remaining);
    }
  }, 1000);
}

function handleTonguePhotoUpload(file: File): void {
  stopTongueCamera();
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const snap = document.createElement("canvas");
    snap.width = img.naturalWidth;
    snap.height = img.naturalHeight;
    const ctx = snap.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      runTonguePipelineFromCanvas(snap, "upload");
    }
    URL.revokeObjectURL(url);
  };
  img.onerror = () => {
    setTongueStatus("error", "Could not read that image file.");
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

// ===================== EVENT WIRING =====================
tabHrv.addEventListener("click", () => void switchMode("hrv"));
tabTongue.addEventListener("click", () => void switchMode("tongue"));
btnGoTongue.addEventListener("click", () => void switchMode("tongue"));

btnStart.addEventListener("click", () => void startHrvScan());
btnStop.addEventListener("click", () => void stopHrvScan(true));
btnBreath.addEventListener("click", toggleBreathPacer);
btnExport.addEventListener("click", () => {
  if (!lastHrvSummary) return;
  downloadJson(`mahakashay-hrv-${Date.now()}.json`, lastHrvSummary);
});

btnTongueCam.addEventListener("click", () => void toggleTongueCamera());
btnTongueCapture.addEventListener("click", captureTongueWithCountdown);
btnTongueNow.addEventListener("click", captureTongueFrameNow);
tongueFileInput.addEventListener("change", () => {
  const file = tongueFileInput.files?.[0];
  if (file) handleTonguePhotoUpload(file);
  tongueFileInput.value = "";
});

for (const btn of overlayButtons) {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.overlay as OverlayMode | undefined;
    if (mode) drawTongueOverlay(mode);
  });
}

btnTongueExport.addEventListener("click", () => {
  if (!lastTongueAnalysis || !lastTongueReport) return;
  downloadJson(`mahakashay-jihva-${Date.now()}.json`, {
    features: lastTongueAnalysis.features,
    ayurvedicReport: lastTongueReport,
  });
});

btnExportCombined.addEventListener("click", () => {
  if (!lastHrvSummary || !lastTongueAnalysis || !lastTongueReport) return;
  downloadJson(`mahakashay-wellness-session-${Date.now()}.json`, {
    sessionTimestamp: new Date().toISOString(),
    hrv: lastHrvSummary,
    jihvaPariksha: {
      features: lastTongueAnalysis.features,
      ayurvedicReport: lastTongueReport,
    },
  });
});

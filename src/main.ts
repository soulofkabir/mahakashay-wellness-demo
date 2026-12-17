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
  BvpAccumulator,
  computeKubiosMetrics,
  type KubiosHrvMetrics,
} from "./hrvAnalytics";
import {
  analyzeTongueImage,
  type CaptureContext,
  type OverlayMode,
  type TongueAnalysisResult,
} from "./tongueAnalyzer";
import {
  compareBioenergeticSessions,
  evaluateAyurvedicRubric,
  type AyurvedicReport,
  type HrvTriangulationInput,
  type SavedSessionSnapshot,
  type WellbeingCheckIn,
} from "./ayurvedaRubric";
import { openPrintableClientReport } from "./reportPrint";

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
const heartIcon = document.getElementById("heart-icon") as HTMLSpanElement;
const auraBpm = document.getElementById("aura-bpm") as HTMLElement;

const valBpm = document.getElementById("val-bpm") as HTMLSpanElement;
const subBpm = document.getElementById("sub-bpm") as HTMLDivElement;
const valHrv = document.getElementById("val-hrv") as HTMLSpanElement;
const subHrv = document.getElementById("sub-hrv") as HTMLDivElement;
const valResp = document.getElementById("val-resp") as HTMLSpanElement;
const subResp = document.getElementById("sub-resp") as HTMLDivElement;
const valQuality = document.getElementById("val-quality") as HTMLSpanElement;
const subQuality = document.getElementById("sub-quality") as HTMLDivElement;

// Kubios Gauge & Table elements
const valPns = document.getElementById("val-pns") as HTMLSpanElement;
const barPns = document.getElementById("bar-pns") as HTMLDivElement;
const valSns = document.getElementById("val-sns") as HTMLSpanElement;
const barSns = document.getElementById("bar-sns") as HTMLDivElement;

const kMeanRr = document.getElementById("k-mean-rr") as HTMLElement;
const kSdnn = document.getElementById("k-sdnn") as HTMLElement;
const kSd1 = document.getElementById("k-sd1") as HTMLElement;
const kSd2 = document.getElementById("k-sd2") as HTMLElement;
const kSi = document.getElementById("k-si") as HTMLElement;
const kResp = document.getElementById("k-resp") as HTMLElement;
const kLf = document.getElementById("k-lf") as HTMLElement;
const kHf = document.getElementById("k-hf") as HTMLElement;
const kLfNu = document.getElementById("k-lf-nu") as HTMLElement;
const kHfNu = document.getElementById("k-hf-nu") as HTMLElement;
const kLfHf = document.getElementById("k-lf-hf") as HTMLElement;

const sampleStats = document.getElementById("sample-stats") as HTMLSpanElement;
const beatStats = document.getElementById("beat-stats") as HTMLSpanElement;
const waveformCanvas = document.getElementById("waveform-canvas") as HTMLCanvasElement;
const waveformCtx = waveformCanvas.getContext("2d");
const poincareCanvas = document.getElementById("poincare-canvas") as HTMLCanvasElement;
const poincareCtx = poincareCanvas.getContext("2d");
const diagPre = document.getElementById("diag-pre") as HTMLPreElement;

const summaryBox = document.getElementById("summary-box") as HTMLDivElement;
const summaryNote = document.getElementById("summary-note") as HTMLParagraphElement;

// ===================== TONGUE ELEMENTS (QR³ v1.0) =====================
const ctxParticipantId = document.getElementById("ctx-participant-id") as HTMLInputElement;
const ctxFood = document.getElementById("ctx-food") as HTMLSelectElement;
const ctxOral = document.getElementById("ctx-oral") as HTMLSelectElement;
const ctxHydration = document.getElementById("ctx-hydration") as HTMLSelectElement;
const ctxRedflag = document.getElementById("ctx-redflag") as HTMLInputElement;

const viewPills = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-capture-view]"));
const statusViewFrontal = document.getElementById("status-view-frontal") as HTMLElement;
const statusViewAngled = document.getElementById("status-view-angled") as HTMLElement;

const tongueVideo = document.getElementById("tongue-video") as HTMLVideoElement;
const tongueCanvas = document.getElementById("tongue-result-canvas") as HTMLCanvasElement;
const tongueGuide = document.getElementById("tongue-guide") as HTMLDivElement;
const tongueStatusDot = document.getElementById("tongue-status-dot") as HTMLSpanElement;
const tongueStatusText = document.getElementById("tongue-status-text") as HTMLSpanElement;
const tongueCountdown = document.getElementById("tongue-countdown") as HTMLDivElement;
const tongueLightingBadge = document.getElementById("tongue-lighting-badge") as HTMLSpanElement;
const overlayTabs = document.getElementById("overlay-tabs") as HTMLDivElement;
const overlayButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".overlay-btn"));

const btnTongueCam = document.getElementById("btn-tongue-cam") as HTMLButtonElement;
const btnTongueCapture = document.getElementById("btn-tongue-capture") as HTMLButtonElement;
const btnTongueNow = document.getElementById("btn-tongue-now") as HTMLButtonElement;
const tongueFileInput = document.getElementById("tongue-file-input") as HTMLInputElement;
const btnTonguePrint = document.getElementById("btn-tongue-print") as HTMLButtonElement;
const btnTongueExport = document.getElementById("btn-tongue-export") as HTMLButtonElement;

// Wellbeing Check-In (RRH Self-Report)
const wbInclude = document.getElementById("wb-include") as HTMLInputElement;
const wbCalmness = document.getElementById("wb-calmness") as HTMLInputElement;
const wbClarity = document.getElementById("wb-clarity") as HTMLInputElement;
const wbStress = document.getElementById("wb-stress") as HTMLInputElement;
const wbConnection = document.getElementById("wb-connection") as HTMLInputElement;
const wbCalmnessVal = document.getElementById("wb-calmness-val") as HTMLElement;
const wbClarityVal = document.getElementById("wb-clarity-val") as HTMLElement;
const wbStressVal = document.getElementById("wb-stress-val") as HTMLElement;
const wbConnectionVal = document.getElementById("wb-connection-val") as HTMLElement;
const wbEnergy = document.getElementById("wb-energy") as HTMLSelectElement;
const wbDigestion = document.getElementById("wb-digestion") as HTMLSelectElement;
const wbSleep = document.getElementById("wb-sleep") as HTMLSelectElement;

// RRH 7-Score & Before-After Elements
const scoreOverall = document.getElementById("score-overall") as HTMLSpanElement;
const tBioBasis = document.getElementById("t-bio-basis") as HTMLElement;
const tBioScoreGrid = document.getElementById("t-bio-score-grid") as HTMLDivElement;
const tStickyCaution = document.getElementById("t-sticky-caution") as HTMLParagraphElement;

const btnSaveBaseline = document.getElementById("btn-save-baseline") as HTMLButtonElement;
const btnSaveFollowup = document.getElementById("btn-save-followup") as HTMLButtonElement;
const btnClearBa = document.getElementById("btn-clear-ba") as HTMLButtonElement;
const baStatusText = document.getElementById("ba-status-text") as HTMLDivElement;
const tBeforeAfterCard = document.getElementById("t-before-after-card") as HTMLDivElement;
const baArchetype = document.getElementById("ba-archetype") as HTMLSpanElement;
const baImgBefore = document.getElementById("ba-img-before") as HTMLImageElement;
const baImgAfter = document.getElementById("ba-img-after") as HTMLImageElement;
const baDateBefore = document.getElementById("ba-date-before") as HTMLSpanElement;
const baDateAfter = document.getElementById("ba-date-after") as HTMLSpanElement;
const baSummaryText = document.getElementById("ba-summary-text") as HTMLParagraphElement;
const baDeltasBody = document.getElementById("ba-deltas-body") as HTMLTableSectionElement;

const tongueEmptyState = document.getElementById("tongue-empty-state") as HTMLDivElement;
const tongueReportContainer = document.getElementById("tongue-report-container") as HTMLDivElement;
const tQualityBanner = document.getElementById("t-quality-banner") as HTMLDivElement;
const tQualityPill = document.getElementById("t-quality-pill") as HTMLSpanElement;
const tSessionMeta = document.getElementById("t-session-meta") as HTMLSpanElement;
const tQualityReasons = document.getElementById("t-quality-reasons") as HTMLUListElement;
const tRetakePrompt = document.getElementById("t-retake-prompt") as HTMLParagraphElement;
const tReviewAlert = document.getElementById("t-review-alert") as HTMLDivElement;
const tReviewReasons = document.getElementById("t-review-reasons") as HTMLUListElement;
const tReviewGuidance = document.getElementById("t-review-guidance") as HTMLParagraphElement;

const tDominant = document.getElementById("t-dominant") as HTMLElement;
const tAma = document.getElementById("t-ama") as HTMLSpanElement;
const barVata = document.getElementById("bar-vata") as HTMLDivElement;
const barPitta = document.getElementById("bar-pitta") as HTMLDivElement;
const barKapha = document.getElementById("bar-kapha") as HTMLDivElement;
const pctVata = document.getElementById("pct-vata") as HTMLSpanElement;
const pctPitta = document.getElementById("pct-pitta") as HTMLSpanElement;
const pctKapha = document.getElementById("pct-kapha") as HTMLSpanElement;
const tFlags = document.getElementById("t-flags") as HTMLDivElement;
const tGroveName = document.getElementById("t-grove-name") as HTMLElement;
const tGroveRationale = document.getElementById("t-grove-rationale") as HTMLParagraphElement;
const tPractices = document.getElementById("t-practices") as HTMLUListElement;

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

const tSummaryBullets = document.getElementById("t-summary-bullets") as HTMLUListElement;
const tRefNote = document.getElementById("t-ref-note") as HTMLParagraphElement;
const tRegionsGrid = document.getElementById("t-regions-grid") as HTMLDivElement;
const tLayersList = document.getElementById("t-layers-list") as HTMLDivElement;
const tZoneHighlights = document.getElementById("t-zone-highlights") as HTMLDivElement;
const svgSpineLine = document.getElementById("svg-spine-line");
const tRulesList = document.getElementById("t-rules-list") as HTMLUListElement;
const tJsonPre = document.getElementById("t-json-pre") as HTMLPreElement;

// ===================== STATE =====================
interface HrvSessionSummary {
  timestamp: string;
  durationSec: number;
  avgSignalQualityPct: number;
  faceTrackingMode: string;
  kubiosMetrics: Omit<KubiosHrvMetrics, "rrIntervalsMs">;
}

let activeMode: ScannerMode = "hrv";

// HRV state
let session: RppgSession | null = null;
let hrvStream: MediaStream | null = null;
let pollTimer: number | null = null;
let scanStartMs = 0;
let lastDiagnostics: RppgSessionDiagnostics | null = null;
let lastKubios: KubiosHrvMetrics | null = null;
let lastHrvSummary: HrvSessionSummary | null = null;
let qualitySamples: number[] = [];
const bvpAccum = new BvpAccumulator();

// Prana pacer state
let breathEnabled = false;
let breathTimer: number | null = null;
let breathStartMs = 0;

// Tongue state (2-view QR³)
let tongueStream: MediaStream | null = null;
let countdownTimer: number | null = null;
let activeCaptureView: "frontal" | "angled" = "frontal";
let frontalCanvasStore: HTMLCanvasElement | null = null;
let angledCanvasStore: HTMLCanvasElement | null = null;
let lastCaptureSource: "webcam" | "upload" = "webcam";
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
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

function setHrvStatus(mode: "idle" | "warmup" | "live" | "error", text: string): void {
  statusDot.className = "status-dot" + (mode === "idle" ? "" : ` ${mode}`);
  statusText.textContent = text;
}

function setTongueStatus(mode: "idle" | "warmup" | "live" | "error", text: string): void {
  tongueStatusDot.className = "status-dot" + (mode === "idle" ? "" : ` ${mode}`);
  tongueStatusText.textContent = text;
}

function setCenteredGauge(el: HTMLDivElement, value: number | null): void {
  if (value == null || !Number.isFinite(value)) {
    el.style.left = "50%";
    el.style.width = "0%";
    return;
  }
  const clamped = Math.max(-3, Math.min(3, value));
  const pct = (Math.abs(clamped) / 3) * 50;
  if (clamped >= 0) {
    el.style.left = "50%";
    el.style.width = `${pct}%`;
  } else {
    el.style.left = `${50 - pct}%`;
    el.style.width = `${pct}%`;
  }
}

// ===================== MODE SWITCHING =====================
async function switchMode(nextMode: ScannerMode): Promise<void> {
  if (activeMode === nextMode) return;
  if (activeMode === "hrv") await stopHrvScan(false);
  else stopTongueCamera();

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

// ===================== HRV RENDERING =====================
function getCoachingTip(diag: RppgSessionDiagnostics | null, m: Metrics | null): string | null {
  const issues = new Set([...(diag?.issues ?? []), ...(m?.reason_codes ?? [])]);
  if (issues.has("backend_unavailable")) {
    return "WASM backend did not initialize. Refresh or check browser WebAssembly support.";
  }
  if (issues.has("excessive_motion") || issues.has("high_motion")) {
    return "Hold still — subtle head movement disrupts HRV peak timing.";
  }
  if (issues.has("high_clipping")) {
    return "Lighting is too bright on your face — reduce direct glare.";
  }
  if (issues.has("low_skin_ratio")) {
    return "Move closer and face even front light so forehead and cheeks are visible.";
  }
  if (issues.has("insufficient_window")) {
    return "Calibrating pulse window (~10s)… breathe calmly and stay steady.";
  }
  return null;
}

function drawWaveform(points: Array<{ intensity?: number; value?: number }>): void {
  if (!waveformCtx) return;
  const w = waveformCanvas.width;
  const h = waveformCanvas.height;
  waveformCtx.clearRect(0, 0, w, h);

  waveformCtx.strokeStyle = "rgba(46, 77, 61, 0.16)";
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

  const grad = waveformCtx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, "#2e4d3d");
  grad.addColorStop(0.55, "#527f5b");
  grad.addColorStop(1, "#78a982");

  waveformCtx.strokeStyle = grad;
  waveformCtx.lineWidth = 2.2;
  waveformCtx.beginPath();
  vals.forEach((v, idx) => {
    const x = (idx / (vals.length - 1)) * w;
    const norm = (v - minVal) / span;
    const y = h - 12 - norm * (h - 24);
    if (idx === 0) waveformCtx.moveTo(x, y);
    else waveformCtx.lineTo(x, y);
  });
  waveformCtx.stroke();
}

function drawPoincare(rr: number[]): void {
  if (!poincareCtx) return;
  const w = poincareCanvas.width;
  const h = poincareCanvas.height;
  poincareCtx.clearRect(0, 0, w, h);

  // Diagonal identity line
  poincareCtx.strokeStyle = "rgba(46, 77, 61, 0.18)";
  poincareCtx.lineWidth = 1;
  poincareCtx.beginPath();
  poincareCtx.moveTo(10, h - 10);
  poincareCtx.lineTo(w - 10, 10);
  poincareCtx.stroke();

  if (rr.length < 3) return;
  const minR = Math.min(...rr) - 40;
  const maxR = Math.max(...rr) + 40;
  const span = Math.max(100, maxR - minR);

  poincareCtx.fillStyle = "rgba(46, 77, 61, 0.85)";
  for (let i = 0; i < rr.length - 1; i++) {
    const x = 10 + ((rr[i] - minR) / span) * (w - 20);
    const y = h - 10 - ((rr[i + 1] - minR) / span) * (h - 20);
    poincareCtx.beginPath();
    poincareCtx.arc(x, y, 2.5, 0, Math.PI * 2);
    poincareCtx.fill();
  }
}

function renderKubiosPanel(k: KubiosHrvMetrics): void {
  beatStats.textContent = `${k.beatCount} beats`;

  valPns.textContent = k.pnsIndex != null ? (k.pnsIndex > 0 ? `+${k.pnsIndex}` : `${k.pnsIndex}`) : "—";
  setCenteredGauge(barPns, k.pnsIndex);

  valSns.textContent = k.snsIndex != null ? (k.snsIndex > 0 ? `+${k.snsIndex}` : `${k.snsIndex}`) : "—";
  setCenteredGauge(barSns, k.snsIndex);

  kMeanRr.textContent = k.meanRrMs != null ? `${k.meanRrMs} ms` : "-- ms";
  kSdnn.textContent = k.sdnnMs != null ? `${k.sdnnMs} ms` : "-- ms";
  kSd1.textContent = k.sd1Ms != null ? `${k.sd1Ms} ms` : "-- ms";
  kSd2.textContent = k.sd2Ms != null ? `${k.sd2Ms} ms` : "-- ms";
  kSi.textContent = k.stressIndex != null ? `${k.stressIndex}` : "--";
  kResp.textContent = k.respiratoryRateBrpm != null ? `${k.respiratoryRateBrpm} /min` : "-- /min";
  kLf.textContent = k.lfPowerMs2 != null ? `${k.lfPowerMs2} ms²` : "-- ms²";
  kHf.textContent = k.hfPowerMs2 != null ? `${k.hfPowerMs2} ms²` : "-- ms²";
  kLfNu.textContent = k.lfNuPct != null ? `${k.lfNuPct} %` : "-- %";
  kHfNu.textContent = k.hfNuPct != null ? `${k.hfNuPct} %` : "-- %";
  kLfHf.textContent = k.lfHfRatio != null ? `${k.lfHfRatio}` : "--";

  drawPoincare(k.rrIntervalsMs);
}

function renderHrvSummary(elapsedSec: number): void {
  const avgQual =
    qualitySamples.length > 0
      ? Math.round((qualitySamples.reduce((a, b) => a + b, 0) / qualitySamples.length) * 100)
      : 0;

  if (!lastKubios) return;
  const { rrIntervalsMs: _ignored, ...kubiosClean } = lastKubios;
  lastHrvSummary = {
    timestamp: new Date().toISOString(),
    durationSec: Math.round(elapsedSec),
    avgSignalQualityPct: avgQual,
    faceTrackingMode: lastDiagnostics?.faceTrackingMode ?? "unknown",
    kubiosMetrics: kubiosClean,
  };

  const pns = kubiosClean.pnsIndex;
  const rmssd = kubiosClean.rmssdMs;
  if (pns != null && rmssd != null) {
    const state =
      pns >= 0.4
        ? "Strong parasympathetic tone (restorative, calm state) — ideal readiness."
        : pns >= -0.6
          ? "Balanced autonomic state — a 2-minute Prana breathing session in Mahakashay Van can lift coherence further."
          : "Elevated sympathetic load (or capture movement) — try slow 5s/5s breathing and rescan in steady front light.";
    summaryNote.textContent = `${state} (RMSSD: ${rmssd} ms · PNS: ${pns > 0 ? `+${pns}` : pns} · Quality: ${avgQual}%.)`;
  } else {
    summaryNote.textContent = `Scan saved (${kubiosClean.beatCount} clean beats, quality ${avgQual}%). For full LF/HF spectral metrics, complete a steady 60-second scan.`;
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
      // ignore
    }
    session = null;
  }

  if (hrvStream) {
    for (const track of hrvStream.getTracks()) track.stop();
    hrvStream = null;
  }
  videoEl.srcObject = null;

  btnStart.disabled = false;
  btnStop.disabled = true;
  toggleFaceMesh.disabled = false;
  faceOval.classList.remove("good");
  heartIcon.classList.remove("beating");
  coachingBanner.hidden = true;
  backendBadge.textContent = "Camera: Idle";
  setHrvStatus("idle", showSummary && elapsedSec >= 12 ? "Scan complete" : "Ready to scan");

  if (showSummary && elapsedSec >= 12) renderHrvSummary(elapsedSec);
}

async function startHrvScan(): Promise<void> {
  stopTongueCamera();
  await stopHrvScan(false);

  qualitySamples = [];
  lastDiagnostics = null;
  lastKubios = null;
  bvpAccum.reset();
  summaryBox.hidden = true;

  valBpm.textContent = "--";
  auraBpm.textContent = "--";
  valHrv.textContent = "--";
  valResp.textContent = "--";
  valQuality.textContent = "--";
  subBpm.textContent = "Warmup takes ~10s";
  subHrv.textContent = "Stabilizes after 20–30s";
  subResp.textContent = "Pulse-derived breathing";
  subQuality.textContent = "Confidence: --%";
  progressFill.style.width = "0%";
  scanTimerEl.textContent = "00:00 / 01:00";

  btnStart.disabled = true;
  btnStop.disabled = false;
  toggleFaceMesh.disabled = true;
  setHrvStatus("warmup", "Requesting camera…");

  try {
    hrvStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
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
      coachingBanner.textContent = "The rPPG WASM runtime failed to load.";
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
      sampleStats.textContent = `${diag.totalSamplesReceived} frames`;

      const qualPct = Math.round((metrics.signal_quality ?? 0) * 100);
      const confPct = Math.round((metrics.confidence ?? 0) * 100);
      valQuality.textContent = String(qualPct);
      subQuality.textContent = `Confidence: ${confPct}%${metrics.snr != null ? ` · SNR ${metrics.snr.toFixed(1)}` : ""}`;
      qualitySamples.push(metrics.signal_quality ?? 0);
      faceOval.classList.toggle("good", qualPct >= 45 && confPct >= 40);

      try {
        const trace = session.getTraceSnapshot(240);
        const pts = trace.points ?? [];
        drawWaveform(pts);
        bvpAccum.ingest(pts);
      } catch {
        // early warmup frames
      }

      const kubios = computeKubiosMetrics(
        bvpAccum.getPoints(),
        metrics.bpm,
        metrics.hrv_rmssd,
        metrics.respiration_rate
      );
      lastKubios = kubios;
      renderKubiosPanel(kubios);

      if (metrics.bpm != null && metrics.confidence >= 0.35) {
        const bpmStr = metrics.bpm.toFixed(0);
        valBpm.textContent = bpmStr;
        auraBpm.textContent = bpmStr;
        heartIcon.classList.add("beating");
        subBpm.textContent = metrics.confidence >= 0.6 ? "Steady pulse lock" : "Refining pulse…";
        setHrvStatus("live", "Live HRV scan");
      } else {
        setHrvStatus("warmup", elapsedSec < 12 ? "Calibrating (~10s)…" : "Acquiring clean signal…");
      }

      if (kubios.rmssdMs != null) {
        valHrv.textContent = kubios.rmssdMs.toFixed(0);
        subHrv.textContent = `SDNN ${kubios.sdnnMs ?? "--"} ms · ${kubios.beatCount} beats`;
      }

      if (metrics.respiration_rate != null && Number.isFinite(metrics.respiration_rate)) {
        valResp.textContent = metrics.respiration_rate.toFixed(1);
        subResp.textContent =
          metrics.respiration_confidence != null
            ? `Confidence: ${Math.round(metrics.respiration_confidence * 100)}%`
            : "Pulse-derived breathing";
      }

      const tip = getCoachingTip(diag, metrics);
      if (tip) {
        coachingBanner.textContent = tip;
        coachingBanner.hidden = false;
      } else {
        coachingBanner.hidden = true;
      }

      diagPre.textContent = JSON.stringify(
        {
          state: diag.state.status,
          backendMode: diag.backendMode,
          faceTrackingMode: diag.faceTrackingMode,
          issues: diag.issues,
          kubiosPreview: {
            beats: kubios.beatCount,
            meanRrMs: kubios.meanRrMs,
            rmssdMs: kubios.rmssdMs,
            sdnnMs: kubios.sdnnMs,
            pnsIndex: kubios.pnsIndex,
            snsIndex: kubios.snsIndex,
            lfHfRatio: kubios.lfHfRatio,
          },
        },
        null,
        2
      );

      if (elapsedSec >= SCAN_DURATION_SEC) void stopHrvScan(true);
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
    breathPhaseEl.textContent =
      cycleSec < 5
        ? `Inhale deeply… (${Math.ceil(5 - cycleSec)}s)`
        : `Exhale softly… (${Math.ceil(10 - cycleSec)}s)`;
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
    for (const track of tongueStream.getTracks()) track.stop();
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
  await stopHrvScan(false);

  tongueCanvas.hidden = true;
  tongueVideo.hidden = false;
  tongueGuide.hidden = false;
  overlayTabs.hidden = true;
  setTongueStatus("warmup", "Opening camera…");

  try {
    tongueStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 } },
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

function readCaptureContext(): CaptureContext {
  return {
    participantId: ctxParticipantId.value.trim() || "anonymous",
    lastFoodTiming: ctxFood.value as CaptureContext["lastFoodTiming"],
    oralCleaning: ctxOral.value as CaptureContext["oralCleaning"],
    hydration: ctxHydration.value as CaptureContext["hydration"],
    recentNotes: "",
    redFlagSymptoms: ctxRedflag.checked,
  };
}

function selectCaptureView(view: "frontal" | "angled"): void {
  activeCaptureView = view;
  for (const pill of viewPills) {
    pill.classList.toggle("active", pill.dataset.captureView === view);
  }
}

function runQr3TonguePipeline(): void {
  if (!frontalCanvasStore) {
    setTongueStatus("warmup", "View 2 saved — now capture or upload View 1 (Frontal) to analyze.");
    return;
  }

  const ctx = readCaptureContext();
  const analysis = analyzeTongueImage(
    frontalCanvasStore,
    lastCaptureSource,
    ctx,
    angledCanvasStore
  );
  const report = evaluateAyurvedicRubric(
    analysis.features,
    readWellbeingCheckIn(),
    getHrvTriangulation()
  );

  lastTongueAnalysis = analysis;
  lastTongueReport = report;

  tongueVideo.hidden = true;
  tongueGuide.hidden = true;
  tongueCanvas.hidden = false;
  overlayTabs.hidden = false;
  drawTongueOverlay(currentOverlay);

  const f = analysis.features;
  const statusLabel = f.captureStatus.replace(/_/g, " ").toUpperCase();
  tongueLightingBadge.textContent = `Quality: ${statusLabel}`;
  setTongueStatus(
    f.captureStatus === "retake_required" ? "error" : "live",
    f.captureStatus === "retake_required"
      ? "Retake recommended — see corrective guidance"
      : `Analyzed (${f.viewsCaptured.angled ? "Frontal + Angled" : "Frontal"})`
  );

  tongueEmptyState.hidden = true;
  tongueReportContainer.hidden = false;
  btnTongueExport.disabled = false;
  btnTonguePrint.disabled = false;

  // Capture Quality Banner
  tQualityBanner.className = `qr3-quality-banner status-${f.captureStatus}`;
  tQualityPill.textContent = statusLabel;
  tSessionMeta.textContent = `${f.sessionId} · ${f.viewsCaptured.angled ? "2 views" : "1 view"}`;
  tQualityReasons.innerHTML = f.qualityReasons.length
    ? f.qualityReasons.map((r) => `<li>${r}</li>`).join("")
    : `<li>Framing, neutral lighting, focus, and visible regions passed capture checks.</li>`;
  if (f.retakePrompt) {
    tRetakePrompt.textContent = f.retakePrompt;
    tRetakePrompt.hidden = false;
  } else {
    tRetakePrompt.hidden = true;
  }

  // Clinical Review Safeguard
  if (report.professionalReviewFlag.required) {
    tReviewAlert.hidden = false;
    tReviewReasons.innerHTML = report.professionalReviewFlag.reasons
      .map((r) => `<li>${r}</li>`)
      .join("");
    tReviewGuidance.textContent = report.professionalReviewFlag.guidance;
  } else {
    tReviewAlert.hidden = true;
  }

  // Dosha Balance (%) + Flags + Mahakashay Van Grove
  tDominant.textContent = report.dominantTendency;
  tAma.textContent = `Coating (Ama): ${report.amaLevel}`;
  barVata.style.width = `${report.doshaScores.vata}%`;
  barPitta.style.width = `${report.doshaScores.pitta}%`;
  barKapha.style.width = `${report.doshaScores.kapha}%`;
  pctVata.textContent = `${report.doshaScores.vata}%`;
  pctPitta.textContent = `${report.doshaScores.pitta}%`;
  pctKapha.textContent = `${report.doshaScores.kapha}%`;

  const flagChips: string[] = [];
  if (f.redTipFlag) flagChips.push(`<span class="flag-chip">Red Tip (Sadhaka Pitta)</span>`);
  if (f.redLateralMarginsFlag) flagChips.push(`<span class="flag-chip">Red Margins</span>`);
  if (f.cracks.midlineSpineCrack) flagChips.push(`<span class="flag-chip">Midline Fissure</span>`);
  if (f.edgeScalloping.label !== "Smooth") {
    flagChips.push(`<span class="flag-chip">${f.edgeScalloping.label}</span>`);
  }
  flagChips.push(`<span class="flag-chip info">Shape: ${f.shape.label}</span>`);
  if (f.coating.giLocation !== "Clear / Minimal") {
    flagChips.push(`<span class="flag-chip info">Coating: ${f.coating.giLocation}</span>`);
  }
  tFlags.innerHTML = flagChips.join("");

  tGroveName.textContent = `${report.recommendedGrove.sanskrit} — ${report.recommendedGrove.english}`;
  tGroveRationale.textContent = report.recommendedGrove.rationale;
  tPractices.innerHTML = report.dailyPractices.map((p) => `<li>${p}</li>`).join("");

  // RRH 7-Parameter Bio-Energetic Coherence Scorecard (/10)
  const bs = report.bioenergeticScores;
  scoreOverall.textContent = bs.overallCoherence.toFixed(1);
  const basisParts = ["Tongue visuals"];
  if (bs.hrvTriangulated) basisParts.unshift("Live HRV");
  if (bs.selfReportIntegrated) basisParts.push("Self-report");
  tBioBasis.textContent = `Observational wellness scale · ${basisParts.join(" + ")}`;

  const bioItems: Array<{ label: string; val: number }> = [
    { label: "Vital Energy / Prāṇa Śakti", val: bs.vitalEnergyPrana },
    { label: "Digestive Balance / Agni", val: bs.digestiveBalanceAgni },
    { label: "Āma Reduction Indicator", val: bs.amaReduction },
    { label: "Pitta Regulation", val: bs.pittaRegulation },
    { label: "Emotional Coherence", val: bs.emotionalCoherence },
    { label: "Autonomic Regulation", val: bs.autonomicRegulation },
  ];
  tBioScoreGrid.innerHTML = bioItems
    .map(
      (it) => `
      <div class="bio-score-item">
        <div class="bio-score-top"><span>${it.label}</span><strong>${it.val.toFixed(1)}/10</strong></div>
        <div class="bio-bar-track"><div class="bio-bar-fill" style="width:${Math.round(it.val * 10)}%"></div></div>
      </div>
    `
    )
    .join("");

  if (bs.stickyShineCaution) {
    tStickyCaution.textContent =
      "Caution (RRH-010 nuance): Surface shine appears wet/sticky alongside margin waviness or coating — read as possible fluid/metabolic blockage rather than healthy Prāṇa luster.";
    tStickyCaution.hidden = false;
  } else {
    tStickyCaution.hidden = true;
  }

  renderBeforeAfterPanel();

  // 4 Visual Feature Cards
  tColorSwatch.style.backgroundColor = f.bodyColor.hex;
  tBodyColor.textContent = f.bodyColor.label.replace(" (Reference)", "");
  tBodySub.textContent = `Redness ${f.bodyColor.rednessIndex}/100 · Sat ${f.bodyColor.saturationPct}%`;

  tCoating.textContent = `${f.coating.coveragePct}% (${f.coating.tint})`;
  tCoatingSub.textContent = `${f.coating.thickness} · ${f.coating.texture}`;

  tCracks.textContent = f.cracks.severity;
  tCracksSub.textContent = f.cracks.midlineSpineCrack
    ? `Central midline groove · ${f.cracks.crackPixelPct}%`
    : `Fissure index ${f.cracks.crackPixelPct}%`;

  tMoisture.textContent = f.moisture.label.replace(" (Reference)", "");
  tScallopSub.textContent = `${f.edgeScalloping.label} · ${f.sheen.label}`;

  // 9-Zone Organ Breakdown Cards + Interactive SVG
  tZonesGrid.innerHTML = f.zones
    .map(
      (z) => `
      <div class="zone-card status-${z.status}">
        <strong>${z.label}</strong>
        <div class="zone-organs">${z.sanskrit}</div>
        <div>Coat ${z.coatingPct}% · Red ${z.rednessScore}</div>
      </div>
    `
    )
    .join("");

  for (const z of f.zones) {
    const svgEl = document.getElementById(`svg-z-${z.id}`);
    if (svgEl) {
      svgEl.classList.remove("status-coated", "status-heat");
      if (z.status === "coated") svgEl.classList.add("status-coated");
      else if (z.status === "heat") svgEl.classList.add("status-heat");
    }
  }
  if (svgSpineLine) {
    svgSpineLine.classList.toggle("active", f.cracks.midlineSpineCrack);
  }
  tZoneHighlights.innerHTML = `<ul>${report.zoneHighlights.map((h) => `<li>${h}</li>`).join("")}</ul>`;

  // Collapsible QR³ v1.0 Practitioner Detail
  tSummaryBullets.innerHTML = report.appearanceSummaryBullets
    .map((b) => `<li>${b}</li>`)
    .join("");
  tRefNote.textContent = report.referenceAppearanceNote;

  tRegionsGrid.innerHTML = f.qr3Regions
    .map(
      (reg) => `
      <div class="region-chip vis-${reg.visibility}">
        <strong>${reg.label}</strong>
        <span>${reg.visibility.replace("_", " ")}</span>
      </div>
    `
    )
    .join("");

  tLayersList.innerHTML = f.qr3Layers
    .map(
      (layer) => `
      <div class="qr3-layer-row">
        <div class="layer-top">
          <strong>${layer.layerNumber}. ${layer.layerName}</strong>
          <span class="layer-meta">
            <span class="layer-badge">${layer.status.replace(/_/g, " ")}</span>
            <span class="layer-badge">${layer.confidence} conf.</span>
            <span class="layer-badge">${layer.sourceView}</span>
          </span>
        </div>
        <p class="layer-desc">${layer.description}</p>
        <div class="layer-foot">
          <span>Regions: ${layer.regions.join(", ")}</span>
          ${layer.limitingArtifacts.length ? `<span>· Artifacts: ${layer.limitingArtifacts.join("; ")}</span>` : ""}
        </div>
      </div>
    `
    )
    .join("");

  tRulesList.innerHTML = report.practitionerHypotheses.length
    ? report.practitionerHypotheses
        .map(
          (h) =>
            `<li><code>${h.ruleId}</code> (${h.mappingVersion}) — <strong>${h.observation}:</strong> ${h.candidateInterpretation} <em class="uncert-note">(${h.uncertaintyNote})</em></li>`
        )
        .join("")
    : `<li>No specific deviation patterns triggered; appearance aligns closely with the neutral descriptive reference.</li>`;

  tJsonPre.textContent = JSON.stringify({ qr3EngineRecord: f, report }, null, 2);
  updateCombinedExportVisibility();
}

function ingestTongueView(snap: HTMLCanvasElement, source: "webcam" | "upload"): void {
  lastCaptureSource = source;
  if (activeCaptureView === "frontal") {
    frontalCanvasStore = snap;
    statusViewFrontal.textContent = `Captured (${source})`;
  } else {
    angledCanvasStore = snap;
    statusViewAngled.textContent = `Captured (${source})`;
  }
  runQr3TonguePipeline();
}

function captureTongueFrameNow(): void {
  if (!tongueStream || !tongueVideo.videoWidth) return;
  const snap = document.createElement("canvas");
  snap.width = tongueVideo.videoWidth;
  snap.height = tongueVideo.videoHeight;
  const ctx = snap.getContext("2d");
  if (!ctx) return;

  // Un-mirror webcam preview so left/right remain participant-relative
  ctx.translate(snap.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(tongueVideo, 0, 0, snap.width, snap.height);

  stopTongueCamera();
  ingestTongueView(snap, "webcam");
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
      ingestTongueView(snap, "upload");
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

for (const pill of viewPills) {
  pill.addEventListener("click", () => {
    const v = pill.dataset.captureView as "frontal" | "angled" | undefined;
    if (v) selectCaptureView(v);
  });
}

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

const BA_KEY_BASELINE = "mv_rrh_baseline_v1";
const BA_KEY_FOLLOWUP = "mv_rrh_followup_v1";

function readWellbeingCheckIn(): WellbeingCheckIn {
  return {
    included: wbInclude.checked,
    calmness: Number(wbCalmness.value),
    mentalClarity: Number(wbClarity.value),
    stressHandling: Number(wbStress.value),
    connection: Number(wbConnection.value),
    energy: wbEnergy.value as WellbeingCheckIn["energy"],
    digestion: wbDigestion.value as WellbeingCheckIn["digestion"],
    sleepQuality: wbSleep.value as WellbeingCheckIn["sleepQuality"],
  };
}

function getHrvTriangulation(): HrvTriangulationInput | null {
  const src = lastHrvSummary?.kubiosMetrics ?? lastKubios;
  if (!src) return null;
  return {
    bpm: src.meanHrBpm,
    rmssdMs: src.rmssdMs,
    sdnnMs: src.sdnnMs,
    pnsIndex: src.pnsIndex,
    snsIndex: src.snsIndex,
    respiratoryRateBrpm: src.respiratoryRateBrpm,
  };
}

function makeThumbDataUrl(canvas: HTMLCanvasElement, maxW = 340): string {
  const scale = Math.min(1, maxW / canvas.width);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(canvas.width * scale));
  c.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(canvas, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.78);
}

function loadSavedSnapshot(key: string): SavedSessionSnapshot | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as SavedSessionSnapshot) : null;
  } catch {
    return null;
  }
}

function saveCurrentSnapshot(slot: "baseline" | "followup"): void {
  if (!lastTongueAnalysis || !lastTongueReport || !frontalCanvasStore) return;
  const hrv = getHrvTriangulation();
  const snap: SavedSessionSnapshot = {
    slot,
    savedAt: new Date().toISOString(),
    participantId: lastTongueAnalysis.features.context.participantId || "anonymous",
    thumbnailDataUrl: makeThumbDataUrl(frontalCanvasStore),
    bioenergeticScores: lastTongueReport.bioenergeticScores,
    doshaScores: lastTongueReport.doshaScores,
    dominantTendency: lastTongueReport.dominantTendency,
    amaLevel: lastTongueReport.amaLevel,
    groveName: `${lastTongueReport.recommendedGrove.sanskrit} — ${lastTongueReport.recommendedGrove.english}`,
    wellbeing: readWellbeingCheckIn(),
    hrvSummary: hrv
      ? { bpm: hrv.bpm, rmssdMs: hrv.rmssdMs, pnsIndex: hrv.pnsIndex, snsIndex: hrv.snsIndex }
      : null,
    stickyShineCaution: lastTongueReport.bioenergeticScores.stickyShineCaution,
  };
  try {
    localStorage.setItem(slot === "baseline" ? BA_KEY_BASELINE : BA_KEY_FOLLOWUP, JSON.stringify(snap));
  } catch {
    // storage full
  }
  renderBeforeAfterPanel();
}

function renderBeforeAfterPanel(): void {
  const baseline = loadSavedSnapshot(BA_KEY_BASELINE);
  const followup = loadSavedSnapshot(BA_KEY_FOLLOWUP);
  btnClearBa.hidden = !(baseline || followup);

  if (!baseline && !followup) {
    baStatusText.textContent = "Save your first scan as Baseline (Before), then a later scan as Follow-up (After).";
    tBeforeAfterCard.hidden = true;
    return;
  }
  if (baseline && !followup) {
    baStatusText.textContent = `Baseline saved (${new Date(baseline.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · Overall ${baseline.bioenergeticScores.overallCoherence.toFixed(1)}/10). Capture or upload a Follow-up scan to compare.`;
    tBeforeAfterCard.hidden = true;
    return;
  }
  if (!baseline && followup) {
    baStatusText.textContent = `Follow-up saved (${followup.bioenergeticScores.overallCoherence.toFixed(1)}/10). Save a Baseline scan to see Before vs After movement.`;
    tBeforeAfterCard.hidden = true;
    return;
  }
  if (!baseline || !followup) return;

  baStatusText.textContent = "Baseline & Follow-up saved — Before/After movement calculated below.";
  const cmp = compareBioenergeticSessions(baseline, followup);
  baArchetype.textContent = cmp.archetype;
  baImgBefore.src = baseline.thumbnailDataUrl;
  baImgAfter.src = followup.thumbnailDataUrl;
  baDateBefore.textContent = `Before · ${new Date(baseline.savedAt).toLocaleDateString()}`;
  baDateAfter.textContent = `After · ${new Date(followup.savedAt).toLocaleDateString()}`;
  baSummaryText.textContent = cmp.summary;

  baDeltasBody.innerHTML = cmp.deltas
    .map((d) => {
      const cls = d.delta > 0 ? "delta-pos" : d.delta < 0 ? "delta-neg" : "delta-flat";
      const sign = d.delta > 0 ? `+${d.delta.toFixed(1)}` : d.delta.toFixed(1);
      const isTotal = d.label.startsWith("Overall");
      return `<tr class="${isTotal ? "row-total" : ""}"><td>${d.label}</td><td>${d.baseline.toFixed(1)}</td><td>${d.followup.toFixed(1)}</td><td class="${cls}">${sign}</td></tr>`;
    })
    .join("");
  tBeforeAfterCard.hidden = false;
}

// Sync wellbeing sliders & live re-score
const syncWellbeingLabels = () => {
  wbCalmnessVal.textContent = `${wbCalmness.value}/10`;
  wbClarityVal.textContent = `${wbClarity.value}/10`;
  wbStressVal.textContent = `${wbStress.value}/10`;
  wbConnectionVal.textContent = `${wbConnection.value}/10`;
  if (frontalCanvasStore && lastTongueAnalysis) runQr3TonguePipeline();
};
[wbInclude, wbCalmness, wbClarity, wbStress, wbConnection, wbEnergy, wbDigestion, wbSleep].forEach(
  (el) => el.addEventListener("input", syncWellbeingLabels)
);

btnSaveBaseline.addEventListener("click", () => saveCurrentSnapshot("baseline"));
btnSaveFollowup.addEventListener("click", () => saveCurrentSnapshot("followup"));
btnClearBa.addEventListener("click", () => {
  localStorage.removeItem(BA_KEY_BASELINE);
  localStorage.removeItem(BA_KEY_FOLLOWUP);
  renderBeforeAfterPanel();
});

btnTonguePrint.addEventListener("click", () => {
  if (!lastTongueAnalysis || !lastTongueReport || !frontalCanvasStore) return;
  const baseline = loadSavedSnapshot(BA_KEY_BASELINE);
  const followup = loadSavedSnapshot(BA_KEY_FOLLOWUP);
  const comparison = baseline && followup ? compareBioenergeticSessions(baseline, followup) : null;
  openPrintableClientReport({
    features: lastTongueAnalysis.features,
    report: lastTongueReport,
    currentImageDataUrl: makeThumbDataUrl(frontalCanvasStore, 480),
    wellbeing: readWellbeingCheckIn(),
    hrvSummary: getHrvTriangulation(),
    baseline,
    followup,
    comparison,
  });
});

btnTongueExport.addEventListener("click", () => {
  if (!lastTongueAnalysis || !lastTongueReport) return;
  downloadJson(`mahakashay-jihva-${Date.now()}.json`, {
    features: lastTongueAnalysis.features,
    ayurvedicReport: lastTongueReport,
    wellbeingCheckIn: readWellbeingCheckIn(),
  });
});

// Restore any saved Before/After state on load
renderBeforeAfterPanel();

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

import type {
  AyurvedicReport,
  BeforeAfterComparison,
  SavedSessionSnapshot,
  WellbeingCheckIn,
} from "./ayurvedaRubric";
import type { TongueFeatures } from "./tongueAnalyzer";

export interface PrintableReportInput {
  features: TongueFeatures;
  report: AyurvedicReport;
  currentImageDataUrl: string;
  wellbeing: WellbeingCheckIn;
  hrvSummary: {
    bpm: number | null;
    rmssdMs: number | null;
    sdnnMs: number | null;
    pnsIndex: number | null;
    snsIndex: number | null;
    respiratoryRateBrpm: number | null;
  } | null;
  baseline: SavedSessionSnapshot | null;
  followup: SavedSessionSnapshot | null;
  comparison: BeforeAfterComparison | null;
}

function fmtDelta(d: number): string {
  if (d > 0) return `+${d.toFixed(1)}`;
  if (d < 0) return `${d.toFixed(1)}`;
  return "0.0";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Opens a clean, print-ready Mahakashay Van Bio-Energetic Evaluation Report
 * modeled after Dr. Sangeeta Nehra & Dr. Anil Sinha's RRH client PDF reports,
 * matching the web Dominant Dosha Tendency visual card, and launches Print / Save PDF.
 */
export function openPrintableClientReport(input: PrintableReportInput): void {
  const { features, report, currentImageDataUrl, wellbeing, hrvSummary, baseline, followup, comparison } = input;
  const s = report.bioenergeticScores;
  const participant = features.context.participantId || "Guest Visitor";
  const dateStr = new Date(features.timestamp).toLocaleString();

  const flagChips: string[] = [];
  if (features.redTipFlag) flagChips.push(`<span class="flag-chip">Red Tip (Sadhaka Pitta)</span>`);
  if (features.redLateralMarginsFlag) flagChips.push(`<span class="flag-chip">Red Margins</span>`);
  if (features.cracks.midlineSpineCrack) flagChips.push(`<span class="flag-chip">Midline Fissure</span>`);
  if (features.edgeScalloping.label !== "Smooth") {
    flagChips.push(`<span class="flag-chip">${escapeHtml(features.edgeScalloping.label)}</span>`);
  }
  flagChips.push(`<span class="flag-chip info">Shape: ${escapeHtml(features.shape.label)}</span>`);
  if (features.coating.giLocation !== "Clear / Minimal") {
    flagChips.push(`<span class="flag-chip info">Coating: ${escapeHtml(features.coating.giLocation)}</span>`);
  }

  const imagePanelHtml =
    baseline && followup
      ? `
        <div class="img-pair">
          <div class="img-box">
            <div class="img-cap">Baseline (Before) · ${escapeHtml(new Date(baseline.savedAt).toLocaleDateString())}</div>
            <img src="${baseline.thumbnailDataUrl}" alt="Baseline tongue capture" />
          </div>
          <div class="img-box">
            <div class="img-cap">Follow-up (After) · ${escapeHtml(new Date(followup.savedAt).toLocaleDateString())}</div>
            <img src="${followup.thumbnailDataUrl}" alt="Follow-up tongue capture" />
          </div>
        </div>
      `
      : `
        <div class="img-single">
          <img src="${currentImageDataUrl}" alt="Jihva Pariksha capture" />
          <div class="img-cap">Captured ${escapeHtml(dateStr)} · Quality: ${escapeHtml(features.captureStatus.replace(/_/g, " ").toUpperCase())}</div>
        </div>
      `;

  const scoresTableHtml = comparison
    ? `
      <table>
        <thead>
          <tr><th>Bio-Energetic Parameter (/10)</th><th>Baseline</th><th>Follow-up</th><th>Movement</th></tr>
        </thead>
        <tbody>
          ${comparison.deltas
            .map(
              (row) => `
              <tr class="${row.label.startsWith("Overall") ? "row-total" : ""}">
                <td>${escapeHtml(row.label)}</td>
                <td>${row.baseline.toFixed(1)}</td>
                <td>${row.followup.toFixed(1)}</td>
                <td class="${row.delta > 0 ? "d-pos" : row.delta < 0 ? "d-neg" : "d-flat"}">${fmtDelta(row.delta)}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
      <p class="archetype-note"><strong>Response Archetype:</strong> ${escapeHtml(comparison.archetype)} — ${escapeHtml(comparison.summary)}</p>
    `
    : `
      <table>
        <thead>
          <tr><th>Bio-Energetic Parameter</th><th>Score (/10)</th><th>Data Basis</th></tr>
        </thead>
        <tbody>
          <tr><td>Vital Energy / Prāṇa Śakti</td><td><strong>${s.vitalEnergyPrana.toFixed(1)}</strong></td><td>Surface luster, tone, margins${s.stickyShineCaution ? " (sticky-shine caution)" : ""}</td></tr>
          <tr><td>Digestive Balance / Agni</td><td><strong>${s.digestiveBalanceAgni.toFixed(1)}</strong></td><td>Central zone clarity, midline, digestion</td></tr>
          <tr><td>Āma Reduction Indicator</td><td><strong>${s.amaReduction.toFixed(1)}</strong></td><td>Coating coverage (${features.coating.coveragePct}%), tint &amp; texture</td></tr>
          <tr><td>Pitta Regulation Indicator</td><td><strong>${s.pittaRegulation.toFixed(1)}</strong></td><td>Body, tip &amp; margin redness balance</td></tr>
          <tr><td>Emotional Coherence</td><td><strong>${s.emotionalCoherence.toFixed(1)}</strong></td><td>${s.hrvTriangulated ? "Contactless HRV + Tongue + Self-report" : "Tongue tip + Self-report"}</td></tr>
          <tr><td>Autonomic Regulation</td><td><strong>${s.autonomicRegulation.toFixed(1)}</strong></td><td>${s.hrvTriangulated ? "Contactless HRV (PNS/SNS) + Tongue" : "Moisture, tone + Self-report"}</td></tr>
          <tr class="row-total"><td>Overall Bio-Energetic Coherence</td><td><strong>${s.overallCoherence.toFixed(1)}</strong></td><td>Composite observational wellness index</td></tr>
        </tbody>
      </table>
    `;

  const hrvHtml = hrvSummary
    ? `
      <section class="sec">
        <h2>Contactless Facial HRV Triangulation</h2>
        <div class="kpi-row">
          <div class="kpi"><span>Heart Rate</span><strong>${hrvSummary.bpm != null ? `${Math.round(hrvSummary.bpm)} bpm` : "—"}</strong></div>
          <div class="kpi"><span>RMSSD (HRV)</span><strong>${hrvSummary.rmssdMs != null ? `${hrvSummary.rmssdMs} ms` : "—"}</strong></div>
          <div class="kpi"><span>PNS Index</span><strong>${hrvSummary.pnsIndex != null ? (hrvSummary.pnsIndex > 0 ? `+${hrvSummary.pnsIndex}` : hrvSummary.pnsIndex) : "—"}</strong></div>
          <div class="kpi"><span>SNS Index</span><strong>${hrvSummary.snsIndex != null ? (hrvSummary.snsIndex > 0 ? `+${hrvSummary.snsIndex}` : hrvSummary.snsIndex) : "—"}</strong></div>
        </div>
      </section>
    `
    : "";

  const wellbeingHtml = wellbeing.included
    ? `
      <section class="sec">
        <h2>Self-Reported Wellbeing Check-In</h2>
        <div class="kpi-row">
          <div class="kpi"><span>Calmness</span><strong>${wellbeing.calmness}/10</strong></div>
          <div class="kpi"><span>Mental Clarity</span><strong>${wellbeing.mentalClarity}/10</strong></div>
          <div class="kpi"><span>Stress Handling</span><strong>${wellbeing.stressHandling}/10</strong></div>
          <div class="kpi"><span>Connection</span><strong>${wellbeing.connection}/10</strong></div>
        </div>
        <p class="sub-line">Energy: <strong>${escapeHtml(wellbeing.energy)}</strong> · Digestion: <strong>${escapeHtml(wellbeing.digestion)}</strong> · Sleep Quality: <strong>${escapeHtml(wellbeing.sleepQuality)}</strong></p>
      </section>
    `
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Mahakashay Van — Bio-Energetic Evaluation Report (${escapeHtml(participant)})</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #1e3328; background: #fff; margin: 0; padding: 28px 34px; line-height: 1.45; font-size: 12.5px; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #2e4d3d; padding-bottom: 12px; margin-bottom: 18px; }
    .head h1 { margin: 0; font-family: "Cormorant Garamond", Georgia, serif; font-size: 26px; color: #2e4d3d; }
    .head p { margin: 3px 0 0; color: #526b5e; font-size: 12px; }
    .meta { text-align: right; font-size: 11.5px; color: #526b5e; }
    .sec { margin-bottom: 16px; page-break-inside: avoid; }
    h2 { font-family: "Cormorant Garamond", Georgia, serif; font-size: 18px; color: #2e4d3d; border-bottom: 1px solid #dcead9; padding-bottom: 4px; margin: 0 0 9px; }

    /* Web-matched Dominant Dosha Tendency Card */
    .dosha-banner { background: #f4f8f2; border: 1px solid rgba(46, 77, 61, 0.16); border-radius: 16px; padding: 15px 16px; margin-bottom: 12px; }
    .dosha-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; }
    .dosha-kicker { font-size: 11px; font-weight: 700; color: #526b5e; text-transform: uppercase; letter-spacing: 0.06em; }
    .dosha-title { font-family: "Cormorant Garamond", Georgia, serif; font-size: 26px; font-weight: 700; color: #13221a; line-height: 1.1; margin-top: 2px; }
    .ama-pill { padding: 5px 13px; border-radius: 999px; font-size: 12px; font-weight: 700; background: linear-gradient(135deg, #a3c9a8 0%, #527f5b 100%); color: #ffffff; white-space: nowrap; }
    .dosha-bars { display: grid; gap: 8px; margin-bottom: 12px; }
    .dosha-row { display: grid; grid-template-columns: 52px 1fr 42px; align-items: center; gap: 10px; font-size: 12.5px; color: #1e3328; }
    .dosha-pct { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; text-align: right; }
    .bar-track { height: 9px; border-radius: 999px; background: rgba(46, 77, 61, 0.07); overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; }
    .bar-vata { background: linear-gradient(90deg, #6d5ba6, #b9a7e0); }
    .bar-pitta { background: linear-gradient(90deg, #e94f37, #f9844a); }
    .bar-kapha { background: linear-gradient(90deg, #527f5b, #a3c9a8); }
    .flag-pills { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
    .flag-chip { font-size: 11px; font-weight: 600; padding: 4px 10px; border-radius: 999px; background: rgba(240, 138, 138, 0.2); border: 1px solid rgba(240, 138, 138, 0.45); color: #13221a; }
    .flag-chip.info { background: rgba(46, 77, 61, 0.05); border-color: rgba(46, 77, 61, 0.16); color: #1e3328; }

    .grove { background: linear-gradient(150deg, rgba(163, 201, 168, 0.22), #ffffff); border: 1px solid rgba(82, 127, 91, 0.28); border-left: 4px solid #2e4d3d; border-radius: 12px; padding: 11px 14px; }
    .grove-kicker { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #2e4d3d; margin-bottom: 2px; }
    .grove strong { font-size: 14.5px; color: #13221a; display: block; margin-bottom: 4px; }
    .grove ul { margin: 6px 0 0; padding-left: 18px; }

    .img-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .img-box, .img-single { border: 1px solid #dcead9; border-radius: 8px; padding: 8px; text-align: center; background: #fafcf9; }
    .img-box img { max-width: 100%; max-height: 200px; border-radius: 6px; object-fit: contain; }
    .img-single img { max-width: 280px; max-height: 210px; border-radius: 6px; object-fit: contain; }
    .img-cap { font-size: 11px; color: #526b5e; margin-top: 5px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #dcead9; padding: 6px 9px; text-align: left; }
    th { background: #edf3ea; color: #2e4d3d; font-weight: 700; }
    .row-total td { background: #f3f7f1; font-weight: 700; }
    .d-pos { color: #166534; font-weight: 700; }
    .d-neg { color: #b91c1c; font-weight: 700; }
    .d-flat { color: #526b5e; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .kpi { background: #f7f9f5; border: 1px solid #dcead9; border-radius: 8px; padding: 8px 10px; }
    .kpi span { display: block; font-size: 10.5px; color: #526b5e; text-transform: uppercase; }
    .kpi strong { font-size: 15px; color: #13221a; }
    .sub-line { margin: 7px 0 0; color: #526b5e; font-size: 11.5px; }
    .archetype-note { margin: 8px 0 0; padding: 8px 10px; background: #f7f9f5; border-radius: 6px; border: 1px solid #dcead9; }
    .disclaimer { margin-top: 18px; padding-top: 10px; border-top: 1px solid #dcead9; font-size: 10.5px; color: #526b5e; }
    .no-print { text-align: right; margin-bottom: 14px; }
    .no-print button { background: #2e4d3d; color: #fff; border: none; border-radius: 8px; padding: 8px 14px; font-weight: 600; cursor: pointer; }
    @media print { .no-print { display: none; } body { padding: 14px 18px; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>

  <header class="head">
    <div>
      <h1>Mahakashay Van — Bio-Energetic Evaluation Report</h1>
      <p>Jihvā Parīkṣā (Tongue Analysis) · Contactless Facial HRV · Mahakashay Van Grove Guidance</p>
    </div>
    <div class="meta">
      <div><strong>Participant:</strong> ${escapeHtml(participant)}</div>
      <div><strong>Session:</strong> ${escapeHtml(features.sessionId)}</div>
      <div><strong>Date:</strong> ${escapeHtml(dateStr)}</div>
    </div>
  </header>

  <section class="sec">
    <h2>1. Dominant Dosha Tendency &amp; Suggested Mahakashay Van Grove</h2>
    <div class="dosha-banner">
      <div class="dosha-top">
        <div>
          <div class="dosha-kicker">Dominant Dosha Tendency</div>
          <div class="dosha-title">${escapeHtml(report.dominantTendency)}</div>
        </div>
        <div class="ama-pill">Coating (Ama): ${escapeHtml(report.amaLevel)}</div>
      </div>

      <div class="dosha-bars">
        <div class="dosha-row">
          <span>Vata</span>
          <div class="bar-track"><div class="bar-fill bar-vata" style="width:${report.doshaScores.vata}%"></div></div>
          <span class="dosha-pct">${report.doshaScores.vata}%</span>
        </div>
        <div class="dosha-row">
          <span>Pitta</span>
          <div class="bar-track"><div class="bar-fill bar-pitta" style="width:${report.doshaScores.pitta}%"></div></div>
          <span class="dosha-pct">${report.doshaScores.pitta}%</span>
        </div>
        <div class="dosha-row">
          <span>Kapha</span>
          <div class="bar-track"><div class="bar-fill bar-kapha" style="width:${report.doshaScores.kapha}%"></div></div>
          <span class="dosha-pct">${report.doshaScores.kapha}%</span>
        </div>
      </div>

      <div class="flag-pills">${flagChips.join("")}</div>

      <div class="grove">
        <div class="grove-kicker">Suggested Mahakashay Van Grove</div>
        <strong>${escapeHtml(report.recommendedGrove.sanskrit)} — ${escapeHtml(report.recommendedGrove.english)}</strong>
        <div>${escapeHtml(report.recommendedGrove.rationale)}</div>
        <ul>${report.dailyPractices.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>
      </div>
    </div>
  </section>

  <section class="sec">
    <h2>2. Tongue Image Panel</h2>
    ${imagePanelHtml}
  </section>

  <section class="sec">
    <h2>3. Bio-Energetic Coherence Scorecard (/10 Observational Scale)</h2>
    ${scoresTableHtml}
  </section>

  ${hrvHtml}
  ${wellbeingHtml}

  <section class="sec">
    <h2>4. Structured Five-Layer Tongue Examination (QR³ v1.0)</h2>
    <table>
      <thead><tr><th>Layer</th><th>Observation</th><th>Confidence</th></tr></thead>
      <tbody>
        ${features.qr3Layers
          .map(
            (l) => `<tr><td><strong>${l.layerNumber}. ${escapeHtml(l.layerName)}</strong></td><td>${escapeHtml(l.description)}</td><td>${escapeHtml(l.confidence)}</td></tr>`
          )
          .join("")}
      </tbody>
    </table>
  </section>

  <section class="sec">
    <h2>5. Notes for Healer / Practitioner Review</h2>
    <table>
      <thead><tr><th>Focus Area</th><th>What to Confirm</th></tr></thead>
      <tbody>
        ${report.healerReviewNotes
          .map((n) => `<tr><td><strong>${escapeHtml(n.focus)}</strong></td><td>${escapeHtml(n.confirm)}</td></tr>`)
          .join("")}
      </tbody>
    </table>
  </section>

  <footer class="disclaimer">
    <strong>Research &amp; Wellness Disclaimer:</strong> ${escapeHtml(report.disclaimer)}
  </footer>
</body>
</html>`;

  const win = window.open("", "_blank", "width=920,height=980");
  if (!win) {
    window.alert("Please allow pop-ups for this site to open the printable PDF report.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  window.setTimeout(() => win.print(), 350);
}

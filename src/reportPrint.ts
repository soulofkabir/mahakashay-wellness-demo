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

function fmtContextLabel(val: string): string {
  return val.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Generates an exact inline copy of the App's Participant-Relative 9-Zone SVG Tongue Map
 * with dynamic Balanced / Coating / Redness zone fills and midline fissure line.
 */
function buildInlineTongueSvg(features: TongueFeatures): string {
  const statusOf = (id: string): string => {
    const z = features.zones.find((item) => item.id === id);
    if (!z || z.status === "balanced") return "svg-zone";
    return `svg-zone status-${z.status}`;
  };
  const spineCls = features.cracks.midlineSpineCrack ? "svg-spine active" : "svg-spine";

  return `
    <svg viewBox="0 0 220 260" class="tongue-svg" role="img" aria-label="Ayurvedic 9-zone tongue organ chart">
      <path d="M 42 22 Q 110 8 178 22 Q 198 110 176 196 Q 154 246 110 250 Q 66 246 44 196 Q 22 110 42 22 Z" class="svg-tongue-base" />
      <ellipse cx="65" cy="54" rx="22" ry="26" class="${statusOf("right_kidney")}" />
      <ellipse cx="155" cy="54" rx="22" ry="26" class="${statusOf("left_kidney")}" />
      <rect x="88" y="26" width="44" height="54" rx="16" class="${statusOf("colon")}" />
      <ellipse cx="56" cy="128" rx="21" ry="40" class="${statusOf("liver")}" />
      <ellipse cx="164" cy="128" rx="21" ry="40" class="${statusOf("spleen_pancreas")}" />
      <ellipse cx="110" cy="128" rx="32" ry="44" class="${statusOf("stomach")}" />
      <ellipse cx="72" cy="198" rx="20" ry="24" class="${statusOf("right_lung")}" />
      <ellipse cx="148" cy="198" rx="20" ry="24" class="${statusOf("left_lung")}" />
      <ellipse cx="110" cy="214" rx="24" ry="24" class="${statusOf("heart_tip")}" />
      <line x1="110" y1="42" x2="110" y2="210" class="${spineCls}" />

      <text x="65" y="56" class="svg-lbl">R. Kidney</text>
      <text x="155" y="56" class="svg-lbl">L. Kidney</text>
      <text x="110" y="56" class="svg-lbl">Colon</text>
      <text x="56" y="130" class="svg-lbl">Liver</text>
      <text x="164" y="130" class="svg-lbl">Spleen</text>
      <text x="110" y="130" class="svg-lbl">Stomach</text>
      <text x="72" y="200" class="svg-lbl">R. Lung</text>
      <text x="148" y="200" class="svg-lbl">L. Lung</text>
      <text x="110" y="217" class="svg-lbl">Heart</text>
    </svg>
  `;
}

/**
 * Opens a complete, print-ready Mahakashay Van Bio-Energetic Evaluation Report
 * with 100% parity to every visual element on the App page, and launches Print / Save PDF.
 */
export function openPrintableClientReport(input: PrintableReportInput): void {
  const { features, report, currentImageDataUrl, wellbeing, hrvSummary, baseline, followup, comparison } = input;
  const s = report.bioenergeticScores;
  const participant = features.context.participantId || "Guest Visitor";
  const dateStr = new Date(features.timestamp).toLocaleString();
  const statusLabel = features.captureStatus.replace(/_/g, " ").toUpperCase();

  // Flag chips (exact web match)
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

  // Quality strip + Red-flag alert
  const qualityReasonsHtml = features.qualityReasons.length
    ? features.qualityReasons.map((r) => `<li>${escapeHtml(r)}</li>`).join("")
    : `<li>Framing, neutral lighting, focus, and visible regions passed capture checks.</li>`;

  const reviewAlertHtml = report.professionalReviewFlag.required
    ? `
      <div class="review-alert">
        <strong>Professional Review Recommended</strong>
        <ul>${report.professionalReviewFlag.reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
        <p>${escapeHtml(report.professionalReviewFlag.guidance)}</p>
      </div>
    `
    : "";

  // Visual 2x3 Bio-Energetic Scorecard (exact web match)
  const basisParts = ["Tongue visuals"];
  if (s.hrvTriangulated) basisParts.unshift("Live HRV");
  if (s.selfReportIntegrated) basisParts.push("Self-report");

  const bioItems: Array<{ label: string; val: number }> = [
    { label: "Vital Energy / Prāṇa Śakti", val: s.vitalEnergyPrana },
    { label: "Digestive Balance / Agni", val: s.digestiveBalanceAgni },
    { label: "Āma Reduction Indicator", val: s.amaReduction },
    { label: "Pitta Regulation", val: s.pittaRegulation },
    { label: "Emotional Coherence", val: s.emotionalCoherence },
    { label: "Autonomic Regulation", val: s.autonomicRegulation },
  ];

  const bioCardsHtml = `
    <div class="bio-scores-card">
      <div class="bio-scores-head">
        <div>
          <div class="dosha-kicker">Bio-Energetic Coherence Scorecard (/10)</div>
          <div class="bio-basis">Observational wellness scale · ${escapeHtml(basisParts.join(" + "))}</div>
        </div>
        <div class="overall-score-pill">${s.overallCoherence.toFixed(1)}<small>/10</small></div>
      </div>
      <div class="bio-score-grid">
        ${bioItems
          .map(
            (it) => `
            <div class="bio-score-item">
              <div class="bio-score-top"><span>${it.label}</span><strong>${it.val.toFixed(1)}/10</strong></div>
              <div class="bio-bar-track"><div class="bio-bar-fill" style="width:${Math.round(it.val * 10)}%"></div></div>
            </div>`
          )
          .join("")}
      </div>
      ${
        s.stickyShineCaution
          ? `<p class="sticky-caution-note"><strong>Caution (RRH-010 nuance):</strong> Surface shine appears wet/sticky alongside margin waviness or coating — read as possible fluid/metabolic blockage rather than healthy Prāṇa luster.</p>`
          : ""
      }
    </div>
  `;

  // Before-After Comparison (when both Baseline & Follow-up are saved)
  const beforeAfterHtml =
    baseline && followup && comparison
      ? `
      <section class="sec">
        <h2>Before &amp; After Bio-Energetic Movement</h2>
        <div class="ba-card">
          <div class="ba-head">
            <strong>Response Archetype:</strong>
            <span class="archetype-pill">${escapeHtml(comparison.archetype)}</span>
          </div>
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
          <p class="ba-summary">${escapeHtml(comparison.summary)}</p>
          <table>
            <thead>
              <tr><th>Parameter (/10)</th><th>Before</th><th>After</th><th>Movement (Δ)</th></tr>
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
        </div>
      </section>
    `
      : `
      <section class="sec">
        <h2>Tongue Capture Image</h2>
        <div class="img-single">
          <img src="${currentImageDataUrl}" alt="Jihva Pariksha capture" />
          <div class="img-cap">Captured ${escapeHtml(dateStr)} · ${features.viewsCaptured.angled ? "Frontal + Downward-Angled (2 views)" : "Frontal (1 view)"}</div>
        </div>
      </section>
    `;

  // 4 Visual Feature Cards (exact web match)
  const fourFeatureCardsHtml = `
    <div class="metric-cards">
      <div class="metric-card card-a">
        <div class="dosha-kicker">Tongue Body Color</div>
        <div class="color-row">
          <span class="color-swatch" style="background-color:${escapeHtml(features.bodyColor.hex)}"></span>
          <span class="metric-val-sm">${escapeHtml(features.bodyColor.label.replace(" (Reference)", ""))}</span>
        </div>
        <div class="metric-sub">Redness ${features.bodyColor.rednessIndex}/100 · Sat ${features.bodyColor.saturationPct}%</div>
      </div>

      <div class="metric-card card-d">
        <div class="dosha-kicker">Coating (Ama)</div>
        <div class="metric-val-sm">${features.coating.coveragePct}% (${escapeHtml(features.coating.tint)})</div>
        <div class="metric-sub">${escapeHtml(features.coating.thickness)} · ${escapeHtml(features.coating.texture)}</div>
      </div>

      <div class="metric-card card-b">
        <div class="dosha-kicker">Fissures &amp; Midline</div>
        <div class="metric-val-sm">${escapeHtml(features.cracks.severity)}</div>
        <div class="metric-sub">${
          features.cracks.midlineSpineCrack
            ? `Central midline groove · ${features.cracks.crackPixelPct}%`
            : `Fissure index ${features.cracks.crackPixelPct}%`
        }</div>
      </div>

      <div class="metric-card card-c">
        <div class="dosha-kicker">Moisture &amp; Margins</div>
        <div class="metric-val-sm">${escapeHtml(features.moisture.label.replace(" (Reference)", ""))}</div>
        <div class="metric-sub">${escapeHtml(features.edgeScalloping.label)} · ${escapeHtml(features.sheen.label)}</div>
      </div>
    </div>
  `;

  // Ayurvedic Tongue Map SVG + Highlights (exact web match)
  const tongueMapHtml = `
    <div class="organ-chart-card">
      <div class="organ-chart-header">
        <strong>Ayurvedic Tongue Map (Participant-Relative)</strong>
        <div class="chart-legend">
          <span class="leg leg-ok">Balanced</span>
          <span class="leg leg-ama">Coating</span>
          <span class="leg leg-heat">Redness</span>
        </div>
      </div>
      <div class="organ-chart-layout">
        ${buildInlineTongueSvg(features)}
        <div class="organ-chart-notes">
          <ul>${report.zoneHighlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}</ul>
        </div>
      </div>
    </div>
  `;

  // 9-Zone Organ Breakdown 3x3 Grid (exact web match)
  const nineZoneGridHtml = `
    <div class="zones-box">
      <div class="zones-header">9-Zone Organ Breakdown (Coating % &amp; Redness)</div>
      <div class="zones-grid">
        ${features.zones
          .map(
            (z) => `
            <div class="zone-card status-${z.status}">
              <strong>${escapeHtml(z.label)}</strong>
              <div class="zone-organs">${escapeHtml(z.sanskrit)}</div>
              <div>Coat ${z.coatingPct}% · Red ${z.rednessScore}</div>
            </div>`
          )
          .join("")}
      </div>
    </div>
  `;

  // Contactless HRV section (if scanned)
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

  // Wellbeing Check-In section (shown if included OR any dropdown recorded)
  const hasAnyWellbeing =
    wellbeing.included ||
    wellbeing.energy !== "Not recorded" ||
    wellbeing.digestion !== "Not recorded" ||
    wellbeing.sleepQuality !== "Not recorded";

  const wellbeingHtml = hasAnyWellbeing
    ? `
      <section class="sec">
        <h2>30-Second Wellbeing Check-In (RRH Self-Report)</h2>
        <div class="kpi-row">
          <div class="kpi"><span>Calmness</span><strong>${wellbeing.calmness}/10</strong></div>
          <div class="kpi"><span>Mental Clarity</span><strong>${wellbeing.mentalClarity}/10</strong></div>
          <div class="kpi"><span>Stress Handling</span><strong>${wellbeing.stressHandling}/10</strong></div>
          <div class="kpi"><span>Connection</span><strong>${wellbeing.connection}/10</strong></div>
        </div>
        <p class="sub-line">Energy: <strong>${escapeHtml(wellbeing.energy)}</strong> · Digestion: <strong>${escapeHtml(wellbeing.digestion)}</strong> · Sleep Quality: <strong>${escapeHtml(wellbeing.sleepQuality)}</strong>${wellbeing.included ? " · <em>Integrated into Bio-Energetic Coherence scores</em>" : ""}</p>
      </section>
    `
    : "";

  // Pre-Capture Context strip
  const preCaptureContextHtml = `
    <div class="ctx-strip">
      <span><strong>Food / Tea / Coffee:</strong> ${escapeHtml(fmtContextLabel(features.context.lastFoodTiming))}</span>
      <span><strong>Oral Cleaning:</strong> ${escapeHtml(fmtContextLabel(features.context.oralCleaning))}</span>
      <span><strong>Hydration:</strong> ${escapeHtml(fmtContextLabel(features.context.hydration))}</span>
      <span><strong>Red-Flag Symptoms:</strong> ${features.context.redFlagSymptoms ? "Reported" : "None reported"}</span>
    </div>
  `;

  // 6-Region Visibility Chips
  const sixRegionsHtml = `
    <div class="zones-box">
      <div class="zones-header">6-Region Visibility (Participant-Relative)</div>
      <div class="region-chips">
        ${features.qr3Regions
          .map(
            (reg) => `
            <div class="region-chip vis-${reg.visibility}">
              <strong>${escapeHtml(reg.label)}</strong>
              <span>${escapeHtml(reg.visibility.replace("_", " "))}</span>
            </div>`
          )
          .join("")}
      </div>
    </div>
  `;

  // 5-Layer Visual Findings (exact web badges + regions + artifacts)
  const fiveLayersHtml = `
    <div class="qr3-layers-list">
      ${features.qr3Layers
        .map(
          (layer) => `
          <div class="qr3-layer-row">
            <div class="layer-top">
              <strong>${layer.layerNumber}. ${escapeHtml(layer.layerName)}</strong>
              <span class="layer-meta">
                <span class="layer-badge">${escapeHtml(layer.status.replace(/_/g, " "))}</span>
                <span class="layer-badge">${escapeHtml(layer.confidence)} conf.</span>
                <span class="layer-badge">${escapeHtml(layer.sourceView)}</span>
              </span>
            </div>
            <p class="layer-desc">${escapeHtml(layer.description)}</p>
            <div class="layer-foot">
              <span>Regions: ${escapeHtml(layer.regions.join(", "))}</span>
              ${layer.limitingArtifacts.length ? `<span> · Artifacts: ${escapeHtml(layer.limitingArtifacts.join("; "))}</span>` : ""}
            </div>
          </div>`
        )
        .join("")}
    </div>
  `;

  // Candidate Traditional Associations
  const candidateRulesHtml = report.practitionerHypotheses.length
    ? report.practitionerHypotheses
        .map(
          (h) =>
            `<li><code>${escapeHtml(h.ruleId)}</code> (${escapeHtml(h.mappingVersion)}) — <strong>${escapeHtml(h.observation)}:</strong> ${escapeHtml(h.candidateInterpretation)} <em class="uncert-note">(${escapeHtml(h.uncertaintyNote)})</em></li>`
        )
        .join("")
    : `<li>No specific deviation patterns triggered; appearance aligns closely with the neutral descriptive reference.</li>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Mahakashay Van — Bio-Energetic Evaluation Report (${escapeHtml(participant)})</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #1e3328; background: #fff; margin: 0; padding: 24px 30px; line-height: 1.44; font-size: 12px; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #2e4d3d; padding-bottom: 10px; margin-bottom: 14px; }
    .head h1 { margin: 0; font-family: "Cormorant Garamond", Georgia, serif; font-size: 25px; color: #2e4d3d; }
    .head p { margin: 3px 0 0; color: #526b5e; font-size: 11.5px; }
    .meta { text-align: right; font-size: 11px; color: #526b5e; }
    .sec { margin-bottom: 14px; page-break-inside: avoid; }
    h2 { font-family: "Cormorant Garamond", Georgia, serif; font-size: 17.5px; color: #2e4d3d; border-bottom: 1px solid #dcead9; padding-bottom: 3px; margin: 0 0 9px; }

    /* Capture Quality & Context */
    .quality-banner { border-radius: 12px; padding: 9px 12px; margin-bottom: 10px; border: 1px solid rgba(46, 77, 61, 0.18); background: #f4f8f2; font-size: 11.5px; }
    .quality-banner.status-usable { border-color: rgba(82, 127, 91, 0.45); background: rgba(163, 201, 168, 0.2); }
    .quality-banner.status-usable_with_limitations { border-color: rgba(217, 119, 6, 0.4); background: rgba(254, 243, 199, 0.55); }
    .quality-banner.status-retake_required { border-color: rgba(220, 38, 38, 0.45); background: rgba(254, 226, 226, 0.65); }
    .quality-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
    .quality-pill { padding: 2px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 700; background: #2e4d3d; color: #fff; }
    .status-usable_with_limitations .quality-pill { background: #b45309; }
    .status-retake_required .quality-pill { background: #dc2626; }
    .quality-banner ul { margin: 0; padding-left: 16px; }
    .retake-prompt { margin: 5px 0 0; padding: 5px 8px; border-radius: 6px; background: rgba(255, 255, 255, 0.78); font-weight: 600; color: #13221a; }
    .ctx-strip { display: flex; flex-wrap: wrap; gap: 8px 16px; padding: 7px 11px; border-radius: 10px; background: #f7f9f5; border: 1px solid #dcead9; font-size: 11px; color: #526b5e; margin-bottom: 12px; }
    .ctx-strip strong { color: #1e3328; }
    .review-alert { border-radius: 12px; padding: 10px 13px; margin-bottom: 12px; background: rgba(254, 226, 226, 0.85); border: 1.5px solid rgba(220, 38, 38, 0.55); color: #7f1d1d; font-size: 11.5px; }
    .review-alert ul { margin: 4px 0; padding-left: 16px; }
    .review-alert p { margin: 4px 0 0; font-weight: 600; }

    /* Dominant Dosha Tendency Card */
    .dosha-banner { background: #f4f8f2; border: 1px solid rgba(46, 77, 61, 0.16); border-radius: 15px; padding: 14px 15px; }
    .dosha-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 11px; }
    .dosha-kicker { font-size: 10.5px; font-weight: 700; color: #526b5e; text-transform: uppercase; letter-spacing: 0.06em; }
    .dosha-title { font-family: "Cormorant Garamond", Georgia, serif; font-size: 25px; font-weight: 700; color: #13221a; line-height: 1.1; margin-top: 2px; }
    .ama-pill { padding: 5px 12px; border-radius: 999px; font-size: 11.5px; font-weight: 700; background: linear-gradient(135deg, #a3c9a8 0%, #527f5b 100%); color: #ffffff; white-space: nowrap; }
    .dosha-bars { display: grid; gap: 7px; margin-bottom: 11px; }
    .dosha-row { display: grid; grid-template-columns: 50px 1fr 40px; align-items: center; gap: 10px; font-size: 12px; color: #1e3328; }
    .dosha-pct { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; text-align: right; }
    .bar-track { height: 9px; border-radius: 999px; background: rgba(46, 77, 61, 0.07); overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; }
    .bar-vata { background: linear-gradient(90deg, #6d5ba6, #b9a7e0); }
    .bar-pitta { background: linear-gradient(90deg, #e94f37, #f9844a); }
    .bar-kapha { background: linear-gradient(90deg, #527f5b, #a3c9a8); }
    .flag-pills { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 11px; }
    .flag-chip { font-size: 10.5px; font-weight: 600; padding: 3.5px 10px; border-radius: 999px; background: rgba(240, 138, 138, 0.2); border: 1px solid rgba(240, 138, 138, 0.45); color: #13221a; }
    .flag-chip.info { background: rgba(46, 77, 61, 0.05); border-color: rgba(46, 77, 61, 0.16); color: #1e3328; }
    .grove { background: linear-gradient(150deg, rgba(163, 201, 168, 0.22), #ffffff); border: 1px solid rgba(82, 127, 91, 0.28); border-left: 4px solid #2e4d3d; border-radius: 11px; padding: 10px 13px; }
    .grove-kicker { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #2e4d3d; margin-bottom: 2px; }
    .grove strong { font-size: 14px; color: #13221a; display: block; margin-bottom: 3px; }
    .grove ul { margin: 5px 0 0; padding-left: 17px; }

    /* Bio-Energetic Coherence Scorecard (2x3 Visual Cards) */
    .bio-scores-card { background: #f4f8f2; border: 1px solid rgba(46, 77, 61, 0.16); border-radius: 15px; padding: 13px 15px; }
    .bio-scores-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 9px; }
    .bio-basis { font-size: 11px; color: #526b5e; margin-top: 2px; }
    .overall-score-pill { background: linear-gradient(135deg, #2e4d3d 0%, #527f5b 100%); color: #fff; border-radius: 11px; padding: 6px 12px; font-weight: 700; font-size: 18px; line-height: 1; }
    .overall-score-pill small { font-size: 11px; opacity: 0.85; margin-left: 2px; }
    .bio-score-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .bio-score-item { background: #fff; border: 1px solid rgba(46, 77, 61, 0.14); border-radius: 10px; padding: 7px 10px; }
    .bio-score-top { display: flex; justify-content: space-between; align-items: baseline; font-size: 11.5px; margin-bottom: 4px; }
    .bio-score-top strong { color: #2e4d3d; font-size: 12.5px; }
    .bio-bar-track { height: 6px; border-radius: 999px; background: rgba(46, 77, 61, 0.08); overflow: hidden; }
    .bio-bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #527f5b, #2e4d3d); }
    .sticky-caution-note { margin: 8px 0 0; padding: 7px 10px; border-radius: 8px; background: rgba(254, 243, 199, 0.72); border: 1px solid rgba(217, 119, 6, 0.45); color: #92400e; font-size: 11px; }

    /* 4 Visual Feature Cards */
    .metric-cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 12px; }
    .metric-card { border-radius: 13px; padding: 11px 13px; border: 1px solid rgba(82, 127, 91, 0.24); }
    .card-a { background: linear-gradient(150deg, rgba(163, 201, 168, 0.22), #ffffff); }
    .card-b { background: linear-gradient(150deg, rgba(220, 234, 217, 0.45), #ffffff); }
    .card-c { background: linear-gradient(150deg, rgba(82, 127, 91, 0.12), #ffffff); }
    .card-d { background: linear-gradient(150deg, rgba(247, 247, 242, 0.9), rgba(220, 234, 217, 0.35)); }
    .color-row { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
    .color-swatch { width: 17px; height: 17px; border-radius: 50%; border: 2px solid rgba(46, 77, 61, 0.2); flex-shrink: 0; display: inline-block; }
    .metric-val-sm { margin-top: 3px; font-size: 15.5px; font-weight: 700; color: #13221a; display: block; }
    .color-row .metric-val-sm { margin-top: 0; }
    .metric-sub { margin-top: 3px; font-size: 11px; color: #526b5e; }

    /* Ayurvedic Tongue Map SVG */
    .organ-chart-card { padding: 12px 14px; border-radius: 14px; background: #f4f8f2; border: 1px solid rgba(46, 77, 61, 0.16); margin-bottom: 12px; }
    .organ-chart-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 9px; font-size: 13.5px; color: #13221a; }
    .chart-legend { display: flex; gap: 6px; font-size: 10.5px; }
    .leg { padding: 2px 8px; border-radius: 999px; font-weight: 600; }
    .leg-ok { background: rgba(163, 201, 168, 0.36); color: #2e4d3d; }
    .leg-ama { background: rgba(249, 199, 79, 0.3); color: #b45309; }
    .leg-heat { background: rgba(233, 79, 55, 0.2); color: #c2410c; }
    .organ-chart-layout { display: grid; grid-template-columns: 165px 1fr; gap: 14px; align-items: center; }
    .tongue-svg { width: 100%; max-width: 165px; display: block; margin: 0 auto; }
    .svg-tongue-base { fill: rgba(220, 234, 217, 0.42); stroke: #2e4d3d; stroke-opacity: 0.45; stroke-width: 2; }
    .svg-zone { fill: rgba(163, 201, 168, 0.32); stroke: #527f5b; stroke-opacity: 0.5; stroke-width: 1.2; }
    .svg-zone.status-coated { fill: rgba(249, 199, 79, 0.55); stroke: #f59e0b; }
    .svg-zone.status-heat { fill: rgba(233, 79, 55, 0.52); stroke: #e94f37; }
    .svg-spine { stroke: #526b5e; stroke-opacity: 0.35; stroke-width: 1.5; stroke-dasharray: 4 4; }
    .svg-spine.active { stroke: #e94f37; stroke-opacity: 1; stroke-width: 3; stroke-dasharray: none; }
    .svg-lbl { font-size: 9px; font-weight: 700; fill: #1e3328; text-anchor: middle; }
    .organ-chart-notes ul { margin: 0; padding-left: 16px; display: grid; gap: 4px; font-size: 11.5px; }

    /* 9-Zone Organ Breakdown & 6-Region Chips */
    .zones-box { background: #f4f8f2; border: 1px solid rgba(46, 77, 61, 0.16); border-radius: 13px; padding: 11px 13px; margin-bottom: 12px; }
    .zones-header { font-size: 11.5px; font-weight: 700; color: #2e4d3d; margin-bottom: 7px; }
    .zones-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
    .zone-card { background: rgba(46, 77, 61, 0.05); border: 1px solid rgba(46, 77, 61, 0.14); border-radius: 9px; padding: 7px 9px; font-size: 10.5px; }
    .zone-card.status-coated { border-color: rgba(249, 199, 79, 0.7); background: rgba(249, 199, 79, 0.16); }
    .zone-card.status-heat { border-color: rgba(233, 79, 55, 0.6); background: rgba(233, 79, 55, 0.14); }
    .zone-card strong { display: block; color: #13221a; font-size: 11.5px; }
    .zone-organs { color: #526b5e; font-size: 10px; margin-bottom: 2px; }

    .region-chips { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
    .region-chip { padding: 6px 9px; border-radius: 8px; border: 1px solid rgba(46, 77, 61, 0.15); background: #fff; font-size: 10.5px; }
    .region-chip strong { display: block; color: #13221a; font-size: 11px; }
    .region-chip span { text-transform: capitalize; color: #526b5e; }
    .region-chip.vis-partly_visible { border-color: rgba(217, 119, 6, 0.45); background: rgba(254, 243, 199, 0.45); }
    .region-chip.vis-not_visible { border-color: rgba(220, 38, 38, 0.35); background: rgba(254, 226, 226, 0.45); }

    /* QR3 5-Layer Cards & Summary */
    .summary-card { background: #f4f8f2; border: 1px solid rgba(46, 77, 61, 0.16); border-radius: 12px; padding: 10px 13px; margin-bottom: 10px; }
    .summary-card ul { margin: 0; padding-left: 16px; display: grid; gap: 3px; font-size: 11.5px; }
    .ref-note { margin: 6px 0 0; font-size: 10.5px; color: #526b5e; font-style: italic; }
    .qr3-layers-list { display: grid; gap: 7px; margin-bottom: 10px; }
    .qr3-layer-row { padding: 8px 10px; border-radius: 9px; background: #fff; border: 1px solid rgba(46, 77, 61, 0.15); }
    .layer-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 3px; }
    .layer-meta { display: flex; gap: 4px; }
    .layer-badge { font-size: 9.5px; font-weight: 600; padding: 1.5px 6px; border-radius: 999px; background: #f4f8f2; border: 1px solid rgba(46, 77, 61, 0.16); color: #2e4d3d; text-transform: capitalize; }
    .layer-desc { margin: 0; font-size: 11.5px; }
    .layer-foot { margin-top: 3px; font-size: 10px; color: #526b5e; }
    .rules-list { margin: 0; padding-left: 17px; display: grid; gap: 5px; font-size: 11px; }
    .rules-list code { color: #2e4d3d; font-size: 10.5px; }
    .uncert-note { color: #526b5e; }

    /* Images, Tables, KPIs, Before/After */
    .ba-card { background: #f4f8f2; border: 1px solid rgba(82, 127, 91, 0.24); border-radius: 13px; padding: 12px 14px; }
    .ba-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .archetype-pill { padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background: linear-gradient(135deg, #2e4d3d 0%, #527f5b 100%); color: #fff; }
    .ba-summary { margin: 8px 0; font-size: 11.5px; }
    .img-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .img-box, .img-single { border: 1px solid #dcead9; border-radius: 9px; padding: 7px; text-align: center; background: #fafcf9; }
    .img-box img { max-width: 100%; max-height: 185px; border-radius: 6px; object-fit: contain; }
    .img-single img { max-width: 260px; max-height: 195px; border-radius: 6px; object-fit: contain; }
    .img-cap { font-size: 10.5px; color: #526b5e; margin-top: 4px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; background: #fff; }
    th, td { border: 1px solid #dcead9; padding: 5px 8px; text-align: left; }
    th { background: #edf3ea; color: #2e4d3d; font-weight: 700; }
    .row-total td { background: #f3f7f1; font-weight: 700; }
    .d-pos { color: #166534; font-weight: 700; }
    .d-neg { color: #b91c1c; font-weight: 700; }
    .d-flat { color: #526b5e; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .kpi { background: #f7f9f5; border: 1px solid #dcead9; border-radius: 8px; padding: 7px 9px; }
    .kpi span { display: block; font-size: 10px; color: #526b5e; text-transform: uppercase; }
    .kpi strong { font-size: 14.5px; color: #13221a; }
    .sub-line { margin: 6px 0 0; color: #526b5e; font-size: 11px; }
    .disclaimer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #dcead9; font-size: 10px; color: #526b5e; }
    .no-print { text-align: right; margin-bottom: 12px; }
    .no-print button { background: #2e4d3d; color: #fff; border: none; border-radius: 8px; padding: 8px 14px; font-weight: 600; cursor: pointer; }
    @media print { .no-print { display: none; } body { padding: 12px 16px; } }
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

  <div class="quality-banner status-${features.captureStatus}">
    <div class="quality-head">
      <span class="quality-pill">${escapeHtml(statusLabel)}</span>
      <span>${escapeHtml(features.sessionId)} · ${features.viewsCaptured.angled ? "2 views (Frontal + Angled)" : "1 view (Frontal)"}</span>
    </div>
    <ul>${qualityReasonsHtml}</ul>
    ${features.retakePrompt ? `<p class="retake-prompt">${escapeHtml(features.retakePrompt)}</p>` : ""}
  </div>

  ${preCaptureContextHtml}
  ${reviewAlertHtml}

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
    <h2>2. Bio-Energetic Coherence Scorecard (/10)</h2>
    ${bioCardsHtml}
  </section>

  ${beforeAfterHtml}
  ${hrvHtml}
  ${wellbeingHtml}

  <section class="sec">
    <h2>3. Visual Tongue Metrics &amp; 9-Zone Organ Map</h2>
    ${fourFeatureCardsHtml}
    ${tongueMapHtml}
    ${nineZoneGridHtml}
  </section>

  <section class="sec">
    <h2>4. QR³ v1.0 Practitioner Detail</h2>
    <div class="summary-card">
      <div class="zones-header">Plain-Language Appearance Summary</div>
      <ul>${report.appearanceSummaryBullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
      <p class="ref-note">${escapeHtml(report.referenceAppearanceNote)}</p>
    </div>
    ${sixRegionsHtml}
    <div class="zones-header">Five-Layer Visual Findings (QR³ Order)</div>
    ${fiveLayersHtml}
    <div class="zones-box">
      <div class="zones-header">QR³ v1.0 Candidate Traditional Associations</div>
      <ul class="rules-list">${candidateRulesHtml}</ul>
    </div>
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

  const win = window.open("", "_blank", "width=940,height=980");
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

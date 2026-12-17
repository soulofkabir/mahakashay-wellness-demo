import type { TongueFeatures } from "./tongueAnalyzer";

export interface WellbeingCheckIn {
  included: boolean;
  calmness: number; // 1..10
  mentalClarity: number; // 1..10
  stressHandling: number; // 1..10
  connection: number; // 1..10
  energy: "Not recorded" | "Low" | "Moderate" | "High";
  digestion: "Not recorded" | "Balanced" | "Slow / Heavy" | "Variable / Sensitive";
  sleepQuality: "Not recorded" | "Good" | "Average" | "Disturbed";
}

export interface HrvTriangulationInput {
  bpm: number | null;
  rmssdMs: number | null;
  sdnnMs: number | null;
  pnsIndex: number | null;
  snsIndex: number | null;
  respiratoryRateBrpm: number | null;
}

export interface BioenergeticScores {
  vitalEnergyPrana: number; // /10
  digestiveBalanceAgni: number; // /10
  amaReduction: number; // /10
  pittaRegulation: number; // /10
  emotionalCoherence: number; // /10
  autonomicRegulation: number; // /10
  overallCoherence: number; // /10
  hrvTriangulated: boolean;
  selfReportIntegrated: boolean;
  stickyShineCaution: boolean;
}

export interface Qr3PractitionerHypothesis {
  mappingVersion: "QR³ v1.0";
  ruleId: string;
  observation: string;
  candidateInterpretation: string;
  uncertaintyNote: string;
  reviewStatus: "pending_practitioner_review";
}

export interface AyurvedicReport {
  mappingVersion: "QR³ v1.0 + RRH";
  appearanceSummaryBullets: string[];
  referenceAppearanceNote: string;
  professionalReviewFlag: {
    required: boolean;
    reasons: string[];
    guidance: string;
  };
  bioenergeticScores: BioenergeticScores;
  doshaScores: {
    vata: number;
    pitta: number;
    kapha: number;
  };
  dominantTendency: "Vata" | "Pitta" | "Kapha" | "Balanced (Tridoshic)";
  amaLevel: "Minimal / Clear" | "Moderate" | "Elevated";
  recommendedGrove: {
    sanskrit: string;
    english: string;
    rationale: string;
  };
  dailyPractices: string[];
  practitionerHypotheses: Qr3PractitionerHypothesis[];
  healerReviewNotes: Array<{ focus: string; confirm: string }>;
  zoneHighlights: string[];
  disclaimer: string;
}

export interface SavedSessionSnapshot {
  slot: "baseline" | "followup";
  savedAt: string;
  participantId: string;
  thumbnailDataUrl: string;
  bioenergeticScores: BioenergeticScores;
  doshaScores: { vata: number; pitta: number; kapha: number };
  dominantTendency: string;
  amaLevel: string;
  groveName: string;
  wellbeing: WellbeingCheckIn;
  hrvSummary?: {
    bpm: number | null;
    rmssdMs: number | null;
    pnsIndex: number | null;
    snsIndex: number | null;
  } | null;
  stickyShineCaution: boolean;
}

export interface BeforeAfterComparison {
  archetype:
    | "Clear Positive Responder"
    | "Subtle Vital-Energy Shift"
    | "Gradual / Partial Responder"
    | "Stable Pattern"
    | "Mixed / Caution Review";
  summary: string;
  deltas: Array<{
    label: string;
    baseline: number;
    followup: number;
    delta: number;
  }>;
  selfReportCompositeDelta: number | null;
}

function clampScore(v: number): number {
  return Number(Math.max(2.5, Math.min(9.5, v)).toFixed(1));
}

/**
 * QR³ v1.0 + RRH 35-Case Study aligned rubric:
 * - Produces 7 /10 Bio-Energetic Coherence Scores (matching Dr. Sangeeta & Dr. Anil's RRH client reports)
 * - Triangulates live Contactless Facial HRV + Tongue Visuals + optional 30s Wellbeing Check-In
 * - Enforces RRH-010 sticky/wet shine + scalloping caution
 * - Maps all 12 QR³ Section 5 candidate associations + Mahakashay Van 5 Pilot Groves
 */
export function evaluateAyurvedicRubric(
  f: TongueFeatures,
  wellbeing?: WellbeingCheckIn | null,
  hrv?: HrvTriangulationInput | null
): AyurvedicReport {
  const hypotheses: Qr3PractitionerHypothesis[] = [];
  const summaryBullets: string[] = [];

  // RRH-010 clinical nuance: wet/sticky shine + edge waviness/greasy coating is NOT healthy Prana luster
  const stickyShineCaution = Boolean(
    (f.moisture.label === "Wet-looking" || f.sheen.label === "Mixed (Wet & Glossy)") &&
      (f.edgeScalloping.label !== "Smooth" ||
        f.coating.texture === "Greasy / Sticky-looking" ||
        f.coating.coveragePct >= 28)
  );

  // 1. Build 4-6 concise, evidence-traced descriptive observations (QR3 Section 3)
  summaryBullets.push(
    `Visible tissue tone appears ${f.bodyColor.label.toLowerCase()} (frontal view, ${f.bodyColor.confidence} confidence).`
  );

  if (f.coating.coveragePct >= 12) {
    const locText =
      f.coating.giLocation === "Clear / Minimal"
        ? "the visible surface"
        : f.coating.giLocation.toLowerCase();
    summaryBullets.push(
      `${f.coating.thickness} ${f.coating.tint.toLowerCase()} coating (${f.coating.texture.toLowerCase()}) is visible across ${locText}.`
    );
  } else {
    summaryBullets.push("Minimal or very thin light coating is visible across the assessable surface.");
  }

  if (stickyShineCaution) {
    summaryBullets.push(
      "Increased surface shine appears wet/sticky alongside margin waviness or coating — read cautiously as possible fluid/metabolic stagnation rather than healthy Prāṇa luster (RRH-010 nuance)."
    );
  } else if (f.edgeScalloping.label !== "Smooth") {
    summaryBullets.push(`${f.edgeScalloping.label} is visible along the lateral edges.`);
  }

  if (f.redTipFlag) {
    summaryBullets.push("The tip appears redder than the central body.");
  }
  if (f.cracks.severity !== "None / Minimal" || f.cracks.midlineSpineCrack) {
    summaryBullets.push(
      f.cracks.midlineSpineCrack
        ? `${f.cracks.severity} noted with a central longitudinal groove along the midline.`
        : `${f.cracks.severity} visible on the dorsal surface.`
    );
  }
  if (f.moisture.glareAmbiguous && !stickyShineCaution) {
    summaryBullets.push("Saliva reflection or glare limits assessment of surface sheen and wetness.");
  }
  const rootRegion = f.qr3Regions.find((r) => r.id === "posterior_root");
  if (rootRegion && rootRegion.visibility !== "visible") {
    summaryBullets.push(
      rootRegion.visibility === "not_visible"
        ? "The posterior/root region is obscured and marked not assessable."
        : "The posterior/root region is partly obscured."
    );
  }

  // 2. Clinical Review Safeguards (QR3 Section 5)
  const reviewReasons: string[] = [];
  if (f.context.redFlagSymptoms) {
    reviewReasons.push(
      "Participant indicated oral red-flag symptoms (persistent sore, non-healing patch, unexplained bleeding, lump, pain, or swallowing difficulty)."
    );
  }
  if (f.bodyColor.label === "Purplish / Dusky") {
    reviewReasons.push("Visible purplish/dusky tissue tone noted — warrants visual confirmation if new or persistent.");
  }
  const professionalReviewFlag = {
    required: reviewReasons.length > 0,
    reasons: reviewReasons,
    guidance:
      reviewReasons.length > 0
        ? "Please route this capture and participant history for qualified healthcare or dental professional review."
        : "No participant-reported oral red-flag symptoms flagged in this session.",
  };

  // 3. Evaluate all 12 QR³ Section 5 Candidate Traditional Associations + Dosha tendency weights
  let vata = 20;
  let pitta = 20;
  let kapha = 20;

  if (f.bodyColor.label === "Pale" || f.shape.label === "Narrow / Thin Appearance") {
    vata += 20;
    kapha += 8;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_PALE_THIN",
      observation: `${f.bodyColor.label} tone / ${f.shape.label}`,
      candidateInterpretation: "Possible Vāta or traditional spleen/blood-deficiency pattern.",
      uncertaintyNote: "Color appearance is sensitive to ambient lighting and camera exposure.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.redTipFlag) {
    pitta += 18;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_RED_TIP",
      observation: "Elevated redness at tip / anterior third",
      candidateInterpretation: "Possible traditional heat or heart–chest (Sadhaka Pitta) pattern.",
      uncertaintyNote: "Confirm against recent warm beverages, spices, or tongue straining.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.redLateralMarginsFlag) {
    pitta += 16;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_RED_MARGINS",
      observation: "Redness along participant's lateral margins",
      candidateInterpretation:
        "Possible Pitta/heat or traditional liver/gallbladder network pattern (side mappings vary across original notes).",
      uncertaintyNote: "Check neutral white balance before confirming margin hue.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.bodyColor.label === "Purplish / Dusky") {
    vata += 24;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_PURPLE_DUSKY",
      observation: "Purplish or dusky visible tissue area",
      candidateInterpretation:
        "Possible traditional stagnation, Vāta, or blood-stasis association. Surface abnormalities warrant review when concerning.",
      uncertaintyNote: "Dim or cool lighting can cast a dusky tint; verify in neutral daylight.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (
    f.shape.label === "Wide / Bulging Margins" &&
    (f.moisture.label === "Wet-looking" || f.sheen.label === "Mixed (Wet & Glossy)")
  ) {
    kapha += 26;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_BULGING_WET",
      observation: "Bulging margins with wet or glossy surface",
      candidateInterpretation: "Possible Kapha/dampness or excess-moisture pattern.",
      uncertaintyNote: "Distinguish true moisture/swelling from specular saliva reflection.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (stickyShineCaution) {
    kapha += 12;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "RRH010_STICKY_SHINE_CAUTION",
      observation: "Wet/sticky shine paired with margin waviness or coating",
      candidateInterpretation:
        "Cautionary pattern: surface shine may reflect unresolved fluid/metabolic blockage rather than healthy Prāṇa luster.",
      uncertaintyNote: "Correlate with post-meal heaviness, hydration, and practitioner visual review.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.edgeScalloping.label !== "Smooth") {
    kapha += 14;
    vata += 8;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_SCALLOPED_EDGES",
      observation: `${f.edgeScalloping.label} along lateral edges`,
      candidateInterpretation: "Possible traditional low-tone or spleen-Qi / Mandagni pattern.",
      uncertaintyNote: "Extension effort, jaw pressure, and mechanical tooth indentations affect appearance.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.cracks.midlineSpineCrack || f.cracks.severity === "Pronounced Fissures") {
    vata += 22;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_CENTRAL_FISSURE",
      observation: f.cracks.midlineSpineCrack
        ? "Central longitudinal ridge/fissure along midline"
        : `${f.cracks.severity} on dorsal surface`,
      candidateInterpretation: "Possible traditional digestive or fluid-deficiency pattern.",
      uncertaintyNote: "Fine grooves can be under-detected in soft focus.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.coating.coveragePct >= 18 && f.coating.tint === "White") {
    kapha += f.coating.coveragePct >= 42 ? 26 : 16;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_WHITE_COATING",
      observation: `${f.coating.thickness} white coating (${f.coating.texture.toLowerCase()}) at ${f.coating.giLocation}`,
      candidateInterpretation: "Possible traditional Agni–Āma or dampness association.",
      uncertaintyNote: f.viewsCaptured.angled
        ? "Assessed across frontal + angled views."
        : "Add downward-angled view to clarify density and rear extent.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.coating.coveragePct >= 20 && f.coating.tint === "Yellowish") {
    pitta += 20;
    kapha += 14;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_YELLOW_COATING",
      observation: `${f.coating.thickness} yellowish coating (${f.coating.texture.toLowerCase()}) at ${f.coating.giLocation}`,
      candidateInterpretation:
        "Possible traditional damp-heat / Pitta-Āma pattern (lower-jiao when concentrated at root).",
      uncertaintyNote: "Rule out recent coffee, tea, turmeric, or food staining.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.moisture.label === "Dry-looking" && f.cracks.severity !== "None / Minimal") {
    vata += 22;
    pitta += 8;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_DRY_FISSURED",
      observation: `Dry-looking surface with ${f.cracks.severity.toLowerCase()}`,
      candidateInterpretation: "Possible traditional Vāta, heat, or fluids pattern.",
      uncertaintyNote: "Consider hydration status, mouth breathing, and medication context.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.bodyColor.label === "Red" || f.bodyColor.label === "Deep Red") {
    pitta += f.bodyColor.label === "Deep Red" ? 30 : 22;
    const hasCoating = f.coating.coveragePct >= 20;
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: hasCoating ? "QR3_RED_WITH_COATING" : "QR3_RED_WITHOUT_COATING",
      observation: `${f.bodyColor.label} body ${hasCoating ? "with visible coating" : "with minimal/no coating"}`,
      candidateInterpretation: hasCoating
        ? "Possible traditional excess-heat association (interpret with regional findings and history)."
        : "Possible traditional deficiency-heat association (interpret with regional findings and history).",
      uncertaintyNote: "Verify neutral camera white balance.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  if (f.sheen.label === "Clear Luster" && f.moisture.label !== "Wet-looking" && !stickyShineCaution) {
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_CLEAR_LUSTER",
      observation: "Clear surface luster without excess wetness",
      candidateInterpretation: "Low-certainty exploratory vitality observation, dependent on image quality.",
      uncertaintyNote: "Exploratory visual cue only; requires practitioner review.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  // 4. Compute the 7 RRH Bio-Energetic Coherence Scores (/10)
  const hasHrv = Boolean(hrv && (hrv.pnsIndex != null || hrv.rmssdMs != null));
  const hasWellbeing = Boolean(wellbeing && wellbeing.included);

  // (a) Vital Energy / Prana Sakti (/10)
  let vitalEnergy = 7.4;
  if (f.sheen.label === "Clear Luster" && !stickyShineCaution) vitalEnergy += 0.8;
  if (f.sheen.label === "Dull / Matte") vitalEnergy -= 1.0;
  if (stickyShineCaution) vitalEnergy -= 1.5; // RRH-010 caution
  if (f.bodyColor.label === "Pale" || f.bodyColor.label === "Purplish / Dusky") vitalEnergy -= 0.8;
  if (f.edgeScalloping.label === "Marked Scalloping") vitalEnergy -= 0.9;
  else if (f.edgeScalloping.label === "Mild Scalloping") vitalEnergy -= 0.4;
  if (f.cracks.severity === "Pronounced Fissures") vitalEnergy -= 0.6;
  if (hasWellbeing && wellbeing) {
    if (wellbeing.energy === "High") vitalEnergy += 0.4;
    else if (wellbeing.energy === "Low") vitalEnergy -= 0.6;
  }

  // (b) Digestive Balance / Agni (/10)
  const stomachZone = f.zones.find((z) => z.id === "stomach");
  const stomachCoat = stomachZone?.coatingPct ?? f.coating.coveragePct;
  let digestiveAgni = 7.8 - stomachCoat * 0.045;
  if (f.cracks.midlineSpineCrack) digestiveAgni -= 0.8;
  if (f.edgeScalloping.label !== "Smooth") digestiveAgni -= 0.5;
  if (hasWellbeing && wellbeing) {
    if (wellbeing.digestion === "Balanced") digestiveAgni += 0.4;
    else if (wellbeing.digestion === "Slow / Heavy" || wellbeing.digestion === "Variable / Sensitive") {
      digestiveAgni -= 0.6;
    }
  }

  // (c) Ama Reduction Indicator (/10 — higher = cleaner / less Ama)
  let amaReduction = 8.4 - f.coating.coveragePct * 0.055;
  if (f.coating.tint === "Yellowish" || f.coating.tint === "Grey-Brown") amaReduction -= 0.7;
  if (f.coating.texture === "Greasy / Sticky-looking") amaReduction -= 0.9;
  else if (f.coating.texture === "Compact") amaReduction -= 0.5;
  if (stickyShineCaution) amaReduction -= 0.7;

  // (d) Pitta Regulation Indicator (/10 — higher = calmer / better regulated heat)
  let pittaReg = 8.0;
  if (f.bodyColor.label === "Deep Red") pittaReg -= 1.8;
  else if (f.bodyColor.label === "Red") pittaReg -= 1.1;
  if (f.redTipFlag) pittaReg -= 0.8;
  if (f.redLateralMarginsFlag) pittaReg -= 0.7;
  if (f.coating.tint === "Yellowish") pittaReg -= 0.7;
  if (f.moisture.label === "Dry-looking") pittaReg -= 0.4;

  // (e) Emotional Coherence (/10 — tongue tip + self-report + HRV when available)
  let emotionalCoh = 7.3;
  if (f.redTipFlag) emotionalCoh -= 0.9;
  if (f.cracks.severity === "Pronounced Fissures") emotionalCoh -= 0.4;
  if (f.bodyColor.label === "Pale Red / Light Pink (Reference)") emotionalCoh += 0.4;
  if (hasWellbeing && wellbeing) {
    const srEmotion = (wellbeing.calmness + wellbeing.connection + wellbeing.mentalClarity) / 3;
    emotionalCoh = emotionalCoh * 0.55 + srEmotion * 0.45;
  }
  if (hasHrv && hrv?.pnsIndex != null) {
    const hrvEmotionScore = Math.max(3, Math.min(9.5, 6.8 + hrv.pnsIndex * 0.9));
    emotionalCoh = emotionalCoh * 0.6 + hrvEmotionScore * 0.4;
  }

  // (f) Autonomic Regulation (/10 — moisture/tone/sheen + stress handling + HRV when available)
  let autonomicReg = 7.2;
  if (f.moisture.label === "Slightly Moist (Reference)") autonomicReg += 0.5;
  else if (f.moisture.label === "Dry-looking") autonomicReg -= 0.6;
  if (stickyShineCaution) autonomicReg -= 0.8;
  if (f.edgeScalloping.label === "Marked Scalloping") autonomicReg -= 0.5;
  if (hasWellbeing && wellbeing) {
    autonomicReg = autonomicReg * 0.6 + wellbeing.stressHandling * 0.4;
    if (wellbeing.sleepQuality === "Disturbed") autonomicReg -= 0.5;
  }
  if (hasHrv && hrv) {
    let hrvAuto = 6.8;
    if (hrv.pnsIndex != null && hrv.snsIndex != null) {
      hrvAuto = 6.8 + (hrv.pnsIndex - hrv.snsIndex) * 0.65;
    } else if (hrv.rmssdMs != null) {
      hrvAuto = 5.0 + Math.min(4.2, hrv.rmssdMs / 18);
    }
    autonomicReg = autonomicReg * 0.5 + Math.max(3, Math.min(9.5, hrvAuto)) * 0.5;
  }

  const sVital = clampScore(vitalEnergy);
  const sAgni = clampScore(digestiveAgni);
  const sAma = clampScore(amaReduction);
  const sPitta = clampScore(pittaReg);
  const sEmotion = clampScore(emotionalCoh);
  const sAuto = clampScore(autonomicReg);
  const sOverall = clampScore((sVital + sAgni + sAma + sPitta + sEmotion + sAuto) / 6);

  const bioenergeticScores: BioenergeticScores = {
    vitalEnergyPrana: sVital,
    digestiveBalanceAgni: sAgni,
    amaReduction: sAma,
    pittaRegulation: sPitta,
    emotionalCoherence: sEmotion,
    autonomicRegulation: sAuto,
    overallCoherence: sOverall,
    hrvTriangulated: hasHrv,
    selfReportIntegrated: hasWellbeing,
    stickyShineCaution,
  };

  // 5. Normalize exploratory Dosha balance for Mahakashay Van Grove routing
  const total = vata + pitta + kapha;
  const vPct = Math.round((vata / total) * 100);
  const pPct = Math.round((pitta / total) * 100);
  const doshaScores = { vata: vPct, pitta: pPct, kapha: 100 - vPct - pPct };

  const maxScore = Math.max(doshaScores.vata, doshaScores.pitta, doshaScores.kapha);
  const minScore = Math.min(doshaScores.vata, doshaScores.pitta, doshaScores.kapha);
  let dominantTendency: AyurvedicReport["dominantTendency"] = "Balanced (Tridoshic)";
  if (maxScore - minScore >= 10) {
    if (doshaScores.vata === maxScore) dominantTendency = "Vata";
    else if (doshaScores.pitta === maxScore) dominantTendency = "Pitta";
    else dominantTendency = "Kapha";
  }

  const amaLevel: AyurvedicReport["amaLevel"] =
    f.coating.coveragePct >= 45 ? "Elevated" : f.coating.coveragePct >= 20 ? "Moderate" : "Minimal / Clear";

  // 6. Mahakashay Van 5 Pilot Groves suggestion
  let recommendedGrove = {
    sanskrit: "Jivaniya Mahakashaya",
    english: "Vitality & Longevity Grove",
    rationale:
      "Appearance stays close to the neutral reference — explore the Jivaniya grove to sustain Ojas, calm vitality, and restorative rhythm.",
  };
  const dailyPractices: string[] = [];

  if (amaLevel !== "Minimal / Clear" || stickyShineCaution) {
    recommendedGrove = {
      sanskrit: "Dipaniya Mahakashaya",
      english: "Digestive Fire (Agni) Grove",
      rationale: stickyShineCaution
        ? "Wet/sticky sheen alongside coating or scalloped edges points toward gentle Agni-kindling Dipaniya support to clear metabolic stagnation."
        : `Visible ${f.coating.tint.toLowerCase()} coating (${f.coating.giLocation}) aligns with gentle Agni-kindling Dipaniya reflections and warm digestive habits.`,
    };
    dailyPractices.push("Morning gentle tongue cleaning (Jihva Prakshalana) before breakfast.");
    dailyPractices.push("Warm cumin–coriander–ginger infusion and unhurried, warm meals.");
  } else if (dominantTendency === "Vata") {
    recommendedGrove = {
      sanskrit: "Medhya & Brmhaniya Groves",
      english: "Mind-Calming & Nourishing Groves",
      rationale:
        "Observed dryness, fissures, or thin contour pair well with Medhya calm breathwork and nourishing Brmhaniya routines.",
    };
    dailyPractices.push("Favor warm hydration, lightly oiled meals, and steady sleep rhythms.");
    dailyPractices.push("Spend 2–5 minutes with the slow 5s/5s Prana Coherence Pacer.");
  } else if (dominantTendency === "Pitta") {
    recommendedGrove = {
      sanskrit: "Jivaniya & Medhya Groves",
      english: "Cooling Vitality & Mind Groves",
      rationale:
        "Observed redness at the tip or margins pairs well with cooling botanicals (fennel, rose, brahmi) and soothing evening walks.",
    };
    dailyPractices.push("Choose cooling herbal infusions (fennel, mint, coriander) and moderate spice.");
    dailyPractices.push("Take a calm breath-paced walk in Mahakashay Van's shaded water sanctuary.");
  } else if (dominantTendency === "Kapha") {
    recommendedGrove = {
      sanskrit: "Dipaniya & Balya Groves",
      english: "Metabolic & Strength Groves",
      rationale:
        "Observed moisture, fullness, or scalloping pair well with invigorating Dipaniya & Balya practices and light warm meals.",
    };
    dailyPractices.push("Begin the morning with warm water and brisk outdoor movement.");
    dailyPractices.push("Keep evening meals light and finished 2–3 hours before rest.");
  } else {
    dailyPractices.push("Maintain your balanced routine with seasonal foods and daily Prana breathing.");
  }

  // 7. RRH Section 9: Notes for Healer / Doctor Review
  const healerReviewNotes: Array<{ focus: string; confirm: string }> = [
    {
      focus: "Image protocol",
      confirm:
        "Confirm neutral indirect daylight, timing, recent food/tea/coffee intake, tongue cleaning, and hydration before comparing across sessions.",
    },
    {
      focus: "Vital energy / Prāṇa Śakti",
      confirm: stickyShineCaution
        ? "Verify whether surface shine reflects sticky fluid/metabolic blockage rather than healthy vitality; correlate with energy and post-meal heaviness."
        : "Review whether the participant feels steadier vitality, easier breath, and stronger recovery after stress.",
    },
    {
      focus: "Digestive coherence / Agni–Āma",
      confirm:
        "Review appetite, heaviness after meals, bloating, acidity, and stool quality — digestive markers often shift more slowly than emotional coherence.",
    },
    {
      focus: "Pitta / heat watch",
      confirm:
        "Where tip or margin redness is present, confirm against thirst, acidity, irritability, or disturbed sleep.",
    },
  ];

  const zoneHighlights = f.zones
    .filter((z) => z.status !== "balanced")
    .map((z) =>
      z.status === "coated"
        ? `${z.label} (${z.sanskrit}): visible coating (${z.coatingPct}%)`
        : `${z.label} (${z.sanskrit}): elevated redness (${z.rednessScore})`
    );
  if (!zoneHighlights.length) {
    zoneHighlights.push("No marked localized coating or redness highlights across visible zones.");
  }

  return {
    mappingVersion: "QR³ v1.0 + RRH",
    appearanceSummaryBullets: summaryBullets.slice(0, 6),
    referenceAppearanceNote:
      "QR³ descriptive reference: pale red or light pink tone, no marked thinning/swelling, thin even light coating, slight moisture, and clear luster (descriptive reference only — not a healthy/unhealthy label).",
    professionalReviewFlag,
    bioenergeticScores,
    doshaScores,
    dominantTendency,
    amaLevel,
    recommendedGrove,
    dailyPractices,
    practitionerHypotheses: hypotheses,
    healerReviewNotes,
    zoneHighlights,
    disclaimer:
      "Aligned with QR³ Camera-Based Tongue Analysis Guidelines (v1.0) & RRH Bio-Energetic Evaluation framework. Observational wellness & educational assessment only; not a medical diagnostic device.",
  };
}

/**
 * Compares saved Baseline (Before) vs Follow-up (After) snapshots using the RRH 35-case framework.
 */
export function compareBioenergeticSessions(
  baseline: SavedSessionSnapshot,
  followup: SavedSessionSnapshot
): BeforeAfterComparison {
  const b = baseline.bioenergeticScores;
  const a = followup.bioenergeticScores;
  const diff = (x: number, y: number) => Number((y - x).toFixed(1));

  const deltas = [
    { label: "Vital Energy / Prāṇa Śakti", baseline: b.vitalEnergyPrana, followup: a.vitalEnergyPrana, delta: diff(b.vitalEnergyPrana, a.vitalEnergyPrana) },
    { label: "Digestive Balance / Agni", baseline: b.digestiveBalanceAgni, followup: a.digestiveBalanceAgni, delta: diff(b.digestiveBalanceAgni, a.digestiveBalanceAgni) },
    { label: "Āma Reduction Indicator", baseline: b.amaReduction, followup: a.amaReduction, delta: diff(b.amaReduction, a.amaReduction) },
    { label: "Pitta Regulation Indicator", baseline: b.pittaRegulation, followup: a.pittaRegulation, delta: diff(b.pittaRegulation, a.pittaRegulation) },
    { label: "Emotional Coherence", baseline: b.emotionalCoherence, followup: a.emotionalCoherence, delta: diff(b.emotionalCoherence, a.emotionalCoherence) },
    { label: "Autonomic Regulation", baseline: b.autonomicRegulation, followup: a.autonomicRegulation, delta: diff(b.autonomicRegulation, a.autonomicRegulation) },
    { label: "Overall Bio-Energetic Coherence", baseline: b.overallCoherence, followup: a.overallCoherence, delta: diff(b.overallCoherence, a.overallCoherence) },
  ];

  const overallDelta = diff(b.overallCoherence, a.overallCoherence);
  const vitalDelta = diff(b.vitalEnergyPrana, a.vitalEnergyPrana);
  const agniAmaAvg = (diff(b.digestiveBalanceAgni, a.digestiveBalanceAgni) + diff(b.amaReduction, a.amaReduction)) / 2;

  let selfReportCompositeDelta: number | null = null;
  if (baseline.wellbeing.included && followup.wellbeing.included) {
    const bSr = (baseline.wellbeing.calmness + baseline.wellbeing.mentalClarity + baseline.wellbeing.stressHandling + baseline.wellbeing.connection) / 4;
    const aSr = (followup.wellbeing.calmness + followup.wellbeing.mentalClarity + followup.wellbeing.stressHandling + followup.wellbeing.connection) / 4;
    selfReportCompositeDelta = Number((aSr - bSr).toFixed(2));
  }

  let archetype: BeforeAfterComparison["archetype"] = "Stable Pattern";
  let summary =
    "Overall markers remain steady between Baseline and Follow-up. Deeper digestive and structural shifts often evolve gradually across repeated sessions.";

  if (followup.stickyShineCaution || overallDelta <= -0.3) {
    archetype = "Mixed / Caution Review";
    summary = followup.stickyShineCaution
      ? "Follow-up shows sticky/wet surface shine alongside margin waviness or coating — review for unresolved fluid/metabolic blockage rather than reading shine as vitality."
      : "Follow-up scores show a mixed or downward shift. Review lighting consistency, recent food/sleep, stress load, and practice alignment.";
  } else if (overallDelta >= 0.6) {
    archetype = "Clear Positive Responder";
    summary =
      "Favorable movement across bio-energetic coherence, surface clarity, and regulation markers between Baseline and Follow-up.";
  } else if (vitalDelta >= 0.4 && agniAmaAvg < 0.3) {
    archetype = "Subtle Vital-Energy Shift";
    summary =
      "Early positive movement at the vital-energy / Prāṇa level while deeper digestive (Agni–Āma) patterns remain steady and may need continued practice.";
  } else if (overallDelta >= 0.2) {
    archetype = "Gradual / Partial Responder";
    summary =
      "Mild positive movement in coherence and clarity; continuing steady Prana breathwork and Dipaniya digestive habits supports deeper balance.";
  }

  return { archetype, summary, deltas, selfReportCompositeDelta };
}

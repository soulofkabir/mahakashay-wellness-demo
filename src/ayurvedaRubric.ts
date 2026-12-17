import type { TongueFeatures } from "./tongueAnalyzer";

export interface Qr3PractitionerHypothesis {
  mappingVersion: "QR³ v1.0";
  ruleId: string;
  observation: string;
  candidateInterpretation: string;
  uncertaintyNote: string;
  reviewStatus: "pending_practitioner_review";
}

export interface AyurvedicReport {
  mappingVersion: "QR³ v1.0";
  appearanceSummaryBullets: string[];
  referenceAppearanceNote: string;
  professionalReviewFlag: {
    required: boolean;
    reasons: string[];
    guidance: string;
  };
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
  zoneHighlights: string[];
  disclaimer: string;
}

/**
 * QR³ v1.0-aligned descriptive appearance + practitioner candidate mapping + Mahakashay Van Grove rubric.
 * All 12 traditional associations from QR³ Section 5 are mapped here and remain editable by Dr. Sangeeta / Anil.
 */
export function evaluateAyurvedicRubric(f: TongueFeatures): AyurvedicReport {
  const hypotheses: Qr3PractitionerHypothesis[] = [];
  const summaryBullets: string[] = [];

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

  if (f.edgeScalloping.label !== "Smooth") {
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
  if (f.moisture.glareAmbiguous) {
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

  // QR3 #1: Pale, thin appearance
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

  // QR3 #2: Red tip or anterior dots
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

  // QR3 #3: Red lateral margins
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

  // QR3 #4: Purple or dusky areas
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

  // QR3 #5: Bulging margins with wet or glossy surface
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

  // QR3 #6: Wavy or scalloped edges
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

  // QR3 #7: Deep central ridge or fissures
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

  // QR3 #8: Central or posterior white coating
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

  // QR3 #9: Thick, sticky-looking yellow coating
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

  // QR3 #10: Dry-looking, fissured surface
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

  // QR3 #11: Red body with or without coating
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

  // QR3 #12: Clear luster without excess wetness
  if (f.sheen.label === "Clear Luster" && f.moisture.label !== "Wet-looking") {
    hypotheses.push({
      mappingVersion: "QR³ v1.0",
      ruleId: "QR3_CLEAR_LUSTER",
      observation: "Clear surface luster without excess wetness",
      candidateInterpretation: "Low-certainty exploratory vitality observation, dependent on image quality.",
      uncertaintyNote: "Exploratory visual cue only; requires practitioner review.",
      reviewStatus: "pending_practitioner_review",
    });
  }

  // Normalize exploratory Dosha balance for Mahakashay Van Grove routing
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

  // Mahakashay Van 5 Pilot Groves suggestion (featured prominently per project goal)
  let recommendedGrove = {
    sanskrit: "Jivaniya Mahakashaya",
    english: "Vitality & Longevity Grove",
    rationale:
      "Appearance stays close to the neutral reference — explore the Jivaniya grove to sustain Ojas, calm vitality, and restorative rhythm.",
  };
  const dailyPractices: string[] = [];

  if (amaLevel !== "Minimal / Clear") {
    recommendedGrove = {
      sanskrit: "Dipaniya Mahakashaya",
      english: "Digestive Fire (Agni) Grove",
      rationale: `Visible ${f.coating.tint.toLowerCase()} coating (${f.coating.giLocation}) aligns with gentle Agni-kindling Dipaniya reflections and warm digestive habits.`,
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

  const zoneHighlights = f.zones
    .filter((z) => z.status !== "balanced")
    .map((z) =>
      z.status === "coated"
        ? `${z.label} (${z.sanskrit}): visible coating`
        : `${z.label} (${z.sanskrit}): elevated redness`
    );
  if (!zoneHighlights.length) {
    zoneHighlights.push("No marked localized coating or redness highlights across visible zones.");
  }

  return {
    mappingVersion: "QR³ v1.0",
    appearanceSummaryBullets: summaryBullets.slice(0, 6),
    referenceAppearanceNote:
      "QR³ descriptive reference: pale red or light pink tone, no marked thinning/swelling, thin even light coating, slight moisture, and clear luster (descriptive reference only — not a healthy/unhealthy label).",
    professionalReviewFlag,
    doshaScores,
    dominantTendency,
    amaLevel,
    recommendedGrove,
    dailyPractices,
    practitionerHypotheses: hypotheses,
    zoneHighlights,
    disclaimer:
      "Aligned with QR³ Camera-Based Tongue Analysis Guidelines (v1.0). Automatic output describes visible appearance only; traditional associations are candidate patterns pending practitioner review. Not a medical diagnosis.",
  };
}

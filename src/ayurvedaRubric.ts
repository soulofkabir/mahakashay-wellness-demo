import type { TongueFeatures } from "./tongueAnalyzer";

export interface AyurvedicReport {
  doshaScores: {
    vata: number;
    pitta: number;
    kapha: number;
  };
  dominantTendency: "Vata" | "Pitta" | "Kapha" | "Balanced (Tridoshic)";
  amaLevel: "Low (Nirama)" | "Moderate (Sama)" | "Elevated (Prabhuta Ama)";
  giTractSummary: string;
  recommendedGrove: {
    sanskrit: string;
    english: string;
    rationale: string;
  };
  dailyPractices: string[];
  triggeredRules: Array<{
    ruleId: string;
    observation: string;
    ayurvedicMeaning: string;
  }>;
  zoneHighlights: string[];
  disclaimer: string;
}

/**
 * Auditable Ayurvedic Jihva Pariksha rules engine.
 * Directly editable by your Ayurveda researcher without modifying CV code.
 */
export function evaluateAyurvedicRubric(f: TongueFeatures): AyurvedicReport {
  let vata = 20;
  let pitta = 20;
  let kapha = 20;
  const rules: AyurvedicReport["triggeredRules"] = [];

  // 1. Body Color
  if (f.bodyColor.label === "Red" || f.bodyColor.label === "Deep Red") {
    pitta += f.bodyColor.label === "Deep Red" ? 34 : 24;
    rules.push({
      ruleId: "COLOR_PITTA_HEAT",
      observation: `${f.bodyColor.label} tongue body (Redness ${f.bodyColor.rednessIndex}/100)`,
      ayurvedicMeaning: "Suggests elevated Ushna (heat) and Pitta predominance.",
    });
  } else if (f.bodyColor.label === "Pale") {
    kapha += 16;
    vata += 14;
    rules.push({
      ruleId: "COLOR_PALE_PANDU",
      observation: `Pale tongue body (Redness ${f.bodyColor.rednessIndex}/100)`,
      ayurvedicMeaning: "Associated with lower Agni, Rasa/Rakta depletion, or anemia-like pallor.",
    });
  } else if (f.bodyColor.label === "Purplish / Dusky") {
    vata += 24;
    rules.push({
      ruleId: "COLOR_DUSKY_VATA",
      observation: "Purplish or dusky tongue tone",
      ayurvedicMeaning: "Classical indicator of Vata obstruction or sluggish micro-circulation.",
    });
  } else {
    rules.push({
      ruleId: "COLOR_BALANCED",
      observation: "Healthy pink tongue body",
      ayurvedicMeaning: "Reflects balanced Rakta dhatu and steady systemic vitality.",
    });
  }

  // 2. Red Tip (Heart / Emotional Stress / Pitta)
  if (f.redTipFlag) {
    pitta += 14;
    rules.push({
      ruleId: "TIP_RED_SADHAKA",
      observation: "Elevated redness at Tongue Tip (Agra / Heart zone)",
      ayurvedicMeaning: "Often linked to Sadhaka Pitta heat, mental stress, or restless sleep.",
    });
  }

  // 3. Coating (Ama) & GI Tract Localization
  if (f.coating.coveragePct >= 45) {
    kapha += 26;
    if (f.coating.tint === "Yellowish") pitta += 18;
    if (f.coating.tint === "Grey-Brown") vata += 16;
    rules.push({
      ruleId: "COATING_AMA_ELEVATED",
      observation: `${f.coating.thickness} ${f.coating.tint.toLowerCase()} coating (${f.coating.coveragePct}%) · ${f.coating.giLocation}`,
      ayurvedicMeaning:
        f.coating.tint === "Yellowish"
          ? "Pitta-associated Ama (heat & bile/metabolic residue in the GI tract)."
          : f.coating.tint === "Grey-Brown"
            ? "Vata-associated Ama, often seen with irregular digestion or dryness."
            : "Kapha-associated Ama (heaviness, mucus, and sluggish Agni).",
    });
  } else if (f.coating.coveragePct >= 20) {
    kapha += 12;
    if (f.coating.tint === "Yellowish") pitta += 10;
    rules.push({
      ruleId: "COATING_AMA_MODERATE",
      observation: `${f.coating.thickness} ${f.coating.tint.toLowerCase()} coating (${f.coating.coveragePct}%) · ${f.coating.giLocation}`,
      ayurvedicMeaning: "Mild to moderate Ama accumulation; warm water and Dipana herbs help clear it.",
    });
  } else {
    rules.push({
      ruleId: "COATING_CLEAR_NIRAMA",
      observation: `Minimal coating (${f.coating.coveragePct}%)`,
      ayurvedicMeaning: "Clean Nirama presentation indicating active digestive clarity.",
    });
  }

  // 4. Cracks / Fissures + Midline Spine Line
  if (f.cracks.score >= 4.5) {
    vata += 28;
    rules.push({
      ruleId: "CRACKS_VATA_HIGH",
      observation: `${f.cracks.severity} (Score ${f.cracks.score}/10)`,
      ayurvedicMeaning: "Classic sign of elevated Vata dryness (Ruksha) or nervous system depletion.",
    });
  } else if (f.cracks.score >= 2.0) {
    vata += 14;
    rules.push({
      ruleId: "CRACKS_VATA_MILD",
      observation: `${f.cracks.severity} (Score ${f.cracks.score}/10)`,
      ayurvedicMeaning: "Mild Vata dryness; prioritize warm hydration and grounding rest.",
    });
  }

  if (f.cracks.midlineSpineCrack) {
    vata += 10;
    rules.push({
      ruleId: "MIDLINE_SPINE_FISSURE",
      observation: "Central longitudinal fissure along the spinal midline",
      ayurvedicMeaning: "In classical Jihva charts, associated with emotional tension held along the spine or chronic Vata stress.",
    });
  }

  // 5. Moisture, Edge Scalloping, Shape
  if (f.moisture.label === "Dry (Ruksha)") {
    vata += 14;
    pitta += 6;
    rules.push({
      ruleId: "MOISTURE_DRY",
      observation: `${f.moisture.label} (Sheen ${f.moisture.sheenPct}%)`,
      ayurvedicMeaning: "Dry surface aligns with Vata/Pitta dehydration.",
    });
  } else if (f.moisture.label === "Excess Moisture (Kleda)") {
    kapha += 16;
    rules.push({
      ruleId: "MOISTURE_EXCESS",
      observation: `${f.moisture.label} (Sheen ${f.moisture.sheenPct}%)`,
      ayurvedicMeaning: "Glossy excess moisture aligns with Kapha fluid retention (Kleda).",
    });
  }

  if (f.edgeScalloping.score >= 4.0) {
    kapha += 12;
    vata += 8;
    rules.push({
      ruleId: "TEETH_MARKS_MANDAGNI",
      observation: `${f.edgeScalloping.label} lateral margins (Score ${f.edgeScalloping.score}/10)`,
      ayurvedicMeaning: "Teeth-mark indentations suggest weakened nutrient absorption (Mandagni) or fluid retention.",
    });
  }

  if (f.shape.label.includes("Narrow")) {
    vata += 10;
  } else if (f.shape.label.includes("Wide")) {
    kapha += 10;
  }

  // Normalize Dosha %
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
    f.coating.coveragePct >= 45
      ? "Elevated (Prabhuta Ama)"
      : f.coating.coveragePct >= 20
        ? "Moderate (Sama)"
        : "Low (Nirama)";

  // Mahakashay Van 5 Pilot Groves mapping
  let recommendedGrove = {
    sanskrit: "Jivaniya Mahakashaya",
    english: "Vitality & Longevity Grove",
    rationale: "Balanced Jihva profile — explore Jivaniya botanicals to sustain Ojas and daily vitality.",
  };
  const dailyPractices: string[] = [];

  if (amaLevel !== "Low (Nirama)") {
    recommendedGrove = {
      sanskrit: "Dipaniya Mahakashaya",
      english: "Digestive Fire (Agni) Grove",
      rationale: `Detected coating (${f.coating.giLocation}) suggests supporting Agni with gentle Dipana herbs and warm digestion.`,
    };
    dailyPractices.push("Morning gentle tongue scraping (Jihva Prakshalana) with copper/steel scraper.");
    dailyPractices.push("Sip warm ginger-cumin-coriander tea before meals to kindle Agni.");
  } else if (dominantTendency === "Vata") {
    recommendedGrove = {
      sanskrit: "Medhya & Brmhaniya Groves",
      english: "Mind-Calming & Nourishing Groves",
      rationale: "Vata indicators (dryness/fissures) benefit from grounding, warm nourishment and slow Prana breathing.",
    };
    dailyPractices.push("Favor warm, lightly oiled meals and regular sleep-wake rhythms.");
    dailyPractices.push("Practice 2–5 minutes of slow 5s/5s Prana coherence breathing.");
  } else if (dominantTendency === "Pitta") {
    recommendedGrove = {
      sanskrit: "Jivaniya & Medhya Groves",
      english: "Cooling Vitality & Mind Groves",
      rationale: "Pitta heat indicators pair well with cooling herbs (fennel, rose, brahmi) and restorative breathwork.",
    };
    dailyPractices.push("Include cooling infusions (fennel, mint, coriander) and avoid excess spice/caffeine.");
    dailyPractices.push("Take a calm evening walk in the digital forest's lotus pond meditation zone.");
  } else if (dominantTendency === "Kapha") {
    recommendedGrove = {
      sanskrit: "Dipaniya & Balya Groves",
      english: "Metabolic & Strength Groves",
      rationale: "Kapha tendencies respond well to invigorating movement, lighter warm meals, and Agni-supporting herbs.",
    };
    dailyPractices.push("Start mornings with warm lemon-ginger water and brisk movement.");
    dailyPractices.push("Keep dinners light and finished 2–3 hours before sleep.");
  } else {
    dailyPractices.push("Maintain your balanced routine with seasonal eating and daily Prana breathing.");
  }

  const zoneHighlights = f.zones
    .filter((z) => z.status !== "balanced")
    .map((z) =>
      z.status === "coated"
        ? `${z.label} (${z.sanskrit}): elevated coating (${z.coatingPct}%)`
        : `${z.label} (${z.sanskrit}): elevated redness (${z.rednessScore}/100)`
    );

  if (!zoneHighlights.length) {
    zoneHighlights.push("All 9 classical Jihva organ zones appear visually balanced.");
  }

  return {
    doshaScores,
    dominantTendency,
    amaLevel,
    giTractSummary: f.coating.giLocation,
    recommendedGrove,
    dailyPractices,
    triggeredRules: rules,
    zoneHighlights,
    disclaimer:
      "Starter Ayurvedic heuristic for prototype testing. Rules in src/ayurvedaRubric.ts are designed to be calibrated by your Ayurveda researcher — not a medical diagnosis.",
  };
}

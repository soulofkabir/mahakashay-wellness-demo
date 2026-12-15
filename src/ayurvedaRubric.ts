import type { TongueFeatures } from "./tongueAnalyzer";

export interface AyurvedicReport {
  doshaScores: {
    vata: number; // 0..100 normalized
    pitta: number;
    kapha: number;
  };
  dominantTendency: "Vata" | "Pitta" | "Kapha" | "Balanced (Tridoshic)";
  amaLevel: "Low (Nirama)" | "Moderate (Sama)" | "Elevated (Prabhuta Ama)";
  recommendedGrove: {
    sanskrit: string;
    english: string;
    rationale: string;
  };
  triggeredRules: Array<{
    ruleId: string;
    observation: string;
    ayurvedicMeaning: string;
  }>;
  zoneHighlights: string[];
  disclaimer: string;
}

/**
 * Auditable, starter Ayurvedic Jihva Pariksha rules engine.
 * Designed so your Ayurveda veteran can directly inspect, edit, or replace
 * weights, thresholds, and interpretive text without touching the CV layer.
 */
export function evaluateAyurvedicRubric(f: TongueFeatures): AyurvedicReport {
  let vata = 20;
  let pitta = 20;
  let kapha = 20;

  const rules: AyurvedicReport["triggeredRules"] = [];

  // 1. Body Color Rules
  if (f.bodyColor.label === "Red" || f.bodyColor.label === "Deep Red") {
    pitta += f.bodyColor.label === "Deep Red" ? 34 : 24;
    rules.push({
      ruleId: "COLOR_PITTA_HEAT",
      observation: `${f.bodyColor.label} tongue body (Redness Index ${f.bodyColor.rednessIndex})`,
      ayurvedicMeaning: "Suggests elevated Ushna (heat) and Pitta predominance.",
    });
  } else if (f.bodyColor.label === "Pale") {
    kapha += 18;
    vata += 12;
    rules.push({
      ruleId: "COLOR_PALE_PANDU",
      observation: `Pale tongue body (Redness Index ${f.bodyColor.rednessIndex})`,
      ayurvedicMeaning: "May indicate lower digestive fire (Agni), Rasa/Rakta depletion, or Kapha-Vata cooling.",
    });
  } else if (f.bodyColor.label === "Purplish / Dusky") {
    vata += 24;
    rules.push({
      ruleId: "COLOR_DUSKY_VATA",
      observation: "Purplish or dusky tongue tone",
      ayurvedicMeaning: "Associated with sluggish circulation or obstructed Vata flow.",
    });
  } else {
    rules.push({
      ruleId: "COLOR_BALANCED",
      observation: "Healthy pink tongue body",
      ayurvedicMeaning: "Reflects balanced Rakta dhatu and steady systemic circulation.",
    });
  }

  // 2. Coating (Ama) Rules
  if (f.coating.coveragePct >= 45) {
    kapha += 26;
    if (f.coating.tint === "Yellowish") pitta += 18;
    if (f.coating.tint === "Grey-Brown") vata += 16;
    rules.push({
      ruleId: "COATING_AMA_ELEVATED",
      observation: `${f.coating.thickness} ${f.coating.tint.toLowerCase()} coating (${f.coating.coveragePct}% coverage)`,
      ayurvedicMeaning:
        f.coating.tint === "Yellowish"
          ? "Indicates Pitta-associated Ama (heat and metabolic residue in the GI tract)."
          : f.coating.tint === "Grey-Brown"
            ? "Indicates Vata-associated Ama, often linked to irregular digestion or dryness."
            : "Indicates Kapha-associated Ama (heaviness, mucus, and sluggish Agni).",
    });
  } else if (f.coating.coveragePct >= 20) {
    kapha += 12;
    if (f.coating.tint === "Yellowish") pitta += 10;
    rules.push({
      ruleId: "COATING_AMA_MODERATE",
      observation: `${f.coating.thickness} ${f.coating.tint.toLowerCase()} coating (${f.coating.coveragePct}% coverage)`,
      ayurvedicMeaning: "Mild to moderate Ama accumulation; gentle digestive support (Dipana) is helpful.",
    });
  } else {
    rules.push({
      ruleId: "COATING_CLEAR_NIRAMA",
      observation: `Minimal coating (${f.coating.coveragePct}% coverage)`,
      ayurvedicMeaning: "Reflects a relatively clean Nirama state with active digestive clarity.",
    });
  }

  // 3. Cracks / Fissures (Vata)
  if (f.cracks.score >= 4.5) {
    vata += 30;
    rules.push({
      ruleId: "CRACKS_VATA_HIGH",
      observation: `${f.cracks.severity} (Crack Score ${f.cracks.score}/10)`,
      ayurvedicMeaning: "Classic sign of elevated Vata dryness (Ruksha) or nervous system depletion.",
    });
  } else if (f.cracks.score >= 2.0) {
    vata += 14;
    rules.push({
      ruleId: "CRACKS_VATA_MILD",
      observation: `${f.cracks.severity} (Crack Score ${f.cracks.score}/10)`,
      ayurvedicMeaning: "Mild Vata influence; prioritize warm hydration and grounding routines.",
    });
  }

  // 4. Moisture / Dryness
  if (f.moisture.label === "Dry (Ruksha)") {
    vata += 16;
    pitta += 8;
    rules.push({
      ruleId: "MOISTURE_DRY",
      observation: `${f.moisture.label} (Sheen ${f.moisture.sheenPct}%)`,
      ayurvedicMeaning: "Dry surface aligns with Vata/Pitta dehydration or tissue dryness.",
    });
  } else if (f.moisture.label === "Excess Moisture (Kleda)") {
    kapha += 18;
    rules.push({
      ruleId: "MOISTURE_EXCESS",
      observation: `${f.moisture.label} (Sheen ${f.moisture.sheenPct}%)`,
      ayurvedicMeaning: "Excess fluid sheen aligns with Kapha heaviness or Kleda accumulation.",
    });
  }

  // 5. Edge Scalloping
  if (f.edgeScalloping.score >= 4.5) {
    kapha += 12;
    vata += 10;
    rules.push({
      ruleId: "EDGE_SCALLOPED",
      observation: `${f.edgeScalloping.label} margins (Score ${f.edgeScalloping.score}/10)`,
      ayurvedicMeaning: "Often correlated with weakened nutrient absorption (Mandagni) or tension.",
    });
  }

  // Normalize Dosha percentages to 100%
  const total = vata + pitta + kapha;
  const doshaScores = {
    vata: Math.round((vata / total) * 100),
    pitta: Math.round((pitta / total) * 100),
    kapha: 100 - Math.round((vata / total) * 100) - Math.round((pitta / total) * 100),
  };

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

  // Map to Mahakashay Van's 5 pilot groves (Jivaniya, Dipaniya, Medhya, Balya, Brmhaniya)
  let recommendedGrove = {
    sanskrit: "Jivaniya Mahakashaya",
    english: "Vitality & Longevity Grove",
    rationale: "Balanced Jihva profile — explore Jivaniya herbs to sustain Ojas and daily vitality.",
  };

  if (amaLevel !== "Low (Nirama)") {
    recommendedGrove = {
      sanskrit: "Dipaniya Mahakashaya",
      english: "Digestive Fire (Agni) Grove",
      rationale: "Visible tongue coating suggests focusing on Agni-kindling herbs and mindful digestion.",
    };
  } else if (dominantTendency === "Vata") {
    recommendedGrove = {
      sanskrit: "Medhya & Brmhaniya Groves",
      english: "Mind-Calming & Nourishing Groves",
      rationale: "Vata indicators (dryness/fissures) benefit from grounding, nourishing, and nervous-system calming practices.",
    };
  } else if (dominantTendency === "Pitta") {
    recommendedGrove = {
      sanskrit: "Jivaniya & Medhya Groves",
      english: "Cooling Vitality & Mind Groves",
      rationale: "Pitta heat indicators pair well with cooling botanicals and slow Prana coherence breathing.",
    };
  } else if (dominantTendency === "Kapha") {
    recommendedGrove = {
      sanskrit: "Dipaniya & Balya Groves",
      english: "Metabolic & Strength Groves",
      rationale: "Kapha tendencies respond well to invigorating movement, light diet, and Agni-supporting herbs.",
    };
  }

  // Regional zone highlights
  const zoneHighlights: string[] = [];
  for (const z of f.zones) {
    if (z.coatingPct >= 35) {
      zoneHighlights.push(
        `${z.label} (${z.sanskrit} — ${z.organs}): notable coating (${z.coatingPct}%).`
      );
    } else if (z.rednessScore >= 52) {
      zoneHighlights.push(
        `${z.label} (${z.sanskrit} — ${z.organs}): elevated redness (${z.rednessScore}/100).`
      );
    }
  }
  if (!zoneHighlights.length) {
    zoneHighlights.push("No pronounced regional anomalies detected across the 5 Jihva zones.");
  }

  return {
    doshaScores,
    dominantTendency,
    amaLevel,
    recommendedGrove,
    triggeredRules: rules,
    zoneHighlights,
    disclaimer:
      "Starter Ayurvedic heuristic for prototype testing. Rules in src/ayurvedaRubric.ts are designed to be calibrated by your Ayurveda researcher — not a medical diagnosis.",
  };
}

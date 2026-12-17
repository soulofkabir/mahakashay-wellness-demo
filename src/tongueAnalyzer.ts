export type OverlayMode = "original" | "zones" | "coating" | "cracks" | "mask";

export type CaptureQualityStatus = "usable" | "usable_with_limitations" | "retake_required";
export type RegionVisibility = "visible" | "partly_visible" | "not_visible";
export type FeatureObservationStatus = "observed" | "checked_not_seen" | "not_assessable";
export type ConfidenceLevel = "high" | "moderate" | "low";

export interface CaptureContext {
  participantId: string;
  lastFoodTiming: "unknown" | "fasted_morning" | "over_2h_ago" | "within_2h";
  oralCleaning: "unknown" | "not_cleaned" | "brushed_or_scraped";
  hydration: "unknown" | "normal" | "low_dehydrated" | "high";
  recentNotes: string;
  redFlagSymptoms: boolean; // persistent sore, non-healing patch, bleeding, lump, pain, swallowing difficulty
}

export interface Qr3RegionStatus {
  id: "tip" | "anterior_third" | "central_body" | "left_margin" | "right_margin" | "posterior_root";
  label: string;
  visibility: RegionVisibility;
  coatingLevel: "none_minimal" | "light" | "moderate" | "dense" | "not_assessable";
  rednessLevel: "reference" | "mildly_elevated" | "markedly_elevated" | "not_assessable";
}

export interface Qr3LayerFinding {
  layerNumber: 1 | 2 | 3 | 4 | 5;
  layerName:
    | "Body color"
    | "Shape and apparent tone"
    | "Coating"
    | "Apparent moisture"
    | "Sheen and surface clarity";
  status: FeatureObservationStatus;
  regions: string[];
  description: string;
  extentOrSeverity: string;
  confidence: ConfidenceLevel;
  sourceView: "frontal" | "frontal + angled";
  limitingArtifacts: string[];
}

export interface ZoneMetric {
  id:
    | "heart_tip"
    | "left_lung"
    | "right_lung"
    | "stomach"
    | "spleen_pancreas"
    | "liver"
    | "colon"
    | "left_kidney"
    | "right_kidney";
  label: string;
  sanskrit: string;
  organs: string;
  coatingPct: number;
  rednessScore: number; // 0..100
  brightness: number; // 0..100
  status: "balanced" | "coated" | "heat";
}

export interface TongueFeatures {
  sessionId: string;
  timestamp: string;
  source: "webcam" | "upload";
  viewsCaptured: {
    frontal: boolean;
    angled: boolean;
  };
  context: CaptureContext;
  imageWidth: number;
  imageHeight: number;
  maskPixelCount: number;
  captureStatus: CaptureQualityStatus;
  qualityReasons: string[];
  retakePrompt: string | null;
  lightingQuality: "good" | "dim" | "overexposed";
  focusQuality: "sharp" | "soft" | "blurry";
  glareFlag: boolean;
  meanLuminance: number; // 0..255
  bodyColor: {
    label: "Pale" | "Pale Red / Light Pink (Reference)" | "Red" | "Deep Red" | "Purplish / Dusky";
    hex: string;
    hueDeg: number;
    saturationPct: number;
    rednessIndex: number; // 0..100
    confidence: ConfidenceLevel;
  };
  coating: {
    coveragePct: number; // internal visual estimate
    coverageCategory: "Minimal / Clear" | "Localized" | "Moderate Coverage" | "Extensive Coverage";
    thickness: "Minimal / Clear" | "Thin" | "Moderate" | "Thick";
    tint: "Clear" | "White" | "Yellowish" | "Grey-Brown";
    texture: "Fine / Even" | "Compact" | "Greasy / Sticky-looking" | "Not Assessable";
    giLocation:
      | "Clear / Minimal"
      | "Central (Mid-Tongue)"
      | "Posterior / Root"
      | "Central & Posterior"
      | "Not Assessable (Root Obscured)";
  };
  cracks: {
    severity: "None / Minimal" | "Mild Fissures" | "Pronounced Fissures";
    crackPixelPct: number;
    midlineSpineCrack: boolean;
  };
  moisture: {
    label: "Dry-looking" | "Slightly Moist (Reference)" | "Wet-looking";
    sheenPct: number;
    glareAmbiguous: boolean;
  };
  sheen: {
    label: "Clear Luster" | "Uneven Gloss / Glare-Limited" | "Dull / Matte" | "Mixed (Wet & Glossy)";
  };
  edgeScalloping: {
    label: "Smooth" | "Mild Scalloping" | "Marked Scalloping";
    roughnessMetric: number;
  };
  shape: {
    aspectRatio: number;
    label: "Narrow / Thin Appearance" | "Balanced Proportion" | "Wide / Bulging Margins";
  };
  redTipFlag: boolean;
  redLateralMarginsFlag: boolean;
  qr3Regions: Qr3RegionStatus[];
  qr3Layers: Qr3LayerFinding[];
  zones: ZoneMetric[];
}

export interface TongueAnalysisResult {
  features: TongueFeatures;
  overlays: Record<OverlayMode, ImageData>;
  width: number;
  height: number;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Helper to extract coating stats from an optional downward-angled second view
 * (per QR3 Section 1: "take a slightly downward-angled photo to clarify coating").
 */
function quickAngledCoatingCheck(angledCanvas: HTMLCanvasElement): {
  coatingPct: number;
  yellowRatio: number;
  greyRatio: number;
  rootVisible: boolean;
} {
  const w = 240;
  const h = Math.round((angledCanvas.height / angledCanvas.width) * w) || 180;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { coatingPct: 0, yellowRatio: 0, greyRatio: 0, rootVisible: false };
  ctx.drawImage(angledCanvas, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  let maskCount = 0;
  let coatCount = 0;
  let yellowVotes = 0;
  let greyVotes = 0;
  let upperCount = 0;

  const cx = w * 0.5;
  const cy = h * 0.52;
  const rx = w * 0.28;
  const ry = h * 0.36;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy > 1.0) continue;
      const p = (y * w + x) * 4;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const [hue, s, v] = rgbToHsv(r, g, b);
      if (v < 0.18 || lum < 40) continue;
      if (!(hue <= 58 || hue >= 305 || s < 0.26)) continue;

      maskCount++;
      if (y < h * 0.38) upperCount++;

      const rednessGap = (r - (g + b) * 0.5) / 255;
      const isWhite = s < 0.24 && v > 0.48 && rednessGap < 0.14;
      const isYellow = hue >= 24 && hue <= 62 && s >= 0.16 && v > 0.42 && g > b * 1.08;
      const isGrey = s < 0.16 && v >= 0.26 && v <= 0.52;
      if (isWhite || isYellow || isGrey) {
        coatCount++;
        if (isYellow) yellowVotes++;
        else if (isGrey) greyVotes++;
      }
    }
  }

  return {
    coatingPct: maskCount > 20 ? Math.round((coatCount / maskCount) * 100) : 0,
    yellowRatio: coatCount > 0 ? yellowVotes / coatCount : 0,
    greyRatio: coatCount > 0 ? greyVotes / coatCount : 0,
    rootVisible: upperCount > Math.max(40, maskCount * 0.14),
  };
}

/**
 * QR3 v1.0-aligned on-device Jihva Pariksha perception pipeline.
 * - Evaluates capture quality (usable / usable_with_limitations / retake_required)
 * - Evaluates 6 QR3 anatomical regions with explicit visibility (visible / partly_visible / not_visible)
 * - Produces 5 ordered QR3 observation layers with status, confidence, and limiting artifacts
 * - Preserves classical 9-organ Ayurvedic SVG zone mapping + 5 visual overlays
 */
export function analyzeTongueImage(
  sourceCanvas: HTMLCanvasElement,
  source: "webcam" | "upload",
  context: CaptureContext,
  angledCanvas?: HTMLCanvasElement | null
): TongueAnalysisResult {
  const targetW = 360;
  const targetH = Math.round((sourceCanvas.height / sourceCanvas.width) * targetW) || 270;

  const workCanvas = document.createElement("canvas");
  workCanvas.width = targetW;
  workCanvas.height = targetH;
  const ctx = workCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);
  const origData = ctx.getImageData(0, 0, targetW, targetH);
  const data = origData.data;

  const totalPx = targetW * targetH;
  const mask = new Uint8Array(totalPx);
  const coatMask = new Uint8Array(totalPx);
  const crackMask = new Uint8Array(totalPx);
  const luma = new Float32Array(totalPx);

  const cx = targetW * 0.5;
  const cy = targetH * 0.54;
  const rx = targetW * 0.27;
  const ry = targetH * 0.36;

  // Pass 1: Tissue segmentation inside anatomical guide
  let rawMaskCount = 0;
  let minY = targetH;
  let maxY = 0;
  let minX = targetW;
  let maxX = 0;

  for (let y = 0; y < targetH; y++) {
    for (let x = 0; x < targetW; x++) {
      const idx = y * targetW + x;
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      luma[idx] = lum;

      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const taper = dy > 0 ? 1 + dy * 0.25 : 1;
      const inGuide = dx * taper * (dx * taper) + dy * dy <= 1.0;
      if (!inGuide) continue;

      const [h, s, v] = rgbToHsv(r, g, b);
      const isDarkShadow = v < 0.18 || lum < 40;
      const isTongueHue = h <= 58 || h >= 305 || s < 0.26;
      const isRedDominantOrCoated = r >= g * 0.86 && r >= b * 0.84;

      if (!isDarkShadow && isTongueHue && isRedDominantOrCoated) {
        mask[idx] = 1;
        rawMaskCount++;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }

  const segmentationWeak = rawMaskCount < totalPx * 0.04;
  let maskCount = rawMaskCount;
  if (maskCount < totalPx * 0.03) {
    maskCount = 0;
    minY = targetH;
    maxY = 0;
    minX = targetW;
    maxX = 0;
    for (let y = 0; y < targetH; y++) {
      for (let x = 0; x < targetW; x++) {
        const dx = (x - cx) / (rx * 0.72);
        const dy = (y - cy) / (ry * 0.72);
        if (dx * dx + dy * dy <= 1.0) {
          const idx = y * targetW + x;
          mask[idx] = 1;
          maskCount++;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
    }
  }

  const boxW = Math.max(1, maxX - minX);
  const boxH = Math.max(1, maxY - minY);

  type ZoneKey = ZoneMetric["id"];
  const zoneAccum: Record<ZoneKey, { count: number; coat: number; redness: number; lum: number }> = {
    heart_tip: { count: 0, coat: 0, redness: 0, lum: 0 },
    left_lung: { count: 0, coat: 0, redness: 0, lum: 0 },
    right_lung: { count: 0, coat: 0, redness: 0, lum: 0 },
    stomach: { count: 0, coat: 0, redness: 0, lum: 0 },
    spleen_pancreas: { count: 0, coat: 0, redness: 0, lum: 0 },
    liver: { count: 0, coat: 0, redness: 0, lum: 0 },
    colon: { count: 0, coat: 0, redness: 0, lum: 0 },
    left_kidney: { count: 0, coat: 0, redness: 0, lum: 0 },
    right_kidney: { count: 0, coat: 0, redness: 0, lum: 0 },
  };

  type Qr3RegKey = Qr3RegionStatus["id"];
  const regAccum: Record<Qr3RegKey, { count: number; coat: number; redness: number }> = {
    tip: { count: 0, coat: 0, redness: 0 },
    anterior_third: { count: 0, coat: 0, redness: 0 },
    central_body: { count: 0, coat: 0, redness: 0 },
    left_margin: { count: 0, coat: 0, redness: 0 },
    right_margin: { count: 0, coat: 0, redness: 0 },
    posterior_root: { count: 0, coat: 0, redness: 0 },
  };

  let sumLum = 0;
  let bodyR = 0;
  let bodyG = 0;
  let bodyB = 0;
  let bodyCount = 0;
  let coatCount = 0;
  let coatYellowVotes = 0;
  let coatGreyVotes = 0;
  let sheenCount = 0;

  // Participant-relative mapping: webcam captures are un-mirrored, so viewer-left = participant's right,
  // viewer-right = participant's left.
  const classifyOrganZone = (nx: number, ny: number): ZoneKey => {
    if (ny >= 0.72) {
      if (nx < 0.34) return "right_lung";
      if (nx > 0.66) return "left_lung";
      return "heart_tip";
    }
    if (ny <= 0.3) {
      if (nx < 0.32) return "right_kidney";
      if (nx > 0.68) return "left_kidney";
      return "colon";
    }
    if (nx < 0.3) return "liver";
    if (nx > 0.7) return "spleen_pancreas";
    return "stomach";
  };

  const classifyQr3Region = (nx: number, ny: number): Qr3RegKey => {
    if (ny >= 0.8) return "tip";
    if (ny >= 0.62) return "anterior_third";
    if (ny <= 0.26) return "posterior_root";
    if (nx < 0.24) return "right_margin"; // participant's right margin
    if (nx > 0.76) return "left_margin"; // participant's left margin
    return "central_body";
  };

  // Pass 2: Color, Coating, Moisture, Regions, Sharpness (Laplacian variance)
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const idx = y * targetW + x;
      if (!mask[idx]) continue;

      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const lum = luma[idx];
      sumLum += lum;

      if (x > minX && x < maxX && y > minY && y < maxY) {
        const lap =
          luma[(y - 1) * targetW + x] +
          luma[(y + 1) * targetW + x] +
          luma[y * targetW + (x - 1)] +
          luma[y * targetW + (x + 1)] -
          4 * lum;
        lapSum += lap;
        lapSqSum += lap * lap;
        lapCount++;
      }

      const [h, s, v] = rgbToHsv(r, g, b);
      if (lum > 224 && s < 0.14) sheenCount++;

      const rednessGap = (r - (g + b) * 0.5) / 255;
      const isWhiteCoat = s < 0.24 && v > 0.48 && rednessGap < 0.14;
      const isYellowCoat = h >= 24 && h <= 62 && s >= 0.16 && v > 0.42 && g > b * 1.08;
      const isGreyCoat = s < 0.16 && v >= 0.26 && v <= 0.52;
      const isCoated = isWhiteCoat || isYellowCoat || isGreyCoat;

      if (isCoated) {
        coatMask[idx] = 1;
        coatCount++;
        if (isYellowCoat) coatYellowVotes++;
        else if (isGreyCoat) coatGreyVotes++;
      } else {
        bodyR += r;
        bodyG += g;
        bodyB += b;
        bodyCount++;
      }

      const ny = (y - minY) / boxH;
      const nx = (x - minX) / boxW;

      const z = classifyOrganZone(nx, ny);
      const acc = zoneAccum[z];
      acc.count++;
      if (isCoated) acc.coat++;
      acc.redness += Math.max(0, rednessGap * 100);
      acc.lum += (lum / 255) * 100;

      const qr = classifyQr3Region(nx, ny);
      const racc = regAccum[qr];
      racc.count++;
      if (isCoated) racc.coat++;
      racc.redness += Math.max(0, rednessGap * 100);
    }
  }

  // Focus / sharpness
  const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
  const lapVar = lapCount > 0 ? lapSqSum / lapCount - lapMean * lapMean : 0;
  const focusQuality: TongueFeatures["focusQuality"] =
    lapVar < 18 ? "blurry" : lapVar < 50 ? "soft" : "sharp";

  // Pass 3: Interior crack detection + central spine-line crack check
  let crackCount = 0;
  let interiorCount = 0;
  let midlineCrackPx = 0;
  let midlineInteriorPx = 0;
  const rad = 3;
  const midX = minX + boxW * 0.5;
  const midBand = boxW * 0.08;

  for (let y = minY + rad; y <= maxY - rad; y++) {
    for (let x = minX + rad; x <= maxX - rad; x++) {
      const idx = y * targetW + x;
      if (!mask[idx]) continue;
      if (
        !mask[(y - rad) * targetW + x] ||
        !mask[(y + rad) * targetW + x] ||
        !mask[y * targetW + (x - rad)] ||
        !mask[y * targetW + (x + rad)]
      ) {
        continue;
      }
      interiorCount++;
      const inMidline =
        Math.abs(x - midX) <= midBand && y > minY + boxH * 0.2 && y < maxY - boxH * 0.15;
      if (inMidline) midlineInteriorPx++;

      const centerL = luma[idx];
      const horizValley =
        Math.min(luma[y * targetW + (x - rad)], luma[y * targetW + (x + rad)]) - centerL;
      const vertValley =
        Math.min(luma[(y - rad) * targetW + x], luma[(y + rad) * targetW + x]) - centerL;
      if (horizValley > 14 || vertValley > 14) {
        crackMask[idx] = 1;
        crackCount++;
        if (inMidline && horizValley > 14) midlineCrackPx++;
      }
    }
  }
  const midlineSpineCrack = midlineInteriorPx > 20 && midlineCrackPx / midlineInteriorPx > 0.06;

  // Pass 4: Edge scalloping
  const leftEdges: number[] = [];
  const rightEdges: number[] = [];
  for (let y = Math.round(minY + boxH * 0.2); y <= Math.round(maxY - boxH * 0.15); y += 2) {
    let lx = -1;
    let rxEdge = -1;
    for (let x = minX; x <= maxX; x++) {
      if (mask[y * targetW + x]) {
        if (lx === -1) lx = x;
        rxEdge = x;
      }
    }
    if (lx !== -1 && rxEdge !== -1) {
      leftEdges.push(lx);
      rightEdges.push(rxEdge);
    }
  }

  const edgeRoughness = (edges: number[]): number => {
    if (edges.length < 6) return 0;
    let diffs = 0;
    for (let i = 2; i < edges.length - 2; i++) {
      const smooth = (edges[i - 2] + edges[i - 1] + edges[i + 1] + edges[i + 2]) / 4;
      diffs += Math.abs(edges[i] - smooth);
    }
    return diffs / (edges.length - 4);
  };
  const avgRough = Number(((edgeRoughness(leftEdges) + edgeRoughness(rightEdges)) / 2).toFixed(2));
  const scallopLabel: TongueFeatures["edgeScalloping"]["label"] =
    avgRough >= 2.5 ? "Marked Scalloping" : avgRough >= 1.25 ? "Mild Scalloping" : "Smooth";

  // Shape / aspect ratio
  const aspectRatio = Number((boxW / boxH).toFixed(2));
  const shapeLabel: TongueFeatures["shape"]["label"] =
    aspectRatio < 0.66
      ? "Narrow / Thin Appearance"
      : aspectRatio > 0.92
        ? "Wide / Bulging Margins"
        : "Balanced Proportion";

  // Lighting & glare
  const avgLum = sumLum / Math.max(1, maskCount);
  const lightingQuality: TongueFeatures["lightingQuality"] =
    avgLum < 68 ? "dim" : avgLum > 218 ? "overexposed" : "good";
  const sheenPct = Number(((sheenCount / Math.max(1, maskCount)) * 100).toFixed(2));
  const glareFlag = sheenPct > 4.2 || lightingQuality === "overexposed";

  // Optional View 2 (angled) refinement for coating & root visibility
  const angledStats = angledCanvas ? quickAngledCoatingCheck(angledCanvas) : null;
  const hasAngled = Boolean(angledCanvas);

  // Body color
  const meanR = bodyCount > 20 ? bodyR / bodyCount : 175;
  const meanG = bodyCount > 20 ? bodyG / bodyCount : 112;
  const meanB = bodyCount > 20 ? bodyB / bodyCount : 115;
  const [bodyH, bodyS, bodyV] = rgbToHsv(meanR, meanG, meanB);
  const rednessIdx = Math.min(
    100,
    Math.max(0, Math.round(((meanR - (meanG + meanB) * 0.5) / 110) * 100))
  );

  let bodyColorLabel: TongueFeatures["bodyColor"]["label"] = "Pale Red / Light Pink (Reference)";
  if ((bodyH >= 285 && bodyH <= 338) || (meanB > meanG * 1.07 && bodyV < 0.62)) {
    bodyColorLabel = "Purplish / Dusky";
  } else if (bodyS < 0.24 || rednessIdx < 24) {
    bodyColorLabel = "Pale";
  } else if (rednessIdx >= 62 && bodyV < 0.64) {
    bodyColorLabel = "Deep Red";
  } else if (rednessIdx >= 48) {
    bodyColorLabel = "Red";
  }

  const colorConfidence: ConfidenceLevel =
    lightingQuality !== "good" || bodyCount < maskCount * 0.25
      ? "low"
      : glareFlag || focusQuality === "soft"
        ? "moderate"
        : "high";

  // Coating (blended with angled view if supplied)
  const frontalCoatPct = Math.round((coatCount / Math.max(1, maskCount)) * 100);
  const coveragePct = angledStats
    ? Math.round(frontalCoatPct * 0.55 + angledStats.coatingPct * 0.45)
    : frontalCoatPct;

  const coverageCategory: TongueFeatures["coating"]["coverageCategory"] =
    coveragePct < 12
      ? "Minimal / Clear"
      : coveragePct < 30
        ? "Localized"
        : coveragePct < 55
          ? "Moderate Coverage"
          : "Extensive Coverage";

  const thickness: TongueFeatures["coating"]["thickness"] =
    coveragePct < 12 ? "Minimal / Clear" : coveragePct < 30 ? "Thin" : coveragePct < 55 ? "Moderate" : "Thick";

  let tint: TongueFeatures["coating"]["tint"] = "Clear";
  if (coveragePct >= 12) {
    const yellowShare = angledStats
      ? Math.max(coatYellowVotes / Math.max(1, coatCount), angledStats.yellowRatio)
      : coatYellowVotes / Math.max(1, coatCount);
    const greyShare = angledStats
      ? Math.max(coatGreyVotes / Math.max(1, coatCount), angledStats.greyRatio)
      : coatGreyVotes / Math.max(1, coatCount);
    if (yellowShare > 0.26) tint = "Yellowish";
    else if (greyShare > 0.24) tint = "Grey-Brown";
    else tint = "White";
  }

  const texture: TongueFeatures["coating"]["texture"] =
    coveragePct < 12
      ? "Fine / Even"
      : sheenPct > 2.2 && coveragePct >= 30
        ? "Greasy / Sticky-looking"
        : coveragePct >= 45
          ? "Compact"
          : "Fine / Even";

  // QR3 6-Region Visibility & Summary
  const rootPixelRatio = regAccum.posterior_root.count / Math.max(1, maskCount);
  const rootVisibility: RegionVisibility =
    rootPixelRatio >= 0.12 || angledStats?.rootVisible
      ? "visible"
      : rootPixelRatio >= 0.05
        ? "partly_visible"
        : "not_visible";

  const qr3RegMeta: Array<{ id: Qr3RegKey; label: string }> = [
    { id: "tip", label: "Tip" },
    { id: "anterior_third", label: "Anterior Third" },
    { id: "central_body", label: "Central Body" },
    { id: "left_margin", label: "Left Margin (Participant)" },
    { id: "right_margin", label: "Right Margin (Participant)" },
    { id: "posterior_root", label: "Posterior / Root" },
  ];

  const qr3Regions: Qr3RegionStatus[] = qr3RegMeta.map((rm) => {
    const acc = regAccum[rm.id];
    const ratio = acc.count / Math.max(1, maskCount);
    const visibility: RegionVisibility =
      rm.id === "posterior_root"
        ? rootVisibility
        : ratio >= 0.06
          ? "visible"
          : ratio >= 0.025
            ? "partly_visible"
            : "not_visible";

    if (visibility === "not_visible" || acc.count < 10) {
      return {
        ...rm,
        visibility,
        coatingLevel: "not_assessable",
        rednessLevel: "not_assessable",
      };
    }

    const rCoat = (acc.coat / acc.count) * 100;
    const rRed = acc.redness / acc.count;
    return {
      ...rm,
      visibility,
      coatingLevel:
        rCoat < 12 ? "none_minimal" : rCoat < 28 ? "light" : rCoat < 50 ? "moderate" : "dense",
      rednessLevel:
        rRed >= 52 ? "markedly_elevated" : rRed >= 40 ? "mildly_elevated" : "reference",
    };
  });

  // GI / Coating distribution
  const rootCoatPct =
    regAccum.posterior_root.count > 10
      ? Math.round((regAccum.posterior_root.coat / regAccum.posterior_root.count) * 100)
      : 0;
  const midCoatPct =
    regAccum.central_body.count > 10
      ? Math.round((regAccum.central_body.coat / regAccum.central_body.count) * 100)
      : 0;

  let giLocation: TongueFeatures["coating"]["giLocation"] = "Clear / Minimal";
  if (rootVisibility === "not_visible" && coveragePct < 20) {
    giLocation = "Not Assessable (Root Obscured)";
  } else if (coveragePct >= 40 && rootCoatPct >= 25 && midCoatPct >= 25) {
    giLocation = "Central & Posterior";
  } else if (rootVisibility !== "not_visible" && rootCoatPct >= 26 && rootCoatPct > midCoatPct + 6) {
    giLocation = "Posterior / Root";
  } else if (midCoatPct >= 22 || coveragePct >= 20) {
    giLocation = "Central (Mid-Tongue)";
  }

  // Cracks, Moisture, Sheen
  const crackPixelPct = Number(((crackCount / Math.max(1, interiorCount)) * 100).toFixed(2));
  const crackSeverity: TongueFeatures["cracks"]["severity"] =
    crackPixelPct >= 2.1
      ? "Pronounced Fissures"
      : crackPixelPct >= 0.85
        ? "Mild Fissures"
        : "None / Minimal";

  const moistureLabel: TongueFeatures["moisture"]["label"] =
    sheenPct < 0.35
      ? "Dry-looking"
      : sheenPct > 3.0
        ? "Wet-looking"
        : "Slightly Moist (Reference)";

  const sheenLabel: TongueFeatures["sheen"]["label"] = glareFlag
    ? "Uneven Gloss / Glare-Limited"
    : moistureLabel === "Wet-looking" && shapeLabel === "Wide / Bulging Margins"
      ? "Mixed (Wet & Glossy)"
      : moistureLabel === "Dry-looking"
        ? "Dull / Matte"
        : "Clear Luster";

  // Classical 9-zone metrics (for interactive SVG chart)
  const zoneMeta: Array<{ id: ZoneKey; label: string; sanskrit: string; organs: string }> = [
    { id: "heart_tip", label: "Heart & Thyroid", sanskrit: "Agra (Tip)", organs: "Heart, Sadhaka Pitta" },
    { id: "left_lung", label: "Left Lung", sanskrit: "Vama Agra", organs: "Left Lung & Prana" },
    { id: "right_lung", label: "Right Lung", sanskrit: "Dakshina Agra", organs: "Right Lung & Prana" },
    { id: "stomach", label: "Stomach & Small Int.", sanskrit: "Madhya", organs: "Agni & Pachaka Pitta" },
    { id: "spleen_pancreas", label: "Spleen & Pancreas", sanskrit: "Vama Parshva", organs: "Spleen / Pancreas" },
    { id: "liver", label: "Liver & Gallbladder", sanskrit: "Dakshina Parshva", organs: "Liver / Ranjaka Pitta" },
    { id: "colon", label: "Colon (Large Int.)", sanskrit: "Moola (Root)", organs: "Colon & Apana Vata" },
    { id: "left_kidney", label: "Left Kidney", sanskrit: "Vama Moola", organs: "Left Kidney & Adrenals" },
    { id: "right_kidney", label: "Right Kidney", sanskrit: "Dakshina Moola", organs: "Right Kidney & Adrenals" },
  ];

  const zones: ZoneMetric[] = zoneMeta.map((zm) => {
    const acc = zoneAccum[zm.id];
    const c = Math.max(1, acc.count);
    const zCoat = Math.round((acc.coat / c) * 100);
    const zRed = Math.round(acc.redness / c);
    const status: ZoneMetric["status"] =
      zCoat >= 34 ? "coated" : zRed >= 48 ? "heat" : "balanced";
    return { ...zm, coatingPct: zCoat, rednessScore: zRed, brightness: Math.round(acc.lum / c), status };
  });

  const heartZone = zones.find((z) => z.id === "heart_tip");
  const redTipFlag = Boolean(
    heartZone && (heartZone.rednessScore >= 46 || heartZone.rednessScore > rednessIdx + 9)
  );
  const leftMarginReg = qr3Regions.find((r) => r.id === "left_margin");
  const rightMarginReg = qr3Regions.find((r) => r.id === "right_margin");
  const redLateralMarginsFlag = Boolean(
    leftMarginReg?.rednessLevel === "markedly_elevated" ||
      rightMarginReg?.rednessLevel === "markedly_elevated"
  );

  // Capture Quality Gate (QR3 Section 1 & 3)
  const qualityReasons: string[] = [];
  let retakePrompt: string | null = null;
  let captureStatus: CaptureQualityStatus = "usable";

  if (segmentationWeak) {
    captureStatus = "retake_required";
    qualityReasons.push("Tongue tissue was not clearly framed inside the guide.");
    retakePrompt =
      "Center your extended tongue inside the outline in indirect daylight so the tip and both margins are fully visible, then retake.";
  } else if (lightingQuality === "dim") {
    captureStatus = "retake_required";
    qualityReasons.push(`Image is too dark for reliable color assessment (mean luminance ${Math.round(avgLum)}/255).`);
    retakePrompt = "Move into bright, indirect neutral daylight (avoid flash) and retake the frontal capture.";
  } else if (lightingQuality === "overexposed") {
    captureStatus = "retake_required";
    qualityReasons.push("Strong overexposure or washout prevents distinguishing coating from tissue.");
    retakePrompt = "Step out of direct glare/flash into soft indirect light and retake.";
  } else if (focusQuality === "blurry") {
    captureStatus = "retake_required";
    qualityReasons.push("Image focus is too blurry to distinguish papillae, fissures, or coating texture.");
    retakePrompt = "Hold the camera steady at mouth height, tap to focus on the tongue surface, and retake.";
  } else {
    if (rootVisibility !== "visible") {
      captureStatus = "usable_with_limitations";
      qualityReasons.push(
        rootVisibility === "not_visible"
          ? "Posterior/root region is obscured; root features marked not assessable."
          : "Posterior/root region is only partly visible."
      );
    }
    if (!hasAngled) {
      captureStatus = "usable_with_limitations";
      qualityReasons.push("Downward-angled view not supplied (optional view improves coating clarity).");
    }
    if (glareFlag) {
      captureStatus = "usable_with_limitations";
      qualityReasons.push("Saliva reflection or glare limits surface sheen and wetness assessment.");
    }
    if (focusQuality === "soft") {
      captureStatus = "usable_with_limitations";
      qualityReasons.push("Slightly soft focus lowers confidence for fine fissures.");
    }
    if (context.lastFoodTiming === "within_2h") {
      captureStatus = "usable_with_limitations";
      qualityReasons.push("Recent food/drink (<2h) may temporarily tint surface color or coating.");
    }
    if (captureStatus === "usable_with_limitations" && !hasAngled) {
      retakePrompt =
        "Optional: add a slightly downward-angled View 2 photo in neutral light to clarify central and rear coating.";
    }
  }

  // Build QR3 5 Ordered Observation Layers
  const viewTag: "frontal" | "frontal + angled" = hasAngled ? "frontal + angled" : "frontal";
  const foodArtifacts =
    context.lastFoodTiming === "within_2h" ? ["Recent food/drink (<2h) may affect tint"] : [];
  const lightArtifacts = lightingQuality !== "good" ? [`Lighting: ${lightingQuality}`] : [];
  const glareArtifacts = glareFlag ? ["Saliva reflection / specular glare"] : [];
  const focusArtifacts = focusQuality !== "sharp" ? [`Focus: ${focusQuality}`] : [];
  const rootArtifacts =
    rootVisibility !== "visible" ? [`Posterior/root ${rootVisibility.replace("_", " ")}`] : [];

  const colorParts: string[] = [
    `Predominant visible tissue appears ${bodyColorLabel.toLowerCase()}.`,
  ];
  if (redTipFlag) colorParts.push("Tip appears redder than the central body.");
  if (redLateralMarginsFlag) colorParts.push("Lateral margins show elevated redness.");

  const shapeParts: string[] = [`Overall contour shows ${shapeLabel.toLowerCase()}.`];
  if (scallopLabel !== "Smooth") shapeParts.push(`${scallopLabel} visible along lateral edges.`);
  if (crackSeverity !== "None / Minimal") shapeParts.push(`${crackSeverity} observed on dorsal surface.`);
  if (midlineSpineCrack) shapeParts.push("Central longitudinal midline groove/fissure noted.");

  const qr3Layers: Qr3LayerFinding[] = [
    {
      layerNumber: 1,
      layerName: "Body color",
      status: captureStatus === "retake_required" ? "not_assessable" : "observed",
      regions: [
        "Central Body",
        ...(redTipFlag ? ["Tip"] : []),
        ...(redLateralMarginsFlag ? ["Left/Right Margins"] : []),
      ],
      description: colorParts.join(" "),
      extentOrSeverity: bodyColorLabel,
      confidence: colorConfidence,
      sourceView: "frontal",
      limitingArtifacts: [...lightArtifacts, ...foodArtifacts],
    },
    {
      layerNumber: 2,
      layerName: "Shape and apparent tone",
      status: captureStatus === "retake_required" ? "not_assessable" : "observed",
      regions: ["Central Body", "Left Margin", "Right Margin", "Tip"],
      description: shapeParts.join(" "),
      extentOrSeverity: `${shapeLabel} · ${scallopLabel}`,
      confidence: focusQuality === "sharp" ? "moderate" : "low",
      sourceView: "frontal",
      limitingArtifacts: [
        ...focusArtifacts,
        "Apparent tone is a visual impression sensitive to extension effort",
      ],
    },
    {
      layerNumber: 3,
      layerName: "Coating",
      status:
        captureStatus === "retake_required"
          ? "not_assessable"
          : coveragePct < 12 && rootVisibility === "not_visible"
            ? "not_assessable"
            : coveragePct < 12
              ? "checked_not_seen"
              : "observed",
      regions:
        giLocation === "Posterior / Root"
          ? ["Posterior / Root"]
          : giLocation === "Central & Posterior"
            ? ["Central Body", "Posterior / Root"]
            : ["Central Body"],
      description:
        coveragePct < 12
          ? "Minimal or very thin translucent coating across visible tissue."
          : `${thickness} ${tint.toLowerCase()} coating (${texture.toLowerCase()}) distributed mainly across ${
              giLocation === "Clear / Minimal" ? "the visible surface" : giLocation.toLowerCase()
            }.`,
      extentOrSeverity: `${coverageCategory} · ${thickness} · ${texture}`,
      confidence: hasAngled && lightingQuality === "good" ? "high" : "moderate",
      sourceView: viewTag,
      limitingArtifacts: [...rootArtifacts, ...foodArtifacts, ...(hasAngled ? [] : ["No angled view"])],
    },
    {
      layerNumber: 4,
      layerName: "Apparent moisture",
      status: captureStatus === "retake_required" ? "not_assessable" : "observed",
      regions: ["Central Body", "Tip"],
      description: glareFlag
        ? `Surface appears ${moistureLabel.toLowerCase()}, though bright reflections make wetness ambiguous.`
        : `Surface appears ${moistureLabel.toLowerCase()} across visible tissue.`,
      extentOrSeverity: moistureLabel,
      confidence: glareFlag ? "low" : "moderate",
      sourceView: viewTag,
      limitingArtifacts: [
        ...glareArtifacts,
        ...(context.hydration === "unknown" ? ["Hydration context not provided"] : []),
      ],
    },
    {
      layerNumber: 5,
      layerName: "Sheen and surface clarity",
      status:
        captureStatus === "retake_required"
          ? "not_assessable"
          : glareFlag
            ? "observed"
            : "observed",
      regions: ["Central Body"],
      description: glareFlag
        ? "Saliva reflection / specular glare limits clean differentiation of diffuse luster."
        : `Surface shows ${sheenLabel.toLowerCase()}.`,
      extentOrSeverity: sheenLabel,
      confidence: glareFlag ? "low" : "moderate",
      sourceView: viewTag,
      limitingArtifacts: [...glareArtifacts, ...focusArtifacts],
    },
  ];

  // Visual overlays
  const makeOverlay = (mode: OverlayMode): ImageData => {
    const out = new ImageData(new Uint8ClampedArray(data), targetW, targetH);
    const d = out.data;
    if (mode === "original") return out;

    for (let y = 0; y < targetH; y++) {
      for (let x = 0; x < targetW; x++) {
        const idx = y * targetW + x;
        const p = idx * 4;
        if (!mask[idx]) {
          d[p] = Math.round(d[p] * 0.25);
          d[p + 1] = Math.round(d[p + 1] * 0.3);
          d[p + 2] = Math.round(d[p + 2] * 0.28);
          continue;
        }
        if (mode === "mask") {
          d[p] = Math.round(d[p] * 0.62 + 82 * 0.38);
          d[p + 1] = Math.round(d[p + 1] * 0.62 + 127 * 0.38);
          d[p + 2] = Math.round(d[p + 2] * 0.62 + 91 * 0.38);
        } else if (mode === "coating") {
          if (coatMask[idx]) {
            d[p] = Math.round(d[p] * 0.3 + 250 * 0.7);
            d[p + 1] = Math.round(d[p + 1] * 0.3 + 204 * 0.7);
            d[p + 2] = Math.round(d[p + 2] * 0.3 + 21 * 0.7);
          }
        } else if (mode === "cracks") {
          if (crackMask[idx]) {
            d[p] = 225;
            d[p + 1] = 29;
            d[p + 2] = 72;
          }
        } else if (mode === "zones") {
          const ny = (y - minY) / boxH;
          const nx = (x - minX) / boxW;
          const z = classifyOrganZone(nx, ny);
          let tintRgb: [number, number, number] = [82, 127, 91];
          if (z === "heart_tip") tintRgb = [233, 79, 55];
          else if (z === "left_lung" || z === "right_lung") tintRgb = [56, 189, 248];
          else if (z === "liver" || z === "spleen_pancreas") tintRgb = [245, 158, 11];
          else if (z === "colon") tintRgb = [139, 92, 246];
          else if (z === "left_kidney" || z === "right_kidney") tintRgb = [99, 102, 241];

          d[p] = Math.round(d[p] * 0.65 + tintRgb[0] * 0.35);
          d[p + 1] = Math.round(d[p + 1] * 0.65 + tintRgb[1] * 0.35);
          d[p + 2] = Math.round(d[p + 2] * 0.65 + tintRgb[2] * 0.35);
        }
      }
    }
    return out;
  };

  return {
    features: {
      sessionId: `QR3-${Date.now().toString(36).toUpperCase()}`,
      timestamp: new Date().toISOString(),
      source,
      viewsCaptured: { frontal: true, angled: hasAngled },
      context,
      imageWidth: targetW,
      imageHeight: targetH,
      maskPixelCount: maskCount,
      captureStatus,
      qualityReasons,
      retakePrompt,
      lightingQuality,
      focusQuality,
      glareFlag,
      meanLuminance: Math.round(avgLum),
      bodyColor: {
        label: bodyColorLabel,
        hex: rgbToHex(meanR, meanG, meanB),
        hueDeg: Math.round(bodyH),
        saturationPct: Math.round(bodyS * 100),
        rednessIndex: rednessIdx,
        confidence: colorConfidence,
      },
      coating: {
        coveragePct,
        coverageCategory,
        thickness,
        tint,
        texture,
        giLocation,
      },
      cracks: {
        severity: crackSeverity,
        crackPixelPct,
        midlineSpineCrack,
      },
      moisture: {
        label: moistureLabel,
        sheenPct,
        glareAmbiguous: glareFlag,
      },
      sheen: {
        label: sheenLabel,
      },
      edgeScalloping: {
        label: scallopLabel,
        roughnessMetric: avgRough,
      },
      shape: {
        aspectRatio,
        label: shapeLabel,
      },
      redTipFlag,
      redLateralMarginsFlag,
      qr3Regions,
      qr3Layers,
      zones,
    },
    overlays: {
      original: makeOverlay("original"),
      zones: makeOverlay("zones"),
      coating: makeOverlay("coating"),
      cracks: makeOverlay("cracks"),
      mask: makeOverlay("mask"),
    },
    width: targetW,
    height: targetH,
  };
}

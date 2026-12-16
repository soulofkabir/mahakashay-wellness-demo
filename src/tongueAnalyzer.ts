export type OverlayMode = "original" | "zones" | "coating" | "cracks" | "mask";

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
  timestamp: string;
  source: "webcam" | "upload";
  imageWidth: number;
  imageHeight: number;
  maskPixelCount: number;
  lightingQuality: "good" | "dim" | "overexposed";
  meanLuminance: number; // 0..255
  bodyColor: {
    label: "Pale" | "Healthy Pink" | "Red" | "Deep Red" | "Purplish / Dusky";
    hex: string;
    hueDeg: number;
    saturationPct: number;
    rednessIndex: number; // 0..100
  };
  coating: {
    coveragePct: number; // 0..100
    thickness: "Minimal / Clear" | "Thin" | "Moderate" | "Thick";
    tint: "Clear" | "White" | "Yellowish" | "Grey-Brown";
    giLocation: "Clear GI" | "Upper / Middle GI (Stomach & Small Intestine)" | "Lower GI (Colon / Large Intestine)" | "Widespread GI Ama";
  };
  cracks: {
    score: number; // 0..10
    severity: "None / Minimal" | "Mild Fissures" | "Pronounced Cracks";
    crackPixelPct: number;
    midlineSpineCrack: boolean; // central longitudinal fissure along spine axis
  };
  moisture: {
    label: "Dry (Ruksha)" | "Balanced (Snigdha)" | "Excess Moisture (Kleda)";
    sheenPct: number;
  };
  edgeScalloping: {
    score: number; // 0..10
    label: "Smooth" | "Mildly Scalloped" | "Markedly Scalloped";
  };
  shape: {
    aspectRatio: number; // width / height
    label: "Narrow / Thin (Vata tendency)" | "Balanced Proportion" | "Wide / Swollen (Kapha tendency)";
  };
  redTipFlag: boolean;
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
 * Enhanced on-device Jihva Pariksha perception pipeline:
 * Extracts classical 9-organ Ayurvedic tongue regions, midline spine crack,
 * GI-tract Ama localization, Red Tip indicator, shape ratio, coating %, cracks, moisture, and margins.
 */
export function analyzeTongueImage(
  sourceCanvas: HTMLCanvasElement,
  source: "webcam" | "upload"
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
  let maskCount = 0;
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
      const inGuide = (dx * taper) * (dx * taper) + dy * dy <= 1.0;
      if (!inGuide) continue;

      const [h, s, v] = rgbToHsv(r, g, b);
      const isDarkShadow = v < 0.18 || lum < 40;
      const isTongueHue = h <= 58 || h >= 305 || s < 0.26;
      const isRedDominantOrCoated = r >= g * 0.86 && r >= b * 0.84;

      if (!isDarkShadow && isTongueHue && isRedDominantOrCoated) {
        mask[idx] = 1;
        maskCount++;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }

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
  const zoneAccum: Record<
    ZoneKey,
    { count: number; coat: number; redness: number; lum: number }
  > = {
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

  let sumLum = 0;
  let bodyR = 0;
  let bodyG = 0;
  let bodyB = 0;
  let bodyCount = 0;
  let coatCount = 0;
  let coatYellowVotes = 0;
  let coatGreyVotes = 0;
  let sheenCount = 0;

  // Map (nx, ny) -> classical 9-organ Ayurvedic tongue chart
  // ny: 0 = root (top), 1 = tip (bottom); nx: 0 = viewer left, 1 = viewer right
  const classifyOrganZone = (nx: number, ny: number): ZoneKey => {
    if (ny >= 0.72) {
      if (nx < 0.34) return "left_lung";
      if (nx > 0.66) return "right_lung";
      return "heart_tip";
    }
    if (ny <= 0.3) {
      if (nx < 0.32) return "left_kidney";
      if (nx > 0.68) return "right_kidney";
      return "colon";
    }
    if (nx < 0.3) return "spleen_pancreas";
    if (nx > 0.7) return "liver";
    return "stomach";
  };

  // Pass 2: Color, Coating, Moisture, 9-Zone Organ Stats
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

      const [h, s, v] = rgbToHsv(r, g, b);
      if (lum > 225 && s < 0.14) sheenCount++;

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
    }
  }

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
      const inMidline = Math.abs(x - midX) <= midBand && y > minY + boxH * 0.2 && y < maxY - boxH * 0.15;
      if (inMidline) midlineInteriorPx++;

      const centerL = luma[idx];
      const horizValley = Math.min(luma[y * targetW + (x - rad)], luma[y * targetW + (x + rad)]) - centerL;
      const vertValley = Math.min(luma[(y - rad) * targetW + x], luma[(y + rad) * targetW + x]) - centerL;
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
  const avgRough = (edgeRoughness(leftEdges) + edgeRoughness(rightEdges)) / 2;
  const scallopScore = Math.min(10, Number((avgRough * 2.2).toFixed(1)));
  const scallopLabel: TongueFeatures["edgeScalloping"]["label"] =
    scallopScore >= 5.5
      ? "Markedly Scalloped"
      : scallopScore >= 2.8
        ? "Mildly Scalloped"
        : "Smooth";

  // Shape / aspect ratio
  const aspectRatio = Number((boxW / boxH).toFixed(2));
  const shapeLabel: TongueFeatures["shape"]["label"] =
    aspectRatio < 0.66
      ? "Narrow / Thin (Vata tendency)"
      : aspectRatio > 0.92
        ? "Wide / Swollen (Kapha tendency)"
        : "Balanced Proportion";

  // Color & lighting
  const avgLum = sumLum / Math.max(1, maskCount);
  const lightingQuality: TongueFeatures["lightingQuality"] =
    avgLum < 72 ? "dim" : avgLum > 215 ? "overexposed" : "good";

  const meanR = bodyCount > 20 ? bodyR / bodyCount : 175;
  const meanG = bodyCount > 20 ? bodyG / bodyCount : 112;
  const meanB = bodyCount > 20 ? bodyB / bodyCount : 115;
  const [bodyH, bodyS, bodyV] = rgbToHsv(meanR, meanG, meanB);
  const rednessIdx = Math.min(
    100,
    Math.max(0, Math.round(((meanR - (meanG + meanB) * 0.5) / 110) * 100))
  );

  let bodyColorLabel: TongueFeatures["bodyColor"]["label"] = "Healthy Pink";
  if ((bodyH >= 285 && bodyH <= 338) || (meanB > meanG * 1.07 && bodyV < 0.62)) {
    bodyColorLabel = "Purplish / Dusky";
  } else if (bodyS < 0.24 || rednessIdx < 24) {
    bodyColorLabel = "Pale";
  } else if (rednessIdx >= 62 && bodyV < 0.64) {
    bodyColorLabel = "Deep Red";
  } else if (rednessIdx >= 48) {
    bodyColorLabel = "Red";
  }

  // Coating & GI-tract localization
  const coveragePct = Math.round((coatCount / Math.max(1, maskCount)) * 100);
  const thickness: TongueFeatures["coating"]["thickness"] =
    coveragePct < 12
      ? "Minimal / Clear"
      : coveragePct < 30
        ? "Thin"
        : coveragePct < 55
          ? "Moderate"
          : "Thick";

  let tint: TongueFeatures["coating"]["tint"] = "Clear";
  if (coveragePct >= 12) {
    if (coatYellowVotes > coatCount * 0.28) tint = "Yellowish";
    else if (coatGreyVotes > coatCount * 0.25) tint = "Grey-Brown";
    else tint = "White";
  }

  const rootCoatPct = Math.round(
    (zoneAccum.colon.coat / Math.max(1, zoneAccum.colon.count)) * 100
  );
  const midCoatPct = Math.round(
    (zoneAccum.stomach.coat / Math.max(1, zoneAccum.stomach.count)) * 100
  );
  let giLocation: TongueFeatures["coating"]["giLocation"] = "Clear GI";
  if (coveragePct >= 45) giLocation = "Widespread GI Ama";
  else if (rootCoatPct >= 28 && rootCoatPct > midCoatPct + 8)
    giLocation = "Lower GI (Colon / Large Intestine)";
  else if (midCoatPct >= 24) giLocation = "Upper / Middle GI (Stomach & Small Intestine)";
  else if (coveragePct >= 18) giLocation = "Lower GI (Colon / Large Intestine)";

  // Cracks & moisture
  const crackPixelPct = Number(((crackCount / Math.max(1, interiorCount)) * 100).toFixed(2));
  const crackScore = Math.min(10, Number((crackPixelPct * 2.4).toFixed(1)));
  const crackSeverity: TongueFeatures["cracks"]["severity"] =
    crackScore >= 5.0
      ? "Pronounced Cracks"
      : crackScore >= 2.0
        ? "Mild Fissures"
        : "None / Minimal";

  const sheenPct = Number(((sheenCount / Math.max(1, maskCount)) * 100).toFixed(2));
  const moistureLabel: TongueFeatures["moisture"]["label"] =
    sheenPct < 0.35
      ? "Dry (Ruksha)"
      : sheenPct > 3.2
        ? "Excess Moisture (Kleda)"
        : "Balanced (Snigdha)";

  const zoneMeta: Array<{
    id: ZoneKey;
    label: string;
    sanskrit: string;
    organs: string;
  }> = [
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
    const coatingPct = Math.round((acc.coat / c) * 100);
    const rednessScore = Math.round(acc.redness / c);
    const status: ZoneMetric["status"] =
      coatingPct >= 34 ? "coated" : rednessScore >= 48 ? "heat" : "balanced";
    return {
      ...zm,
      coatingPct,
      rednessScore,
      brightness: Math.round(acc.lum / c),
      status,
    };
  });

  const heartZone = zones.find((z) => z.id === "heart_tip");
  const redTipFlag = Boolean(
    heartZone && (heartZone.rednessScore >= 46 || heartZone.rednessScore > rednessIdx + 9)
  );

  // Build visual overlay buffers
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
          d[p] = Math.round(d[p] * 0.62 + 74 * 0.38);
          d[p + 1] = Math.round(d[p + 1] * 0.62 + 222 * 0.38);
          d[p + 2] = Math.round(d[p + 2] * 0.62 + 128 * 0.38);
        } else if (mode === "coating") {
          if (coatMask[idx]) {
            d[p] = Math.round(d[p] * 0.3 + 250 * 0.7);
            d[p + 1] = Math.round(d[p + 1] * 0.3 + 204 * 0.7);
            d[p + 2] = Math.round(d[p + 2] * 0.3 + 21 * 0.7);
          }
        } else if (mode === "cracks") {
          if (crackMask[idx]) {
            d[p] = 244;
            d[p + 1] = 63;
            d[p + 2] = 94;
          }
        } else if (mode === "zones") {
          const ny = (y - minY) / boxH;
          const nx = (x - minX) / boxW;
          const z = classifyOrganZone(nx, ny);
          let tintRgb: [number, number, number] = [52, 211, 153]; // stomach
          if (z === "heart_tip") tintRgb = [244, 114, 182];
          else if (z === "left_lung" || z === "right_lung") tintRgb = [56, 189, 248];
          else if (z === "liver" || z === "spleen_pancreas") tintRgb = [251, 191, 36];
          else if (z === "colon") tintRgb = [167, 139, 250];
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
      timestamp: new Date().toISOString(),
      source,
      imageWidth: targetW,
      imageHeight: targetH,
      maskPixelCount: maskCount,
      lightingQuality,
      meanLuminance: Math.round(avgLum),
      bodyColor: {
        label: bodyColorLabel,
        hex: rgbToHex(meanR, meanG, meanB),
        hueDeg: Math.round(bodyH),
        saturationPct: Math.round(bodyS * 100),
        rednessIndex: rednessIdx,
      },
      coating: {
        coveragePct,
        thickness,
        tint,
        giLocation,
      },
      cracks: {
        score: crackScore,
        severity: crackSeverity,
        crackPixelPct,
        midlineSpineCrack,
      },
      moisture: {
        label: moistureLabel,
        sheenPct,
      },
      edgeScalloping: {
        score: scallopScore,
        label: scallopLabel,
      },
      shape: {
        aspectRatio,
        label: shapeLabel,
      },
      redTipFlag,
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

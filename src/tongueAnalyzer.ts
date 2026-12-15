export type OverlayMode = "original" | "zones" | "coating" | "cracks" | "mask";

export interface ZoneMetric {
  id: "tip" | "center" | "left" | "right" | "root";
  label: string;
  sanskrit: string;
  organs: string;
  coatingPct: number;
  rednessScore: number; // 0..100
  brightness: number; // 0..100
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
  };
  cracks: {
    score: number; // 0..10
    severity: "None / Minimal" | "Mild Fissures" | "Pronounced Cracks";
    crackPixelPct: number;
  };
  moisture: {
    label: "Dry (Ruksha)" | "Balanced (Snigdha)" | "Excess Moisture (Kleda)";
    sheenPct: number;
  };
  edgeScalloping: {
    score: number; // 0..10
    label: "Smooth" | "Mildly Scalloped" | "Markedly Scalloped";
  };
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
 * On-device tongue perception pipeline:
 * 1. Isolates tongue region inside the central anatomical guide using HSV/color heuristics.
 * 2. Extracts body color, coating (Ama) coverage & tint, fissure/crack valleys, sheen/moisture,
 *    edge irregularity, and 5-zone Ayurvedic organ-region metrics.
 * 3. Renders diagnostic overlays for transparent review.
 */
export function analyzeTongueImage(
  sourceCanvas: HTMLCanvasElement,
  source: "webcam" | "upload"
): TongueAnalysisResult {
  // Standardize working resolution for fast, deterministic CV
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

  // Anatomical tongue guide ellipse (centered slightly lower for protruded tongue)
  const cx = targetW * 0.5;
  const cy = targetH * 0.54;
  const rx = targetW * 0.27;
  const ry = targetH * 0.36;

  // Pass 1: Compute luminance + initial tongue tissue mask inside guide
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
      // Slightly tapered bottom for natural tongue silhouette
      const taper = dy > 0 ? 1 + dy * 0.25 : 1;
      const inGuide = (dx * taper) * (dx * taper) + dy * dy <= 1.0;
      if (!inGuide) continue;

      const [h, s, v] = rgbToHsv(r, g, b);
      // Exclude deep dark oral cavity shadows & pure background greens/blues
      const isDarkShadow = v < 0.18 || lum < 40;
      const isTongueHue = h <= 58 || h >= 305 || s < 0.26; // pink/red/yellowish/white-coated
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

  // Fallback if lighting/angle caused very small mask: use inner guide core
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

  // Pass 2: Extract color, coating (Ama), sheen/moisture, and 5-zone statistics
  let sumLum = 0;
  let bodyR = 0;
  let bodyG = 0;
  let bodyB = 0;
  let bodyCount = 0;

  let coatCount = 0;
  let coatYellowVotes = 0;
  let coatGreyVotes = 0;
  let sheenCount = 0;

  type ZoneKey = ZoneMetric["id"];
  const zoneAccum: Record<
    ZoneKey,
    { count: number; coat: number; redness: number; lum: number }
  > = {
    tip: { count: 0, coat: 0, redness: 0, lum: 0 },
    center: { count: 0, coat: 0, redness: 0, lum: 0 },
    left: { count: 0, coat: 0, redness: 0, lum: 0 },
    right: { count: 0, coat: 0, redness: 0, lum: 0 },
    root: { count: 0, coat: 0, redness: 0, lum: 0 },
  };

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
      // Specular moisture highlight (bright, very low saturation)
      if (lum > 225 && s < 0.14) {
        sheenCount++;
      }

      // Coating detection: lower redness relative to green/blue, higher whiteness or yellow/grey tint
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

      // Map normalized coordinates inside tongue bounding box to 5 Ayurvedic zones
      // Note: in a protruded tongue photo, bottom = Tip (Agra), top = Root (Moola)
      const ny = (y - minY) / boxH; // 0 = root (top), 1 = tip (bottom)
      const nx = (x - minX) / boxW; // 0 = viewer left, 1 = viewer right
      let z: ZoneKey = "center";
      if (ny >= 0.72) z = "tip";
      else if (ny <= 0.28) z = "root";
      else if (nx < 0.27) z = "left";
      else if (nx > 0.73) z = "right";
      else z = "center";

      const acc = zoneAccum[z];
      acc.count++;
      if (isCoated) acc.coat++;
      acc.redness += Math.max(0, rednessGap * 100);
      acc.lum += (lum / 255) * 100;
    }
  }

  // Pass 3: Local dark-valley crack/fissure detection inside interior of tongue mask
  let crackCount = 0;
  let interiorCount = 0;
  const rad = 3;
  for (let y = minY + rad; y <= maxY - rad; y++) {
    for (let x = minX + rad; x <= maxX - rad; x++) {
      const idx = y * targetW + x;
      if (!mask[idx]) continue;
      // Only inspect interior pixels (skip outer border so shadow edges aren't counted as cracks)
      if (
        !mask[(y - rad) * targetW + x] ||
        !mask[(y + rad) * targetW + x] ||
        !mask[y * targetW + (x - rad)] ||
        !mask[y * targetW + (x + rad)]
      ) {
        continue;
      }
      interiorCount++;

      const centerL = luma[idx];
      const leftL = luma[y * targetW + (x - rad)];
      const rightL = luma[y * targetW + (x + rad)];
      const topL = luma[(y - rad) * targetW + x];
      const botL = luma[(y + rad) * targetW + x];

      // Dark linear valley either horizontally or vertically
      const horizValley = Math.min(leftL, rightL) - centerL;
      const vertValley = Math.min(topL, botL) - centerL;
      if (horizValley > 14 || vertValley > 14) {
        crackMask[idx] = 1;
        crackCount++;
      }
    }
  }

  // Pass 4: Edge scalloping / lateral contour undulation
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

  // Aggregate body color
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

  // Aggregate coating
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

  // Aggregate cracks
  const crackPixelPct = Number(((crackCount / Math.max(1, interiorCount)) * 100).toFixed(2));
  const crackScore = Math.min(10, Number((crackPixelPct * 2.4).toFixed(1)));
  const crackSeverity: TongueFeatures["cracks"]["severity"] =
    crackScore >= 5.0
      ? "Pronounced Cracks"
      : crackScore >= 2.0
        ? "Mild Fissures"
        : "None / Minimal";

  // Aggregate moisture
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
    { id: "tip", label: "Tip", sanskrit: "Agra", organs: "Heart & Lungs (Prana)" },
    { id: "center", label: "Center", sanskrit: "Madhya", organs: "Stomach & Agni" },
    { id: "left", label: "Left Margin", sanskrit: "Vama Parshva", organs: "Liver / Spleen" },
    { id: "right", label: "Right Margin", sanskrit: "Dakshina Parshva", organs: "Gallbladder / Liver" },
    { id: "root", label: "Root / Back", sanskrit: "Moola", organs: "Colon & Kidneys (Apana)" },
  ];

  const zones: ZoneMetric[] = zoneMeta.map((zm) => {
    const acc = zoneAccum[zm.id];
    const c = Math.max(1, acc.count);
    return {
      ...zm,
      coatingPct: Math.round((acc.coat / c) * 100),
      rednessScore: Math.round(acc.redness / c),
      brightness: Math.round(acc.lum / c),
    };
  });

  // Build visual overlay ImageData buffers
  const makeOverlay = (mode: OverlayMode): ImageData => {
    const out = new ImageData(new Uint8ClampedArray(data), targetW, targetH);
    const d = out.data;

    if (mode === "original") return out;

    for (let y = 0; y < targetH; y++) {
      for (let x = 0; x < targetW; x++) {
        const idx = y * targetW + x;
        const p = idx * 4;
        const inMask = mask[idx] === 1;

        if (!inMask) {
          // Dim background outside segmented tongue
          d[p] = Math.round(d[p] * 0.28);
          d[p + 1] = Math.round(d[p + 1] * 0.32);
          d[p + 2] = Math.round(d[p + 2] * 0.3);
          continue;
        }

        if (mode === "mask") {
          d[p] = Math.round(d[p] * 0.65 + 79 * 0.35);
          d[p + 1] = Math.round(d[p + 1] * 0.65 + 209 * 0.35);
          d[p + 2] = Math.round(d[p + 2] * 0.65 + 165 * 0.35);
        } else if (mode === "coating") {
          if (coatMask[idx]) {
            d[p] = Math.round(d[p] * 0.35 + 245 * 0.65);
            d[p + 1] = Math.round(d[p + 1] * 0.35 + 196 * 0.65);
            d[p + 2] = Math.round(d[p + 2] * 0.35 + 81 * 0.65);
          }
        } else if (mode === "cracks") {
          if (crackMask[idx]) {
            d[p] = 248;
            d[p + 1] = 104;
            d[p + 2] = 104;
          }
        } else if (mode === "zones") {
          const ny = (y - minY) / boxH;
          const nx = (x - minX) / boxW;
          let tintRgb: [number, number, number] = [79, 209, 165]; // center
          if (ny >= 0.72) tintRgb = [235, 118, 118]; // tip (Heart/Lungs)
          else if (ny <= 0.28) tintRgb = [132, 168, 240]; // root (Colon/Kidneys)
          else if (nx < 0.27 || nx > 0.73) tintRgb = [217, 185, 120]; // sides (Liver/GB)

          d[p] = Math.round(d[p] * 0.68 + tintRgb[0] * 0.32);
          d[p + 1] = Math.round(d[p + 1] * 0.68 + tintRgb[1] * 0.32);
          d[p + 2] = Math.round(d[p + 2] * 0.68 + tintRgb[2] * 0.32);
        }
      }
    }
    return out;
  };

  const overlays: Record<OverlayMode, ImageData> = {
    original: makeOverlay("original"),
    zones: makeOverlay("zones"),
    coating: makeOverlay("coating"),
    cracks: makeOverlay("cracks"),
    mask: makeOverlay("mask"),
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
      },
      cracks: {
        score: crackScore,
        severity: crackSeverity,
        crackPixelPct,
      },
      moisture: {
        label: moistureLabel,
        sheenPct,
      },
      edgeScalloping: {
        score: scallopScore,
        label: scallopLabel,
      },
      zones,
    },
    overlays,
    width: targetW,
    height: targetH,
  };
}

# Mahakashay Van — Digital Wellness Centre: Complete Engineering & Research Handoff

**Date:** December 16, 2026  
**Project:** Mahakashay Van (Digital Ayurvedic Forest) — Digital Wellness Centre Module  
**Local Repository:** `/Users/heartmath/Documents/HRV_Demo`  
**GitHub Repository:** `https://github.com/soulofkabir/mahakashay-wellness-demo`  
**Live HTTPS Demo (GitHub Pages):** `https://soulofkabir.github.io/mahakashay-wellness-demo/`  

---

## 1. Executive Summary & Goal

This prototype implements the **Digital Wellness Centre** module intended for integration into **Mahakashay Van** (the Digital Ayurvedic Forest based on the *Charaka Samhita*'s 50 Mahakashayas, starting with the 5 pilot groves: *Jivaniya*, *Dipaniya*, *Medhya*, *Balya*, and *Brmhaniya*).

The web app combines two contactless, browser-only wellness assessments in one unified interface with strict mutual camera exclusion (only one scanner accesses the webcam at a time):
1. **Prana & Pulse (Facial HRV Scanner):** Contactless camera-based remote photoplethysmography (rPPG) producing live BPM, BVP waveform, Poincaré scatter plot, and a **Kubios-style HRV parameter suite** (PNS Index, SNS Index, Mean RR, SDNN, RMSSD, Poincaré SD1/SD2, Baevsky Stress Index, Respiration Rate, LF/HF Power, LF/HF n.u. %, and LF/HF Ratio).
2. **Jihva Pariksha (Ayurvedic Tongue Scanner):** On-device Canvas computer vision extracting classical Ayurvedic tongue features across a **9-organ Ayurvedic tongue map**, paired with a decoupled, auditable **Ayurvedic Rules Engine** (`src/ayurvedaRubric.ts`) designed so an Ayurvedic veteran/researcher can directly calibrate thresholds, organ-zone interpretations, and report copy.

Everything runs **100% client-side in the browser** (zero servers, zero API keys, no video or images leave the user's device), making it free to host over HTTPS via GitHub Pages or Vercel.

---

## 2. Deep Research Findings & SDK/API Evaluation

### 2.1 Facial Scanning HRV (rPPG) Platforms Evaluated

| Platform / SDK | Stack & Deployment | HRV Support | Cost & License | Verdict & Notes |
| :--- | :--- | :--- | :--- | :--- |
| **`@elata-biosciences/rppg-web`** *(Chosen for Demo)* | TypeScript + Rust WebAssembly, 100% in-browser, optional MediaPipe FaceMesh multi-ROI | Live BPM, `hrv_rmssd`, `respiration_rate`, BVP trace snapshot, confidence/signal quality | **Free / MIT License** | Best zero-cost browser-native SDK; bundles to ~58 kB gzipped WASM. Extended with our custom `src/hrvAnalytics.ts` for full Kubios-style metrics. |
| **`open-rppg`** (`KegangWangCCNU/open-rppg`) | Python (JAX), real-time webcam or offline video | Full HRV dict (`sdnn`, `rmssd`, `pnn50`, `ibi`, `LF/HF`, `breathingrate`, SQI, raw BVP) | Free / open-source code (verify per-model weight licenses) | Strongest free Python/server deep-learning rPPG option (FacePhys / PhysMamba) if moving to a backend or desktop kiosk later. |
| **VitalLens** (`vitallens` / `vitallens.js`) | REST API + MIT Python, JS, iOS, Android SDKs | SDNN, RMSSD, LF/HF on VitalLens 2.0 (10.18 ms SDNN MAE) | Free tier (\$0/mo, 20K frames) has **HR/RR only**; HRV starts at **\$19/mo** (400 scans) or **\$39 prepaid** | Best low-cost upgrade path if production clinical-grade mobile/web HRV accuracy is needed without training models. Local API-free mode (`pos`/`chrom`) is pulse-only. |
| **Presage SmartSpectra SDK** | On-device iOS (Swift), Android (Kotlin), Node/Electron, C++ | Pulse waveform, HRV, breathing rate, facial action units | Free no-card developer trial; production is volume-priced | Earned FDA 510(k) clearance (July 2026) for HR & breathing rate—free for hospitals/clinics/educators, commercial pricing for general wellness apps. |
| **`pyVHR`** (`phuselab/pyVHR`) | Python (CPU / CUDA GPU) | BVP + HRV across classical & deep methods | Free / **GPL-3.0** | Copyleft GPL-3.0 restricts proprietary closed-source distribution; research-focused. |
| **Binah.ai / Shen.AI** | Enterprise SDKs (iOS, Android, Flutter, RN, Web) | Full HR, HRV, BP, RR (Shen.AI CE-certified rPPG + rBCG) | Enterprise B2B licensing only (no free tier) | Overkill/cost-prohibitive for MVP/pilot phase. |

### 2.2 Tongue Scanner (Jihva Pariksha) APIs & Open-Source Stacks Evaluated

**Market Reality:** There is **no free, turnkey, production-ready Ayurvedic Tongue Scanner API/SDK**. Commercial cloud tongue APIs (e.g., MaiJing Health on Alibaba Cloud Marketplace) are paid, enterprise-only, and hardcoded to Traditional Chinese Medicine (TCM) syndromes rather than Ayurvedic *Dosha*/*Ama* theory.

Because the project has an **Ayurveda researcher/veteran** to define what features matter and how reports are authored, a **decoupled 2-layer architecture** (Open-Source Perception CV + Veteran-Designed Interpretive Layer) is superior to a black-box TCM API.

| Project / Resource | Capabilities | Stack | License | Role / Upgrade Path |
| :--- | :--- | :--- | :--- | :--- |
| **Custom On-Device Canvas CV** *(Chosen for Demo)* | Segmentation inside guide, body color (HSV/hex/redness), Ama coating % + tint + GI site, fissures + midline spine crack, moisture/sheen, edge scalloping, shape ratio, 9-organ map, 5 visual overlays | Browser HTML5 Canvas + TypeScript (`src/tongueAnalyzer.ts`) | Project-owned | Zero-latency, zero-server demo for Anil & veteran calibration. Sensitive to poor lighting; ideal Phase 1 perception layer. |
| **`HealthLingue`** (`shubhxtech/HealthLingue`) | FastAPI REST API (`POST /analyze_tongue`) — white coating %, cracks, edge jaggedness, redness, papillae + Gemini summary | Python, FastAPI, Roboflow, Meta SAM, OpenCV, Gemini API | Open-source | Strongest Phase 2 backend reference if deploying a Python GPU/cloud API. |
| **`TongueSAM`** (`cshan-github/TongueSAM`) | Zero-shot tongue segmentation (YOLOX prompt generator + SAM) with pre-trained weights + `TongueSet3` (1,000 images) | PyTorch | Open-source research | Best Phase 2 upgrade for lighting-robust tongue isolation before color/coating extraction. |
| **`Jihwa`** (`Bhoomika-082003/jihwa-ayurvedic-wellness-app`) | Ayurvedic *Jihva Pariksha* Flutter app separating YOLO11n perception (TFLite, 20 classes) from rules-based Dosha mapping | Flutter/Dart + Ultralytics YOLO11n | **MIT** | Great architectural reference for Ayurvedic rules separation (baseline mAP@50 is 0.293). |
| **`TongueDiagnosis`** (`TonguePicture-SKaRD/TongueDiagnosis`) | YOLOv5 → SAM → ResNet50 (4D features: body color, coating color, thickness, greasiness) → Ollama DeepSeek LLM | Python + Web/Electron | **AGPL-3.0** | Note AGPL-3.0 copyleft requires open-sourcing server code if hosted as SaaS. |
| **Open Datasets** | **TMC-Tongue (Gao, 2026)** on Dryad (6,719 color-calibrated, expert-annotated images, 20 classes); **Roboflow Universe** (`tongue` 2,361+ images, CC BY 4.0) | Dryad / Roboflow | CC BY 4.0 / Open | Use for fine-tuning custom classifiers or validating CV accuracy. |

---

## 3. Architecture & File Map (`/Users/heartmath/Documents/HRV_Demo`)

```
HRV_Demo/
├── .github/workflows/deploy.yml   # Auto-builds and deploys dist/ to GitHub Pages on push to main
├── .gitignore
├── HANDOFF.md                     # This complete handoff document
├── README.md                      # Quickstart & deployment notes
├── index.html                     # Unified 2-tab glassmorphism UI + Kubios gauges + 9-zone Tongue SVG
├── package.json                   # Vite 6, TypeScript 5.7, @elata-biosciences/rppg-web
├── package-lock.json              # Lockfile required by `npm ci` in GitHub Actions
├── tsconfig.json
├── vite.config.ts                 # `base: "./"` for GitHub Pages subpath & Vercel compatibility
└── src/
    ├── vite-env.d.ts              # Vite `?url` import types
    ├── style.css                  # Finalized Sage botanical light theme (#2E4D3D, #527F5B, #A3C9A8, #DCEAD9, #F7F7F2)
    ├── main.ts                    # App controller, tab switcher with strict mutual camera exclusion
    ├── hrvAnalytics.ts            # Kubios-style HRV engine (RR peak detection, SDNN, RMSSD, SD1/SD2, Baevsky SI, LF/HF DFT, PNS/SNS)
    ├── tongueAnalyzer.ts          # On-device Canvas CV (9-organ zones, Ama coating, cracks, midline spine fissure, moisture, scalloping, shape)
    └── ayurvedaRubric.ts          # Auditable, veteran-editable Ayurvedic Dosha/Ama rules & Mahakashay Van grove mapper
```

### Key Technical Decisions
- **Vite WASM Loading:** Uses explicit `?url` imports (`@elata-biosciences/rppg-web/pkg/rppg_wasm.js?url` and `rppg_wasm_bg.wasm?url`) passed to `createRppgSession({ wasmJsUrl, wasmBinaryUrl })` so Vite bundles the WASM binary cleanly with zero `/public` dynamic-import failures.
- **Strict Camera Mutual Exclusion:** Switching between **Prana & Pulse (HRV)** and **Jihva Pariksha (Tongue)** automatically stops the active `MediaStream` tracks and disposes the Elata `RppgSession` before the other tab can open the camera.
- **Kubios-Style HRV Calculations (`src/hrvAnalytics.ts`):**
  - Accumulates continuous BVP trace frames (`BvpAccumulator`), detrends and smooths, detects systolic peaks with parabolic sub-frame interpolation, and filters ectopic intervals (>24% deviation from rolling median RR).
  - Computes: **Mean RR**, **SDNN**, **RMSSD** (blended with Elata's `hrv_rmssd`), **Poincaré SD1** ($\text{RMSSD}/\sqrt{2}$), **Poincaré SD2** ($\sqrt{2\cdot\text{SDNN}^2 - \text{SD1}^2}$), **Baevsky Stress Index** ($\sqrt{\text{AMo}/(2\cdot\text{Mo}\cdot\text{MxDMn})}$), **LF (0.04–0.15 Hz)** & **HF (0.15–0.40 Hz)** power via 4 Hz Hann-windowed DFT, **LF/HF (n.u. %)**, **LF/HF ratio**, and **PNS / SNS composite z-score indices**.
  - *Important Accuracy Note:* Camera rPPG at 30 fps is an approximation compared to chest-strap ECG or contact PPG (like HeartMath Inner Balance). LF/HF spectral metrics need at least 20–60 seconds of steady, low-motion capture.
- **Classical 9-Organ Jihva Pariksha (`src/tongueAnalyzer.ts` & `src/ayurvedaRubric.ts`):**
  - Maps the segmented tongue into 9 classical regions: **Heart & Thyroid (Agra Tip)**, **Left/Right Lungs**, **Stomach & Small Intestine (Madhya)**, **Spleen & Pancreas (Left Margin)**, **Liver & Gallbladder (Right Margin)**, **Colon (Moola Root)**, and **Left/Right Kidneys**.
  - Detects **Red Tip (Sadhaka Pitta)**, **Central Midline Spine Fissure**, **GI-Tract Ama Localization** (Upper/Mid vs. Lower Colon vs. Widespread), **Tongue Shape Aspect Ratio** (Narrow/Vata vs. Wide/Kapha), **Moisture/Sheen**, and **Lateral Edge Scalloping (Teeth Marks / Mandagni)**.
  - Drives an interactive **SVG Tongue Organ Chart** that illuminates balanced (emerald), coated/Ama (marigold), and heat/redness (coral) zones dynamically.

---

## 4. Customizing for the Ayurveda Veteran

All clinical/wellness interpretive logic lives in **`src/ayurvedaRubric.ts`** — completely isolated from the camera and CV code. To calibrate the reports:
1. Open `src/ayurvedaRubric.ts` and adjust thresholds (e.g., `coveragePct >= 45`, `cracks.score >= 4.5`), Dosha point weights, rule descriptions, daily practices, and Mahakashay Van grove mappings.
2. Every scan exposes the exact **Raw Perception CV JSON** in the UI and via **Download JSON** (and **Export Combined JSON** once both HRV and Tongue scans are run). This JSON can be fed directly into a Gemini Vision / LLM prompt or backend report generator in Phase 2.

---

## 5. Local Development & Redeployment

```bash
cd /Users/heartmath/Documents/HRV_Demo
npm install
npm run dev      # Opens locally at http://localhost:5173/
npm run build    # Verifies TypeScript & production dist/ build
```

To publish any future edits to the live GitHub Pages site (`https://soulofkabir.github.io/mahakashay-wellness-demo/`):
```bash
cd /Users/heartmath/Documents/HRV_Demo
git add -A
git commit -m "Describe your update"
git push
```
GitHub Actions (`.github/workflows/deploy.yml`) automatically rebuilds and redeploys within ~1 minute.

---

## 6. Recommended Next Steps for the Main Digital Forest Gemini Account

1. **Integrate into Mahakashay Van `web-prototype/`:** Embed this Digital Wellness Centre as a station/pavilion inside the Digital Forest (e.g., launching from the *Wellness Pavilion* or *Sit & Meditate* area) and route users directly to their recommended pilot grove (*Jivaniya*, *Dipaniya*, *Medhya*, *Balya*, or *Brmhaniya*) based on their combined HRV + Jihva results.
2. **Upgrade Tongue Perception (Phase 2):** Replace or augment the heuristic Canvas mask in `src/tongueAnalyzer.ts` with a multimodal Vision LLM (e.g., Gemini API with structured JSON output guided by the Ayurveda veteran's rubric) or a lightweight ONNX/TF.js tongue segmentation model (`TongueSAM` / YOLO11n-seg) for lighting-invariant accuracy across skin tones and phone cameras.
3. **HRV Calibration & Benchmarking:** Compare 60-second rPPG exports against the HeartMath Inner Balance Coherence Plus BLE sensor to calibrate the PNS/SNS and RMSSD offsets for your target lighting setup; evaluate upgrading to **VitalLens 2.0** (\$19/mo) if higher clinical precision is required for public launch.
4. **Add Voice & Spatial Audio Guidance:** Connect the 5s/5s Prana Coherence Pacer in the HRV tab to Mahakashay Van's existing Web Audio API HRTF spatial audio and ElevenLabs voice guide.

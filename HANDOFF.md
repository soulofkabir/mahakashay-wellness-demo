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

## 6. Locked Architecture & Product Decisions (December 16, 2026)

Production infrastructure for **Mahakashay Van** is locked to **Vercel** (frontend + serverless API routes) and **Supabase (Paid Plans)** (Postgres, Auth, RLS, Storage). Below are the five collective decisions locked for handoff:

### Decision 1 — Facial HRV (rPPG) Engine & Data Ownership
- **Demo / Temporary Phase:** Stay on **Option A (`@elata-biosciences/rppg-web` MIT WASM)** — validated, working cleanly in browser at \$0 cost.
- **Production Phase:** Adopt **Option B (`vitallens.js` + VitalLens 2.0 API via a Vercel serverless proxy)** for high-accuracy HRV (10.18 ms SDNN MAE; SDNN, RMSSD, LF/HF + waveforms).
  - **Budget Plan:** Start with the **\$39 prepaid pack** (250K frames / ~500 scans) → scale to **\$399 prepaid** → transition to **\$199/mo Business** (4M frames / ~8,000 scans) as traffic grows; apply for educational/research discounts where eligible.
  - **Mandatory Pre-Production Legal Check (Data Sovereignty):** VitalLens processes 40×40px cropped frames ephemerally in RAM ("Process and Delete", never writes video or vitals to disk), **however** VitalLens standard ToS Sections **7.1.2 & 10.4.2** require deleting stored *"Resulting Data"* if Rouast Labs terminates API access. **Action item before scaling:** Email `vitallens@rouast.com` to request a written Custom Plan carve-out confirming Mahakashay Van retains unconditional ownership of historical user HRV records in Supabase even if the API subscription ends (have legal counsel review the DPA).
- **Fallback Plan:** Keep **Option C (Self-Hosted `open-rppg` Python/JAX microservice)** on record as the fallback if Rouast Labs declines the data-ownership carve-out or if high volume makes self-hosting cheaper—**noting** that `open-rppg` pretrained weights (e.g., `FacePhys`) carry separate academic licenses and must be audited for commercial SaaS compliance before use.
- **Ruled Out for Now (Kept on Record):** **Option D** (HeartMath Inner Balance Coherence Plus BLE sensor mode / hardware benchmarking).

### Decision 2 — Tongue Scanner (*Jihva Pariksha*) Perception Engine
- **Demo & Offline Fallback:** Keep **Option A** (on-device Canvas CV in `src/tongueAnalyzer.ts`).
- **Production Phase:** Adopt **Option D (Hybrid)**:
  1. **On-Device Pre-Flight & Privacy Crop:** Browser guides tongue alignment, checks brightness/sharpness/glare before calling the API, and crops tightly to the mouth/tongue (so full face never leaves the device).
  2. **Vercel Serverless → Paid Gemini Vision API (Structured JSON Output):** Extracts the Ayurveda veteran's exact visual checklist (body color, Ama coating thickness/tint/GI location, fissures/midline spine crack, edge scalloping, moisture, 9-organ zone observations). Fits Vercel + Supabase natively with zero GPU servers; paid Gemini API does not train on submitted images.
  3. **Deterministic Scoring:** Feeds structured JSON into `ayurvedaRubric.ts` before storing results in Supabase.
  4. **Ephemeral Image Retention (Default):** Discard the cropped tongue photo immediately after JSON extraction; offer an *optional* user opt-in to save private snapshots in Supabase Storage for visual "before vs. after" tracking.

### Decision 3 — Ayurveda Veteran Rubric & Report Authoring
- **Report Style (Grounded Hybrid):** The veteran's deterministic rubric (`ayurvedaRubric.ts`) locks the exact Dosha scores, Ama level, organ flags, and recommended Mahakashay Van grove first; Gemini then writes a warm, personalized reflection strictly constrained to those approved facts and practices (no invented diagnoses, herbs, or dosages).
- **Combined Mind–Body Synthesis:** Display individual HRV and *Jihva Pariksha* results, plus generate a **unified HRV + Tongue synthesis** when both scans are completed in a session.
- **Veteran Authoring Workflow:**
  - **Phase 1 (Launch):** Veteran edits a structured rubric/sheet, version-controlled in the repo (`src/ayurvedaRubric.ts`).
  - **Phase 2 (Scale):** Migrate rubric rules and copy to **Supabase** tables with a password-protected admin view so the veteran can update thresholds and wording without code deployments.

### Decision 4 — Mahakashay Van Forest Integration (Groves, Audio & Flow)
- **Entry & Navigation:** **Guided Arrival Check-In** at the Forest Gate inviting visitors to take a 1–2 minute *Prana & Jihva Check-In* to receive a personalized trail to their recommended pilot grove (*Jivaniya*, *Dipaniya*, *Medhya*, *Balya*, or *Brmhaniya*), with a clear **"Skip & Explore Forest"** button and a permanent **Digital Wellness Centre Pavilion** inside the forest.
- **Before-and-After Biofeedback Loop:** Prompt visitors for an optional **Post-Tour HRV Re-Scan (60s)** once their grove tour finishes so they can compare their **Before vs. After** HRV/PNS/coherence reports side-by-side (saved in Supabase).
- **Audio & Prana Pacer:** Upgrade the 5s inhale / 5s exhale pacer with toggleable **spatial forest soundscapes, gentle chime cues, and warm voice guidance** (muted/opt-in by default).

### Decision 5 — Privacy, Access Control, Security & Wellness Positioning
- **Disclaimers & Privacy Policy:** Display clear wellness disclaimer and biometric privacy/consent notice upfront before camera access. **UI choice:** Do **not** include a self-serve "Delete account & data" button in the user UI *(compliance note: if serving EU/India users under GDPR/DPDP or per VitalLens ToS §7.1.1, handle any legally mandated deletion requests manually via support email / admin workflow)*.
- **Access Control & VIP Guest Mode:** Require **Supabase Auth login** for general public visitors (protecting paid VitalLens & Gemini API credits). Provide a **Guest Mode exclusively for Admins, Owners, and VIP demo passes** (e.g., admin toggle or single-use VIP/demo invite link) so owners/admins can let a VIP enter without logging in or run a live demo cleanly.
- **Strict Non-Medical Positioning:** Frame all HRV and *Jihva Pariksha* outputs strictly as **general wellness, relaxation, and traditional Ayurvedic educational guidance**—never medical diagnosis or treatment (aligned with VitalLens ToS §2.5 and avoiding FDA/CDSCO medical-device classification).
- **Security & Secret Hygiene:** Store `VITALLENS_API_KEY` and `GEMINI_API_KEY` strictly in **Vercel Server Environment Variables** (never in client JS), and enforce **Supabase Row-Level Security (RLS)** on all tables (`hrv_scans`, `tongue_scans`, `wellness_sessions`, `ayurveda_rubric`).

---

## 7. Next Action Checklist for the Main Digital Forest Gemini Account

1. **Email Rouast Labs (`vitallens@rouast.com`)** to confirm educational/research discount eligibility and request a written carve-out on ToS §7.1.2 for historical user HRV records stored in Supabase.
2. **Create Vercel API Routes** (`/api/hrv-proxy` for `vitallens.js`, `/api/tongue-analyze` for Gemini Vision structured JSON + grounded narrative synthesis) with Supabase Auth verification and Admin/VIP Guest Pass token support.
3. **Design Supabase Schema + RLS** (`wellness_sessions` linking pre-tour and post-tour `hrv_scans` + `tongue_scans`, `vip_guest_passes`, and Phase 2 `ayurveda_rubric`).
4. **Embed into Mahakashay Van** using the finalized **Sage** palette (`#2E4D3D`, `#527F5B`, `#A3C9A8`, `#DCEAD9`, `#F7F7F2`), Guided Arrival Check-In, Post-Tour Before/After comparison screen, and toggleable Web Audio / voice Prana pacer.

---

## 8. QR³ Camera-Based Tongue Analysis Integration (Anil & Dr. Sangeeta, v1.0)

Incorporated from `QR3_Camera_Tongue_Analysis_Guidelines.md` (QR³ *Bio-Energetic Evaluation through Tongue Analysis*, v1.0):

### Live in the Demo (`/Users/heartmath/Documents/HRV_Demo`)
- **Pre-Capture Context & Safety Check:** Optional fields for Participant/Session ID, last food/tea/coffee timing, tongue brushing/scraping, hydration (*"unknown stays unknown"*), plus oral red-flag symptom check (persistent sore, non-healing patch, bleeding, lump, pain, swallowing difficulty → triggers **Professional Review Recommended** banner).
- **2-View Capture Flow:** Supports **View 1 (Frontal, mouth height)** and optional **View 2 (Downward-Angled, clarifies coating)** via webcam (auto un-mirrored so left/right stay participant-relative) or photo upload.
- **Capture Quality Gate:** Returns `usable`, `usable_with_limitations`, or `retake_required` with specific reasons and corrective retake prompts (checking framing, luminance, glare, Laplacian sharpness, and posterior/root visibility).
- **6 Participant-Relative Regions + 5 Ordered Visual Layers:** Evaluates visibility (`visible` / `partly_visible` / `not_visible`) across Tip, Anterior Third, Central Body, Left Margin, Right Margin, and Posterior/Root, and outputs the 5 ordered QR³ layers (*Body color*, *Shape and apparent tone*, *Coating*, *Apparent moisture*, *Sheen and surface clarity*) with status (`observed` / `checked_not_seen` / `not_assessable`), confidence, source view, and limiting artifacts.
- **Mahakashay Van Grove Suggestion + Practitioner Candidate Associations:** Displays the **Mahakashay Van pilot grove suggestion** prominently alongside the descriptive appearance summary, while keeping all **12 QR³ Section 5 candidate traditional associations** (`mappingVersion: "QR³ v1.0"`) in a dedicated practitioner-reviewable section without automated diagnoses or uncalibrated 0–10 energetic scores.

### Production Spec (Vercel + Supabase + Gemini Vision)
- **Gemini Vision Structured JSON Schema:** Enforce the exact QR³ 5-layer + 6-region + artifact schema in `/api/tongue-analyze` so lighting, texture, luster vs. glare, red dots, and discrete patches are assessed accurately.
- **Baseline vs. Follow-Up Comparison (QR³ Section 4):** Store matched baseline and follow-up sessions in Supabase, display side-by-side full unedited photos, grade pair comparability **A** (comparable) / **B** (interpretable with reservations) / **C** (limited) / **D** (not interpretable), and record plain-language per-feature change (`less dense`, `more pronounced`, `unchanged`, `newly observed` only if visible at baseline, `not assessable`).
- **Practitioner Review Workflow:** Allow Dr. Sangeeta / Anil to review candidate hypotheses and assign QR³'s 6 paired response categories (*clear positive*, *subtle vitality-level improvement*, *partial/mixed*, *stable unresolved*, *potential deterioration*, *indeterminate*) plus any calibrated practitioner-assigned scores.

---

## 9. RRH 35-Case Bio-Energetic Client Report Framework (Dr. Sangeeta Nehra & Dr. Anil Sinha)

Extracted from the 35 matched Before–After client reports (`RRH-001`–`RRH-061`), 8-slide comparative presentation, and Practice-vs-Change analytical matrix:

- **7 `/10` Observational Bio-Energetic Coherence Scores (`src/ayurvedaRubric.ts`):**
  1. **Vital Energy / Prāṇa Śakti** (`/10`)
  2. **Digestive Balance / Agni** (`/10`)
  3. **Āma Reduction Indicator** (`/10`)
  4. **Pitta Regulation Indicator** (`/10`)
  5. **Emotional Coherence** (`/10` — triangulates live Contactless HRV + Tongue Tip + Wellbeing self-report)
  6. **Autonomic Regulation** (`/10` — triangulates live Contactless HRV PNS/SNS/RMSSD + Tongue moisture/tone + Stress Handling)
  7. **Overall Bio-Energetic Coherence** (`/10`)
- **RRH-010 Clinical Nuance (`RRH010_STICKY_SHINE_CAUTION`):** Wet/sticky surface shine paired with lateral edge waviness or coating is flagged as possible fluid/metabolic stagnation rather than healthy Prāṇa luster, lowering Vital Energy & Āma scores.
- **Optional 30-Second Wellbeing Check-In:** 4 `/10` sliders (*Calmness*, *Mental Clarity*, *Stress Handling*, *Connection / Compassion*) + *Energy*, *Digestion*, and *Sleep Quality* selectors feed directly into the scorecard and Before–After tracking.
- **Built-In Before (Baseline) vs. After (Follow-up) Comparison:** Saves Baseline & Follow-up snapshots (thumbnail + 7 `/10` scores + HRV + self-report) in `localStorage` for the demo (Supabase in production) and automatically renders side-by-side tongue images, the 7-row `+Δ / -Δ` movement table, and an honest RRH Response Archetype (*Clear Positive Responder*, *Subtle Vital-Energy Shift*, *Gradual / Partial Responder*, *Stable Pattern*, or *Mixed / Caution Review*).
- **One-Click Printable Client PDF Report (`src/reportPrint.ts`):** Generates a clean Sage-themed printable report modeled on the RRH client PDFs (Mahakashay Van Grove suggestion, side-by-side Before/After images, 7 `/10` scorecard, live HRV snapshot, 5-layer tongue exam, and Notes for Healer / Practitioner Review).

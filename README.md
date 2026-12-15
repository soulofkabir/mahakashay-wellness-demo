# Mahakashay Van — Digital Wellness Centre Prototype

Browser-based wellness demo combining **contactless Facial HRV (rPPG)** and **Jihva Pariksha (Ayurvedic Tongue Analysis)** in a single client-side web app.

## Features
- **Prana & Pulse (Facial HRV):** Runs `@elata-biosciences/rppg-web` (MIT, Rust + WebAssembly) 100% on-device for live Heart Rate (BPM), HRV (RMSSD), Respiration Rate, BVP waveform, and optional 5s/5s Prana breathing pacer.
- **Jihva Pariksha (Tongue Scanner):** On-device Canvas CV (`src/tongueAnalyzer.ts`) with live webcam capture or photo upload, 5 visual overlays, and an auditable Ayurvedic rubric (`src/ayurvedaRubric.ts`) calibrated for Mahakashay Van's 5 pilot groves.
- **Privacy-First:** Zero servers, zero API keys, and no camera frames leave the user's browser.
- **Combined Wellness Report:** Export HRV, Jihva Pariksha, or combined session data as JSON.

## Local Development
```bash
npm install
npm run dev
```
Open `http://localhost:5173/`.

## GitHub Pages Deployment
Push to `main` and enable **Settings → Pages → Source: GitHub Actions**. The included `.github/workflows/deploy.yml` builds and publishes over HTTPS (required for browser camera access).

> **Disclaimer:** Prototype for wellness exploration and research calibration only — not a medical diagnostic device.

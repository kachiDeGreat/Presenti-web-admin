# Presenti — Admin Web Portal

[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore%20%26%20Auth%20v13-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Deployment](https://img.shields.io/badge/Deployed-Vercel-000000?logo=vercel&logoColor=white)](https://presenti-admin-web.vercel.app)

**Presenti** is an enterprise workforce attendance and physical presence verification ecosystem. It eliminates proxy attendance, buddy punching, and location spoofing through multi-tiered physical verification combining hardware Wi-Fi BSSID radio analysis, anti-spoof satellite GPS geofencing, AI facial biometrics, and native device biometrics.

This repository contains the **Admin Web Portal**, the central command dashboard for organizational leadership to monitor live workforce attendance, consult **Presenti AI** for real-time workforce insights, configure attendance windows and service policies, manage member face biometrics, and audit attendance records.

---

## Live Production Deployment

- **Production Portal:** [https://presenti-admin-web.vercel.app](https://presenti-admin-web.vercel.app)
- **Deployment Platform:** Vercel (Auto-deployed from `master` branch)

---

## Core Capabilities & Recent Updates

### 1. Ask Presenti AI & Executive Briefing (`AskPresentiWidget.tsx`)
- **Conversational Workforce Intelligence (`geminiService.ts`):** Floating AI drawer on the Admin dashboard powered by Gemini (`gemini-flash-lite-latest` / `gemini-3.8-flash`) with live attendance & workforce telemetry context.
- **1-Click Executive Briefing:** Generates a structured, WhatsApp/Email-ready leadership briefing with one-tap clipboard copy.
- **Clean Markdown Rendering:** Formats `**bold**`, `*bold*`, headings (`###`), dividers (`---`), and bullet lists cleanly.
- **0ms Local Telemetry Fallback:** Answers greetings, identity, registered worker headcount, late arrivals, department turnout, and today's attendance stats even if cloud AI is unreachable or slow.
- **Real-Time Cross-Device Chat Sync (`aiChatHistoryService.ts`):** Shares chat history between **Admin Web** and **Mobile Admin Hub** via Firestore (`churches/{orgId}/ai_chats/{userId}`), with instant UI clear and background cloud deletion.

### 2. Strict Firestore Source-of-Truth & Cache Integrity (`dataService.ts`)
- When an organization workspace is deleted from Cloud Firestore, `fetchChurchDoc` detects that the remote document no longer exists, purges stale `localStorage` caches (`purgeLocalWorkspaceData`), and routes cleanly to onboarding—preventing deleted data from resurrecting on page refresh.

### 3. Dual Physical Verification Architecture & Telemetry Radar (`BeaconSettingsPage`)
- **Option 1 — Satellite GPS Geofence (Router-Free · Default & Recommended):**
  - High-precision satellite GPS coordinates with customizable perimeter radii (10m to 100m).
  - Mobile clients enforce strict fresh hardware GPS fixes (blocking stale OS caches and mock GPS apps).
- **Option 2 — Physical Office Wi-Fi Router (Hybrid · Dual-Tier):**
  - Verifies the physical router MAC address (`BSSID`) from surrounding airwaves, with automatic GPS perimeter failover.
- **Real-Time Telemetry & Interactive Satellite Radar:** Displays active mode, coordinates, perimeter radius, router BSSID/SSID, and a live Leaflet/Google satellite map synced in real time from mobile calibration.

### 4. Smart Policy Configuration & Punctuality Engine (`SetupPage`)
- **Schedule Configuration Modes (`scheduleMode`):**
  - **One Time for All Days (`UNIFIED`):** Uniform open time, cutoff, late tolerance, and sign-out hour across active days.
  - **Different Times per Day (`PER_DAY`):** Per-day schedule tabs, independent open/close/late/sign-out rules, one-click **Apply to All Active Days**, and an at-a-glance overview grid.
- **Grace Period & Late Tagging (`allowLateSignIn`):** Tags post-cutoff arrivals with an amber **`LATE`** badge across dashboards, matrices, and exports.
- **Biometric Departure Sign-Out (`enableSignOut`):** Configurable sign-out opening time with biometric & location verification.

### 5. Real-Time Dashboard & Live Attendance Stream (`DashboardPage`)
- **Live KPI Cards:** Total Present, On-Time Arrivals, Late Arrivals, and Signed Out Workers.
- **Dynamic Attendance Stream:** Sub-second Firestore snapshot stream with verification method (`WIFI_BSSID` vs `GEO_FALLBACK`), face biometric confirmation, and device hardware signatures.
- **Permanent Backend Purging:** Deleting records permanently purges them from Cloud Firestore.

### 6. Workforce, Face Biometrics & Device Management (`MembersPage`)
- **Face Biometric Enrollment Status & Avatars:** Displays the worker's enrolled face photo (`facePhotoURL`) captured during mobile onboarding, along with enrollment status badges.
- **Administrative Face & Device Reset:** One-click reset for worker face biometrics or hardware device bindings when staff switch phones.
- **Randomized Organization Pairing Codes:** High-entropy format (`XX-XXX-XXX`, e.g., `VN-LZZ-948`).

### 7. Monthly Audit Matrix & Export Engine (`ReportsPage`)
- Color-coded monthly status matrix (on-time, late, absent) with arrival/departure timestamps and one-click CSV/Excel exports.

### 8. Auth & Separate Button Loading States (`AuthPage.tsx`)
- Email/password, OTP verification, password recovery, and Google SSO with isolated `isGoogleLoading` vs `isSubmitting` states so only the clicked action displays a spinner.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend Framework** | React 18 (TypeScript) |
| **Build Tooling** | Vite 8 |
| **Styling** | CSS Modules + Lucide Icons |
| **AI Intelligence** | Gemini API (`gemini-flash-lite-latest` / `gemini-3.8-flash`) + local telemetry fallback |
| **Map & Telemetry** | Google Maps / Leaflet Satellite Radar Console |
| **Database & Auth** | Firebase Authentication + Cloud Firestore v13 |
| **Deployment** | Vercel Serverless Hosting |

---

## Getting Started

### Prerequisites
- Node.js 18.x or 20.x
- npm or yarn

### Installation

1. Clone and install dependencies:
   ```bash
   git clone https://github.com/kachiDeGreat/Presenti-web-admin.git
   cd Presenti-web-admin
   npm install
   ```

2. Configure `.env` in `ADMIN-WEB/`:
   ```env
   VITE_FIREBASE_API_KEY=your_firebase_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
   VITE_GEMINI_API_KEY=your_gemini_api_key
   ```

3. Run locally & build for production:
   ```bash
   npm run dev
   npm run build
   ```

---

## Related Repositories

- **Mobile Client Application (Expo / React Native):** [kachiDeGreat/Presenti-mobile](https://github.com/kachiDeGreat/Presenti-mobile)
- **Live Admin Web Portal:** [https://presenti-admin-web.vercel.app](https://presenti-admin-web.vercel.app)

---

## License

Private & Proprietary — Developed for Presenti Workforce Systems.

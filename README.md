# KeyStep — Casio CTK-551 Piano Tutor

An interactive, real-time microphone and MIDI-powered piano tutor tailored for learners practicing on the **61-key Casio CTK-551** (and any 61-key keyboard or acoustic piano). Built as an offline-capable Progressive Web App (PWA) with Flowkey-style **Wait Mode**, live sheet music, falling notes, Western & Indian Classical curricula, Trinity exam preparation, and an AI practice coach.

---

## Features

### Interactive Practice Studio
- **Flowkey-Style Wait Mode & Tempo Play-Along**: The score waits patiently until you play the target note or chord, or advances continuously with an adjustable tempo slider and metronome.
- **Multiple Notation Views**: Switch seamlessly between **Sheet Music**, **Falling Notes**, and **Indian Sargam (Bhatkhande Lipi)** views alongside a live 61-key CTK-551 keyboard showing target keys and finger numbers.
- **Smart Practice Controls**: Right-hand / left-hand / hands-together isolation, A–B measure looping, step-by-step hands-separate walkthroughs, reference playback with sampled piano & harmonium audio, and performance recording/playback.
- **Custom Song Import**: Import your own `.mid` / `.midi` files directly into the practice studio.

### Real-Time Audio & MIDI Pitch Detection
- **3-Tier Live Microphone Engine**:
  1. **Off-Main-Thread `AudioWorklet`** (`/public/audio/pitch-worklet.js`) for low-jitter PCM capture.
  2. **Octave-Decimated Constant-Q Filterbank** (`/src/audio/cqtFilterbank.ts`) with score-aware polyphonic matching, harmonic/octave guards, and a non-deafening metronome pulse guard (`/src/audio/pitchEngine.ts`).
  3. **Optional On-Device Neural Pitch Mode**: Opt-in streaming [Spotify Basic Pitch](https://github.com/spotify/basic-pitch-ts) TensorFlow.js model running locally inside a Web Worker (`/src/audio/neuralPitchWorker.ts`, `/public/models/basic-pitch/`) with zero audio sent to external servers.
- **Acoustic Calibration Wizard**: Measures room noise floor, adjusts microphone sensitivity, and verifies Middle C (`C4`) tuning.
- **Web MIDI Support**: Plug-and-play MIDI keyboard input with Android USB-OTG / Roland MIDI setup instructions.

### Curricula & Training Studios
- **Western Guided Tracks**:
  - **Complete Piano Path**: 5-phase progressive curriculum from Middle C & staff reading through scales, classical repertoire, Bollywood arrangements, and Trinity Grades Initial–5.
  - **21-Day Pop & Chords Fast Track**: Chord formulas, zero-jump inversions, sustain pedal timing, and lead-sheet accompaniment.
- **Indian Classical & Bollywood Riyaz Hub**:
  - Sargam & Alankar drills, Raag exercises, **Bhatkhande Lipi Academy**, and sampled **Harmonium** playback.
- **Trinity College London Exam Prep**:
  - Dedicated drills for Initial–Grade 5 repertoire, technical work, chord recognition, sight-reading phrases, aural tests, musical knowledge, and mock exams.
- **Skill Labs & Hardware Guides**:
  - Left-Hand Gym, Western Reading Course, Ear Training Studio, Rhythm Tapper, Theory & Improv Lab, Posture & Dynamics Clinic, Free Play Tuner, Chord Library, and a dedicated **Casio CTK-551 Hub** (tone/rhythm reference & setup tips).

### AI Practice Coach (Server-Side)
- **Post-Session Coaching**: Actionable feedback based on accuracy, tricky measures, and tempo.
- **Custom Exercise Builder**: Generates playable exercises tailored to your goal, key, hand focus, and difficulty.
- **Targeted Micro-Drills**: Automatically builds short drills around measures you missed.
- **Live Studio Coach Drawer**: Ask technique, fingering, or theory questions directly inside the studio.

### Offline PWA & Cross-Device Cloud Sync
- **Installable PWA**: Caches piano/harmonium samples, audio worklets, and the local Basic Pitch model for smooth practice on phones, tablets, and music-stand iPads.
- **Optional Cloud Sync**: Works immediately offline via `localStorage`, with optional Google Sign-In via Firebase Auth & Firestore to sync progress, streaks, calibration, and Trinity scores across devices.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons |
| Build & PWA | Vite 8, `vite-plugin-pwa` (Workbox) |
| Audio & ML | Web Audio API (`AudioWorklet`), Custom CQT Filterbank, `@spotify/basic-pitch`, `@tensorflow/tfjs`, Web MIDI API |
| Backend Server | Express (`server.ts`) serving Vite middleware in dev, static `dist/` in prod, and `/api/ai/*` routes |
| AI Integration | `@google/genai` (server-side only via `GEMINI_API_KEY`) |
| Auth & Database | Firebase Auth (Google Sign-In) & Cloud Firestore with strict per-user `firestore.rules` |

---

## Project Structure

```text
├── server.ts                      # Express server (AI proxy routes + Vite dev / dist prod serving)
├── vite.config.ts                 # Vite + Tailwind + VitePWA caching configuration
├── firestore.rules                # Hardened Cloud Firestore security rules
├── firebase-blueprint.json        # Firestore document schema blueprint
├── public/
│   ├── audio/pitch-worklet.js     # Off-main-thread PCM capture AudioWorklet
│   ├── models/basic-pitch/        # Bundled local Spotify Basic Pitch TF.js model weights
│   └── samples/                   # Piano & Harmonium MP3 audio samples
└── src/
    ├── audio/                     # Pitch engine, CQT filterbank, Basic Pitch worker, MIDI, synth, recorder
    ├── components/                # Practice studio, keyboard, notation views, labs, Trinity exam modules
    ├── data/                      # Western, Chord Fast Track, Indian, Bhatkhande, Trinity & CTK-551 data
    ├── hooks/                     # Audio/MIDI & state hooks
    ├── services/                  # Client API helpers for server-side AI coaching
    ├── types/                     # Music, lesson, calibration, and learner progress types
    ├── utils/                     # Local storage persistence, music theory & scoring utilities
    └── firebase.ts                # Firebase Auth & Firestore sync helpers
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20` (or Bun)
- A modern browser with Web Audio API support (Chrome, Edge, or Safari; HTTPS or `localhost` is required for microphone & Web MIDI access)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional (for AI Coach) | Server-side Google Gemini API key used exclusively by `/api/ai/*` routes in `server.ts`. Never exposed to the browser. |
| `APP_URL` | Optional | Public URL where the app is hosted. |
| `PORT` | Optional | Server port (defaults to `3000`). |

> **Note:** Core practice features (microphone pitch detection, Wait Mode, curricula, Trinity drills, audio playback, and local progress saving) work completely offline without `GEMINI_API_KEY`.

### 3. Run Locally (Development)
```bash
npm run dev
```
The Express + Vite development server starts on `http://localhost:3000`.

### 4. Build & Run for Production
```bash
npm run build
NODE_ENV=production npm start
```

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Express with Vite middleware (`tsx server.ts`) on port `3000` |
| `npm run build` | Builds the production frontend bundle & PWA service worker into `dist/` |
| `npm start` | Runs the production server (`node server.ts`) |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npm run clean` | Removes `dist/` build artifacts |

---

## Backend API Endpoints

All AI endpoints are handled server-side in `server.ts` so credentials never reach the client:

- `GET /api/health` — Health check endpoint
- `POST /api/ai/practice-coach` — Generates post-practice session feedback
- `POST /api/ai/generate-exercise` — Generates structured, playable practice exercises
- `POST /api/ai/micro-drill` — Builds targeted drills for tricky measures
- `POST /api/ai/studio-chat` — Contextual live practice Q&A inside the studio

---

## Firebase & Security Notes

- **Server Secrets**: `GEMINI_API_KEY` is read strictly on the server via `process.env.GEMINI_API_KEY` and is never bundled into client code.
- **Firebase Client Config (`firebase-applet-config.json`)**: Contains the public Firebase Web SDK configuration (`projectId`, `appId`, `apiKey`, `authDomain`, `firestoreDatabaseId`) required by the browser SDK. Firebase Web API keys are public project identifiers by design; data access is enforced by `firestore.rules`:
  - All paths default to **deny**.
  - `learnerSync/{userId}` allows `get`, `create`, `update`, and `delete` only for the authenticated, email-verified user whose `request.auth.uid == userId`, with strict field and size validation (`list` queries are disabled).
- For public deployments, restricting the Firebase Web API key in Google Cloud Console to your allowed origins and Firebase client APIs is recommended.

---

## Tips for Casio CTK-551 Acoustic Mic Practice

1. Place your phone, tablet, or laptop on the CTK-551 music stand so the microphone faces the speakers cleanly.
2. Run the in-app **Mic Calibration Wizard** once in your practice room before starting Wait Mode.
3. On the CTK-551, select **Tone `00` (Grand Piano)** or **`01` (Bright Piano)** for the cleanest harmonic tracking.
4. For dense chords or noisy rooms, enable the **Neural Pitch (Basic Pitch)** engine in **Studio Settings** or connect via **USB-MIDI**.

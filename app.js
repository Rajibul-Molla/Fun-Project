/* ==========================================================================
   ASCII_SYNTH // HiDPI Browser ASCII Video Engine & 60 FPS HD Exporter
   Inspired by ascii_video.py (adaptive contrast + 64-level ramp + swirl FX)
   ========================================================================== */

(() => {
  // --- Constants (HiDPI 2x for crisp 60 FPS HD video export) ---
  const CHARSETS = {
    standard: " .,:;-~=+*o#%&@",
    detailed: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    blocks: " ░▒▓█",
    binary: "  .01",
  };

  const NUM_LEVELS = 64;
  const RENDER_SCALE = 2;
  const CELL_W = 6 * RENDER_SCALE;     // 12px physical glyph width
  const CELL_H = 10 * RENDER_SCALE;    // 20px physical glyph height
  const FONT_SIZE = 10 * RENDER_SCALE; // 20px crisp monospace font
  const MAX_CANVAS_W = 1200 * RENDER_SCALE; // up to 2400px wide
  const MAX_CANVAS_H = 760 * RENDER_SCALE;  // up to 1520px tall

  const THEME_PALETTES = {
    green: { r: 51, g: 255, b: 102, bg: "#030704", glow: "rgba(51, 255, 102, 0.55)" },
    mono: { r: 245, g: 245, b: 245, bg: "#000000", glow: "rgba(255, 255, 255, 0.40)" },
  };

  // Eye-blink presets keyed by lowercase filename (normalized cx, cy, rx, ry)
  // Calibrated to reference video: ~0.40s close, ~0.20s hold, ~0.60s open (~1.20s total blink)
  const BLINK_STEPS = 12;
  const BLINK_BASE_SPEED = 1.0; // Direct real-time seconds at 1.00x (calibrated to reference video)
  const BLINK_REGIME_MIN = 5.0; // Minimum seconds before rotating blink pattern
  const BLINK_REGIME_MAX = 10.0; // Maximum seconds before rotating blink pattern
  const BLINK_PROFILES = [
    {
      name: "CINEMATIC",
      closeRange: [0.36, 0.44],
      holdRange: [0.18, 0.24],
      openRange: [0.54, 0.66],
      intervalRange: [4.0, 6.2],
      closureRange: [0.95, 1.0],
      burstChance: 0.12,
      maxBurst: 2,
    },
    {
      name: "DREAMY",
      closeRange: [0.48, 0.60],
      holdRange: [0.26, 0.38],
      openRange: [0.68, 0.85],
      intervalRange: [5.0, 7.5],
      closureRange: [0.95, 1.0],
      burstChance: 0.08,
      maxBurst: 2,
    },
    {
      name: "CALM",
      closeRange: [0.30, 0.38],
      holdRange: [0.14, 0.20],
      openRange: [0.45, 0.56],
      intervalRange: [3.5, 5.8],
      closureRange: [0.90, 1.0],
      burstChance: 0.16,
      maxBurst: 2,
    },
    {
      name: "SOFT",
      closeRange: [0.34, 0.44],
      holdRange: [0.15, 0.22],
      openRange: [0.50, 0.64],
      intervalRange: [3.8, 6.0],
      closureRange: [0.72, 0.92],
      burstChance: 0.15,
      maxBurst: 2,
    },
    {
      name: "DOUBLE",
      closeRange: [0.32, 0.40],
      holdRange: [0.14, 0.20],
      openRange: [0.46, 0.56],
      intervalRange: [4.2, 6.5],
      closureRange: [0.92, 1.0],
      burstChance: 0.35,
      maxBurst: 2,
    },
    {
      name: "DEEP",
      closeRange: [0.42, 0.52],
      holdRange: [0.24, 0.34],
      openRange: [0.60, 0.74],
      intervalRange: [5.5, 8.0],
      closureRange: [0.95, 1.0],
      burstChance: 0.08,
      maxBurst: 2,
    },
  ];
  const BLINK_PRESETS = {
    "portrait2.jpg": [
      [478 / 900, 345 / 1219, 52 / 900, 29 / 1219],
      [618 / 900, 364 / 1219, 50 / 900, 29 / 1219],
    ],
    "eyes_closeup.jpg": [
      [0.205, 0.56, 0.19, 0.165],
      [0.805, 0.485, 0.165, 0.16],
    ],
  };

  // --- DOM Elements ---
  const canvas = document.getElementById("asciiCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const dropZone = document.getElementById("dropZone");
  const fileInput = document.getElementById("fileInput");
  const terminalLog = document.getElementById("terminalLog");

  const sourceStatus = document.getElementById("sourceStatus");
  const fpsBadge = document.getElementById("fpsBadge");
  const gridMeta = document.getElementById("gridMeta");
  const resMeta = document.getElementById("resMeta");
  const durationMeta = document.getElementById("durationMeta");
  const stateMeta = document.getElementById("stateMeta");
  const recIndicator = document.getElementById("recIndicator");

  const fxModeSelect = document.getElementById("fxModeSelect");
  const charsetSelect = document.getElementById("charsetSelect");
  const colorModeSelect = document.getElementById("colorModeSelect");
  const colsRange = document.getElementById("colsRange");
  const colsVal = document.getElementById("colsVal");
  const introRange = document.getElementById("introRange");
  const introVal = document.getElementById("introVal");
  const holdRange = document.getElementById("holdRange");
  const holdVal = document.getElementById("holdVal");
  const contrastRange = document.getElementById("contrastRange");
  const contrastVal = document.getElementById("contrastVal");
  const bakeCrtCheck = document.getElementById("bakeCrtCheck");
  const eyeBlinkCheck = document.getElementById("eyeBlinkCheck");
  const blinkSpeedRange = document.getElementById("blinkSpeedRange");
  const blinkSpeedVal = document.getElementById("blinkSpeedVal");
  const setEyesBtn = document.getElementById("setEyesBtn");
  const blinkNowBtn = document.getElementById("blinkNowBtn");
  const blinkPatternTag = document.getElementById("blinkPatternTag");

  const replayBtn = document.getElementById("replayBtn");
  const playPauseBtn = document.getElementById("playPauseBtn");
  const snapshotBtn = document.getElementById("snapshotBtn");
  const exportVideoBtn = document.getElementById("exportVideoBtn");
  const toggleScanlinesBtn = document.getElementById("toggleScanlines");
  const resetParamsBtn = document.getElementById("resetParamsBtn");
  const clearLogBtn = document.getElementById("clearLogBtn");

  const exportOverlay = document.getElementById("exportOverlay");
  const exportBarAscii = document.getElementById("exportBarAscii");
  const exportSub = document.getElementById("exportSub");

  const cliForm = document.getElementById("cliForm");
  const cliInput = document.getElementById("cliInput");

  // --- Engine State ---
  const state = {
    theme: "mono",
    fxMode: "swirl",
    charset: "standard",
    colorMode: "theme",
    targetCols: 150,
    introDuration: 5.0,
    holdDuration: 15.0,
    contrast: 1.15,
    bakeCrt: true,
    enableBlink: true,
    blinkSpeed: 1.0,

    loadedImage: null,
    loadedVideo: null,
    mediaType: null,
    imageObjectUrl: null,
    videoObjectUrl: null,
    videoOffCanvas: null,
    videoOffCtx: null,
    videoLo: 0,
    videoHi: 255,
    videoPlaying: false,
    imageName: "ascii_video",
    cols: 0,
    rows: 0,
    winW: 1280,
    winH: 720,

    particles: [],
    blinkParticles: [],
    particleGrid: null,
    rowStart: null,
    rowEnd: null,
    baseGridLo: 0,
    baseGridHi: 255,
    imageJobId: 0,
    glyphAtlas: null,
    hasBlinkFrames: false,
    customEyes: null,
    detectingEyes: false,
    pickingEyes: false,
    pickedEyePoints: [],
    eyeWorker: null,
    eyeWorkerBroken: false,
    faceLandmarkerPromise: null,
    blinkTimer: 1.0,
    blinkIdxPerEye: [0, 0],
    blinkRegimeElapsed: 0,
    blinkRegimeDuration: 8,
    blinkLastDisplayedSec: -1,
    blinkProfileIdx: -1,
    blinkProfile: BLINK_PROFILES[0],
    activeBlink: null,
    blinkBurstRemaining: 0,
    blinkNextIsBurst: false,

    elapsed: 0,
    paused: false,
    isRecording: false,
    lastFrameTime: performance.now(),
    fpsFrames: 0,
    fpsLastCheck: performance.now(),
    idleTime: 0,

    cliHistory: [],
    cliHistIdx: -1,

    lockedFrameCache: [],
    crtCache: null,
    crtCacheW: 0,
    crtCacheH: 0,
  };

  function invalidateFrameCache() {
    state.lockedFrameCache = [];
  }

  // --- Logging ---
  function log(msg, level = "info") {
    const now = new Date();
    const ts = now.toTimeString().slice(0, 8);
    const line = document.createElement("div");
    line.className = `log-line ${level}`;
    line.innerHTML = `<span class="log-time">[${ts}]</span><span>&gt; ${escapeHtml(msg)}</span>`;
    terminalLog.appendChild(line);
    terminalLog.scrollTop = terminalLog.scrollHeight;
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  // --- Pre-rendered 64-Level Single-Sheet Glyph Atlas with Tight Bounds ---
  function buildGlyphAtlas(themeKey) {
    const pal = THEME_PALETTES[themeKey] || THEME_PALETTES.green;
    const chars = CHARSETS[state.charset] || CHARSETS.standard;
    const numChars = chars.length - 1;
    const pad = state.bakeCrt ? 4 : 0;
    const tileW = CELL_W + pad * 2;
    const tileH = CELL_H + pad * 2;

    const sheet = document.createElement("canvas");
    sheet.width = tileW * NUM_LEVELS;
    sheet.height = tileH;
    const gctx = sheet.getContext("2d");
    gctx.font = `700 ${FONT_SIZE}px "JetBrains Mono", Consolas, monospace`;
    gctx.textBaseline = "top";

    const hasGlyph = new Uint8Array(NUM_LEVELS);
    const glyphPad = new Uint8Array(NUM_LEVELS);
    const srcX = new Int32Array(NUM_LEVELS);
    const srcY = new Int32Array(NUM_LEVELS);
    const drawW = new Int32Array(NUM_LEVELS);
    const drawH = new Int32Array(NUM_LEVELS);

    for (let level = 1; level < NUM_LEVELS; level++) {
      const frac = level / (NUM_LEVELS - 1);
      const charIdx = Math.round(frac * numChars);
      const ch = chars[charIdx];
      if (!ch || ch === " ") continue;

      const lumFactor = 0.24 + 0.76 * Math.pow(frac, 0.82);
      const r = Math.min(255, Math.round(pal.r * lumFactor));
      const g = Math.min(255, Math.round(pal.g * lumFactor));
      const b = Math.min(255, Math.round(pal.b * lumFactor));

      const hasGlow = state.bakeCrt && frac > 0.55;
      if (hasGlow) {
        gctx.shadowColor = pal.glow;
        gctx.shadowBlur = Math.round((frac - 0.55) * 14);
      } else {
        gctx.shadowColor = "transparent";
        gctx.shadowBlur = 0;
      }

      gctx.fillStyle = `rgb(${r},${g},${b})`;
      gctx.fillText(ch, level * tileW + pad, pad);
      hasGlyph[level] = 1;
      const gp = hasGlow ? pad : 0;
      glyphPad[level] = gp;
      srcX[level] = level * tileW + (pad - gp);
      srcY[level] = pad - gp;
      drawW[level] = CELL_W + gp * 2;
      drawH[level] = CELL_H + gp * 2;
    }

    state.glyphAtlas = { sheet, tileW, tileH, pad, hasGlyph, glyphPad, srcX, srcY, drawW, drawH };
  }

  // --- Randomized Eye-Blink Scheduler (rotates pattern every 20–45s) ---
  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function hasMedia() {
    return Boolean(state.loadedImage || state.loadedVideo);
  }

  function getClipDuration() {
    if (state.mediaType === "video" && state.loadedVideo && isFinite(state.loadedVideo.duration) && state.loadedVideo.duration > 0) {
      return state.introDuration + Math.min(60, state.loadedVideo.duration);
    }
    return state.introDuration + state.holdDuration;
  }

  function updateBlinkPatternTag(force = false) {
    if (!blinkPatternTag) return;
    if (state.pickingEyes) {
      blinkPatternTag.textContent = `TAP EYE ${state.pickedEyePoints.length + 1}/2`;
      state.blinkLastDisplayedSec = -3;
      return;
    }
    if (state.detectingEyes) {
      blinkPatternTag.textContent = "DETECTING...";
      state.blinkLastDisplayedSec = -4;
      return;
    }
    if (!hasMedia()) {
      blinkPatternTag.textContent = "AUTO · 5–10s";
      state.blinkLastDisplayedSec = -1;
      return;
    }
    if (state.mediaType === "video") {
      blinkPatternTag.textContent = "VIDEO";
      state.blinkLastDisplayedSec = -1;
      return;
    }
    if (!state.hasBlinkFrames) {
      blinkPatternTag.textContent = "SET EYES";
      state.blinkLastDisplayedSec = -1;
      return;
    }
    if (!state.enableBlink) {
      blinkPatternTag.textContent = "OFF";
      state.blinkLastDisplayedSec = -1;
      return;
    }
    if (state.elapsed < state.introDuration) {
      if (force || state.blinkLastDisplayedSec !== -2) {
        blinkPatternTag.textContent = `${state.blinkProfile.name} · ${state.blinkRegimeDuration}s`;
        state.blinkLastDisplayedSec = -2;
      }
      return;
    }
    const rem = Math.max(0, Math.ceil(state.blinkRegimeDuration - state.blinkRegimeElapsed));
    if (force || rem !== state.blinkLastDisplayedSec) {
      blinkPatternTag.textContent = `${state.blinkProfile.name} · ${rem}s`;
      state.blinkLastDisplayedSec = rem;
    }
  }

  function pickNextBlinkProfile(silent = false) {
    let nextIdx = Math.floor(Math.random() * BLINK_PROFILES.length);
    if (BLINK_PROFILES.length > 1 && nextIdx === state.blinkProfileIdx) {
      nextIdx = (nextIdx + 1 + Math.floor(Math.random() * (BLINK_PROFILES.length - 1))) % BLINK_PROFILES.length;
    }
    state.blinkProfileIdx = nextIdx;
    state.blinkProfile = BLINK_PROFILES[nextIdx];
    state.blinkRegimeElapsed = 0;
    state.blinkRegimeDuration = Math.floor(randRange(BLINK_REGIME_MIN, BLINK_REGIME_MAX + 1));
    updateBlinkPatternTag(true);
    if (!silent && state.hasBlinkFrames && state.enableBlink) {
      log(`BLINK_PATTERN -> ${state.blinkProfile.name} (${state.blinkRegimeDuration}s)`, "info");
    }
  }

  function startRandomBlink(fromBurst = false) {
    const prof = state.blinkProfile || BLINK_PROFILES[0];
    const closeT = randRange(prof.closeRange[0], prof.closeRange[1]);
    const holdT = randRange(prof.holdRange[0], prof.holdRange[1]);
    const openT = randRange(prof.openRange[0], prof.openRange[1]);
    const maxClosure = randRange(prof.closureRange[0], prof.closureRange[1]);

    const singleDuration = closeT + holdT + openT;

    state.activeBlink = {
      mode: "both",
      closeT,
      holdT,
      openT,
      maxClosure,
      singleDuration,
      totalT: singleDuration,
      elapsed: 0,
    };

    if (!fromBurst) {
      state.blinkBurstRemaining =
        Math.random() < prof.burstChance
          ? 1 + Math.floor(Math.random() * Math.max(1, prof.maxBurst - 1))
          : 0;
    }
    state.blinkNextIsBurst = false;
  }

  function resetBlinkState(initialDelay = 0.9, silent = true) {
    pickNextBlinkProfile(silent);
    state.activeBlink = null;
    state.blinkBurstRemaining = 0;
    state.blinkNextIsBurst = false;
    state.blinkIdxPerEye = [0, 0];
    state.blinkTimer = initialDelay;
    updateBlinkPatternTag(true);
  }

  function evalBlinkCurve(localT, b) {
    if (localT <= 0 || localT >= b.singleDuration) return 0;
    let c;
    if (localT < b.closeT) {
      const p = localT / b.closeT;
      c = p * p;
    } else if (localT < b.closeT + b.holdT) {
      c = 1.0;
    } else {
      const p = (localT - b.closeT - b.holdT) / b.openT;
      c = (1.0 - p) * (1.0 - p);
    }
    return c * b.maxClosure;
  }

  // --- Automatic Client-Side Eye Detection (MediaPipe Face Landmarker, lazy-loaded) ---
  const MP_RIGHT_EYE_IDX = [33, 133, 159, 145, 160, 144, 158, 153, 157, 154, 173, 246];
  const MP_LEFT_EYE_IDX = [362, 263, 386, 374, 385, 380, 387, 373, 388, 390, 466, 398];

  async function getFaceLandmarker() {
    if (!state.faceLandmarkerPromise) {
      state.faceLandmarkerPromise = (async () => {
        const visionMod = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs");
        const { FilesetResolver, FaceLandmarker } = visionMod;
        const fileset = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
        );
        const modelPath =
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
        try {
          return await FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: modelPath, delegate: "GPU" },
            runningMode: "IMAGE",
            numFaces: 1,
          });
        } catch (_) {
          return await FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: modelPath, delegate: "CPU" },
            runningMode: "IMAGE",
            numFaces: 1,
          });
        }
      })();
    }
    return state.faceLandmarkerPromise;
  }

  function extractEyeBoxFromLandmarks(landmarks, indices) {
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    for (let i = 0; i < indices.length; i++) {
      const lm = landmarks[indices[i]];
      if (!lm) continue;
      if (lm.x < minX) minX = lm.x;
      if (lm.x > maxX) maxX = lm.x;
      if (lm.y < minY) minY = lm.y;
      if (lm.y > maxY) maxY = lm.y;
    }
    const w = Math.max(0.01, maxX - minX);
    const h = Math.max(0.008, maxY - minY);
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const rx = Math.max(0.02, w * 0.58);
    const ry = Math.max(0.015, Math.max(h * 0.72, w * 0.34));
    return [cx, cy, rx, ry];
  }

  // --- Off-Main-Thread Web Worker for MediaPipe Eye Detection (Zero UI Freeze) ---
  function getEyeDetectionWorker() {
    if (state.eyeWorkerBroken || typeof Worker === "undefined") return null;
    if (!state.eyeWorker) {
      const workerCode = `
        const RIGHT_IDX = [33,133,159,145,160,144,158,153,157,154,173,246];
        const LEFT_IDX = [362,263,386,374,385,380,387,373,388,390,466,398];
        let landmarkerPromise = null;
        function getLandmarker() {
          if (!landmarkerPromise) {
            landmarkerPromise = (async () => {
              const mod = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs");
              const fileset = await mod.FilesetResolver.forVisionTasks(
                "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
              );
              return await mod.FaceLandmarker.createFromOptions(fileset, {
                baseOptions: {
                  modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
                  delegate: "CPU"
                },
                runningMode: "IMAGE",
                numFaces: 1
              });
            })();
          }
          return landmarkerPromise;
        }
        function box(lms, idxs) {
          let minX = 1, maxX = 0, minY = 1, maxY = 0;
          for (let i = 0; i < idxs.length; i++) {
            const lm = lms[idxs[i]];
            if (!lm) continue;
            if (lm.x < minX) minX = lm.x;
            if (lm.x > maxX) maxX = lm.x;
            if (lm.y < minY) minY = lm.y;
            if (lm.y > maxY) maxY = lm.y;
          }
          const w = Math.max(0.01, maxX - minX);
          const h = Math.max(0.008, maxY - minY);
          return [
            (minX + maxX) * 0.5,
            (minY + maxY) * 0.5,
            Math.max(0.02, w * 0.58),
            Math.max(0.015, Math.max(h * 0.72, w * 0.34))
          ];
        }
        self.onmessage = async (ev) => {
          const { jobId, buffer, width, height } = ev.data;
          try {
            const lm = await getLandmarker();
            const imgData = new ImageData(new Uint8ClampedArray(buffer), width, height);
            const res = lm.detect(imgData);
            const lms = res?.faceLandmarks?.[0];
            if (!lms || lms.length < 400) {
              self.postMessage({ jobId, eyes: null });
              return;
            }
            self.postMessage({ jobId, eyes: [box(lms, RIGHT_IDX), box(lms, LEFT_IDX)] });
          } catch (err) {
            landmarkerPromise = null;
            self.postMessage({ jobId, error: String(err && err.message || err) });
          }
        };
      `;
      try {
        const blob = new Blob([workerCode], { type: "application/javascript" });
        const url = URL.createObjectURL(blob);
        state.eyeWorker = new Worker(url, { type: "module" });
        URL.revokeObjectURL(url);
      } catch (_) {
        state.eyeWorkerBroken = true;
        return null;
      }
    }
    return state.eyeWorker;
  }

  function detectEyesInWorker(img, jobId) {
    return new Promise((resolve, reject) => {
      const worker = getEyeDetectionWorker();
      if (!worker) {
        reject(new Error("worker_unavailable"));
        return;
      }
      const maxDim = 320;
      const detScale = Math.min(1.0, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const detW = Math.max(64, Math.round(img.naturalWidth * detScale));
      const detH = Math.max(64, Math.round(img.naturalHeight * detScale));
      const detCanvas = document.createElement("canvas");
      detCanvas.width = detW;
      detCanvas.height = detH;
      const detCtx = detCanvas.getContext("2d", { willReadFrequently: true });
      detCtx.drawImage(img, 0, 0, detW, detH);
      const imgData = detCtx.getImageData(0, 0, detW, detH);

      const onMsg = (ev) => {
        if (!ev.data || ev.data.jobId !== jobId) return;
        cleanup();
        if (ev.data.error) reject(new Error(ev.data.error));
        else resolve(ev.data.eyes || null);
      };
      const onErr = (err) => {
        cleanup();
        state.eyeWorkerBroken = true;
        try { worker.terminate(); } catch (_) { }
        state.eyeWorker = null;
        reject(err);
      };
      const cleanup = () => {
        worker.removeEventListener("message", onMsg);
        worker.removeEventListener("error", onErr);
      };
      worker.addEventListener("message", onMsg);
      worker.addEventListener("error", onErr);
      worker.postMessage({ jobId, buffer: imgData.data.buffer, width: detW, height: detH }, [imgData.data.buffer]);
    });
  }

  async function autoDetectEyesForImage(img, jobId) {
    state.detectingEyes = true;
    updateBlinkPatternTag(true);
    log("AUTO-DETECTING EYES ON UPLOADED PHOTO...", "info");

    try {
      // Primary path: run MediaPipe completely off the main thread in a Web Worker
      let eyes = null;
      try {
        eyes = await detectEyesInWorker(img, jobId);
      } catch (_) {
        // Fallback path: wait for intro to finish before running on main thread
        while (state.elapsed < state.introDuration && state.imageJobId === jobId && state.loadedImage === img) {
          await new Promise((r) => setTimeout(r, 120));
        }
        if (state.imageJobId !== jobId || state.loadedImage !== img) return;
        const landmarker = await getFaceLandmarker();
        if (state.imageJobId !== jobId || state.loadedImage !== img) return;
        const detScale = Math.min(1.0, 320 / Math.max(img.naturalWidth, img.naturalHeight));
        const detW = Math.max(64, Math.round(img.naturalWidth * detScale));
        const detH = Math.max(64, Math.round(img.naturalHeight * detScale));
        const detCanvas = document.createElement("canvas");
        detCanvas.width = detW;
        detCanvas.height = detH;
        detCanvas.getContext("2d").drawImage(img, 0, 0, detW, detH);
        const result = landmarker.detect(detCanvas);
        const landmarks = result?.faceLandmarks?.[0];
        if (landmarks && landmarks.length >= 400) {
          eyes = [
            extractEyeBoxFromLandmarks(landmarks, MP_RIGHT_EYE_IDX),
            extractEyeBoxFromLandmarks(landmarks, MP_LEFT_EYE_IDX),
          ];
        }
      }

      if (state.imageJobId !== jobId || state.loadedImage !== img) return;
      if (!eyes) {
        state.detectingEyes = false;
        updateBlinkPatternTag(true);
        log("NO FACE AUTO-DETECTED. Click 'SET EYES' to tap both eyes manually.", "warn");
        return;
      }

      state.customEyes = eyes;
      state.detectingEyes = false;
      log("EYES AUTO-DETECTED (2) -> SYNTHESIZING BLINK FRAMES...", "ok");
      synthesizeBlinkFramesAsync(img, state.customEyes, jobId);
    } catch (err) {
      if (state.imageJobId !== jobId) return;
      state.detectingEyes = false;
      state.faceLandmarkerPromise = null;
      updateBlinkPatternTag(true);
      log("AUTO-DETECT UNAVAILABLE. Click 'SET EYES' to tap both eyes manually.", "warn");
    }
  }

  function exitEyePickingMode() {
    state.pickingEyes = false;
    state.pickedEyePoints = [];
    canvas.classList.remove("picking-eyes");
    setEyesBtn.classList.remove("active");
    setEyesBtn.textContent = "SET EYES";
    updateBlinkPatternTag(true);
  }

  // --- Eye-Blink Synthesis (ported from ascii_video.py) ---
  function medianOfArray(arr) {
    if (!arr.length) return 120;
    arr.sort((a, b) => a - b);
    const mid = arr.length >> 1;
    return arr.length & 1 ? arr[mid] : (arr[mid - 1] + arr[mid]) * 0.5;
  }

  function applyEyeBlinkToRgba(baseData, w, h, eyes, closure, outBuf) {
    const out = outBuf || new Uint8ClampedArray(baseData);
    if (closure <= 1e-4 || !eyes || !eyes.length) return out;

    for (let e = 0; e < eyes.length; e++) {
      const [nCx, nCy, nRx, nRy] = eyes[e];
      const cx = nCx * w;
      const cy = nCy * h;
      const rx = Math.max(4.0, nRx * w);
      const ry = Math.max(3.0, nRy * h);

      const x0 = Math.max(0, Math.floor(cx - rx - 2));
      const x1 = Math.min(w, Math.floor(cx + rx + 3));
      const y0 = Math.max(0, Math.floor(cy - ry * 1.3 - 2));
      const y1 = Math.min(h, Math.floor(cy + ry * 1.1 + 3));

      // Restore only this eye's ROI from baseData when reusing outBuf
      if (outBuf) {
        for (let ry2 = y0; ry2 < y1; ry2++) {
          const rowStartByte = (ry2 * w + x0) * 4;
          const rowEndByte = (ry2 * w + x1) * 4;
          out.set(baseData.subarray(rowStartByte, rowEndByte), rowStartByte);
        }
      }

      // Estimate natural eyelid skin tone right above the upper lid crease
      const skinY0 = Math.max(0, Math.floor(cy - ry * 1.45));
      const skinY1 = Math.max(skinY0 + 1, Math.floor(cy - ry * 0.85));
      const skinX0 = Math.max(0, Math.floor(cx - rx * 0.6));
      const skinX1 = Math.min(w, Math.floor(cx + rx * 0.6));
      const patchR = [];
      const patchG = [];
      const patchB = [];
      for (let sy = skinY0; sy < skinY1; sy++) {
        for (let sx = skinX0; sx < skinX1; sx++) {
          const pIdx = (sy * w + sx) * 4;
          patchR.push(baseData[pIdx]);
          patchG.push(baseData[pIdx + 1]);
          patchB.push(baseData[pIdx + 2]);
        }
      }
      const baseR = medianOfArray(patchR);
      const baseG = medianOfArray(patchG);
      const baseB = medianOfArray(patchB);

      const lashWidth = 1.6 + 1.0 * closure;
      const invTwoLashSq = 0.5 / (lashWidth * lashWidth);
      const lashStrength = 0.72 * (0.35 + 0.65 * closure);

      for (let x = x0; x < x1; x++) {
        const u = (x - cx) / rx;
        if (Math.abs(u) >= 1.0) continue;

        const arc = Math.sqrt(Math.max(0.0, 1.0 - u * u));
        const cornerFade = Math.min(1.0, arc * 2.2);

        const yTop = cy - ry * 0.88 * arc;
        const yBot = cy + ry * 0.68 * arc;
        const yMeet = cy + ry * 0.28 * arc;

        const yUpper = yTop + closure * (yMeet - yTop);
        const yLower = yBot - closure * (yBot - yMeet);
        const span = Math.max(1.0, yUpper - yTop);

        for (let y = y0; y < y1; y++) {
          const pIdx = (y * w + x) * 4;
          let r = out[pIdx];
          let g = out[pIdx + 1];
          let b = out[pIdx + 2];

          // Descending upper eyelid
          if (y >= yTop - 1.5 && y <= yUpper + 0.5) {
            const vFrac = Math.max(0.0, Math.min(1.0, (y - yTop) / span));
            const lidScale = 1.06 - 0.22 * vFrac;
            const topFade = Math.max(0.0, Math.min(1.0, (y - (yTop - 1.5)) / 2.5));
            const aU = cornerFade * topFade;
            r = r * (1 - aU) + baseR * lidScale * aU;
            g = g * (1 - aU) + baseG * lidScale * aU;
            b = b * (1 - aU) + baseB * lidScale * aU;
          }

          // Slightly rising lower eyelid
          if (y >= yLower - 0.5 && y <= yBot + 1.5) {
            const botFade = Math.max(0.0, Math.min(1.0, ((yBot + 1.5) - y) / 2.5));
            const aL = cornerFade * botFade * closure;
            r = r * (1 - aL) + baseR * 0.88 * aL;
            g = g * (1 - aL) + baseG * 0.88 * aL;
            b = b * (1 - aL) + baseB * 0.88 * aL;
          }

          // Dark curved eyelash line along the leading edge of the upper eyelid
          const lashDist = y - yUpper;
          const lashAlpha = Math.exp(-lashDist * lashDist * invTwoLashSq) * cornerFade * lashStrength;
          if (lashAlpha > 1e-4) {
            r = r * (1 - lashAlpha) + baseR * 0.16 * lashAlpha;
            g = g * (1 - lashAlpha) + baseG * 0.16 * lashAlpha;
            b = b * (1 - lashAlpha) + baseB * 0.16 * lashAlpha;
          }

          out[pIdx] = Math.max(0, Math.min(255, r));
          out[pIdx + 1] = Math.max(0, Math.min(255, g));
          out[pIdx + 2] = Math.max(0, Math.min(255, b));
        }
      }
    }

    return out;
  }

  function enhanceAndSharpenGrid(imgData, cols, rows) {
    const total = cols * rows;
    const luma = new Float32Array(total);
    const rgb = new Uint8Array(total * 3);

    for (let i = 0; i < total; i++) {
      const r = imgData[i * 4];
      const g = imgData[i * 4 + 1];
      const b = imgData[i * 4 + 2];
      rgb[i * 3] = r;
      rgb[i * 3 + 1] = g;
      rgb[i * 3 + 2] = b;
      luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    }

    // Fast Local Adaptive Contrast Boost (separable box-mean approximation of CLAHE)
    const radius = Math.max(4, Math.round(Math.min(cols, rows) * 0.08));
    const localMean = computeBoxBlur(luma, cols, rows, radius);
    const enhanced = new Float32Array(total);
    const adaptiveBlend = 0.35;

    for (let i = 0; i < total; i++) {
      const localDiff = luma[i] - localMean[i];
      const adapted = 128 + localDiff * 2.1;
      enhanced[i] = Math.max(0, Math.min(255, luma[i] * (1 - adaptiveBlend) + adapted * adaptiveBlend));
    }

    // 3x3 unsharp mask for crisp edges & eyes
    const sharp = new Float32Array(total);
    const sharpenAmt = 0.4;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        let sum = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= rows) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= cols) continue;
            sum += enhanced[ny * cols + nx];
            count++;
          }
        }
        const avg = sum / count;
        sharp[idx] = Math.max(0, Math.min(255, enhanced[idx] + sharpenAmt * (enhanced[idx] - avg)));
      }
    }

    return { sharp, rgb };
  }

  // --- Non-blocking Async Eye-Blink Synthesizer (patches existing particles in-place) ---
  async function synthesizeBlinkFramesAsync(img, eyes, jobId) {
    if (!img || !eyes || !eyes.length) return;
    const cols = state.cols;
    const rows = state.rows;
    if (!cols || !rows || !state.particleGrid) return;

    const workScale = Math.min(1.0, 384 / Math.max(img.naturalWidth, img.naturalHeight));
    const workW = Math.max(cols, Math.round(img.naturalWidth * workScale));
    const workH = Math.max(rows, Math.round(img.naturalHeight * workScale));

    const workCanvas = document.createElement("canvas");
    workCanvas.width = workW;
    workCanvas.height = workH;
    const wctx = workCanvas.getContext("2d", { willReadFrequently: true });
    wctx.drawImage(img, 0, 0, workW, workH);
    const baseWorkData = wctx.getImageData(0, 0, workW, workH).data;
    const reusableBuf = new Uint8ClampedArray(baseWorkData);
    const reusableImgData = new ImageData(reusableBuf, workW, workH);

    const off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";

    const blinkGrids = new Array(BLINK_STEPS);
    // Process 1 blink step per animation frame (~1ms/frame) so the display stays locked at 60 FPS
    for (let step = 1; step < BLINK_STEPS; step++) {
      if (state.imageJobId !== jobId || state.loadedImage !== img) return;
      const closure = step / (BLINK_STEPS - 1);
      applyEyeBlinkToRgba(baseWorkData, workW, workH, eyes, closure, reusableBuf);
      wctx.putImageData(reusableImgData, 0, 0);
      octx.drawImage(workCanvas, 0, 0, cols, rows);
      blinkGrids[step] = enhanceAndSharpenGrid(octx.getImageData(0, 0, cols, rows).data, cols, rows);

      if (step < BLINK_STEPS - 1) {
        await new Promise((r) => requestAnimationFrame(r));
      }
    }

    if (state.imageJobId !== jobId || state.loadedImage !== img) return;

    const lo = state.baseGridLo;
    const hi = state.baseGridHi;
    const maxLevel = NUM_LEVELS - 1;
    const chars = CHARSETS[state.charset] || CHARSETS.standard;
    const numChars = chars.length - 1;
    const contrast = state.contrast;
    const centerX = state.winW / 2;
    const centerY = state.winH / 2;
    const maxDist = Math.hypot(centerX, centerY) || 1;

    const toLevel = (val) => {
      let norm = (val - lo) / (hi - lo);
      norm = Math.max(0, Math.min(1, norm));
      norm = Math.pow(norm, 0.88);
      norm = Math.max(0, Math.min(1, (norm - 0.5) * contrast + 0.5));
      return Math.round(norm * maxLevel);
    };

    const particles = state.particles;
    const particleGrid = state.particleGrid;

    // Clear any previous blink data on existing particles
    for (let i = 0; i < particles.length; i++) {
      particles[i].blinkLevels = null;
      particles[i].blinkChars = null;
      particles[i].blinkRgb = null;
      particles[i].eyeIdx = 0;
    }

    const blinkParticles = [];
    for (let y = 0; y < rows; y++) {
      const rowOff = y * cols;
      for (let x = 0; x < cols; x++) {
        const idx = rowOff + x;
        const pIdx = particleGrid[idx];
        const baseLevel = pIdx >= 0 ? particles[pIdx].level : 0;

        let differs = false;
        let maxAnyLevel = baseLevel;
        const tmpLevels = new Uint8Array(BLINK_STEPS);
        tmpLevels[0] = baseLevel;
        for (let s = 1; s < BLINK_STEPS; s++) {
          const bl = toLevel(blinkGrids[s].sharp[idx]);
          tmpLevels[s] = bl;
          if (bl > maxAnyLevel) maxAnyLevel = bl;
          if (bl !== baseLevel) differs = true;
        }
        if (!differs || maxAnyLevel <= 0) continue;

        const blinkChars = new Array(BLINK_STEPS);
        const blinkRgb = new Array(BLINK_STEPS);
        blinkChars[0] = pIdx >= 0 ? particles[pIdx].ch : " ";
        blinkRgb[0] = pIdx >= 0 ? particles[pIdx].rgbStr : "rgb(0,0,0)";
        for (let s = 1; s < BLINK_STEPS; s++) {
          const cIdx = Math.round((tmpLevels[s] / maxLevel) * numChars);
          blinkChars[s] = chars[cIdx] || " ";
          const brgb = blinkGrids[s].rgb;
          blinkRgb[s] = `rgb(${brgb[idx * 3]},${brgb[idx * 3 + 1]},${brgb[idx * 3 + 2]})`;
        }

        let eyeIdx = 0;
        if (eyes.length > 1) {
          const nx = (x + 0.5) / cols;
          const ny = (y + 0.5) / rows;
          let bestDist = Infinity;
          for (let e = 0; e < eyes.length; e++) {
            const d = Math.hypot(nx - eyes[e][0], ny - eyes[e][1]);
            if (d < bestDist) {
              bestDist = d;
              eyeIdx = e;
            }
          }
        }

        let p;
        if (pIdx >= 0) {
          p = particles[pIdx];
          p.blinkLevels = tmpLevels;
          p.blinkChars = blinkChars;
          p.blinkRgb = blinkRgb;
          p.eyeIdx = eyeIdx;
        } else {
          const tx = x * CELL_W;
          const ty = y * CELL_H;
          const dx = tx - centerX;
          const dy = ty - centerY;
          const angle = (Math.random() * 2 - 1) * Math.PI;
          const radius = (20 + Math.random() * 85) * RENDER_SCALE;
          p = {
            tx,
            ty,
            col: x,
            row: y,
            level: 0,
            ch: " ",
            rgbStr: "rgb(0,0,0)",
            blinkLevels: tmpLevels,
            blinkChars,
            blinkRgb,
            eyeIdx,
            distNorm: Math.hypot(dx, dy) / maxDist,
            angleFromCenter: Math.atan2(dy, dx),
            sx: Math.random() * state.winW,
            sy: Math.random() * state.winH,
            swirlCos: Math.cos(angle) * radius,
            swirlSin: Math.sin(angle) * radius,
            delay: 0,
            invDelay: 1,
            matrixDelay: 0,
            invMatrixDelay: 1,
            rowFrac: y / Math.max(1, rows),
            phase: Math.random() * Math.PI * 2,
          };
          particleGrid[idx] = particles.length;
          particles.push(p);
        }
        blinkParticles.push(p);
      }
    }

    state.blinkParticles = blinkParticles;
    state.hasBlinkFrames = blinkParticles.length > 0;
    // Keep lockedFrameCache[0] (open frame) intact; clear only blink frame caches 1..N
    if (state.lockedFrameCache.length > 1) {
      state.lockedFrameCache.length = 1;
    }
    enableActions(true);
    resetBlinkState(randRange(0.7, 1.4), false);
    log(`EYE_BLINK READY (${blinkParticles.length} eye glyphs synthesized)`, "ok");
  }

  // --- Image Processing Pipeline (Local Adaptive Contrast + Unsharp Mask + Percentile Stretch) ---
  function processImageToAscii(img, opts = {}) {
    const { skipAutoDetect = false, preserveElapsed = false } = opts;
    const jobId = ++state.imageJobId;
    const prevElapsed = state.elapsed;
    const aspect = img.naturalHeight / img.naturalWidth;
    let cols = state.targetCols;
    let rows = Math.max(12, Math.round(aspect * cols * (CELL_W / CELL_H)));

    const scale = Math.min(
      1.0,
      MAX_CANVAS_W / (cols * CELL_W),
      MAX_CANVAS_H / (rows * CELL_H)
    );
    if (scale < 1.0) {
      cols = Math.max(20, Math.floor(cols * scale));
      rows = Math.max(12, Math.floor(rows * scale));
    }

    state.cols = cols;
    state.rows = rows;
    state.winW = (cols * CELL_W) & ~1;
    state.winH = (rows * CELL_H) & ~1;

    canvas.width = state.winW;
    canvas.height = state.winH;

    // Sample image at exact ASCII grid resolution
    const off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(img, 0, 0, cols, rows);

    const total = cols * rows;
    const baseGrid = enhanceAndSharpenGrid(octx.getImageData(0, 0, cols, rows).data, cols, rows);
    const sharp = baseGrid.sharp;
    const rgb = baseGrid.rgb;

    // 2nd–98th percentile contrast stretch (computed on open base frame)
    const sorted = Float32Array.from(sharp).sort();
    const lo = sorted[Math.floor(total * 0.02)];
    let hi = sorted[Math.floor(total * 0.98)];
    if (hi - lo < 1e-4) hi = lo + 1.0;
    state.baseGridLo = lo;
    state.baseGridHi = hi;

    const particles = [];
    const particleGrid = new Int32Array(total);
    particleGrid.fill(-1);
    const rowStart = new Int32Array(rows);
    const rowEnd = new Int32Array(rows);
    const maxLevel = NUM_LEVELS - 1;
    const chars = CHARSETS[state.charset] || CHARSETS.standard;
    const numChars = chars.length - 1;
    const centerX = state.winW / 2;
    const centerY = state.winH / 2;
    const maxDist = Math.hypot(centerX, centerY) || 1;

    const toLevel = (val) => {
      let norm = (val - lo) / (hi - lo);
      norm = Math.max(0, Math.min(1, norm));
      norm = Math.pow(norm, 0.88);
      norm = Math.max(0, Math.min(1, (norm - 0.5) * state.contrast + 0.5));
      return Math.round(norm * maxLevel);
    };

    for (let y = 0; y < rows; y++) {
      rowStart[y] = particles.length;
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        const level = toLevel(sharp[idx]);
        if (level <= 0) continue;

        const charIdx = Math.round((level / maxLevel) * numChars);
        const ch = chars[charIdx] || " ";
        if (ch === " ") continue;

        const tx = x * CELL_W;
        const ty = y * CELL_H;
        const r = rgb[idx * 3];
        const g = rgb[idx * 3 + 1];
        const b = rgb[idx * 3 + 2];

        const dx = tx - centerX;
        const dy = ty - centerY;
        const distNorm = Math.hypot(dx, dy) / maxDist;
        const angleFromCenter = Math.atan2(dy, dx);

        particleGrid[idx] = particles.length;
        particles.push({
          tx,
          ty,
          col: x,
          row: y,
          level,
          ch,
          rgbStr: `rgb(${r},${g},${b})`,
          blinkLevels: null,
          blinkChars: null,
          blinkRgb: null,
          eyeIdx: 0,
          distNorm,
          angleFromCenter,
          sx: 0,
          sy: 0,
          swirlCos: 0,
          swirlSin: 0,
          delay: 0,
          invDelay: 1,
          matrixDelay: 0,
          invMatrixDelay: 1,
          rowFrac: y / Math.max(1, rows),
          phase: Math.random() * Math.PI * 2,
        });
      }
      rowEnd[y] = particles.length;
    }

    state.particles = particles;
    state.blinkParticles = [];
    state.particleGrid = particleGrid;
    state.rowStart = rowStart;
    state.rowEnd = rowEnd;
    state.hasBlinkFrames = false;
    invalidateFrameCache();
    randomizeParticles();
    state.elapsed = preserveElapsed ? prevElapsed : 0;
    state.paused = false;

    updateMetaUI();
    enableActions(true);
    log(
      `DECODED ${img.naturalWidth}x${img.naturalHeight} -> ${cols}x${rows} (${particles.length.toLocaleString()} glyphs @ ${state.winW}x${state.winH})`,
      "ok"
    );
    resetBlinkState(randRange(0.7, 1.4), true);

    const fileKey = (state.imageName || "").split(/[\\/]/).pop().toLowerCase();
    const eyes = state.customEyes || BLINK_PRESETS[fileKey] || null;
    if (eyes) {
      synthesizeBlinkFramesAsync(img, eyes, jobId);
    } else if (!skipAutoDetect && state.enableBlink) {
      autoDetectEyesForImage(img, jobId);
    }
  }

  // --- Video Processing Pipeline (Intro on Frame 0 + Live 60 FPS ASCII Video Playback) ---
  function processVideoToAscii(video) {
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 360;
    const aspect = vh / vw;
    let cols = state.targetCols;
    let rows = Math.max(12, Math.round(aspect * cols * (CELL_W / CELL_H)));

    const scale = Math.min(
      1.0,
      MAX_CANVAS_W / (cols * CELL_W),
      MAX_CANVAS_H / (rows * CELL_H)
    );
    if (scale < 1.0) {
      cols = Math.max(20, Math.floor(cols * scale));
      rows = Math.max(12, Math.floor(rows * scale));
    }

    state.cols = cols;
    state.rows = rows;
    state.winW = (cols * CELL_W) & ~1;
    state.winH = (rows * CELL_H) & ~1;

    canvas.width = state.winW;
    canvas.height = state.winH;

    const off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(video, 0, 0, cols, rows);

    state.videoOffCanvas = off;
    state.videoOffCtx = octx;

    const total = cols * rows;
    const baseGrid = enhanceAndSharpenGrid(octx.getImageData(0, 0, cols, rows).data, cols, rows);
    const sharp = baseGrid.sharp;
    const rgb = baseGrid.rgb;

    const sorted = Float32Array.from(sharp).sort();
    const lo = sorted[Math.floor(total * 0.02)];
    let hi = sorted[Math.floor(total * 0.98)];
    if (hi - lo < 1e-4) hi = lo + 1.0;
    state.videoLo = lo;
    state.videoHi = hi;

    const particles = [];
    const maxLevel = NUM_LEVELS - 1;
    const chars = CHARSETS[state.charset] || CHARSETS.standard;
    const numChars = chars.length - 1;
    const centerX = state.winW / 2;
    const centerY = state.winH / 2;
    const maxDist = Math.hypot(centerX, centerY) || 1;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        let norm = (sharp[idx] - lo) / (hi - lo);
        norm = Math.max(0, Math.min(1, norm));
        norm = Math.pow(norm, 0.88);
        norm = Math.max(0, Math.min(1, (norm - 0.5) * state.contrast + 0.5));
        const level = Math.round(norm * maxLevel);
        if (level <= 0) continue;

        const charIdx = Math.round((level / maxLevel) * numChars);
        const ch = chars[charIdx] || " ";
        if (ch === " ") continue;

        const tx = x * CELL_W;
        const ty = y * CELL_H;
        const dx = tx - centerX;
        const dy = ty - centerY;

        particles.push({
          tx,
          ty,
          col: x,
          row: y,
          level,
          ch,
          rgbStr: `rgb(${rgb[idx * 3]},${rgb[idx * 3 + 1]},${rgb[idx * 3 + 2]})`,
          blinkLevels: null,
          blinkChars: null,
          blinkRgb: null,
          eyeIdx: 0,
          distNorm: Math.hypot(dx, dy) / maxDist,
          angleFromCenter: Math.atan2(dy, dx),
          sx: 0,
          sy: 0,
          swirlCos: 0,
          swirlSin: 0,
          delay: 0,
          matrixDelay: 0,
          rowFrac: y / Math.max(1, rows),
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    state.particles = particles;
    state.hasBlinkFrames = false;
    state.videoPlaying = false;
    video.pause();
    try { video.currentTime = 0; } catch (_) { }

    randomizeParticles();
    state.elapsed = 0;
    state.paused = false;

    updateMetaUI();
    enableActions(true);
    updateBlinkPatternTag(true);
    const durStr = isFinite(video.duration) ? `${video.duration.toFixed(1)}s` : "live";
    log(
      `DECODED VIDEO ${vw}x${vh} (${durStr}) -> ${cols}x${rows} @ ${state.winW}x${state.winH}`,
      "ok"
    );
  }

  function renderLiveVideoFrame(elapsed) {
    const pal = THEME_PALETTES[state.theme];
    const { winW, winH, cols, rows, glyphAtlas, colorMode, loadedVideo, videoOffCtx } = state;
    if (!loadedVideo || !videoOffCtx || loadedVideo.readyState < 2) return;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, winW, winH);

    videoOffCtx.drawImage(loadedVideo, 0, 0, cols, rows);
    const imgData = videoOffCtx.getImageData(0, 0, cols, rows).data;
    const { sharp, rgb } = enhanceAndSharpenGrid(imgData, cols, rows);

    const lo = state.videoLo;
    const hi = state.videoHi;
    const invRange = 1.0 / Math.max(1e-4, hi - lo);
    const maxLevel = NUM_LEVELS - 1;
    const chars = CHARSETS[state.charset] || CHARSETS.standard;
    const numChars = chars.length - 1;
    const useRgb = colorMode === "rgb";
    const contrast = state.contrast;

    if (useRgb) {
      ctx.font = `700 ${FONT_SIZE}px "JetBrains Mono", Consolas, monospace`;
      ctx.textBaseline = "top";
    }

    for (let y = 0; y < rows; y++) {
      const ty = y * CELL_H;
      const rowOff = y * cols;
      for (let x = 0; x < cols; x++) {
        const idx = rowOff + x;
        let norm = (sharp[idx] - lo) * invRange;
        if (norm <= 0) continue;
        if (norm > 1) norm = 1;
        norm = Math.pow(norm, 0.88);
        norm = (norm - 0.5) * contrast + 0.5;
        if (norm <= 0) continue;
        if (norm > 1) norm = 1;

        const level = Math.round(norm * maxLevel);
        if (level <= 0) continue;

        const tx = x * CELL_W;
        if (useRgb) {
          const ch = chars[Math.round((level / maxLevel) * numChars)];
          if (!ch || ch === " ") continue;
          ctx.fillStyle = `rgb(${rgb[idx * 3]},${rgb[idx * 3 + 1]},${rgb[idx * 3 + 2]})`;
          ctx.fillText(ch, tx, ty);
        } else if (glyphAtlas && glyphAtlas.hasGlyph[level]) {
          ctx.drawImage(
            glyphAtlas.sheet,
            level * glyphAtlas.tileW, 0, glyphAtlas.tileW, glyphAtlas.tileH,
            tx - glyphAtlas.pad, ty - glyphAtlas.pad, glyphAtlas.tileW, glyphAtlas.tileH
          );
        }
      }
    }

    if (state.bakeCrt) {
      drawCrtEffects(winW, winH, elapsed);
    }
  }

  function computeBoxBlur(src, w, h, r) {
    const tmp = new Float32Array(w * h);
    const out = new Float32Array(w * h);

    // Horizontal pass
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      let sum = 0;
      let cnt = 0;
      for (let x = 0; x <= Math.min(w - 1, r); x++) {
        sum += src[rowOff + x];
        cnt++;
      }
      for (let x = 0; x < w; x++) {
        tmp[rowOff + x] = sum / cnt;
        const addX = x + r + 1;
        const remX = x - r;
        if (addX < w) { sum += src[rowOff + addX]; cnt++; }
        if (remX >= 0) { sum -= src[rowOff + remX]; cnt--; }
      }
    }

    // Vertical pass
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let cnt = 0;
      for (let y = 0; y <= Math.min(h - 1, r); y++) {
        sum += tmp[y * w + x];
        cnt++;
      }
      for (let y = 0; y < h; y++) {
        out[y * w + x] = sum / cnt;
        const addY = y + r + 1;
        const remY = y - r;
        if (addY < h) { sum += tmp[addY * w + x]; cnt++; }
        if (remY >= 0) { sum -= tmp[remY * w + x]; cnt--; }
      }
    }

    return out;
  }

  function randomizeParticles() {
    const { winW, winH, particles } = state;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.sx = Math.random() * winW;
      p.sy = Math.random() * winH;
      const angle = (Math.random() * 2 - 1) * Math.PI;
      const radius = (20 + Math.random() * 85) * RENDER_SCALE;
      p.swirlCos = Math.cos(angle) * radius;
      p.swirlSin = Math.sin(angle) * radius;
      p.delay = Math.random() * 0.25;
      p.invDelay = 1.0 / (1.0 - p.delay);
      p.matrixDelay = (p.col / Math.max(1, state.cols)) * 0.18 + Math.random() * 0.28;
      p.invMatrixDelay = 1.0 / (1.0 - p.matrixDelay);
    }
  }

  // --- Rendering ---
  function renderIdleScreen(t) {
    if (canvas.width !== 1280 || canvas.height !== 720) {
      canvas.width = 1280;
      canvas.height = 720;
    }

    const pal = THEME_PALETTES[state.theme];
    const chars = CHARSETS[state.charset] || CHARSETS.standard;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.font = `700 18px "JetBrains Mono", Consolas, monospace`;
    ctx.textBaseline = "top";
    const cols = 72;
    const rows = 28;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wave =
          Math.sin(c * 0.14 + t * 1.4) * Math.cos(r * 0.22 - t * 0.9) +
          Math.sin((c + r) * 0.08 - t * 1.1);
        const norm = (wave + 2) / 4;
        if (norm < 0.35) continue;
        const ch = chars[Math.min(chars.length - 1, Math.floor(norm * (chars.length - 1)))];
        const alpha = (norm - 0.35) * 0.26;
        ctx.fillStyle = `rgba(${pal.r},${pal.g},${pal.b},${alpha.toFixed(3)})`;
        ctx.fillText(ch, c * 18, r * 26);
      }
    }

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    ctx.textAlign = "center";
    ctx.fillStyle = `rgb(${pal.r},${pal.g},${pal.b})`;
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 22;
    ctx.font = `800 34px "JetBrains Mono", Consolas, monospace`;
    ctx.fillText("ASCII_SYNTH // HD ENGINE READY", cx, cy - 46);

    ctx.shadowBlur = 0;
    ctx.font = `500 18px "JetBrains Mono", Consolas, monospace`;
    ctx.fillStyle = `rgba(${pal.r},${pal.g},${pal.b},0.88)`;
    ctx.fillText("DROP AN IMAGE OR SELECT A SAMPLE TO GENERATE 60 FPS HD VIDEO", cx, cy + 8);

    const blink = Math.floor(t * 2) % 2 === 0 ? "█" : " ";
    ctx.fillStyle = `rgba(${pal.r},${pal.g},${pal.b},0.62)`;
    ctx.fillText(`$ awaiting_input --codec=h264-high --bitrate=25mbps ${blink}`, cx, cy + 48);
    ctx.textAlign = "left";

    if (state.bakeCrt) drawCrtEffects(canvas.width, canvas.height, t);
  }

  function renderAsciiFrame(elapsed) {
    const pal = THEME_PALETTES[state.theme];
    const { winW, winH, introDuration, particles, glyphAtlas, fxMode, colorMode } = state;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, winW, winH);

    const rawT = introDuration > 0 ? elapsed / introDuration : 1.0;
    const inIntro = rawT < 1.0;
    const postTime = Math.max(0, elapsed - introDuration);

    const useRgb = colorMode === "rgb";
    if (useRgb) {
      ctx.font = `700 ${FONT_SIZE}px "JetBrains Mono", Consolas, monospace`;
      ctx.textBaseline = "top";
    }

    const cx = winW / 2;
    const cy = winH / 2;
    const maxR = Math.hypot(cx, cy);
    const glitchActive = fxMode === "glitch" && (inIntro || Math.sin(postTime * 9) > 0.94);

    // Subtle traveling phosphor sweep band during hold phase
    const sweepY = ((postTime * 0.35) % 1.4 - 0.2) * winH;

    const atlasSheet = glyphAtlas ? glyphAtlas.sheet : null;
    const atlasHasGlyph = glyphAtlas ? glyphAtlas.hasGlyph : null;
    const atlasGlyphPad = glyphAtlas ? glyphAtlas.glyphPad : null;
    const atlasSrcX = glyphAtlas ? glyphAtlas.srcX : null;
    const atlasSrcY = glyphAtlas ? glyphAtlas.srcY : null;
    const atlasDrawW = glyphAtlas ? glyphAtlas.drawW : null;
    const atlasDrawH = glyphAtlas ? glyphAtlas.drawH : null;

    ctx.imageSmoothingEnabled = false;

    // Fast cached path for locked still images (baked CRT + row-bounded sweep + sparse shimmer)
    if (!inIntro && state.mediaType === "image" && !glitchActive) {
      const bIdx = state.enableBlink && state.hasBlinkFrames ? (state.blinkIdxPerEye[0] || 0) : 0;
      const crtOverlay = state.bakeCrt ? getCrtCache(winW, winH) : null;

      // Ensure base open frame (0) is cached first (with CRT baked in -> zero full-screen alpha blend per frame)
      if (!state.lockedFrameCache[0]) {
        const baseCanvas = document.createElement("canvas");
        baseCanvas.width = winW;
        baseCanvas.height = winH;
        const cctx = baseCanvas.getContext("2d", { alpha: false });
        cctx.imageSmoothingEnabled = false;
        cctx.fillStyle = pal.bg;
        cctx.fillRect(0, 0, winW, winH);
        if (useRgb) {
          cctx.font = `700 ${FONT_SIZE}px "JetBrains Mono", Consolas, monospace`;
          cctx.textBaseline = "top";
        }
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const lv = p.level;
          if (lv <= 0 || p.ch === " ") continue;
          if (useRgb) {
            cctx.fillStyle = p.rgbStr;
            cctx.fillText(p.ch, p.tx | 0, p.ty | 0);
          } else if (atlasHasGlyph && atlasHasGlyph[lv]) {
            const gp = atlasGlyphPad[lv];
            cctx.drawImage(
              atlasSheet,
              atlasSrcX[lv], atlasSrcY[lv], atlasDrawW[lv], atlasDrawH[lv],
              (p.tx | 0) - gp, (p.ty | 0) - gp, atlasDrawW[lv], atlasDrawH[lv]
            );
          }
        }
        if (crtOverlay) cctx.drawImage(crtOverlay, 0, 0);
        state.lockedFrameCache[0] = baseCanvas;
      }

      // Build blink frame cache incrementally from frame 0 (only redraws ~300 eye glyphs!)
      let cached = state.lockedFrameCache[bIdx];
      if (!cached && bIdx > 0) {
        cached = document.createElement("canvas");
        cached.width = winW;
        cached.height = winH;
        const cctx = cached.getContext("2d", { alpha: false });
        cctx.imageSmoothingEnabled = false;
        cctx.drawImage(state.lockedFrameCache[0], 0, 0);
        if (useRgb) {
          cctx.font = `700 ${FONT_SIZE}px "JetBrains Mono", Consolas, monospace`;
          cctx.textBaseline = "top";
        }
        const bList = state.blinkParticles;
        for (let i = 0; i < bList.length; i++) {
          const p = bList[i];
          const ix = p.tx | 0;
          const iy = p.ty | 0;
          cctx.fillStyle = pal.bg;
          cctx.fillRect(ix, iy, CELL_W, CELL_H);
          const lv = p.blinkLevels[bIdx];
          const ch = p.blinkChars[bIdx];
          if (lv > 0 && ch !== " ") {
            if (useRgb) {
              cctx.fillStyle = p.blinkRgb[bIdx];
              cctx.fillText(ch, ix, iy);
            } else if (atlasHasGlyph && atlasHasGlyph[lv]) {
              const gp = atlasGlyphPad[lv];
              cctx.drawImage(
                atlasSheet,
                atlasSrcX[lv], atlasSrcY[lv], atlasDrawW[lv], atlasDrawH[lv],
                ix - gp, iy - gp, atlasDrawW[lv], atlasDrawH[lv]
              );
            }
          }
          if (crtOverlay) {
            cctx.drawImage(crtOverlay, ix, iy, CELL_W, CELL_H, ix, iy, CELL_W, CELL_H);
          }
        }
        state.lockedFrameCache[bIdx] = cached;
      }

      ctx.drawImage(cached || state.lockedFrameCache[0], 0, 0);

      // Row-bounded CRT sweep highlight (~4 rows) + lightweight strided phosphor shimmer
      if (!useRgb && atlasHasGlyph) {
        ctx.fillStyle = pal.bg;
        const sweepBand = 38 * RENDER_SCALE;
        const invSweepBand = 1 / sweepBand;

        if (state.rowStart && state.rowEnd) {
          const r0 = Math.max(0, Math.floor((sweepY - sweepBand) / CELL_H));
          const r1 = Math.min(state.rows - 1, Math.ceil((sweepY + sweepBand) / CELL_H));
          for (let r = r0; r <= r1; r++) {
            const start = state.rowStart[r];
            const end = state.rowEnd[r];
            for (let i = start; i < end; i++) {
              const p = particles[i];
              const baseLevel = p.blinkLevels && bIdx > 0 ? p.blinkLevels[bIdx] : p.level;
              if (baseLevel <= 6) continue;
              const distSweep = Math.abs(p.ty - sweepY);
              if (distSweep >= sweepBand) continue;
              const lv = Math.min(NUM_LEVELS - 1, baseLevel + Math.round((1 - distSweep * invSweepBand) * 5));
              if (lv !== baseLevel && atlasHasGlyph[lv]) {
                const ix = p.tx | 0;
                const iy = p.ty | 0;
                const gp = atlasGlyphPad[lv];
                ctx.fillRect(ix, iy, CELL_W, CELL_H);
                ctx.drawImage(
                  atlasSheet,
                  atlasSrcX[lv], atlasSrcY[lv], atlasDrawW[lv], atlasDrawH[lv],
                  ix - gp, iy - gp, atlasDrawW[lv], atlasDrawH[lv]
                );
              }
            }
          }
        }

        // Sparse strided phosphor shimmer (~1/19 of particles checked per frame)
        const stride = 19;
        const offset = ((postTime * 24) | 0) % stride;
        for (let i = offset; i < particles.length; i += stride) {
          const p = particles[i];
          const baseLevel = p.blinkLevels && bIdx > 0 ? p.blinkLevels[bIdx] : p.level;
          if (baseLevel <= 4) continue;
          if (Math.sin(postTime * 2.6 + p.phase) > 0.85) {
            const lv = Math.min(NUM_LEVELS - 1, baseLevel + 4);
            if (lv !== baseLevel && atlasHasGlyph[lv]) {
              const ix = p.tx | 0;
              const iy = p.ty | 0;
              const gp = atlasGlyphPad[lv];
              ctx.fillRect(ix, iy, CELL_W, CELL_H);
              ctx.drawImage(
                atlasSheet,
                atlasSrcX[lv], atlasSrcY[lv], atlasDrawW[lv], atlasDrawH[lv],
                ix - gp, iy - gp, atlasDrawW[lv], atlasDrawH[lv]
              );
            }
          }
        }
      }

      return;
    }

    const blinkActive = !inIntro && state.enableBlink && state.hasBlinkFrames;
    const blinkIdxPerEye = state.blinkIdxPerEye;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      let curX = p.tx;
      let curY = p.ty;
      const eyeBlinkIdx = blinkActive && p.blinkLevels ? blinkIdxPerEye[p.eyeIdx] || 0 : 0;
      let level = eyeBlinkIdx > 0 ? p.blinkLevels[eyeBlinkIdx] : p.level;
      let ch = eyeBlinkIdx > 0 ? p.blinkChars[eyeBlinkIdx] : p.ch;
      let rgbStr = eyeBlinkIdx > 0 ? p.blinkRgb[eyeBlinkIdx] : p.rgbStr;

      if (level <= 0 || ch === " ") continue;

      if (inIntro) {
        if (fxMode === "swirl") {
          let t = (rawT - p.delay) * p.invDelay;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          const u = 1.0 - t;
          const invEase = u * u * u;
          const ease = 1.0 - invEase;
          const swirlFactor = 4.0 * t * u * invEase;
          curX = p.sx + (p.tx - p.sx) * ease + p.swirlCos * swirlFactor;
          curY = p.sy + (p.ty - p.sy) * ease + p.swirlSin * swirlFactor;
        } else if (fxMode === "vortex") {
          let t = (rawT - p.delay * 0.8) / (1.0 - p.delay * 0.8);
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          const u = 1.0 - t;
          const inv = u * u * u;
          const ease = 1.0 - inv;
          const spin = inv * Math.PI * 2.4;
          const rad = p.distNorm * maxR + inv * maxR * 0.65;
          const ang = p.angleFromCenter + spin;
          curX = (cx + Math.cos(ang) * rad) * inv + p.tx * ease;
          curY = (cy + Math.sin(ang) * rad) * inv + p.ty * ease;
        } else if (fxMode === "matrix") {
          let t = (rawT - p.matrixDelay) * p.invMatrixDelay;
          if (t < 0.02) continue;
          if (t > 1) t = 1;
          const u = 1.0 - t;
          const ease = 1.0 - u * u * u;
          const startY = -CELL_H * 6 - (p.row % 15) * CELL_H;
          curY = startY + (p.ty - startY) * ease;
        } else if (fxMode === "glitch") {
          const revealLine = rawT * 1.15;
          if (p.rowFrac > revealLine) continue;
          const distFromScan = revealLine - p.rowFrac;
          if (distFromScan < 0.08) {
            curX += (Math.random() - 0.5) * 34 * RENDER_SCALE;
          }
        } else if (fxMode === "wave") {
          const waveFront = rawT * 1.28;
          if (p.distNorm > waveFront) continue;
          const d = Math.min(1, (waveFront - p.distNorm) * 4.0);
          const ripple = Math.sin((1 - d) * Math.PI * 2) * (1 - d) * 18 * RENDER_SCALE;
          curX = p.tx + Math.cos(p.angleFromCenter) * ripple;
          curY = p.ty + Math.sin(p.angleFromCenter) * ripple;
        }
      } else {
        // Subtle living phosphor shimmer + gentle CRT sweep highlight
        const shimmer = Math.sin(postTime * 2.6 + p.phase) * 0.5 + 0.5;
        if (shimmer > 0.96 && level > 4) {
          level = Math.min(NUM_LEVELS - 1, level + 4);
        }
        const distSweep = Math.abs(p.ty - sweepY);
        if (distSweep < 38 * RENDER_SCALE && level > 6) {
          const boost = Math.round((1 - distSweep / (38 * RENDER_SCALE)) * 5);
          level = Math.min(NUM_LEVELS - 1, level + boost);
        }
        if (glitchActive && Math.abs(Math.sin(p.row * 0.4 + postTime * 20)) > 0.97) {
          curX += (Math.random() - 0.5) * 14 * RENDER_SCALE;
        }
      }

      const ix = curX | 0;
      const iy = curY | 0;

      if (useRgb) {
        ctx.fillStyle = rgbStr;
        ctx.fillText(ch, ix, iy);
      } else if (atlasHasGlyph && atlasHasGlyph[level]) {
        const gp = atlasGlyphPad[level];
        ctx.drawImage(
          atlasSheet,
          atlasSrcX[level], atlasSrcY[level], atlasDrawW[level], atlasDrawH[level],
          ix - gp, iy - gp, atlasDrawW[level], atlasDrawH[level]
        );
      }
    }

    // Scanning beam during glitch intro
    if (inIntro && fxMode === "glitch") {
      const scanY = Math.min(winH, rawT * 1.15 * winH);
      ctx.fillStyle = `rgba(${pal.r},${pal.g},${pal.b},0.35)`;
      ctx.fillRect(0, scanY - 3, winW, 5);
    }

    if (state.bakeCrt) {
      drawCrtEffects(winW, winH, elapsed);
    }
  }

  function getCrtCache(w, h) {
    if (!state.crtCache || state.crtCacheW !== w || state.crtCacheH !== h) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const cctx = c.getContext("2d");

      // Clean, moire-free scanlines spaced for HiDPI video encoding
      cctx.fillStyle = "rgba(0, 0, 0, 0.11)";
      const step = 2 * RENDER_SCALE;
      for (let y = 0; y < h; y += step) {
        cctx.fillRect(0, y, w, 1);
      }

      // Subtle edge vignette
      const grad = cctx.createRadialGradient(
        w / 2, h / 2, Math.min(w, h) * 0.38,
        w / 2, h / 2, Math.max(w, h) * 0.74
      );
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(0,0,0,0.34)");
      cctx.fillStyle = grad;
      cctx.fillRect(0, 0, w, h);

      state.crtCache = c;
      state.crtCacheW = w;
      state.crtCacheH = h;
    }
    return state.crtCache;
  }

  function drawCrtEffects(w, h) {
    ctx.drawImage(getCrtCache(w, h), 0, 0);
  }

  // --- Main Animation Loop ---
  function tick(now) {
    const dt = Math.min(0.1, (now - state.lastFrameTime) / 1000);
    state.lastFrameTime = now;

    state.fpsFrames++;
    if (now - state.fpsLastCheck >= 500) {
      const fps = Math.round((state.fpsFrames * 1000) / (now - state.fpsLastCheck));
      fpsBadge.textContent = `${fps} FPS`;
      state.fpsFrames = 0;
      state.fpsLastCheck = now;
    }

    if (!hasMedia()) {
      state.idleTime += dt;
      renderIdleScreen(state.idleTime);
    } else {
      if (!state.paused) {
        state.elapsed += dt;

        // Start HTML5 video playback automatically once intro finishes
        if (state.mediaType === "video" && state.loadedVideo) {
          if (state.elapsed >= state.introDuration && !state.videoPlaying) {
            state.videoPlaying = true;
            state.loadedVideo.play().catch(() => { });
          }
        }

        // Update randomized eye-blink state machine (rotates pattern every 20–45 seconds)
        if (state.elapsed >= state.introDuration && state.enableBlink && state.hasBlinkFrames) {
          state.blinkRegimeElapsed += dt;
          if (state.blinkRegimeElapsed >= state.blinkRegimeDuration && !state.activeBlink) {
            pickNextBlinkProfile(false);
          }

          const blinkDt = dt * state.blinkSpeed * BLINK_BASE_SPEED;
          if (!state.activeBlink) {
            state.blinkTimer -= blinkDt;
            if (state.blinkTimer <= 0.0) {
              startRandomBlink(state.blinkNextIsBurst);
            }
          } else {
            state.activeBlink.elapsed += blinkDt;
            if (state.activeBlink.elapsed >= state.activeBlink.totalT) {
              state.activeBlink = null;
              if (state.blinkBurstRemaining > 0) {
                state.blinkBurstRemaining--;
                state.blinkNextIsBurst = true;
                state.blinkTimer = randRange(0.45, 0.75);
              } else {
                state.blinkNextIsBurst = false;
                const prof = state.blinkProfile || BLINK_PROFILES[0];
                state.blinkTimer = randRange(prof.intervalRange[0], prof.intervalRange[1]);
              }
            }
          }

          if (state.activeBlink) {
            const b = state.activeBlink;
            const c = evalBlinkCurve(b.elapsed, b);
            const maxIdx = BLINK_STEPS - 1;
            const idx = Math.min(maxIdx, Math.max(0, Math.round(c * maxIdx)));
            state.blinkIdxPerEye[0] = idx;
            state.blinkIdxPerEye[1] = idx;
          } else {
            state.blinkIdxPerEye[0] = 0;
            state.blinkIdxPerEye[1] = 0;
          }
          updateBlinkPatternTag(false);
        } else {
          state.blinkIdxPerEye[0] = 0;
          state.blinkIdxPerEye[1] = 0;
          updateBlinkPatternTag(false);
        }
      }
      if (state.mediaType === "video" && state.elapsed >= state.introDuration) {
        renderLiveVideoFrame(state.elapsed);
      } else {
        renderAsciiFrame(state.elapsed);
      }

      // Draw picked eye markers while in SET EYES mode
      if (state.pickingEyes && state.pickedEyePoints.length > 0) {
        ctx.save();
        ctx.strokeStyle = "#33ff66";
        ctx.lineWidth = 2 * RENDER_SCALE;
        for (let i = 0; i < state.pickedEyePoints.length; i++) {
          const [px, py] = state.pickedEyePoints[i];
          const cx = px * state.winW;
          const cy = py * state.winH;
          const r = 14 * RENDER_SCALE;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (!state.isRecording) {
        const phase =
          state.elapsed < state.introDuration
            ? "ASSEMBLING"
            : state.mediaType === "video"
              ? "PLAYING"
              : "LOCKED";
        stateMeta.textContent = state.paused ? "STATE: PAUSED" : `STATE: ${phase}`;
      }
    }

    requestAnimationFrame(tick);
  }

  // --- Video Export (60 FPS 25 Mbps H.264 High Profile / VP9) ---
  function pickSupportedMimeType() {
    const candidates = [
      { mime: "video/mp4;codecs=avc1.640034", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1.640032", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1.640028", ext: "mp4" },
      { mime: "video/webm;codecs=vp9", ext: "webm" },
      { mime: "video/mp4", ext: "mp4" },
      { mime: "video/webm;codecs=vp8", ext: "webm" },
      { mime: "video/webm", ext: "webm" },
    ];
    for (const c of candidates) {
      if (window.MediaRecorder && MediaRecorder.isTypeSupported(c.mime)) {
        return c;
      }
    }
    return { mime: "", ext: "webm" };
  }

  function formatAsciiProgress(pct) {
    const totalBlocks = 20;
    const filled = Math.round((pct / 100) * totalBlocks);
    return `[${"█".repeat(filled)}${"░".repeat(totalBlocks - filled)}] ${pct}%`;
  }

  async function renderAndDownloadVideo() {
    if (!hasMedia() || state.isRecording) return;

    if (!canvas.captureStream || !window.MediaRecorder) {
      log("ERROR: Browser does not support MediaRecorder canvas export.", "err");
      return;
    }

    const { mime, ext } = pickSupportedMimeType();
    const totalDuration = getClipDuration();
    const exportFps = 60;
    const exportBitrate = 25_000_000;

    state.isRecording = true;
    state.paused = false;
    if (state.mediaType === "video" && state.loadedVideo) {
      state.videoPlaying = false;
      state.loadedVideo.pause();
      try { state.loadedVideo.currentTime = 0; } catch (_) { }
    } else {
      resetBlinkState(0.75, true);
    }
    randomizeParticles();
    state.elapsed = 0;

    recIndicator.classList.add("active");
    exportOverlay.classList.remove("hidden");
    exportVideoBtn.disabled = true;
    stateMeta.textContent = "STATE: RECORDING";
    exportBarAscii.textContent = formatAsciiProgress(0);
    exportSub.textContent = `Encoding ${state.winW}x${state.winH} · ${totalDuration.toFixed(1)}s (${ext.toUpperCase()}) · ${exportFps} FPS`;
    log(
      `START RENDER: ${state.winW}x${state.winH} · ${totalDuration.toFixed(1)}s @ ${exportFps} FPS · 25 Mbps (${mime || "default"})`,
      "warn"
    );

    const stream = canvas.captureStream(exportFps);
    const options = { videoBitsPerSecond: exportBitrate };
    if (mime) options.mimeType = mime;

    let recorder;
    try {
      recorder = new MediaRecorder(stream, options);
    } catch (err) {
      log(`MediaRecorder init failed: ${err.message}`, "err");
      finishRecordingUI();
      return;
    }

    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mime || "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const safeName = state.imageName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
      a.href = url;
      a.download = `ascii_${safeName}_${state.fxMode}_HD.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      const sizeMB = (blob.size / (1024 * 1024)).toFixed(2);
      log(`EXPORT COMPLETE: ${a.download} (${sizeMB} MB)`, "ok");
      finishRecordingUI();
    };

    recorder.start();
    const startWall = performance.now();

    const progressInterval = setInterval(() => {
      const sec = (performance.now() - startWall) / 1000;
      const pct = Math.min(100, Math.round((sec / totalDuration) * 100));
      exportBarAscii.textContent = formatAsciiProgress(pct);

      if (sec >= totalDuration) {
        clearInterval(progressInterval);
        if (recorder.state !== "inactive") {
          recorder.stop();
        }
      }
    }, 80);
  }

  function finishRecordingUI() {
    state.isRecording = false;
    recIndicator.classList.remove("active");
    exportOverlay.classList.add("hidden");
    exportVideoBtn.disabled = false;
  }

  // --- PNG Snapshot ---
  function saveSnapshotPng() {
    if (!hasMedia()) return;
    const link = document.createElement("a");
    const safeName = state.imageName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
    link.download = `ascii_${safeName}_HD.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    log(`SAVED HD SNAPSHOT: ${link.download}`, "ok");
  }

  // --- Media Loading (Images & Videos) ---
  function clearLoadedVideo() {
    if (state.loadedVideo) {
      state.loadedVideo.pause();
      state.loadedVideo.removeAttribute("src");
      state.loadedVideo.load();
      state.loadedVideo = null;
    }
    if (state.videoObjectUrl) {
      URL.revokeObjectURL(state.videoObjectUrl);
      state.videoObjectUrl = null;
    }
    state.videoPlaying = false;
  }

  function clearLoadedImageUrl() {
    if (state.imageObjectUrl) {
      URL.revokeObjectURL(state.imageObjectUrl);
      state.imageObjectUrl = null;
    }
  }

  function loadImageFromSrc(src, filename, objectUrl = null) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      clearLoadedVideo();
      clearLoadedImageUrl();
      state.imageObjectUrl = objectUrl;
      exitEyePickingMode();
      state.customEyes = null;
      state.detectingEyes = false;
      state.mediaType = "image";
      state.loadedImage = img;
      state.imageName = filename;
      sourceStatus.textContent = filename.slice(0, 18);
      sourceStatus.classList.add("ready");
      processImageToAscii(img);
    };
    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      log(`ERROR: Could not load "${filename}". Upload a local image or video instead.`, "err");
    };
    img.src = src;
  }

  function loadVideoFromFile(file) {
    clearLoadedVideo();
    clearLoadedImageUrl();
    exitEyePickingMode();
    state.customEyes = null;
    state.detectingEyes = false;
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";

    video.addEventListener("loadeddata", () => {
      state.loadedImage = null;
      state.mediaType = "video";
      state.loadedVideo = video;
      state.videoObjectUrl = url;
      state.imageName = file.name;
      sourceStatus.textContent = file.name.slice(0, 18);
      sourceStatus.classList.add("ready");
      processVideoToAscii(video);
    }, { once: true });

    video.addEventListener("error", () => {
      URL.revokeObjectURL(url);
      log(`ERROR: Browser could not decode video "${file.name}". Try MP4 (H.264) or WebM.`, "err");
    }, { once: true });

    video.src = url;
    video.load();
  }

  function handleFile(file) {
    if (!file) return;
    if (file.type.startsWith("image/")) {
      log(`LOADING IMAGE: ${file.name} (${(file.size / 1024).toFixed(1)} KB)...`, "info");
      const url = URL.createObjectURL(file);
      loadImageFromSrc(url, file.name, url);
    } else if (file.type.startsWith("video/")) {
      const sizeStr = file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${(file.size / 1024).toFixed(1)} KB`;
      log(`LOADING VIDEO: ${file.name} (${sizeStr})...`, "info");
      loadVideoFromFile(file);
    } else {
      log("REJECTED: Please provide an image (JPG, PNG, WEBP) or video (MP4, WEBM, MOV).", "err");
    }
  }

  function reprocessCurrentMedia() {
    if (state.mediaType === "video" && state.loadedVideo) {
      processVideoToAscii(state.loadedVideo);
    } else if (state.loadedImage) {
      processImageToAscii(state.loadedImage, { skipAutoDetect: true });
    }
  }

  function replayCurrentMedia() {
    if (!hasMedia() || state.isRecording) return;
    randomizeParticles();
    if (state.mediaType === "video" && state.loadedVideo) {
      state.videoPlaying = false;
      state.loadedVideo.pause();
      try { state.loadedVideo.currentTime = 0; } catch (_) { }
    } else {
      resetBlinkState(randRange(0.7, 1.4), false);
    }
    state.elapsed = 0;
    state.paused = false;
    updateMetaUI();
  }

  function togglePause() {
    if (!hasMedia() || state.isRecording) return;
    state.paused = !state.paused;
    if (state.mediaType === "video" && state.loadedVideo && state.elapsed >= state.introDuration) {
      if (state.paused) state.loadedVideo.pause();
      else state.loadedVideo.play().catch(() => { });
    }
    updateMetaUI();
  }

  // --- UI Helpers ---
  function updateMetaUI() {
    gridMeta.textContent = state.cols ? `GRID: ${state.cols} × ${state.rows}` : "GRID: --- × ---";
    resMeta.textContent = state.cols ? `RES: ${state.winW}×${state.winH}` : "RES: ---";
    durationMeta.textContent = `CLIP: ${getClipDuration().toFixed(1)}s`;
    playPauseBtn.innerHTML = state.paused ? "<span>▶ RESUME</span>" : "<span>⏸ PAUSE</span>";
  }

  function enableActions(enabled) {
    replayBtn.disabled = !enabled;
    playPauseBtn.disabled = !enabled;
    snapshotBtn.disabled = !enabled;
    exportVideoBtn.disabled = !enabled;
    setEyesBtn.disabled = !(enabled && state.mediaType === "image");
    blinkNowBtn.disabled = !(enabled && state.hasBlinkFrames && state.enableBlink);
  }

  function setTheme(themeKey) {
    if (!THEME_PALETTES[themeKey]) return false;
    state.theme = themeKey;
    if (state.colorMode !== "theme") {
      state.colorMode = "theme";
      colorModeSelect.value = "theme";
    }
    document.querySelectorAll(".theme-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.theme === themeKey);
    });
    buildGlyphAtlas(themeKey);
    invalidateFrameCache();
    log(`DISPLAY_COLOR -> ${themeKey.toUpperCase()}`, "info");
    return true;
  }

  // --- Interactive Terminal CLI ---
  function executeCliCommand(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    state.cliHistory.unshift(trimmed);
    state.cliHistIdx = -1;
    log(`$ ${trimmed}`, "info");

    const [cmdRaw, ...args] = trimmed.split(/\s+/);
    const cmd = cmdRaw.toLowerCase();
    const arg = (args[0] || "").toLowerCase();

    switch (cmd) {
      case "help":
        log("CMDS: theme [green|mono], fx [swirl|vortex|matrix|glitch|wave], charset [standard|detailed|blocks|binary], color [theme|rgb], cols [70-200], sample [eyes], blink [on|off|<speed>], replay, pause, export, snap, clear", "ok");
        break;
      case "blink": {
        const maybeNum = parseFloat(arg === "speed" ? args[1] : arg);
        if (arg === "on" || arg === "off") {
          state.enableBlink = arg === "on";
          eyeBlinkCheck.checked = state.enableBlink;
          if (!state.enableBlink) { state.activeBlink = null; state.blinkIdxPerEye = [0, 0]; }
          enableActions(Boolean(state.loadedImage));
          updateBlinkPatternTag(true);
          log(`EYE_BLINK -> ${state.enableBlink ? "ON" : "OFF"}`, "ok");
        } else if (!isNaN(maybeNum) && maybeNum >= 0.25 && maybeNum <= 3.0) {
          state.blinkSpeed = maybeNum;
          blinkSpeedRange.value = maybeNum;
          blinkSpeedVal.textContent = `${maybeNum.toFixed(2)}x`;
          log(`BLINK_SPEED -> ${maybeNum.toFixed(2)}x`, "ok");
        } else if (state.hasBlinkFrames && state.enableBlink) {
          startRandomBlink(false);
          log(`TRIGGERING BLINK (${state.activeBlink.mode.toUpperCase()})...`, "ok");
        } else {
          log("USAGE: blink | blink on|off | blink <0.25..3.0>", "warn");
        }
        break;
      }
      case "theme":
        if (!setTheme(arg)) log("USAGE: theme green | mono", "warn");
        break;
      case "fx":
        if (["swirl", "vortex", "matrix", "glitch", "wave"].includes(arg)) {
          state.fxMode = arg;
          fxModeSelect.value = arg;
          replayCurrentMedia();
          log(`FX_MODE -> ${arg.toUpperCase()}`, "ok");
        } else {
          log("USAGE: fx swirl | vortex | matrix | glitch | wave", "warn");
        }
        break;
      case "charset":
        if (CHARSETS[arg]) {
          state.charset = arg;
          charsetSelect.value = arg;
          buildGlyphAtlas(state.theme);
          reprocessCurrentMedia();
          log(`CHARSET -> ${arg.toUpperCase()}`, "ok");
        } else {
          log("USAGE: charset standard | detailed | blocks | binary", "warn");
        }
        break;
      case "color":
        if (arg === "theme" || arg === "rgb") {
          state.colorMode = arg;
          colorModeSelect.value = arg;
          invalidateFrameCache();
          log(`COLOR -> ${arg.toUpperCase()}`, "ok");
        } else {
          log("USAGE: color theme | rgb", "warn");
        }
        break;
      case "cols": {
        const n = parseInt(arg, 10);
        if (!isNaN(n) && n >= 70 && n <= 200) {
          state.targetCols = n;
          colsRange.value = n;
          colsVal.textContent = n;
          reprocessCurrentMedia();
        } else {
          log("USAGE: cols <70..200>", "warn");
        }
        break;
      }
      case "sample":
        loadImageFromSrc("./eyes_closeup.jpg", "eyes_closeup.jpg");
        break;
      case "replay":
        replayCurrentMedia();
        break;
      case "pause":
      case "play":
        togglePause();
        break;
      case "export":
      case "render":
        if (hasMedia()) renderAndDownloadVideo();
        else log("Load an image or video first before exporting.", "warn");
        break;
      case "snap":
      case "png":
        if (hasMedia()) saveSnapshotPng();
        else log("Load an image or video first.", "warn");
        break;
      case "clear":
      case "cls":
        terminalLog.innerHTML = "";
        break;
      default:
        log(`Unknown command "${cmd}". Type 'help' for commands.`, "err");
    }
  }

  // --- Event Listeners ---
  dropZone.addEventListener("click", () => fileInput.click());
  dropZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
      fileInput.value = "";
    }
  });

  ["dragenter", "dragover"].forEach((evt) => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropZone.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropZone.classList.remove("drag-over");
    });
  });

  dropZone.addEventListener("drop", (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  });

  document.querySelectorAll("[data-sample]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sample = btn.dataset.sample;
      log(`FETCHING SAMPLE: ${sample}...`, "info");
      loadImageFromSrc(`./${sample}`, sample);
    });
  });

  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.addEventListener("click", () => setTheme(btn.dataset.theme));
  });

  toggleScanlinesBtn.addEventListener("click", () => {
    const isOn = document.body.classList.toggle("scanlines-on");
    toggleScanlinesBtn.classList.toggle("active", isOn);
    toggleScanlinesBtn.textContent = isOn ? "CRT:ON" : "CRT:OFF";
  });

  fxModeSelect.addEventListener("change", () => {
    state.fxMode = fxModeSelect.value;
    replayCurrentMedia();
    log(`FX_MODE -> ${state.fxMode.toUpperCase()}`, "info");
  });

  charsetSelect.addEventListener("change", () => {
    state.charset = charsetSelect.value;
    buildGlyphAtlas(state.theme);
    reprocessCurrentMedia();
    log(`CHARSET -> ${state.charset.toUpperCase()}`, "info");
  });

  colorModeSelect.addEventListener("change", () => {
    state.colorMode = colorModeSelect.value;
    invalidateFrameCache();
    log(`COLOR -> ${state.colorMode.toUpperCase()}`, "info");
  });

  colsRange.addEventListener("input", () => {
    state.targetCols = Number(colsRange.value);
    colsVal.textContent = state.targetCols;
  });
  colsRange.addEventListener("change", () => {
    reprocessCurrentMedia();
  });

  introRange.addEventListener("input", () => {
    state.introDuration = Number(introRange.value);
    introVal.textContent = `${state.introDuration.toFixed(1)}s`;
    updateMetaUI();
  });

  holdRange.addEventListener("input", () => {
    state.holdDuration = Number(holdRange.value);
    holdVal.textContent = `${state.holdDuration.toFixed(1)}s`;
    updateMetaUI();
  });

  contrastRange.addEventListener("input", () => {
    state.contrast = Number(contrastRange.value);
    contrastVal.textContent = `${state.contrast.toFixed(2)}x`;
  });
  contrastRange.addEventListener("change", () => {
    reprocessCurrentMedia();
  });

  bakeCrtCheck.addEventListener("change", () => {
    state.bakeCrt = bakeCrtCheck.checked;
    buildGlyphAtlas(state.theme);
    invalidateFrameCache();
  });

  eyeBlinkCheck.addEventListener("change", () => {
    state.enableBlink = eyeBlinkCheck.checked;
    if (!state.enableBlink) {
      state.activeBlink = null;
      state.blinkIdxPerEye = [0, 0];
    } else {
      state.blinkTimer = 0.6;
    }
    enableActions(hasMedia());
    updateBlinkPatternTag(true);
    log(`EYE_BLINK -> ${state.enableBlink ? "ON" : "OFF"}`, "info");
  });

  blinkSpeedRange.addEventListener("input", () => {
    state.blinkSpeed = Number(blinkSpeedRange.value);
    blinkSpeedVal.textContent = `${state.blinkSpeed.toFixed(2)}x`;
  });

  setEyesBtn.addEventListener("click", () => {
    if (!state.loadedImage || state.mediaType !== "image" || state.isRecording) return;
    if (state.pickingEyes) {
      exitEyePickingMode();
      log("SET EYES CANCELLED.", "info");
      return;
    }
    state.pickingEyes = true;
    state.pickedEyePoints = [];
    canvas.classList.add("picking-eyes");
    setEyesBtn.classList.add("active");
    setEyesBtn.textContent = "CANCEL";
    updateBlinkPatternTag(true);
    log("SET EYES: Click/tap the LEFT eye, then the RIGHT eye on the canvas.", "warn");
  });

  canvas.addEventListener("click", (e) => {
    if (!state.pickingEyes || !state.loadedImage) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
    state.pickedEyePoints.push([nx, ny]);

    if (state.pickedEyePoints.length === 1) {
      updateBlinkPatternTag(true);
      log("EYE 1 SET. Now click/tap the SECOND eye...", "info");
    } else if (state.pickedEyePoints.length >= 2) {
      const [x1, y1] = state.pickedEyePoints[0];
      const [x2, y2] = state.pickedEyePoints[1];
      const ipd = Math.max(0.08, Math.hypot(x2 - x1, y2 - y1));
      const aspect = state.loadedImage.naturalWidth / Math.max(1, state.loadedImage.naturalHeight);
      const rx = Math.max(0.025, Math.min(0.22, ipd * 0.25));
      const ry = Math.max(0.018, Math.min(0.18, rx * aspect * 0.58));
      state.customEyes = [
        [x1, y1, rx, ry],
        [x2, y2, rx, ry],
      ];
      state.enableBlink = true;
      eyeBlinkCheck.checked = true;
      exitEyePickingMode();
      log("CUSTOM EYES SET (2) -> SYNTHESIZING BLINK FRAMES...", "ok");
      synthesizeBlinkFramesAsync(state.loadedImage, state.customEyes, state.imageJobId);
    }
  });

  blinkNowBtn.addEventListener("click", () => {
    if (hasMedia() && state.enableBlink && state.hasBlinkFrames && state.elapsed >= state.introDuration) {
      startRandomBlink(false);
    }
  });

  resetParamsBtn.addEventListener("click", () => {
    state.fxMode = "swirl";
    state.charset = "standard";
    state.colorMode = "theme";
    state.targetCols = 150;
    state.introDuration = 5.0;
    state.holdDuration = 15.0;
    state.contrast = 1.15;
    state.bakeCrt = true;
    state.enableBlink = true;
    state.blinkSpeed = 1.0;

    fxModeSelect.value = "swirl";
    charsetSelect.value = "standard";
    colorModeSelect.value = "theme";
    colsRange.value = 150;
    colsVal.textContent = "150";
    introRange.value = 5.0;
    introVal.textContent = "5.0s";
    holdRange.value = 15.0;
    holdVal.textContent = "15.0s";
    contrastRange.value = 1.15;
    contrastVal.textContent = "1.15x";
    bakeCrtCheck.checked = true;
    eyeBlinkCheck.checked = true;
    blinkSpeedRange.value = 1.0;
    blinkSpeedVal.textContent = "1.00x";

    buildGlyphAtlas(state.theme);
    updateMetaUI();
    reprocessCurrentMedia();
    log("PARAMETERS RESET TO DEFAULT.", "info");
  });

  clearLogBtn.addEventListener("click", () => {
    terminalLog.innerHTML = "";
    log("LOG BUFFER CLEARED.", "info");
  });

  replayBtn.addEventListener("click", () => {
    if (!hasMedia() || state.isRecording) return;
    replayCurrentMedia();
    log("REPLAYING INTRO SEQUENCE...", "info");
  });

  playPauseBtn.addEventListener("click", togglePause);

  snapshotBtn.addEventListener("click", saveSnapshotPng);
  exportVideoBtn.addEventListener("click", renderAndDownloadVideo);

  cliForm.addEventListener("submit", (e) => {
    e.preventDefault();
    executeCliCommand(cliInput.value);
    cliInput.value = "";
  });

  cliInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && state.cliHistory.length) {
      e.preventDefault();
      state.cliHistIdx = Math.min(state.cliHistory.length - 1, state.cliHistIdx + 1);
      cliInput.value = state.cliHistory[state.cliHistIdx];
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      state.cliHistIdx = Math.max(-1, state.cliHistIdx - 1);
      cliInput.value = state.cliHistIdx >= 0 ? state.cliHistory[state.cliHistIdx] : "";
    } else if (e.key === "Escape") {
      cliInput.blur();
    }
  });

  // Global Keyboard Shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA") {
      return;
    }
    if (e.key === "Escape" && state.pickingEyes) {
      exitEyePickingMode();
      log("SET EYES CANCELLED.", "info");
      return;
    }
    if (e.key === "/") {
      e.preventDefault();
      cliInput.focus();
    } else if (e.code === "Space" && hasMedia() && !state.isRecording) {
      e.preventDefault();
      togglePause();
    } else if ((e.key === "b" || e.key === "B") && hasMedia() && state.enableBlink && state.hasBlinkFrames && state.elapsed >= state.introDuration) {
      startRandomBlink(false);
    } else if ((e.key === "r" || e.key === "R") && hasMedia() && !state.isRecording) {
      replayCurrentMedia();
    } else if ((e.key === "s" || e.key === "S") && hasMedia()) {
      saveSnapshotPng();
    } else if (e.key === "1") {
      setTheme("green");
    } else if (e.key === "2") {
      setTheme("mono");
    }
  });

  // --- Boot Sequence ---
  buildGlyphAtlas(state.theme);
  updateMetaUI();
  log("ASCII_SYNTH KERNEL v3.0 [HiDPI 60FPS] INITIALIZED.", "ok");
  log("PIPELINE: ADAPTIVE CONTRAST + PHOSPHOR BLOOM + 5 FX MODES.", "info");
  log("TIP: Type 'help' in the bottom CLI or drop any image.", "ok");
  log("AUTO-LOADING SAMPLE: eyes_closeup.jpg...", "info");
  loadImageFromSrc("./eyes_closeup.jpg", "eyes_closeup.jpg");

  requestAnimationFrame(tick);
})();

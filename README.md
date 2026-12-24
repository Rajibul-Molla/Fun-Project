<div align="center">

# `>_ ASCII_SYNTH`

### Terminal Image & Video to ASCII Studio

A retro CRT terminal web studio and Python desktop player that transforms images and videos into high-detail animated ASCII art — complete with scatter-to-grid intros, synthetic cinematic eye-blink animation, and 60 FPS HD video export.

[![Live Demo](https://img.shields.io/badge/LIVE_DEMO-ascii--synth--studio.vercel.app-33ff66?style=for-the-badge&logo=vercel&logoColor=000000&labelColor=080e0a)](https://ascii-synth-studio.vercel.app)
[![License: MIT](https://img.shields.io/badge/LICENSE-MIT-33ff66?style=for-the-badge&labelColor=080e0a)](LICENSE)
[![Zero Backend](https://img.shields.io/badge/WEB-100%25_CLIENT_SIDE-33ff66?style=for-the-badge&labelColor=080e0a)](#web-studio)
[![Python](https://img.shields.io/badge/PYTHON-OpenCV_%2B_Pygame-33ff66?style=for-the-badge&logo=python&logoColor=33ff66&labelColor=080e0a)](#python-desktop-player)

<br />

**[Launch Live Studio](https://ascii-synth-studio.vercel.app)** · **[Releases](https://github.com/Rajibul-Molla/Fun-Project/releases)** · **[Quick Start](#-quick-start)** · **[Deploy Your Own](#-deploy-your-own)**

<br />

<img src="assets/studio-preview.png" alt="ASCII_SYNTH Web Studio Preview" width="100%" />

</div>

---

## ✨ Highlights

### Web Studio
- **Image & Video Input:** Drag-and-drop or browse `JPG`, `PNG`, `WEBP`, `MP4`, `WEBM`, or `MOV` files — runs 100% locally in your browser with zero uploads or backend.
- **5 Animated Intro Modes:** `SWIRL_ASSEMBLE` (scatter-to-grid), `VORTEX_SPIRAL`, `MATRIX_CASCADE`, `GLITCH_DECODE`, and `RADIAL_WAVE`.
- **Adaptive Detail Pipeline:** Separable local contrast enhancement (CLAHE-style) + 3×3 unsharp masking + 64-level tonal glyph atlas with baked phosphor bloom.
- **4 Character Sets & 2 Color Modes:** `STANDARD` (16-char), `DETAILED` (70-char), `BLOCKS` (`░▒▓█`), and `BINARY` (`01`), in `MONO` / `GRN` phosphor or `SOURCE_RGB`.
- **Cinematic Eye-Blink FX:** Synthesized upper/lower eyelid & eyelash closure with synced natural blinking, adjustable `BLINK_SPEED` (`0.25x`–`3.00x`), and auto-rotating patterns every `5–10s`.
- **HD Video & PNG Export:** Capture crisp PNG snapshots or record 60 FPS, 40 Mbps HD videos directly from the HiDPI canvas.
- **Built-in Terminal CLI:** Control themes, FX, charsets, columns, blinking, and exports from the bottom prompt (`press / to focus`).

### Python Desktop Player
- Real-time Pygame + OpenCV player (`ascii_video.py`) supporting both images and video files at native FPS, with CLAHE contrast boost, unsharp mask, scatter-to-grid intro, and synthetic eye blinking.

---

## 🚀 Quick Start

### 1. Clone the repository

```bash
git clone https://github.com/Rajibul-Molla/Fun-Project.git
cd Fun-Project
```

### 2. Run the Web Studio locally

Serve the static files using any local HTTP server (required so sample images can be sampled onto the HTML5 `<canvas>`):

```bash
python -m http.server 8000
```

Open **http://localhost:8000** in your browser.

### 3. Run the Python Desktop Player

```bash
pip install -r requirements.txt
python ascii_video.py
```

Or pass your own image or video file:

```bash
python ascii_video.py path/to/your_media.mp4
```

---

## ⌨️ Controls & CLI Commands

### Keyboard Shortcuts

| Key | Action |
| :---: | --- |
| `Space` | Pause / Resume |
| `B` | Trigger eye blink immediately |
| `R` | Replay intro animation |
| `S` | Save HD PNG snapshot |
| `1` / `2` | Switch display color (`GRN` / `MONO`) |
| `/` | Focus interactive CLI bar |
| `Esc` | Quit (Python player) / Unfocus CLI (Web) |

### Interactive CLI Bar (Web Studio)

| Command | Description |
| --- | --- |
| `help` | List all available commands |
| `theme green \| mono` | Switch canvas display phosphor color |
| `fx swirl \| vortex \| matrix \| glitch \| wave` | Switch intro animation mode |
| `charset standard \| detailed \| blocks \| binary` | Change ASCII character density ramp |
| `color theme \| rgb` | Toggle phosphor vs. source RGB colors |
| `cols <70..200>` | Adjust horizontal ASCII grid resolution |
| `blink \| blink on \| blink off \| blink <0.25..3.0>` | Trigger, toggle, or set eye blink speed |
| `sample` | Load the built-in `eyes_closeup.jpg` sample |
| `replay` / `pause` / `snap` / `export` | Control playback and exports |

---

## 📁 Project Structure

```text
Fun-Project/
├── index.html          # 3-column CRT studio layout & controls
├── styles.css          # Retro phosphor terminal theme & responsive grid
├── app.js              # HiDPI canvas engine, blink synth, video playback & 40 Mbps exporter
├── ascii_video.py      # Standalone Python (OpenCV + Pygame) ASCII image/video player
├── eyes_closeup.jpg    # Built-in sample image with eye-blink preset
├── requirements.txt    # Python dependencies (opencv-python, numpy, pygame)
├── assets/
│   └── studio-preview.png
├── LICENSE             # MIT License
└── README.md
```

---

## 🌐 Deploy Your Own

The web studio is 100% static HTML/CSS/JS with **zero build step** — fork the repo and deploy for free in seconds:

- **Vercel:** Import your fork at [vercel.com/new](https://vercel.com/new) → set Framework Preset to **Other** → **Deploy**.
- **GitHub Pages:** Go to **Settings → Pages → Build and deployment** → select `main` branch and `/ (root)` → **Save**.
- **Netlify / Cloudflare Pages:** Connect your fork with an empty build command and root output directory.

---

## 🤝 Contributing

Contributions, new animation FX modes, eye-blink presets, and UI improvements are welcome! Fork the repo, create a branch, and open a pull request.

## 📄 License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for more information.

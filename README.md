# ASCII_SYNTH — Terminal Image & Video to ASCII Studio

A retro CRT terminal web studio and Python desktop player that converts images and videos into high-detail animated ASCII art with scatter-to-grid intros, synthetic eye-blink animation, and 60 FPS HD video export.

**Live Demo:** https://ascii-synth-studio.vercel.app

---

## Features

- **Web Studio (`index.html`, `styles.css`, `app.js`)**
  - **Image & Video Upload:** Drag-and-drop or browse JPG, PNG, WEBP, MP4, WEBM, or MOV files directly in the browser (100% client-side, no backend required).
  - **5 Intro Animations:** `SWIRL_ASSEMBLE`, `VORTEX_SPIRAL`, `MATRIX_CASCADE`, `GLITCH_DECODE`, and `RADIAL_WAVE`.
  - **4 Character Sets & 2 Color Modes:** `STANDARD`, `DETAILED` (70-char), `BLOCKS`, `BINARY`, with `MONO` / `GRN` phosphor or `SOURCE_RGB` color rendering.
  - **Cinematic Eye-Blink FX:** Synthesized eyelid & eyelash closure on preset portraits with adjustable speed and auto-rotating patterns every 5–10s.
  - **HD Export:** Save PNG snapshots or render and download 60 FPS 40 Mbps HD videos directly from the canvas.
  - **Interactive Terminal CLI:** Control themes, FX, charsets, columns, blinking, and exports from the bottom command bar (`type 'help'`).

- **Python Desktop Player (`ascii_video.py`)**
  - Real-time Pygame ASCII player supporting both images and video files via OpenCV, with CLAHE local contrast enhancement, unsharp masking, scatter intro, and eye-blink synthesis.

---

## Quick Start

### 1. Clone the repository

```bash
git clone https://github.com/Rajibul-Molla/Fun-Project.git
cd Fun-Project
```

### 2. Run the Web Studio locally

Because the app loads sample images onto an HTML5 `<canvas>`, serve the folder with any static HTTP server:

```bash
python -m http.server 8000
```

Then open **http://localhost:8000** in your browser.

### 3. Run the Python Desktop Player

```bash
pip install -r requirements.txt
python ascii_video.py
```

Or pass any image or video file:

```bash
python ascii_video.py path/to/your_image_or_video.mp4
```

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Pause / Resume |
| `B` | Trigger eye blink |
| `R` | Replay intro animation |
| `S` | Save PNG snapshot |
| `1` / `2` | Switch display color (`GRN` / `MONO`) |
| `/` | Focus interactive CLI bar |
| `Esc` | Quit (Python player) / Unfocus CLI (Web) |

---

## Deploy Your Own

This web app is 100% static (no build step needed). You can deploy your own copy for free on:
- **Vercel:** Import your fork at `vercel.com/new` with Framework Preset set to **Other**.
- **GitHub Pages:** Enable Pages in **Settings → Pages → Deploy from `main` branch (`/root`)**.
- **Netlify / Cloudflare Pages:** Connect your fork with an empty build command and root publish directory.

---

## License

MIT License — see [LICENSE](LICENSE) for details.

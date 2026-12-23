import math
import os
import random
import sys
import cv2
import numpy as np
import pygame

# --- Configuration ---
VIDEO_PATH = "eyes.mp4"          # Default media path (image or video, or pass via CLI)
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tif", ".tiff"}
COLS = 170                       # Higher column count for sharper facial/edge detail
CELL_W = 5                       # Width of each character cell in pixels
CELL_H = 8                       # Height of each character cell in pixels
FONT_SIZE = 9                    # Crisp monospace font size
MAX_WIN_W = 1360                 # Maximum window width in pixels
MAX_WIN_H = 860                  # Maximum window height in pixels
INTRO_DURATION = 5.0             # Seconds for the scatter-to-grid intro animation
BG_COLOR = (0, 0, 0)             # Background color (black)

# Perceptually ordered density ramp from darkest (space) to brightest (@)
ASCII_CHARS = " .,:;-~=+*o#%&@"
NUM_LEVELS = 64                  # 64 monochrome tonal levels for smooth shading
CLAHE_BLEND = 0.45               # Local contrast boost (0.0 = off, 1.0 = full CLAHE)
SHARPEN_AMOUNT = 0.35            # Subtle unsharp mask for crisp eyes/edges

# Eye-blink presets keyed by filename (normalized cx, cy, rx, ry)
ENABLE_BLINK = True
BLINK_STEPS = 12                 # Number of precomputed closure levels (0=open .. 1=closed)
BLINK_PRESETS = {
    "portrait.jpg": [
        (299 / 639, 180 / 639, 26 / 639, 14 / 639),
        (372 / 639, 177 / 639, 26 / 639, 14 / 639),
    ],
    "portrait2.jpg": [
        (478 / 900, 345 / 1219, 52 / 900, 29 / 1219),
        (618 / 900, 364 / 1219, 50 / 900, 29 / 1219),
    ],
    "eyes_closeup.jpg": [
        (0.205, 0.56, 0.19, 0.165),
        (0.805, 0.485, 0.165, 0.16),
    ],
}


def enhance_gray(gray: np.ndarray) -> np.ndarray:
    """Boost local facial/edge detail without introducing noise or harsh artifacts."""
    if CLAHE_BLEND > 0.0:
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        eq = clahe.apply(gray)
        gray = cv2.addWeighted(gray, 1.0 - CLAHE_BLEND, eq, CLAHE_BLEND, 0)

    if SHARPEN_AMOUNT > 0.0:
        blurred = cv2.GaussianBlur(gray, (0, 0), sigmaX=1.2)
        gray = cv2.addWeighted(gray, 1.0 + SHARPEN_AMOUNT, blurred, -SHARPEN_AMOUNT, 0)

    return gray


def apply_eye_blink(gray: np.ndarray, eyes, closure: float) -> np.ndarray:
    """Synthesize natural eyelid closure on a grayscale portrait frame."""
    if closure <= 1e-4 or not eyes:
        return gray

    out = gray.astype(np.float32).copy()
    h, w = gray.shape

    for n_cx, n_cy, n_rx, n_ry in eyes:
        cx = n_cx * w
        cy = n_cy * h
        rx = max(4.0, n_rx * w)
        ry = max(3.0, n_ry * h)

        x0 = max(0, int(cx - rx - 2))
        x1 = min(w, int(cx + rx + 3))
        y0 = max(0, int(cy - ry * 1.3 - 2))
        y1 = min(h, int(cy + ry * 1.1 + 3))

        # Estimate natural eyelid skin tone right above the upper lid crease
        skin_y0 = max(0, int(cy - ry * 1.45))
        skin_y1 = max(skin_y0 + 1, int(cy - ry * 0.85))
        skin_x0 = max(0, int(cx - rx * 0.6))
        skin_x1 = min(w, int(cx + rx * 0.6))
        lid_patch = gray[skin_y0:skin_y1, skin_x0:skin_x1]
        base_skin = float(np.median(lid_patch)) if lid_patch.size else 120.0

        ys = np.arange(y0, y1, dtype=np.float32)[:, None]
        xs = np.arange(x0, x1, dtype=np.float32)[None, :]

        u = (xs - cx) / rx
        inside_x = np.abs(u) < 1.0
        arc = np.sqrt(np.clip(1.0 - u * u, 0.0, 1.0))

        # Upper and lower lid anatomical arcs
        y_top = cy - ry * 0.88 * arc
        y_bot = cy + ry * 0.68 * arc
        # Natural closed-eye crease curves slightly downward in the middle
        y_meet = cy + ry * 0.28 * arc

        y_upper = y_top + closure * (y_meet - y_top)
        y_lower = y_bot - closure * (y_bot - y_meet)

        # Region covered by the descending upper eyelid
        in_upper_lid = inside_x & (ys >= y_top - 1.5) & (ys <= y_upper + 0.5)
        span = np.maximum(1.0, y_upper - y_top)
        v_frac = np.clip((ys - y_top) / span, 0.0, 1.0)
        lid_tone = base_skin * (1.06 - 0.22 * v_frac)

        # Feather near the eye corners and top seam
        corner_fade = np.clip(arc * 2.2, 0.0, 1.0)
        top_fade = np.clip((ys - (y_top - 1.5)) / 2.5, 0.0, 1.0)
        alpha_upper = np.where(in_upper_lid, corner_fade * top_fade, 0.0)

        region = out[y0:y1, x0:x1]
        region = region * (1.0 - alpha_upper) + lid_tone * alpha_upper

        # Region covered by the slightly rising lower lid
        in_lower_lid = inside_x & (ys >= y_lower - 0.5) & (ys <= y_bot + 1.5)
        bot_fade = np.clip(((y_bot + 1.5) - ys) / 2.5, 0.0, 1.0)
        alpha_lower = np.where(in_lower_lid, corner_fade * bot_fade * closure, 0.0)
        lower_tone = base_skin * 0.88
        region = region * (1.0 - alpha_lower) + lower_tone * alpha_lower

        # Dark curved eyelash line along the leading edge of the upper eyelid
        lash_dist = np.abs(ys - y_upper)
        lash_width = 1.6 + 1.0 * closure
        lash_mask = np.where(inside_x, np.exp(-0.5 * (lash_dist / lash_width) ** 2) * corner_fade, 0.0)
        lash_strength = 0.72 * (0.35 + 0.65 * closure)
        lash_tone = base_skin * 0.16
        region = region * (1.0 - lash_mask * lash_strength) + lash_tone * (lash_mask * lash_strength)

        out[y0:y1, x0:x1] = region

    return np.clip(out, 0, 255).astype(np.uint8)


def load_media_frames(path: str, cols: int):
    ext = os.path.splitext(path)[1].lower()
    raw_frames = []
    rows = None
    effective_cols = cols
    fps = 30.0
    is_image = ext in IMAGE_EXTS

    def process_gray(gray):
        nonlocal rows, effective_cols
        if rows is None:
            h, w = gray.shape
            aspect_ratio = h / w
            rows = max(1, int(aspect_ratio * effective_cols * (CELL_W / CELL_H)))

            scale = min(
                1.0,
                MAX_WIN_W / (effective_cols * CELL_W),
                MAX_WIN_H / (rows * CELL_H),
            )
            if scale < 1.0:
                effective_cols = max(10, int(effective_cols * scale))
                rows = max(10, int(rows * scale))

        enhanced = enhance_gray(gray)
        small = cv2.resize(enhanced, (effective_cols, rows), interpolation=cv2.INTER_AREA)
        return small.astype(np.float32)

    if is_image:
        gray = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
        if gray is None:
            print(f"Error: Could not open image '{path}'")
            sys.exit(1)

        eyes = BLINK_PRESETS.get(os.path.basename(path).lower(), [])
        if ENABLE_BLINK and eyes:
            for step in range(BLINK_STEPS):
                closure = step / (BLINK_STEPS - 1)
                blinked = apply_eye_blink(gray, eyes, closure)
                raw_frames.append(process_gray(blinked))
        else:
            raw_frames.append(process_gray(gray))
    else:
        cap = cv2.VideoCapture(path)
        if not cap.isOpened():
            print(f"Error: Could not open video '{path}'")
            sys.exit(1)

        fps = cap.get(cv2.CAP_PROP_FPS)
        if not fps or fps <= 0 or math.isnan(fps):
            fps = 30.0

        while True:
            ret, frame = cap.read()
            if not ret:
                break
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            raw_frames.append(process_gray(gray))

        cap.release()

    if not raw_frames:
        print("Error: No frames found in media.")
        sys.exit(1)

    # Compute fixed contrast range from the open base frame (images) or full stack (videos)
    ref = raw_frames[0] if is_image else np.stack(raw_frames, axis=0)
    lo, hi = np.percentile(ref, 2), np.percentile(ref, 98)
    if hi - lo < 1e-5:
        hi = lo + 1.0

    ascii_frames = []
    max_level = NUM_LEVELS - 1

    for frame in raw_frames:
        normalized = np.clip((frame - lo) / (hi - lo), 0.0, 1.0)
        normalized = np.power(normalized, 0.9)
        indices = (normalized * max_level).astype(np.int32)
        ascii_frames.append(indices)

    return ascii_frames, rows, effective_cols, fps, is_image


def build_glyph_cache(font: pygame.font.Font):
    """Pre-render 64 monochrome tonal levels pairing character density with brightness."""
    surfaces = []
    num_chars = len(ASCII_CHARS) - 1
    for level in range(NUM_LEVELS):
        frac = level / (NUM_LEVELS - 1)
        char_idx = int(round(frac * num_chars))
        ch = ASCII_CHARS[char_idx]
        if level == 0 or ch == " ":
            surfaces.append(None)
        else:
            lum = int(60 + 195 * (frac ** 0.85))
            surf = font.render(ch, True, (lum, lum, lum))
            surfaces.append(surf)
    return surfaces


def build_blit_list(indices: np.ndarray, glyph_surfaces):
    nz_r, nz_c = np.nonzero(indices > 0)
    nz_lvls = indices[nz_r, nz_c].tolist()
    nz_x = (nz_c * CELL_W).tolist()
    nz_y = (nz_r * CELL_H).tolist()
    return [
        (glyph_surfaces[lvl], (x, y))
        for lvl, x, y in zip(nz_lvls, nz_x, nz_y)
        if glyph_surfaces[lvl] is not None
    ]


def build_intro_particles(rows: int, cols: int, win_w: int, win_h: int):
    """Precompute target grid coordinates, random start positions, and per-cell delays."""
    rng = np.random.default_rng()

    xs = np.arange(cols, dtype=np.float32) * CELL_W
    ys = np.arange(rows, dtype=np.float32) * CELL_H
    target_x, target_y = np.meshgrid(xs, ys)

    start_x = rng.uniform(0, win_w, size=(rows, cols)).astype(np.float32)
    start_y = rng.uniform(0, win_h, size=(rows, cols)).astype(np.float32)

    swirl_angle = rng.uniform(-math.pi, math.pi, size=(rows, cols)).astype(np.float32)
    swirl_radius = rng.uniform(20.0, 90.0, size=(rows, cols)).astype(np.float32)
    delay = rng.uniform(0.0, 0.25, size=(rows, cols)).astype(np.float32)

    return target_x, target_y, start_x, start_y, swirl_angle, swirl_radius, delay


def main():
    video_path = sys.argv[1] if len(sys.argv) > 1 else VIDEO_PATH

    print("Loading and processing frames...")
    ascii_frames, rows, cols, video_fps, is_image = load_media_frames(video_path, COLS)
    win_w = cols * CELL_W
    win_h = rows * CELL_H

    pygame.init()
    screen = pygame.display.set_mode((win_w, win_h))
    pygame.display.set_caption(f"ASCII Player ({cols}x{rows})")
    clock = pygame.time.Clock()

    font = pygame.font.SysFont("consolas,courier,monospace", FONT_SIZE, bold=True)
    glyph_surfaces = build_glyph_cache(font)

    particles = build_intro_particles(rows, cols, win_w, win_h)
    target_x, target_y, start_x, start_y, swirl_angle, swirl_radius, delay = particles

    # Pre-extract non-empty cells for the intro frame
    intro_indices = ascii_frames[0]
    intro_rows, intro_cols = np.nonzero(intro_indices > 0)
    intro_levels = intro_indices[intro_rows, intro_cols]
    i_start_x = start_x[intro_rows, intro_cols]
    i_start_y = start_y[intro_rows, intro_cols]
    i_target_x = target_x[intro_rows, intro_cols]
    i_target_y = target_y[intro_rows, intro_cols]
    i_swirl_cos = np.cos(swirl_angle[intro_rows, intro_cols]) * swirl_radius[intro_rows, intro_cols]
    i_swirl_sin = np.sin(swirl_angle[intro_rows, intro_cols]) * swirl_radius[intro_rows, intro_cols]
    i_delay = delay[intro_rows, intro_cols]
    intro_glyphs = [glyph_surfaces[lvl] for lvl in intro_levels]

    # Pre-cache blit lists for still image + blink frames for silky-smooth 60 FPS
    num_frames = len(ascii_frames)
    cached_blits = [build_blit_list(f, glyph_surfaces) for f in ascii_frames] if is_image else None

    # Natural blink state machine (used when is_image and ENABLE_BLINK)
    blink_timer = 1.0
    blink_phase = -1.0
    BLINK_CLOSE_T = 0.09
    BLINK_HOLD_T = 0.04
    BLINK_OPEN_T = 0.15
    BLINK_TOTAL_T = BLINK_CLOSE_T + BLINK_HOLD_T + BLINK_OPEN_T

    intro_elapsed = 0.0
    in_intro = INTRO_DURATION > 0
    paused = False
    frame_accumulator = 0.0
    frame_idx = 0

    running = True
    while running:
        dt = clock.tick(60) / 1000.0

        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.KEYDOWN:
                if event.key == pygame.K_ESCAPE:
                    running = False
                elif event.key == pygame.K_SPACE:
                    paused = not paused
                elif event.key == pygame.K_b and is_image and ENABLE_BLINK:
                    blink_phase = 0.0
                elif event.key == pygame.K_s:
                    out_path = "ascii_output.png"
                    pygame.image.save(screen, out_path)
                    print(f"Saved screenshot to {out_path}")
                elif event.key == pygame.K_r:
                    particles = build_intro_particles(rows, cols, win_w, win_h)
                    target_x, target_y, start_x, start_y, swirl_angle, swirl_radius, delay = particles
                    i_start_x = start_x[intro_rows, intro_cols]
                    i_start_y = start_y[intro_rows, intro_cols]
                    i_swirl_cos = np.cos(swirl_angle[intro_rows, intro_cols]) * swirl_radius[intro_rows, intro_cols]
                    i_swirl_sin = np.sin(swirl_angle[intro_rows, intro_cols]) * swirl_radius[intro_rows, intro_cols]
                    i_delay = delay[intro_rows, intro_cols]
                    intro_elapsed = 0.0
                    in_intro = True
                    frame_idx = 0
                    frame_accumulator = 0.0
                    blink_phase = -1.0
                    blink_timer = 1.0

        screen.fill(BG_COLOR)

        if in_intro:
            if not paused:
                intro_elapsed += dt

            raw_t = intro_elapsed / INTRO_DURATION
            t = np.clip((raw_t - i_delay) / (1.0 - i_delay), 0.0, 1.0)
            ease = 1.0 - (1.0 - t) ** 3

            swirl_factor = np.sin(t * math.pi) * (1.0 - ease)
            cur_x = (i_start_x + (i_target_x - i_start_x) * ease + i_swirl_cos * swirl_factor).astype(np.int32)
            cur_y = (i_start_y + (i_target_y - i_start_y) * ease + i_swirl_sin * swirl_factor).astype(np.int32)

            blits = [
                (g, (x, y))
                for g, x, y in zip(intro_glyphs, cur_x.tolist(), cur_y.tolist())
                if g is not None
            ]
            screen.blits(blits)

            if raw_t >= 1.0:
                in_intro = False
        elif is_image:
            blink_idx = 0
            if ENABLE_BLINK and num_frames > 1:
                if not paused:
                    if blink_phase < 0.0:
                        blink_timer -= dt
                        if blink_timer <= 0.0:
                            blink_phase = 0.0
                    else:
                        blink_phase += dt
                        if blink_phase >= BLINK_TOTAL_T:
                            blink_phase = -1.0
                            blink_timer = 0.18 if random.random() < 0.2 else random.uniform(2.2, 4.2)

                if blink_phase >= 0.0:
                    if blink_phase < BLINK_CLOSE_T:
                        p = blink_phase / BLINK_CLOSE_T
                        closure = p * p
                    elif blink_phase < BLINK_CLOSE_T + BLINK_HOLD_T:
                        closure = 1.0
                    else:
                        p = (blink_phase - BLINK_CLOSE_T - BLINK_HOLD_T) / BLINK_OPEN_T
                        closure = (1.0 - p) ** 2
                    blink_idx = min(num_frames - 1, max(0, int(round(closure * (num_frames - 1)))))

            screen.blits(cached_blits[blink_idx])
        else:
            if not paused:
                frame_accumulator += dt * video_fps
                while frame_accumulator >= 1.0:
                    frame_accumulator -= 1.0
                    frame_idx = (frame_idx + 1) % num_frames

            screen.blits(build_blit_list(ascii_frames[frame_idx], glyph_surfaces))

        pygame.display.flip()

    pygame.quit()


if __name__ == "__main__":
    main()

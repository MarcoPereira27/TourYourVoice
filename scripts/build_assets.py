"""Turn the 2019 assets in legacy/ into what the revamp loads, in public/assets/.

Run once after changing anything in legacy/:  python3 scripts/build_assets.py
Needs Pillow, numpy and ffmpeg. The output is committed, so a normal build
does not need any of them.

What it does:
- PNGs are copied under ASCII names (spaces become _, accents dropped).
- Animated GIFs become one still frame plus a spritesheet of only the part
  that moves, so no texture is bigger than phones allow.
- The five dialogue portraits are cut out of the old dialogue PNGs.
- The player walk frames are packed into one spritesheet.
- Audio becomes 96k MP3, which every current browser plays (the two WAVs alone
  were 109 MB).
- Videos are copied as they are.
- src/assets-manifest.json lists every texture, animation, sound and video.
"""
import json
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "legacy"
OUT = ROOT / "public" / "assets"

# 800x800 exports that nothing uses, and the old baked-text dialogue images
# (their text lives in src/content/script.ts now, their portraits are cut below).
SKIP_IMAGES = {
    "imagens/geral/walking front/front1.png",
    "imagens/geral/walking front/front2.png",
    "imagens/geral/walking front/front3.png",
    "imagens/geral/walking front/front4.png",
    "imagens/geral/walking back/frontfrente1.png",
    "imagens/geral/walking back/frontfrente2.png",
    "imagens/geral/walking back/frontfrente3.png",
    "imagens/geral/walking back/frontfrente4.png",
    "imagens/motel/og.png",
    "imagens/motel/sofas e mesa.png",
    "imagens/restaurante/ops.png",
    "imagens/restaurante/mesa1.png",
    "imagens/restaurante/mesa2.png",
}

PORTRAITS = {
    "singer": "carrinha/dialogo1_carrinha.png",
    "waiter": "restaurante/dialogo2_restaurante.png",
    "virgilio": "motel/dialogo1_motel.png",
    "receptionist": "motel/dialogo3_motel.png",
    "fan": "corredor/dialogo1_corredor.png",
}

# Old folder -> direction the frames face.  W used "walking front" (the
# character seen from behind, walking away) and S used "walking back".
WALK = {"up": "walking front", "down": "walking back", "left": "walking left", "right": "walking right"}

MAX_SHEET = 2048


def ascii_name(path: str) -> str:
    norm = unicodedata.normalize("NFKD", path).encode("ascii", "ignore").decode()
    return norm.replace(" ", "_").lower()


RENAME = {"intro/intro narrativa.png.png": "intro/bg"}


def key_for(rel: str) -> str:
    """imagens/carrinha/cenas sem cena.png -> carrinha/cenas_sem_cena"""
    if rel in RENAME:
        return RENAME[rel]
    p = ascii_name(rel)
    if p.startswith("imagens/"):
        p = p[len("imagens/"):]
    return p.rsplit(".", 1)[0]


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def build_gif(src: Path, key: str, manifest: dict):
    im = Image.open(src)
    frames, durations = [], []
    for i in range(im.n_frames):
        im.seek(i)
        frames.append(np.array(im.convert("RGBA")))
        durations.append(im.info.get("duration") or 100)
    stack = np.stack(frames)
    changed = np.any(stack != stack[0], axis=(0, 3))
    ys, xs = np.nonzero(changed)
    if len(xs) == 0:
        x0, y0, x1, y1 = 0, 0, 1, 1
    else:
        x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    fw, fh = x1 - x0, y1 - y0
    cols = max(1, min(len(frames), MAX_SHEET // fw))
    rows = (len(frames) + cols - 1) // cols
    base = Image.fromarray(frames[0])
    base_path = OUT / "img" / f"{key}.png"
    base_path.parent.mkdir(parents=True, exist_ok=True)
    base.save(base_path, optimize=True)
    manifest["images"][key] = f"img/{key}.png"
    if rows * fh > MAX_SHEET:
        # The whole frame changes (dithered palette shifts): a looping video is
        # far smaller than any spritesheet. The still frame stays as a poster.
        dst = OUT / "video" / f"{key}.mp4"
        dst.parent.mkdir(parents=True, exist_ok=True)
        run(["ffmpeg", "-y", "-i", str(src), "-movflags", "+faststart", "-pix_fmt", "yuv420p",
             "-c:v", "libx264", "-crf", "20", "-an", str(dst)])
        manifest["video"][key] = f"video/{key}.mp4"
        return
    sheet = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        crop = Image.fromarray(f[y0:y1, x0:x1])
        sheet.paste(crop, ((i % cols) * fw, (i // cols) * fh))
    sheet_path = OUT / "img" / f"{key}.anim.png"
    sheet.save(sheet_path, optimize=True)
    manifest["anims"][key] = {
        "sheet": f"img/{key}.anim.png",
        "x": x0, "y": y0, "frameWidth": fw, "frameHeight": fh,
        "frames": len(frames), "durations": durations,
        "width": base.width, "height": base.height,
    }


def build_images(manifest: dict):
    for src in sorted(list((SRC / "imagens").rglob("*")) + list((SRC / "intro").rglob("*"))):
        if not src.is_file():
            continue
        rel = src.relative_to(SRC).as_posix()
        if rel in SKIP_IMAGES or "/dialogos/" in rel or "/1x/" in rel or "walking " in rel:
            continue
        key = key_for(rel)
        if src.suffix == ".gif":
            build_gif(src, key, manifest)
        elif src.suffix == ".png":
            dst = OUT / "img" / f"{key}.png"
            dst.parent.mkdir(parents=True, exist_ok=True)
            Image.open(src).save(dst, optimize=True)
            manifest["images"][key] = f"img/{key}.png"


def build_portraits(manifest: dict):
    d = SRC / "imagens" / "geral" / "dialogos"
    for name, rel in PORTRAITS.items():
        im = Image.open(d / rel).convert("RGBA")
        a = np.array(im).astype(int)
        reg = a[6:98, 6:110, :3]
        black = reg.sum(axis=2) < 120
        cols = np.nonzero(black.sum(axis=0) > 55)[0] + 6
        rows = np.nonzero(black.sum(axis=1) > 55)[0] + 6
        x0, x1, y0 = int(cols.min()), int(cols.max()), int(rows.min())
        size = x1 - x0 + 1
        crop = im.crop((x0, y0, x0 + size, y0 + size))
        dst = OUT / "img" / "portraits" / f"{name}.png"
        dst.parent.mkdir(parents=True, exist_ok=True)
        crop.save(dst, optimize=True)
        manifest["images"][f"portraits/{name}"] = f"img/portraits/{name}.png"


def build_title_card(manifest: dict):
    """The red name card from the name screen, without the baked Portuguese title."""
    im = Image.open(SRC / "intro" / "onlynome.png").convert("RGBA")
    dst = OUT / "img" / "intro" / "card.png"
    im.crop((264, 236, 528, 572)).save(dst, optimize=True)
    manifest["images"]["intro/card"] = "img/intro/card.png"


def build_player(manifest: dict):
    fw, fh = 71, 171
    sheet = Image.new("RGBA", (fw * 4, fh * 4), (0, 0, 0, 0))
    for row, (direction, folder) in enumerate(WALK.items()):
        for col in range(4):
            im = Image.open(SRC / "imagens" / "geral" / folder / f"Prancheta {col + 1}.png").convert("RGBA")
            # bottom-centre align, frames are 70 or 71 wide and 170 or 171 tall
            sheet.paste(im, (col * fw + (fw - im.width) // 2, row * fh + fh - im.height))
    dst = OUT / "img" / "player.png"
    sheet.save(dst, optimize=True)
    manifest["sheets"]["player"] = {
        "path": "img/player.png", "frameWidth": fw, "frameHeight": fh,
        "rows": list(WALK.keys()), "frames": 4,
    }


def build_audio(manifest: dict):
    for src in sorted((SRC / "sons").rglob("*")):
        if not src.is_file():
            continue
        key = ascii_name(src.relative_to(SRC / "sons").as_posix()).rsplit(".", 1)[0]
        dst = OUT / "audio" / key
        dst.parent.mkdir(parents=True, exist_ok=True)
        run(["ffmpeg", "-y", "-i", str(src), "-vn", "-c:a", "libmp3lame", "-b:a", "96k", f"{dst}.mp3"])
        manifest["audio"][key] = f"audio/{key}.mp3"


def build_video(manifest: dict):
    videos = {
        "narrative": "intro/video_narrativa.mp4",
        "drive": "imagens/cutscene1/cutscene1.mp4",
        "ending_good": "imagens/palco/good_ending.mp4",
        "ending_bad": "imagens/palco/bad_ending.mp4",
    }
    for key, rel in videos.items():
        dst = OUT / "video" / f"{key}.mp4"
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SRC / rel, dst)
        manifest["video"][key] = f"video/{key}.mp4"


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    manifest = {"images": {}, "anims": {}, "sheets": {}, "audio": {}, "video": {}}
    build_images(manifest)
    build_portraits(manifest)
    build_title_card(manifest)
    build_player(manifest)
    if "--no-audio" not in sys.argv:
        build_audio(manifest)
    build_video(manifest)
    (ROOT / "src" / "assets-manifest.json").write_text(json.dumps(manifest, indent=1, sort_keys=True) + "\n")
    size = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    print(f"public/assets: {len(manifest['images'])} images, {len(manifest['anims'])} animations, "
          f"{len(manifest['audio'])} sounds, {len(manifest['video'])} videos, {size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()

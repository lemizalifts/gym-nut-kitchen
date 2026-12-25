"""Builds pics/ (one food photo per kind) from the list tools/pics.tsv, and onboard/ (the photos of the first questions) from tools/onboard-pics.tsv.
python3 tools/make-pics.py <folder with the originals> [kind ...]   (needs Pillow; an original that is not in the folder is downloaded to it)
A row of the list: kind, page of the photo, address of the original, licence, camera in the file, day its record was read (the site's API), and the cut: centre x, centre y and width, as parts of the photo.
pics/<kind>.webp is 360 x 256. The list of onboard/ has its own size at the end of each row. A photo without a camera name in its file is not used: see THIRD_PARTY_NOTICES.md."""
import csv, pathlib, sys, time, urllib.request
from PIL import Image, ImageCms, ImageOps
import io

ROOT = pathlib.Path(__file__).resolve().parent.parent
AGENT = "GymNutKitchen (https://lemizalifts.github.io/gym-nut-kitchen/)"
SRGB = ImageCms.createProfile("sRGB")

def original(row, folder):
    file = folder / row["page"].rstrip("/").rsplit("/", 1)[1].replace("File:", "")
    if not file.exists():
        ask = urllib.request.Request(row["image"], headers={"User-Agent": AGENT})
        file.write_bytes(urllib.request.urlopen(ask, timeout=120).read())
        time.sleep(1)
    im = Image.open(file)
    if not str(im.getexif().get(271, "")).strip("\0 "): sys.exit(f"{row['kind']}: no camera name in {file}")
    profile = im.info.get("icc_profile")
    im = ImageOps.exif_transpose(im).convert("RGB")
    return ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(profile)), SRGB) if profile else im

def cut(im, x, y, width, size):
    """A box with the shape of size round x, y; moved, and only then made smaller, so that it stays in the photo."""
    w = min(width * im.width, im.width, im.height * size[0] / size[1])
    h = w * size[1] / size[0]
    left = min(max(x * im.width - w / 2, 0), im.width - w)
    top = min(max(y * im.height - h / 2, 0), im.height - h)
    return im.resize(size, Image.LANCZOS, (left, top, left + w, top + h), reducing_gap=3)

def main():
    folder = pathlib.Path(sys.argv[1]); only = sys.argv[2:]
    for name in ("pics", "onboard"):
        rows = list(csv.DictReader(open(ROOT / f"tools/{'' if name == 'pics' else 'onboard-'}pics.tsv", encoding="utf-8"), delimiter="\t"))
        out = ROOT / name; out.mkdir(exist_ok=True)
        for row in rows:
            if only and row["kind"] not in only: continue
            im = original(row, folder)
            x, y, width = float(row["x"]), float(row["y"]), float(row["width"])
            size = tuple(map(int, row.get("size", "360x256").split("x")))
            cut(im, x, y, width, size).save(out / f"{row['kind']}.webp", quality=72, method=6)
        names = {row["kind"] for row in rows}
        for file in out.glob("*.webp"):
            if file.stem not in names: file.unlink()
        print(name, len(rows), "photos,", sum(f.stat().st_size for f in out.glob("*.webp")) // 1024, "KB")

if __name__ == "__main__": main()

"""Rogne le blanc en bas des captures pour le rapport (copies dans shots-cropped/)."""
import glob, os
from PIL import Image, ImageChops
os.makedirs("shots-cropped", exist_ok=True)
for f in glob.glob("../screenshots/demo/*.png"):
    im = Image.open(f).convert("RGB")
    bg = Image.new("RGB", im.size, (255, 255, 255))
    bbox = ImageChops.difference(im, bg).getbbox()
    h = min(im.height, (bbox[3] + 40) if bbox else im.height)
    name = os.path.basename(f)
    if "Keycloak" in f or "keycloak" in f:  # fond sombre: ne pas rogner
        h = im.height
    elif name.startswith("D1"):  # Eureka: tableau des instances
        h = 790
    elif name.startswith("D3"):  # liste des comptes: les premieres lignes suffisent
        h = 440
    elif name.startswith("E2"):
        h = 530
    elif name.startswith("E3"):
        h = 560
    elif name.startswith("E8"):
        h = 520
    elif name.startswith("D2"):
        h = im.height
    im.crop((0, 0, im.width, h)).save(os.path.join("shots-cropped", os.path.basename(f)))
    print(os.path.basename(f), im.size, "->", (im.width, h))

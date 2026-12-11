"""Create public-safe copies of the supplied photos and the four Drive groups."""
from pathlib import Path
import sys

from PIL import Image, ImageOps
from pillow_heif import register_heif_opener


SOURCE = Path(sys.argv[1])
DRIVE = Path(sys.argv[2])
DESTINATION = Path(__file__).resolve().parents[1] / 'public' / 'photos'
STEM = 'WhatsApp Image 2026-12-11 at 7.47.29 PM'
PLANS = ['20261211_154835.jpg', 'IMG_0129.JPG', 'IMG_0858.HEIC', 'IMG_0252.JPG']
GALLERY = [
    [('20261211_155006.jpg', .075), ('20261211_155020.jpg', .125)],
    [('IMG_0128.JPG', .03), ('IMG_0130.JPG', 0), ('IMG_0132.JPG', .032), ('IMG_0133.JPG', .27)],
    [('IMG_0859.HEIC', .19), ('IMG_0861.HEIC', .145), ('IMG_0863.HEIC', 0)],
    [('IMG_0250.JPG', .04), ('IMG_0253.JPG', .15), ('IMG_0254.JPG', 0), ('IMG_0255.JPG', .04), ('IMG_0256.JPG', 0), ('IMG_0257.JPG', 0)],
]
DETAILS = [
    (4, (0, 65, 1580, 1200)),
    (3, (0, 154, 1550, 1132)),
    (2, (78, 182, 1420, 1200)),
    (1, (26, 166, 1572, 1168)),
]


def open_image(path):
    with Image.open(path) as image:
        return ImageOps.exif_transpose(image).convert('RGB')


def save(image, name, width):
    image.thumbnail((width, width), Image.Resampling.LANCZOS)
    sanitized = Image.new('RGB', image.size)
    sanitized.paste(image)
    sanitized.save(DESTINATION / f'{name}.webp', 'WEBP', quality=87, method=6)


DESTINATION.mkdir(parents=True, exist_ok=True)
register_heif_opener()
for group, ((suffix, crop), top_view, angles) in enumerate(zip(DETAILS, PLANS, GALLERY), 1):
    source_group = DRIVE / str(group)
    plan = open_image(source_group / top_view)
    if group == 3:
        plan = plan.transpose(Image.Transpose.ROTATE_90)
    save(plan, f'2d-{group}-plan', 1500)
    detail = open_image(SOURCE / f'{STEM} ({suffix}).jpeg').crop(crop)
    save(detail.copy(), f'2d-{group}-thumb', 400)
    save(detail, f'2d-{group}-model', 1280)
    for angle, (name, trim) in enumerate(angles, 2):
        image = open_image(source_group / name)
        if trim:
            image = image.crop((0, round(image.height * trim), image.width, image.height))
        save(image, f'2d-{group}-model-{angle}', 1280)

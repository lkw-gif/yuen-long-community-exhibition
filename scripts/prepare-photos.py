"""Prepare exhibition crops from the five supplied photographs (Pillow / NumPy)."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageOps


SOURCE = Path(sys.argv[1])
DESTINATION = Path(__file__).resolve().parents[1] / 'public' / 'photos'
STEM = 'WhatsApp Image 2026-12-11 at 7.47.29 PM'
BOARDS = [
    [(82, 145), (759, 118), (622, 390), (63, 392)],
    [(831, 116), (1517, 61), (1544, 365), (834, 409)],
    [(102, 829), (794, 793), (713, 1092), (74, 1130)],
    [(934, 802), (1480, 763), (1420, 1031), (896, 1068)],
]
DETAILS = [
    (4, (0, 65, 1580, 1200)),
    (3, (0, 154, 1550, 1132)),
    (2, (78, 182, 1420, 1200)),
    (1, (26, 166, 1572, 1168)),
]


def open_image(suffix=''):
    with Image.open(SOURCE / f'{STEM}{suffix}.jpeg') as image:
        return ImageOps.exif_transpose(image).convert('RGB').resize((1600, 1200))


def rectify(image, source):
    width, height = 800, 430
    target = [(0, 0), (width - 1, 0), (width - 1, height - 1), (0, height - 1)]
    matrix, vector = [], []
    for (x, y), (u, v) in zip(target, source):
        matrix.extend(([x, y, 1, 0, 0, 0, -u*x, -u*y], [0, 0, 0, x, y, 1, -v*x, -v*y]))
        vector.extend((u, v))
    transform = np.linalg.solve(matrix, vector)
    return image.transform((width, height), Image.Transform.PERSPECTIVE, transform, Image.Resampling.BICUBIC)


def save(image, name, width):
    image.thumbnail((width, width), Image.Resampling.LANCZOS)
    sanitized = Image.new('RGB', image.size)
    sanitized.paste(image)
    sanitized.save(DESTINATION / f'{name}.webp', 'WEBP', quality=87, method=6)


DESTINATION.mkdir(parents=True, exist_ok=True)
overview = open_image()
for group, (corners, (suffix, crop)) in enumerate(zip(BOARDS, DETAILS), 1):
    save(rectify(overview, corners), f'2d-{group}-plan', 800)
    detail = open_image(f' ({suffix})').crop(crop)
    save(detail.copy(), f'2d-{group}-thumb', 400)
    save(detail, f'2d-{group}-model', 1280)

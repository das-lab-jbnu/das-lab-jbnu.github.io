#!/usr/bin/env python3
"""Create WebP full images and thumbnails without changing the source photos."""

import argparse
from datetime import date
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps, features


IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
OUTPUT_NAME = re.compile(r"--([0-9a-f]{20})\.webp$")
EVENT_FOLDER = re.compile(r"([0-9]{8})_[a-z0-9]+(?:_[a-z0-9]+)*")


def positive_integer(value):
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("must be a positive integer")
    return number


def quality(value):
    number = int(value)
    if not 1 <= number <= 100:
        raise argparse.ArgumentTypeError("must be between 1 and 100")
    return number


def thumbnail_path(full):
    return full.with_name(f"{full.stem}_thumb.webp")


def output_path(relative, output_dir, key, gallery_layout):
    if not gallery_layout:
        return output_dir / relative.parent / f"{relative.stem}--{key}.webp"

    event = relative.parts[0]
    match = EVENT_FOLDER.fullmatch(event)
    if len(relative.parts) < 2 or not match:
        raise ValueError("Gallery photos must be in a YYYYMMDD_event_name directory under the input directory.")
    compact_date = match[1]
    date.fromisoformat(f"{compact_date[:4]}-{compact_date[4:6]}-{compact_date[6:]}")
    stem = re.sub(r"[^a-z0-9]+", "-", relative.stem.lower()).strip("-")[:24].rstrip("-") or "photo"
    return output_dir / compact_date[:4] / event / f"{stem}--{key}.webp"


def save_variant(image, destination, max_dimension, image_quality):
    variant = image.copy()
    variant.thumbnail((max_dimension, max_dimension), Image.Resampling.LANCZOS)
    with TemporaryDirectory(dir=destination.parent) as temporary:
        pending = Path(temporary) / destination.name
        variant.save(pending, "WEBP", quality=image_quality, method=6)
        # Publish only a complete WebP, even when a conversion is interrupted.
        pending.replace(destination)


def optimize(args):
    input_dir = args.input.resolve()
    output_dir = args.output.resolve()
    if not input_dir.is_dir():
        raise ValueError(f"Input directory does not exist: {input_dir}")
    if input_dir.is_relative_to(output_dir) or output_dir.is_relative_to(input_dir):
        raise ValueError("Input and output must be separate, non-overlapping directories.")
    if not features.check("webp"):
        raise ValueError("The installed Pillow build does not support WebP.")

    sources = sorted(
        path for path in input_dir.rglob("*")
        if path.is_file() and not path.is_symlink() and path.suffix.lower() in IMAGE_EXTENSIONS
    )
    if not sources:
        print("No supported images found.")
        return 0

    existing = {}
    for path in sorted(output_dir.rglob("*.webp")):
        match = OUTPUT_NAME.search(path.name)
        if match and path.is_file() and not path.is_symlink():
            existing.setdefault(match[1], path)

    configurations = (
        (args.full_size, args.full_quality),
        (args.thumbnail_size, args.thumbnail_quality),
    )
    settings = f"webp-v1:{configurations}".encode()
    processed = {}
    input_bytes = 0
    errors = 0

    for source in sources:
        relative = source.relative_to(input_dir)
        try:
            original = source.read_bytes()
            key = sha256(settings + original).hexdigest()[:20]
            destination = output_path(relative, output_dir, key, args.gallery_layout)
            full = existing.get(key, destination)
            thumbnail = thumbnail_path(full)
            if key in processed:
                status = "duplicate"
            elif full.is_file() and thumbnail.is_file():
                status = "reused"
            else:
                status = "converted"
                full.parent.mkdir(parents=True, exist_ok=True)
                with Image.open(BytesIO(original)) as opened:
                    image = ImageOps.exif_transpose(opened)
                    transparent = "A" in image.getbands() or "transparency" in image.info
                    image = image.convert("RGBA" if transparent else "RGB")
                    image.info.clear()
                    for destination, (dimension, image_quality) in zip((full, thumbnail), configurations):
                        save_variant(image, destination, dimension, image_quality)

            full_bytes = full.stat().st_size
            thumbnail_bytes = thumbnail.stat().st_size
            existing[key] = full
            processed.setdefault(key, (len(original), full_bytes + thumbnail_bytes))
            input_bytes += len(original)
            print(f"{relative}: {len(original):,} B → {full_bytes:,} B full + {thumbnail_bytes:,} B thumbnail ({status})")
            print(f"  {full.relative_to(output_dir)}")
            print(f"  {thumbnail.relative_to(output_dir)}")
            if args.gallery_layout:
                print(f"  Source SHA-256: {sha256(original).hexdigest()}")
        except (OSError, ValueError, Image.DecompressionBombError) as error:
            print(f"{relative}: {error}", file=sys.stderr)
            errors += 1

    unique_input = sum(original for original, _ in processed.values())
    output_bytes = sum(optimized for _, optimized in processed.values())
    print(f"Processed {len(sources) - errors} of {len(sources)} files ({len(processed)} unique).")
    print(f"Input: {input_bytes:,} B total, {unique_input:,} B unique. Output: {output_bytes:,} B.")
    if input_bytes:
        print(f"Overall savings including deduplication: {1 - output_bytes / input_bytes:.1%}")
        print(f"Savings for unique images: {1 - output_bytes / unique_input:.1%}")
    return int(errors > 0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="directory containing original photos")
    parser.add_argument("output", type=Path, help="directory for optimized WebP files")
    parser.add_argument("--gallery-layout", action="store_true",
                        help="organize YYYYMMDD_event_name input folders into year/event output folders")
    parser.add_argument("--full-size", type=positive_integer, default=1600, help="maximum full-image edge (default: 1600)")
    parser.add_argument("--full-quality", type=quality, default=80, help="WebP full-image quality (default: 80)")
    parser.add_argument("--thumbnail-size", type=positive_integer, default=480, help="maximum thumbnail edge (default: 480)")
    parser.add_argument("--thumbnail-quality", type=quality, default=75, help="WebP thumbnail quality (default: 75)")
    args = parser.parse_args()
    try:
        return optimize(args)
    except ValueError as error:
        parser.error(str(error))


if __name__ == "__main__":
    sys.exit(main())

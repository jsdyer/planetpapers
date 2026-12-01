"""Draw two discs at the radius ratio reported by the NASA default solution."""
from PIL import Image, ImageDraw, ImageFont


def font(size, bold=False):
    try:
        return ImageFont.truetype("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf", size)
    except OSError:
        return ImageFont.load_default(size=size)


def radius_chart(path, name, ratio, displayed, retrieved):
    image = Image.new("RGB", (1200, 630), "#112733")
    draw = ImageDraw.Draw(image)
    paper, secondary = "#f5f1d9", "#c5d6cf"
    title = f"Earth and {name}"
    size = 48
    while size > 24 and draw.textlength(title, font=font(size, True)) > 1075:
        size -= 2
    draw.text((62, 33), title, fill=paper, font=font(size, True))
    draw.text((64, 108), "Relative size by measured radius", fill=secondary, font=font(28))
    scale = 141 / max(1, ratio)
    radius_unit = "Earth radius" if displayed == "1" else "Earth radii"
    for cx, r, label, radius, fill in [(313, scale, "Earth", "1 Earth radius", "#8dd5c8"),
                                        (877, ratio * scale, name, f"{displayed} {radius_unit}", "#ecc787")]:
        cy = 326
        draw.ellipse((cx-r, cy-r, cx+r, cy+r), fill=fill)
        draw.line((cx, cy, cx+r, cy), fill="#18363e", width=4)
        draw.ellipse((cx-5, cy-5, cx+5, cy+5), fill="#18363e")
        label_size = 34
        while label_size > 18 and draw.textlength(label, font=font(label_size, True)) > 485:
            label_size -= 2
        draw.text((cx, 487), label, anchor="mt", fill=paper, font=font(label_size, True))
        draw.text((cx, 538), radius, anchor="mt", fill=secondary, font=font(28))
    draw.text((62, 606), f"NASA Exoplanet Archive · Default solution · Snapshot {retrieved}", anchor="ls", fill=secondary, font=font(22))
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "PNG")

#!/usr/bin/env python3
"""Build Planet Papers from the saved NASA snapshot and render its size comparisons offline."""
import ctypes
import gzip
from html import escape
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
from urllib.parse import urlsplit

from records import home_clock, publish

ROOT = Path(__file__).resolve().parents[1]
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def metadata(root=ROOT):
    tool = json.loads((root / "tool.json").read_text(encoding="utf-8"))
    required = {"id", "title", "description", "category", "tags", "icon", "url", "source", "hosting", "access", "data_info", "result_directory"}
    if not isinstance(tool, dict) or set(tool) != required:
        raise ValueError("tool.json has missing or unknown fields")
    for key in required - {"tags", "data_info", "result_directory"}:
        if not isinstance(tool[key], str) or not tool[key].strip():
            raise ValueError(f"tool.json: {key} must be a nonempty string")
    if not SLUG.fullmatch(tool["id"]) or tool["url"] != f'/{tool["id"]}/' or tool["hosting"] != "project":
        raise ValueError("Use a lowercase tool ID, matching /id/ URL and project hosting")
    if not isinstance(tool["tags"], list) or not all(isinstance(t, str) and t.strip() for t in tool["tags"]):
        raise ValueError("tags must be an array of nonempty strings")
    if tool["access"] != "browser":
        raise ValueError("This starter produces an immediately usable browser tool; use access: browser")
    directory = tool["result_directory"]
    if not isinstance(directory, dict) or directory.get("path") != "records/" or not directory.get("title"):
        raise ValueError("Expected the published planet records directory")
    info = tool["data_info"]
    if (not isinstance(info, dict) or info.get("mode") not in ("snapshot", "live", "local", "reference", "mixed")
            or not isinstance(info.get("detail"), str) or not info["detail"].strip()):
        raise ValueError("Describe the tool's inputs for its homepage card in data_info")
    guide = (root / "README.md").read_text(encoding="utf-8")
    begin, end = "<!-- coolcode:guide -->", "<!-- /coolcode:guide -->"
    if guide.count(begin) != 1 or guide.count(end) != 1 or not guide.partition(begin)[2].partition(end)[0].strip() or guide.index(begin) > guide.index(end):
        raise ValueError("Include a practical README note between the coolcode:guide markers")
    source = urlsplit(tool["source"])
    if source.scheme != "https" or not source.hostname or source.username is not None or any(c.isspace() for c in tool["source"]) or "\\" in tool["source"]:
        raise ValueError("source must be an HTTPS URL without credentials or whitespace")
    return tool


def discovery_panel(data):
    """Render even the small discovery classes, including examples outside the profile directory."""
    modes = {"Transit": "transit", "Radial Velocity": "velocity", "Astrometry": "astrometry",
             "Imaging": "imaging", "Transit Timing Variations": "timing"}
    total, methods = data["total"], data["methods"]
    if not total or sum(row["count"] for row in methods) != total:
        raise ValueError("Discovery counts do not match the archive total")
    date = escape(data["retrieved"])
    cards, rows = [], []
    for row in methods:
        method, count = escape(row["method"]), row["count"]
        key = modes.get(method, "")
        fraction = count / total
        share = f"{fraction:.2%}" if fraction >= .0001 else "&lt;0.01%"
        examples = " · ".join(
            f'<a href="{escape(item["url"])}" target="_blank" rel="noopener">{escape(item["name"])}</a> ({int(item["year"])})'
            for item in row["examples"]
        )
        if key:
            hide = "" if key == "transit" else " hidden"
            cards.append(
                f'<div data-discovery="{key}"{hide}><p><strong>{share}</strong> of confirmed planets '
                f'were discovered by {method.lower()} ({count:,} of {total:,}).</p>'
                + (f'<p>Examples · {examples}</p>' if examples else "") + '</div>'
            )
        rows.append(
            f'<tr data-row="{key}"><th scope="row">{method}<i aria-hidden="true" style="width:{fraction:.6%}"></i></th>'
            f'<td>{count:,}</td><td>{share}</td><td>{examples}</td></tr>'
        )
    if len(cards) != len(modes):
        raise ValueError("Missing an illustrated discovery method")
    return (
        '<div class="discoveries">' + "".join(cards)
        + f'<details><summary>Compare all {len(rows)} discovery methods · NASA archive, {date}</summary>'
        + '<p>Each planet counts once, under the discovery method listed by the NASA Exoplanet Archive. '
        'Other methods may have helped confirm it or measure its properties. Examples link to real discoveries. '
        'Choose a method above to explore its signal.</p>'
        '<table><caption>Discovery share among all confirmed planets in the archive</caption>'
        '<thead><tr><th>Method</th><th>Planets</th><th>Share</th><th>Examples and discovery years</th></tr></thead>'
        '<tbody>' + "".join(rows) + '</tbody></table>'
        f'<p>Percentages are rounded. <a href="{escape(data["source"])}" target="_blank" rel="noopener">'
        'Get current counts from NASA (CSV)</a> · <a href="./data/discoveries.json" target="_blank" rel="noopener">'
        'View the saved counts and examples (JSON)</a></p></details></div>'
    )


def install(stage, output):
    if not output.exists():
        stage.rename(output)
        return
    # GitHub Pages builds on Linux. A directory exchange keeps the previous
    # complete tree readable until the new tree is available, even on failure.
    libc = ctypes.CDLL(None, use_errno=True)
    if hasattr(libc, "renameat2"):
        result = libc.renameat2(-100, os.fsencode(stage), -100, os.fsencode(output), 2)
    elif hasattr(libc, "renamex_np"):
        result = libc.renamex_np(os.fsencode(stage), os.fsencode(output), 2)
    else:
        # The Pages artifact is staged completely on these platforms as well.
        previous = stage.parent / "previous"
        output.rename(previous)
        try:
            stage.rename(output)
        except OSError:
            previous.rename(output)
            raise
        return
    if result:
        error = ctypes.get_errno()
        raise OSError(error, os.strerror(error))


def build(root=ROOT):
    tool = metadata(root)
    output = root / "dist"
    if output.is_symlink():
        raise ValueError("dist must not be a symlink")
    web = root / "web"
    if web.is_symlink() or any(p.is_symlink() for p in web.rglob("*")):
        raise ValueError("web/ must not contain symlinks")
    with tempfile.TemporaryDirectory(prefix=".planetpapers-build-", dir=root) as temporary:
        stage = Path(temporary) / "site"
        shutil.copytree(web, stage)
        for archive in (stage / "data").glob("*.json.gz"):
            with gzip.open(archive, "rb") as source:
                archive.with_suffix("").write_bytes(source.read())
            archive.unlink()
        index = stage / "index.html"
        page = index.read_text(encoding="utf-8")
        for token, key in {"TITLE": "title", "DESCRIPTION": "description", "TOOL_ID": "id", "SOURCE_URL": "source"}.items():
            placeholder = "{{" + token + "}}"
            if placeholder not in page:
                raise ValueError(f"Missing template placeholder: {placeholder}")
            page = page.replace(placeholder, escape(tool[key], quote=True))
        discoveries = json.loads((stage / "data/discoveries.json").read_text(encoding="utf-8"))
        page = page.replace("{{DISCOVERIES}}", discovery_panel(discoveries))
        page = page.replace("{{HOME_CLOCK}}", home_clock(stage))
        if re.search(r"\{\{[A-Z_]+\}\}", page):
            raise ValueError("Unresolved template placeholder in web/index.html")
        index.write_text(page, encoding="utf-8")
        (stage / ".nojekyll").touch()
        profiles, urls = publish(stage)
        install(stage, output)
    print(f'Built {profiles:,} planet comparison profiles and {urls:,} sitemap URLs for {tool["id"]}')


if __name__ == "__main__":
    try:
        build()
    except (OSError, ValueError) as exc:
        raise SystemExit(f"Build failed: {exc}")

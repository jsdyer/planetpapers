import json
import re
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import ROOT, build, metadata
import canada


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        shutil.copytree(ROOT / "web", self.root / "web")
        shutil.copyfile(ROOT / "tool.json", self.root / "tool.json")
        shutil.copyfile(ROOT / "README.md", self.root / "README.md")

    def test_sky_chart_uses_the_two_july_positions_and_opposite_background_motion(self):
        self.assertEqual(canada.FIRST['b'], (1.471, .884))
        self.assertEqual(canada.LAST['d'], (-.208, -.582))
        self.assertNotIn('d', canada.FIRST)
        east, north = canada.background(canada.FIRST['b'])
        self.assertAlmostEqual(east, 1.040, places=3)
        self.assertAlmostEqual(north, 1.084, places=3)
        self.assertLess(canada.point((1,0))[0], canada.point((0,0))[0])
        self.assertLess(canada.point((0,1))[1], canada.point((0,0))[1])

    def edit(self, **changes):
        tool = json.loads((self.root / "tool.json").read_text())
        tool.update(changes)
        (self.root / "tool.json").write_text(json.dumps(tool))

    def test_build_is_scoped_to_web_and_escapes_metadata(self):
        (self.root / "private.txt").write_text("must not publish")
        self.edit(title='<img src=x onerror="bad()">')
        build(self.root)
        page = (self.root / "dist/index.html").read_text()
        self.assertIn('&lt;img', page)
        self.assertNotIn('<img src=x', page)
        self.assertIn('<img src="./pds70.jpg"', page)
        self.assertNotIn('{{', page)
        self.assertIn('href="./style.css"', page)
        self.assertFalse((self.root / "dist/private.txt").exists())
        self.assertTrue((self.root / "dist/.nojekyll").exists())

    def test_permanent_records_are_reachable_from_browse_and_match_the_sitemap(self):
        (self.root / "web/preview-planets.json").write_text('["Kepler-1868 b"]')
        build(self.root)
        site = self.root / "dist"
        base = "https://coolcode.ca/planetpapers/"
        namespace = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        locations = [el.text for el in ET.parse(site / "sitemap.xml").findall("s:url/s:loc", namespace)]
        self.assertEqual(len(locations), len(set(locations)))
        self.assertIn(base+"webb-observing-time/", locations)
        locations.remove(base+"webb-observing-time/")
        locations.remove(base+"canadian-discoveries/")
        locations.remove(base+"find-transit/")
        self.assertIn('Find this planet', (site / 'find-transit/index.html').read_text())
        canada_page = (site / "canadian-discoveries/index.html").read_text()
        lookup = json.loads((site / "data/catalogue.json").read_text())
        giant = (site / "records/planets/kepler-14-b/index.html").read_text()
        self.assertIn("second star", giant)
        self.assertNotIn("find-transit/", giant)
        self.assertEqual(lookup['transits'], ['Kepler-6 b','Kepler-7 b','TrES-2 b'])
        for name in lookup['transits']:
            profile=site/'records/planets'/lookup['profiles'][name]/'index.html'
            self.assertIn('find-transit/?planet='+name.replace(' ','+'), profile.read_text())
        self.assertIn("8.4 times Jupiter", giant)
        self.assertIn("1106.5510", giant)
        self.assertIn("Compare with ", giant)
        self.assertIn("stationary background stars", canada_page)
        self.assertIn("0.564 arcseconds for b", canada_page)
        self.assertIn("0.524 for c", canada_page)
        self.assertIn("Why no diamond for d?", canada_page)
        self.assertEqual(len(lookup["canada"]),9)
        for name, (anchor, _, _) in lookup["canada"].items():
            self.assertIn(f'id="{anchor}"', canada_page)
            self.assertIn(name.replace(" ", "+")+"&amp;metric=", canada_page)
            if name in lookup["profiles"]:
                profile = site / "records/planets" / lookup["profiles"][name] / "index.html"
                self.assertIn("canadian-discoveries/#"+anchor, profile.read_text())
        for slug in ("hd-189733-b", "trappist-1-e"):
            self.assertIn("webb-observing-time/?example=", (site / "records/planets" / slug / "index.html").read_text())
        self.assertTrue(all(url.startswith(base+"records/") for url in locations))
        expected = {url[len(base):] for url in locations} - {""}
        catalogue = json.loads((site / "data/catalogue.json").read_text())
        profiles = {"records/planets/"+slug+"/" for slug in catalogue["profiles"].values()}
        self.assertEqual(profiles, {p for p in expected if p.startswith("records/planets/")})
        self.assertLess(len(profiles), len(catalogue["names"]))
        seen, queue = set(), ["records/"]
        titles, headings = set(), set()
        index_rows, back_links = set(), set()
        while queue:
            path = queue.pop()
            if path in seen:
                continue
            seen.add(path)
            body = (site / path / "index.html").read_text()
            self.assertIn(f'<link rel="canonical" href="{base}{path}">', body)
            for tag, values in [('title', titles), ('h1', headings)]:
                label = re.search(f'<{tag}>(.*?)</{tag}>', body)[1].casefold()
                self.assertNotIn(label, values, path)
                values.add(label)
            if path in profiles:
                slug = path.split('/')[-2]
                for directory, anchor in re.findall(r'href="\.\./\.\./\.\./(records/measurements/[^#]+)#(planet-[^"]+)"', body):
                    self.assertEqual(anchor, 'planet-'+slug)
                    back_links.add((directory,anchor))
                continue  # All profiles must also be discoverable through the thematic directories.
            index_rows.update((path, anchor) for anchor in re.findall(r'<li id="(planet-[^"]+)">', body))
            for relative in re.findall(r'<a href="([^"]+)"', body):
                url = urlsplit(urljoin(base+path, relative))
                if url.hostname == 'coolcode.ca' and url.path.startswith('/planetpapers/records/'):
                    queue.append(url.path[len('/planetpapers/'):])
        self.assertEqual(seen, expected)
        self.assertTrue(index_rows)
        self.assertEqual(index_rows, back_links)
        pds = (site / 'records/planets/pds-70-b/index.html').read_text()
        self.assertIn('PDS 70 b mass estimates by study', pds)
        self.assertRegex(pds, r'Compare the archive default mass estimates for PDS 70 b .*?href="\.\./[^/]+/#mass"')
        self.assertTrue((site / "orbit.svg").is_file())
        for html in site.rglob("*.html"):
            icon = re.search(r'<link rel="icon" type="image/svg\+xml" href="([^"]+)"', html.read_text())
            self.assertIsNotNone(icon, html)
            self.assertEqual((html.parent / icon[1]).resolve(), site / "orbit.svg")
        sample = (site / "records/planets/trappist-1-e/index.html").read_text()
        self.assertIn('0.692 ± 0.022 Earth masses', sample)
        self.assertIn('Gillon et al. 2017', sample)
        self.assertIn('Agol et al. 2021', sample)
        self.assertIn('metric=radius', sample)
        self.assertNotIn('property="og:image"', sample)
        self.assertIn('TRAPPIST-1 e vs Earth', sample)
        self.assertIn('per orbit · Planet Papers</title>', sample)
        self.assertIn('href="#orbit-clock"', sample)
        self.assertIn('id="orbit-clock"', sample)
        self.assertIn('orbits TRAPPIST-1 in about', sample)
        self.assertIn('href="../trappist-1-f/"', sample)
        self.assertIn('href="../../../?transit=TRAPPIST-1+e#play"', sample)
        self.assertIn('href="../../../?planet=TRAPPIST-1+e&amp;metric=mass-radius#measurements"', sample)
        transits = json.loads((site / "data/transits.json").read_text())
        radius, slug, ref = transits["worlds"]["TRAPPIST-1 e"]
        shard = catalogue["names"]["TRAPPIST-1 e"]
        rows = json.loads((site/f"data/solutions-{shard}.json").read_text())["TRAPPIST-1 e"]
        default = next(row for row in rows if row[2])
        self.assertEqual(radius, default[4][0])
        self.assertEqual(transits["sources"][str(ref)], catalogue["references"][default[0]])
        self.assertEqual(slug, "trappist-1-e")
        self.assertNotIn("HD 181433 c", transits["worlds"])
        wobble = json.loads((site / "data/wobbles.json").read_text())
        self.assertEqual(wobble["worlds"]["TRAPPIST-1 e"], [default[3][0], default[5][0], slug, ref])
        self.assertEqual(wobble["sources"][str(ref)], catalogue["references"][ref])
        self.assertNotIn("HD 181433 c", wobble["worlds"])
        self.assertIn('method=velocity&amp;wobble=TRAPPIST-1+e#play', sample)
        self.assertIn('method=astrometry&amp;wobble=TRAPPIST-1+e#play', sample)
        self.assertIn('href="#size-source"', sample)
        self.assertIn('id="size-source"', sample)
        self.assertNotIn('class="radius-pair"', (site/'records/planets/hd-181433-c/index.html').read_text())
        route = 'records/planets/kepler-1868-b/'
        page = (site / route / 'index.html').read_text()
        self.assertIn('Other planets in the same papers', page)
        self.assertIn(f'property="og:image" content="{base}{route}radius-comparison.png"', page)
        self.assertIn('<img src="radius-comparison.png"', page)
        self.assertTrue((site / route / 'radius-comparison.png').is_file())
        self.assertIn('Copy planet measurement citation', page)
        self.assertIn('Archive DOI 10.26133/NEA12', page)

    def test_url_matches_tool_id(self):
        self.edit(url="/different/")
        with self.assertRaises(ValueError): metadata(self.root)

    def test_requires_a_source_sentence_and_a_guide_note(self):
        (self.root / "README.md").write_text("# A tool")
        with self.assertRaisesRegex(ValueError, "README note"):
            metadata(self.root)
        self.edit(data_info={"mode": "local", "detail": ""})
        with self.assertRaisesRegex(ValueError, "homepage card"):
            metadata(self.root)

    def test_browser_access_is_explicit(self):
        self.edit(access="install")
        with self.assertRaisesRegex(ValueError, "immediately usable"):
            metadata(self.root)

    def test_failed_build_keeps_existing_output(self):
        build(self.root)
        existing = (self.root / "dist/index.html").read_bytes()
        self.edit(source="javascript:bad()")
        with self.assertRaises(ValueError): build(self.root)
        self.assertEqual((self.root / "dist/index.html").read_bytes(), existing)


if __name__ == "__main__": unittest.main()

"""Exercise the built explorer at a project subpath in Chromium."""
from functools import partial
import json
import os
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import tempfile
from kepler_browser import check_kepler
from methods_browser import check_methods
from explorer_browser import check_explorer
from birthday_browser import check_birthdays
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_find_transit(page, home):
    page.goto(home)
    page.click('#kepler-start')
    page.wait_for_selector('#first circle')
    assert page.input_value('#planet') == 'Kepler-6 b'
    assert page.is_disabled('#reveal')
    page.locator('#cursor').press('ArrowRight')
    assert 'brightness' in page.inner_text('#reading')
    assert page.is_disabled('#reveal')
    # Click the dimmest real reading rather than an assumed pixel in the panel.
    box=page.locator('#first circle').evaluate_all(
        "els=>els.sort((a,b)=>b.cy.baseVal.value-a.cy.baseVal.value)[0].getBoundingClientRect().toJSON()")
    page.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2)
    assert '134.4135' in page.inner_text('#prediction')
    page.click('#reveal')
    assert '21 minutes after' in page.inner_text('#difference')
    assert page.get_attribute('#arcade','href') == '/sciencearcade/kepler/#predict=10874614-1'
    page.click('#again')
    assert page.is_hidden('#finish') and page.input_value('#pair') == '2'
    for name,slug,kic,number in [('Kepler-7 b','kepler-7-b',5780885,4),('TrES-2 b','tres-2-b',11446443,12)]:
        page.goto(home+'records/planets/'+slug+'/')
        page.locator('a[href*="find-transit/"]').click()
        page.wait_for_selector('#first circle')
        assert page.input_value('#planet') == name
        page.select_option('#pair',str(number))
        page.reload()
        page.wait_for_selector('#first circle')
        assert page.input_value('#pair') == str(number)
        page.click('#auto')
        page.click('#reveal')
        assert 'caught' in page.inner_text('#verdict')
        assert page.get_attribute('#arcade','href') == f'/sciencearcade/kepler/#predict={kic}-{number}'
        page.click('details summary')
        assert '1,639' in page.inner_text('#counts')
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.click('#papers')
        page.wait_for_selector('#kepler-match')
        assert page.input_value('#planet') == name and page.input_value('#metric') == '2'
        page.select_option('#planet','TRAPPIST-1 e')
        assert page.is_hidden('#kepler-match') and page.get_attribute('#kepler-match','href') is None


def check_canada(page, home):
    page.goto(home)
    page.locator(".ca-start").click()
    page.locator("#sky-controls").wait_for()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator('button[data-view=old]').press('Enter')
    assert page.locator('.sky-old').is_visible() and page.locator('.sky-new').is_hidden()
    assert page.locator('.sky-verdict').is_hidden()
    page.locator('#sky-next').click()
    assert page.locator('.sky-prediction').is_visible() and page.locator('.sky-new').is_hidden()
    page.locator('#sky-next').click()
    assert page.locator('.sky-new').is_visible() and 'green dots' in page.locator('#sky-reading').inner_text()
    assert page.locator('.sky-prediction').is_visible()
    assert page.locator('.sky-verdict').is_visible()
    assert 'two months' in page.locator('.sky-verdict').inner_text()
    assert page.locator('.sky-date').is_visible()
    page.locator('#sky-next').click()
    assert page.locator('.sky-verdict').is_hidden()
    page.locator('.ca-guide summary').click()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_role('link',name='HR 8799 d',exact=True).click()
    page.locator('#measurement-story a').wait_for()
    assert page.input_value('#planet') == 'HR 8799 d'
    assert page.locator('#measurement-story a').get_attribute('href').endswith('#hr-8799')
    page.locator('#canada-filter').check()
    page.reload()
    page.locator('#canada-filter').wait_for()
    assert page.is_checked('#canada-filter') and page.locator('#planet option').count() == 9
    page.fill('#search','HR8799 c')
    assert page.input_value('#planet') == 'HR 8799 c'
    page.fill('#search','Montreal')
    assert 'TOI-1452 b' in page.locator('#planet').inner_text()
    page.fill("#search","Mont-Mégantic")
    assert page.input_value("#planet") == "TOI-1452 b"
    page.fill('#search','Gamma Cephei')
    assert page.input_value('#planet') == 'gam Cep b'
    page.locator('#canada-story a').click()
    assert page.url.endswith('canadian-discoveries/#gamma')
    page.goto(home+'?canada=1')
    page.locator('#canada-filter').uncheck()
    page.fill('#search','TRAPPIST-1 e')
    assert page.input_value('#planet') == 'TRAPPIST-1 e' and page.locator('#canada-story').is_hidden()


def check_webb(page, home):
    page.goto(home+'webb-observing-time/')
    page.wait_for_selector('#amount')
    assert page.inner_text('#amount')=='$100,000'
    page.click('[data-example=large]')
    assert page.inner_text('#amount')=='$250,000'
    page.select_option('#role','other')
    assert page.inner_text('#amount')=='$35,000'
    assert '$215,000' in page.inner_text('#compare')
    page.click('[data-example=archive]')
    page.select_option('#role','lead')
    assert page.inner_text('#amount')=='$60,000'
    for key,amount in [('legacy','$120,000'),('survey','$60,000'),('very-small','$60,000'),('small','$85,000')]:
        page.select_option('#size',key)
        assert page.inner_text('#amount')==amount
    page.goto(page.locator('#share').get_attribute('href'))
    page.reload()
    page.wait_for_selector('#amount')
    assert page.input_value('#size')=='small'
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.get_by_role('link',name='Explore TRAPPIST-1 e').click()
    page.locator('a[href*="webb-observing-time"]').click()
    page.wait_for_selector('#amount')
    assert page.input_value('#size')=='regular'


def check_pairs(page, base):
    page.goto(base + '?planet=TRAPPIST-1+e&metric=mass-radius#measurements')
    page.wait_for_selector('#pair-menu')
    assert page.locator('#pair-grid button').count() >= 3
    assert 'Agol' in page.inner_text('#pair-source')
    assert page.inner_text('#pair-mass') == '0.692 ± 0.022'
    grimm = page.get_by_role('button', name=re.compile(r'Point .*Grimm'))
    grimm.press('Enter')
    assert 'Grimm' in page.inner_text('#pair-source')
    assert '0.772' in page.inner_text('#pair-mass') and '0.91' in page.inner_text('#pair-radius')
    assert page.inner_text('#pair-period') == 'Not reported'
    link = page.get_attribute('#pair-link','href')
    page.goto(link)
    page.wait_for_selector('#pair-menu')
    assert 'Grimm' in page.inner_text('#pair-source')
    assert page.url == link
    assert page.locator('#pair-source a').get_attribute('href').startswith('https://')
    page.locator('#pair-errors').check()
    assert page.locator('#pair-grid .pair-error.picked').count() == 2
    page.locator('#pair-count').click()
    assert page.locator('#pair-list tr').count() >= 5
    page.set_viewport_size({'width':320,'height':845})
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert page.locator('#pair-rows caption').bounding_box()['height']<140
    page.goto(base+'?planet=55+Cnc+e&metric=mass-radius&solution=stale#measurements')
    page.wait_for_selector('#pair-alert')
    page.locator('#pair-count').click()
    row = page.locator('#pair-list tr').filter(has_text='Nelson et al. 2014')
    assert 'Missing radius' in row.inner_text() and '8.09479' in row.inner_text()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.locator('#metric').select_option('0')
    page.wait_for_selector('#plot .dot')
    assert page.locator('#pair-panel').is_hidden()
    page.click('#show-pairs')
    page.wait_for_selector('#pair-menu')
    page.locator('#search').fill('HD 181433 c')
    page.locator('#pair-rows[open]').wait_for()
    assert page.locator('#pair-compare').is_hidden() and not page.locator('.pair-dot').count()
    page.select_option('#pair-world', 'K2-18 b')
    page.wait_for_selector('#pair-grid button')
    assert page.locator('#planet').input_value() == 'K2-18 b' and page.locator('#metric').input_value() == '4'
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.set_viewport_size({'width':1280,'height':1000})


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                check_birthdays(page, f"http://127.0.0.1:{server.server_port}/example-tool/")
                check_pairs(page, f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.get_by_text("0.692 ± 0.022", exact=True).wait_for()
                assert page.locator("#plot .dot").count() >= 3
                clock = page.locator("#orbit-clock")
                assert clock.locator('[data-clock-host]').inner_text() == 'Host · TRAPPIST-1'
                left, right = [node.bounding_box() for node in clock.locator('.clock-host').all()]
                assert left['x'] + left['width'] < right['x']
                assert clock.is_visible() and clock.bounding_box()["y"] < 250
                clock.get_by_role("button", name="Play orbit clock").click()
                page.wait_for_function("document.querySelector('#clock-elapsed').valueAsNumber > 0 && document.querySelector('#clock-elapsed').valueAsNumber < 365.25")
                clock.get_by_role("button", name="Pause orbit clock").click()
                clock.get_by_role("button", name="Planet year").click()
                assert clock.locator("[data-clock-planet]").inner_text() == "1"
                entry = clock.locator("[data-clock-entry]")
                entry.fill("730.5")
                assert clock.locator("[data-clock-earth]").inner_text() == "2"
                assert clock.locator("#clock-elapsed").get_attribute("max") == "730.5"
                entry.fill("-1")
                assert clock.locator("#day-error").is_visible()
                clock.get_by_role("button", name="Reset").click()
                assert not clock.locator("#day-error").is_visible()
                assert clock.locator("[data-clock-planet]").inner_text() == "0"
                assert clock.locator("#clock-elapsed").get_attribute("max") == "365.25"
                page.get_by_role("link", name="Kepler-1869 b", exact=True).click()
                page.get_by_role("heading", name="Kepler-1869 b · Orbital period").wait_for()
                clock.get_by_text("Kepler-1869 b", exact=True).first.wait_for()
                assert clock.locator("[data-clock-count]").inner_text() == "44.72"
                assert clock.locator('[data-clock-host]').inner_text() == 'Host · Kepler-1869'
                assert clock.locator("[data-clock-citation] a").get_attribute("href").startswith("https://")
                page.get_by_role("link", name="HD 181433 c", exact=True).click()
                page.get_by_role("heading", name="HD 181433 c · Orbital period").wait_for()
                clock.get_by_text("HD 181433 c", exact=True).first.wait_for()
                assert float(clock.locator("[data-clock-count]").inner_text()) < 1
                page.locator("#search").fill("Kepler-16 b")
                clock.get_by_text("Host pair · Kepler-16", exact=True).wait_for()
                assert clock.locator('[data-clock-kind]').get_attribute('data-clock-kind') == 'pair'
                page.locator("#search").fill("HD 106906 b")
                page.get_by_text("The archive has no unique measured default period for HD 106906 b.", exact=False).wait_for()
                assert not clock.is_visible()
                page.locator("#search").fill("TRAPPIST-1 e")
                page.locator("#metric").select_option("0")
                page.get_by_text("0.692 ± 0.022", exact=True).wait_for()
                assert clock.is_visible()
                assert page.locator("#plot").get_by_text("Not reported").count() >= 2
                page.locator("#metric").select_option("1")
                page.locator("#scale").get_by_text("Earth radii", exact=True).wait_for()
                page.locator("#search").fill("doesnotexist-example")
                page.get_by_text("No matching planet", exact=True).wait_for()
                page.locator("#search").fill("TRAPPIST-1 e")
                page.locator("#metric").select_option("0")
                page.get_by_text("0.692 ± 0.022", exact=True).wait_for()
                page.get_by_text("Find planets with narrower reported uncertainties", exact=True).click()
                page.locator("#ranking button").first.click()
                page.locator("#plot .dot").first.wait_for()
                page.get_by_text("Find planets with narrower reported uncertainties", exact=True).click()
                page.locator("#search").fill("TRAPPIST-1 e")
                page.get_by_text("0.692 ± 0.022", exact=True).wait_for()
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 320, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.locator(".jump-search[href='#search']").click()
                assert page.locator("#search").evaluate("e => document.activeElement === e")
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.evaluate("window.scrollTo(0, 0)")
                assert clock.locator("#clock-elapsed").bounding_box()["y"] < 650
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.get_by_role("link", name="Read the permanent comparison for TRAPPIST-1 e").click()
                page.get_by_role("heading", name="TRAPPIST-1 e", exact=True).wait_for()
                assert page.get_by_role("table").count() >= 2
                assert page.get_by_role("link", name="Agol et al. 2021").first.get_attribute("href").startswith("https://")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile-planet.png"), full_page=True)
                page.get_by_role("link", name="View the radius chart").click()
                # Navigation first renders the static Mass default. The URL selection
                # is applied after the catalogue loads, then the chart fetches its rows.
                page.locator("#scale").get_by_text("Earth radii", exact=True).wait_for()
                assert page.locator("#metric").input_value() == "1"
                assert page.locator("#planet").input_value() == "TRAPPIST-1 e"
                assert "metric=radius" in page.url
                page.reload()
                page.locator("#scale").get_by_text("Earth radii", exact=True).wait_for()
                page.locator("#search").fill("55 Cnc e")
                page.locator("#metric").select_option("2")
                page.get_by_role("heading", name="55 Cnc e · Orbital period").wait_for()
                assert "metric=orbital-period" in page.url
                page.get_by_role("link", name="Browse published measurements by planet").click()
                page.get_by_role("link", name="Orbital period", exact=True).click()
                page.get_by_role("navigation", name="Result pages").get_by_role("link", name="2", exact=True).click()
                listed_name = page.locator(".planet-list li a").first.inner_text()
                page.locator(".planet-list li a").first.click()
                assert page.url.endswith("#orbital-period")
                assert page.get_by_role("heading", name="Orbital period in days").count() == 1
                page.get_by_role("link", name=f"Find {listed_name} in the orbital period index").click()
                assert "orbital-period/page-2/#planet-" in page.url
                assert page.locator(".planet-list li:target a").inner_text() == listed_name
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/?planet=kepler-1869b")
                page.get_by_role("heading", name="Kepler-1869 b · Orbital period").wait_for()
                page.locator("#search").fill("kepler 344c")
                page.get_by_role("heading", name="Kepler-344 c · Orbital period").wait_for()
                page.get_by_role("link", name="Read the permanent comparison for Kepler-344 c").click()
                page.get_by_role("heading", name="Kepler-344 c", exact=True).wait_for()
                assert "/records/planets/kepler-344-c/" in page.url
                assert "vs Earth" in page.title()
                assert page.locator(".radius-pair").is_visible()
                page.locator(".radius-pair a").click()
                page.locator("#size-source").wait_for(timeout=3000)
                assert "2.95 Earth radii (± 1.38)" in page.locator("#size-source").inner_text()
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                assert "125.6 days" in page.locator("header p").inner_text()
                assert page.get_by_role("link", name="Kepler-344 b", exact=True).count() == 1
                clock = page.locator('#orbit-clock')
                clock.get_by_role('button', name='Planet year').click()
                assert clock.locator('[data-clock-planet]').inner_text() == '1'
                clock.get_by_role('button', name='Earth year').click()
                assert clock.locator('[data-clock-earth]').inner_text() == '1'
                clock.locator('#clock-elapsed').focus()
                page.keyboard.press('Home')
                assert clock.locator('[data-clock-planet]').inner_text() == '0'
                hd_url = f"http://127.0.0.1:{server.server_port}/example-tool/records/planets/hd-181433-c/"
                page.goto(hd_url)
                clock.get_by_role('button', name='30 days').click()
                assert float(clock.locator('[data-clock-planet]').inner_text()) < 1
                assert 'minimum mass' in page.title()
                page.locator('.paper-jumps a').first.click()
                assert page.locator(':target .estimate-scale').count() > 0
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile-orbit-clock.png"))
                plain = browser.new_context(java_script_enabled=False).new_page()
                plain.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                assert plain.locator("#orbit-clock").is_visible()
                assert "TRAPPIST-1 e" in plain.locator("[data-clock-citation]").inner_text()
                assert not plain.locator("#clock-elapsed").is_visible()
                plain.goto(hd_url)
                assert plain.locator('#orbit-clock').is_visible()
                assert plain.locator('[data-clock-earth]').inner_text() == '1'
                assert plain.locator('[data-clock-host]').inner_text() == 'Host · HD 181433'
                assert not plain.locator('#clock-elapsed').is_visible()
                home = f"http://127.0.0.1:{server.server_port}/example-tool/"
                page.goto(home + "?transit=TRAPPIST-1+e#play")
                page.locator("#transit-run").wait_for()
                assert page.locator("#transit-world").input_value() == "TRAPPIST-1 e"
                assert page.locator("#tr-record").get_attribute("href").endswith("/trappist-1-e/")
                page.goto(home + "?embed=1#play")
                page.set_viewport_size({"width": 320, "height": 800})
                page.locator("#transit-run").wait_for()
                assert not page.locator(".planet-dashboard").is_visible()
                assert page.locator("#tr-paper").get_attribute("target") == "_blank"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                counts = json.loads((ROOT / "dist/data/discoveries.json").read_text())
                def check_discovery(key, name):
                    row = next(r for r in counts["methods"] if r["method"] == name)
                    card = page.locator("[data-discovery]:visible")
                    assert card.get_attribute("data-discovery") == key
                    assert f'{row["count"]:,} of {counts["total"]:,}' in card.inner_text()
                    share = row["count"]/counts["total"]
                    assert card.locator("strong").inner_text() == (f"{share:.2%}" if share >= .0001 else "<0.01%")
                    assert card.locator("a").all_text_contents() == [e["name"] for e in row["examples"]]
                    assert page.locator("tr.current").get_attribute("data-row") == key
                check_discovery("transit", "Transit")
                page.locator(".discoveries summary").click()
                assert page.locator(".discoveries tbody tr").count() == len(counts["methods"])
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.locator(".discoveries summary").click()
                page.screenshot(path=str(screenshots / "mobile-transit.png"), full_page=True)
                page.locator("#transit-miss").click()
                assert page.locator("#tr-depth").inner_text() == "0%"
                page.locator("#transit-graze").click()
                grazing = float(page.locator("#tr-depth").inner_text().rstrip("%"))
                page.locator("#transit-centre").click()
                assert 0 < grazing < float(page.locator("#tr-depth").inner_text().rstrip("%"))
                page.locator("#transit-position").press("Home")
                assert page.locator("#tr-light").inner_text() == "100%"
                page.locator("#transit-sky").click()
                assert page.locator("#tr-light").inner_text() != "100%"
                page.locator("#transit-run").click()
                page.wait_for_function("document.querySelector('#transit-position').valueAsNumber > 5")
                page.locator("#transit-run").click()
                assert page.locator("#transit-run").inner_text() == "Resume"
                page.locator("#transit-world").select_option("TRAPPIST-1 e")
                before = page.locator("#tr-depth").inner_text()
                page.locator("#transit-star").press("End")
                assert page.locator("#tr-depth").inner_text() != before
                assert page.locator("#tr-record").get_attribute("href").endswith("/trappist-1-e/")
                page.locator("#transit-reset").click()
                assert page.locator("#transit-offset").input_value() == "18"
                page.locator("#method-velocity").click()
                page.locator("#wobble-run").wait_for()
                assert page.locator("#wb-spectrum").is_visible()
                page.locator("#wb-first").click()
                check_discovery("velocity", "Radial Velocity")
                assert page.locator("#wb-vector").get_attribute("data-direction") == "left"
                assert "Blueshift" in page.inner_text("#wb-colour")
                assert page.inner_text("#wb-low") == "Blue"
                assert "higher frequency" in page.inner_text("#wb-signal")
                assert "Frequency change +" in page.inner_text("#wb-scale")
                assert page.locator("#wb-how").get_attribute("href") == "#wb-spectrograph"
                page.click("#wb-how")
                page.wait_for_url("**#wb-spectrograph", timeout=3000)
                assert "coming towards us" in page.locator("#wb-finding-title").inner_text()
                page.locator("#wb-half").click()
                assert page.locator("#wb-vector").get_attribute("data-direction") == "right"
                assert "Redshift" in page.inner_text("#wb-colour")
                assert "lower frequency" in page.inner_text("#wb-signal")
                assert "Frequency change -" in page.inner_text("#wb-scale")
                assert "moving away" in page.locator("#wb-finding-title").inner_text()
                assert page.locator("#wobble-time").input_value() == "500"
                page.locator("#wb-return").click()
                assert "repeating" in page.locator("#wb-finding").inner_text()
                page.locator("#wb-face-demo").click()
                assert page.locator("#wb-peak").inner_text() == "0 m/s"
                page.locator("#wb-face-demo").click()
                assert page.locator("#method-astrometry").get_attribute("aria-pressed") == "true"
                check_discovery("astrometry", "Astrometry")
                assert page.inner_text("#wb-high") == "Right"
                assert "a" in page.locator("#wb-path").get_attribute("d")
                assert "Right" in page.inner_text("#wb-state")
                assert "full circle" in page.locator("#wb-finding").inner_text()
                dots = page.locator('#wb-trail circle[visibility="visible"]')
                assert dots.count() == 32
                page.locator("#wb-first").click()
                assert dots.count() == 0
                assert page.inner_text("#wb-signal") == "0 µas from Start"
                assert page.locator("#wb-how").get_attribute("href") == "#wb-camera"
                page.click("#wb-how")
                page.wait_for_url("**#wb-camera", timeout=3000)
                assert "microarcsecond" in page.inner_text("#wb-hint")
                assert "Gaia" in page.inner_text("#wb-camera")
                page.locator("#wb-half").click()
                assert "Left" in page.inner_text("#wb-state")
                assert float(page.locator("#wb-dot").get_attribute("cy")) > 63
                assert dots.count() == 16
                assert "Moon" in page.inner_text("#wb-scale")
                gap = float(page.inner_text("#wb-signal").split()[0].replace(",",""))
                peak = float(page.inner_text("#wb-peak").split()[0].replace(",",""))
                assert abs(gap / peak - 2) < .002
                assert page.locator("#wb-gap").get_attribute("x1") != page.locator("#wb-gap").get_attribute("x2")
                assert "switched sides" in page.locator("#wb-finding-title").inner_text()
                page.locator("#wb-face-demo").click()
                assert page.locator("#method-velocity").get_attribute("aria-pressed") == "true"
                page.locator("#wobble-world").select_option("TRAPPIST-1 e")
                assert page.locator("#wb-record").get_attribute("href").endswith("/trappist-1-e/")
                page.locator("#wobble-edge").click()
                page.locator("#wobble-time").press("Home")
                assert "blueshift" in page.locator("#wb-state").inner_text()
                page.locator("#wobble-time").fill("500")
                assert "redshift" in page.locator("#wb-state").inner_text()
                page.locator("#wobble-face").click()
                assert page.locator("#wb-peak").inner_text() == "0 m/s"
                assert page.locator("#wb-state").inner_text() == "No shift"
                assert page.locator("#wb-vector").get_attribute("data-direction") == "still"
                page.locator("#wb-compare").click()
                assert page.locator("#wobble-angle").input_value() == "0"
                assert page.locator("#wobble-time").input_value() == "500"
                assert not page.locator("#wb-spectrum").is_visible()
                near = float(page.locator("#wb-peak").inner_text().split()[0])
                page.locator("#wobble-distance").fill("20")
                far = float(page.locator("#wb-peak").inner_text().split()[0])
                assert abs(near / far - 2) < .005
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.screenshot(path=str(screenshots / "mobile-astrometry.png"), full_page=True)
                page.locator("#wobble-run").click()
                page.wait_for_function("document.querySelector('#wobble-time').valueAsNumber>505")
                page.locator("#method-transit").click()
                assert page.locator("#transit-run").is_visible()
                page.goto(home + "?method=velocity&wobble=TRAPPIST-1+e#play")
                page.locator("#wobble-run").wait_for()
                assert page.locator("#wobble-world").input_value() == "TRAPPIST-1 e"
                assert page.locator("#method-velocity").get_attribute("aria-pressed") == "true"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.goto(home + "?method=imaging#play")
                page.locator("#mask-star").wait_for()
                check_discovery("imaging", "Imaging")
                page.locator("#mask-star").click()
                page.wait_for_function("document.querySelector('.photo img').naturalWidth===1280")
                assert page.locator("#glare").evaluate("e=>e.style.opacity") == "0"
                page.locator("#point-planet").click()
                assert page.locator("#finder-ring").is_visible()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.locator("#imaging-panel").screenshot(path=str(screenshots/"imaging.png"))
                page.locator("#glare-level").press("Home")
                assert not page.locator("#finder-ring").is_visible()
                page.locator("#method-timing").click()
                assert "method=timing" in page.url
                page.reload()
                page.locator("#timing-index").wait_for()
                check_discovery("timing", "Transit Timing Variations")
                assert page.locator("#timing-dots circle").count() == 66
                assert page.locator("#timing-result").inner_text() == "6.9 min late"
                page.locator('[data-crossing="17"]').click()
                assert page.locator("#timing-result").inner_text() == "4.8 min early"
                page.locator('[data-crossing="51"]').click()
                assert "On time" in page.locator("#timing-result").inner_text()
                page.locator("#timing-index").press("End")
                assert page.locator("#timing-number").inner_text() == "Transit 72"
                page.locator("#timing-plot").click(position={"x":5,"y":55})
                assert page.locator("#timing-number").inner_text() == "Transit 1"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.set_viewport_size({"width":1200,"height":900})
                page.locator("#timing-panel").screenshot(path=str(screenshots/"timing.png"))
                for width in (320,1200):
                    page.set_viewport_size({"width":width,"height":850})
                    check_find_transit(page,home)
                    check_canada(page,home)
                    check_webb(page,home)
                page.screenshot(path=str(screenshots/"webb.png"),full_page=True)
                check_kepler(page, home)
                check_methods(page, home)
                check_explorer(page, home)
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, source records, filters and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()

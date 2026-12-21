"""Check the Kepler magnifier, overlay alignment and unshifted CSV download."""
import csv
from playwright.sync_api import expect


def check_kepler(page, base):
    previous = page.viewport_size
    page.set_viewport_size({'width': 390, 'height': 844})
    page.goto(base + 'find-transit/?planet=Kepler-6+b&pair=1')
    points = page.locator('#first .measured-point')
    points.first.wait_for()
    count = points.count()
    page.click('#auto')
    expect(page.locator('#prediction')).to_contain_text('134.4135')
    page.click('#zoom')
    expect(page.locator('#zoom')).to_have_attribute('aria-pressed', 'true')
    assert 0 < points.count() < count
    expect(page.locator('#prediction')).to_contain_text('137.6482')
    page.click('#jump')
    expect(page.locator('#reveal')).to_be_focused()
    page.click('#reveal')
    expect(page.locator('#difference')).to_contain_text('21 minutes after')
    page.check('#overlay')
    expect(page.locator('#second .prior-point')).to_have_count(points.count())
    expect(page.locator('#compare-note')).to_be_visible()
    page.click('#zoom')
    expect(page.locator('#second .prior-point')).to_have_count(count)
    next_count = page.locator('#second .measured-point').count()
    page.click('#data-link')
    with page.expect_download() as event:
        page.click('#pair-csv')
    file = event.value
    assert file.suggested_filename == 'kepler-10874614-pair-1.csv'
    with file.path().open(encoding='utf-8', newline='') as data:
        rows = list(csv.DictReader(data))
    assert len(rows) == count + next_count
    assert any(r['kepler_day_bkjd'] == '134.413461' and r['crossing'] == 'first' for r in rows)
    assert all(r['pair'] == '1' and r['kic'] == '10874614' for r in rows)
    page.click('#again')
    expect(page.locator('#pair')).to_have_value('2')
    expect(page.locator('#overlay')).not_to_be_checked()
    expect(page.locator('#finish')).to_be_hidden()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.set_viewport_size(previous)

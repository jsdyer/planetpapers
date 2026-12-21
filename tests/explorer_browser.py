"""Exercise the two independent orbit dials and the selected study on the built site."""
import csv
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import expect


def check_explorer(page, base):
    previous=page.viewport_size
    page.set_viewport_size({'width':390,'height':844})
    page.goto(base)
    page.wait_for_selector('#period-paper')
    expect(page.locator('#system-list button')).to_have_count(7)
    page.click('[data-world="TRAPPIST-1 b"]')
    expect(page.locator('#planet')).to_have_value('TRAPPIST-1 b')
    expect(page.locator('#period-value')).to_have_text('1.511')
    page.click('[data-world="TRAPPIST-1 e"]')
    expect(page.locator('#period-value')).to_have_text('6.101')
    page.click('.compare-orbits')
    page.fill('#peer-search','trappist1b')
    page.press('#peer-search','Enter')
    left=page.locator('[data-clock-earth]')
    expect(left).to_have_text('241.8')
    expect(page.locator('[data-clock-planet]')).to_have_text('59.87')
    expect(page.locator('.peer-note')).to_contain_text('Agol')
    page.click('[data-days="30"]')
    expect(left).to_have_text('19.86')
    page.evaluate("""() => Object.defineProperty(navigator,'clipboard',{configurable:true,
      value:{writeText:async text=>{window.copied=text}}})""")
    page.click('#share-clock')
    expect(page.locator('#share-response')).to_have_text('Orbit link copied.')
    shared=page.evaluate('window.copied')
    assert parse_qs(urlparse(shared).query)=={'planet':['TRAPPIST-1 e'],'metric':['mass'],'against':['TRAPPIST-1 b'],'days':['30']}
    page.goto(shared)
    expect(left).to_have_text('19.86')
    expect(page.locator('[data-clock-entry]')).to_have_value('30')
    page.click('.compare-orbits')
    page.fill('#peer-search','HD 106906 b')
    page.press('#peer-search','Enter')
    expect(page.locator('#peer-message')).to_contain_text('No measured default period')
    expect(left).to_have_text('19.86')
    page.click('.peer-note button')
    expect(page.locator('.clock-system .earth-key').first).to_have_text('Earth')
    assert 'against=' not in page.url
    page.click('#pair-preview')
    expect(page.locator('#metric')).to_have_value('4')
    expect(page.locator('#pair-source')).to_contain_text('Agol')
    assert 'solution=' in page.url
    page.select_option('#metric','0')
    page.wait_for_selector('#plot .dot')
    page.check('#reported-only')
    page.check('#newest')
    assert 'Not reported' not in page.inner_text('#plot')
    with page.expect_download() as event:
        page.click('#export-data')
    with event.value.path().open(newline='',encoding='utf-8') as f:
        rows=list(csv.DictReader(f))
    assert all(r['planet']=='TRAPPIST-1 e' and r['measurement']=='mass' for r in rows)
    assert any(r['value']=='0.692' and r['error_minus']=='-0.022' and r['source_url'].startswith('https:') for r in rows)
    page.fill('#search','not-a-real-star')
    expect(page.locator('#orbital-fact')).to_be_hidden()
    expect(page.locator('#share-clock')).to_be_hidden()
    page.click('#clear-search')
    expect(page.locator('#orbital-fact')).to_be_visible()
    page.goto(base+'records/')
    page.fill('#find-record','trappist1e')
    page.select_option('#record-type','radius')
    result=page.locator('#record-results a').first
    result.wait_for()
    assert result.get_attribute('href').endswith('/trappist-1-e/#radius')
    result.click()
    expect(page.locator('#radius')).to_be_visible()
    page.set_viewport_size(previous)

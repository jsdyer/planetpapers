"""Reviewed Canadian contributions. The archive names identify measurements, not nationality."""
from datetime import date
from html import escape
from math import dist
from urllib.parse import urlencode

PATH = 'canadian-discoveries/'
PAPER = 'https://arxiv.org/abs/0811.2606'
# Marois et al. (2008), Table 1. East and north in arcseconds from the star.
FIRST = {'b': (1.471, .884), 'c': (-.739, .612)}
LAST = {'b': (1.527, .799), 'c': (-.658, .701), 'd': (-.208, -.582)}
YEARS = (date(2008, 7, 11) - date(2004, 7, 14)).days / 365.25
MOTION = (.10788, -.05008)  # arcseconds per year, same table


def background(pair):
    return tuple(offset - speed * YEARS for offset, speed in zip(pair, MOTION))


def anchor(url, text):
    return f'<a href="{escape(url, quote=True)}">{escape(text)}</a>'


def chart_link(name, metric, text=None):
    return anchor('../?' + urlencode(dict(planet=name, metric=metric)) + '#measurements', text or name)


# Anchor, role, chart lookup, question, explanation, sources, place or name aliases.
STORIES = (
    ('megantic', 'Discovery team and Québec telescope · 2022', 'TOI-1452 b', 'radius',
     'Which of two stars went dim?',
     'NASA’s TESS saw a dip but the two stars blended together. Charles Cadieux and colleagues at the Université de Montréal used the telescope at Mont-Mégantic to identify the right star. The SPIRou instrument in Hawaiʻi helped measure the planet’s mass. Its mass and size allow several interiors, including one rich in water. Whether it has an ocean remains open.',
     [('https://nouvelles.umontreal.ca/en/article/2022/08/24/an-extrasolar-world-covered-in-water', 'Université de Montréal'),
      ('https://arxiv.org/abs/2208.06333', 'Cadieux et al.')], 'Quebec telescope Montreal Mont Megantic SPIRou ocean Cadieux'),
    ('wolf', 'Discovery team in Montréal · 2018', 'Wolf 503 b', 'radius',
     'What fits between Earth and Neptune?',
     'Merrin Peterson, then a student at the Université de Montréal, led the paper reporting a planet in NASA’s K2 data. Roughly twice Earth’s radius, it fills a size gap in our own solar system. A dip in starlight gives a size estimate. To work out its average density, astronomers also need a mass.',
     [('https://arxiv.org/abs/1806.03494', 'Peterson et al.')], 'Montreal Quebec Peterson K2'),
    ('gamma', 'Early evidence · 1980s to 2003', 'gam Cep b', 'orbital-period',
     'Why did a planet claim take years to settle?',
     'Bruce Campbell, Gordon Walker and Stephenson Yang tracked the motion of Gamma Cephei in a Canadian observing program at the Canada–France–Hawaii Telescope. A repeating wobble suggested a planet, but activity on the star could mimic it. More years of measurements helped Hatzes and colleagues confirm the planet in 2003. The archive shortens its name to gam Cep b.',
     [('https://science.nasa.gov/resource/first-discoveries-gamma-cephei-a-b/', 'NASA history'),
      ('https://arxiv.org/pdf/2608.30030#page=3', 'Observing history, section 2.1')], 'Gamma Cephei Gamma Cephei A b Campbell Walker Yang CFHT BC British Columbia'),
    ('most', 'Canadian satellite · 2011', '55 Cnc e', 'radius',
     'Could Canada’s tiny MOST satellite see a planet cross its star?',
     'Astronomers already knew about 55 Cancri e from the star’s motion. Winn and colleagues used Canada’s MOST space telescope to catch the planet passing in front of the star. The amount of light it blocked helped them measure its radius. Try a transit with this planet’s size and change the model star to see why the star’s size matters.',
     [('https://www.asc-csa.gc.ca/eng/satellites/most/', 'Canadian Space Agency'),
      ('https://arxiv.org/abs/1104.5230', 'Winn et al.')], '55 Cancri e MOST satellite'),
    ('webb', 'Canadian instrument on Webb · 2022', 'WASP-39 b', 'radius',
     'How can Canada help read the air on a distant planet?',
     'During a transit, a little starlight passes through the planet’s atmosphere. Different gases absorb different colours. Canada’s NIRISS instrument on the James Webb Space Telescope picked up signs of water vapour and potassium on this already known gas giant. Water vapour alone tells us little about oceans.',
     [('https://www.asc-csa.gc.ca/eng/news/articles/2022/20221122-with-canadian-instrument-webb-detects-exoplanet-atmosphere.asp', 'Canadian Space Agency'),
      ('../webb-observing-time/', 'Canadian grants and Webb observing time')], 'NIRISS James Webb atmosphere Montreal'),
)


def entries():
    result = {f'HR 8799 {letter}': ['hr-8799', 'How a Canadian team photographed this system',
                                    'Marois Victoria BC British Columbia NRC Gemini Keck imaging']
              for letter in 'bcde'}
    result.update({name: [slug, title, aliases] for slug, _, name, _, title, _, _, aliases in STORIES})
    return result


def point(pair):
    # North up, east left, equal angular scale in both directions.
    return 302 - 140 * pair[0], 194 - 140 * pair[1]


def plot():
    layers = []
    for kind, data in [('old', FIRST), ('prediction', {k: background(v) for k,v in FIRST.items()}), ('new', LAST)]:
        marks = []
        for letter, pair in data.items():
            x, y = point(pair)
            mark = ('<path d="M0 -9L9 0 0 9 -9 0Z"/>' if kind == 'prediction'
                    else f'<circle r="{8 if kind=="old" else 6}"/>')
            label = '' if kind == 'prediction' else f'<text x="-26" y="7">{letter}</text>'
            if letter == 'd':
                label = '<text x="-26" y="7">d</text><text class="sky-date" x="14" y="7">2008 only</text>'
            marks.append(f'<g transform="translate({x:.3f} {y:.3f})">{mark}{label}</g>')
        if kind == 'prediction':
            for key, old in FIRST.items():
                x,y = point(old)
                u,v = point(background(old))
                marks.insert(0, f'<path class="sky-trail" d="M{x:.3f} {y:.3f}L{u:.3f} {v:.3f}"/>')
        layers.append(f'<g class="sky-{kind}">{"".join(marks)}</g>')
    return f'''<svg class="sky-map" viewBox="0 0 510 345" role="img" aria-label="HR 8799 stays centred. Look for b at upper left and c at upper right. The text explains each step and the table gives the coordinates.">
    <defs><radialGradient id="glow"><stop stop-color="#ffdc86"/><stop offset=".21" stop-color="#ffa881" stop-opacity=".5"/><stop offset="1" stop-color="#df8edd" stop-opacity="0"/></radialGradient></defs>
    <g fill="none" stroke="#484263"><circle cx="302" cy="194" r="70"/><circle cx="302" cy="194" r="140"/><path d="M0 194H510M302 0V345" stroke-dasharray="3 8"/></g>
    <circle cx="302" cy="194" r="50" fill="url(#glow)"/><circle cx="302" cy="194" r="9" fill="#fff4c2"/>
    <text x="317" y="200">HR 8799</text>
    <g class="sky-scale"><path d="M52 225v-44m-6 8 6-8 6 8M52 225H10m8-6-8 6 8 6M26 295v8h140v-8" fill="none" stroke="currentColor" stroke-width="2"/>
    <text x="45" y="171">N</text><text x="10" y="251">E</text><text x="26" y="328">1 arcsecond</text></g>
    {''.join(layers)}</svg>'''


def table():
    def pair(p):
        return ', '.join(f'{x:+.3f}'.replace('-', '−') for x in p) if p else 'No position'
    rows = ''.join(f'<tr><th scope="row">{k}</th><td>{pair(FIRST.get(k))}</td><td>{pair(LAST[k])}</td>'
                   f'<td>{pair(background(FIRST[k])) if k in FIRST else "No estimate"}</td></tr>' for k in LAST)
    return f'''<details><summary>See the positions and check the calculation</summary>
    <p>Each pair gives east, then north, in arcseconds from the star. A negative number means west or south. One arcsecond is 1/3,600 of a degree. The paper gives position uncertainties of ±0.005 arcseconds for July 2004 and ±0.004 for July 2008.</p>
    <table class="positions"><caption>Keck positions and a simple background prediction</caption>
    <thead><tr><th scope="col">Planet</th><th scope="col">14 July 2004</th><th scope="col">11 July 2008</th><th scope="col">If fixed in the background in 2008</th></tr></thead><tbody>{rows}</tbody></table>
    <p>Table 1 gives the star’s annual motion as 0.10788 arcseconds east and 0.05008 south. We hold the star at the centre, so a fixed background point would move the opposite way. Subtract the star’s motion over {YEARS:.3f} years from each 2004 position to get the diamonds. The two July dates give similar views from Earth. This approximation ignores annual parallax, any motion of a background star and measurement errors.</p>
    <p>For b, the two measured points lie {dist(FIRST['b'],LAST['b']):.3f} arcseconds apart. The fixed background prediction lies {dist(FIRST['b'],background(FIRST['b'])):.3f} arcseconds from its starting point, in a different direction.</p>
    <p>{anchor(PAPER, 'Marois et al. (2008), Table 1')} · {anchor('https://www.gemini.edu/images/pio/Posters/8.5x11_sheets/exoplanets_new_sm.pdf', 'Gemini observing history (PDF)')}</p></details>'''


def page(worlds):
    cards = []
    for slug, role, name, metric, title, explanation, sources, _ in STORIES:
        actions = [chart_link(name, metric, 'Open the '+('period chart' if metric=='orbital-period' else 'radius chart'))]
        if name in worlds:
            actions.append(anchor('../?'+urlencode({'transit':name})+'#play', 'Model a transit'))
        cards.append(f'''<article id="{slug}"><span class="overline">{escape(role)}</span>
        <h3>{escape(title)}</h3><strong>{escape(name)}</strong><p>{escape(explanation)}</p>
        <p class="ca-actions">{' · '.join(actions)}</p><p class="ca-source">{' · '.join(anchor(*s) for s in sources)}</p></article>''')
    planets = ' · '.join(chart_link('HR 8799 '+letter,'mass') for letter in 'bcde')
    return f'''<div class="ca-guide"><div class="sky-lab" id="hr-8799">
    <div><span class="overline">Canadian-led discovery · 2008</span><h2>Could these dots be distant background stars?</h2>
    <p>Start with <strong>b</strong>, the faint point at upper left. Imagine taking two pictures four years apart and lining them up on the bright yellow star, HR 8799.</p>
    <p>The star itself moves across the sky. Centring it each time makes a distant, stationary object appear to slide the other way. A planet travelling with the star should stay much closer to its old spot, even as it moves along its orbit.</p>
    <p>Christian Marois of Canada’s National Research Council led the team that photographed three planets with Gemini and Keck in Hawaiʻi. Older Keck images let them run this test for two of the dots.</p>
    <p><a href="#more-worlds">Explore five other systems ↓</a></p>
    <p><a href="../?canada=1#canada-filter">Compare all nine planets in the finder →</a></p></div>
    <div class="sky-panel"><div id="sky-controls" role="group" aria-label="Compare observations" hidden>
    <button data-view="old" aria-pressed="false">1 · Start</button><button data-view="predict" aria-pressed="false">2 · Predict</button><button data-view="both" aria-pressed="true">3 · Compare</button></div>
    <p id="sky-reading" role="status">The green dots for b and c are close to their gold rings and far from their diamonds. That is strong evidence against stationary background stars. They moved with HR 8799. Their masses are a separate question.</p>
    {plot()}<p class="sky-key"><span>○ Measured in 2004</span><span>● Measured in 2008</span><span>◇ Predicted position for a stationary background star</span></p>
    <div class="sky-verdict"><strong>Why no diamond for d?</strong> We need a starting point to make a prediction. The team had no July 2004 position for d. They followed it over two months in 2008 instead.</div>
    <button id="sky-next" hidden>Show the prediction →</button>
    <small>Each diamond marks one prediction. Its size has no statistical meaning. We enlarged all the symbols. North is up and east is left.</small></div></div>
    <section class="motion-result"><h2>How far did b shift in the pictures?</h2>
    <p>Measure from the 2004 ring to each possible endpoint. One arcsecond is a tiny angle on the sky. Both bars use the same scale.</p>
    <strong>To the background prediction · {dist(FIRST['b'],background(FIRST['b'])):.3f} arcseconds</strong><span class="shift expected" aria-hidden="true"></span>
    <strong>To the actual 2008 dot · {dist(FIRST['b'],LAST['b']):.3f} arcseconds</strong><span class="shift actual" aria-hidden="true" style="width:{100*dist(FIRST['b'],LAST['b'])/dist(FIRST['b'],background(FIRST['b'])):.2f}%"></span>
    <p>The measured shift was about a fifth as large and went in a different direction. Measured straight from diamond to green dot, the prediction missed by <strong>{dist(background(FIRST['b']),LAST['b']):.3f} arcseconds for b</strong> and <strong>{dist(background(FIRST['c']),LAST['c']):.3f} for c</strong>. The reported position uncertainties are only a few thousandths of an arcsecond.</p>
    <h2>Does missing the diamond prove it’s a planet?</h2>
    <p>No. Imagine the green dot had landed right on the diamond. A stationary background star would have fit the observations. Instead, b and c stayed close to HR 8799 as it moved. That is evidence that they travel together.</p>
    <p>A companion could also be a small star or a brown dwarf. The team checked how the dots moved around HR 8799. They combined each object’s brightness with the system’s estimated age and models of how objects cool. The resulting mass estimates supported the planet interpretation. Those estimates depend on the age and model.</p></section>
    <p>A {anchor('https://arxiv.org/abs/1011.4918','2010 paper')} reported a fourth planet, <b>e</b>. Only the first three appear on this chart.</p>
    <p><strong>Compare mass estimates</strong> · {planets}</p>
    <p>{anchor(PAPER,'Read the discovery paper')} · {anchor('https://nrc.canada.ca/en/stories/nrc-pioneering-new-ways-see-distant-worlds','Meet the NRC team in Victoria')}</p>
    {table()}
    <h2 id="more-worlds">What did Canada contribute?</h2>
    <p>These examples include Canadian-led discoveries, an early signal that took years to confirm and later measurements by Canadian instruments. The dates describe the work highlighted here. This selection is a starting point, so it cannot give a national discovery total.</p>
    <div class="ca-stories">{''.join(cards)}</div>
    <p>{anchor('../?canada=1#canada-filter','Browse the featured planets in the finder')} · {anchor('../?method=imaging#play','Try finding a planet in a telescope image')}</p>
    </div><script defer src="../canada.js"></script>'''

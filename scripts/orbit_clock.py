"""Render a period comparison directly from a single NASA PS default solution."""
from html import escape

EARTH_DAYS = 365.25


def default_period(rows):
    defaults = [row for row in rows if row[2]]
    if len(defaults) != 1:
        return None
    row = defaults[0]
    period = row[5]
    return row if period and period[3] == 0 and period[0] > 0 else None


def orbit_count(days, period):
    return f'{float(format(days / period, ".4g")):,g}'


def render_clock(name, row, reference_link, period_text, error_text):
    period = row[5][0] if row else None
    turns = EARTH_DAYS / period if period else 0
    angle = turns % 1 * 360
    digits = orbit_count(EARTH_DAYS, period) if period else ""
    interval = str(max(EARTH_DAYS, period or 0))
    hidden = "" if row else " hidden"
    quoted_error = 'No uncertainty supplied for this period.' if error_text == 'Unreported' else f'Quoted uncertainty {escape(error_text)} days.'
    return f'''<section class="orbit-clock" id="orbit-clock" data-name="{escape(name, quote=True)}" data-period="{period or ''}"{hidden} aria-labelledby="clock-title">
<div class="orbit-display" style="--planet-angle:{angle:.8f}deg;--earth-angle:0deg" aria-hidden="true">
<div class="clock-ring earth"><span></span></div><div class="clock-ring planet"><span></span></div>
<div class="clock-centre"><strong data-clock-count>{digits}</strong><span>planet orbits</span></div></div>
<div class="clock-readout"><h2 id="clock-title">Orbit clock</h2>
<p aria-live="polite" aria-atomic="true">In <strong data-clock-days>365.25</strong> Earth days, the estimated orbit count is <strong data-clock-planet>{digits}</strong> for <span data-clock-name>{escape(name)}</span> and <strong data-clock-earth>1</strong> for Earth.</p>
<div class="clock-controls" hidden><label for="clock-elapsed">Elapsed Earth days</label>
<input id="clock-elapsed" type="range" min="0" max="{interval}" step="any" value="365.25" aria-valuetext="365.25 Earth days">
<div class="clock-presets"><button type="button" data-clock-play aria-label="Play orbit clock">Play</button><button type="button" data-days="30">30 days</button><button type="button" data-days="365.25">Earth year</button><button type="button" data-days="{period or ''}" data-planet-year>Planet year</button></div></div>
<p class="clock-key"><span class="planet-key">Inner · <span data-clock-name>{escape(name)}</span></span><span class="earth-key">Outer · Earth</span></p></div>
<p class="clock-source">One turn represents one orbital period. Both markers start together at the top and track elapsed time.
<span data-clock-citation>{escape(name)} uses {escape(period_text)} days from {reference_link}, the archive default. {quoted_error}</span>
Earth uses <a href="https://science.nasa.gov/earth/facts/">365.25 days</a>. Ring sizes are schematic.</p></section>'''

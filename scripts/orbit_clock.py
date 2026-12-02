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


def render_clock(name, row, reference_link, period_text, error_text, host=None, checked=""):
    period = row[5][0] if row else None
    turns = EARTH_DAYS / period if period else 0
    angle = turns % 1 * 360
    digits = orbit_count(EARTH_DAYS, period) if period else ""
    interval = str(max(EARTH_DAYS, period or 0))
    hidden = "" if row else " hidden"
    host_name, binary = host or ('', None)
    host_kind = 'pair' if binary == 1 else 'star' if binary == 0 else 'unknown'
    host_label = ('Host pair · ' if binary == 1 else 'Host · ') + host_name if host else 'Host unreported'
    host_source = (f' <a href="https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html">Host data</a> checked {escape(checked)}.' if checked else '')
    quoted_error = 'No uncertainty supplied for this period.' if error_text == 'Unreported' else f'Quoted uncertainty {escape(error_text)} days.'
    return f'''<section class="orbit-clock" id="orbit-clock" data-name="{escape(name, quote=True)}" data-period="{period or ''}"{hidden} aria-labelledby="clock-title">
<div class="orbit-display" style="--planet-angle:{angle:.8f}deg;--earth-angle:0deg">
<div class="clock-system"><div class="clock-face" aria-hidden="true"><div class="clock-ring earth"><span></span></div><i class="clock-host"></i></div>
<span class="earth-key">Earth</span><small>Host · Sun</small></div>
<div class="clock-system"><div class="clock-face" aria-hidden="true"><div class="clock-ring planet"><span></span></div><i class="clock-host" data-clock-kind="{host_kind}"></i></div>
<span class="planet-key" data-clock-name>{escape(name)}</span><small data-clock-host>{escape(host_label)}</small></div></div>
<div class="clock-readout"><h2 id="clock-title">Orbit clock</h2>
<p aria-live="polite" aria-atomic="true">In <strong data-clock-days>365.25</strong> Earth days, the estimated orbit count is <strong data-clock-planet data-clock-count>{digits}</strong> for <span data-clock-name>{escape(name)}</span> and <strong data-clock-earth>1</strong> for Earth.</p>
<div class="clock-controls" hidden><label for="clock-elapsed">Elapsed Earth days</label>
<input id="clock-elapsed" type="range" min="0" max="{interval}" step="any" value="365.25" aria-valuetext="365.25 Earth days">
<div class="clock-presets"><button type="button" data-clock-play aria-label="Play orbit clock">Play</button><button type="button" data-days="30">30 days</button><button type="button" data-days="365.25">Earth year</button><button type="button" data-days="{period or ''}" data-planet-year>Planet year</button></div></div></div>
<p class="clock-source">Earth orbits the Sun. The second dial follows the planet around its own host. Both start at twelve o’clock. Ring size and starting position are illustrative.
<span data-clock-citation>{escape(name)} uses {escape(period_text)} days from {reference_link}, the archive default. {quoted_error}</span>
Earth uses <a href="https://science.nasa.gov/earth/facts/">365.25 days</a>.{host_source}</p></section>'''

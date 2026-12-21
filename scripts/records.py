"""Publish source-backed comparisons from the same Planetary Systems rows as the chart."""
from bisect import bisect_left
from collections import defaultdict
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import quote, urlencode, urlsplit
from xml.etree import ElementTree as ET

import canada
import kepler
from citation import citation
from orbit_clock import default_period, render_clock

BASE = 'https://coolcode.ca/planetpapers/'
METRICS = (
    ('mass', 'Mass', 'Earth masses'),
    ('radius', 'Radius', 'Earth radii'),
    ('orbital-period', 'Orbital period', 'days'),
    ('minimum-mass', 'Minimum mass (M sin i)', 'Earth masses'),
)
GUIDES = (
    'Compare published estimates of planetary mass in Earth masses.',
    'Compare published measurements of planetary radius in Earth radii.',
    'Compare reported orbital periods in days, the time a planet takes to orbit its host.',
    'Compare the reported product of planetary mass and the sine of orbital inclination. The true mass can be larger.',
)
SOURCE = 'https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html'
PAGE_SIZE = 80
MAX_DISPLAY = 40


def link(url, label):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def slugs(names, previous=None):
    """Reserve existing URLs even when names disappear or future names collide."""
    result = dict(previous or {})
    occupied = set(result.values())
    if len(occupied) != len(result) or any(not re.fullmatch(r'[a-z0-9]+(?:-{1,2}[a-z0-9]+)*', slug) for slug in occupied):
        raise ValueError('Invalid reserved planet slug')
    for name in sorted(set(names) - result.keys()):
        plain = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
        base = re.sub('[^a-z0-9]+', '-', plain).strip('-') or 'planet'
        slug = base
        if base in occupied:
            # The double hyphen cannot occur in a base generated above.
            slug = base+'--'+sha256(name.encode()).hexdigest()[:12]
        if slug in occupied:
            raise ValueError('Planet slug collision')
        occupied.add(slug)
        result[name] = slug
    return result


def number(n):
    if n == int(n):
        return str(int(n))
    return str(n).replace('e-0', 'e−').replace('e-', 'e−')


def short_measurement(n):
    # The source table below keeps the published precision and errors.
    if n < 1:
        return format(n, '.3g')
    return format(n, ',.2f' if n < 100 else ',.1f').rstrip('0').rstrip('.')


def measured_mass(period_row):
    # The period selection already requires one unambiguous default row.
    mass = period_row[3] if period_row else None
    return bool(mass and mass[3] == 0 and mass[0] > 0)


def default_orbit_and_radius(rows):
    defaults = [row for row in rows if row[2]]
    if len(defaults) != 1:
        return None
    ref, _, _, _, radius, period, _ = defaults[0]
    if not all(m and m[3] == 0 and m[0] > 0 for m in (radius, period)):
        return None
    return ref, short_measurement(period[0]), short_measurement(radius[0])


def uncertainty(measure):
    _, plus, minus, _ = measure
    if plus is None and minus is None:
        return 'Unreported'
    if plus is not None and minus is not None and plus == -minus:
        return '± ' + number(plus)
    return '+' + (number(plus) if plus is not None else '?') + ' / −' + (number(abs(minus)) if minus is not None else '?')


def value(measure):
    v, _, _, flag = measure
    return {1: '< ', -1: '> '}.get(flag, '') + number(v)


def kind(flag):
    return {1: 'Upper limit', -1: 'Lower limit', 0: 'Estimate', None: 'Limit flag unavailable'}[flag]


def grouped(rows, refs, field):
    result = {}
    for ref, date, default, *measures in rows:
        measure = measures[field]
        if measure is None:
            continue
        # Match the interactive chart's grouping by source URL and full quoted measurement.
        k = (refs[ref][1], tuple(measure))
        if k not in result:
            result[k] = [ref, date, bool(default), measure]
        else:
            result[k][2] |= bool(default)
    return sorted(result.values(), key=lambda r: (r[1] or 'z', refs[r[0]][0], refs[r[0]][1], value(r[3])))


def comparable(items, refs):
    dated = [r for r in items if r[1] and r[3][3] == 0]
    if len({refs[r[0]][1] for r in dated}) < 3 or len({r[3][0] for r in dated}) < 2:
        return None
    # A repeated value in a later paper is still useful in the table. The lead
    # shows two different published central values from different references.
    for latest in reversed(dated):
        for previous in dated:
            if refs[previous[0]][1] != refs[latest[0]][1] and previous[3][0] != latest[3][0]:
                return sorted((previous, latest), key=lambda r: r[1])
    return None


def explorer(name, field):
    return '?' + urlencode({'planet': name, 'metric': METRICS[field][0]}) + '#measurements'


def related_planets(name, ref_ids, by_ref, refs, siblings):
    found = {}
    for ref in sorted(ref_ids, key=lambda ref: (len(by_ref.get(ref, ())), refs[ref][1])):
        candidates = by_ref.get(ref, [])
        if len(candidates) < 2:
            continue
        position = bisect_left(candidates, name)
        # A Kepler survey can contain thousands of planets. A small window
        # gives deterministic neighbours without producing all possible pairs.
        adjacent = range(max(0, position - 4), min(len(candidates), position + 5))
        for index in sorted(adjacent, key=lambda i: (abs(i - position), candidates[i])):
            other = candidates[index]
            if other != name and other not in found and other not in siblings:
                found[other] = ref
            if len(found) == 3:
                return found
    return found


def search_directory(ordered, records, catalogue, slug_map):
    """Use only the qualifying measurements and permanent names in this directory."""
    return [[name, slug_map[name], (catalogue.get('hosts', {}).get(name) or [''])[0],
             [METRICS[f][0] for f in records[name][1]]] for name in ordered]


def search_controls(token=''):
    options = ''.join(f'<option value="{key}"{" selected" if token == key else ""}>{escape(label)}</option>'
                      for key, label, _ in METRICS)
    return ('<div id="profile-search" hidden role="search" aria-label="Compare planetary studies">'
            '<div class="record-query"><label>Planet or host star'
            '<input id="find-record" type="search" autocomplete="off" spellcheck="false" '
            'placeholder="Try TRAPPIST-1 or 55 Cnc e" aria-controls="record-results"></label>'
            '<label>Measurement<select id="record-type" aria-controls="record-results">'
            '<option value="">All measurements</option>'+options+'</select></label>'
            '<button type="button" id="reset-records">Clear</button></div>'
            '<div id="record-hits" role="status"></div><ul id="record-results"></ul>'
            '<button type="button" id="more-records" hidden>Show more matches</button></div>')


def html_page(path, title, description, heading, body, image_alt=None, cited=False, visual="", intro=None):
    prefix = '../' * len(path.rstrip('/').split('/'))
    metadata = (f'<meta property="og:site_name" content="CoolCode.ca"><meta property="og:type" content="website">'
                f'<meta property="og:title" content="{escape(title, quote=True)}">'
                f'<meta property="og:description" content="{escape(description, quote=True)}">'
                f'<meta property="og:url" content="{BASE}{path}">')
    if image_alt:
        metadata += (f'<meta property="og:image" content="{BASE}{path}radius-comparison.png">'
                     '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'
                     f'<meta property="og:image:alt" content="{escape(image_alt, quote=True)}">'
                     '<meta name="robots" content="max-image-preview:large">'
                     '<meta name="twitter:card" content="summary_large_image">')
    directory = link('#examples', 'Example planets') if path == 'records/' else link(prefix+'records/', 'Browse measurements')
    project = ''
    if path.startswith('records/'):
        project = ' data-no-coolcode-discovery'
        metadata += f'<link rel="stylesheet" href="{prefix}records.css?v=1">'
        if not cited:
            metadata += f'<script type="module" src="{prefix}records.mjs?v=1"></script>'
        if not visual:
            visual = '<div class="record-orbit" aria-hidden="true"><i></i></div>'
    if cited:
        metadata += f'<script defer src="{prefix}citation.js"></script>'
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{escape(title)} · Planet Papers</title><meta name="description" content="{escape(description, quote=True)}">'
            f'<link rel="canonical" href="{BASE}{path}"><link rel="icon" type="image/svg+xml" href="{prefix}orbit.svg"><meta name="theme-color" content="#171332"><link rel="stylesheet" href="{prefix}style.css">{metadata}'
            f'<script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head><body data-tool="planetpapers" class="record">'
            f'<a class="skip" href="#content">Skip to content</a><header><nav aria-label="Site"><span>{link("https://coolcode.ca/", "CoolCode.ca")} <span aria-hidden="true">›</span> {link(prefix, "Planet Papers")}</span> {directory}</nav>'
            f'<div class="hero"><div><h1>{escape(heading)}</h1><p>{escape(intro or description)}</p></div>{visual}</div></header>'
            f'<main id="content"{project}>{body}<footer>{link(SOURCE, "NASA Planetary Systems column definitions")} · '
            f'{link("https://doi.org/10.26133/NEA12", "Archive citation")} · {link("https://coolcode.ca/skyarchive/", "Sky Archive Explorer")}</footer></main></body></html>')


def cited_clock(name, row, catalogue):
    host = catalogue.get('hosts', {}).get(name)
    checked = catalogue.get('hosts_retrieved', '')
    if not row:
        return render_clock(name, None, '', '', 'Unreported', host, checked)
    label, url = catalogue['references'][row[0]]
    return render_clock(name, row, link(url, label), number(row[5][0]), uncertainty(row[5]), host, checked)


def home_clock(stage):
    name = 'TRAPPIST-1 e'
    catalogue = json.loads((stage / 'data/catalogue.json').read_text())
    shard = catalogue['names'][name]
    rows = json.loads((stage / f'data/solutions-{shard}.json').read_text())[name]
    row = default_period(rows)
    message = ' hidden' if row else ''
    return (cited_clock(name, row, catalogue)
            + f'<p id="clock-message" role="status"{message}>The archive has no unique measured default period for {name}.</p>')


def size_pair(name, ratio, rounded):
    """Both discs use the same linear scale and the full source radius."""
    scale = 48 / max(1, ratio)
    def disc(label, radius, colour, text):
        token = 'earth-disc' if label == 'Earth' else 'planet-disc'
        shadow = '#277c91' if token == 'earth-disc' else '#a05668'
        return (f'<div><svg viewBox="0 0 104 104" aria-hidden="true">'
                f'<defs><radialGradient id="{token}" cx=".32" cy=".25" r="76%">'
                f'<stop stop-color="#fff"/><stop offset=".5" stop-color="{colour}"/>'
                f'<stop offset="1" stop-color="{shadow}"/></radialGradient></defs>'
                f'<circle cx="52" cy="52" r="{radius}" fill="url(#{token})"/>'
                f'<path d="M52 52h{radius}" stroke="#112733" stroke-width="1.3"/></svg>'
                f'<strong>{escape(label)}</strong><small>{text}</small></div>')
    unit = 'Earth radius' if rounded == '1' else 'Earth radii'
    return ('<figure class="radius-pair">' + disc('Earth', scale, '#8dd5c8', '1 Earth radius')
            + disc(name, scale * ratio, '#ecc787', rounded+' '+unit)
            + '<figcaption>Radii to scale · Illustrative colours · <a href="#size-source">Source and uncertainty</a></figcaption></figure>')


def solution_details(name, row, refs, archive_url, retrieved):
    values = []
    for field in (1, 2, 0, 3):
        m = row[3+field]
        if not m or m[3] != 0 or m[0] <= 0:
            continue
        _, label, unit = METRICS[field]
        error = uncertainty(m)
        note = 'uncertainty unreported' if error == 'Unreported' else error
        chart = link('../../../'+explorer(name, field), label)
        values.append(f'<li>{chart} · {escape(value(m))} {unit} ({escape(note)})</li>')
    label, url = refs[row[0]]
    return ('<details class="size-source"><summary>Measurements and uncertainties from '
            + escape(label) + '</summary><ul id="size-source">' + ''.join(values) + '</ul>'
            + '<p>The discs use the central radius estimate. Select a measurement to compare papers.</p></details>'
            + '<p class="default-source">NASA archive default · '+link(url, label)+' · '
            + link(archive_url, 'Planet record')+' · Snapshot '+escape(retrieved)+'</p>')


def spread(items):
    """Only central estimates can set the scale. Keep limits in the table."""
    values = [m[0] for _, _, _, m in items if m[3] == 0]
    if len(set(values)) < 2:
        return None
    return min(values), max(values)


def position(measure, bounds, default):
    if not bounds or measure[3] != 0:
        return ''
    low, high = bounds
    offset = (measure[0] - low) * 100 / (high - low)
    symbol = 'default-point' if default else 'other-point'
    return f'<span class="estimate-scale {symbol}" aria-hidden="true" style="--at:{offset:.5f}%"></span>'


def nearest_estimates(estimates):
    """Find another planet by point estimate, keeping measurement types separate."""
    ordered = sorted(estimates)
    for i, (value, name) in enumerate(ordered):
        adjacent = ordered[max(0,i-1):i] + ordered[i+1:i+2]
        if adjacent:
            other_value, other = min(adjacent, key=lambda pair: abs(pair[0] - value))
            yield name, (other, value, other_value)


def comparable_defaults(records, field):
    for name, (fields, pairs, *_) in records.items():
        if field not in pairs:
            continue
        defaults = [r[3] for r in fields[field] if r[2]]
        if len(defaults) == 1 and defaults[0][3] == 0 and defaults[0][0] > 0:
            yield defaults[0][0], name


def profile(name, slug_map, record, catalogue, by_ref, retrieved, siblings, listings, has_chart=False, neighbour=None, paired=False, peer=None):
    refs = catalogue['references']
    fields, pairs, ref_ids, overview, period_row = record
    primary = next(iter(pairs))
    _, label, unit = METRICS[primary]
    title = f'{name} {label.partition(" (")[0].lower()} estimates by study'
    heading = title
    archive_url = 'https://exoplanetarchive.ipac.caltech.edu/overview/'+quote(name, safe='')
    path = 'records/planets/'+slug_map[name]+'/'
    source_line = ''
    image_alt = None
    visual = ''
    if overview:
        ref, period, radius = overview
        heading = name
        day_unit = 'day' if period == '1' else 'days'
        radius_unit = 'Earth radius' if radius == '1' else 'Earth radii'
        title = f'{name} vs Earth · {radius} {radius_unit} · {period} {day_unit} per orbit'
        host = catalogue.get('hosts', {}).get(name)
        centre = host[0] if host else 'its host'
        size = 'about as wide as Earth' if radius == '1' else f'about {radius} times Earth’s width'
        subject = 'The gas giant Kepler-14 b' if name == 'Kepler-14 b' else name
        caption = f'{subject} orbits {centre} in about {period} {day_unit}. It is {size}.'
        if measured_mass(period_row):
            m = period_row[3][0]
            units = 'Earth mass' if short_measurement(m) == '1' else 'Earth masses'
            caption += (f' Its estimated mass is about {short_measurement(m/317.8)} times Jupiter’s.'
                        if m >= 317.8 else f' Its estimated mass is {short_measurement(m)} {units}.')
        visual = size_pair(name, period_row[4][0], radius)
        source_line = solution_details(name, period_row, refs, archive_url, retrieved)
        references = [ref]
    elif period_row and primary == 2:
        ref = period_row[0]
        period = short_measurement(period_row[5][0])
        title = name+' orbital period'
        heading = name
        days = 'day' if period == '1' else 'days'
        caption = f'{name} orbits its host in about {period} {days} in the NASA archive default.'
        minimum_mass = period_row[6]
        if minimum_mass and minimum_mass[3] == 0 and minimum_mass[0] > 0:
            title += ' and minimum mass'
            caption += f' Its reported minimum mass (M sin i) is {short_measurement(minimum_mass[0])} Earth masses.'
        references = [ref]
    else:
        left, right = pairs[primary]
        references = [left[0], right[0]]
        caption = (f'{name} has published {label.lower()} estimates of {value(left[3])} and '
                   f'{value(right[3])} {unit}. Compare the dated sources and their quoted uncertainties.')
    if not overview and period_row and primary == 2:
        source_line = ('<p class="default-source">Default solution from '+link(refs[ref][1], refs[ref][0])
                       +' · '+link(archive_url, 'NASA archive record')+' · Snapshot '+escape(retrieved)+'</p>')
    body = ''
    if paired:
        comparison = '../../../?' + urlencode({'planet': name, 'metric': 'mass-radius'}) + '#measurements'
        body += '<p>' + link(comparison, 'Compare mass and radius together by study') + '</p>'
    if overview:
        play = '../../../?' + urlencode({'transit': name}) + '#play'
        body += '<p>' + link(play, 'Watch a planet this size cross a model star') + '</p>'
    if overview and neighbour:
        other, other_row = neighbour
        other_days = short_measurement(other_row[5][0])
        other_size = short_measurement(other_row[4][0])
        contrast = ('<section class="orbit-contrast"><h2>How long is a year on a planet this size?</h2>'
            + f'<p>One trip around {escape(centre)} takes about {period} Earth {day_unit}. '
            + link('#orbit-clock', 'Watch its year alongside Earth’s') + '.</p>'
            + '<p>' + link('../'+slug_map[other]+'/','Compare with '+other) + '. This planet'
            + f' has a reported radius of {other_size} times Earth’s and takes about {other_days} Earth '
            + ('day' if other_days=='1' else 'days') + ' per orbit. '
            + 'This comparison uses adjacent radius estimates in the archive table. The planets can have very different compositions.</p></section>')
        body = contrast + body
    if name == 'Kepler-14 b':
        title = f'Kepler-14 b, a gas giant with a {period}-day year'
        body = ('<section class="orbit-contrast"><h2>Why did a second star make this planet look smaller?</h2>'
                '<p>Kepler measured a dip in light when the planet crossed its star. A nearby star also shone into the same image. Its extra light made the dip look shallower, so the planet looked smaller than it was.</p>'
                '<p>Imagine losing one unit of light out of 100. That is a 1% dip. Add another 100 units of steady light and the same loss becomes a 0.5% dip. These example numbers illustrate the effect.</p>'
                '<p>'+link('https://arxiv.org/abs/1106.5510','Read how the discovery team corrected the measurements')
                +' · '+link('https://science.nasa.gov/exoplanet-catalog/kepler-14-b/','NASA’s gas giant profile')+'</p></section>') + body
    if name in kepler.PLANETS:
        activity = '../../../find-transit/?' + urlencode({'planet': name})
        body = ('<p class="ca-note">' + link(activity, f'Find {name} in Kepler observations and predict the next transit') + '</p>') + body
    if name in catalogue.get('canada', {}):
        fragment, question, _ = catalogue['canada'][name]
        body += '<p class="ca-note">Canada · ' + link('../../../'+canada.PATH+'#'+fragment, question) + '</p>'
    if name == 'HD 189733 b' or name.startswith('TRAPPIST-1 '):
        example = 'clouds' if name == 'HD 189733 b' else 'archive'
        body += '<p>' + link('../../../webb-observing-time/?example='+example, 'Explore Webb observing time and Canadian research grants for this system') + '</p>'
    if measured_mass(period_row):
        def method_link(method, label):
            return link('../../../?' + urlencode({'method': method, 'wobble': name}) + '#play', label)
        body += '<p>Model this planet’s pull on a star · ' + method_link('velocity', 'Radial velocity') + ' · ' + method_link('astrometry', 'Astrometry') + '</p>'
    jumps = '<nav class="paper-jumps" aria-label="Compare published estimates"><strong>Compare papers</strong>'
    jumps += ''.join(link('#'+METRICS[f][0], METRICS[f][1]) for f in pairs)
    if period_row:
        jumps += link('#orbit-clock', 'Orbit clock')
    jumps += link('#profile-citation', 'Cite this profile') + '</nav>'
    actions = f'<p class="actions">{link("../../../"+explorer(name, primary), "Open the interactive chart for "+name)}</p>'
    if siblings:
        actions += '<div class="same-star"><strong>Other planets around the same host</strong> ' + ' '.join(
            link('../'+slug_map[other]+'/', other) for other in siblings) + '</div>'
    body = (jumps + '<div class="profile-overview"><div>' + source_line + body +
            '</div><div class="profile-tools">' + actions + '</div></div>')
    references_text = " · ".join(f"{refs[r][0]} ({refs[r][1]})" for r in references)
    quoted = (f"{caption} {references_text}. NASA Exoplanet Archive, Planetary Systems table, "
              f"snapshot {retrieved}. {archive_url} · Archive DOI 10.26133/NEA12. Planet Papers, CoolCode.ca: {BASE}{path}")
    if period_row:
        body += cited_clock(name, period_row, catalogue)
        body += '<script type="module" src="../../../orbit-clock.js"></script>'
    body += citation(quoted, "planet measurement", key="profile-citation")
    if has_chart:
        radius_unit = "Earth radius" if radius == "1" else "Earth radii"
        image_alt = f"Earth and {name} drawn to the same scale. The reported planet radius is {radius} {radius_unit}."
        body += (f'<details class="size-print"><summary>Printable size comparison</summary>'
                 f'<figure class="size-figure"><img src="radius-comparison.png" width="1200" height="630" loading="lazy" '
                 f'alt="{escape(image_alt, quote=True)}"><figcaption>CoolCode drew both radii to scale using the '
                 f'{link(archive_url, "NASA Exoplanet Archive")} default solution from '
                 f'{link(refs[ref][1], refs[ref][0])}.</figcaption></figure></details>')
    for field, pair in pairs.items():
        token, label, unit = METRICS[field]
        items = fields[field]
        first, later = pair
        def cited(row):
            ref, date, _, m = row
            suffix = uncertainty(m)
            text = escape(value(m)) + (' ' + escape(suffix) if suffix != 'Unreported' else '') + ' ' + escape(unit)
            return f'<strong>{text}</strong> in {link(refs[ref][1], refs[ref][0])} ({escape(date)})'
        total = len({refs[r[0]][1] for r in items})
        body += (f'<section class="paper-table" id="{token}"><h2>{escape(label)} in {escape(unit)}</h2>'
                 f'<p>Reported values include {cited(first)} and {cited(later)}.</p>'
                 f'<p class="chart-note">{total} cited sources. Authors can use different observations, models and uncertainty conventions.</p>')
        bounds = spread(items)
        if bounds:
            low, high = map(number, bounds)
            body += (f'<p class="scale-note">Each marker places one estimate between the lowest '
                     f'(<strong>{low}</strong>) and highest (<strong>{high}</strong>) published values here, in {unit}. '
                     'A diamond marks the archive default when shown. The scale excludes limits and uncertainty. Differences between papers can reflect revised estimates.</p>')
        # Always retain earliest and latest context if an exceptionally long record outgrows this table.
        shown = items if len(items) <= MAX_DISPLAY else items[:MAX_DISPLAY // 2] + items[-MAX_DISPLAY // 2:]
        body += (f'<table><caption>Published {escape(label.lower())} measurements</caption><thead><tr>'
                 f'<th scope="col">Source and publication date</th><th scope="col">Value ({escape(unit)})</th>'
                 '<th scope="col">Quoted uncertainty</th></tr></thead><tbody>')
        for ref, date, default, measure in shown:
            note = kind(measure[3])
            label_text, url = refs[ref]
            body += (f'<tr><th scope="row">{link(url, label_text)}<small>{escape(date or "Date unavailable")}'
                     f'{" · archive default" if default else ""}</small></th><td>{escape(value(measure))}'
                     f'{"<small>"+note+"</small>" if note != "Estimate" else ""}{position(measure, bounds, default)}</td><td>{escape(uncertainty(measure))}</td></tr>')
        body += '</tbody></table>'
        if len(shown) < len(items):
            body += f'<p>Showing {len(shown)} of {len(items)} distinct source estimates.</p>'
        metric_name = label.partition(" (")[0].lower()
        if field == primary and peer:
            other, this_value, other_value = peer
            other_link = link('../'+slug_map[other]+'/#'+token, other)
            body += (f'<p>Compare the archive default {escape(metric_name)} estimates for '
                     f'{escape(name)} ({number(this_value)} {unit}) and {other_link} ({number(other_value)} {unit}).</p>')
        body += ('<p>'+link('../../../'+explorer(name, field), 'View the '+metric_name+' chart')+' · '
                 + link('../../../'+listings[field], 'Find '+name+' in the '+metric_name+' index')+' · <a href="#content">Back to top</a></p></section>')
    related = related_planets(name, ref_ids, by_ref, refs, siblings)
    if related:
        body += '<section><h2>Other planets in the same papers</h2><ul>'
        for other, ref in related.items():
            body += '<li>'+link('../'+slug_map[other]+'/', other)+' · '+link(refs[ref][1], refs[ref][0])+'</li>'
        body += '</ul></section>'
    body += (f'<p class="source-note">NASA Exoplanet Archive snapshot retrieved {escape(retrieved)}. Dates in the tables refer to publications or catalogue releases. '
             f'{link(archive_url, "Open the archive entry for "+name)}.</p>')
    description = caption
    if not overview and period_row and primary == 2:
        description += ' Compare orbital periods across papers and check the original sources.'
    if overview:
        if measured_mass(period_row) and period_row[3][0] >= 317.8:
            body += '<p class="source-note">'+link('https://nssdc.gsfc.nasa.gov/planetary/factsheet/planet_table_ratio.html','NASA’s mass comparison')+' gives 317.8 Earth masses per Jupiter mass.</p>'
        description = caption + ' Compare sizes to scale and check the measurements behind the estimates.'
        if name == 'Kepler-14 b':
            description = f'Kepler-14 b orbits its star every {period} days. See how light from a second star hid the true size of this giant and compare it with Earth.'
    return path, html_page(path, title, description, heading, body, image_alt, cited=True, visual=visual, intro=caption)


def publish(stage):
    # The source collector reuses slugs before the build installs Pillow.
    from size_chart import radius_chart

    stage = Path(stage)
    data = stage / 'data'
    catalogue = json.loads((data / 'catalogue.json').read_text())
    info = json.loads((data / 'index.json').read_text())
    names, refs = catalogue['names'], catalogue['references']
    if len(names) != info['planets']:
        raise ValueError('Catalogue coverage does not match the source stamp')
    for label, url in refs:
        if not label or urlsplit(url).scheme not in ('http', 'https') or not urlsplit(url).hostname:
            raise ValueError('Invalid source reference')
    reservations = data / "planet-slugs.json"
    slug_map = json.loads(reservations.read_text())
    if set(names) - slug_map.keys() or slugs(names, slug_map) != slug_map:
        raise ValueError("Missing or invalid stable planet slugs")
    reservations.unlink()
    records, by_ref, systems = {}, defaultdict(list), defaultdict(list)
    paired = set()
    for shard in sorted(set(names.values())):
        planets = json.loads((data / f'solutions-{shard}.json').read_text())
        if set(planets) != {name for name in names if names[name] == shard}:
            raise ValueError('Planet-to-shard index differs from the measurements')
        for name, rows in planets.items():
            if name in kepler.PLANETS:
                kepler.check_period(name, rows, refs, slug_map[name])
            if sum(1 for row in rows if all(m and m[0] > 0 and m[3] == 0 for m in row[3:5])) >= 2:
                paired.add(name)
            fields = [grouped(rows, refs, field) for field in range(len(METRICS))]
            pairs = {f: pair for f, items in enumerate(fields) if (pair := comparable(items, refs))}
            if not pairs:
                continue
            ref_ids = {r[0] for f in pairs for r in fields[f] if r[1] and
                       urlsplit(refs[r[0]][1]).hostname in ('ui.adsabs.harvard.edu', 'adsabs.harvard.edu', 'doi.org', 'dx.doi.org')}
            records[name] = (fields, pairs, ref_ids, default_orbit_and_radius(rows), default_period(rows))
            host = catalogue.get('hosts', {}).get(name)
            if host and host[0]:
                systems[host[0]].append(name)
            for ref in ref_ids:
                by_ref[ref].append(name)
    if 'TRAPPIST-1 e' not in records:
        raise ValueError('Named example is missing from the comparison records')
    for group in by_ref.values():
        group.sort()
    # The explorer reads this generated lookup from its already requested catalogue.
    kepler.verify(stage, records)
    catalogue['transits'] = sorted(kepler.PLANETS)
    catalogue['canada'] = canada.entries()
    if missing := catalogue['canada'].keys() - names.keys():
        raise ValueError(f'Review Canadian examples missing from the archive: {sorted(missing)}')
    catalogue['paired'] = sorted(paired, key=str.casefold)
    catalogue['profiles'] = {name:slug_map[name] for name in sorted(records)}
    (data / 'catalogue.json').write_text(json.dumps(catalogue, ensure_ascii=False, separators=(',', ':')))
    # Keep the compact player independent of the large research catalogue.
    # Only use central radius estimates from the unique default row, never limits.
    worlds = {}
    for name in sorted(records, key=str.casefold):
        _, _, _, overview, row = records[name]
        if overview:
            worlds[name] = [row[4][0], slug_map[name], row[0]]
    (data / 'transits.json').write_text(json.dumps({
        'retrieved': info['retrieved'], 'worlds': worlds,
        'sources': {ref: refs[ref] for ref in sorted({v[2] for v in worlds.values()})}
    }, ensure_ascii=False, separators=(',', ':')))
    # A minimum mass alone cannot set the true reflex orbit. Use only a
    # measured mass and period from the same unique archive default row.
    wobble = {}
    for name in sorted(records, key=str.casefold):
        row = records[name][4]
        if measured_mass(row):
            wobble[name] = [row[3][0], row[5][0], slug_map[name], row[0]]
    (data / 'wobbles.json').write_text(json.dumps({
        'retrieved': info['retrieved'], 'worlds': wobble,
        'sources': {ref: refs[ref] for ref in sorted({v[3] for v in wobble.values()})}
    }, ensure_ascii=False, separators=(',', ':')))
    paths = []
    def write(path, content):
        if Path(path).is_absolute() or '..' in Path(path).parts or '?' in path or '#' in path:
            raise ValueError('Only local page paths belong in the sitemap')
        target = stage / path / 'index.html'
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding='utf-8')
        paths.append(path)
    ordered = sorted(records, key=lambda name: (name.casefold(), name))
    (stage / 'records').mkdir(exist_ok=True)
    (stage / 'records/search.json').write_text(json.dumps(
        search_directory(ordered, records, catalogue, slug_map), separators=(',', ':'), ensure_ascii=False), encoding='utf-8')
    preview_planets = set(json.loads((stage / 'preview-planets.json').read_text()))
    # Compare neighbours in radius order, choosing the closer of the two.
    sizes = ((records[n][4][4][0], n) for n in ordered if records[n][3])
    neighbours = {}
    for name, (other, _, _) in nearest_estimates(sizes):
        neighbours[name] = (other, records[other][4])
    listings = defaultdict(dict)
    peers = {}
    topics = []
    for field, (token, title, unit) in enumerate(METRICS):
        matches = [name for name in ordered if field in records[name][1]]
        if not matches:
            continue
        topics.append((token, title, len(matches)))
        # Without a size comparison, link one other profile at the matching table.
        for name, peer in nearest_estimates(comparable_defaults(records, field)):
            if name not in neighbours and field == next(iter(records[name][1])):
                peers[name] = peer
        chunks = [matches[i:i+PAGE_SIZE] for i in range(0, len(matches), PAGE_SIZE)]
        topic_path = 'records/measurements/'+token+'/'
        for i, group in enumerate(chunks):
            path = topic_path if i == 0 else topic_path+f'page-{i+1}/'
            pre = '' if i == 0 else '../'
            pages = [(pre+('./' if j==0 else f'page-{j+1}/'), f'{j+1}') for j in range(len(chunks))]
            body = (search_controls(token) + '<p>'+link(('../../' if i==0 else '../../../'), 'All measurement types')+'</p>'
                    f'<h2>{escape(group[0])} through {escape(group[-1])}</h2><ul class="planet-list">')
            for name in group:
                anchor = 'planet-'+slug_map[name]
                listings[name][field] = path+'#'+anchor
                body += f'<li id="{anchor}">'+link(pre+'../../planets/'+slug_map[name]+'/#'+token, name)+'</li>'
            body += '</ul>'
            if len(pages) > 1:
                adjacent = ''
                if i:
                    adjacent += link(pages[i-1][0], '← Previous page')
                if i+1 < len(pages):
                    adjacent += link(pages[i+1][0], 'Next page →')
                body = body.replace('<ul class="planet-list">', '<div class="page-step">'+adjacent+'</div><ul class="planet-list">')
                body += '<nav class="pagination" aria-label="Result pages"><span>Pages</span>'+''.join(
                    f'<strong aria-current="page">{n}</strong>' if j == i else link(url,n) for j,(url,n) in enumerate(pages))+'</nav>'
            desc = f'{GUIDES[field]} {len(matches):,} planets have at least three dated sources and differing estimates.'
            if len(chunks)>1:
                desc += f' Page {i+1} of {len(chunks)}.'
            heading = title+' comparisons'
            if len(chunks)>1:
                heading += f' · page {i+1}'
            directory_title = title+' comparisons · '+group[0]
            if len(group)>1:
                directory_title += ' to '+group[-1]
            write(path, html_page(path, directory_title, desc, heading, body))
    for name in ordered:
        _, _, _, overview, period_row = records[name]
        has_chart = name in preview_planets and overview is not None
        if has_chart:
            ratio = period_row[4][0]
            target = stage / 'records' / 'planets' / slug_map[name] / 'radius-comparison.png'
            radius_chart(target, name, ratio, overview[2], info['retrieved'])
        host = catalogue.get('hosts', {}).get(name)
        system = systems.get(host[0], ()) if host else ()
        siblings = sorted(other for other in system if other != name)
        write(*profile(name, slug_map, records[name], catalogue, by_ref, info['retrieved'], siblings,
                       listings[name], has_chart, neighbours.get(name), name in paired, peers.get(name)))
    body = search_controls() + '<h2>Choose a measurement</h2><ul class="topic-list">'
    for token, label, count in topics:
        body += '<li>'+link('measurements/'+token+'/', label)+f'<span>{count:,} planets</span></li>'
    body += ('</ul><p class="ca-note"><a href="../canadian-discoveries/">Canadian discoveries · Follow three planets in the HR 8799 system</a></p>'
             '<h2 id="examples">Start with a planet</h2><ul class="example-records">')
    for name in ['TRAPPIST-1 e','PDS 70 b','Kepler-14 b','Kepler-1869 b','Kepler-542 b','HD 181433 c','Kepler-362 c','Kepler-344 c','Kepler-367 c','51 Peg b','55 Cnc e','HD 209458 b']:
        if name in records:
            body += '<li>'+link('planets/'+slug_map[name]+'/', name)+'</li>'
    body += (f'</ul><p>Each profile compares at least three dated sources reporting the same measurement, including two different central values. '
             f'One-sided bounds appear separately. The {link("../", "interactive explorer")} includes all {len(names):,} multi-source planets.</p>'
             f'<p>NASA Exoplanet Archive snapshot retrieved {escape(info["retrieved"])}.</p>')
    body += '<p><a href="../webb-observing-time/">Who gets Webb observing time and Canadian research funding?</a></p>'
    write(canada.PATH, html_page(canada.PATH, 'Canadian exoplanet discoveries and observations',
          'Compare HR 8799 observations four years apart, see how a Québec telescope identified a planet’s host star and see what Canadian telescopes measured on planets discovered earlier.',
          'Canada and the search for planets', canada.page(worlds),
          intro='Follow a Canadian team’s search for planets in two telescope images taken four years apart. Then visit five more systems with Canadian ties.'))
    body += '<p><a href="../find-transit/">Find this planet in Kepler observations and predict the next crossing</a></p>'
    paths.extend(['webb-observing-time/', 'find-transit/'])
    path = 'records/'
    write(path, html_page(path, 'Published exoplanet measurements by planet', f'Compare measurements for {len(records):,} exoplanets. See the values, uncertainties and papers behind each comparison.', 'Published exoplanet measurements', body))
    if len(paths) > 50000:
        raise ValueError('Child sitemap exceeds its URL limit')
    xml = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for path in sorted(paths):
        ET.SubElement(ET.SubElement(xml, 'url'), 'loc').text = BASE+path
    ET.ElementTree(xml).write(stage / 'sitemap.xml', encoding='utf-8', xml_declaration=True)
    return len(records), len(paths)

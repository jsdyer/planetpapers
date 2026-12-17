"""Pinned Kepler Q1 observations matching Science Arcade 25bcb4b72d50564.
The importer is optional. Normal builds only check the reviewed snapshot.
"""
import argparse
from hashlib import sha256
import json
from math import isfinite
from pathlib import Path
from statistics import median
import struct


ROOT = Path(__file__).resolve().parents[1]
# Host, KIC, PS table default orbital period in days (2026-12-13), FITS checksum.
STARS = [
    ('TrES-2', 11446443, 2.4706300, '10bfca91bdd928deda2e638de7a27cdc940b879452408a96b5be6146944639e9'),
    ('Kepler-6', 10874614, 3.2346996, '9fa1cfd9ec06c1640dd622cbcc68808219d6d7af8630798d2402e97509d1d615'),
    ('Kepler-7', 5780885, 4.8854892, '884874deb4f64de1ec885187ee81a786ef071ffcf958f9925055f6f7ce26a6ab'),
]


PLANETS = {star + ' b': kic for star, kic, _, _ in STARS}
COUNTS = {11446443:1410, 10874614:1405, 5780885:1429}
SNAPSHOT = 'find-transit/kepler.json'
PIN = '58aeb91b2df9604271a6027c6418761583db34b15e8ac7f9c6fc0faf347fa676'


def source(kic):
    code = f'{kic:09d}'
    return ('https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:Kepler/url/missions/'
            f'kepler/lightcurves/{code[:4]}/{code}/kplr{code}-2009166043257_llc.fits')


def extract(raw, kic, digest):
    if sha256(raw).hexdigest() != digest:
        raise ValueError('Check FITS digest')
    # This importer supports only the documented final Q1 LLC binary table layout.
    start, header = 0, {}
    for _ in range(2):
        for offset in range(start, len(raw), 80):
            card = raw[offset:offset+80].decode('ascii')
            key = card[:8].strip()
            if key == 'END':
                start = (offset // 2880 + 1) * 2880
                break
            header[key] = card[10:].split('/')[0].strip().strip("'").strip()
        else:
            raise ValueError('Incomplete header')
    required = dict(KEPLERID=str(kic), QUARTER='1', XTENSION='BINTABLE', NAXIS1='100',
                    NAXIS2='1639', BJDREFI='2454833', BJDREFF='0.00000000', TIMESYS='TDB')
    for i, part in enumerate('DEJEEEEEEJ', 1):
        required[f'TFORM{i}'] = part
    required.update(TTYPE1='TIME', TTYPE8='PDCSAP_FLUX', TTYPE10='SAP_QUALITY')
    if any(header.get(k) != v for k,v in required.items()):
        raise ValueError('Unexpected table')
    rows = [struct.unpack_from('>d24xf4xi',raw,start+100*i) for i in range(int(header['NAXIS2']))]
    pts = [(t,f) for t,f,flag in rows if flag == 0 and isfinite(t) and isfinite(f) and f > 0]
    if len(pts)<500 or any(b[0]<=a[0] for a,b in zip(pts,pts[1:])):
        raise ValueError('Insufficient or unordered samples')
    baseline=median(f for _,f in pts)
    flagged = sum(flag != 0 for _,_,flag in rows)
    points = [[round(t,6),round(100*f/baseline,5)] for t,f in pts]
    return dict(total=len(rows), flagged=flagged, invalid=len(rows)-flagged-len(points), points=points)


def validate(data):
    if len(data) != len(STARS):
        raise ValueError('Missing Kepler stars')
    for row, (star, kic, period, digest) in zip(data, STARS):
        pts = row['points']
        if (row['kic'] != kic or row['star'] != star or row['period'] != period or
                row['sha256'] != digest or row['source'] != source(kic) or
                row['total'] != 1639 or min(row['flagged'], row['invalid']) < 0 or
                row['flagged'] + row['invalid'] + len(pts) != row['total'] or
                len(pts) != COUNTS[kic] or abs(median(v for _, v in pts) - 100) > .00001 or
                any(not (131 < t < 165 and 90 < v < 110) for t, v in pts) or
                any(b[0] <= a[0] for a,b in zip(pts, pts[1:]))):
            raise ValueError(f'Check Kepler samples, identity and quality counts for {star}')


def check_period(name, rows, refs, slug):
    expected = next(p for star, _, p, _ in STARS if name == star + ' b')
    study = '2017AJ....153..136S' if name == 'TrES-2 b' else '2015ApJ...804..150E'
    if slug != name.lower().replace(' ', '-') or not any(
        row[5] and row[5][0] == expected and row[5][3] == 0 and study in refs[row[0]][1]
        for row in rows
    ):
        raise ValueError(f'Check the published orbit and profile for {name}')


def verify(stage, profiles):
    if missing := PLANETS.keys() - profiles.keys():
        raise ValueError(f'Missing Kepler profiles: {missing}')
    raw = (stage / SNAPSHOT).read_bytes()
    if sha256(raw).hexdigest() != PIN:
        raise ValueError('Review Kepler data against the original Q1 files and Science Arcade')
    validate(json.loads(raw))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path, help='Folder of reviewed FITS files named by 9-digit KIC')
    parser.add_argument('--urls', action='store_true', help='Print required filenames and public MAST URLs')
    args = parser.parse_args()
    results = []
    for star, kic, period, digest in STARS:
        path = args.folder / f'{kic:09d}.fits'
        if args.urls:
            print(path, source(kic))
            continue
        samples = extract(path.read_bytes(), kic, digest)
        results.append(dict(star=star, kic=kic, period=period, source=source(kic), sha256=digest, **samples))
    if not args.urls:
        validate(results)
        encoded = (json.dumps(results, separators=(',', ':'))+'\n').encode()
        actual = sha256(encoded).hexdigest()
        if actual != PIN:
            raise ValueError(f'Review changed snapshot before replacing the pin: {actual}')
        dest = ROOT / 'web' / SNAPSHOT
        temporary = dest.with_suffix('.tmp')
        temporary.write_bytes(encoded)
        temporary.replace(dest)


if __name__ == '__main__':
    main()

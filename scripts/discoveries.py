"""Count each confirmed planet by the NASA archive's discovery classification."""
from collections import defaultdict
from urllib.parse import quote, urlencode

ENDPOINT = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync"
COUNT_QUERY = "select discoverymethod,count(*) as n from ps where default_flag=1 group by discoverymethod"

# Familiar examples first, only when the current archive still assigns that
# discovery method. Other slots use the earliest dated discoveries in each group.
PREFERRED = {
    "Transit": ("TRAPPIST-1 e", "Kepler-186 f"),
    "Radial Velocity": ("51 Peg b", "Proxima Cen b"),
    "Astrometry": ("Gaia-4 b", "GJ 896 A b"),
    "Imaging": ("HR 8799 b", "PDS 70 b"),
}


def discoveries(rows, retrieved):
    names, defaults = set(), set()
    groups = defaultdict(list)
    for row in rows:
        name = row["pl_name"].strip()
        if not name:
            raise ValueError("Missing planet name")
        names.add(name)
        if int(row["default_flag"]) != 1:
            continue
        if name in defaults:
            raise ValueError(f"Duplicate default solution for {name}")
        defaults.add(name)
        method = row["discoverymethod"].strip()
        if not method:
            raise ValueError(f"Missing discovery method for {name}")
        year = row["disc_year"].strip()
        if year and (not year.isdecimal() or len(year) != 4):
            raise ValueError(f"Invalid discovery year for {name}")
        groups[method].append((int(year) if year else None, name))
    if not names or names != defaults:
        raise ValueError("Expected one default solution per planet")

    methods = []
    for method, planets in sorted(groups.items(), key=lambda item: (-len(item[1]), item[0])):
        priority = {name: i for i, name in enumerate(PREFERRED.get(method, ()))}
        dated = sorted((priority.get(name, len(priority)), year, name)
                       for year, name in planets if year)
        examples = [
            dict(name=name, year=year,
                 url="https://exoplanetarchive.ipac.caltech.edu/overview/" + quote(name, safe=""))
            for _, year, name in dated[:2]
        ]
        methods.append(dict(method=method, count=len(planets), examples=examples))
    source = ENDPOINT + "?" + urlencode(dict(query=COUNT_QUERY, format="csv", maxrec=200000))
    return dict(retrieved=retrieved, total=len(defaults), source=source, methods=methods)

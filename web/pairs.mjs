// PS rows are separate solutions. A reference ID or an author/year is not a join key.
function reason(mass, radius) {
  const missing = [!mass && "mass", !radius && "radius"].filter(Boolean);
  if (missing.length) return "Missing " + missing.join(" and ");
  if ([mass, radius].some(m => m[3] === 1 || m[3] === -1)) return "One-sided limit";
  if ([mass, radius].some(m => m[3] !== 0 || !Number.isFinite(m[0]) || m[0] <= 0))
    return "No confirmed pair";
  return "";
}

export function pairedRows(rows, references) {
  let count = 0;
  return rows.map(([ref, date, preferred, mass, radius, period, minimum], index) => {
    const [label, url] = references[ref];
    const skip = reason(mass, radius);
    return {index, label, url, date, preferred, mass, radius, period, minimum,
      skip, number: skip ? null : ++count};
  });
}

function relative(values, property) {
  const low = Math.min(...values), high = Math.max(...values);
  const factor = high < 2 ? 100 : 1;
  const show = value => Number((value * factor).toPrecision(4)).toLocaleString("en-CA",
    {maximumSignificantDigits: 4});
  const ends = [show(low), show(high)];
  return [...new Set(ends)].join("–") + (factor === 100 ? "% of" : " times") + " Earth’s " + property;
}

export function takeaway(pairs) {
  if (!pairs.length) return "No single row gives both a mass and a radius estimate without a limit. Try a planet with multiple pairs or browse all its source rows.";
  const mass = relative(pairs.map(item => item.mass[0]), "mass");
  const radius = relative(pairs.map(item => item.radius[0]), "radius");
  const opener = pairs.length === 1 ? "One estimate gives about " : "Published estimates put this planet at about ";
  return opener + mass + " and " + radius + ".";
}

// Start close enough to compare central values. Fit the full errors on request.
export function plotAxis(values, errors) {
  const ends = values.flatMap(([n, plus, minus]) =>
    errors ? [n + (minus ?? 0), n, n + (plus ?? 0)] : [n]);
  const lo = Math.min(...ends), hi = Math.max(...ends);
  // A tiny rounding difference should not fill the entire plot.
  const width = Math.max(hi - lo || hi * 0.2, hi * 0.01);
  const pad = Math.max((width - (hi - lo)) / 2, width * 0.14);
  const step = 10 ** (Math.floor(Math.log10(width)) - 1);
  // Avoid suggesting negative values from padding alone. Do retain the
  // reported interval when its lower end actually falls below zero.
  const start = Math.max(lo >= 0 ? 0 : -Infinity, Math.floor((lo - pad) / step) * step);
  const end = Math.ceil((hi + pad) / step) * step;
  const position = n => 100 * (n - start) / (end - start);
  const labels = [start, (start + end) / 2, end].map(n => String(Number(n.toPrecision(6))));
  return {position, labels};
}

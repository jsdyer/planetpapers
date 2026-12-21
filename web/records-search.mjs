// Planet identifiers appear with and without a separator before the planet letter.
function compact(value) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[\s‐‑‒–—−-]+/g, "");
}

export function prepare(rows) {
  return rows.map(([name, slug, host, metrics]) => {
    if (!/^[a-z0-9]+(?:-{1,2}[a-z0-9]+)*$/.test(slug)) throw Error("Unknown profile");
    return {name, slug, metrics, key: compact(name), hostKey: compact(host || "")};
  });
}

export function findRecords(profiles, query, metric) {
  const text = query.trim().toLowerCase();
  const key = compact(text);
  if (!key && text) return [];
  const ranks = [[], [], [], [], []];
  for (const item of profiles) {
    if (metric && !item.metrics.includes(metric)) continue;
    if (!key || item.name.toLowerCase() === text) ranks[0].push(item);
    else if (item.key === key) ranks[1].push(item);
    else if (item.hostKey === key) ranks[2].push(item);
    else if (item.key.startsWith(key) || item.hostKey.startsWith(key)) ranks[3].push(item);
    else if (item.key.includes(key) || item.hostKey.includes(key)) ranks[4].push(item);
  }
  return ranks.flat();
}

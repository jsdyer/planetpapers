import {planetQuery} from "./model.mjs";

// Some archive designations use a minus sign to identify a sky position.
// Allow variable whitespace, but only add a missing dash for known prefixes.
const fold = text => text.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()
  .replace(/[‐‑–−]/g,"-").replace(/\s/g,"").replace(/^(trappist|toi|kepler|k2)(?=\d)/,"$1-");

export function planetIndex(catalogue) {
  const canadian = catalogue.canada || {}, systems = new Map();
  const records = Object.keys(catalogue.names).map(name => {
    const host = catalogue.hosts?.[name]?.[0], entry = canadian[name];
    if (host) {
      if (!systems.has(host)) systems.set(host,[]);
      systems.get(host).push(name);
    }
    return {name, key:fold(name), host:host ? fold(host) : "",
      alias:entry ? fold("Canada Canadian "+entry[2]).replaceAll("-","") : ""};
  });
  function search(text, canada=false) {
    const key=fold(planetQuery(text)), plain=key.replaceAll("-","");
    const exact=[], prefix=[], rest=[];
    for (const rec of records) {
      if (canada && !rec.alias) continue;
      if (rec.key === key) exact.push(rec.name);
      else if (rec.key.startsWith(key)) prefix.push(rec.name);
      else if (rec.key.includes(key) || rec.host.includes(key) ||
        (plain && rec.alias && (rec.alias.includes(plain) || rec.key.replaceAll("-","").includes(plain)))) rest.push(rec.name);
    }
    return [...exact,...prefix,...rest];
  }
  return {search, systems};
}

export function shortPeriod(days) {
  return new Intl.NumberFormat("en-CA", {maximumSignificantDigits:4}).format(days);
}

export function linkDays(value) {
  if (value == null || !/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)) return null;
  const days=Number(value);
  return Number.isFinite(days) && days<=Number.MAX_SAFE_INTEGER ? days : null;
}

export function comparisonURL(base, name, peer, days, metric) {
  const url=new URL(base);
  url.search=new URLSearchParams({planet:name,metric});
  if (peer) url.searchParams.set("against",peer);
  url.searchParams.set("days",days);
  url.hash="orbit-clock";
  return url.href;
}

export function solutionCSV(name, rows, references, field, unit, retrieved) {
  const cell=value=>{
    const text=String(value ?? "");
    const safe=typeof value==="string" && /^[=+@-]/.test(text) ? "'"+text : text;
    return '"'+safe.replaceAll('"','""')+'"';
  };
  return [["planet","measurement","unit","value","error_plus","error_minus","limit_flag",
    "source","publication_date","archive_default","source_url","snapshot_date"],
    ...rows.map(row=>{
      const [source,url]=references[row[0]];
      const measure=row[3+field] || [null,null,null,null];
      return [name,["mass","radius","orbital-period","minimum-mass"][field],unit,...measure,source,
        row[1],Boolean(row[2]),url,retrieved];
    })].map(row=>row.map(cell).join(",")).join("\r\n")+"\r\n";
}

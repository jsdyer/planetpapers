import {renderPairs} from "./pair-view.mjs";
import {connectClock} from "./orbit-clock.js";
import {defaultPeriod, describe, formatNumber, groupSolutions, metrics, planetQuery, range} from "./model.mjs";

const el = id => document.getElementById(id);
function node(tag, text = "", style = "") {
  const n = document.createElement(tag);
  n.textContent = text;
  if (style) n.className = style;
  return n;
}
function link(label, url, style) {
  const a = node("a", label, style);
  a.href = url;
  return a;
}
async function get(name) {
  const res = await fetch("./data/" + name + ".json");
  if (!res.ok) throw new Error(res.statusText);
  return res.json();
}
function plotRow(item, limits) {
  const row = node("div", "", "point-row");
  const ref = node("div", "", "ref");
  ref.append(link(item.label, item.url), node("em", [item.date || "Date unavailable", item.preferred ? "archive default" : "", item.count > 1 ? item.count + " identical rows" : ""].filter(Boolean).join(" · ")));
  const glyph = node("div");
  if (item.measure && limits) {
    const [value, plus, minus, flag] = item.measure;
    const position = x => 100 * (x - limits[0]) / (limits[1] - limits[0]);
    glyph.className = "plot";
    if (!flag && (plus !== null || minus !== null)) {
      const bar = node("span", "", "bar");
      bar.style.left = position(value + (minus ?? 0)) + "%";
      bar.style.width = (position(value + (plus ?? 0)) - position(value + (minus ?? 0))) + "%";
      glyph.append(bar);
    }
    const point = link(flag === 1 ? "←" : flag === -1 ? "→" : "", item.url, flag ? "bound" : "dot");
    point.style.left = position(value) + "%";
    point.setAttribute("aria-label", item.label + ", " + describe(item.measure));
    point.title = describe(item.measure);
    glyph.append(point);
  }
  row.append(ref, glyph, node("span", describe(item.measure), "datum"));
  return row;
}
async function start() {
  const clock = el("orbit-clock");
  const selectOrbit = connectClock(clock);
  const clockMessage = el("clock-message");
  function explainClock(message) {
    clock.hidden = true;
    clockMessage.textContent = message;
    clockMessage.hidden = false;
  }

  const [catalogue, info] = await Promise.all([get("catalogue"), get("index")]);
  const names = Object.keys(catalogue.names), loaded = new Map();
  const planet = el("planet"), metric = el("metric"), search = el("search");
  const metricKeys = ["mass", "radius", "orbital-period", "minimum-mass", "mass-radius"];
  const query = new URLSearchParams(location.search);
  const canadian = catalogue.canada || {}, filter = el("canada-filter"), stories = [el("canada-story"),el("measurement-story")];
  const fold = value => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/[\s‐‑–−-]+/g," ");
  const aliases = new Map(Object.entries(canadian).map(([name,[,,terms]]) =>
    [name, fold(name+" Canada Canadian "+terms)]));
  filter.checked = query.get("canada") === "1" && aliases.size > 0;
  filter.parentElement.hidden = !aliases.size;
  const requested = query.get("planet") || query.get("transit") || query.get("wobble") || "";
  const normalized = planetQuery(requested);
  const selected = Object.hasOwn(catalogue.names, requested) ? requested :
    names.find(name => name.toLowerCase() === normalized);
  const initialMetric = metricKeys.indexOf(query.get("metric"));
  if (initialMetric >= 0) metric.value = String(initialMetric);
  let revision = 0;
  let pinned = selected ? query.get("solution") : null;

  async function render(useAvailable = false) {
    const current = ++revision;
    const name = planet.value, field = Number(metric.value);
    const paired = field === 4;
    const requestedRow = paired && name === selected ? pinned : null;
    pinned = null;
    el("single-metric").hidden = el("uncertainty").hidden = el("metric-intro").hidden = paired;
    el("pair-panel").hidden = true;
    el("show-pairs").hidden = paired || !name;
    const entry = canadian[name];
    for (const story of stories) {
      story.hidden = !entry;
      story.replaceChildren();
      if (!entry) continue;
      const link = node("a",entry[1]);
      link.href = "./canadian-discoveries/#"+entry[0];
      story.append("Canada · ",link);
    }
    el("ranking").replaceChildren(...(paired ? [] : catalogue.rankings[field]).map(([target, factor]) => {
      const b = node("button", target + " · " + Number(factor.toPrecision(3)).toLocaleString("en") + "×");
      b.addEventListener("click", () => { filter.checked = false; search.value = target; populate(target); el("title").scrollIntoView({block:"nearest"}); });
      return b;
    }));
    el("plot").replaceChildren();
    el("scale").replaceChildren();
    el("archive").hidden = true;
    const match = el("kepler-match");
    match.hidden = !catalogue.transits?.includes(name);
    if (!match.hidden) {
      match.href = "./find-transit/?" + new URLSearchParams({planet:name});
      match.textContent = "Find " + name + " in Kepler observations →";
    } else match.removeAttribute("href");
    const profile = catalogue.profiles?.[name];
    el("record").hidden = !profile;
    if (profile) {
      el("record").href = "./records/planets/" + profile + "/";
      el("record").textContent = "Read the permanent comparison for " + name;
    }
    if (!name) {
      explainClock("Choose a matching planet to compare its orbit with Earth.");
      el("title").textContent = "No matching planet";
      el("summary").textContent = filter.checked ? "Clear the Canadian filter or try a shorter name." : "Try a shorter name or a different host star.";
      return;
    }
    if (name !== clock.dataset.name) explainClock("Loading the orbital period for " + name + "…");
    const state = new URL(location.href);
    if (filter.checked) state.searchParams.set("canada","1");
    else state.searchParams.delete("canada");
    state.searchParams.set("planet", name);
    state.searchParams.delete("solution");
    state.searchParams.set("metric", metricKeys[field]);
    history.replaceState(null, "", state);
    el("title").textContent = name + " · " + (paired ? "Mass and radius" : metrics[field][0]);
    el("summary").textContent = "Loading source measurements…";
    const shard = catalogue.names[name];
    try {
      if (!loaded.has(shard)) loaded.set(shard, get("solutions-" + shard));
      const rows = (await loaded.get(shard))[name];
      if (current !== revision) return;
      const periodRow = defaultPeriod(rows);
      if (periodRow) {
        const measurement = periodRow[5];
        const periodText = measurement[1] === null && measurement[2] === null
          ? formatNumber(measurement[0]) : describe(measurement);
        selectOrbit(name, measurement, catalogue.references[periodRow[0]], periodText, catalogue.hosts?.[name]);
        clockMessage.hidden = true;
      } else {
        explainClock("The archive has no unique measured default period for " + name + ". You can still explore its published measurements below.");
      }
      if (!paired && useAvailable && !rows.some(row => row[field+3])) {
        const available = [2, 1, 0, 3].find(index => rows.some(row => row[index+3]));
        if (available !== undefined) {
          metric.value = String(available);
          return render();
        }
      }
      el("archive").hidden = false;
      el("archive").href = "https://exoplanetarchive.ipac.caltech.edu/overview/" + encodeURIComponent(name);
      if (paired) {
        renderPairs(rows, catalogue.references, info.retrieved, requestedRow);
        return;
      }
      const items = groupSolutions(rows, catalogue.references, field), domain = range(items);
      const papers = new Set(items.map(it => it.url)).size;
      el("summary").textContent = rows.length + " published solutions · " + papers + " sources · " + items.filter(it => it.measure).length + " distinct source estimates in " + metrics[field][1];
      const axis = node("span", "", "scale");
      if (domain) axis.append(...domain.map(n => node("span",formatNumber(Number(n.toPrecision(5))))));
      el("scale").replaceChildren(node("span","Source"), axis, node("span", metrics[field][1]));
      el("plot").replaceChildren(...items.map(item => plotRow(item, domain)));
    } catch {
      loaded.delete(shard);
      if (current === revision) {
        el("summary").textContent = "Could not load this group of measurements. Select the planet again to retry.";
        if (name !== clock.dataset.name) explainClock("Could not load the orbital period for " + name + ".");
      }
    }
  }
  function populate(preferred, useAvailable = true) {
    const q = planetQuery(search.value);
    const term = fold(q), compact = term.replaceAll(" ","");
    const matches = names.filter(n => (!filter.checked || aliases.has(n)) &&
      (n.toLowerCase().includes(q) || (aliases.has(n) && (aliases.get(n).includes(term) ||
        fold(n).replaceAll(" ","").includes(compact)))));
    const exact = matches.find(n => n.toLowerCase() === q);
    planet.replaceChildren(...matches.map(n => new Option(n,n)));
    if (matches.includes(preferred)) planet.value = preferred;
    else if (exact) planet.value = exact;
    el("matches").textContent = matches.length === 1 ? "1 planet matches" : matches.length.toLocaleString("en") + " planets match";
    render(useAvailable);
  }
  for (const example of document.querySelectorAll("[data-example]")) {
    example.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      filter.checked = false;
      search.value = example.dataset.example;
      populate(example.dataset.example);
      if (!window.matchMedia("(min-width: 761px)").matches) {
        document.querySelector(".dashboard-clock").scrollIntoView({block: "nearest"});
      }
    });
  }
  filter.addEventListener("change", () => {
    search.value = "";
    populate(filter.checked && !aliases.has(planet.value) ? "HR 8799 b" : planet.value);
  });
  search.addEventListener("input", () => populate(planet.value));
  planet.addEventListener("change", () => render(true));
  const worlds = el("pair-world");
  if (catalogue.paired?.length) {
    worlds.append(new Option(catalogue.paired.length.toLocaleString("en")+" planets with multiple pairs", ""),
      ...catalogue.paired.map(name => new Option(name, name)));
    el("pair-others").hidden = false;
    worlds.onchange = () => {
      if (!worlds.value) return;
      filter.checked = false;
      const target = worlds.value;
      worlds.value = "";
      search.value = target;
      populate(target);
      metric.focus({preventScroll:true});
      el("measurements").scrollIntoView({block:"start"});
    };
  }
  el("show-pairs").onclick = () => {
    metric.value = "4";
    metric.focus({preventScroll: true});
    render();
    el("measurements").scrollIntoView({block:"start"});
  };
  metric.addEventListener("change", () => render());
  el("stamp").textContent = "NASA Exoplanet Archive data retrieved " + info.retrieved + " · " + info.count.toLocaleString("en") + " solutions across " + info.planets.toLocaleString("en") + " planets with multiple sources.";
  populate(selected || (filter.checked ? "HR 8799 b" : "TRAPPIST-1 e"), initialMetric < 0);
}
if (!document.documentElement.classList.contains("transit-embed")) start().catch(() => el("summary").textContent = "The planet catalogue could not be loaded. Reload to try again.");

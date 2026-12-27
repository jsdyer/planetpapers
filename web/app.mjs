import {planetIndex, solutionCSV} from "./explorer-model.mjs";
import {birthdays} from "./birthdays.mjs";
import {duet} from "./duet.mjs";
import {renderPairs} from "./pair-view.mjs";
import {connectClock} from "./orbit-clock.js?v=3";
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
  const index = planetIndex(catalogue);
  const isCanadian = name => Object.hasOwn(canadian,name);
  const hasCanada = Object.keys(canadian).length>0;
  filter.checked = query.get("canada") === "1" && hasCanada;
  filter.parentElement.hidden = !hasCanada;
  function read(name) {
    const shard=catalogue.names[name];
    if (!loaded.has(shard)) loaded.set(shard,get("solutions-"+shard).catch(error=>{
      loaded.delete(shard);
      throw error;
    }));
    return loaded.get(shard).then(group=>group[name]);
  }
  function choose(name) {
    if (!isCanadian(name)) filter.checked=false;
    search.value="";
    populate(name);
  }
  const orbits=duet({catalogue,index,read,selectOrbit,choose,metricKeys});
  let activeMatches=[];
  el("shuffle").hidden=false;
  el("shuffle").onclick=()=>{
    const pool=activeMatches.filter(n=>n!==planet.value);
    const choices=pool.length ? pool : index.search("",filter.checked).filter(n=>n!==planet.value);
    if (!choices.length) return;
    const pick=choices[Math.floor(Math.random()*choices.length)];
    if (pool.length) {planet.value=pick;render(true);}
    else choose(pick);
  };
  el("clear-search").onclick=()=>{
    search.value="";
    populate(planet.value || (filter.checked ? "HR 8799 b" : "TRAPPIST-1 e"));
    search.focus({preventScroll:true});
  };
  const requested = query.get("planet") || query.get("transit") || query.get("wobble") || "";
  const normalized = planetQuery(requested);
  const selected = Object.hasOwn(catalogue.names, requested) ? requested :
    names.find(name => name.toLowerCase() === normalized);
  const initialMetric = metricKeys.indexOf(query.get("metric"));
  if (initialMetric >= 0) metric.value = String(initialMetric);
  let revision = 0;
  let pinned = selected && (!filter.checked || isCanadian(selected)) ? query.get("solution") : null;

  async function render(useAvailable = false) {
    const current = ++revision;
    const name = planet.value, field = Number(metric.value);
    const paired = field === 4;
    orbits.select(name);
    el("birthday-current").hidden=true;
    const card=el("pair-preview");
    card.hidden=true;
    el("load-state").hidden=true;
    el("study-filters").hidden=el("report-count").hidden=true;
    el("export-data").onclick=null;
    const requestedRow = paired ? pinned : null;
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
      el("uncertainty").hidden=true;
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
    if (requestedRow) state.searchParams.set("solution",requestedRow);
    if (name !== requested) state.searchParams.delete("days");
    state.searchParams.set("metric", metricKeys[field]);
    history.replaceState(null, "", state);
    el("title").textContent = name + " · " + (paired ? "Mass and radius" : metrics[field][0]);
    el("summary").textContent = "Loading source measurements…";
    try {
      const rows = await read(name);
      if (current !== revision) return;
      const periodRow = defaultPeriod(rows);
      if (periodRow) {
        el("birthday-current").hidden=false;
        const measurement = periodRow[5];
        const periodText = measurement[1] === null && measurement[2] === null
          ? formatNumber(measurement[0]) : describe(measurement);
        selectOrbit(name, measurement, catalogue.references[periodRow[0]], periodText, catalogue.hosts?.[name]);
        orbits.display(name,periodRow,catalogue.references[periodRow[0]]);
        const [mass,radius]=periodRow.slice(3,5);
        if ([mass,radius].every(entry=>entry && entry[3]===0 && entry[0]>0)) {
          const caption=(value,unit)=>value.toLocaleString("en",{maximumSignificantDigits:4})+" "+unit;
          const values=[caption(mass[0],"Earth masses"),caption(radius[0],"Earth radii")];
          el("preview-mass").textContent=values[0];
          el("preview-radius").textContent=values[1];
          card.setAttribute("aria-label",values.join(" and ")+". Compare mass and radius from this study.");
          const target=new URL(location.pathname,location.origin);
          target.search=new URLSearchParams({planet:name,metric:"mass-radius",solution:info.retrieved+"."+rows.indexOf(periodRow)});
          target.hash="measurements";
          card.href=target.href;
          card.hidden=false;
          card.onclick=event=>{
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            metric.value="4";
            pinned=target.searchParams.get("solution");
            render();
            el("measurements").scrollIntoView({block:"start"});
            metric.focus({preventScroll:true});
          };
        }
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
      const reported=el("reported-only"), newest=el("newest");
      el("study-filters").hidden=false;
      function drawStudies() {
        const list=items.filter(item=>!reported.checked || item.measure);
        if (newest.checked) list.sort((a,b)=>(b.date||"").localeCompare(a.date||""));
        el("report-count").hidden=!reported.checked && items.some(item=>item.measure);
        el("report-count").textContent=list.some(item=>item.measure) ?
          "Showing "+list.length+" of "+items.length+" grouped entries. The CSV includes all original rows." :
          "No values reported for this measurement. Choose another measurement.";
        el("plot").replaceChildren(...list.map(item => plotRow(item, domain)));
      }
      reported.onchange=newest.onchange=drawStudies;
      drawStudies();
      const save=el("export-data");
      save.textContent="All "+rows.length+" rows · CSV ↓";
      save.onclick=()=>{
        const csv=solutionCSV(name,rows,catalogue.references,field,metrics[field][1],info.retrieved);
        const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
        const a=link("Download",url);
        a.download=name.replace(/[^a-z0-9_-]+/ig,"-")+"-"+metricKeys[field]+".csv";
        a.click();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
      };
    } catch {
      if (current === revision) {
        el("summary").textContent = "Could not load this group of measurements. Select the planet again to retry.";
        const retry=node("button","Retry");
        retry.onclick=()=>render(useAvailable);
        el("load-state").replaceChildren("Unable to load "+name+". ",retry);
        el("load-state").hidden=false;
        if (name !== clock.dataset.name) explainClock("Could not load the orbital period for " + name + ".");
      }
    }
  }
  function populate(preferred, useAvailable = true) {
    const q = planetQuery(search.value);
    const matches=index.search(search.value,filter.checked);
    const same=matches.length===activeMatches.length && matches.every((n,i)=>activeMatches[i]===n);
    if (!same) planet.replaceChildren(...matches.map(n=>new Option(n,n)));
    activeMatches=matches;
    const exact=matches.find(n=>n.toLowerCase()===q);
    if (exact) planet.value=exact;
    else if (matches.includes(preferred)) planet.value=preferred;
    el("clear-search").hidden=!search.value;
    el("matches").textContent=!matches.length?"No matches":matches.length===1?"1 planet":matches.length.toLocaleString("en")+" planets";
    planet.disabled=!matches.length;
    search.setAttribute("aria-invalid",String(!matches.length));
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
    populate(filter.checked && !isCanadian(planet.value) ? "HR 8799 b" : planet.value);
  });
  search.addEventListener("input", () => populate(planet.value));
  search.addEventListener("keydown", event=>{
    if (event.isComposing || !activeMatches.length) return;
    if (event.key==="ArrowDown" || event.key==="ArrowUp") {
      event.preventDefault();
      const direction=event.key==="ArrowDown"?1:-1;
      planet.selectedIndex=(planet.selectedIndex+direction+activeMatches.length)%activeMatches.length;
      render(true);
    }
    if (event.key==="Enter") {event.preventDefault();planet.focus();}
  });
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
  birthdays({catalogue,info,read});
  populate(selected || (filter.checked ? "HR 8799 b" : "TRAPPIST-1 e"), initialMetric < 0);
}
if (!document.documentElement.classList.contains("transit-embed")) start().catch(()=>{
  const retry=node("button","Reload");
  retry.onclick=()=>location.reload();
  el("load-state").replaceChildren("The planet catalogue could not be loaded. ",retry);
  el("load-state").hidden=false;
  el("summary").textContent="The planet catalogue could not be loaded. Reload to try again.";
});

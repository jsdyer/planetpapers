import {pairedRows, plotAxis, takeaway} from "./pairs.mjs";
import {describe} from "./model.mjs";

const el = id => document.getElementById(id);
function node(tag, text, cls) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.textContent = text;
  return n;
}

function source(item) {
  const link = node("a", item.label);
  link.href = item.url;
  return link;
}
function detail(measure) {
  return measure && measure[3] === null ? describe(measure) + " (limit flag unknown)" : describe(measure);
}

function addRow(item) {
  const row = node("tr", "");
  const heading = node("th", "");
  heading.scope = "row";
  heading.append(source(item), node("small", [
    item.date, item.preferred && "Archive default", item.skip || "Point " + item.number
  ].filter(Boolean).join(" · ")));
  row.append(heading);
  for (const [field, title] of [["mass", "Mass"], ["radius", "Radius"], ["period", "Orbit"]]) {
    const cell = node("td", detail(item[field]));
    cell.dataset.label = title;
    row.append(cell);
  }
  return row;
}

function draw(points, selected, errors, select) {
  const x = plotAxis(points.map(r => r.mass), errors);
  const y = plotAxis(points.map(r => r.radius), errors);
  const grid = el("pair-grid");
  grid.replaceChildren();
  grid.classList.toggle("with-errors", errors);
  for (let i = 0; i < 3; i++) {
    const horizontal = node("span", x.labels[i], "pair-x");
    const vertical = node("span", y.labels[i], "pair-y");
    horizontal.style.left = i * 50 + "%";
    vertical.style.bottom = i * 50 + "%";
    grid.append(horizontal, vertical);
  }
  for (const item of points) {
    const [m, mp, mm] = item.mass, [r, rp, rm] = item.radius;
    const left = x.position(m), bottom = y.position(r);
    if (errors) {
      for (const [a, b, w, h] of [
        [x.position(m + (mm ?? 0)), bottom, x.position(m + (mp ?? 0)), bottom],
        [left, y.position(r + (rm ?? 0)), left, y.position(r + (rp ?? 0))]
      ]) {
        if (a === w && b === h) continue;
        const bar = node("span", "", "pair-error");
        bar.dataset.point = item.number;
        Object.assign(bar.style, {left: a+"%", bottom: b+"%", width: (w-a)+"%", height: (h-b)+"%"});
        grid.append(bar);
      }
    }
    const dot = node("button", String(item.number), "pair-dot");
    dot.style.left = left+"%";
    dot.style.bottom = bottom+"%";
    dot.title = item.label+" · "+m+" Earth masses · "+r+" Earth radii";
    dot.setAttribute("aria-label", "Point "+item.number+" · "+dot.title);
    dot.dataset.point = item.number;
    dot.onclick = () => select(item);
    grid.append(dot);
  }
  select(selected);
}

export function renderPairs(rows, references, retrieved, requested) {
  const items = pairedRows(rows, references), pairs = items.filter(t => !t.skip);
  const panel = el("pair-panel"), menu = el("pair-menu"), errors = el("pair-errors");
  el("summary").textContent = takeaway(pairs);
  el("pair-list").replaceChildren(...items.map(addRow));
  el("pair-rows").open = !pairs.length;
  el("pair-count").textContent = "All " + items.length + " source rows · " + pairs.length + " plotted";
  el("pair-compare").hidden = el("pair-guide").hidden = !pairs.length;
  el("pair-grid").replaceChildren();
  menu.replaceChildren();
  el("pair-alert").hidden = !requested;
  panel.hidden = false;
  if (!pairs.length) return;
  const key = item => retrieved + "." + item.index;
  const restored = pairs.find(p => key(p) === requested);
  let selected = restored || pairs.find(p => p.preferred) || pairs[0];
  el("pair-alert").hidden = !requested || Boolean(restored);
  errors.checked = false;
  errors.parentElement.hidden = !pairs.some(p =>
    [p.mass, p.radius].some(([, plus, minus]) => plus || minus));
  menu.replaceChildren(...pairs.map(item => new Option(item.number+" · "+item.label, key(item))));
  function select(item) {
    const changed = item !== selected;
    if (changed) el("pair-alert").hidden = true;
    selected = item;
    menu.value = key(item);
    for (const part of el("pair-grid").querySelectorAll("[data-point]")) {
      const active = +part.dataset.point === item.number;
      part.classList.toggle("picked", active);
      if (part.tagName === "BUTTON") part.setAttribute("aria-pressed", String(active));
    }
    el("pair-caption").textContent = "Selected · "+item.number+" · "+item.label;
    el("pair-source").replaceChildren(source(item));
    el("pair-date").textContent = [item.date, item.preferred && "Archive default"].filter(Boolean).join(" · ");
    for (const field of ["mass", "radius", "period"]) el("pair-"+field).textContent = detail(item[field]);
    const url = new URL(location.href);
    url.searchParams.set("solution", key(item));
    url.hash = "measurements";
    if (changed || restored) history.replaceState(null, "", url);
    el("pair-link").href = url.href;
  }
  menu.onchange = () => select(pairs[menu.selectedIndex]);
  errors.onchange = () => draw(pairs, selected, errors.checked, select);
  errors.onchange();
}

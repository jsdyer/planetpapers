import {prepare, findRecords} from "./records-search.mjs";

const el = id => document.getElementById(id);
const field = el("find-record"), metric = el("record-type"), list = el("record-results");
const status = el("record-hits"), more = el("more-records"), reset = el("reset-records");
const labels = new Map([...metric.options].map(option => [option.value, option.text]));
const initial = metric.querySelector("[selected]")?.value || "";
const directory = new URL("./records/", import.meta.url);
let pending, matches, shown, revision = 0;

function showMore() {
  const start = shown;
  for (const {name, slug, metrics} of matches.slice(start, start + 12)) {
    const row = document.createElement("li");
    const link = document.createElement("a");
    const caption = document.createElement("small");
    const fields = metric.value ? [metric.value] : metrics;
    caption.textContent = fields.map(key => labels.get(key)).join(" · ");
    link.href = new URL("planets/" + slug + "/", directory);
    link.hash = metric.value;
    link.append(name, caption);
    row.append(link);
    list.append(row);
    shown++;
  }
  more.hidden = shown >= matches.length;
  if (start) list.children[start].firstChild.focus();
  status.textContent = matches.length ?
    (more.hidden ? matches.length : shown + " of " + matches.length.toLocaleString("en-CA")) +
      (matches.length === 1 ? " match" : " matches") + " across all pages" :
    (metric.value ? "No matches for this measurement. Try All measurements or a shorter name." :
      "No matching profiles. Try a shorter name or open Planet Papers to search the full archive.");
}

async function search(openFirst = false) {
  const ticket = ++revision;
  list.replaceChildren();
  more.hidden = true;
  shown = 0;
  const idle = !field.value.trim() && metric.value === initial;
  reset.disabled = !field.value && idle;
  if (idle) {
    status.textContent = "Search across all pages. Spaces and hyphens are optional.";
    return;
  }
  status.textContent = "Looking up profiles…";
  try {
    pending ??= fetch(new URL("search.json", directory)).then(response => {
      if (!response.ok) throw Error("Search unavailable");
      return response.json();
    }).then(prepare);
    const profiles = await pending;
    if (ticket !== revision) return;
    matches = findRecords(profiles, field.value, metric.value);
    showMore();
    if (openFirst && matches.length) list.querySelector("a").click();
  } catch {
    if (ticket !== revision) return;
    pending = null;
    status.textContent = "Could not load search. Edit the search to retry or browse the links below.";
  }
}

function clear() {
  field.value = "";
  metric.value = initial;
  search();
  field.focus();
}

field.addEventListener("input", () => search());
metric.addEventListener("change", () => search());
more.addEventListener("click", showMore);
reset.addEventListener("click", clear);
el("profile-search").addEventListener("keydown", event => {
  if (event.isComposing) return;
  if (event.key === "Escape" && event.target !== metric) {
    event.preventDefault();
    clear();
  }
  if (event.target === field && event.key === "Enter") {
    event.preventDefault();
    search(true);
  }
  if (event.target === field && event.key === "ArrowDown" && list.firstChild) {
    event.preventDefault();
    list.firstChild.firstChild.focus();
  }
});
el("profile-search").hidden = false;
search();

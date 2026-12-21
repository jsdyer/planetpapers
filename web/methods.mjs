// Each drawing represents the clue to watch for, not a measured signal.
const clues = {
  transit: ["Dimmer starlight", "M3 10h5c4 0 2 11 8 11s4-11 8-11h5M3 5h26M16 3v4"],
  velocity: ["Shifting colours", "M3 6h26v6H3zM3 19h26v6H3zM16 6v6m-6 7v6M19 15.5h-8m2-2-2 2 2 2"],
  astrometry: ["A star’s motion", "M5 17a11 6 0 1 0 22 0 11 6 0 1 0-22 0M12 11l1-5 1 5 5 1-5 1-1 5-1-5-5-1zM25 4v5m-2.5-2.5h5"],
  imaging: ["A point of light", "M2 16a13 13 0 1 0 26 0 13 13 0 1 0-26 0M9 16a6 6 0 1 0 12 0 6 6 0 1 0-12 0M21 22a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0"],
  timing: ["Early or late dips", "M2 10h3l1 11h4l1-11h7l1 11h4l1-11h6M8 5v3m0 15v4M24 5v3m0 15v4"]
};
function element(tag, name, text) {
  const node = document.createElement(tag);
  node.className = name;
  if (text) node.textContent = text;
  return node;
}
function icon(shape) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", shape);
  svg.append(path);
  return svg;
}

export function guideMethods(choose) {
  const section = document.getElementById("play");
  const methods = [...section.querySelectorAll(".wb-methods button")];
  const items = methods.map(button => ({
    button, name: button.textContent, key: button.id.slice("method-".length)
  }));
  const mode = element("span", "signal-kind");
  const heading = document.getElementById("transit-title");
  heading.after(mode);
  const counts = section.querySelector(".discoveries");
  const more = element("button", "see-discoveries", "Discoveries ↓");
  more.type = "button";
  if (counts) {
    counts.tabIndex = -1;
    section.append(counts);
    mode.after(more);
    more.onclick = () => {
      counts.focus({preventScroll:true});
      counts.scrollIntoView({block:"start"});
    };
  }
  const actions = element("div","method-actions");
  const top = element("button","methods-top","↑ All methods");
  const next = element("button","next-method");
  top.type = next.type = "button";
  actions.append(top,next);
  section.append(actions);
  const go = item => {
    choose(item.key);
    item.button.focus({preventScroll:true});
    section.scrollIntoView({block:"start"});
  };
  for (const [index,item] of items.entries()) {
    const {button,key,name} = item;
    const [clue,shape] = clues[key];
    const label = element("span","method-name",name);
    const hint = element("small","method-clue",clue);
    hint.setAttribute("aria-hidden","true");
    label.append(hint);
    button.replaceChildren(icon(shape),label);
    button.onclick = () => choose(key);
    button.onkeydown = event => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const target = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:items.length-1}[event.key];
      if (target===undefined) return;
      event.preventDefault();
      const neighbour = items[(target + items.length) % items.length];
      choose(neighbour.key);
      neighbour.button.focus();
    };
  }
  return key => {
    const index = items.findIndex(item => item.key===key);
    const current = items[index], upcoming = items[(index+1)%items.length];
    mode.textContent = key==="imaging" ? "ESO image" : key==="timing" ? "Kepler data" : "Simulation";
    more.setAttribute("aria-label","Discoveries using "+current.name.toLowerCase());
    next.textContent = "Try "+upcoming.name.toLowerCase()+" →";
    next.onclick = () => go(upcoming);
    top.onclick = () => go(current);
  };
}

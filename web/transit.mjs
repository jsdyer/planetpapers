import {blocked, percent} from "./transit-model.mjs";
import {makeSky} from "./transit-sky.mjs";

const id = key => document.getElementById(key);
const embed = document.documentElement.classList.contains("transit-embed");
const params = new URLSearchParams(location.search);
const world = id("transit-world"), star = id("transit-star"), offset = id("transit-offset");
const position = id("transit-position"), run = id("transit-run");
const sky = id("transit-sky"), graph = document.querySelector(".tr-graph");
const number = n => n.toLocaleString("en-CA",{maximumSignificantDigits:5});
const featured = ["HD 209458 b","TRAPPIST-1 e","Kepler-1869 b","WASP-47 d","WASP-12 b","55 Cnc e"];
const span = 1.68;
const xAt = t => (2*t-1)*span;

function start({worlds, sources, retrieved}) {
  const paint = makeSky(sky.querySelector("canvas"));
  const names = Object.keys(worlds);
  if (!names.length) throw Error("No planet sizes");
  const initial = Object.hasOwn(worlds,params.get("transit")) ? params.get("transit") :
    featured.find(n => Object.hasOwn(worlds,n)) || names[0];
  for (const [label,list] of [["Try these first",featured.filter(n=>Object.hasOwn(worlds,n))],["More planets",names.filter(n=>!featured.includes(n))]]) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const name of list) group.append(new Option(name,name));
    world.append(group);
  }
  id("tr-stamp").textContent = "NASA archive · "+retrieved;
  if (embed) for (const a of id("play").querySelectorAll("a:not([target])")) {
    a.target = "_blank";
    a.rel = "noopener";
  }

  let ratio, impact, radius, y, frame=0, lastSky="", resume=false;
  let held=null;
  const ghost=document.createElementNS("http://www.w3.org/2000/svg","path");
  ghost.id="tr-held-curve";
  id("tr-trace").after(ghost);
  const compare=document.createElement("div");
  compare.className="tr-compare";
  const hold=document.createElement("button"), summary=document.createElement("div");
  hold.id="transit-hold";
  hold.type="button";
  hold.setAttribute("aria-controls","tr-comparison");
  summary.id="tr-comparison";
  summary.setAttribute("role","status");
  compare.append(hold,summary);
  const tip=id("transit-lab").querySelector(".tr-tip");
  tip.replaceWith(compare);

  function drawComparison() {
    hold.textContent=held?"Clear curve":"Hold curve";
    if (!held) {
      ghost.removeAttribute("d");
      summary.textContent="Hold this dip, then change the star size or path to compare.";
      return;
    }
    ghost.setAttribute("d",traceAt(t=>blocked(held.ratio,xAt(t),held.impact)));
    const values=document.createElement("strong");
    values.textContent="Held dip "+percent(held.drop)+" · Current "+percent(dip(.5));
    const source=document.createElement("a");
    source.href=held.paper;
    source.textContent=held.name;
    source.setAttribute("aria-label",held.name+" radius source · "+held.reference);
    if (embed) { source.target="_blank"; source.rel="noopener"; }
    summary.replaceChildren(values,"Dashed curve · ",source," · star radius "+held.star+" × Earth’s · path "+held.offset+"% of the star’s radius above centre.");
  }
  hold.onclick=()=>{
    held=held?null:{
      ratio,impact,drop:dip(.5),name:world.value,star:star.value,offset:offset.value,
      paper:id("tr-paper").href,reference:id("tr-paper").textContent
    };
    redraw();
  };
  const dip = t => blocked(ratio,xAt(t),impact);
  // Anchor the vertical scale at a full crossing, even when the path misses.
  const chartY = loss => 17 + 76*loss/Math.max(ratio*ratio,held?held.ratio**2:0);
  const traceAt = lossAt => Array.from({length:601},(_,i)=>
    (i?"L":"M")+i+" "+chartY(lossAt(i/600)).toFixed(3)).join("");
  function move(t) {
    t = Math.max(0,Math.min(1,t));
    position.value = Math.round(t*1000);
    const loss = dip(t);
    id("tr-body").setAttribute("transform", "translate("+(300+radius*xAt(t))+" "+y+")");
    id("tr-cursor").setAttribute("transform","translate("+600*t+" 0)");
    id("tr-dot").setAttribute("cx",600*t);
    id("tr-dot").setAttribute("cy",chartY(loss));
    const phase = impact>=1+ratio ? "Misses the star" : loss===0 ? (t<.5?"Before transit":"After transit") :
      Math.hypot(xAt(t),impact)<=1-ratio ? "Fully in front" : "Crossing the edge";
    id("tr-phase").textContent = phase;
    id("tr-light").textContent = percent(1-loss);
    position.setAttribute("aria-valuetext", Math.round(t*100)+"% along the path. "+phase+". "+percent(1-loss)+" of starlight reaches us.");
  }

  function redraw() {
    const [size,slug,ref] = worlds[world.value];
    star.min = Math.max(15,Math.ceil(size/.4));
    star.max = Math.max(220,Number(star.min)*2);
    ratio = size/star.valueAsNumber;
    impact = offset.valueAsNumber/100;
    const [label,url] = sources[ref];
    id("tr-record").href = "./records/planets/"+slug+"/";
    id("tr-record").textContent = world.value+" measurements";
    id("tr-paper").href = url;
    id("tr-paper").textContent = label;
    id("tr-radius").textContent = "About "+number(size)+" × Earth’s radius";
    id("tr-star-size").textContent = star.value+" × Earth’s radius";
    id("tr-offset").textContent = offset.value+"% of star radius";
    star.setAttribute("aria-valuetext",id("tr-star-size").textContent);
    offset.setAttribute("aria-valuetext",id("tr-offset").textContent);
    radius = Math.min(137,308/(1+impact+ratio));
    const cy = Math.max(180,26+(impact+ratio)*radius);
    y = cy-impact*radius;
    if (lastSky !== [cy,radius].join()) {
      paint(cy,radius);
      lastSky = [cy,radius].join();
    }
    id("tr-track").setAttribute("transform","translate(0 "+y+")");
    id("tr-disc").setAttribute("r",ratio*radius);
    id("tr-disc").setAttribute("stroke-width",Math.min(.7,ratio*radius*.15));
    const gap = Math.max(15,ratio*radius+8);
    id("tr-locator").setAttribute("d",`M-7 ${-gap-5}l7 5 7 -5 M-7 ${gap+5}l7 -5 7 5`);
    const trace = traceAt(dip);
    drawComparison();
    for (const [key,value] of presets) {
      id("transit-"+key).setAttribute("aria-pressed",String(offset.valueAsNumber===value));
    }
    id("tr-trace").setAttribute("d",trace);
    id("tr-fill").setAttribute("d",trace+"V17H0Z");
    id("tr-depth").textContent = percent(dip(.5));
    id("tr-lesson").textContent = impact>=1+ratio
      ? "A planet can be there and leave no dip. Its path misses the star from our viewpoint."
      : impact>1-ratio ? "Only part of the planet passes in front of the star. Try Centre for a deeper dip."
      : "The flat bottom is where the entire planet is in front of the star. Try Graze to see a shallower dip.";
    move(position.valueAsNumber/1000);
  }
  function pause(keepPosition=false) {
    resume=keepPosition;
    cancelAnimationFrame(frame);
    frame = 0;
    run.classList.remove("playing");
    run.textContent = resume ? "Resume" : "Play crossing";
  }
  id("transit-panel").addEventListener("deactivate", () => pause(Boolean(frame)));
  run.onclick = () => {
    if (frame) return pause(true);
    const from = resume ? position.valueAsNumber/1000 : 0;
    const start = performance.now()-10500*from;
    run.textContent = "Pause";
    run.classList.add("playing");
    move(from);
    function tick(now) {
      const t = (now-start)/10500;
      move(t);
      if (t<1) frame=requestAnimationFrame(tick);
      else pause();
    }
    frame=requestAnimationFrame(tick);
  };
  position.oninput = () => { pause(); move(position.valueAsNumber/1000); };
  for (const control of [world,star,offset]) control.oninput = redraw;
  world.onchange = () => {
    const url = new URL(location.href);
    url.searchParams.set("transit",world.value);
    history.replaceState(null,"",url);
  };
  const presets=[["centre",0],["graze",100],["miss",145]];
  for (const [key,value] of presets) {
    id("transit-"+key).onclick = () => {
      pause(); position.value=500; offset.value=value; redraw();
    };
  }
  for (const surface of [sky,graph]) {
    function scrub(event) {
      const box = surface.getBoundingClientRect();
      const fraction = (event.clientX-box.left)/box.width;
      move(surface===sky ? .5+(fraction-.5)*600/(2*span*radius) : fraction);
    }
    surface.onpointerdown = event => {
      if (!event.isPrimary || event.button!==0) return;
      pause(); surface.setPointerCapture(event.pointerId); scrub(event);
    };
    surface.onpointermove = event => { if (surface.hasPointerCapture(event.pointerId)) scrub(event); };
  }
  function reset() {
    pause();
    held=null;
    world.value=initial;
    star.min=15; star.value=60; offset.value=18; position.value=425;
    redraw();
  }
  const units=document.createElement("p");
  units.textContent="Hold curve keeps a dashed copy in this tab. Both curves use the same brightness scale and run across the same distance in units of each star’s radius. We scale the graph to fit the larger full dip, so compare the percentages when the scale changes.";
  id("transit-lab").querySelector("details p").after(units);
  id("transit-reset").onclick = () => { reset(); world.onchange(); };
  reset();
  id("transit-loading").hidden=true;
  id("transit-lab").hidden=false;
}

fetch("./data/transits.json").then(r => {
  if (!r.ok) throw Error("Missing transit data");
  return r.json();
}).then(start).catch(() => {
  id("transit-loading").textContent="The planet sizes could not load. Reload to try again or browse the published records.";
});

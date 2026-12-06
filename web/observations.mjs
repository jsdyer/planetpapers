import {timings, nearest, offsetLabel} from "./kepler-timing.mjs";

const id = key => document.getElementById(key);
const level = id("glare-level");
function reveal(value, mark=false) {
  level.value=value;
  const clear=value===100;
  id("glare").style.opacity=1-value/100;
  // SVG does not implement the HTML hidden property.
  id("finder-ring").toggleAttribute("hidden",!mark);
  id("glare-state").textContent=clear?"Published image":"Simulated glare";
  level.setAttribute("aria-valuetext",clear?"Published image":value+" percent revealed, simulated glare");
  id("mask-star").textContent=clear?"Restore glare":"Block the star";
  id("point-planet").textContent=mark?"Hide marker":"Show the planet";
  id("image-answer").textContent=mark?
    "The circle marks PDS 70 b, the bright point just below and to the right of the hidden star.":
    clear?"The glare overlay is off. Can you find a bright point between the dark centre and the wide ring? Choose “Show the planet” to check.":
    "Slide all the way right to see the published image. Look for a small bright point inside the large ring.";
}
level.oninput=()=>reveal(level.valueAsNumber);
id("mask-star").onclick=()=>reveal(level.valueAsNumber===100?0:100);
id("point-planet").onclick=()=>reveal(100,id("finder-ring").hasAttribute("hidden"));
reveal(0);

const first=timings[0][2], span=timings.at(-1)[2]-first;
const x=day=>58+(day-first)*466/span, y=minutes=>134-8*minutes;
const plot=id("timing-plot"), slider=id("timing-index");
slider.max=timings.length-1;
id("timing-end").textContent="Day "+Math.round(span);
function mark(tag,attrs) {
  const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for (const [name,value] of Object.entries(attrs)) node.setAttribute(name,value);
  id("timing-dots").append(node);
}
for (const [,,day,delta,low,high] of timings) {
  mark("line",{x1:x(day),x2:x(day),y1:y(delta-low),y2:y(delta+high),stroke:"#768eae","stroke-width":1.8});
  mark("circle",{cx:x(day),cy:y(delta),r:3.6,fill:"#90efe0"});
}
function select(index) {
  const [number,actual,day,delta,low,high]=timings[index];
  slider.value=index;
  const label="Transit "+number, result=offsetLabel(delta);
  slider.setAttribute("aria-valuetext",label+", "+result);
  id("timing-number").textContent=label;
  id("timing-cursor").setAttribute("cx",x(day));
  id("timing-cursor").setAttribute("cy",y(delta));
  id("timing-day").textContent=label+" · Day "+Math.round(day-first);
  id("timing-result").textContent=result;
  id("timing-error").textContent="Uncertainty · −"+low.toFixed(1)+" / +"+high.toFixed(1)+" min (one sigma).";
  id("timing-values").textContent=label+" · Expected "+day.toFixed(5)+" · Measured "+actual.toFixed(5);
}
function scrub(event) {
  const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(plot.getScreenCTM().inverse());
  select(nearest(first+(point.x-58)*span/466));
}
plot.onpointerdown=event=>{
  if (!event.isPrimary || event.button!==0) return;
  plot.setPointerCapture(event.pointerId);
  scrub(event);
};
plot.onpointermove=event=>{if(plot.hasPointerCapture(event.pointerId)) scrub(event);};
slider.oninput=()=>select(slider.valueAsNumber);
for (const button of document.querySelectorAll("[data-crossing]")) {
  button.onclick=()=>select(timings.findIndex(row=>row[0]===Number(button.dataset.crossing)));
}
select(timings.findIndex(row=>row[0]===26));

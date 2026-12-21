import {timings, nearest, offsetLabel} from "./kepler-timing.mjs";

const id = key => document.getElementById(key);
const level = id("glare-level");
// Keep the target in the same image coordinates as the existing SVG marker.
// Its radius is a hit tolerance for the activity, not a physical measurement.
const target=id("finder-ring").querySelector("circle");
const {width,height}=id("finder-ring").viewBox.baseVal;
const picker=document.createElement("button");
picker.type="button";
picker.id="image-pick";
picker.setAttribute("aria-label","Locate PDS 70 b. Use the arrow keys to aim and Enter to check.");
const reticle=document.createElement("span");
reticle.hidden=true;
picker.append(reticle);
id("finder-ring").after(picker);
const feedback=document.createElement("p");
feedback.id="image-feedback";
feedback.setAttribute("role","status");
picker.parentElement.after(feedback);
let aimX=width/2, aimY=height/2;
function aim(x,y) {
  aimX=Math.max(0,Math.min(width,x));
  aimY=Math.max(0,Math.min(height,y));
  reticle.style.left=100*aimX/width+"%";
  reticle.style.top=100*aimY/height+"%";
  reticle.hidden=false;
}
picker.onkeydown=event=>{
  const step={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
  if (!step) return;
  event.preventDefault();
  if (level.valueAsNumber!==100 || !id("finder-ring").hasAttribute("hidden")) reveal(100);
  aim(aimX+step[0]*width/25,aimY+step[1]*height/25);
  feedback.textContent="Aiming "+Math.round(100*aimX/width)+"% from the left, "+Math.round(100*aimY/height)+"% from the top. Press Enter to check.";
};
picker.onclick=event=>{
  if (level.valueAsNumber!==100 || !id("finder-ring").hasAttribute("hidden")) {
    reveal(100);
    return;
  }
  const box=picker.getBoundingClientRect();
  if (event.detail) aim((event.clientX-box.left)*width/box.width,(event.clientY-box.top)*height/box.height);
  else aim(aimX,aimY);
  const dx=target.cx.baseVal.value-aimX, dy=target.cy.baseVal.value-aimY;
  if (Math.hypot(dx,dy)<=target.r.baseVal.value) {
    reveal(100,true);
    feedback.textContent="You found PDS 70 b! Your pick was inside the circle.";
  } else {
    const direction=Math.abs(dx)>Math.abs(dy) ? (dx>0?"right":"left") : (dy>0?"down":"up");
    feedback.textContent="Try a little further "+direction+". Look for a bright point inside the ring.";
  }
};
function reveal(value, mark=false) {
  aimX=width/2;
  aimY=height/2;
  reticle.hidden=true;
  feedback.textContent=mark?"The circle marks PDS 70 b. Tap the image to try again.":
    value===100?"Tap the planet to check your guess, or choose Show the planet.":"Block the star to start looking for PDS 70 b.";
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
    clear?"Look between the dark centre and the wide ring. A pick inside the marker circle counts as a hit. The circle gives you room to aim.":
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
// Navigate observations, respecting gaps in the authors’ numbering.
const stepper=document.createElement("div");
stepper.className="timing-stepper";
slider.before(stepper);
function stepButton(delta) {
  const button=document.createElement("button");
  button.type="button";
  button.id=delta<0?"timing-previous":"timing-next";
  button.textContent=delta<0?"←":"→";
  button.setAttribute("aria-label",(delta<0?"Previous":"Next")+" observed crossing");
  button.onclick=()=>select(slider.valueAsNumber+delta);
  return button;
}
const previous=stepButton(-1), next=stepButton(1);
stepper.append(previous,slider,next);
function mark(tag,attrs) {
  const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for (const [name,value] of Object.entries(attrs)) node.setAttribute(name,value);
  id("timing-dots").append(node);
}
for (const [,,day,delta,low,high] of timings) {
  mark("line",{x1:x(day),x2:x(day),y1:y(delta-low),y2:y(delta+high),stroke:"#768eae","stroke-width":1.8});
  mark("circle",{cx:x(day),cy:y(delta),r:3.6,fill:"#90efe0"});
}
const uncertainty=document.createElementNS("http://www.w3.org/2000/svg","line");
uncertainty.setAttribute("stroke","#ffbf71");
uncertainty.setAttribute("stroke-width",3.2);
id("timing-cursor").before(uncertainty);
function select(index) {
  const [number,actual,day,delta,low,high]=timings[index];
  slider.value=index;
  previous.disabled=index===0;
  next.disabled=index===timings.length-1;
  for (const button of document.querySelectorAll("[data-crossing]")) {
    button.setAttribute("aria-pressed",String(Number(button.dataset.crossing)===number));
  }
  const label="Transit "+number, result=offsetLabel(delta);
  slider.setAttribute("aria-valuetext",label+", "+result);
  id("timing-number").textContent=label;
  uncertainty.setAttribute("x1",x(day));
  uncertainty.setAttribute("x2",x(day));
  uncertainty.setAttribute("y1",y(delta-low));
  uncertainty.setAttribute("y2",y(delta+high));
  id("timing-cursor").setAttribute("cx",x(day));
  id("timing-cursor").setAttribute("cy",y(delta));
  id("timing-day").textContent=label+" · Day "+Math.round(day-first);
  id("timing-result").textContent=result;
  const includesZero=delta-low<=0 && delta+high>=0;
  id("timing-error").textContent="Uncertainty · −"+low.toFixed(1)+" / +"+high.toFixed(1)+" min (one sigma). "+
    (includesZero?"The expected time falls inside this range.":"The expected time is outside this range.");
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

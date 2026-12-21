import {guideMethods} from "./methods.mjs";
import {orbit, sample, shiftNm, shiftMHz, lunarWidthMm} from "./wobble-model.mjs";

const id = key => document.getElementById(key);
const fmt = n => Math.abs(n)<1e-12 ? "0" : n.toLocaleString("en-CA",{maximumSignificantDigits:4});
const signed = n => (n>1e-12?"+":"")+fmt(n);
const width = mm => mm>=1000 ? fmt(mm/1000)+" m" : mm>=10 ? fmt(mm/10)+" cm" : fmt(mm)+" mm";
const params = new URLSearchParams(location.search);
const world=id("wobble-world"), angle=id("wobble-angle"), distance=id("wobble-distance");
const time=id("wobble-time"), run=id("wobble-run");
const intro=id("method-intro");
const messages={
  imaging:"Block the glare, then tap the young planet in the gap between the star and the bright ring.",
  timing:"Kepler-19 b crosses its star roughly every 9.3 days. Find the early and late crossings that gave away a second planet.",
  transit:"Drag the planet across the star. Watch the dip in light, then try a different path or star size.",
  velocity:"Play the orbit. Watch the dark line shift left as the star moves towards us and right as it moves away.",
  astrometry:"Play the orbit and follow the gold star. Its motion against the white stars can reveal a hidden companion."
};
const examples={
  "Earth-like example":[1,365.25],
  "Jupiter-like example":[318,4333]
};
let method="transit", data, loading=false, model, days, frame=0;

function setQuery(key,value) {
  const url=new URL(location.href);
  if(value) url.searchParams.set(key,value);
  else url.searchParams.delete(key);
  url.hash="play";
  history.replaceState(null,"",url);
}

function circle(group,x,y,r,fill) {
  const node=document.createElementNS("http://www.w3.org/2000/svg","circle");
  for (const [key,value] of Object.entries({cx:x,cy:y,r,fill})) node.setAttribute(key,value);
  group.append(node);
  return node;
}
for (let i=1;i<=177;i++) {
  circle(id("wb-stars"),300+294*Math.sin(i*432.08),177+172*Math.sin(i*i*34.76),
    i%16===0?2.8:.5+i%4*.31,i%3===0?"#b8c3eb":"#fff4da");
}
const trail=Array.from({length:32},()=>circle(id("wb-trail"),0,0,3,"#82e6d9"));
const steps = [["wb-first",0],["wb-half",.5],["wb-return",1]];
function tell(t,p) {
  const atStart=t===0, halfway=t===.5, returned=t===1;
  const rv=method==="velocity";
  let title, explanation;
  if (rv) {
    const towards=p.velocity<0;
    title=!model.amplitude ? "The two lines stay aligned" : !p.velocity ? "The lines line up for a moment" :
      towards ? "Left of centre · coming towards us" : "Right of centre · moving away";
    if (!model.amplitude) {
      explanation="We are looking straight down on the orbit. The star moves sideways, so this method misses it. Switch to Astrometry and play the same orbit.";
    } else if (atStart) {
      explanation="The lower black line is left of the white guide. The light waves reaching us are squeezed closer together. Choose Halfway.";
    } else if (halfway) {
      explanation="The line has crossed to the red side. The waves are stretched out. The star is moving away from us now. Choose Return.";
    } else if (returned) {
      explanation="Back on the blue side after "+fmt(days)+" days. If this back-and-forth shift keeps repeating, something may be pulling the star around.";
    } else if (!p.velocity) {
      explanation="The star is moving sideways right now. For this instant it has no speed towards or away from us.";
    } else {
      explanation=towards?"The lower line is on the blue side of its usual position. This shift towards shorter wavelengths is a blueshift.":
        "The lower line is on the red side of its usual position. This shift towards longer wavelengths is a redshift.";
    }
  } else {
    title=atStart?"Remember the gold star’s position":returned?"Back where it started":halfway?"The gold star has switched sides":"Follow the same gold star";
    if (atStart) {
      explanation="The dashed ring marks where the gold star starts. Choose Halfway. Watch the gold star while the two white reference stars stay put.";
    } else if (halfway) {
      explanation="The gold star is now left of its starting ring. The turquoise dots mark where it was earlier. Choose Return to see where it goes next.";
    } else if (returned) {
      explanation="After "+fmt(days)+" days the star is back in the ring. "+(!model.amplitude ?
        "Face-on, its positions trace a full circle even though its light never shifts towards blue or red." :
        "A repeating path like this can reveal the pull of an unseen companion.");
    } else {
      explanation="Each turquoise dot marks an earlier position of this one star. Compare its position with the starting ring and the fixed white stars.";
    }
  }
  for (const [key,phase] of steps) {
    id(key).setAttribute("aria-pressed",String(t===phase));
    id(key).classList.toggle("wb-next",(!rv||model.amplitude>0)&&((atStart&&phase===.5)||(halfway&&phase===1)));
  }
  id("wb-finding-title").textContent="Day "+fmt(days*t)+" · "+title;
  if (id("wb-finding").textContent!==explanation) id("wb-finding").textContent=explanation;
}
function announce() {
  id("wb-announcement").textContent=id("wb-finding-title").textContent+". "+id("wb-finding").textContent+" "+id("wb-signal").textContent+". "+id("wb-scale").textContent;
}
for (const [key,phase] of steps) id(key).onclick=()=>{
  stop(); move(phase);
  announce();
};

// The spectrum exaggerates a tiny wavelength change. The colour of the
// marker encodes direction, and the dark line shows the size of the shift.
function showShift(velocity) {
  const fraction=velocity/model.speed;
  const shift=45*fraction;
  const colour=velocity<0?"#69baff":velocity>0?"#ff847b":"#f7f1da";
  id("wb-spectrum").style.setProperty("--shift-colour",colour);
  id("wb-lines").style.transform="translateX("+shift+"%)";
  const arrow=id("wb-vector");
  arrow.style.left=(50+Math.min(0,shift))+"%";
  arrow.style.width=Math.abs(shift)+"%";
  arrow.dataset.direction=velocity<0?"left":velocity>0?"right":"still";
  id("wb-colour").textContent=velocity<0?"← Blueshift · coming towards us":
    velocity>0?"Redshift · moving away →":"Aligned · no Doppler shift";
  id("wb-dot").setAttribute("fill",colour);
}
const chartY = p => method==="velocity" ? 63-53*p.velocity/model.speed : 63-53*p.x*10/distance.valueAsNumber;
function move(t) {
  t=Math.min(1,Math.max(0,t));
  time.value=Math.round(1000*t);
  const p=sample(model,t);
  let value,state;
  const x=300+54*p.x,y=164+54*p.y,px=300-129*p.x,py=164-129*p.y;
  id("wb-sun").setAttribute("transform",`translate(${x} ${y})`);
  id("wb-planet").setAttribute("cx",px);
  id("wb-planet").setAttribute("cy",py);
  id("wb-pair").setAttribute("d",`M${x} ${y}L${px} ${py}`);
  id("wb-motion").setAttribute("d",`M${x-30*p.y} ${y+30*p.x}l${-41*p.y} ${41*p.x}`);
  tell(t,p);
  if (method==="velocity") {
    showShift(p.velocity);
    id("wb-now").textContent="Same line in the star’s light · day "+fmt(days*t);
    value=signed(p.velocity)+" m/s";
    state=Math.abs(p.velocity)<1e-9?"No shift":p.velocity>0?"Away · redshift":"Towards us · blueshift";
    id("wb-signal").textContent=!p.velocity?"Same wavelength and frequency":p.velocity<0?
      "Blue shift · shorter waves, higher frequency":"Red shift · longer waves, lower frequency";
    id("wb-scale").textContent="Wavelength change "+signed(shiftNm(p.velocity)*1000)+" pm · Frequency change "+signed(shiftMHz(p.velocity))+" MHz";
    id("wb-day").textContent="Day "+fmt(days*t)+" · The graph converts the shift into speed. Positive means away and negative means towards us.";
  } else {
    const r=125*10/distance.valueAsNumber;
    const targetX=300+r*p.x, targetY=177+r*p.y*model.flatten;
    id("wb-target").setAttribute("transform",`translate(${targetX} ${targetY})`);
    id("wb-gap").setAttribute("x1",300+r);
    id("wb-gap").setAttribute("x2",targetX);
    id("wb-gap").setAttribute("y2",targetY);
    const gap=Math.hypot(model.angular-p.east,p.north);
    id("wb-signal").textContent=fmt(gap)+" µas from Start";
    id("wb-scale").textContent=gap?
      "The gold line spans the same angle as "+width(lunarWidthMm(gap))+" seen at the Moon’s distance.":
      "The star is in the starting ring. Choose Halfway to measure the gap.";
    trail.forEach((dot,i)=>dot.setAttribute("visibility",i/trail.length<t?"visible":"hidden"));
    value=signed(p.east)+" µas";
    state=p.east>0?"Right of centre":p.east<0?"Left of centre":"In line with centre";
    id("wb-day").textContent="Day "+fmt(days*t)+" · The graph rises as the star moves right and falls as it moves left. The gold line in the sky measures the gap from Start.";
  }
  id("wb-value").textContent=value;
  id("wb-state").textContent=state;
  id("wb-cursor").setAttribute("transform","translate("+t*600+" 0)");
  id("wb-dot").setAttribute("cx",t*600);
  id("wb-dot").setAttribute("cy",chartY(p));
  time.setAttribute("aria-valuetext","Day "+fmt(days*t)+". "+value+". "+state+". "+id("wb-signal").textContent);
}

function draw() {
  const name=world.value, synthetic=Object.hasOwn(examples,name);
  const [mass,period,slug,ref]=synthetic?examples[name]:data.worlds[name];
  days=period;
  const tilt=angle.valueAsNumber, pc=distance.valueAsNumber;
  model=orbit(mass,days,tilt,pc);
  const rv=method==="velocity";
  id("wb-sky").hidden=rv;
  id("wb-observation").textContent=rv?"Watch the colour shift":"Watch the gold star wobble";
  id("wb-curve").setAttribute("stroke",rv?"url(#wb-doppler)":"#78e6d9");
  id("wb-dot").setAttribute("fill","#ffcb82");
  if (!frame) run.textContent=rv?"Play colour shift":"Play wobble";
  id("wb-hint").textContent=rv?
    "Compare the dark line with the white guide. We magnify the shift. The star itself would look the same colour.":
    "The dashed path predicts the wobble in microarcseconds (µas). We enlarge the motion so you can see it.";
  id("wb-how").href=rv?"#wb-spectrograph":"#wb-camera";
  id("wb-how").textContent=rv?"How a spectrograph records this ↓":"How a camera measures µas ↓";
  id("wb-spectrograph").hidden=!rv;
  id("wb-camera").hidden=rv;
  id("wb-spectrum").hidden=!rv;
  id("wb-distance-label").hidden=rv;
  id("wb-inputs").textContent=fmt(mass)+" × Earth’s mass · "+fmt(days)+" days per orbit";
  id("wb-angle-label").textContent=tilt+"°"+(!tilt?" · face-on":tilt===90?" · edge-on":"");
  id("wb-distance").textContent=pc+" parsecs";
  id("wobble-face").setAttribute("aria-pressed",String(tilt===0));
  id("wobble-edge").setAttribute("aria-pressed",String(tilt===90));
  angle.setAttribute("aria-valuetext",id("wb-angle-label").textContent);
  distance.setAttribute("aria-valuetext",id("wb-distance").textContent);
  id("wb-unit").textContent=rv?"Radial velocity":"Angle from centre";
  id("wb-high").textContent=rv?"Red":"Right";
  id("wb-low").textContent=rv?"Blue":"Left";
  id("wb-chart-label").textContent=rv?"Doppler shift over time":"Wobble over time";
  id("wb-peak-label").textContent=rv?"Peak radial speed":"Maximum east offset";
  id("wb-peak").textContent=rv?fmt(model.amplitude)+" m/s":fmt(model.angular)+" µas";
  id("wb-compare").textContent=rv?"See this orbit in astrometry":"See this orbit in radial velocity";
  id("wb-source").hidden=synthetic;
  id("wb-face-demo").textContent=tilt?"Try this orbit face-on":rv?"See the circle in astrometry":"See the still line in radial velocity";
  if (!synthetic) {
    id("wb-record").textContent=name+" measurements";
    id("wb-record").href="./records/planets/"+slug+"/";
    id("wb-paper").textContent=data.sources[ref][0];
    id("wb-paper").href=data.sources[ref][1];
  }
  id("wb-sight").textContent=tilt?"↓ Our side of the orbit":"We look down from above";
  if (rv) {
    id("wb-lesson").textContent=!tilt?"Face-on, the star moves across our sky. No part of its motion points towards us. Switch to astrometry to see the full circle.":
      tilt===90?"Edge-on gives the strongest Doppler shift. Try Face-on and watch the graph flatten.":
      "Try Face-on. The star keeps moving, but the lines stop shifting because the motion is across our sky.";
  } else {
    const start=300+125*10/pc;
    id("wb-start-ring").setAttribute("cx",start);
    id("wb-start-ring").setAttribute("cy",177);
    id("wb-start-label").setAttribute("x",start);
    id("wb-ruler").textContent=fmt(model.angular*pc/10*100/125)+" µas";
    id("wb-lesson").textContent=(!tilt?"Face-on, the star traces a circle. The radial velocity signal disappears.":tilt===90?"Edge-on, the path collapses to a line. The radial velocity signal is strongest.":"The tilted circle looks like an ellipse from here.")+" Double the distance to halve the apparent motion.";
    const rx=start-300, ry=rx*model.flatten;
    id("wb-path").setAttribute("d",ry?
      `M${start},177a${rx},${ry} 0 1,1 ${-2*rx},0a${rx},${ry} 0 1,1 ${2*rx},0`:
      `M${start},177H${300-rx}`);
    trail.forEach((dot,i)=>{
      const p=sample(model,i/trail.length), scale=125*10/pc;
      dot.setAttribute("cx",300+scale*p.x);
      dot.setAttribute("cy",177+scale*p.y*model.flatten);
    });
  }
  id("wb-curve").setAttribute("d",Array.from({length:301},(_,i)=>
    (i?"L":"M")+2*i+" "+chartY(sample(model,i/300)).toFixed(2)).join(""));
  move(time.valueAsNumber/1000);
}

function stop() {
  cancelAnimationFrame(frame);
  frame=0;
  run.classList.remove("playing");
  run.textContent=method==="velocity"?"Play colour shift":"Play wobble";
}
run.onclick=()=>{
  if (frame) { stop(); run.textContent="Resume"; return; }
  const start=performance.now()-(time.valueAsNumber===1000?0:time.valueAsNumber)*12;
  run.textContent="Pause";
  run.classList.add("playing");
  function tick(now) {
    const t=(now-start)/12000;
    move(t);
    if (t>=1) stop();
    else frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
};
time.oninput=()=>{ stop(); move(time.valueAsNumber/1000); };
const plot=document.querySelector(".wb-plot");
function scrub(e) {
  const box=plot.getBoundingClientRect();
  move((e.clientX-box.left)/box.width);
}
plot.onpointerdown=e=>{
  if (!e.isPrimary || e.button!==0) return;
  stop(); plot.setPointerCapture(e.pointerId); scrub(e);
};
plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId)) scrub(e);};
angle.oninput=distance.oninput=draw;
id("wobble-face").onclick=()=>{ angle.value=0; draw(); };
id("wobble-edge").onclick=()=>{ angle.value=90; draw(); };
id("wb-face-demo").onclick=()=>{
  stop();
  const alreadyFaceOn=angle.valueAsNumber===0;
  angle.value=0;
  time.value=1000;
  if (alreadyFaceOn) choose(method==="velocity"?"astrometry":"velocity");
  else draw();
  announce();
  id("play").scrollIntoView({block:"start"});
};
id("wb-compare").onclick=()=>{
  choose(method==="velocity"?"astrometry":"velocity");
  id("method-"+method).focus({preventScroll:true});
  id("play").scrollIntoView({block:"start"});
};
world.onchange=()=>{ setQuery("wobble",world.value); draw(); };
function reset() {
  stop();
  const requested=params.get("wobble") || params.get("transit");
  world.value=Object.hasOwn(data.worlds,requested)||Object.hasOwn(examples,requested)?requested:world.options[0].value;
  time.value=0; angle.value=60; distance.value=10;
  draw();
}
id("wobble-reset").onclick=()=>{ reset(); setQuery("wobble",world.value); };

async function load() {
  loading=true;
  try {
    const response=await fetch("./data/wobbles.json");
    if (!response.ok) throw Error("No mass and period data");
    const result=await response.json();
    const names=Object.keys(result.worlds);
    const picks=["HD 209458 b","51 Peg b","TRAPPIST-1 e","55 Cnc e","WASP-47 d"].filter(n=>names.includes(n));
    for (const [label,list] of [["Try these first",picks],["Rounded examples",Object.keys(examples)],["More archive planets",names.filter(n=>!picks.includes(n))]]) {
      const group=document.createElement("optgroup");
      group.label=label;
      for (const name of list) group.append(new Option(name,name));
      world.append(group);
    }
    id("wb-stamp").textContent="NASA archive · "+result.retrieved;
    data=result;
    reset();
    id("wobble-loading").hidden=true;
    id("wobble-lab").hidden=false;
  } catch {
    id("wobble-loading").textContent="Could not load planet masses. Try another method and come back, or reload.";
  } finally { loading=false; }
}

function choose(next,write=true) {
  stop();
  id("transit-panel").dispatchEvent(new Event("deactivate"));
  method=next;
  guide(method);
  for (const key of Object.keys(messages)) id("method-"+key).setAttribute("aria-pressed",String(key===method));
  intro.textContent=messages[method];
  for (const item of document.querySelectorAll("[data-discovery]")) item.hidden=item.dataset.discovery!==method;
  for (const row of document.querySelectorAll("[data-row]")) row.classList.toggle("current",row.dataset.row===method);
  id("transit-panel").hidden=method!=="transit";
  const wobble=method==="velocity" || method==="astrometry";
  id("wobble-panel").hidden=!wobble;
  for (const key of ["imaging","timing"]) id(key+"-panel").hidden=method!==key;
  if (write) setQuery("method",method==="transit"?null:method);
  if (!wobble) return;
  if (data) draw();
  else if (!loading) load();
}
// Keep the sample moments next to the signal, above the longer explanation.
id("wobble-time").parentElement.after(document.querySelector(".wb-steps"));
const guide=guideMethods(choose);
const requested=params.get("method");
choose(Object.hasOwn(messages,requested)?requested:"transit",false);

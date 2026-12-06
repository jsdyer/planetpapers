import {orbit, sample, shiftNm} from "./wobble-model.mjs";

const id = key => document.getElementById(key);
const fmt = n => Math.abs(n)<1e-12 ? "0" : n.toLocaleString("en-CA",{maximumSignificantDigits:4});
const signed = n => (n>1e-12?"+":"")+fmt(n);
const params = new URLSearchParams(location.search);
const world=id("wobble-world"), angle=id("wobble-angle"), distance=id("wobble-distance");
const time=id("wobble-time"), run=id("wobble-run");
const intro=id("method-intro");
const messages={
  transit:intro.textContent,
  velocity:"Play the orbit. As the planet pulls its star towards us, the dark lines slide towards blue. Half an orbit later they slide towards red. This repeating shift can give away an unseen planet.",
  astrometry:"Can you see the gold star move against the other stars? Play the orbit and follow its trail. Measuring that tiny change in position can reveal an unseen planet."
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
for (const band of document.querySelectorAll(".wb-band i")) {
  for (const [x,width] of [[13,1],[21,2],[23,.7],[37,1.2],[49,.9],[51,2],[65,.6],[77,1.7],[87,.9]]) {
    const line=document.createElement("b");
    line.style.left=x+"%"; line.style.width=width+"%";
    band.append(line);
  }
}

const chartY = p => method==="velocity" ? 63-53*p.velocity/model.speed : 63-53*p.x*10/distance.valueAsNumber;
function move(t) {
  t=Math.min(1,Math.max(0,t));
  time.value=Math.round(1000*t);
  const p=sample(model,t);
  let value,state;
  if (method==="velocity") {
    const x=300+54*p.x,y=164+54*p.y,px=300-129*p.x,py=164-129*p.y;
    id("wb-sun").setAttribute("transform",`translate(${x} ${y})`);
    id("wb-planet").setAttribute("cx",px);
    id("wb-planet").setAttribute("cy",py);
    id("wb-pair").setAttribute("d",`M${x} ${y}L${px} ${py}`);
    id("wb-lines").style.transform="translateX("+9*p.velocity/model.speed+"%)";
    value=signed(p.velocity)+" m/s";
    state=Math.abs(p.velocity)<1e-9?"No shift":p.velocity>0?"Away · redshift":"Towards us · blueshift";
    id("wb-day").textContent="Day "+fmt(days*t)+" · A 550 nm line shifts by "+signed(shiftNm(p.velocity)*1000)+" pm (trillionths of a metre).";
  } else {
    const r=125*10/distance.valueAsNumber;
    id("wb-target").setAttribute("transform",`translate(${300+r*p.x} ${177+r*p.y*model.flatten})`);
    value=signed(p.east)+" µas";
    state="North offset "+signed(p.north)+" µas";
    id("wb-day").textContent="Day "+fmt(days*t)+" · The teal dots mark the same star at 32 points in its orbit. The graph tracks left and right motion.";
  }
  id("wb-value").textContent=value;
  id("wb-state").textContent=state;
  id("wb-cursor").setAttribute("transform","translate("+t*600+" 0)");
  id("wb-dot").setAttribute("cx",t*600);
  id("wb-dot").setAttribute("cy",chartY(p));
  time.setAttribute("aria-valuetext","Day "+fmt(days*t)+". "+value+". "+state);
}

function draw() {
  const name=world.value, synthetic=Object.hasOwn(examples,name);
  const [mass,period,slug,ref]=synthetic?examples[name]:data.worlds[name];
  days=period;
  const tilt=angle.valueAsNumber, pc=distance.valueAsNumber;
  model=orbit(mass,days,tilt,pc);
  const rv=method==="velocity";
  id("wb-top").setAttribute("visibility",rv?"visible":"hidden");
  id("wb-field").setAttribute("visibility",rv?"hidden":"visible");
  id("wb-spectrum").hidden=!rv;
  id("wb-distance-label").hidden=rv;
  id("wb-inputs").textContent=fmt(mass)+" × Earth’s mass · "+fmt(days)+" days per orbit";
  id("wb-angle-label").textContent=tilt+"°"+(!tilt?" · face-on":tilt===90?" · edge-on":"");
  id("wb-distance").textContent=pc+" parsecs";
  angle.setAttribute("aria-valuetext",id("wb-angle-label").textContent);
  distance.setAttribute("aria-valuetext",id("wb-distance").textContent);
  id("wb-unit").textContent=rv?"Star’s radial velocity":"East offset";
  id("wb-chart-label").textContent=rv?"Velocity · away is up":"Position · east is up";
  id("wb-peak-label").textContent=rv?"Peak radial speed":"Maximum east offset";
  id("wb-peak").textContent=rv?fmt(model.amplitude)+" m/s":fmt(model.angular)+" µas";
  id("wb-compare").textContent=rv?"See this orbit in astrometry":"See this orbit in radial velocity";
  id("wb-source").hidden=synthetic;
  if (!synthetic) {
    id("wb-record").textContent=name+" measurements";
    id("wb-record").href="./records/planets/"+slug+"/";
    id("wb-paper").textContent=data.sources[ref][0];
    id("wb-paper").href=data.sources[ref][1];
  }
  if (rv) {
    id("wb-sight").textContent=tilt?"↓ Towards observer · wobble enlarged":"Observer above orbit · wobble enlarged";
    id("wb-lesson").textContent=!tilt?"Face-on, the star moves across our sky. No part of its motion points towards us. Switch to astrometry to see the full circle.":
      tilt===90?"Edge-on gives the strongest Doppler shift. Try Face-on and watch the graph flatten.":
      "Try Face-on. The star keeps moving, but the lines stop shifting because the motion is across our sky.";
  } else {
    id("wb-scale").textContent="Magnified · µas = microarcseconds";
    id("wb-ruler").textContent=fmt(model.angular*pc/10*100/125)+" µas";
    id("wb-lesson").textContent=(!tilt?"Face-on, the star traces a circle. The radial velocity signal disappears.":tilt===90?"Edge-on, the path collapses to a line. The radial velocity signal is strongest.":"The tilted circle looks like an ellipse from here.")+" Double the distance to halve the apparent motion.";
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
  run.textContent="Play orbit";
}
run.onclick=()=>{
  if (frame) { stop(); run.textContent="Resume"; return; }
  const start=performance.now()-(time.valueAsNumber===1000?0:time.valueAsNumber)*12;
  run.textContent="Pause";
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
  time.value=85; angle.value=60; distance.value=10;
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
  for (const key of Object.keys(messages)) id("method-"+key).setAttribute("aria-pressed",String(key===method));
  intro.textContent=messages[method];
  id("transit-panel").hidden=method!=="transit";
  id("wobble-panel").hidden=method==="transit";
  if (write) setQuery("method",method==="transit"?null:method);
  if (method==="transit") return;
  if (data) draw();
  else if (!loading) load();
}
for (const key of Object.keys(messages)) id("method-"+key).onclick=()=>choose(key);
const requested=params.get("method");
choose(Object.hasOwn(messages,requested)?requested:"transit",false);

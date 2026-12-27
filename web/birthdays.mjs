import {defaultPeriod,describe} from "./model.mjs";
import {comparisonURL} from "./explorer-model.mjs";
import {trips,tally,marks,options,parseTrip,tripLink,periodText,ageInDays} from "./birthday-model.mjs";

const get=key=>document.getElementById("birthday-"+key);
const number=(n,d=3)=>n.toLocaleString("en-CA",{maximumFractionDigits:d});
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
function svg(parent,tag,attrs){
  const element=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
  parent.append(element);
  return element;
}
function decorate(){
  const stars=document.getElementById("bd-stars");
  for(let i=0;i<80;i++){
    svg(stars,"circle",{cx:(137*i+21)%399,cy:(i*i*11+17)%248,r:.65+(i%3)*.42,opacity:.45+(i%6)*.1});
  }
  const candles=document.getElementById("bd-candles");
  return Array.from({length:6},(_,i)=>{
    const group=svg(candles,"g",{transform:"translate("+(120+32*i)+" "+(179-Math.abs(i-2.5)*2)+")"});
    svg(group,"use",{href:"#bd-wick",color:["#1aafa4","#ff5a80","#7555c9"][i%3]});
    return svg(group,"use",{href:"#bd-flame",visibility:"hidden"});
  });
}
function paint(candles,count){
  const whole=count?.whole||0;
  const phase=count?.phase||0;
  const x=137*Math.cos(phase*2*Math.PI),y=50*Math.sin(phase*2*Math.PI);
  document.getElementById("bd-runner").setAttribute("transform","translate("+x+" "+y+")");
  document.getElementById("bd-trail").setAttribute("d",phase?
    "M137 0 A137 50 0 "+(phase>.5?1:0)+" 1 "+x+" "+y:"");
  candles.forEach((flame,i)=>flame.setAttribute("visibility",i<whole?"visible":"hidden"));
  get("score").textContent=count?number(whole)+" "+(whole===1?"year":"years"):"? years";
}

export function birthdays({catalogue,info,read}){
  const panel=document.getElementById("birthdays");
  const picker=get("world"),launch=get("launch"),current=get("current"),title=get("title");
  const candles=decorate(),scrub=get("scrub"),picks=get("picks"),result=get("result");
  const calculator=get("calculator"),age=get("number");
  let game,serial=0,frame=null,opener=launch;
  const repeat=get("replay");
  function stop(){
    cancelAnimationFrame(frame);
    frame=null;
    repeat.textContent="Replay";
  }
  function seek(fraction){
    const {period,days,total}=game;
    // For an age of many thousands of orbits, keep the last five crossings legible.
    const start=Math.max(0,total.whole-5)*period;
    const now=fraction===1?days:start+fraction*(days-start);
    const hours=days<=3;
    const t=number(hours?now*24:now,2)+(hours?" h":" d");
    get("time").textContent=t;
    const count=tally(now,period);
    scrub.value=String(fraction*10000);
    scrub.setAttribute("aria-valuetext",t+" elapsed, "+marks(count.whole));
    paint(candles,count);
  }
  function replay(){
    if(frame!==null){stop();return;}
    const start=performance.now();
    const duration=Math.min(5000,1800+game.total.turns*520);
    repeat.textContent="Stop";
    function tick(now){
      const t=Math.min(1,Math.max(0,(now-start)/duration));
      seek(t);
      if(t===1)stop();
      else frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  repeat.onclick=replay;
  scrub.oninput=()=>{stop();seek(scrub.valueAsNumber/10000);};
  reduced.addEventListener("change",()=>{if(frame!==null){stop();seek(1);}});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  function move(){
    title.focus({preventScroll:true});
    panel.scrollIntoView({block:panel.offsetHeight>innerHeight?"start":"nearest"});
  }
  function link(){
    const url=new URL(location.href);
    url.hash=game?.personal?"":new URL(tripLink(url,game.trip,game.answer)).hash;
    history.replaceState(null,"",url);
  }
  function display(guess){
    stop();
    const {trip,answer,personal,total,days,period,row}=game;
    const {whole,phase}=total;
    const preset=game.preset;
    for(const button of get("spans").children){
      button.setAttribute("aria-pressed",String(Number(button.dataset.span)===preset));
    }
    get("readout").hidden=!answer;
    get("readout").textContent="One orbit · "+number(period,9)+" Earth "+(period===1?"day":"days");
    const [author,href]=catalogue.references[row[0]];
    const ref=document.createElement("a");
    ref.href=href;
    ref.textContent=author;
    get("origin").replaceChildren("NASA archive · "+info.retrieved+" · ",ref);
    get("method").open=false;
    get("work").textContent=answer?
      "Archive default for "+trip.name+" · "+describe(row[5])+" Earth days per orbit. "+
      number(days)+" ÷ "+period+" ≈ "+number(total.turns,6)+" orbits. We use the central estimate. Period uncertainty can change a count near a full orbit, especially over many years.":
      "Pick a number to see the period and the calculation.";
    get("alert").textContent="";
    get("address").hidden=true;
    get("elapsed").hidden=get("more").hidden=!answer;
    get("links").hidden=personal;
    get("retry").hidden=!answer;
    calculator.hidden=!personal;
    picks.hidden=answer;
    picks.replaceChildren();
    get("next").hidden=personal;
    if(!answer){
      paint(candles,null);
      title.textContent="How many birthdays in "+trip.span+"?";
      result.textContent="Imagine you’re born on "+trip.name+". Each full trip around its star earns a birthday.";
      for(const n of options(trip,whole)){
        const button=document.createElement("button");
        button.type="button";
        button.textContent=number(n);
        button.onclick=()=>{
          game.answer=true;
          display(n);link();move();
          if(!reduced.matches)replay();
        };
        picks.append(button);
      }
      return;
    }
    title.textContent=(guess===whole?"Right! ":"")+(whole?"You’d turn "+number(whole)+" on "+trip.name:
      "Still waiting for your first birthday");
    const fraction=Math.floor(phase*100);
    const extra=phase>0?" and "+(fraction?fraction:"under 1")+"% of the next":"";
    const elapsed=personal?(days<=2?number(days*24)+" hours":
      number(days/365.25)+" Earth "+(days===365.25?"year":"years")):trip.span;
    const opening=guess!==undefined&&guess!==whole?"You picked "+guess+". ":"";
    result.textContent=opening+"One orbit takes about "+periodText(period)+". In "+elapsed+
      " you’d finish "+marks(whole)+extra+".";
    get("clock").href=comparisonURL(location.href,trip.name,null,personal&&!preset?365.25:days,"orbital-period");
    get("clock").textContent=personal&&!preset?"Compare one Earth year →":"Orbit clock";
    seek(1);
  }

  async function load(trip,answer=false,personal=false,focus=true,missing=false){
    const stamp=++serial;
    stop();
    picker.replaceChildren(...trips.map(t=>new Option(t.name,t.id)));
    if(!trip.id)picker.add(new Option(trip.name,"custom"));
    picker.value=trip.id||"custom";
    get("heading").textContent=personal?"Your planet age":"Planet birthdays · "+(trips.indexOf(trip)+1)+" of "+trips.length;
    panel.hidden=false;
    launch.textContent="Planet birthdays ↓";
    panel.setAttribute("aria-busy","true");
    title.textContent="Looking up "+trip.name+"…";
    result.textContent="";
    for(const key of ["alert","work","origin"])get(key).textContent="";
    for(const key of ["picks","more","links","readout","elapsed","calculator","address"])get(key).hidden=true;
    paint(candles,null);
    let row;
    try{
      if(Object.hasOwn(catalogue.names,trip.name))row=defaultPeriod(await read(trip.name));
    }catch{ /* A failed or offline shard leaves the other choices available. */ }
    if(stamp!==serial)return;
    panel.removeAttribute("aria-busy");
    const preset=personal?game?.preset:null;
    const days=personal?(preset||ageInDays(age.value)||3652.5):trip.days;
    const total=row&&tally(days,row[5][0]);
    if(!total){
      title.textContent="Period unavailable";
      result.textContent="We couldn’t read a measured period for "+trip.name+". Choose another planet.";
      game=null;
    }else{
      game={trip,answer,personal,days,period:row[5][0],row,total,preset};
      if(personal&&!preset)age.value=String(days/365.25);
      display();
      link();
      if(missing)get("alert").textContent="Unknown trip. Here’s the first one.";
    }
    if(focus)move();
  }
  function close(){
    ++serial;
    stop();panel.hidden=true;
    launch.textContent="Play planet birthdays →";
    game=null;
    if(parseTrip(location.hash))history.replaceState(null,"",location.pathname+location.search);
    opener.focus();
  }
  picker.onchange=()=>{
    const trip=trips.find(t=>t.id===picker.value);
    if(trip)load(trip,!!game?.personal,!!game?.personal,false);
  };
  launch.onclick=()=>{
    opener=launch;
    if(!panel.hidden)move();
    else load(trips[0]);
  };
  current.onclick=()=>{
    opener=current;
    const name=document.getElementById("planet").value;
    load(trips.find(t=>t.name===name)||{name},true,true);
  };
  get("close").onclick=close;
  get("next").onclick=()=>load(trips[(trips.indexOf(game.trip)+1)%trips.length]);
  get("retry").onclick=()=>load(game.trip);
  get("age").onclick=async()=>{
    await load(game.trip,true,true,false);
    if(game?.personal)age.focus();
  };
  get("back").onclick=()=>load(game.trip.id?game.trip:trips[0]);
  function calculate(days,preset){
    if(!days)return;
    game.preset=preset;
    game.days=days;
    game.total=tally(days,game.period);
    display();
    move();
  }
  for(const button of get("spans").children){
    const days=Number(button.dataset.span);
    button.onclick=()=>calculate(days,days);
  }
  calculator.onsubmit=event=>{
    event.preventDefault();
    calculate(ageInDays(age.value),null);
  };
  get("copy").onclick=async()=>{
    const now=game;
    const url=tripLink(location.href,now.trip,now.answer);
    try{
      await navigator.clipboard.writeText(url);
      if(now===game)get("alert").textContent=now.answer?"Answer link copied.":"Challenge link copied.";
    }catch{
      if(now!==game)return;
      get("address").hidden=false;
      get("address").value=url;
      get("address").select();
    }
  };
  launch.hidden=false;
  function restore(){
    const state=parseTrip(location.hash);
    if(state)load(state.trip,state.answer,false,false,state.missing);
  }
  window.addEventListener("hashchange",restore);
  restore();
}

import {pairs, predict, nearest} from './model.mjs';

const $=id=>document.getElementById(id);
const text=(id,t)=>{$(id).textContent=t};
const fmt=(v,d=4)=>v.toFixed(d);
const day=v=>'Day '+fmt(v);
const nameOf=s=>s.star+' b';
const query=new URLSearchParams(location.search);
let star,round,rounds,selection=-1,forecast=null;
const left=43, right=12, height=200;
const mint='#7de9ce', amber='#ffd28d', lilac='#ccc5e4';

function chart(id,points,start,mark,lowest){
  const svg=$(id), width=svg.clientWidth;
  if(!width)return;
  svg.setAttribute('viewBox','0 0 '+width+' '+height);
  svg.setAttribute('preserveAspectRatio','none');
  svg.replaceChildren();
  const x=t=>left+(t-start)/1.15*(width-left-right);
  const y=flux=>10+(100.25-flux)/2.25*(height-40);
  function draw(type,params,label){
    const el=document.createElementNS('http://www.w3.org/2000/svg',type);
    for(const [key,value] of Object.entries(params))el.setAttribute(key,value);
    if(label)el.textContent=label;
    svg.append(el);
  }
  function line(x1,y1,x2,y2,stroke,extra={}){
    draw('line',{x1,y1,x2,y2,stroke,...extra});
  }
  function tick(at,h,label,anchor='middle'){
    draw('text',{x:at,y:h,fill:lilac,'font-size':12,'text-anchor':anchor},label);
  }
  for(let f=98;f<=100;f+=.5){
    line(left,y(f),width-right,y(f),'#464064');
    tick(left-6,y(f)+4,fmt(f,1),'end');
  }
  const interval=width<420?.4:.2;
  for(let t=start+.1;t<start+1.1-1e-6;t+=interval){
    tick(x(t),height-8,fmt(t,2));
  }
  for(const [i,[t,f]] of points.entries()){
    const prev=points[i-1];
    if(prev&&t-prev[0]<.031)line(x(prev[0]),y(prev[1]),x(t),y(f),mint);
    draw('circle',{cx:x(t),cy:y(f),r:2.7,fill:mint});
  }
  if(mark!==undefined){
    line(x(mark),6,x(mark),height-29,amber,{'stroke-width':2,'stroke-dasharray':'5 4'});
    draw('path',{d:'M'+(x(mark)-6)+' 2h12l-6 8Z',fill:amber});
  }
  if(lowest){
    draw('circle',{cx:x(lowest[0]),cy:y(lowest[1]),r:7.5,fill:'none',stroke:id==='first'?amber:mint,'stroke-width':2});
  }
}
function redraw(){
  if(!round)return;
  const selected=round.first[selection];
  chart('first',round.first,round.start,selected?.[0],selected);
  if(!$('finish').hidden)
    chart('second',round.second,round.start+round.period,forecast.time,star.points[round.b.i]);
}

function mark(index,gap=false){
  selection=index;
  const found=round.first[index];
  const slider=$('cursor');
  if(found)slider.value=index;
  const info=found?day(found[0])+' · '+fmt(found[1],3)+'% brightness':
    gap?'No reading here. Try a nearby dot.':'Tap a dot or use the slider.';
  text('reading',info);
  slider.setAttribute('aria-valuetext',info);
  $('previous').disabled=Number(slider.value)===0;
  $('next').disabled=Number(slider.value)===round.first.length-1;
  forecast=predict(round,index);
  $('finish').hidden=true;
  $('reveal').disabled=!forecast;
  const prediction=$('prediction');
  prediction.replaceChildren();
  const message=document.createElement('p');
  if(forecast){
    const calc=document.createElement('p');
    calc.className='equation';
    calc.textContent=day(found[0])+' + '+star.period+' days ≈ '+day(forecast.time);
    prediction.append(calc);
    message.textContent='You found a dim reading. Will the star look dim again around '+day(forecast.time)+'?';
  }else{
    message.textContent=found?'This reading is still bright. Look for a point below 99.72%.':
      'Mark a dim point to see when the planet should cross again.';
  }
  prediction.append(message);
  redraw();
}

function reveal(){
  if(!forecast)return;
  const {time,index,result,difference}=forecast;
  const sample=round.second[index];
  text('verdict',{gap:'No nearby reading',bright:'Your mark missed the dip',dip:'You caught the next dip!'}[result]);
  text('outcome',sample?
    'Kepler recorded '+fmt(sample[1],3)+'% brightness on '+day(sample[0])+', the closest dot to your prediction.':
    'There is no retained reading within about 15 minutes of your prediction. This gap cannot tell us if the star was dim then.');
  text('expected','▼ Prediction · '+day(time));
  text('observed','○ Lowest dot · '+day(round.b.time));
  const offset=Math.abs(Math.round(difference));
  text('difference','The darkest measured point in the second dip was '+
    (offset?'about '+offset+' minutes '+(difference>0?'after':'before')+' your prediction.':'within a minute of your prediction.'));
  $('finish').hidden=false;
  redraw();
  $('answer').focus();
}

function chooseRound(number){
  $('status').hidden=true;
  round=rounds.find(r=>r.number===number)||rounds[0];
  $('pair').value=String(round.number);
  $('cursor').max=round.first.length-1;
  $('cursor').value='0';
  $('arcade').href=round.arcade;
  const state=new URLSearchParams({planet:nameOf(star),pair:round.number});
  history.replaceState(null,'','?'+state);
  mark(-1);
}
function chooseStar(entry,pairNumber){
  star=entry;
  rounds=pairs(star);
  $('planet').value=nameOf(star);
  $('pair').replaceChildren(...rounds.map(r=>new Option('Pair '+r.number+' of '+rounds.length,r.number)));
  text('period',star.period+' days');
  $('papers').href='../?'+new URLSearchParams({planet:nameOf(star),metric:'orbital-period'})+'#measurements';
  $('profile').href='../records/planets/'+nameOf(star).toLowerCase().replace(' ','-')+'/';
  $('fits').href=star.source;
  text('counts','NASA Kepler · Quarter 1 · KIC '+star.kic+'. We kept '+star.points.length.toLocaleString('en-CA')+
    ' of '+star.total.toLocaleString('en-CA')+' readings. We removed '+star.flagged+' rows with a nonzero SAP_QUALITY flag and '+
    star.invalid+' additional rows with invalid time or brightness. We never fill the gaps.');
  const paper=document.createElement('a');
  const tres=star.kic===11446443;
  paper.href='https://ui.adsabs.harvard.edu/abs/'+(tres?'2017AJ....153..136S':'2015ApJ...804..150E')+'/abstract';
  paper.textContent=tres?'Stassun et al. (2017)':'Esteves et al. (2015)';
  $('reference').replaceChildren('For '+nameOf(star)+', we use the '+star.period+'-day orbit from ',paper,
    ', as listed in the NASA Exoplanet Archive Planetary Systems table on December 13, 2026. Other studies may report slightly different values.');
  chooseRound(pairNumber);
}

async function load(){
  const res=await fetch('./kepler.json');
  if(!res.ok)throw Error();
  const stars=await res.json();
  if(stars.length!==3||!stars.every(s=>pairs(s).length))throw Error();
  const options=[stars[1],stars[2],stars[0]];
  $('planet').replaceChildren(...options.map(s=>new Option(nameOf(s),nameOf(s))));
  $('planet').onchange=e=>chooseStar(stars.find(s=>nameOf(s)===e.target.value),1);
  $('pair').onchange=e=>chooseRound(Number(e.target.value));
  $('status').hidden=true;
  $('activity').hidden=false;
  chooseStar(stars.find(s=>nameOf(s)===query.get('planet'))||options[0],Number(query.get('pair')));
  if((query.has('planet')&&query.get('planet')!==nameOf(star))||
     (query.has('pair')&&query.get('pair')!==String(round.number))){
    $('status').hidden=false;
    text('status','This planet or pair is unavailable. Showing '+nameOf(star)+', pair '+round.number+'.');
  }
  const slider=$('cursor');
  slider.oninput=()=>mark(Number(slider.value));
  slider.onclick=()=>mark(Number(slider.value));
  $('previous').onclick=()=>mark(Number(slider.value)-1);
  $('next').onclick=()=>mark(Number(slider.value)+1);
  $('first').onclick=e=>{
    const rect=$('first').getBoundingClientRect();
    const time=round.start+1.15*(e.clientX-rect.left-left)/(rect.width-left-right);
    mark(nearest(round.first,time),true);
  };
  $('auto').onclick=()=>mark(nearest(round.first,round.a.time));
  $('restart').onclick=()=>chooseRound(round.number);
  $('reveal').onclick=reveal;
  $('again').onclick=()=>{
    chooseRound(round.number+1);
    slider.focus();
    $('first').scrollIntoView({block:'center'});
  };
  window.addEventListener('resize',redraw);
}
load().catch(()=>{
  $('activity').hidden=true;
  $('status').hidden=false;
  text('status','Observations could not be loaded. Reload to try again.');
});

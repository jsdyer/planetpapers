import {pairs, predict, nearest, windowOf, overlayPoints, pairCSV, limit} from './model.mjs?v=2';

const $=id=>document.getElementById(id);
const text=(id,t)=>{$(id).textContent=t};
const fmt=(v,d=4)=>v.toFixed(d);
const day=v=>'Day '+fmt(v);
const nameOf=s=>s.star+' b';
const query=new URLSearchParams(location.search);
let star,round,rounds,selection=-1,forecast=null,view,zoom=false;
const left=41,right=11;
const mint='#76edd7',amber='#ffd294',lilac='#c9baff';

function chart(id,points,start,mark,lowest,prior=[]){
  const svg=$(id),width=svg.clientWidth,height=svg.clientHeight;
  if(!width||!height)return;
  svg.setAttribute('viewBox','0 0 '+width+' '+height);
  svg.replaceChildren();
  const x=t=>left+(t-start)/view.span*(width-left-right);
  const y=flux=>13+(100.12-flux)/1.72*(height-42);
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
    draw('text',{x:at,y:h,fill:'#c7d2ef','font-size':11.5,'text-anchor':anchor},label);
  }
  for(let f=98.5;f<=100;f+=.5){
    line(left,y(f),width-right,y(f),'#485472');
    tick(left-6,y(f)+4,fmt(f,1),'end');
  }
  const tickCount=width<390?3:width<520?5:7;
  for(let i=0;i<tickCount;i++){
    const t=start+view.span*(i+.5)/tickCount;
    line(x(t),12,x(t),height-29,'#313c5d',{'stroke-dasharray':'2 5'});
    tick(x(t),height-6,fmt(t,2));
  }
  function series(rows,overlay){
    const colour=overlay?lilac:mint;
    for(const [i,[t,f]] of rows.entries()){
      const prev=rows[i-1];
      if(prev&&t-prev[0]<.031)line(x(prev[0]),y(prev[1]),x(t),y(f),colour,
        overlay?{'stroke-dasharray':'4 3','stroke-width':1.4}:{'stroke-width':1.55});
      const size=width<430&&!zoom?2:3;
      if(overlay){
        draw('circle',{cx:x(t),cy:y(f),r:size+1.4,fill:'none',stroke:colour,'stroke-width':1.4,class:'prior-point'});
      }else{
        draw('circle',{cx:x(t),cy:y(f),r:size,fill:colour,class:'measured-point'});
      }
    }
  }
  series(prior,true);
  series(points,false);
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
  chart('first',view.first,view.start,selected?.[0],selected);
  if(!$('finish').hidden){
    const overlap=$('overlay').checked;
    chart('second',view.second,view.start+round.period,forecast.time,star.points[round.b.i],
      overlap?overlayPoints(view.first,round.period):[]);
    $('compare-note').hidden=!overlap;
    text('compare-note','Open lilac dots show the first crossing shifted forward by '+round.period+
      ' days. Solid green dots are the next observations. Breaks in either line are gaps in the data.');
    $('second').setAttribute('aria-label','Kepler observations one orbit later.'+(overlap?' First crossing overlaid in lilac.':''));
  }
}

function setView(enlarge){
  zoom=enlarge;
  view=windowOf(round,zoom);
  const first=round.first.indexOf(view.first[0]),last=round.first.indexOf(view.first.at(-1));
  const slider=$('cursor');
  slider.min=first;
  slider.max=last;
  const button=$('zoom');
  button.setAttribute('aria-pressed',String(zoom));
  button.textContent=zoom?'Full view':'Magnify dip';
  $('tooltip').hidden=true;
  if(selection<first||selection>last){
    slider.value=first;
    mark(-1);
  }else{
    $('previous').disabled=selection===first;
    $('next').disabled=selection===last;
    redraw();
  }
}

function equation(found){
  const table=document.createElement('div');
  table.className='equation';
  const rows=[
    ['Your mark',found?day(found[0]):'Choose a dot'],
    ['One orbit','+ '+star.period+' days'],
    ['Prediction',forecast?day(forecast.time):'—']
  ];
  for(const [label,value] of rows){
    const row=document.createElement('div');
    const name=document.createElement('span'),detail=document.createElement('strong');
    name.textContent=label;
    detail.textContent=value;
    row.append(name,detail);
    table.append(row);
  }
  return table;
}

function mark(index,gap=false){
  selection=index;
  const found=round.first[index];
  const slider=$('cursor');
  if(found)slider.value=index;
  const info=found?day(found[0])+' · '+fmt(found[1],3)+'% brightness':
    gap?'No reading here. Try a nearby dot.':view.first.length+' readings · Select a dot to inspect it';
  text('reading',info);
  slider.setAttribute('aria-valuetext',info);
  $('previous').disabled=slider.value===slider.min;
  $('next').disabled=slider.value===slider.max;
  forecast=predict(round,index);
  $('finish').hidden=true;
  $('reveal').disabled=!forecast;
  $('jump').hidden=!forecast;
  const prediction=$('prediction');
  const message=document.createElement('p');
  if(forecast){
    message.textContent='You found a dim reading. Did Kepler see another dip near your predicted time?';
  }else{
    message.textContent=found?'Still bright. Try a dot at or below '+limit+'% of typical light.':
      'Choose a dim reading to predict when the planet will cross again.';
  }
  prediction.replaceChildren(message,equation(found));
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
  $('arcade').href=round.arcade;
  const state=new URLSearchParams({planet:nameOf(star),pair:round.number});
  history.replaceState(null,'','?'+state+location.hash);
  selection=-1;
  $('overlay').checked=false;
  $('pair-csv').download='kepler-'+star.kic+'-pair-'+round.number+'.csv';
  $('pair-csv').href='data:text/csv;charset=utf-8,'+encodeURIComponent(pairCSV(star,round));
  setView(false);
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
  const chart=$('first'),tip=$('tooltip');
  function indexAt(e){
    const rect=chart.getBoundingClientRect();
    const time=view.start+view.span*(e.clientX-rect.left-left)/(rect.width-left-right);
    const i=nearest(view.first,time);
    return i<0?-1:round.first.indexOf(view.first[i]);
  }
  chart.onclick=e=>{
    tip.hidden=true;
    mark(indexAt(e),true);
  };
  chart.onpointermove=e=>{
    if(e.pointerType!=='mouse')return;
    const index=indexAt(e),dot=round.first[index];
    if(!dot){
      tip.hidden=true;
      return;
    }
    tip.textContent=day(dot[0])+'\n'+fmt(dot[1],3)+'% brightness';
    tip.hidden=false;
    const x=e.clientX-chart.getBoundingClientRect().left;
    tip.style.left=(x+tip.offsetWidth+16<chart.clientWidth?x+13:Math.max(0,x-tip.offsetWidth-13))+'px';
  };
  chart.onpointercancel=chart.onpointerleave=()=>{tip.hidden=true};
  $('zoom').onclick=()=>setView(!zoom);
  $('jump').onclick=()=>{
    $('reveal').focus({preventScroll:true});
    $('second-step').scrollIntoView({block:'center'});
  };
  $('overlay').onchange=redraw;
  $('data-link').onclick=()=>{$('sources').open=true};
  if(location.hash==='#sources')$('sources').open=true;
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

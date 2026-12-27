// Each preset names an archive planet, a span of Earth days and two decoys.
// The answer always comes from the current published period, never this list.
export const trips=[
  {id:"k2",name:"K2-137 b",days:1,span:"24 hours",decoys:[1,24]},
  {id:"weekend",name:"TRAPPIST-1 b",days:2,span:"a 48-hour weekend",decoys:[0,2]},
  {id:"canada",name:"TOI-1452 b",days:30,span:"30 Earth days",decoys:[3,12]},
  {id:"crab",name:"55 Cnc e",days:3,span:"72 hours",decoys:[1,3]},
  {id:"weeks",name:"TRAPPIST-1 e",days:21,span:"three Earth weeks",decoys:[2,7]},
  {id:"giant",name:"HR 8799 d",days:80*365.25,span:"80 Earth years",decoys:[1,80]}
];

export function ageInDays(age){
  const n=Number(age);
  return Number.isInteger(n)&&n>0&&n<=120 ? 365.25*n : null;
}
export function tally(days,period){
  if(!Number.isFinite(days)||days<0||!Number.isFinite(period)||period<=0)return null;
  const turns=days/period;
  if(turns>Number.MAX_SAFE_INTEGER)return null;
  // Guard a whole crossing from one last-bit division error (e.g. 0.3 / 0.1).
  const nearest=Math.round(turns);
  const exact=Math.abs(nearest-turns)<=Number.EPSILON*turns?nearest:turns;
  const whole=Math.floor(exact);
  return {whole,phase:exact-whole,turns:exact};
}
export function options(trip,answer){
  const labels=new Set([answer,...trip.decoys]);
  for(let n=1;labels.size<3;n++)labels.add(answer+n);
  return [...labels].sort((a,b)=>a-b);
}
export function parseTrip(hash){
  const query=new URLSearchParams(hash.slice(1));
  if(!query.has("orbitgame"))return null;
  const trip=query.getAll("orbitgame").length===1 && trips.find(item=>item.id===query.get("orbitgame"));
  const answer=!!trip && query.get("view")==="answer"&&query.getAll("view").length===1;
  return {trip:trip||trips[0],answer,missing:!trip};
}
export function tripLink(base,trip,answer){
  const url=new URL(base);
  url.search="";
  url.hash=new URLSearchParams({orbitgame:trip.id,view:answer?"answer":"play"});
  return url.href;
}
export function periodText(days){
  if(days>=1)return new Intl.NumberFormat("en-CA",{maximumFractionDigits:4}).format(days)+" Earth "+(days===1?"day":"days");
  const minutes=Math.round(days*1440);
  if(!minutes)return "less than a minute";
  return (minutes>=60?Math.floor(minutes/60)+" h ":"")+(minutes%60)+" min";
}
export function marks(whole){
  return whole.toLocaleString("en-CA")+" whole "+(whole===1?"year":"years");
}

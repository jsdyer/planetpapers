// The first two crossings are also the visible pair in Science Arcade.
// Keep the 0.28-point cut, two-cadence grouping and dip numbers in sync.
export const limit = 100 - .28;
export const halfCadence = .01025;
export function crossings(points) {
  const groups=[];
  for (const [index,[t,value]] of points.entries()) {
    if (100-value < .28) continue;
    const previous=groups.at(-1);
    if (!previous || t-points[previous.last][0]>.041) {
      groups.push({first:index,last:index,i:index,time:t});
    } else {
      previous.last=index;
      if (value <= points[previous.i][1]) Object.assign(previous,{i:index,time:t});
    }
  }
  return groups.filter(g=>g.last!==g.first);
}

export function pairs({points,period,kic}) {
  const dips=crossings(points), results=[];
  const adjacent=(a,b)=>Math.abs(b.time-a.time-period)<.09;
  for(let i=0;i<dips.length-2;i++){
    const [a,b,c]=dips.slice(i,i+3);
    if(!adjacent(a,b)||!adjacent(b,c))continue;
    const step=b.time-a.time;
    const end=Math.min(points.at(-1)[0],b.time+1.56*step);
    if(c.time<=b.time+.18*step||c.time>=end||b.time+step>end)continue;
    // A whole-number start would sometimes clip a dip just after midnight.
    // Vary the framing so tapping the middle is not always the answer.
    const start=Math.floor((a.time-.32)*2)/2;
    results.push({
      a,b,start,number:i+1,period,
      arcade:'/sciencearcade/kepler/#predict='+kic+'-'+(i+1),
      first:points.filter(([t])=>t>=start&&t<=start+1.15),
      second:points.filter(([t])=>t>=start+period&&t<=start+period+1.15)
    });
  }
  return results;
}

export function nearest(points,time) {
  if (!Number.isFinite(time))return -1;
  const index=points.reduce((best,[t],i)=>Math.abs(t-time)<Math.abs(points[best][0]-time)?i:best,0);
  return points.length && Math.abs(points[index][0]-time)<=halfCadence?index:-1;
}

export function predict(round,index) {
  const sample=round.first[index];
  if(!sample||sample[1]>limit)return null;
  const time=sample[0]+round.period;
  const i=nearest(round.second,time);
  return {time,index:i,difference:(round.b.time-time)*1440,
    result:i<0?'gap':round.second[i][1]<=limit?'dip':'bright'};
}

// Zoom both windows around the first event, so the prediction and its
// measurement share an axis. Never recenter on the observed second dip.
export function windowOf(round,zoom=false){
  const span=zoom ? .32 : 1.15;
  const start=zoom?round.a.time-span/2:round.start;
  const inside=t=>t>=start&&t<=start+span;
  const first=round.first.filter(([t])=>inside(t));
  const second=round.second.filter(([t])=>inside(t-round.period));
  return {start,span,first,second};
}

// This is a time shift for comparison only. Data exports use original times.
export function overlayPoints(points,period){
  return points.map(([t,f])=>[t+period,f]);
}

export function pairCSV(star,round){
  const rows=['kic,pair,crossing,kepler_day_bkjd,brightness_percent,orbit_days'];
  for(const side of ['first','second']){
    for(const [t,f] of round[side]){
      rows.push([star.kic,round.number,side,t,f,round.period].join(','));
    }
  }
  return rows.join('\r\n')+'\r\n';
}

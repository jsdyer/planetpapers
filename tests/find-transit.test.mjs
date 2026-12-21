import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {crossings,pairs,predict,nearest,limit,windowOf,overlayPoints,pairCSV} from '../web/find-transit/model.mjs';
const stars=JSON.parse(readFileSync(new URL('../web/find-transit/kepler.json',import.meta.url)));
const anchors = {
  11446443:[51,162,270,387,503,613,728,832,944,1039,1151,1263,1363,1401],
  10874614:[131,280,425,575,720,867,994,1138,1277],
  5780885:[129,353,576,805,1007,1226],
};

test('23 pairs match the exact two Science Arcade measurements and the third hidden dip',()=>{
  let total=0;
  for(const star of stars){
    const {points,kic}=star;
    const rounds=pairs(star);
    const idx=anchors[kic];
    assert.equal(rounds.length,idx.length-2);
    const dips=crossings(points);
    for(const [i,round] of rounds.entries()){
      total++;
      assert.deepEqual([round.a.i,round.b.i,dips[i+2].i],idx.slice(i,i+3));
      assert.equal(round.arcade,'/sciencearcade/kepler/#predict='+kic+'-'+(i+1));
      assert.equal(round.first[nearest(round.first,round.a.time)],points[idx[i]]);
      assert.equal(round.second[nearest(round.second,round.b.time)],points[idx[i+1]]);
      const forecast=predict(round,nearest(round.first,round.a.time));
      assert.equal(forecast.time,round.a.time+star.period);
      assert.equal(forecast.result,'dip');
      assert.notEqual(forecast.time,round.b.time);
      assert.ok(Math.abs(forecast.difference)<33);
      assert.equal(predict(round,0),null);
    }
  }
  assert.equal(total,23);
});

test('no interpolation through a missing or flagged reading',()=>{
  const r=pairs(stars[1])[0];
  const mark=nearest(r.first,r.a.time);
  const {time,index,difference}=predict(r,mark);
  assert.equal(Math.round(difference),21);
  const missing={...r,second:r.second.filter((p,i)=>i!==index)};
  assert.equal(nearest(missing.second,time),-1);
  assert.equal(predict(missing,mark).result,'gap');
  assert.equal(predict({...r,second:[[time,100]]},mark).result,'bright');
  assert.equal(predict(r,-1),null);
  assert.equal(nearest([],time),-1);
  assert.equal(nearest(r.first,NaN),-1);
});

test('isolated faint samples and long gaps cannot supply a crossing',()=>{
  assert.equal(crossings([[1,99],[1.08,99],[1.1,100]]).length,0);
  assert.equal(crossings([[1,limit+.01],[1.02,99]]).length,0);
  assert.equal(crossings([[1,limit],[1.02,99]]).length,1);
  const star=stars[0];
  assert.equal(pairs({...star,period:star.period/2}).length,0);
});

test('magnified pairs remain aligned by the published orbit without hiding dim points',()=>{
  for(const star of stars){
    for(const round of pairs(star)){
      const full=windowOf(round),close=windowOf(round,true);
      assert.deepEqual(full.first,round.first);
      assert.deepEqual(full.second,round.second);
      assert.ok(close.first.length<full.first.length);
      assert.ok(close.first.includes(star.points[round.a.i]));
      assert.ok(close.second.includes(star.points[round.b.i]));
      for(const point of round.first.filter(p=>p[1]<=limit)){
        assert.ok(close.first.includes(point));
        const prediction=predict(round,round.first.indexOf(point));
        if(prediction.index>=0)assert.ok(close.second.includes(round.second[prediction.index]));
      }
      const overlay=overlayPoints(close.first,round.period);
      assert.equal(overlay.length,close.first.length);
      for(const [i,[t,f]] of overlay.entries()){
        assert.equal(t,close.first[i][0]+star.period);
        assert.equal(f,close.first[i][1]);
      }
    }
  }
});

test('pair CSV retains original Kepler times, fluxes and window identities',()=>{
  for(const star of stars){
    for(const round of pairs(star)){
      const [header,...rows]=pairCSV(star,round).trimEnd().split('\r\n');
      assert.equal(header,'kic,pair,crossing,kepler_day_bkjd,brightness_percent,orbit_days');
      for(const side of ['first','second']){
        for(const [time,flux] of round[side]){
          assert.equal(rows.shift(),[star.kic,round.number,side,time,flux,star.period].join(','));
        }
      }
      assert.equal(rows.length,0);
    }
  }
});

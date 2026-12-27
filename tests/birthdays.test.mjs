import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {defaultPeriod} from "../web/model.mjs";
import {ageInDays,tally,trips,marks,options,periodText,parseTrip,tripLink} from "../web/birthday-model.mjs";

const read=name=>JSON.parse(gunzipSync(readFileSync(new URL("../web/data/"+name+".json.gz",import.meta.url))));
const catalogue=read("catalogue");
function measurement(name){
  return defaultPeriod(read("solutions-"+catalogue.names[name])[name]);
}

test("K2-137 b completes five whole years within 24 hours, including both period bounds",()=>{
  const [ref,,preferred,,,period]=measurement(trips[0].name);
  assert.equal(preferred,1);
  assert.match(catalogue.references[ref][0],/Adams et al. 2021/);
  assert.equal(period[0],.179719);
  assert.equal(periodText(period[0]),"4 h 19 min");
  for(const adjustment of [0,period[1],period[2]])assert.equal(tally(1,period[0]+adjustment).whole,5);
  assert.equal(Math.floor(tally(1,period[0]).phase*100),56);
  assert.deepEqual(options(trips[0],5),[1,5,24]);
});
test("all birthday presets have sources, choice sets and replayable links",()=>{
  for(const [i,trip] of trips.entries()){
    const [ref,,,,,period]=measurement(trip.name);
    assert.match(catalogue.references[ref][1],/^https:/);
    const {whole}=tally(trip.days,period[0]);
    assert.equal(whole,[5,1,2,4,3,0][i]);
    assert.deepEqual(new Set(options(trip,whole)),new Set([whole,...trip.decoys]));
    for(const answer of [true,false]){
      const url=new URL(tripLink("https://coolcode.ca/planetpapers/?planet=a&days=8#orbit-clock",trip,answer));
      assert.equal(url.search,"");
      assert.deepEqual(parseTrip(url.hash),{trip,answer,missing:false});
    }
  }
});
test("count only completed orbits, including exact decimal boundaries",()=>{
  assert.equal(tally(.3,.1).whole,3);
  assert.equal(tally(.29999,.1).whole,2);
  assert.equal(tally(0,5).phase,0);
  assert.equal(marks(1),"1 whole year");
  assert.equal(periodText(1),"1 Earth day");
  for(const [d,p] of [[NaN,7],[1,0],[2,-1],[-1,9],[9,Infinity],[99,1e-40]])assert.equal(tally(d,p),null);
  assert.equal(ageInDays(10),3652.5);
  assert.equal(ageInDays(120),43830);
  for(const age of ["",0,1.7,121,"not a number"])assert.equal(ageInDays(age),null);
});
test("legacy links skip the game and invalid links never spoil an answer",()=>{
  assert.equal(parseTrip("#orbit-clock"),null);
  assert.equal(parseTrip("#orbitgame=missing&view=answer").answer,false);
  assert.equal(parseTrip("#orbitgame=k2&orbitgame=giant&view=answer").missing,true);
  assert.equal(parseTrip("#orbitgame=k2&view=play&view=answer").answer,false);
});

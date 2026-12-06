import test from "node:test";
import assert from "node:assert/strict";
import {timings, nearest, offsetLabel} from "../web/kepler-timing.mjs";

test("published timing offsets match the midpoint differences to rounding precision",()=>{
  assert.equal(timings.length,66);
  for (const [i,[number,actual,predicted,delta,lo,hi]] of timings.entries()) {
    assert.ok(Math.abs(1440*(actual-predicted)-delta)<0.07,"transit "+number);
    assert.ok(lo>0 && hi>0 && delta-lo>=-16 && delta+hi<=13);
    if(i) assert.ok(predicted>timings[i-1][2]);
    assert.equal(nearest(predicted),i);
  }
});
test("a missing transit has no interpolated observation",()=>{
  assert.equal(timings[nearest(5024)][0],8);
  assert.equal(nearest(-1),0);
  assert.equal(nearest(99999),65);
  assert.equal(offsetLabel(-4.8),"4.8 min early");
  assert.equal(offsetLabel(6.9),"6.9 min late");
  assert.match(offsetLabel(0),/On time/);
});

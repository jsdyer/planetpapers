import test from "node:test";
import assert from "node:assert/strict";
import {pairedRows, plotAxis, takeaway} from "../web/pairs.mjs";

const refs = [["Team 2018","https://example.org/paper"], ["Team 2021","https://example.org/second"]];
const measure = n => [n,null,null,0];
const row = (mass, radius, period = null, minimum = null) => [0,"2018",0,mass,radius,period,minimum];

test("one study's distinct rows never supply each other's missing measurements", () => {
  const input = [
    row(measure(2),null,measure(12)), row(null,measure(4),null,measure(1.8)),
    row(measure(5),measure(3)), row(measure(5),measure(3),measure(14))
  ];
  const result = pairedRows(input,refs);
  assert.deepEqual(result.map(x=>x.number),[null,null,1,2]);
  assert.deepEqual(result.map(x=>x.index),[0,1,2,3]);
  assert.equal(result[0].skip,"Missing radius");
  assert.equal(result[1].skip,"Missing mass");
  assert.equal(result[2].period,null);
  assert.equal(result[3].period[0],14);
  assert.equal(result[2].url,refs[0][1]);
});
test("limits, unknown flags and non-positive values cannot stand in for a paired estimate", () => {
  for (const value of [[4,null,null,1],[4,null,null,-1],[4,null,null,null],measure(0)]) {
    const items = pairedRows([row(value,measure(1)),row(measure(2),value)],refs);
    assert.ok(items.every(x => x.skip && x.number === null));
  }
});
test("a planet comparison summarises central estimates and keeps asymmetric errors separate", () => {
  const input = [row([.62,.58,-.58,0],measure(.918)),row([.772,.079,-.075,0],measure(.91)),
    [1,"2021",1,[.692,.022,-.022,0],[.92,.013,-.012,0],null,null]];
  const items = pairedRows(input,refs);
  assert.match(takeaway(items), /62–77.2% of Earth’s mass and 91–92% of Earth’s radius/);
  assert.match(takeaway([]),/No single/);
  assert.equal(items[2].preferred,1);
  assert.deepEqual(items[1].mass,[.772,.079,-.075,0]);
  const mass = items.map(x => x.mass);
  const tight = plotAxis(mass,false), full = plotAxis(mass,true);
  assert.ok(tight.position(.04) < 0);
  assert.ok(full.position(.04)>=0 && full.position(1.2)<=100);
  assert.equal(full.labels[0],"0");
});
test("single points and one sided uncertainties have finite coordinates", () => {
  const single = plotAxis([measure(2.3),measure(2.3)],false);
  assert.ok(single.position(2.3)>0 && single.position(2.3)<100);
  const wide = plotAxis([[3,.3,null,0],[5,null,-6,0]],true);
  assert.ok(wide.position(-1)>=0 && wide.position(3.3)<=100);
});

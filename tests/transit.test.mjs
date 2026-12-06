import test from "node:test";
import assert from "node:assert/strict";
import {blocked,percent} from "../web/transit-model.mjs";

test("a full transit measures the ratio of disc areas", () => {
  assert.equal(blocked(.1,0,0), .1**2);
  assert.equal(blocked(.2,.3,.3), 4*blocked(.1,0,0));
  assert.equal(blocked(1.2,0,0),1);
  assert.equal(blocked(.25,.75,0),.0625);
  assert.equal(blocked(.25,1.25,0),0);
  assert.equal(blocked(.25,0,1.4),0);
});

test("partial overlap matches the analytic equal-circle lens and is symmetric", () => {
  const lens = 2/3-Math.sqrt(3)/(2*Math.PI);
  assert.ok(Math.abs(blocked(1,1,0)-lens)<1e-12);
  for (const r of [.001,.02,.4]) {
    assert.ok(blocked(r,0,1)>0 && blocked(r,0,1)<r*r);
    let previous=r*r;
    for (let i=0; i<=3000; i++) {
      const x=i/2000, f=blocked(r,x,.42);
      assert.equal(f,blocked(r,-x,.42));
      assert.ok(f>=0 && f<=previous+1e-12);
      previous=f;
    }
  }
});

test("small dips survive formatting", () => {
  assert.equal(percent(1),"100%");
  assert.equal(percent(0),"0%");
  assert.equal(percent(.93256881),"93.26%");
  assert.notEqual(percent(1-(.3098/220)**2),"100%");
});

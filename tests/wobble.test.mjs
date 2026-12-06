import test from "node:test";
import assert from "node:assert/strict";
import {orbit, sample, shiftNm, shiftMHz, lunarWidthMm} from "../web/wobble-model.mjs";

test("an Earth analogue produces about 9 cm/s and 0.3 microarcseconds at 10 pc",()=>{
  const m=orbit(1,365.25,90,10);
  assert.ok(Math.abs(m.amplitude-.08946)<.0001);
  assert.ok(Math.abs(m.angular-.30035)<.001);
  assert.equal(m.flatten,0);
  assert.equal(Math.abs(sample(m,.25).velocity),0);
  assert.equal(sample(m,0).velocity,-m.amplitude);
  assert.equal(sample(m,.5).velocity,m.amplitude);
  assert.ok(shiftNm(sample(m,0).velocity)<0);
  assert.ok(shiftNm(sample(m,.5).velocity)>0);
  assert.ok(Math.abs(shiftNm(100)-.00018346)<1e-8);
});

test("a face-on orbit is a circle on the sky and has no Doppler signal",()=>{
  const m=orbit(232,3.52,0,10);
  assert.equal(m.amplitude,0);
  for (let i=0;i<=12;i++) {
    const p=sample(m,i/12);
    assert.ok(Math.abs(p.velocity)===0);
    assert.ok(Math.abs(Math.hypot(p.east,p.north)-m.angular)<1e-10);
  }
});

test("tilt projects velocity and sky position differently, distance only changes angles",()=>{
  const m=orbit(232,3.52,30,10), far=orbit(232,3.52,30,20);
  assert.ok(Math.abs(m.amplitude-m.speed/2)<1e-10);
  assert.ok(Math.abs(sample(m,.25).north+m.angular*Math.cos(Math.PI/6))<1e-10);
  assert.equal(m.angular,2*far.angular);
  assert.equal(m.amplitude,far.amplitude);
  assert.equal(sample(m,1).east,sample(m,0).east);
});

test("the three observations reverse, then repeat, except for the face-on Doppler signal",()=>{
  for (const tilt of [0,60,90]) {
    const m=orbit(232,3.525,tilt,10);
    const start=sample(m,0), half=sample(m,.5), end=sample(m,1);
    assert.equal(start.east,-half.east);
    assert.equal(start.east,end.east);
    assert.equal(start.velocity,end.velocity);
    assert.ok(tilt ? start.velocity<0 && half.velocity>0 : !start.velocity && !half.velocity);
  }
});

test("frequency and wavelength shift in opposite directions for the same line",()=>{
  assert.equal(shiftMHz(-55),100);
  assert.equal(shiftMHz(55),-100);
  assert.equal(Math.abs(shiftMHz(0)),0);
  assert.equal(shiftMHz(55,1100),-50);
});

test("an angle of one microarcsecond spans about 1.86 mm at lunar distance",()=>{
  assert.equal(lunarWidthMm(0),0);
  assert.ok(Math.abs(lunarWidthMm(1)-1.86368)<.0001);
  assert.ok(Math.abs(lunarWidthMm(10)-18.6368)<.001);
});

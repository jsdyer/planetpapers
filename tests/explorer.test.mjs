import test from 'node:test';
import assert from 'node:assert/strict';
import {comparisonURL, linkDays, planetIndex, shortPeriod, solutionCSV} from '../web/explorer-model.mjs';

test('system matches use archive hosts and exact designations keep precedence',()=>{
  const sample=planetIndex({
    names:{"TRAPPIST-1 b":0,"TRAPPIST-1 e":1,"Kepler-12 b":2,"gam Cep b":3,"GJ-12 b":4,"GJ+12 b":5},
    hosts:{"TRAPPIST-1 b":["TRAPPIST-1",0],"TRAPPIST-1 e":["TRAPPIST-1",0],"gam Cep b":["gam Cep",1]},
    canada:{"gam Cep b":["gamma","Paper","Gamma Cephei Montréal"]}
  });
  assert.deepEqual(sample.systems.get("TRAPPIST-1"),["TRAPPIST-1 b","TRAPPIST-1 e"]);
  assert.deepEqual(sample.search("trappist1e"),["TRAPPIST-1 e"]);
  assert.deepEqual(sample.search("Montreal",true),["gam Cep b"]);
  assert.deepEqual(sample.search("Gamma Cephei"),["gam Cep b"]);
  assert.deepEqual(sample.search("kepler 12b"),["Kepler-12 b"]);
  assert.deepEqual(sample.search("GJ-12"),["GJ-12 b"]);
  assert.deepEqual(sample.search("trappist",true),[]);
});

test('a clock link keeps only the selected worlds, interval and metric',()=>{
  const address=new URL(comparisonURL("https://example.org/tool/?solution=22&canada=1&method=timing#play",
    "GJ+12 b", "Kepler-16 b","0","radius"));
  assert.equal(address.pathname,"/tool/");
  assert.deepEqual(Object.fromEntries(address.searchParams),{planet:"GJ+12 b",metric:"radius",against:"Kepler-16 b",days:"0"});
  assert.equal(address.hash,"#orbit-clock");
  for (const invalid of [null,"","NaN","-12","1e50","9 days","Infinity"," 3"]) assert.equal(linkDays(invalid),null);
  assert.equal(linkDays("3.67e-5"),.0000367);
  assert.equal(linkDays("0"),0);
  assert.equal(shortPeriod(6.101013),"6.101");
});

test('study CSV keeps absent rows, quoted references, signed errors and limit flags',()=>{
  const rows=[[0,"2026-01",1,[1.23,.08,-.11,0]],[0,"2025-02",0,null],[0,null,0,[3,null,null,1]]];
  const output=solutionCSV("Example b",rows,[['Paper, "One"','https://example.org']],0,"Earth masses","2026-12-06");
  const [header,first,second,third,end]=output.split("\r\n");
  assert.match(header,/limit_flag/);
  assert.ok(first.includes('"1.23","0.08","-0.11","0","Paper, ""One"""'));
  assert.ok(second.includes('"Earth masses","","","",""'));
  assert.ok(third.includes('"3","","","1"'));
  assert.equal(end,"");
});

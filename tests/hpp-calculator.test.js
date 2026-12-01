import test from "node:test";
import assert from "node:assert/strict";
import {calculateHpp,hppReport,matchesHpp} from "../src/core/hpp-calculator.js";
const base={ingredients:100000,production:20000,planned:12,yieldQty:10,packaging:1000,price:20000,fixed:700000,target:150,days:26};
test("HPP recipe, loss, contribution, monthly BEP and profit",()=>{const r=calculateHpp(base);assert.equal(r.batch,120000);assert.equal(r.loss,2);assert.equal(r.hpp,13000);assert.equal(r.margin,7000);assert.equal(r.marginPct,35);assert.equal(r.bep,100);assert.equal(r.bepRevenue,2000000);assert.equal(r.targetProfit,350000);assert.equal(r.targetRevenue,3000000);});
test("BEP uses exact unrounded rational contribution",()=>{const r=calculateHpp({ingredients:100,production:0,planned:3,yieldQty:3,packaging:0,price:100,fixed:200,target:3,days:26});assert.equal(r.bep,3);assert.equal(r.targetProfit,0);});
test("negative and zero contribution never invent BEP",()=>{for(const price of [12000,13000])assert.equal(calculateHpp({...base,price}).bep,null);});
test("zero fixed and target, positive contribution",()=>{const r=calculateHpp({...base,fixed:0,target:0});assert.equal(r.bep,0);assert.equal(r.targetProfit,0);});
test("invalid inputs fail closed",()=>{for(const fields of [{yieldQty:0},{yieldQty:13},{planned:0},{price:0},{fixed:-1},{ingredients:"1.000"},{production:""},{target:1e7},{packaging:1.5}])assert.throws(()=>calculateHpp({...base,...fields}),/HPP_INVALID_INPUT/);});
test("numeric strings, Indonesian report and category search",()=>{const r=calculateHpp(Object.fromEntries(Object.entries(base).map(([k,v])=>[k,String(v)])));assert.equal(r.bep,100);assert.equal(hppReport(r).length,14);assert.equal(matchesHpp("hpp"),true);assert.equal(matchesHpp("hpp","Studio Foto & Model AI"),false);});

test("extreme break-even revenue rejects unsafe integer",()=>assert.throws(()=>calculateHpp({ingredients:99999,production:0,planned:100000,yieldQty:100000,packaging:999999999,price:1000000000,fixed:1000000000,target:0,days:26}),/HPP_RESULT_RANGE/));

test("explicit operating days and whole-portion daily targets",()=>{const r=calculateHpp(base);assert.equal(r.days,26);assert.equal(r.bepDaily,4);assert.equal(r.bepDailyRevenue,80000);assert.equal(r.targetDaily,6);assert.equal(r.targetDailyRevenue,120000);assert.equal(calculateHpp({...base,days:1}).bepDaily,100);assert.equal(calculateHpp({...base,days:25}).bepDaily,4);assert.equal(calculateHpp({...base,price:13000}).bepDailyRevenue,null);assert.equal(calculateHpp({...base,target:0}).targetDailyRevenue,0);});
test("operating days must be explicitly valid",()=>{for(const days of [undefined,0,32,-1,1.5,"", "2.5"])assert.throws(()=>calculateHpp({...base,days}),/HPP_INVALID_INPUT/);});

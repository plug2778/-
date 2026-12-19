const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const api = require("./classflow-enhancements.js");
const map = {学号:0,姓名:1,专业:2,hasHeader:true};
test("合法学号保留前导零",()=>{
  assert.equal(api.validateRoster([["00123456","虚构","档案"]],map,[])[0].student.学号,"00123456");
});
test("8 位与 12 位边界通过",()=>{
  assert.deepEqual(api.validateRoster([["12345678"],["123456789012"]],map,[]).map(r=>r.errors.length),[0,0]);
});
test("非法和空学号提示行号",()=>{
  const r=api.validateRoster([["abc"],[""]],map,[]);
  assert.equal(r[0].row,2); assert.equal(r[1].row,3); assert.ok(r.every(x=>x.errors.length));
});
test("同批重复跳过",()=>{
  const r=api.validateRoster([["12345678"],["12345678"]],map,[]);
  assert.equal(r[0].errors.length,0); assert.ok(r[1].errors.includes("学号重复"));
});
test("追加时识别已有学号",()=>{
  assert.ok(api.validateRoster([["12345678"]],map,[{学号:"12345678"}])[0].errors.includes("学号重复"));
});
test("专业缺失填默认值",()=>{
  const r=api.validateRoster([["12345678","虚构",""]],map,[])[0];
  assert.equal(r.student.专业,"未填写"); assert.equal(r.defaultMajor,true);
});
test("统计选项与正确率",()=>{
  const s=api.summarize([{id:1,choice:0},{id:2,choice:1},{id:3,choice:0}],0);
  assert.deepEqual(s.counts,[2,1,0,0]); assert.equal(s.total,3);
  assert.equal(s.accuracy.toFixed(2),"66.67");
});
test("无效和重复答卷不计入",()=>{
  const s=api.summarize([{id:1,choice:0},{id:1,choice:1},{id:2,choice:9},{choice:"0"},null],0);
  assert.equal(s.total,1); assert.equal(s.ignored,4);
});
test("无答案与空答卷正确率为空",()=>{
  assert.equal(api.summarize([],0).accuracy,null);
  assert.equal(api.summarize([{choice:1}],undefined).accuracy,null);
});
test("CSV 与统计一致且不包含姓名",()=>{
  const s=api.summarize([{choice:0,display_name:"虚构学员"}],0);
  const csv=api.csv(1,s); assert.ok(csv.includes("1,A,1,100.00%,100.00%"));
  assert.ok(!csv.includes("虚构学员")); assert.equal(csv.split("\r\n").length,5);
});
test("CSV 题号防止公式注入",()=>{
  assert.ok(!api.csv("=1+1",api.summarize([],null)).includes("=1+1"));
});
test("虚构样例与离线角色权限",async()=>{
  const ctx=vm.createContext({window:{},Promise,setInterval,clearInterval});
  for(const f of ["demo-data.js","classflow-cloud.js"])
    vm.runInContext(fs.readFileSync(path.join(__dirname,f),"utf8"),ctx);
  const c=ctx.window.ClassFlowCloud;
  assert.equal(ctx.window.ClassFlowDemoData.roster.length,40);
  await assert.rejects(c.fetchAnswers(1),/教师/);
  c.setIdentity("teacher","DEMO","虚构教师");
  assert.equal((await c.fetchAnswers(1)).length,40);
  assert.equal((await c.fetchQuestions(0)).length,1);
});
test("500 行名单校验性能",()=>{
  const rows=Array.from({length:500},(_,i)=>[String(90000000+i),"虚构学员","虚构专业"]);
  const start=performance.now(), result=api.validateRoster(rows,map,[]);
  const ms=performance.now()-start;
  console.log("500 行校验耗时 "+ms.toFixed(2)+" ms");
  assert.equal(result.filter(r=>r.errors.length===0).length,500);
  assert.ok(ms<=1000,"目标为 1 秒内");
});

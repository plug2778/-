const test=require("node:test"), assert=require("node:assert/strict");
const fs=require("node:fs"), os=require("node:os"), path=require("node:path");
const api=require("./classflow-learning-tools.js"), archive=require("./archive.cjs");
const fixture=()=>({room:"DEMO",session:"s01",
  roster:[{学号:"90000001",姓名:"虚构甲",状态:"正常"},{学号:"90000002",姓名:"虚构乙",状态:"迟到"}],
  messages:[{id:1,nickname:"虚构甲",content:"虚构甲 90000001 test@example.com",created_at:"2026-12-01T08:00:00Z"}],
  questions:[{id:1,stem:"测试题",options:["甲","乙"]}],
  answers:[{id:1,question_id:1,display_name:"90000001",choice:0}],
  answerKeys:{"DEMO:1":0}});
test("固定种子复现且每轮无重复",()=>{
  const ids=["P003","P002","P001"];
  const a=api.drawOrder(ids,"seed-1");
  assert.deepEqual(a,api.drawOrder(ids.slice().reverse(),"seed-1"));
  assert.equal(new Set(a).size,3);
  assert.equal(api.ALGORITHM,"xorshift32-fisher-yates-v1");
  const audit={algorithm:api.ALGORITHM,seed:"seed-1",eligible_ids:ids,drawn_ids:a.slice(0,2)};
  assert.ok(api.verifyDraw(audit));
  assert.ok(!api.verifyDraw({...audit,drawn_ids:[a[0],a[0]]}));
});
test("归档去除直接身份并计算统计",()=>{
  const b=archive.validate(api.buildArchive(fixture())), s=JSON.stringify(b);
  assert.ok(!s.includes("90000001") && !s.includes("虚构甲") && !s.includes("test@example.com"));
  assert.equal(b.files["answers.json"][0].participant_id,"P001");
  assert.equal(b.files["statistics.json"][0].accuracy,1);
});
test("拒绝路径穿越与重复学号",()=>{
  assert.throws(()=>api.buildArchive({...fixture(),room:"../escape"}));
  const f=fixture(); f.roster.push(f.roster[0]);
  assert.throws(()=>api.buildArchive(f));
  const b=api.buildArchive(fixture()); b.session="../escape";
  assert.throws(()=>archive.validate(b));
});
test("拒绝未知字段与覆盖已有归档",()=>{
  const b=api.buildArchive(fixture());
  const bad=structuredClone(b); bad.files["roster.json"][0].name="姓名";
  assert.throws(()=>archive.validate(bad));
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"cf-archive-test-"));
  archive.writeArchive(b,root);
  assert.throws(()=>archive.writeArchive(b,root));
  // 仅清理本测试刚创建的临时文件。
  fs.rmSync(root,{recursive:true,force:true});
});

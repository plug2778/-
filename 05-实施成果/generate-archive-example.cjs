const fs=require("node:fs"), path=require("node:path");
const api=require("./classflow-learning-tools.js");
const f=JSON.parse(fs.readFileSync(path.join(__dirname,"测试数据","虚构课堂数据.json"),"utf8"));
const bundle=api.buildArchive({room:"DEMO",session:"demo-01",roster:f.roster,
  messages:[{id:1,nickname:"P001",content:"欢迎进入虚构课堂",created_at:"2026-12-01T08:00:00Z"}],
  questions:[{id:1,stem:"信息系统需求分析的主要产出是什么？",options:["需求说明书","源代码","测试报告","部署日志"],created_at:"2026-12-01T08:00:00Z"}],
  answers:f.answers.map(a=>({...a,display_name:a.participant_id})),answerKeys:f.answerKeys});
fs.writeFileSync(path.join(__dirname,"测试数据","脱敏归档示例.json"),JSON.stringify(bundle,null,2));
const ids=bundle.files["roster.json"].filter(r=>["正常","迟到","早退"].includes(r.attendance)).map(r=>r.participant_id);
const audit={algorithm:api.ALGORITHM,seed:"课堂演示-01",eligible_ids:ids,drawn_ids:api.drawOrder(ids,"课堂演示-01").slice(0,5)};
if(!api.verifyDraw(audit)) throw Error("点名记录复核失败");
fs.writeFileSync(path.join(__dirname,"测试数据","点名记录示例.json"),JSON.stringify(audit,null,2));
console.log("已生成仅含虚构数据的脱敏归档示例");

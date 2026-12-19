// 固定种子生成完全虚构的测试数据，可复现，不读取任何真实名单。
const fs = require("node:fs");
const path = require("node:path");
let seed = 20261416;
function random(){ seed = (Math.imul(seed,1664525) + 1013904223) >>> 0; return seed / 4294967296; }
const majors = ["虚构档案专业","虚构图情专业","虚构信息专业"];
const roster = Array.from({length:40}, (_,i)=>({
  序号:i+1, 学号:String(90000000+i), 姓名:"虚构学员"+String(i+1).padStart(3,"0"),
  专业:majors[Math.floor(random()*majors.length)], 状态:"正常", 备注:""
}));
const answers = roster.map((s,i)=>({id:i+1, participant_id:"P"+String(i+1).padStart(3,"0"),
  question_id:1, choice:random()<0.7 ? 0 : 1+Math.floor(random()*3),
  created_at:new Date(Date.UTC(2026,11,1,8,i)).toISOString()}));
const importRows = roster.map(s=>({...s}));
importRows[3].学号 = importRows[2].学号;
importRows[5].学号 = "非法编号";
importRows[7].专业 = "";
const data = {seed:20261416, roster, answers, importRows, answerKeys:{"DEMO:1":0}};
const dir = path.join(__dirname,"测试数据");
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,"虚构课堂数据.json"),JSON.stringify(data,null,2));
fs.writeFileSync(path.join(__dirname,"demo-data.js"),"window.ClassFlowDemoData = "+JSON.stringify(data)+";\n");
const fields = ["学号","姓名","专业","状态","备注"];
fs.writeFileSync(path.join(dir,"含错误的导入样例.csv"),"\uFEFF"+[fields.join(","),...importRows.map(s=>fields.map(k=>s[k]).join(","))].join("\r\n"));
console.log("已生成 40 条虚构名单和 40 份答卷，种子 20261416");

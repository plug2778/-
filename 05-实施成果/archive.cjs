// 将已人工复核的脱敏归档写入项目 data/classrooms，支持显式本地 Git 提交。
const fs=require("node:fs"), path=require("node:path"), cp=require("node:child_process");
const fields={
  "roster.json":["participant_id","attendance"],
  "messages.json":["message_id","participant_id","created_at","content"],
  "questions.json":["question_id","stem","options","published_at"],
  "answers.json":["answer_id","question_id","participant_id","choice","created_at"],
  "statistics.json":["question_id","valid_count","option_counts","accuracy"]
};
function validate(b){
  if(!b || b.schema_version!==1 || typeof b.room!=="string" || typeof b.session!=="string" || !/^[A-Za-z0-9_-]{1,64}$/.test(b.room) ||
      !/^[A-Za-z0-9_-]{1,64}$/.test(b.session)) throw Error("归档版本或路径代号无效");
  if(!b.files || Object.keys(b.files).sort().join()!==Object.keys(fields).sort().join()) throw Error("文件集合无效");
  for(const [name,keys] of Object.entries(fields)){
    if(!Array.isArray(b.files[name])) throw Error(name+" 必须为数组");
    for(const row of b.files[name]){
      if(!row || Object.keys(row).sort().join()!==keys.slice().sort().join()) throw Error(name+" 字段不匹配");
      for(const k of ["message_id","question_id","answer_id"])
        if(k in row && !/^\d{1,18}$/.test(String(row[k]))) throw Error(k+" 无效");
      if("participant_id" in row && !/^[PG]\d{3,}$/.test(row.participant_id)) throw Error("参与者标识无效");
      for(const k of ["created_at","published_at"]) if(k in row && row[k]!==null &&
         (typeof row[k]!=="string" || !/^\d{4}-\d\d-\d\dT/.test(row[k]) || !Number.isFinite(Date.parse(row[k]))))
        throw Error("时间格式无效");
      if("attendance" in row && !["正常","请假","缺勤","迟到","早退","其他"].includes(row.attendance)) throw Error("考勤无效");
      if("choice" in row && row.choice!==null && (!Number.isInteger(row.choice)||row.choice<0||row.choice>3)) throw Error("选项无效");
      for(const k of ["content","stem"]) if(k in row && (typeof row[k]!=="string" || row[k].length>5000)) throw Error(k+" 无效");
      if("options" in row && (!Array.isArray(row.options)||row.options.length>4||row.options.some(x=>typeof x!=="string"||x.length>500)))
        throw Error("题目选项无效");
      if("valid_count" in row && (!Number.isInteger(row.valid_count)||row.valid_count<0||
        !Array.isArray(row.option_counts)||row.option_counts.length!==4||
        row.option_counts.some(x=>!Number.isInteger(x)||x<0)||row.option_counts.reduce((a,c)=>a+c,0)!==row.valid_count||
        (row.accuracy!==null && (typeof row.accuracy!=="number"||row.accuracy<0||row.accuracy>1))))
        throw Error("统计口径无效");
    }
  }
  return b;
}
function writeArchive(bundle,root){
  const b=validate(bundle);
  const base=path.resolve(root,"data","classrooms");
  const dir=path.resolve(base,b.room,b.session);
  if(!dir.startsWith(base+path.sep)) throw Error("归档路径越界");
  if(fs.existsSync(dir)) throw Error("场次已存在，请使用新场次或人工核对版本，禁止覆盖");
  // 检查已有父目录，拒绝通过符号链接写到项目外。
  let parent=path.resolve(root);
  for(const part of ["data","classrooms",b.room]){
    parent=path.join(parent,part);
    if(fs.existsSync(parent) && fs.lstatSync(parent).isSymbolicLink()) throw Error("归档路径包含符号链接");
  }
  fs.mkdirSync(dir,{recursive:true});
  for(const name of Object.keys(fields))
    fs.writeFileSync(path.join(dir,name),JSON.stringify({schema_version:1,room:b.room,session:b.session,records:b.files[name]},null,2)+"\n",{flag:"wx"});
  return dir;
}
if(require.main===module){
  const args=process.argv.slice(2);
  if(!args[0] || !args.includes("--reviewed")){
    console.error("用法 node archive.cjs <已复核的归档 JSON> --reviewed [--commit]");
    process.exitCode=1;
  }else{
    try{
      const root=path.resolve(__dirname,"..");
      const bundle=JSON.parse(fs.readFileSync(args[0],"utf8"));
      const dir=writeArchive(bundle,root);
      console.log("已写入 "+path.relative(root,dir));
      if(args.includes("--commit")){
        const rel=path.relative(root,dir);
        cp.execFileSync("git",["add","--",rel],{cwd:root,stdio:"inherit"});
        cp.execFileSync("git",["commit","--only","-m","data(classflow): 归档脱敏课堂 "+bundle.room+" "+bundle.session,"--",rel],{cwd:root,stdio:"inherit"});
      }
    }catch(e){console.error(e.message);process.exitCode=1;}
  }
}
module.exports={validate,writeArchive};

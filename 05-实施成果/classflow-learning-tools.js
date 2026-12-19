/* 可复现点名与课堂归档。浏览器和 Node 共用。 */
(function(root,factory){
  if(typeof module === "object" && module.exports) module.exports = factory();
  else root.ClassFlowLearningTools = factory();
})(typeof globalThis !== "undefined" ? globalThis : this,function(){
  "use strict";
  const ALGORITHM = "xorshift32-fisher-yates-v1";
  const clean = v => String(v == null ? "" : v).trim();
  function seedNumber(seed){
    let h = 2166136261;
    for(const c of clean(seed)) h = Math.imul(h ^ c.codePointAt(0),16777619) >>> 0;
    return h || 0x9e3779b9;
  }
  function drawOrder(ids,seed){
    const a = Array.from(new Set(ids.map(clean).filter(Boolean))).sort();
    let x = seedNumber(seed);
    function random32(){ x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; }
    for(let i=a.length-1;i>0;i--){
      const range=i+1, limit=Math.floor(4294967296/range)*range;
      let r; do { r=random32(); } while(r>=limit);
      const j=r%range; [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function verifyDraw(audit){
    if(!audit || audit.algorithm!==ALGORITHM || !Array.isArray(audit.eligible_ids) ||
      !Array.isArray(audit.drawn_ids) || typeof audit.seed!=="string") return false;
    const order=drawOrder(audit.eligible_ids,audit.seed);
    return order.length===audit.eligible_ids.length &&
      audit.drawn_ids.length<=order.length && audit.drawn_ids.every((id,i)=>id===order[i]);
  }
  function buildArchive(input){
    const room=clean(input.room), session=clean(input.session);
    if(!/^[A-Za-z0-9_-]{1,64}$/.test(room) || !/^[A-Za-z0-9_-]{1,64}$/.test(session))
      throw Error("课堂与场次代号仅允许 1–64 位字母、数字、下划线或连字符");
    const roster=(input.roster||[]).slice().sort((a,b)=>clean(a.学号).localeCompare(clean(b.学号),"en"));
    const rosterIds=roster.map(s=>clean(s.学号));
    if(rosterIds.some(id=>!/^\d{8,12}$/.test(id)) || new Set(rosterIds).size!==rosterIds.length)
      throw Error("归档名单须包含唯一且格式有效的学号");
    const aliases=new Map(), sensitive=new Set(), participants=[];
    function alias(k,id){
      k=clean(k); if(!k) return;
      sensitive.add(k);
      if(aliases.has(k) && aliases.get(k)!==id) aliases.set(k,null);
      else aliases.set(k,id);
    }
    roster.forEach((s,i)=>{
      const id="P"+String(i+1).padStart(3,"0");
      alias(s.学号,id); alias(s.姓名,id); alias(id,id);
      const status=clean(s.状态);
      participants.push({participant_id:id,attendance:["正常","请假","缺勤","迟到","早退","其他"].includes(status)?status:"正常"});
    });
    let guest=0;
    const guests=new Map();
    function person(name){
      const k=clean(name);
      if(aliases.get(k)) return aliases.get(k);
      if(!guests.has(k)) guests.set(k,"G"+String(++guest).padStart(3,"0"));
      if(k) sensitive.add(k);
      return guests.get(k);
    }
    function unique(rows,key){
      const seen=new Map();
      for(const row of rows){
        const id=row[key];
        if(!/^\d{1,18}$/.test(id)) throw Error(key+" 无效");
        if(seen.has(id) && JSON.stringify(seen.get(id))!==JSON.stringify(row)) throw Error(key+" 存在冲突");
        seen.set(id,row);
      }
      return Array.from(seen.values());
    }
    const messages=unique((input.messages||[]).map(m=>({message_id:clean(m.id),
      participant_id:person(m.nickname),created_at:clean(m.created_at)||null,content:clean(m.content)})),"message_id");
    const answers=unique((input.answers||[]).map(a=>({answer_id:clean(a.id),question_id:clean(a.question_id),
      participant_id:person(a.display_name),choice:Number.isInteger(a.choice)&&a.choice>=0&&a.choice<4?a.choice:null,created_at:clean(a.created_at)||null})),"answer_id");
    const questions=unique((input.questions||[]).map(q=>{
      let opts=q.options; if(typeof opts==="string"){try{opts=JSON.parse(opts);}catch{opts=[];}}
      return {question_id:clean(q.id),stem:clean(q.stem),options:Array.isArray(opts)?opts.map(clean):[],
        published_at:clean(q.created_at)||null};
    }),"question_id");
    // 清除已知身份文本及常见联系方式，导出前仍须人工检查自由文本。
    const terms=Array.from(sensitive).filter(s=>s.length>=2).sort((a,b)=>b.length-a.length);
    function scrub(s){
      s=clean(s).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"[已脱敏]")
        .replace(/\b\d{8,15}\b/g,"[已脱敏]");
      terms.forEach(t=>{s=s.split(t).join("[已脱敏]");}); return s;
    }
    messages.forEach(m=>{m.content=scrub(m.content);});
    questions.forEach(q=>{q.stem=scrub(q.stem);q.options=q.options.map(scrub);});
    const statistics=questions.map(q=>{
      const rows=answers.filter(a=>a.question_id===q.question_id && Number.isInteger(a.choice) && a.choice>=0 && a.choice<4);
      const counts=[0,0,0,0]; rows.forEach(a=>counts[a.choice]++);
      const key=(input.answerKeys||{})[room+":"+q.question_id];
      return {question_id:q.question_id,valid_count:rows.length,option_counts:counts,
        accuracy:Number.isInteger(key)&&key>=0&&key<4&&rows.length?counts[key]/rows.length:null};
    });
    return {schema_version:1,room,session,files:{"roster.json":participants,"messages.json":messages,
      "questions.json":questions,"answers.json":answers,"statistics.json":statistics}};
  }
  return {ALGORITHM,drawOrder,verifyDraw,buildArchive};
});

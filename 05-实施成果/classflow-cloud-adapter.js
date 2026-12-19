/* 可选云端适配层。默认演示不加载此文件，不包含端点或凭据。 */
(function(root,factory){
  if(typeof module==="object" && module.exports) module.exports=factory();
  else root.ClassFlowCloudAdapter=factory();
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  function create(options){
    if(typeof options.getClient!=="function") throw Error("需要注入已授权的 getClient");
    let identity=null, clientPromise=null;
    const timers=options.timers||{setTimeout,clearTimeout};
    const doc=options.document || (typeof document!=="undefined"?document:null);
    function ready(){
      if(!clientPromise) clientPromise=Promise.resolve().then(options.getClient).catch(e=>{clientPromise=null;throw e;});
      return clientPromise;
    }
    const room=()=>identity?.room || options.defaultRoom || "DEMO";
    const teacher=()=>{if(identity?.role!=="teacher") throw Error("需要教师角色");};
    const member=()=>{if(!identity) throw Error("请先进入课堂");};
    async function unwrap(query){
      const r=await query;
      if(r?.error) throw Error(r.error.message||"请求失败");
      return r?.data||[];
    }
    const db=async ()=>(await ready()).database;
    function positiveId(id){const n=Number(id);if(!Number.isSafeInteger(n)||n<1) throw Error("编号无效");return n;}
    function poll(task,ms){
      let stopped=false, busy=false, failures=0, timer=null;
      const delay=Math.max(10,Number(ms)||2000);
      function cancel(){if(timer!==null){timers.clearTimeout(timer);timer=null;}}
      async function run(){
        if(stopped||busy)return;
        cancel();busy=true;
        try{await task();failures=0;}
        catch(e){
          failures++;
          if(typeof options.onSyncError==="function") options.onSyncError({failures,paused:failures>=3});
        }finally{
          busy=false;
          if(!stopped && failures<3) timer=timers.setTimeout(run,delay*Math.pow(2,failures));
        }
      }
      function visible(){if(!doc || doc.visibilityState==="visible"){failures=0;run();}}
      if(doc) doc.addEventListener("visibilitychange",visible);
      run();
      return function(){stopped=true;cancel();if(doc)doc.removeEventListener("visibilitychange",visible);};
    }
    return {
      config:{defaultRoom:options.defaultRoom||"DEMO"},ready,
      // 角色标签仅供界面使用，服务端必须独立执行身份与课堂授权。
      getIdentity:()=>identity,
      setIdentity:(role,r,nickname)=>{
        if(!["teacher","student"].includes(role)) throw Error("角色无效");
        identity={role,room:String(r||options.defaultRoom||"DEMO").trim(),nickname:String(nickname||"同学").trim()};
        return identity;
      },
      clearIdentity:()=>{identity=null;},
      checkTeacherCode:code=>typeof options.checkTeacherCode==="function" && options.checkTeacherCode(code)===true,
      async sendDanmaku(text){
        member();const content=String(text||"").trim().slice(0,200);
        if(!content) throw Error("弹幕内容不能为空");
        return unwrap((await db()).from("cf_danmaku").insert({room:room(),content,nickname:identity.nickname,visible:true})
          .select("id, content, nickname, created_at"));
      },
      async fetchDanmaku(sinceId,limit){
        const n=Math.max(0,Number(sinceId)||0), count=Math.max(1,Math.min(100,Number(limit)||50));
        return unwrap((await db()).from("cf_danmaku").select("id, room, content, nickname, visible, created_at")
          .eq("room",room()).gt("id",n).order("id",{ascending:true}).limit(count));
      },
      async hideDanmaku(id){
        teacher();return unwrap((await db()).from("cf_danmaku").update({visible:false})
          .eq("room",room()).eq("id",positiveId(id)).select("id, visible"));
      },
      async publishQuestion(q){
        teacher();const stem=String(q?.stem||"").trim().slice(0,500);
        const opts=Array.isArray(q?.options)?q.options.map(x=>String(x).trim().slice(0,120)).filter(Boolean):[];
        const answer=Number(q?.answer_index);
        if(q?.answer_index==null || q.answer_index==="" || !stem||opts.length<2||opts.length>4||!Number.isInteger(answer)||answer<0||answer>=opts.length)
          throw Error("题目或正确选项无效");
        return unwrap((await db()).from("cf_questions").insert({room:room(),stem,options:JSON.stringify(opts),
          answer_index:answer,explanation:String(q.explanation||"").slice(0,500),published:true,updated_at:new Date().toISOString()})
          .select("id, stem, options, published, created_at"));
      },
      async fetchQuestions(sinceId){
        return unwrap((await db()).from("cf_questions").select("id, room, stem, options, published, created_at")
          .eq("room",room()).eq("published",true).gt("id",Math.max(0,Number(sinceId)||0))
          .order("id",{ascending:true}).limit(100));
      },
      async withdrawQuestion(id){
        teacher();return unwrap((await db()).from("cf_questions").update({published:false,updated_at:new Date().toISOString()})
          .eq("room",room()).eq("id",positiveId(id)).select("id, published"));
      },
      async submitAnswer(questionId,choice){
        member();const id=positiveId(questionId), idx=Number(choice);
        if(choice==null||choice===""||!Number.isInteger(idx)||idx<0||idx>3) throw Error("作答无效");
        return unwrap((await db()).from("cf_answers").insert({question_id:id,room:room(),display_name:identity.nickname,choice:idx})
          .select("id, question_id, choice, created_at"));
      },
      async fetchAnswers(questionId){
        teacher();const id=positiveId(questionId), rows=[];let cursor=0;
        for(let page=0;page<100;page++){
          const batch=await unwrap((await db()).from("cf_answers").select("id, question_id, display_name, choice, created_at")
            .eq("room",room()).eq("question_id",id).gt("id",cursor).order("id",{ascending:true}).limit(500));
          rows.push(...batch);
          if(batch.length<500)return rows;
          const next=Number(batch[batch.length-1].id);
          if(!Number.isSafeInteger(next)||next<=cursor)throw Error("分页游标未推进");
          cursor=next;
        }
        throw Error("答卷超过分页上限，请使用服务端聚合");
      },
      poll
    };
  }
  return {create};
});

/* 离线课堂适配器。仅用于本地演示，不提供真实身份认证。 */
(function(){
  "use strict";
  var identity = null, nextId = 1000;
  var data = window.ClassFlowDemoData;
  var messages = [], questions = [], answers = [];
  var room = function(){ return identity ? identity.room : "DEMO"; };
  var teacher = function(){ return identity && identity.role === "teacher"; };
  function requireTeacher(){ if(!teacher()) throw new Error("仅演示教师可操作"); }
  function result(v){ return Promise.resolve().then(function(){ return v; }); }
  function call(fn){ return function(){ var args = arguments; return Promise.resolve().then(function(){ return fn.apply(null, args); }); }; }
  function seed(){
    if(questions.length) return;
    questions.push({id:1, room:"DEMO", stem:"信息系统需求分析的主要产出是什么？",
      options:JSON.stringify(["需求说明书","源代码","测试报告","部署日志"]), published:true,created_at:"2026-12-01T08:00:00Z"});
    data.answers.forEach(function(a){ answers.push({id:a.id, room:"DEMO", question_id:1, choice:a.choice, display_name:a.participant_id,created_at:a.created_at}); });
    messages.push({id:2, room:"DEMO", content:"欢迎进入模拟课堂", nickname:"虚构同学", visible:true,created_at:"2026-12-01T08:00:00Z"});
  }
  function filterRoom(list){ return list.filter(function(x){ return x.room === room(); }); }
  seed();
  window.ClassFlowCloud = {
    config:{defaultRoom:"DEMO"},
    ready:function(){ return result(true); },
    getIdentity:function(){ return identity; },
    setIdentity:function(role, r, nickname){ identity = {role:role, room:r || "DEMO", nickname:nickname || "虚构同学"}; return identity; },
    clearIdentity:function(){ identity = null; },
    checkTeacherCode:function(code){ return String(code).trim() === "DEMO"; },
    exportSnapshot:function(){
      requireTeacher();
      return {room:room(),messages:filterRoom(messages),questions:filterRoom(questions),
        answers:filterRoom(answers),answerKeys:data.answerKeys};
    },
    sendDanmaku:call(function(content){
      if(!identity || !String(content || "").trim()) throw new Error("请先进入课堂并填写内容");
      var m = {id:nextId++, room:room(), content:String(content).slice(0,200), nickname:identity.nickname, visible:true,created_at:new Date().toISOString()};
      messages.push(m); return [m];
    }),
    fetchDanmaku:call(function(since, limit){ return filterRoom(messages).filter(function(m){ return m.id > (Number(since) || 0); }).slice(0, Math.min(Number(limit) || 50,100)); }),
    hideDanmaku:call(function(id){ requireTeacher(); var m = filterRoom(messages).find(function(x){ return x.id === Number(id); }); if(!m) throw new Error("消息不存在"); m.visible = false; return [m]; }),
    publishQuestion:call(function(q){
      requireTeacher(); if(!q.stem) throw new Error("题干不能为空");
      var item = {id:nextId++, room:room(), stem:q.stem, options:JSON.stringify(q.options), published:true,created_at:new Date().toISOString()};
      questions.push(item);
      var key = Number(q.answer_index);
      if(q.answer_index !== "" && Number.isInteger(key) && key >= 0 && key < 4)
        data.answerKeys[room() + ":" + item.id] = key;
      return [item];
    }),
    fetchQuestions:call(function(since){ return filterRoom(questions).filter(function(q){ return q.id > (Number(since) || 0) && q.published; }); }),
    withdrawQuestion:call(function(id){ requireTeacher(); var q = filterRoom(questions).find(function(x){ return x.id === Number(id); }); if(!q) throw new Error("题目不存在"); q.published = false; return [q]; }),
    submitAnswer:call(function(id, choice){
      var n = Number(choice);
      if(!identity || !Number.isInteger(n) || n < 0 || n > 3 || !filterRoom(questions).some(function(q){ return q.id === Number(id) && q.published; })) throw new Error("作答无效");
      var a = {id:nextId++, room:room(), question_id:Number(id), choice:n, display_name:identity.nickname,created_at:new Date().toISOString()};
      answers.push(a); return [a];
    }),
    fetchAnswers:call(function(id){ requireTeacher(); return filterRoom(answers).filter(function(a){ return a.question_id === Number(id); }); }),
    poll:function(task, ms){
      var stopped = false, busy = false;
      function run(){ if(stopped || busy) return; busy = true; Promise.resolve().then(task).catch(function(){ }).finally(function(){ busy = false; }); }
      run(); var timer = setInterval(run, ms || 2000);
      return function(){ stopped = true; clearInterval(timer); };
    }
  };
})();

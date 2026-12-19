const test=require("node:test"), assert=require("node:assert/strict");
const {create}=require("./classflow-cloud-adapter.js");
function fakeClient(){
  const data={cf_danmaku:[],cf_questions:[],cf_answers:[]}, calls=[];
  class Query{
    constructor(name){this.name=name;this.filters=[];this.maximum=Infinity;this.action="read";}
    select(columns){this.columns=columns;return this;}
    insert(row){this.action="insert";this.row=row;return this;}
    update(row){this.action="update";this.row=row;return this;}
    eq(k,v){this.filters.push(r=>r[k]===v);calls.push(["eq",this.name,k,v]);return this;}
    gt(k,v){this.filters.push(r=>r[k]>v);return this;}
    order(){return this;}
    limit(n){this.maximum=n;return this;}
    then(resolve,reject){
      return Promise.resolve().then(()=>{
        calls.push(["select",this.name,this.columns]);
        let rows=data[this.name];
        if(this.action==="insert"){const r={...this.row,id:rows.length+1};rows.push(r);return {data:[r]};}
        rows=rows.filter(r=>this.filters.every(f=>f(r)));
        if(this.action==="update")rows.forEach(r=>Object.assign(r,this.row));
        return {data:rows.slice(0,this.maximum)};
      }).then(resolve,reject);
    }
  }
  return {data,calls,client:{database:{from:n=>new Query(n)}}};
}
test("八个云端方法兼容签名并限制课堂范围",async()=>{
  const f=fakeClient(), c=create({getClient:()=>f.client});
  c.setIdentity("student","R1","虚构学生");
  await c.sendDanmaku("虚构消息");
  await assert.rejects(c.hideDanmaku(1),/教师/);
  await assert.rejects(c.fetchAnswers(1),/教师/);
  c.setIdentity("teacher","R1","虚构教师");
  await c.hideDanmaku(1);
  const q=await c.publishQuestion({stem:"测试题",options:["甲","乙"],answer_index:0});
  assert.equal(q[0].id,1);
  c.setIdentity("student","R1","虚构学生");
  await c.submitAnswer(1,0);
  assert.equal((await c.fetchQuestions(0)).length,1);
  c.setIdentity("teacher","R1","虚构教师");
  assert.equal((await c.fetchAnswers(1)).length,1);
  assert.equal((await c.fetchDanmaku(0))[0].visible,false);
  await c.withdrawQuestion(1);
  assert.equal((await c.fetchQuestions(0)).length,0);
  c.setIdentity("teacher","R2","虚构教师");
  assert.equal((await c.fetchAnswers(1)).length,0);
  assert.ok(f.calls.some(x=>x[0]==="eq"&&x[2]==="room"&&x[3]==="R2"));
});
test("答卷超过 500 条时继续分页",async()=>{
  const f=fakeClient();
  f.data.cf_answers=Array.from({length:501},(_,i)=>({id:i+1,room:"R",question_id:1,choice:0}));
  const c=create({getClient:()=>f.client});c.setIdentity("teacher","R","虚构教师");
  assert.equal((await c.fetchAnswers(1)).length,501);
});
test("连续失败暂停，停止函数清理定时器",async()=>{
  const queue=[], errors=[];
  const timers={setTimeout(fn,ms){const t={fn,ms};queue.push(t);return t;},
    clearTimeout(t){const i=queue.indexOf(t);if(i>=0)queue.splice(i,1);}};
  const c=create({getClient:()=>({}),timers,onSyncError:e=>errors.push(e)});
  const flush=()=>new Promise(r=>setImmediate(r));
  const stop=c.poll(()=>Promise.reject(Error("模拟断线")),10);
  await flush();
  for(let i=0;i<2;i++){const t=queue.shift();assert.ok(t);await t.fn();await flush();}
  assert.equal(errors.length,3);assert.equal(errors[2].paused,true);assert.equal(queue.length,0);
  stop();
});

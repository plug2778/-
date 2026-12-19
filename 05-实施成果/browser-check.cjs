// 使用本机 Edge 无头模式验证离线界面。EDGE_PATH 可指定浏览器路径。
const {spawn} = require("node:child_process");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const assert = require("node:assert/strict");
const edgePath = process.env.EDGE_PATH || "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const profile = fs.mkdtempSync(path.join(os.tmpdir(),"classflow-edge-"));
const server = spawn(process.execPath,[path.join(__dirname,"serve.cjs")],{windowsHide:true});
let edge, ws;
const delay = ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
  await new Promise((resolve,reject)=>{server.stdout.once("data",resolve);server.once("exit",()=>reject(Error("服务器启动失败")));});
  edge = spawn(edgePath,["--headless","--disable-gpu","--no-first-run","--no-default-browser-check",
    "--remote-debugging-port=0","--user-data-dir="+profile,"http://127.0.0.1:4173/"],{windowsHide:true});
  let log = "", endpoint = "";
  edge.stderr.on("data",chunk=>{log += chunk.toString(); const m=log.match(/DevTools listening on (ws:\/\/[^\s]+)/); if(m) endpoint=m[1];});
  for(let i=0;i<100 && !endpoint;i++){
    await delay(100);
  }
  if(!endpoint) throw Error("Edge 调试端口未启动");
  const origin = new URL(endpoint); let page;
  for(let i=0;i<100;i++){
    let pages;
    try { pages=await (await fetch("http://"+origin.host+"/json/list")).json(); }
    catch(e){ if(i===99) throw e; await delay(100); continue; }
    page=pages.find(p=>p.type==="page" && p.url.includes("127.0.0.1:4173"));
    if(page) break; await delay(100);
  }
  if(!page) throw Error("未找到演示页面");
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  let id=0; const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id && pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}};
  function send(method,params){return new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});}
  async function evaluate(expression){
    const r=await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails) throw Error(r.exceptionDetails.text);
    return r.result.value;
  }
  async function waitFor(expression){
    for(let i=0;i<100;i++){if(await evaluate(expression)) return; await delay(100);}
    throw Error("等待界面超时 "+expression);
  }
  await waitFor('!!document.querySelector("#cfToggle")');
  const validationMs = await evaluate(`(()=>{
    const rows=Array.from({length:500},(_,i)=>[String(90000000+i),"虚构学员","虚构专业"]);
    const start=performance.now();
    const result=ClassFlowEnhancements.validateRoster(rows,{学号:0,姓名:1,专业:2},[]);
    if(result.some(r=>r.errors.length)) throw Error("校验失败");
    return performance.now()-start;
  })()`);
  assert.ok(validationMs <= 1000);
  console.log("通过：浏览器 500 行校验耗时 "+validationMs.toFixed(2)+" ms");
  await evaluate('document.querySelector("#cfToggle").click(); document.querySelector("[data-cf=roster]").click()');
  await waitFor('!!document.querySelector("[data-cf-modal=import]")');
  await evaluate('document.querySelector("[data-cf-modal=import]").click()');
  await waitFor('!!document.querySelector("#cfInput")');
  await evaluate(`document.querySelector("#cfInput").value="学号,姓名,专业\\n12345678,虚构一,档案\\n12345678,虚构二,\\nABC,虚构三,"; document.querySelector("#cfParse").click()`);
  assert.ok(await evaluate('document.querySelector("#cfValidation").textContent.includes("学号重复")'));
  const evidence = path.join(__dirname,"实测证据"); fs.mkdirSync(evidence,{recursive:true});
  const rosterShot = await send("Page.captureScreenshot",{format:"png"});
  fs.writeFileSync(path.join(evidence,"名单校验.png"),Buffer.from(rosterShot.data,"base64"));
  await evaluate('document.querySelector("#cfConfirm").click()');
  assert.ok(await evaluate('ClassFlow.getRoster().学生.length === 1'));
  assert.ok(await evaluate('document.querySelector(".cf-modal-title").textContent.includes("成功 1 行 / 跳过 2 行")'));
  console.log("通过：名单预览、重复与非法校验、确认导入");
  await evaluate('document.querySelector("[data-cf-modal=close]").click(); ClassFlowCloud.setIdentity("teacher","DEMO","虚构教师"); document.querySelector("[data-cf=live]").click()');
  await waitFor('!!document.querySelector("[data-stats]")');
  await evaluate('document.querySelector("[data-stats]").click()');
  await waitFor('!!document.querySelector("#cfExportStats")');
  assert.ok(await evaluate('document.querySelector(".cf-modal-body").textContent.includes("有效答卷 40")'));
  const csv = await evaluate(`(async()=>{
    let captured; const oldCreate=URL.createObjectURL, oldClick=HTMLAnchorElement.prototype.click;
    URL.createObjectURL=b=>{captured=b; return "blob:captured";};
    HTMLAnchorElement.prototype.click=function(){};
    try { document.querySelector("#cfExportStats").click(); return await captured.text(); }
    finally { URL.createObjectURL=oldCreate; HTMLAnchorElement.prototype.click=oldClick; }
  })()`);
  assert.ok(csv.includes("1,A,26,65.00%,65.00%"));
  console.log("通过：统计 CSV 内容与页面一致");
  console.log("通过：教师统计页面与 CSV 导出按钮");
  const shot=await send("Page.captureScreenshot",{format:"png"});
  const dir=path.join(__dirname,"实测证据"); fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,"答题统计.png"),Buffer.from(shot.data,"base64"));
  await evaluate('document.querySelector(".cf-modal-close").click(); document.querySelector("[data-cf=roster]").click()');
  await waitFor('!!document.querySelector("[data-status]")');
  await evaluate(`{const el=document.querySelector("[data-status]"); el.value="迟到"; el.dispatchEvent(new Event("change",{bubbles:true}));}`);
  assert.ok(await evaluate('ClassFlow.getRoster().学生[0].状态 === "迟到"'));
  console.log("回归通过：名单与考勤标记");
  await evaluate('document.querySelector(".cf-modal-close").click(); document.querySelector("[data-cf=export]").click()');
  await waitFor('!!document.querySelector("[data-cf-modal=doUpload]")');
  await evaluate('document.querySelector("[data-cf-modal=doUpload]").click()');
  assert.ok(await evaluate('!!localStorage.getItem("demo_classflow_archive")'));
  console.log("回归通过：离线归档入口与本地保存");
  await evaluate('document.querySelector(".cf-modal-close").click(); document.querySelector("[data-cf=danmaku]").click()');
  await waitFor('!!document.querySelector("#cfDanmakuText")');
  await evaluate('document.querySelector("#cfDanmakuText").value="虚构测试弹幕"; document.querySelector("[data-cf-modal=send]").click()');
  await waitFor('document.querySelector("#cfDanmaku").textContent.includes("虚构测试弹幕")');
  await evaluate('document.querySelector("[data-cf-modal=stop]").click()');
  console.log("回归通过：本地弹幕发送与关闭");
  await evaluate('document.querySelector("[data-cf=practice]").click()');
  await waitFor('!!document.querySelector(\'.cf-modal-body a[href="practice.html"]\')');
  await send("Page.navigate",{url:"http://127.0.0.1:4173/practice.html"});
  await waitFor('!!document.querySelector("#options button")');
  await evaluate('document.querySelector("#options button").click()');
  assert.ok(await evaluate('document.querySelector("#feedback").textContent === "回答正确"'));
  console.log("回归通过：练习入口与本地答题反馈");
}
main().catch(e=>{console.error(e.stack,e.cause || "");process.exitCode=1;}).finally(()=>{
  if(ws) ws.close(); if(edge) edge.kill(); server.kill();
  // Edge 临时配置保留在系统临时目录，避免删除仍在使用的浏览器文件。
});

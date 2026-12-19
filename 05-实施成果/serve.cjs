// 仅监听本机，静态文件服务器。无云端或 GitHub 写入接口。
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const root = __dirname;
const types = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".csv":"text/csv; charset=utf-8"};
http.createServer((req,res)=>{
  let name;
  try { name = decodeURIComponent(new URL(req.url,"http://localhost").pathname); }
  catch { res.writeHead(400).end(); return; }
  const file = path.resolve(root, "." + (name === "/" ? "/index.html" : name));
  const rel = path.relative(root,file);
  if(rel.startsWith("..") || path.isAbsolute(rel) || !types[path.extname(file)]){
    res.writeHead(404).end(); return;
  }
  fs.readFile(file,(err,buf)=>{
    if(err){ res.writeHead(404).end(); return; }
    res.writeHead(200,{"Content-Type":types[path.extname(file)],"X-Content-Type-Options":"nosniff"}).end(buf);
  });
}).listen(4173,"127.0.0.1",()=>console.log("离线演示 http://127.0.0.1:4173"));

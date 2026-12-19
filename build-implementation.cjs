// 从只读教师基线生成离线演示实现。需先准备 .teacher-baseline。
const fs = require("node:fs");
const cp = require("node:child_process");
const path = require("node:path");
const out = path.join(__dirname, "05-实施成果");
const baseline = f => cp.execFileSync("git", ["-C", ".teacher-baseline", "show", "HEAD:" + f], {maxBuffer:20*1024*1024});
let s = baseline("classflow.js").toString("utf8");
function replaceBetween(start, end, replacement){
  const a = s.indexOf(start), b = s.indexOf(end, a);
  if(a < 0 || b < 0) throw Error("找不到替换边界 " + start);
  s = s.slice(0,a) + replacement + s.slice(b);
}
s = s.replaceAll("isad_classflow_", "demo_isad_classflow_");
replaceBetween('  function baseHref()', '  function isHomepage()', `
  function baseHref(){ return "https://dsdh-ar.github.io/ISAD/html教材/"; }
`);
s = s.replace('      \'<div class="cf-practice-grid">\' + cards +',
  `      '<p><a href="practice.html">打开本地练习</a> · 教材章节链接需联网。</p>' +
      '<div class="cf-practice-grid">' + cards +`);
s = s.replace('return {header:header, rows:rows, hasHeader:hasHeader, delimiter:delim};',
  `var sourceLines = String(text || "").split(/\\r?\\n/).map(function(line,i){ return {line:line, number:i+1}; })
      .filter(function(item){ return item.line.trim(); });
    return {header:header, rows:rows, hasHeader:hasHeader, delimiter:delim,
      rowNumbers:sourceLines.slice(hasHeader ? 1 : 0).map(function(item){ return item.number; })};`);
replaceBetween('  function loadFromRepo(silent)', '  /* ---------------- 悬浮条', `
  function loadFromRepo(silent){
    var data = {课程:"离线演示", 学生:window.ClassFlowDemoData.roster.slice(0,30)};
    state.roster = data; saveLocal(); refreshRosterRows();
    if(!silent) toast("已载入虚构演示名单");
    return Promise.resolve(data.学生.length);
  }
  function openUploadModal(){
    openModal("离线归档", "<p>此演示仅在浏览器保存虚构名单，不访问 GitHub。</p>",
      '<button type="button" class="cf-btn" data-cf-modal="doUpload">保存本地副本</button>');
  }
  function performUpload(){
    try {
      localStorage.setItem("demo_classflow_archive", rosterJson());
      toast("离线副本已保存");
    } catch(e){ toast("本地保存失败", "warn"); }
  }
`);
s = s.replace(/  var GH_API = .*\n/, "").replace(/  var GH_BRANCH = .*\n/, "")
  .replace(/  var ROSTER_URL = .*\n/, "").replace(/  var GH_TOKEN_KEY = .*\n/, "")
  .replace('"../vendor/xlsx.full.min.js"', '"vendor/xlsx.full.min.js"')
  .replaceAll('"上传到线上仓库"', '"离线归档"')
  .replaceAll(">上传到线上仓库</button>", ">离线归档</button>")
  .replaceAll(">上传并提交</button>", ">保存本地副本</button>")
  .replaceAll("从仓库载入", "载入虚构名单");
replaceBetween('  function renderPreview(parsed)', '  function showImportSuccess(', `
  function currentMapping(parsed){
    var mapping = {hasHeader:parsed.hasHeader};
    Array.prototype.forEach.call(byId("cfPreview").querySelectorAll("select[data-col]"), function(s){
      if(s.value) mapping[s.value] = Number(s.getAttribute("data-col"));
    });
    return mapping;
  }
  function checkedRows(parsed){
    var mode = document.querySelector('input[name="cfMode"]:checked');
    return window.ClassFlowEnhancements.validateRoster(parsed.rows, currentMapping(parsed),
      mode && mode.value === "append" ? state.roster.学生 : [], parsed.rowNumbers);
  }
  function renderPreview(parsed){
    var box = byId("cfPreview"), guess = guessMapping(parsed);
    var keys = ["序号","学号","姓名","专业","状态","备注"];
    box.innerHTML = '<p>确认列映射后检查全部数据行。</p><div class="cf-table-scroll"><table class="cf-table"><thead><tr>' +
      parsed.header.map(function(h,i){
        return '<th>' + esc(h) + '<br><select data-col="' + i + '" aria-label="列映射"><option value="">不使用</option>' +
          keys.map(function(k){ return '<option value="' + k + '"' + (guess[k] === i ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select></th>';
      }).join("") + '</tr></thead><tbody id="cfValidation"></tbody></table></div>' +
      '<button type="button" class="cf-btn" id="cfConfirm">确认导入</button>';
    function refresh(){
      byId("cfValidation").innerHTML = checkedRows(parsed).map(function(r){
        return '<tr' + (r.errors.length ? ' style="background:#ffe2e2;color:#7a1414"' : '') + '><td colspan="' + parsed.header.length + '">' +
          '第 ' + r.row + ' 行 · ' + esc(r.student.学号) + ' · ' +
          esc(r.errors.join("；") || (r.defaultMajor ? "通过，专业使用未填写" : "通过")) + '</td></tr>';
      }).join("");
    }
    box.hidden = false; box.onchange = refresh;
    Array.prototype.forEach.call(document.querySelectorAll('input[name="cfMode"]'), function(r){ r.onchange = refresh; });
    byId("cfConfirm").onclick = function(){ confirmImport(parsed); };
    refresh();
  }
  function confirmImport(parsed){
    var mapping = currentMapping(parsed);
    if(mapping.学号 === undefined){ toast("请指定学号列", "warn"); return; }
    var mode = document.querySelector('input[name="cfMode"]:checked');
    var list = mode && mode.value === "append" ? state.roster.学生.slice() : [];
    var results = checkedRows(parsed), added = 0;
    results.forEach(function(r){
      if(r.errors.length) return;
      var student = r.student;
      student.序号 = list.length + 1;
      if(STATUS.indexOf(student.状态) < 0) student.状态 = "正常";
      list.push(student); added++;
    });
    if(!added){ toast("没有有效行，请检查校验结果", "warn"); return; }
    state.roster.学生 = list;
    state.roster.更新时间 = new Date().toISOString();
    saveLocal();
    var json = rosterJson();
    showImportSuccess(added, json);
    var title = state.modal.querySelector(".cf-modal-title");
    title.textContent = "导入完成 · 成功 " + added + " 行 / 跳过 " + (results.length - added) + " 行";
  }
`);
replaceBetween('  function showStats(qid)', '  function openStudentPanel(', `
  function showStats(qid){
    cloud().fetchAnswers(qid).then(function(rows){
      var api = window.ClassFlowEnhancements;
      var identity = cloud().getIdentity();
      var key = window.ClassFlowDemoData.answerKeys[identity.room + ":" + String(qid)];
      var stats = api.summarize(rows, key);
      var body = '<p>有效答卷 ' + stats.total + ' 份 · 忽略 ' + stats.ignored + ' 条</p>' +
        '<p>正确率：' + (stats.accuracy === null ? "暂无正确答案或有效答卷，无法计算" : stats.accuracy.toFixed(2) + "%") + '</p>';
      if(!stats.total) body += '<p>暂无有效作答</p>';
      else body += '<div class="cf-stats">' + stats.counts.map(function(n,i){
        return '<span class="cf-stat">' + "ABCD"[i] + ' · ' + n + ' 份（' + stats.percentages[i].toFixed(2) + '%）</span>';
      }).join("") + '</div>';
      openModal("答题统计", body,
        '<button type="button" class="cf-btn" id="cfExportStats"' + (stats.total ? '' : ' disabled') + '>导出 CSV</button>' +
        '<button type="button" class="cf-btn ghost" data-cf-modal="liveBack">返回教师端</button>');
      byId("cfExportStats").onclick = function(){
        var url = URL.createObjectURL(new Blob([api.csv(qid, stats)], {type:"text/csv;charset=utf-8"}));
        var a = document.createElement("a"); a.href = url; a.download = "统计-" + String(qid).replace(/[^0-9]/g,"") + ".csv";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
      };
    }).catch(function(err){ toast(err.message, "warn"); });
  }
`);
replaceBetween('  function showImportSuccess(', '  function statsHtml()', `
  function showImportSuccess(added, json){
    state.modal.querySelector(".cf-modal-title").textContent = "导入完成";
    state.modal.querySelector(".cf-modal-body").innerHTML =
      '<p>已成功导入 ' + added + ' 行。数据保存在本地演示环境。</p>' +
      '<pre class="cf-json-preview">' + esc(json.slice(0,1200)) + '</pre>';
    state.modal.querySelector(".cf-modal-foot").innerHTML =
      '<button class="cf-btn" data-cf-modal="download">下载 JSON</button>' +
      '<button class="cf-btn ghost" data-cf-modal="roster">查看名单</button>' +
      '<button class="cf-btn ghost" data-cf-modal="close">关闭</button>';
  }
`);
// 保持原导入成功面板中的操作为离线语义。
s = s.replaceAll("上传到线上仓库", "离线归档")
  .replaceAll("用有写权限的 GitHub 令牌即可把", "离线归档仅保存于本浏览器，文件")
  .replaceAll("直接提交到 main 分支", "保存至本地");
fs.writeFileSync(path.join(out,"classflow.js"), s);
fs.writeFileSync(path.join(out,"style.css"), baseline("style.css"));
fs.mkdirSync(path.join(out,"vendor"),{recursive:true});
fs.writeFileSync(path.join(out,"vendor","xlsx.full.min.js"),baseline("vendor/xlsx.full.min.js"));
console.log("离线实现已生成");

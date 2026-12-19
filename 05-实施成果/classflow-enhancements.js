/* ClassFlow 名单校验与答题统计。浏览器和 Node 测试共用。 */
(function(root, factory){
  if(typeof module === "object" && module.exports) module.exports = factory();
  else root.ClassFlowEnhancements = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function(){
  "use strict";
  function text(v){ return String(v == null ? "" : v).trim(); }
  function validateRoster(rows, mapping, existing, rowNumbers){
    var seen = new Set((existing || []).map(function(s){ return text(s.学号); }).filter(Boolean));
    return rows.map(function(row, i){
      function field(k){ return mapping[k] === undefined ? "" : text(row[mapping[k]]); }
      var id = field("学号"), major = field("专业"), errors = [];
      if(!/^\d{8,12}$/.test(id)) errors.push("学号须为 8–12 位数字");
      if(id && seen.has(id)) errors.push("学号重复");
      if(!errors.length) seen.add(id);
      return {
        row: rowNumbers && rowNumbers[i] || i + (mapping.hasHeader ? 2 : 1),
        errors: errors,
        defaultMajor: !major,
        student: {学号:id, 姓名:field("姓名") || "（未填）", 专业:major || "未填写",
          状态:field("状态"), 备注:field("备注"), 序号:field("序号")}
      };
    });
  }
  function summarize(rows, answerIndex){
    var counts = [0,0,0,0], seen = new Set(), ignored = 0, total = 0;
    (rows || []).forEach(function(r){
      if(!r || !Number.isInteger(r.choice) || r.choice < 0 || r.choice > 3 ||
         (r.id != null && seen.has(String(r.id)))){ ignored++; return; }
      if(r.id != null) seen.add(String(r.id));
      counts[r.choice]++; total++;
    });
    var known = Number.isInteger(answerIndex) && answerIndex >= 0 && answerIndex < 4;
    return {counts:counts, total:total, ignored:ignored,
      percentages:counts.map(function(n){ return total ? n * 100 / total : 0; }),
      accuracy:known && total ? counts[answerIndex] * 100 / total : null};
  }
  function csv(qid, stats){
    var safeId = /^\d+$/.test(String(qid)) ? String(qid) : "";
    var lines = ["题号,选项,人数,占比,正确率"];
    stats.counts.forEach(function(n,i){
      lines.push([safeId, "ABCD"[i], n, stats.percentages[i].toFixed(2) + "%",
        stats.accuracy === null ? "" : stats.accuracy.toFixed(2) + "%"].join(","));
    });
    return "\uFEFF" + lines.join("\r\n");
  }
  return {validateRoster:validateRoster, summarize:summarize, csv:csv};
});

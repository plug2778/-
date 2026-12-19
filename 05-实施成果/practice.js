/* 独立离线练习，不保存个人信息。 */
const questions = [
  ["需求分析的主要产出是什么？",["需求说明书","部署日志"],0],
  ["哪项属于可度量的非功能需求？",["界面美观","500 行名单校验不超过 1 秒"],1],
  ["回归测试主要用于检查什么？",["已有功能是否受改动影响","是否增加了代码行数"],0]
];
let current = 0;
function render(){
  const [title,options,correct] = questions[current];
  document.getElementById("question").textContent = (current+1) + ". " + title;
  const box = document.getElementById("options"); box.replaceChildren();
  document.getElementById("feedback").textContent = "";
  options.forEach((label,i)=>{
    const b = document.createElement("button"); b.type = "button"; b.textContent = label;
    b.onclick = ()=>{ document.getElementById("feedback").textContent = i === correct ? "回答正确" : "回答错误，请再试一次"; };
    box.appendChild(b);
  });
}
document.getElementById("next").onclick = ()=>{current = (current+1)%questions.length; render();};
render();

// 防骗演练场 —— 前端交互（依赖 engine.js 的全局 PERSONAS / 函数）

let session = null;
let currentPersona = null;

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

function show(view) {
  ["homeView", "chatView", "reportView"].forEach((id) => {
    $(id).classList.toggle("hidden", id !== view);
  });
}

// ---------- 首页：人设卡片 ----------
function renderHome() {
  const grid = $("personaGrid");
  grid.innerHTML = "";
  PERSONAS.forEach((p) => {
    const card = el("button", "persona-card");
    card.style.setProperty("--accent", p.color);
    card.innerHTML =
      '<div class="persona-top"><span class="persona-name"></span>' +
      '<span class="persona-diff">' + "★".repeat(p.difficulty) + "☆".repeat(5 - p.difficulty) + "</span></div>" +
      '<div class="persona-role"></div>' +
      '<div class="persona-desc"></div>' +
      '<div class="persona-meta"><span></span><span class="persona-go">开始演练 →</span></div>';
    card.querySelector(".persona-name").textContent = p.name;
    card.querySelector(".persona-role").textContent = p.role;
    card.querySelector(".persona-desc").textContent = p.desc;
    card.querySelector(".persona-meta span").textContent = "常见程度：" + p.frequency;
    card.addEventListener("click", () => startDrill(p.id));
    grid.appendChild(card);
  });
  show("homeView");
}

// ---------- 演练 ----------
function startDrill(personaId) {
  currentPersona = getPersona(personaId);
  session = createSession(personaId);
  $("chatTitle").textContent = "正在与“" + currentPersona.name + "”对话";
  $("chatSubtitle").textContent = currentPersona.role + " · 模拟演练";
  $("chatLog").innerHTML = "";
  $("scoreNow").textContent = "得分 0";
  $("endBar").classList.add("hidden");
  $("inputBar").classList.remove("hidden");
  addScammerMsg(currentStep(session).text, currentStep(session).flags, true);
  renderChoices(currentStep(session));
  show("chatView");
  updateScore();
}

function addMsg(text, who) {
  const log = $("chatLog");
  const row = el("div", "msg " + who);
  const bubble = el("div", "bubble", text);
  row.appendChild(bubble);
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
  return row;
}

function addScammerMsg(text, flags, withFlag) {
  const row = addMsg(text, "scammer");
  if (withFlag === false) return;
  const tools = el("div", "msg-tools");
  const flagBtn = el("button", "flag-btn", "🚩 这条可疑，标记一下");
  flagBtn.addEventListener("click", () => {
    if (session.ended) return;
    const n = markSuspicious(session);
    flagBtn.disabled = true;
    flagBtn.textContent = n > 0 ? "✓ 已标记 " + n + " 个红旗（+" + n * 15 + " 分）" : "✓ 已标记（这条没有新红旗）";
    updateScore();
  });
  tools.appendChild(flagBtn);
  row.appendChild(tools);
}

function addUserMsg(text) {
  addMsg(text, "user");
}

function renderChoices(step) {
  const bar = $("choiceBar");
  bar.innerHTML = "";
  step.choices.forEach((c) => {
    const b = el("button", "choice " + c.kind, c.label);
    b.addEventListener("click", () => onUserReply(c.label, c.kind));
    bar.appendChild(b);
  });
}

function updateScore() {
  $("scoreNow").textContent = "得分 " + session.score + " · 已识破红旗 " + session.caught.size + " 个";
}

function advanceAfter(res) {
  if (res.ended) {
    finishDrill();
    return;
  }
  if (res.reply) addScammerMsg(res.reply, [], false);
  if (res.nextStep) addScammerMsg(res.nextStep.text, res.nextStep.flags, true);
  renderChoices(currentStep(session));
  updateScore();
}

function onUserReply(text, kind) {
  if (!session || session.ended) return;
  addUserMsg(text);
  $("choiceBar").innerHTML = "";
  const res = respond(session, text, kind);
  advanceAfter(res);
}

function onFreeText() {
  const input = $("freeInput");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  onUserReply(text, categorize(text));
}

function finishDrill() {
  $("inputBar").classList.add("hidden");
  $("endBar").classList.remove("hidden");
  const d = debrief(session);
  const banner = $("endBanner");
  if (d.ending === "scammed") {
    banner.className = "end-banner bad";
    banner.textContent = "⚠ 模拟结果：你上当了。在真实世界里，这一步钱就没了。看看复盘，下次别再中招。";
  } else if (d.ending === "reported") {
    banner.className = "end-banner good";
    banner.textContent = "✓ 你举报了对方。举报是最好的反击，骗子账号会被封掉，少一个人上当。";
  } else if (d.ending === "refused") {
    banner.className = "end-banner good";
    banner.textContent = "✓ 你在最后一步识破并拒绝了对方。骗子最怕的就是你不按他的剧本走。";
  } else {
    banner.className = "end-banner good";
    banner.textContent = "✓ 你挂断了。挂断是最简单、最有效的防骗动作。";
  }
  renderReport(d);
  show("reportView");
}

function renderReport(d) {
  $("reportRank").textContent = d.rank;
  $("reportScore").textContent = d.score + " 分";
  $("reportStats").textContent =
    "演练轮次 " + d.turns + " 轮 · 用时 " + d.durationSec + " 秒 · 红旗识破 " +
    d.caughtCount + "/" + d.totalFlags;

  const flagList = $("flagList");
  flagList.innerHTML = "";
  d.caughtList.forEach((f) => {
    flagList.appendChild(el("li", "flag caught", "✓ 已识破：" + f.label));
  });
  d.missedList.forEach((f) => {
    flagList.appendChild(el("li", "flag missed", "✗ 漏掉了：" + f.label));
  });

  const tacList = $("tacticList");
  tacList.innerHTML = "";
  d.tactics.forEach((t) => {
    const li = el("li");
    li.innerHTML = "<strong></strong><span class=\"tac-ex\"></span><span class=\"tac-tip\"></span>";
    li.querySelector("strong").textContent = t.name;
    li.querySelector(".tac-ex").textContent = "骗子原话：" + t.example;
    li.querySelector(".tac-tip").textContent = "识别要点：" + t.tip;
    tacList.appendChild(li);
  });

  const tipList = $("tipList");
  tipList.innerHTML = "";
  d.tips.forEach((t) => tipList.appendChild(el("li", "", t)));
}

// ---------- 绑定 ----------
document.addEventListener("DOMContentLoaded", () => {
  renderHome();
  $("sendBtn").addEventListener("click", onFreeText);
  $("freeInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") onFreeText();
  });
  $("hangupBtn").addEventListener("click", () => {
    if (!session || session.ended) return;
    addUserMsg("（你挂断了电话）");
    hangUp(session);
    finishDrill();
  });
  $("reportBtn").addEventListener("click", () => {
    if (!session || session.ended) return;
    addUserMsg("（你举报了对方）");
    reportScam(session);
    finishDrill();
  });
  $("againBtn").addEventListener("click", () => startDrill(currentPersona.id));
  $("homeBtn").addEventListener("click", renderHome);
});

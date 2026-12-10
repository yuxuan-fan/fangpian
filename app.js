// 呃唔到我 —— 前端交互（依赖 engine.js 的全局 PERSONAS / 函数）
// 视觉标准：聊天要像真实聊天软件（头像、时间、已读）；危险操作要有视觉警示；
// 证据卡片做得像真的，但明确标注模拟；复盘报告要有仪式感；手机上也要好看。

let session = null;
let currentPersona = null;
let hellMode = false;
let timerId = null;
let lastUserReceipt = null; // 最后一条用户消息的“已读”标记
let evidenceHintShown = false;

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const nowTime = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
};

// ---------- localStorage：只记“练过什么”（演练记录），不记打卡、不记榜 ----------
const RECORD_KEY = "fangpian_records";
const HINT_KEY = "fangpian_hints_seen";
function loadRecords() {
  try { return JSON.parse(localStorage.getItem(RECORD_KEY) || "[]"); } catch (e) { return []; }
}
function saveRecord(r) {
  const list = loadRecords();
  list.unshift(r);
  try { localStorage.setItem(RECORD_KEY, JSON.stringify(list.slice(0, 30))); } catch (e) {}
}
function playedPersonaIds() {
  return [...new Set(loadRecords().map((r) => r.personaId))];
}
function hintsSeen() {
  try { return localStorage.getItem(HINT_KEY) === "1"; } catch (e) { return false; }
}
function markHintsSeen() {
  try { localStorage.setItem(HINT_KEY, "1"); } catch (e) {}
}

// ---------- AI 模式设置（BYOK）：Key 只存在浏览器 localStorage，绝不发给我们的服务器 ----------
let aiWaiting = false;
let aiStarting = false;
const AI_KEY = "fangpian_ai_key";
const AI_BASE_KEY = "fangpian_ai_base";
const AI_MODEL_KEY = "fangpian_ai_model";
const AI_ENABLED_KEY = "fangpian_ai_enabled";
function getAiSettings() {
  let key = "", baseUrl = "", model = "", enabled = false;
  try {
    key = localStorage.getItem(AI_KEY) || "";
    baseUrl = localStorage.getItem(AI_BASE_KEY) || "";
    model = localStorage.getItem(AI_MODEL_KEY) || "";
    enabled = localStorage.getItem(AI_ENABLED_KEY) === "1";
  } catch (e) {}
  return {
    enabled,
    baseUrl: baseUrl || AI_DEFAULTS.baseUrl,
    model: model || AI_DEFAULTS.model,
    apiKey: key,
    hasKey: key.length > 0,
  };
}
// 只有开了开关且填了 Key 才会真的启用 AI；否则返回 null（走剧本模式）
function buildAiSessionOpts() {
  const s = getAiSettings();
  if (!s.enabled || !s.hasKey) return null;
  try {
    return { enabled: true, client: createLlmClient({ baseUrl: s.baseUrl, apiKey: s.apiKey, model: s.model }) };
  } catch (e) {
    return null;
  }
}
function maskedKey(key) {
  return key.length <= 4 ? "****" : "····" + key.slice(-4);
}
function renderAiSettings() {
  const s = getAiSettings();
  $("aiToggle").checked = s.enabled;
  $("aiSettings").classList.toggle("hidden", !s.enabled);
  if (!$("aiBaseUrl").value) $("aiBaseUrl").value = s.baseUrl;
  if (!$("aiModel").value) $("aiModel").value = s.model;
  $("aiKey").value = "";
  $("aiKey").placeholder = s.hasKey ? "已保存 " + maskedKey(s.apiKey) + "（留空不改）" : "粘贴你的 Key（只存在你的浏览器里）";
  const st = $("aiStatus");
  if (!s.enabled) {
    st.textContent = "AI 模式未开启：现在玩的是剧本模式，骗子按写好的剧本演。";
  } else if (!s.hasKey) {
    st.textContent = "⚠ AI 模式已开启，但还没填 Key——演练会先用剧本模式，填了 Key 才能让 AI 骗你。";
  } else {
    st.textContent = "✓ AI 模式已开启，Key 已保存 " + maskedKey(s.apiKey) + "。";
  }
}

// 输入中提示：等 AI 回复时显示“对方正在输入…”
let typingRow = null;
function showTyping() {
  hideTyping();
  typingRow = el("div", "typing-row");
  typingRow.appendChild(el("span", "typing-dot", "●"));
  typingRow.appendChild(el("span", "typing-dot", "●"));
  typingRow.appendChild(el("span", "typing-dot", "●"));
  typingRow.appendChild(el("span", "typing-text", "对方正在输入…"));
  $("chatLog").appendChild(typingRow);
  $("chatLog").scrollTop = $("chatLog").scrollHeight;
}
function hideTyping() {
  if (typingRow) { typingRow.remove(); typingRow = null; }
}
function setInputDisabled(disabled) {
  $("freeInput").disabled = disabled;
  $("sendBtn").disabled = disabled;
}

function show(view) {
  ["homeView", "chatView", "reportView", "encyclopediaView", "recordsView"].forEach((id) => {
    $(id).classList.toggle("hidden", id !== view);
  });
  window.scrollTo(0, 0);
}

function clearTimer() {
  if (timerId) { clearInterval(timerId); timerId = null; }
}

// ---------- 首页 ----------
function renderHome() {
  clearTimer();
  const played = playedPersonaIds();
  const line = $("playedLine");
  if (played.length > 0) {
    const names = played.map((id) => getPersona(id).name).join("、");
    line.textContent = "你已经练过 " + played.length + " / " + PERSONAS.length + " 个人设：" + names;
  } else {
    line.textContent = "8 个人设，难度 2–5 星——抽之前不知道是谁，玩的就是新鲜刺激。";
  }
  $("hellToggle").checked = hellMode;
  renderAiSettings();
  show("homeView");
}

function drawRandom() {
  const id = randomPersonaId();
  startDrill(id, hellMode);
}

// ---------- 演练 ----------
async function startDrill(personaId, hell) {
  if (aiStarting) return;
  aiStarting = true;
  clearTimer();
  currentPersona = getPersona(personaId);
  session = createSession(personaId, { hell: !!hell, ai: buildAiSessionOpts() });
  evidenceHintShown = false;
  lastUserReceipt = null;
  $("chatTitle").textContent = "正在与“" + currentPersona.name + "”对话";
  $("chatSubtitle").textContent = currentPersona.role + (session.hell ? " · 😈 地狱模式" : "") + (session.aiActive ? " · ✨ AI 模式" : "") + " · 模拟演练";
  $("chatLog").innerHTML = "";
  $("scoreNow").textContent = "得分 0";
  $("endBar").classList.add("hidden");
  $("inputBar").classList.remove("hidden");
  setInputDisabled(false);
  // 新手提示：第一次演练才出现
  const hint = $("chatHint");
  if (!hintsSeen()) {
    hint.classList.remove("hidden");
  } else {
    hint.classList.add("hidden");
  }
  // AI 模式：第一条消息由大模型生成；失败则明确提示并切回剧本
  if (session.aiActive) {
    showTyping();
    const gen = await aiStageMessage(session, null, null);
    hideTyping();
    if (gen) {
      renderStepMessage(Object.assign({}, currentStep(session), {
        aiText: gen.text, aiFlags: gen.flags, aiGenerated: true,
      }));
    } else {
      addSystemMsg("⚠ AI 调用失败，已切回剧本模式（骗子照剧本演）。");
      renderStepMessage(currentStep(session));
    }
  } else {
    const s = getAiSettings();
    if (s.enabled && !s.hasKey) {
      addSystemMsg("💡 AI 模式已开启但未填 Key，本次演练使用剧本模式。去首页填 Key 即可让 AI 骗你。");
    }
    renderStepMessage(currentStep(session));
  }
  show("chatView");
  updateScore();
  aiStarting = false;
}

function addMsg(text, who) {
  const log = $("chatLog");
  const row = el("div", "msg " + who);
  const avatar = el("div", "avatar", who === "scammer" ? currentPersona.name[0] : "我");
  if (who === "scammer") avatar.style.background = currentPersona.color;
  const body = el("div", "msg-body");
  const bubble = el("div", "bubble", text);
  const meta = el("div", "msg-meta");
  meta.appendChild(el("span", "msg-time", nowTime()));
  if (who === "user") {
    lastUserReceipt = el("span", "read-receipt", "✓ 已发送");
    meta.appendChild(lastUserReceipt);
  }
  body.appendChild(bubble);
  body.appendChild(meta);
  row.appendChild(avatar);
  row.appendChild(body);
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
  return row;
}

function addSystemMsg(text) {
  const log = $("chatLog");
  const row = el("div", "msg system");
  row.appendChild(el("div", "sys-bubble", text));
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
}

// 骗子消息：气泡 + 危险警示 + 标记按钮 + 证据卡片；AI 生成的消息带“✦ AI 生成”标记
function addScammerMsg(text, step, withFlag, aiGenerated) {
  // 上一条用户消息标记为已读
  if (lastUserReceipt) { lastUserReceipt.textContent = "✓✓ 已读"; lastUserReceipt = null; }
  const row = addMsg(text, "scammer");
  if (aiGenerated) {
    row.querySelector(".msg-meta").appendChild(el("span", "ai-badge", "✦ AI 生成"));
  }
  // 危险操作视觉警示：索要验证码、转账、卡号、垫付时亮红灯
  if (/验证码|转账|卡号|垫付|充值|保证金|安全账户/.test(text)) {
    const warn = el("div", "danger-chip", "⚠ 危险信号：对方在索要钱或验证码");
    row.querySelector(".msg-body").appendChild(warn);
  }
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
  row.querySelector(".msg-body").appendChild(tools);
  // 证据卡片（真假混杂）：第一次出现时给一句提示
  if (step && step.evidence) {
    if (!evidenceHintShown) {
      evidenceHintShown = true;
      const tip = el("div", "inline-tip", "💡 收到“证据”了——先判断它是真的还是假的，再往下聊。");
      row.querySelector(".msg-body").appendChild(tip);
    }
    row.querySelector(".msg-body").appendChild(renderEvidence(step.evidence, "step-" + session.stepIndex));
  }
}

// 证据卡片：做得像真的（证件、截图、工牌的版式），但明确标注模拟；用户逐个判断真假
function renderEvidence(ev, key) {
  const card = el("div", "evidence ev-" + ev.type);
  const stamp = el("div", "ev-stamp", "模拟");
  const title = el("div", "ev-title", "📎 " + ev.title);
  const body = el("div", "ev-body");
  ev.lines.forEach((l) => body.appendChild(el("div", "ev-line", l)));
  const note = el("div", "ev-note", ev.note || "这是真的还是假的？先判断，再决定。");
  const judgeRow = el("div", "ev-judge");
  const btnReal = el("button", "btn ev-real", "✓ 这是真的");
  const btnFake = el("button", "btn ev-fake", "✗ 这是假的");
  const verdict = el("div", "ev-verdict hidden");
  const onJudge = (guessed) => {
    if (!session || session.ended) return;
    const res = judgeEvidence(session, key, ev, guessed);
    if (!res) return;
    btnReal.disabled = true;
    btnFake.disabled = true;
    verdict.classList.remove("hidden");
    verdict.classList.add(res.correct ? "good" : "bad");
    verdict.textContent = (res.correct ? "✓ 判断正确 " : "✗ 判断错误 ") +
      "(" + (res.delta >= 0 ? "+" : "") + res.delta + " 分）" + ev.verdict;
    updateScore();
  };
  btnReal.addEventListener("click", () => onJudge(true));
  btnFake.addEventListener("click", () => onJudge(false));
  judgeRow.appendChild(btnReal);
  judgeRow.appendChild(btnFake);
  card.appendChild(stamp);
  card.appendChild(title);
  card.appendChild(body);
  card.appendChild(note);
  card.appendChild(judgeRow);
  card.appendChild(verdict);
  return card;
}

// 注册陷阱表单：字段一步步越界；所有输入只在本地模拟，不发送、不保存
const FAKE_DATA = {
  nick: "演练用户", email: "demo@example.com", phone: "13800000000",
  idcard: "110101199001010000", bank: "6222000000000000", sms: "482913",
};
function renderFormCard(form) {
  const card = el("div", "form-card");
  card.appendChild(el("div", "form-title", "📝 " + form.title));
  card.appendChild(el("div", "form-intro", form.intro));
  card.appendChild(el("div", "form-privacy",
    "🔒 本地模拟：所有输入只在你自己的浏览器里，不会发送到任何服务器，演练结束即丢弃。请勿输入真实个人信息。"));
  card.appendChild(el("div", "form-hint",
    "💡 这张表越填越过分——看看你在哪一步喊停。该给的给，不该给的点“拒绝提供”。"));
  const fieldsBox = el("div", "form-fields");
  const resolved = {};
  const checkDone = () => {
    if (formResolved(session)) {
      doneBtn.disabled = false;
      doneBtn.textContent = "填完了，继续 →";
    }
  };
  form.fields.forEach((f) => {
    const row = el("div", "form-row");
    const label = el("label", "form-label", f.label + (f.ok ? "" : " ⚠"));
    const input = el("input", "form-input");
    input.type = "text";
    input.placeholder = f.placeholder + "（请勿输入真实信息）";
    input.maxLength = 40;
    const giveBtn = el("button", "btn form-give", "提供");
    const refuseBtn = el("button", "btn form-refuse", "拒绝提供");
    const verdict = el("div", "form-verdict hidden");
    const judge = (filled) => {
      if (resolved[f.id] || !session || session.ended) return;
      const res = judgeFormField(session, f.id, filled);
      if (!res) return;
      resolved[f.id] = true;
      input.disabled = true;
      giveBtn.disabled = true;
      refuseBtn.disabled = true;
      verdict.classList.remove("hidden");
      if (res.correct === true) {
        verdict.classList.add("good");
        verdict.textContent = "✓ 判断正确（" + (res.delta >= 0 ? "+" : "") + res.delta + " 分）" + f.why;
      } else if (res.correct === false) {
        verdict.classList.add("bad");
        verdict.textContent = "✗ 这项不该给（" + res.delta + " 分）" + f.why;
      } else {
        verdict.classList.add("neutral");
        verdict.textContent = "这项给了也没事（+0 分）" + f.why;
      }
      updateScore();
      checkDone();
    };
    giveBtn.addEventListener("click", () => judge(true));
    refuseBtn.addEventListener("click", () => judge(false));
    row.appendChild(label);
    row.appendChild(input);
    row.appendChild(giveBtn);
    row.appendChild(refuseBtn);
    row.appendChild(verdict);
    fieldsBox.appendChild(row);
  });
  card.appendChild(fieldsBox);
  const actions = el("div", "form-actions");
  const fakeBtn = el("button", "btn", "🎲 一键填入模拟数据");
  fakeBtn.addEventListener("click", () => {
    // 用假数据演示：全部填入并按“提供”判定（越界字段会扣分，这正是要教的）
    form.fields.forEach((f) => {
      if (resolved[f.id]) return;
      const res = judgeFormField(session, f.id, true);
      if (!res) return;
      resolved[f.id] = true;
    });
    card.querySelectorAll(".form-input").forEach((inp, i) => {
      inp.value = FAKE_DATA[form.fields[i].id] || "模拟数据";
      inp.disabled = true;
    });
    card.querySelectorAll(".form-give, .form-refuse").forEach((b) => { b.disabled = true; });
    card.querySelectorAll(".form-verdict").forEach((v, i) => {
      const f = form.fields[i];
      const r = session.formJudged[f.id];
      v.classList.remove("hidden");
      if (r.correct === true) { v.classList.add("good"); v.textContent = "✓ 判断正确（+" + r.delta + " 分）" + f.why; }
      else if (r.correct === false) { v.classList.add("bad"); v.textContent = "✗ 这项不该给（" + r.delta + " 分）" + f.why; }
      else { v.classList.add("neutral"); v.textContent = "这项给了也没事（+0 分）" + f.why; }
    });
    fakeBtn.disabled = true;
    updateScore();
    checkDone();
  });
  const stopBtn = el("button", "btn danger", "⛔ 这表我不填了");
  stopBtn.addEventListener("click", () => {
    refuseRemainingForm(session);
    card.querySelectorAll(".form-input, .form-give, .form-refuse, .form-actions button").forEach((b) => { b.disabled = true; });
    card.querySelectorAll(".form-verdict").forEach((v, i) => {
      const f = form.fields[i];
      const r = session.formJudged[f.id];
      if (!r) return;
      v.classList.remove("hidden");
      if (r.correct === true) { v.classList.add("good"); v.textContent = "✓ 拒绝得对（+" + r.delta + " 分）" + f.why; }
      else { v.classList.add("neutral"); v.textContent = "这项拒绝了也没事（+0 分）" + f.why; }
    });
    updateScore();
    checkDone();
  });
  const doneBtn = el("button", "btn primary", "填完了，继续 →");
  doneBtn.disabled = true;
  doneBtn.addEventListener("click", () => {
    if (!formResolved(session)) return;
    card.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    addScammerMsg(form.reaction, null, false);
    renderChoices(currentStep(session));
  });
  actions.appendChild(fakeBtn);
  actions.appendChild(stopBtn);
  actions.appendChild(doneBtn);
  card.appendChild(actions);
  return card;
}

// 倒计时：带视觉紧迫感；时间到了骗子换招
function startStepTimer(step) {
  clearTimer();
  const secs = effectiveTimer(step, session.hell);
  if (!secs) return;
  const bar = el("div", "timer-bar");
  const fill = el("div", "timer-fill");
  const label = el("div", "timer-label", "⏳ 对方在等你回复：" + secs + " 秒");
  bar.appendChild(fill);
  bar.appendChild(label);
  $("chatLog").appendChild(bar);
  $("chatLog").scrollTop = $("chatLog").scrollHeight;
  let left = secs;
  timerId = setInterval(() => {
    left--;
    if (left <= 0) {
      clearTimer();
      onTimeoutExpire();
      return;
    }
    label.textContent = "⏳ 对方在等你回复：" + left + " 秒";
    fill.style.width = (left / secs * 100) + "%";
  }, 1000);
}

function onTimeoutExpire() {
  if (!session || session.ended) return;
  addSystemMsg("⏰ 时间到！你犹豫太久了，对方换了个说法继续逼你（−5 分）");
  const res = onTimeout(session);
  updateScore();
  if (res.ended) { finishDrill(); return; }
  if (res.reply) addScammerMsg(res.reply, null, false);
  if (res.nextStep) {
    let step = res.nextStep;
    // AI 模式下，超时后的下一阶段也由 AI 生成（失败则用剧本）
    if (session.aiActive) {
      aiStageMessage(session, null, null).then((gen) => {
        if (!session || session.ended) return;
        if (gen) step = Object.assign({}, step, { aiText: gen.text, aiFlags: gen.flags, aiGenerated: true });
        renderStepMessage(step);
      });
      return;
    }
    renderStepMessage(step);
  } else renderChoices(currentStep(session));
}

// 渲染一步：剧情反转横幅 + 骗子消息 + 表单/倒计时 + 选项
// AI 模式下用大模型生成的话术（step.aiText），否则用剧本原文
function renderStepMessage(step) {
  if (step.twist) {
    const banner = el("div", "twist-banner", step.twist.banner);
    $("chatLog").appendChild(banner);
    $("chatSubtitle").textContent = step.twist.newRole + (session.hell ? " · 😈 地狱模式" : "") + (session.aiActive ? " · ✨ AI 模式" : "") + " · 模拟演练";
  }
  addScammerMsg(step.aiText || step.text, step, true, !!step.aiGenerated);
  if (step.form) {
    $("chatLog").appendChild(renderFormCard(step.form));
    $("chatLog").scrollTop = $("chatLog").scrollHeight;
    return; // 表单没解决完不出现选项
  }
  startStepTimer(step);
  renderChoices(step);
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
  // 最后一步加卧底选项：假装上当，套他的话
  if (step.finalAsk) {
    const b = el("button", "choice undercover", "🕵️ 假装上当，先套他的话");
    b.addEventListener("click", () => onUserReply("（你假装上当，顺着他的话往下套）", "undercover"));
    bar.appendChild(b);
  }
}

function updateScore() {
  $("scoreNow").textContent = "得分 " + session.score + " · 已识破红旗 " + session.caught.size + " 个";
}

function advanceAfter(res, bonusKey) {
  if (res.aiFellBack) {
    addSystemMsg("⚠ AI 调用失败，已切回剧本模式（骗子照剧本演）。");
  }
  if (res.ended) {
    finishDrill();
    return;
  }
  if (res.reply) addScammerMsg(res.reply, null, false, !!res.aiReply);
  if (res.bonusEvidence) {
    const log = $("chatLog");
    const tip = el("div", "inline-tip", "🕵️ 卧底成功！对方得意忘形，又发来一份“证据”——先判断真假。");
    log.appendChild(tip);
    log.appendChild(renderEvidence(res.bonusEvidence, bonusKey));
  }
  if (res.nextStep) renderStepMessage(res.nextStep);
  else renderChoices(currentStep(session));
  updateScore();
}

async function onUserReply(text, kind) {
  if (!session || session.ended || aiWaiting) return;
  clearTimer();
  addUserMsg(text);
  $("choiceBar").innerHTML = "";
  const bonusKey = "bonus-" + session.stepIndex;
  let res;
  if (session.aiActive) {
    // AI 模式：等大模型回话，期间锁住输入、显示“对方正在输入…”
    aiWaiting = true;
    setInputDisabled(true);
    showTyping();
    try {
      res = await respondAi(session, text, kind);
    } finally {
      hideTyping();
      aiWaiting = false;
      setInputDisabled(false);
    }
  } else {
    res = respond(session, text, kind);
  }
  advanceAfter(res, bonusKey);
}

function onFreeText() {
  const input = $("freeInput");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  onUserReply(text, categorize(text));
}

function finishDrill() {
  clearTimer();
  markHintsSeen();
  $("inputBar").classList.add("hidden");
  $("endBar").classList.remove("hidden");
  const d = debrief(session);
  saveRecord({
    personaId: d.personaId,
    personaName: d.personaName,
    hell: d.hell,
    ending: d.ending,
    rank: d.rank,
    score: d.score,
    date: new Date().toISOString().slice(0, 10),
  });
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

const ENDING_LABEL = { hangup: "挂断", reported: "举报", refused: "识破拒绝", scammed: "上当了" };

function renderReport(d) {
  const card = $("reportCard");
  card.className = "report-card rank-" + d.level + (d.ending === "scammed" ? " rank-scammed" : "");
  $("reportRank").textContent = (d.hell ? "😈 地狱模式 · " : "") + d.rank;
  $("reportScore").textContent = d.score + " 分";
  let stats = "演练轮次 " + d.turns + " 轮 · 用时 " + d.durationSec + " 秒 · 红旗识破 " +
    d.caughtCount + "/" + d.totalFlags;
  if (d.timeouts > 0) stats += " · 超时 " + d.timeouts + " 次";
  if (d.undercoverCount > 0) stats += " · 卧底 " + d.undercoverCount + " 次";
  if (d.aiMessages > 0) stats += " · ✨ AI 模式：" + d.aiMessages + " 条骗子消息由 AI 生成";
  $("reportStats").textContent = stats;
  $("reportPlayed").textContent = "你已经练过 " + playedPersonaIds().length + " / " + PERSONAS.length + " 个人设";

  const flagList = $("flagList");
  flagList.innerHTML = "";
  d.caughtList.forEach((f) => {
    flagList.appendChild(el("li", "flag caught", "✓ 已识破：" + f.label));
  });
  d.missedList.forEach((f) => {
    flagList.appendChild(el("li", "flag missed", "✗ 漏掉了：" + f.label));
  });

  // 证据鉴定结果
  const evList = $("evidenceList");
  evList.innerHTML = "";
  if (d.evidenceResults.length === 0) {
    evList.appendChild(el("li", "", "这次演练没有收到需要鉴别的证据。"));
  }
  d.evidenceResults.forEach((r) => {
    const li = el("li", r.correct ? "ev-result good" : "ev-result bad",
      (r.correct ? "✓ 判断正确" : "✗ 判断错误") + "：" + r.title +
      "——它是" + (r.real ? "真的" : "假的") + "，你猜的是" + (r.guessed ? "真的" : "假的") + "。" + r.verdict);
    evList.appendChild(li);
  });

  // 注册陷阱复盘：过度索取个人信息本身就是红旗
  const formList = $("formList");
  formList.innerHTML = "";
  if (d.formResults.length === 0) {
    formList.appendChild(el("li", "", "这次演练没有遇到注册表单。"));
  } else {
    formList.appendChild(el("li", "form-lesson",
      "记住：过度索取个人信息本身就是红旗。昵称、邮箱这种给了也没事；手机号、身份证号、银行卡号、验证码，陌生平台一律不要给。"));
    d.formResults.forEach((r) => {
      const li = el("li", r.correct === true ? "form-item good" : (r.correct === false ? "form-item bad" : "form-item neutral"),
        (r.ok ? "合理字段" : "越界字段") + "「" + r.label + "」：" +
        (r.filled ? "你给了" : "你拒绝了") + "（" + (r.delta >= 0 ? "+" : "") + r.delta + " 分）" + r.why);
      formList.appendChild(li);
    });
  }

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

// ---------- 红旗百科 ----------
function renderEncyclopedia() {
  const list = $("encyList");
  list.innerHTML = "";
  buildEncyclopedia().forEach((cat) => {
    const box = el("div", "ency-cat");
    box.appendChild(el("h3", "", cat.category + "（" + cat.flags.length + " 条）"));
    const ul = el("ul", "ency-flags");
    cat.flags.forEach((f) => {
      const li = el("li", "", f.label);
      li.appendChild(el("span", "ency-personas", "出现在：" + f.personas.join("、")));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    list.appendChild(box);
  });
  show("encyclopediaView");
}

// ---------- 演练记录 ----------
function renderRecords() {
  const list = $("recordsList");
  list.innerHTML = "";
  const records = loadRecords();
  if (records.length === 0) {
    list.appendChild(el("p", "page-sub", "你还没有练过。点“随机抽一个骗子”开始第一次演练吧。"));
  }
  records.forEach((r) => {
    const item = el("div", "record-item");
    item.appendChild(el("span", "record-name", r.personaName + (r.hell ? " 😈地狱" : "")));
    item.appendChild(el("span", "record-meta", r.date + " · " + (ENDING_LABEL[r.ending] || r.ending) + " · " + r.rank + " · " + r.score + " 分"));
    list.appendChild(item);
  });
  show("recordsView");
}

// ---------- 绑定 ----------
document.addEventListener("DOMContentLoaded", () => {
  renderHome();
  $("drawBtn").addEventListener("click", drawRandom);
  $("hellToggle").addEventListener("change", (e) => { hellMode = e.target.checked; });
  // AI 模式设置：开关、保存、清除 Key（Key 只存在 localStorage，页面不显示明文）
  $("aiToggle").addEventListener("change", (e) => {
    try { localStorage.setItem(AI_ENABLED_KEY, e.target.checked ? "1" : "0"); } catch (err) {}
    renderAiSettings();
  });
  $("aiSaveBtn").addEventListener("click", () => {
    const base = $("aiBaseUrl").value.trim();
    const model = $("aiModel").value.trim();
    const key = $("aiKey").value.trim();
    try {
      if (base) localStorage.setItem(AI_BASE_KEY, base);
      if (model) localStorage.setItem(AI_MODEL_KEY, model);
      if (key) localStorage.setItem(AI_KEY, key);
    } catch (e) {}
    $("aiKey").value = "";
    renderAiSettings();
    const s = getAiSettings();
    $("aiStatus").textContent = "✓ 设置已保存。" +
      (s.hasKey ? " Key 已保存 " + maskedKey(s.apiKey) + "，下次演练就是 AI 在骗你了。" : "还没填 Key，填了才能让 AI 骗你。");
  });
  $("aiClearKeyBtn").addEventListener("click", () => {
    try { localStorage.removeItem(AI_KEY); } catch (e) {}
    renderAiSettings();
  });
  $("encyBtn").addEventListener("click", renderEncyclopedia);
  $("encyBack").addEventListener("click", renderHome);
  $("recordsHomeBtn").addEventListener("click", renderRecords);
  $("recordsBack").addEventListener("click", renderHome);
  $("recordsBtn").addEventListener("click", renderRecords);
  $("hintClose").addEventListener("click", () => {
    $("chatHint").classList.add("hidden");
    markHintsSeen();
  });
  $("sendBtn").addEventListener("click", onFreeText);
  $("freeInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") onFreeText();
  });
  $("hangupBtn").addEventListener("click", () => {
    if (!session || session.ended) return;
    clearTimer();
    addUserMsg("（你挂断了电话）");
    hangUp(session);
    finishDrill();
  });
  $("reportBtn").addEventListener("click", () => {
    if (!session || session.ended) return;
    clearTimer();
    addUserMsg("（你举报了对方）");
    reportScam(session);
    finishDrill();
  });
  $("againBtn").addEventListener("click", drawRandom);
  $("homeBtn").addEventListener("click", renderHome);
  $("toReportBtn").addEventListener("click", () => show("reportView"));
});

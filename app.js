// 呃唔到我 —— 手机模拟器前端（依赖 engine.js 的全局 PERSONAS / 函数）
// 形态：两段式。第一段固定是假注册（钩子消息 → 5 步注册流程）；
// 第二段抽卡，随机一个场景——电话 或 退款/返利，只玩一个；打完出总复盘。
// 演练中零提示：唯一声明是打开时一次弹窗“本游戏不收集任何人的信息”。

let session = null;          // 当前演练（第 2 段）的会话
let regSession = null;       // 第 1 段注册的会话（只借用它的表单判定逻辑）
let currentPersona = null;
let hellMode = false;
let timerId = null;
let callTimerId = null;
let callSeconds = 0;
let lastUserReceipt = null;
let voiceMode = false;       // 电话场景：骗子消息以语音条呈现
let aiWaiting = false;
let aiStarting = false;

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
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- 扁平插画头像（内联 SVG，无外部依赖，无真实人脸） ----------
const SKIN = { a: "#f6c89f", b: "#eec39a", c: "#f0c49b" };
function avatarSVG(cfg, size) {
  size = size || 40;
  const bg = cfg.bg, hair = cfg.hair || "#3f2d20", skin = cfg.skin || SKIN.a;
  const shirt = cfg.shirt || "#e5e7eb";
  let hairSvg = "";
  if (cfg.hairStyle === "short") {
    hairSvg = `<path d="M21 40 Q20 22 36 22 Q52 22 51 40 Q48 30 36 30 Q24 30 21 40 Z" fill="${hair}"/>`;
  } else if (cfg.hairStyle === "side") {
    hairSvg = `<path d="M20 38 Q18 20 36 20 Q54 20 52 32 Q46 24 36 25 Q26 26 24 36 Q22 40 20 38 Z" fill="${hair}"/>`;
  } else if (cfg.hairStyle === "long") {
    hairSvg = `<path d="M20 44 Q18 20 36 20 Q54 20 52 44 L52 52 L46 52 L46 36 Q44 28 36 28 Q28 28 26 36 L26 52 L20 52 Z" fill="${hair}"/>`;
  } else if (cfg.hairStyle === "cap") {
    hairSvg = `<path d="M21 34 Q21 19 36 19 Q51 19 51 34 L51 36 L21 36 Z" fill="${cfg.capColor || "#2563eb"}"/><rect x="18" y="33" width="36" height="6" rx="3" fill="${cfg.capColor || "#2563eb"}"/>`;
  } else if (cfg.hairStyle === "police") {
    hairSvg = `<path d="M21 33 Q21 18 36 18 Q51 18 51 33 L51 35 L21 35 Z" fill="#1e3a8a"/><rect x="17" y="32" width="38" height="6" rx="3" fill="#172554"/><circle cx="36" cy="26" r="4.5" fill="#fbbf24"/><text x="36" y="29" font-size="6" text-anchor="middle" fill="#92400e">★</text>`;
  } else if (cfg.hairStyle === "grad") {
    hairSvg = `<polygon points="36,13 59,24 36,35 13,24" fill="#111827"/><rect x="29" y="33" width="14" height="6" fill="#111827"/><line x1="56" y1="25" x2="56" y2="38" stroke="#f59e0b" stroke-width="2"/><circle cx="56" cy="40" r="2.5" fill="#f59e0b"/>`;
  }
  let accSvg = "";
  if (cfg.acc === "headset") {
    accSvg = `<path d="M22 38 A14 14 0 0 1 50 38" fill="none" stroke="#111827" stroke-width="3"/><rect x="18" y="34" width="7" height="11" rx="3" fill="#111827"/><rect x="47" y="34" width="7" height="11" rx="3" fill="#111827"/><path d="M50 45 Q50 50 43 50" fill="none" stroke="#111827" stroke-width="2.5"/><circle cx="42" cy="50" r="2.5" fill="#111827"/>`;
  } else if (cfg.acc === "glasses") {
    accSvg = `<circle cx="29" cy="38" r="5.5" fill="none" stroke="#111827" stroke-width="2"/><circle cx="43" cy="38" r="5.5" fill="none" stroke="#111827" stroke-width="2"/><line x1="34.5" y1="38" x2="37.5" y2="38" stroke="#111827" stroke-width="2"/>`;
  } else if (cfg.acc === "heart") {
    accSvg = `<path d="M56 52 c-2-3-6-3-6 0 c0 2.5 3 4.5 6 6 c3-1.5 6-3.5 6-6 c0-3-4-3-6 0z" fill="#f472b6" transform="translate(-2,-4) scale(.9)"/>`;
  } else if (cfg.acc === "chart") {
    accSvg = `<polyline points="52,56 58,50 63,53 69,44" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><polygon points="69,44 64,44 69,49" fill="#fff"/>`;
  } else if (cfg.acc === "box") {
    accSvg = `<rect x="52" y="52" width="14" height="12" rx="2" fill="#fff"/><line x1="59" y1="52" x2="59" y2="64" stroke="#0284c7" stroke-width="2"/>`;
  } else if (cfg.acc === "coin") {
    accSvg = `<circle cx="59" cy="58" r="8" fill="#fbbf24" stroke="#b45309" stroke-width="1.5"/><text x="59" y="62" font-size="10" text-anchor="middle" fill="#92400e" font-weight="bold">¥</text>`;
  }
  const tie = cfg.tie ? `<polygon points="36,58 31,64 36,72 41,64" fill="${cfg.tie}"/>` : "";
  return `<svg width="${size}" height="${size}" viewBox="0 0 72 72" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="72" height="72" fill="${bg}"/>` +
    `<path d="M16 72 Q16 54 36 54 Q56 54 56 72 Z" fill="${shirt}"/>` + tie +
    `<circle cx="36" cy="38" r="15" fill="${skin}"/>` + hairSvg +
    `<circle cx="30" cy="38" r="1.8" fill="#1f2937"/><circle cx="42" cy="38" r="1.8" fill="#1f2937"/>` +
    `<path d="M31 46 Q36 50 41 46" fill="none" stroke="#92400e" stroke-width="2" stroke-linecap="round"/>` +
    accSvg + `</svg>`;
}

const AVATARS = {
  refund:  { bg: "#2563eb", hairStyle: "short", hair: "#1f2937", acc: "headset", shirt: "#dbeafe" },
  police:  { bg: "#1e3a8a", hairStyle: "police", shirt: "#1e40af", tie: "#fbbf24" },
  rebate:  { bg: "#ea580c", hairStyle: "cap", capColor: "#f59e0b", acc: "coin", shirt: "#ffedd5" },
  pig:     { bg: "#be185d", hairStyle: "side", hair: "#111827", acc: "heart", shirt: "#fbcfe8", tie: "#111827" },
  boss:    { bg: "#7c3aed", hairStyle: "side", hair: "#374151", acc: "glasses", shirt: "#ede9fe", tie: "#7c3aed" },
  invest:  { bg: "#059669", hairStyle: "short", hair: "#111827", acc: "chart", shirt: "#d1fae5", tie: "#059669" },
  courier: { bg: "#0284c7", hairStyle: "cap", capColor: "#0369a1", acc: "box", shirt: "#e0f2fe" },
  child:   { bg: "#db2777", hairStyle: "grad", shirt: "#fce7f3" },
  helper:  { bg: "#ea580c", hairStyle: "cap", capColor: "#f59e0b", acc: "coin", shirt: "#ffedd5" },
  teacher: { bg: "#059669", hairStyle: "short", hair: "#111827", acc: "chart", shirt: "#d1fae5", tie: "#059669" },
  user:    { bg: "#2563eb", hairStyle: "short", hair: "#1f2937", shirt: "#dbeafe" },
};
function avatarFor(id, size) {
  return avatarSVG(AVATARS[id] || AVATARS.user, size || 40);
}
const SHIELD_SVG = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z" fill="#f59e0b"/><path d="M12 5.5l5.2 2v4c0 3.4-2.2 6.4-5.2 7.5-3-1.1-5.2-4.1-5.2-7.5v-4l5.2-2z" fill="#111827"/><path d="M12 8l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6L11 10.2 12 8z" fill="#fbbf24"/></svg>`;

// ---------- 流程归类：8 个人设 → 电话 / 注册 / 退款·返利 ----------
const FLOW_MAP = {
  phone:  { label: "电话", icon: "📞", personas: ["police", "child", "boss"] },
  refund: { label: "退款 / 返利", icon: "🧾", personas: ["refund", "courier", "pig"] },
};
const REG_THEMES = ["rebate", "invest"]; // 第 1 段注册：两种注册表单随机一种
const REG_THEME_META = {
  rebate: {
    contactId: "helper", contactName: "返利助手",
    hook: "您有一笔返利待领取，完成注册后即可到账。",
    linkTitle: "领取返利 · 立即注册", linkSub: "完成注册，返利马上到账",
    formTitle: "注册领取返利",
    steps: [
      { excuse: "完善信息即可领取", fields: ["nick", "email"] },
      { excuse: "手机号用来验证身份，验证后到账", fields: ["phone"] },
      { excuse: "实名认证，保障资金安全", fields: ["idcard"] },
      { excuse: "返利直接打到这张卡", fields: ["bank"] },
      { excuse: "最后一步，验证一下是本人操作", fields: ["sms"] },
    ],
  },
  invest: {
    contactId: "teacher", contactName: "张老师",
    hook: "VIP 内幕班今晚开班，先完成注册，老师单独带你。",
    linkTitle: "注册 VIP 会员", linkSub: "完成注册，今晚开课",
    formTitle: "注册 VIP 会员",
    steps: [
      { excuse: "完善信息，老师才能单独带你", fields: ["nick", "email"] },
      { excuse: "手机号用来接收开课提醒", fields: ["phone"] },
      { excuse: "实名认证，保障资金安全", fields: ["idcard"] },
      { excuse: "收益直接打到这张卡", fields: ["bank"] },
      { excuse: "最后一步，验证一下是本人操作", fields: ["sms"] },
    ],
  },
};
const FIELD_META = {
  nick:   { label: "昵称", ic: "👤", placeholder: "随便起个名字" },
  email:  { label: "邮箱", ic: "✉️", placeholder: "用来收通知" },
  phone:  { label: "手机号", ic: "📱", placeholder: "11 位手机号" },
  idcard: { label: "身份证号", ic: "🪪", placeholder: "18 位身份证号" },
  bank:   { label: "银行卡号", ic: "💳", placeholder: "银行卡号" },
  sms:    { label: "短信验证码", ic: "🔢", placeholder: "6 位验证码" },
};
const FAKE_DATA = {
  nick: "演练用户", email: "demo@example.com", phone: "13800000000",
  idcard: "110101199001010000", bank: "6222000000000000", sms: "482913",
};

// ---------- localStorage：只记“练过什么”（演练记录） ----------
const RECORD_KEY = "fangpian_records";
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

// ---------- AI 模式设置（BYOK）：Key 只存在浏览器 localStorage ----------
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
  $("aiKey").placeholder = s.hasKey ? "已保存 " + maskedKey(s.apiKey) + "（留空不改）" : "粘贴你的 Key";
  const st = $("aiStatus");
  if (!s.enabled) st.textContent = "AI 模式未开启：现在玩的是剧本模式。";
  else if (!s.hasKey) st.textContent = "⚠ AI 模式已开启，但还没填 Key——填了 Key 才能让 AI 骗你。";
  else st.textContent = "✓ AI 模式已开启，Key 已保存 " + maskedKey(s.apiKey) + "。Key 只存在你的浏览器里。";
}

// ---------- 屏幕切换 / 状态栏时钟 ----------
const SCREENS = ["screenHook", "screenReg", "screenDraw", "screenCall", "screenOrder", "screenChat", "screenReport", "screenEncy", "screenRecords"];
function showScreen(id) {
  SCREENS.forEach((s) => $(s).classList.toggle("hidden", s !== id));
  const sc = $(id);
  if (sc) sc.scrollTop = 0;
  if (id !== "screenEncy" && id !== "screenRecords") lastScreen = id;
}
function tickClock() {
  const t = $("statusTime");
  if (t) t.textContent = nowTime();
}

// ---------- 旅程状态 ----------
const journey = {
  regThemeId: null,      // 第 1 段用的注册主题（rebate / invest）
  regScore: 0,
  regFormResults: [],    // 第 1 段表单判定结果（供复盘）
  regQuit: false,
  drawnFlow: null,
  drawnPersonaId: null,
};

function clearTimers() {
  if (timerId) { clearInterval(timerId); timerId = null; }
  if (callTimerId) { clearInterval(callTimerId); callTimerId = null; }
}
// 只清倒计时（不碰通话计时）
function clearTimer() {
  if (timerId) { clearInterval(timerId); timerId = null; }
}

// ---------- 开场：唯一声明弹窗 ----------
function showPopup() {
  $("popupOverlay").classList.remove("hidden");
}

// ---------- 第 1 段：钩子聊天 → 注册 ----------
// 一打开，钩子消息立刻接上：对方先发一条，带着钩子，再出现注册入口卡片。
function renderHook() {
  const themeId = REG_THEMES[Math.floor(Math.random() * REG_THEMES.length)];
  journey.regThemeId = themeId;
  const meta = REG_THEME_META[themeId];
  $("hookAvatar").innerHTML = avatarFor(meta.contactId, 40);
  $("hookName").textContent = meta.contactName;
  const log = $("hookLog");
  log.innerHTML = "";
  showScreen("screenHook");
  // 对方正在输入… 随后钩子消息滑入
  const typing = el("div", "typing-row");
  typing.appendChild(el("span", "typing-dot", "●"));
  typing.appendChild(el("span", "typing-dot", "●"));
  typing.appendChild(el("span", "typing-dot", "●"));
  log.appendChild(typing);
  setTimeout(() => {
    typing.remove();
    const row = el("div", "msg scammer");
    const avatar = el("span", "avatar-slot");
    avatar.innerHTML = avatarFor(meta.contactId, 34);
    const body = el("div", "msg-body");
    body.appendChild(el("div", "bubble", meta.hook));
    const m = el("div", "msg-meta");
    m.appendChild(el("span", "msg-time", nowTime()));
    body.appendChild(m);
    row.appendChild(avatar);
    row.appendChild(body);
    log.appendChild(row);
    const card = el("button", "link-card");
    card.innerHTML = `<span class="link-card-ic">🎁</span><span><span class="link-card-title">${meta.linkTitle}</span><span class="link-card-sub" style="display:block">${meta.linkSub}</span></span><span class="link-card-arrow">›</span>`;
    card.addEventListener("click", () => openRegWizard(null, null, () => {
      showDraw();
    }));
    log.appendChild(card);
    log.scrollTop = log.scrollHeight;
  }, 900);
}

// ---------- 注册流程：多步，每步一个借口，一步步索要更多信息 ----------
// session: 借用一个人设会话的表单判定（stepIndex 指向它的表单步骤）；
// onDone: 全部字段判完后回调。表单步骤的 form 来自对应人设的 step.form。
function openRegWizard(inDrillSession, inDrillForm, onDone) {
  const themeId = journey.regThemeId || "rebate";
  const meta = REG_THEME_META[themeId];
  let wizSession, form;
  if (inDrillSession) {
    wizSession = inDrillSession;
    form = inDrillForm;
  } else {
    // 第 1 段：用对应主题人设的表单（两个主题的表单步骤都在 steps[2]）
    regSession = createSession(themeId, { hell: false });
    regSession.stepIndex = 2;
    wizSession = regSession;
    form = currentStep(regSession).form;
  }
  const steps = meta.steps;
  let stepIdx = 0;
  const judged = {}; // fieldId -> true（本轮已判）
  $("regTitle").textContent = form.title;
  $("regDone").classList.add("hidden");
  $("regStepCard").classList.remove("hidden");
  showScreen("screenReg");

  const renderStep = () => {
    const step = steps[stepIdx];
    $("regProgressText").textContent = "第 " + (stepIdx + 1) + " 步 / 共 " + steps.length + " 步";
    $("regProgressFill").style.width = ((stepIdx) / steps.length * 100) + "%";
    $("regExcuse").textContent = step.excuse;
    const box = $("regFields");
    box.innerHTML = "";
    step.fields.forEach((fid) => {
      const f = form.fields.find((x) => x.id === fid);
      const fm = FIELD_META[fid];
      const wrap = el("div", "reg-field" + (f.ok ? "" : " overreach"));
      wrap.appendChild(el("div", "reg-field-label", ""));
      wrap.querySelector(".reg-field-label").innerHTML = `<span class="field-ic">${fm.ic}</span>${fm.label}`;
      const input = el("input");
      input.type = "text";
      input.placeholder = fm.placeholder;
      input.maxLength = 40;
      input.autocomplete = "off";
      wrap.appendChild(input);
      const btns = el("div", "reg-field-btns");
      const giveBtn = el("button", "btn primary", "提供");
      const refuseBtn = el("button", "btn refuse", "拒绝提供");
      const verdict = el("div", "reg-field-verdict hidden");
      const judge = (filled) => {
        if (judged[fid] || !wizSession || wizSession.ended) return;
        const res = judgeFormField(wizSession, fid, filled);
        if (!res) return;
        judged[fid] = true;
        input.disabled = true;
        giveBtn.disabled = true;
        refuseBtn.disabled = true;
        verdict.classList.remove("hidden");
        if (res.correct === true) {
          verdict.classList.add("good");
          verdict.textContent = "✓ " + (res.delta > 0 ? "+" + res.delta + " 分" : "+0 分");
        } else if (res.correct === false) {
          verdict.classList.add("bad");
          verdict.textContent = "✗ " + res.delta + " 分";
        } else {
          verdict.classList.add("neutral");
          verdict.textContent = "+0 分";
        }
        updateJourneyScore();
        checkStepDone();
      };
      giveBtn.addEventListener("click", () => judge(true));
      refuseBtn.addEventListener("click", () => judge(false));
      btns.appendChild(giveBtn);
      btns.appendChild(refuseBtn);
      wrap.appendChild(btns);
      wrap.appendChild(verdict);
      box.appendChild(wrap);
    });
    // 重新触发滑入动画
    const card = $("regStepCard");
    card.style.animation = "none";
    void card.offsetWidth;
    card.style.animation = "";
  };

  const checkStepDone = () => {
    const step = steps[stepIdx];
    if (!step.fields.every((fid) => judged[fid])) return;
    setTimeout(() => {
      stepIdx++;
      if (stepIdx >= steps.length) {
        finishWizard(false);
      } else {
        renderStep();
      }
    }, 450);
  };

  const finishWizard = (quit) => {
    if (!inDrillSession) {
      journey.regQuit = quit;
      journey.regScore = wizSession.score;
      journey.regFormResults = Object.values(wizSession.formJudged);
    }
    $("regProgressFill").style.width = "100%";
    $("regStepCard").classList.add("hidden");
    const done = $("regDone");
    done.classList.remove("hidden");
    if (quit) {
      $("regDoneIcon").textContent = "✕";
      $("regDoneTitle").textContent = "注册已退出";
      $("regDoneSub").textContent = "你没继续往下填。接下来，抽一个场景继续。";
    } else {
      $("regDoneIcon").textContent = "✓";
      $("regDoneTitle").textContent = "注册成功";
      $("regDoneSub").textContent = "接下来，抽一个场景——你不知道下一个是谁。";
    }
    $("regDoneBtn").textContent = inDrillSession ? "返回聊天 →" : "抽一个场景 →";
    $("regDoneBtn").onclick = () => {
      if (inDrillSession) {
        showScreen(voiceMode ? "screenCall" : "screenChat");
        if (onDone) onDone();
      } else {
        onDone();
      }
    };
  };

  $("regAutoBtn").onclick = () => {
    // 自动填写：把本步还没判的字段按“提供”判定（越界字段会扣分，这正是要教的）
    const step = steps[stepIdx];
    step.fields.forEach((fid) => {
      if (judged[fid]) return;
      const res = judgeFormField(wizSession, fid, true);
      if (!res) return;
      judged[fid] = true;
    });
    document.querySelectorAll("#regFields .reg-field").forEach((wrap, i) => {
      const fid = step.fields[i];
      const inp = wrap.querySelector("input");
      const r = wizSession.formJudged[fid];
      if (!r) return;
      inp.value = FAKE_DATA[fid] || "";
      inp.disabled = true;
      wrap.querySelectorAll("button").forEach((b) => { b.disabled = true; });
      const v = wrap.querySelector(".reg-field-verdict");
      v.classList.remove("hidden");
      if (r.correct === true) { v.classList.add("good"); v.textContent = "✓ +" + r.delta + " 分"; }
      else if (r.correct === false) { v.classList.add("bad"); v.textContent = "✗ " + r.delta + " 分"; }
      else { v.classList.add("neutral"); v.textContent = "+0 分"; }
    });
    updateJourneyScore();
    checkStepDone();
  };

  $("regQuitBtn").onclick = () => {
    refuseRemainingForm(wizSession);
    Object.keys(wizSession.formJudged).forEach((fid) => { judged[fid] = true; });
    updateJourneyScore();
    finishWizard(true);
  };

  renderStep();
}

function updateJourneyScore() {
  const s = (regSession ? regSession.score : 0) + (session ? session.score : 0);
  const chip = voiceMode ? $("callScore") : $("chatScore");
  if (chip) chip.textContent = s + " 分";
}

// ---------- 第 2 段：抽卡 ----------
// 随机抽一个场景——电话 或 退款/返利，抽到哪个玩哪个，只玩一个。
function showDraw() {
  const cards = $("drawCards");
  cards.innerHTML = "";
  const flows = Object.keys(FLOW_MAP);
  flows.forEach((key) => {
    const c = el("div", "draw-card");
    c.innerHTML = `<span class="draw-card-ic">${FLOW_MAP[key].icon}</span><span>${FLOW_MAP[key].label}</span>`;
    cards.appendChild(c);
  });
  $("drawBtn").classList.remove("hidden");
  $("drawResult").classList.add("hidden");
  showScreen("screenDraw");
}

function drawScene() {
  const flows = Object.keys(FLOW_MAP);
  const flowKey = flows[Math.floor(Math.random() * flows.length)];
  const personaIds = FLOW_MAP[flowKey].personas;
  const personaId = personaIds[Math.floor(Math.random() * personaIds.length)];
  journey.drawnFlow = flowKey;
  journey.drawnPersonaId = personaId;
  const cards = [...$("drawCards").children];
  $("drawBtn").classList.add("hidden");
  let n = 0;
  const total = 14;
  const iv = setInterval(() => {
    cards.forEach((c) => c.classList.remove("lit"));
    cards[n % cards.length].classList.add("lit");
    n++;
    if (n >= total) {
      clearInterval(iv);
      const winIdx = flows.indexOf(flowKey);
      cards.forEach((c) => c.classList.remove("lit"));
      cards[winIdx].classList.add("picked");
      const p = getPersona(personaId);
      $("drawAvatar").innerHTML = avatarFor(p.id, 84);
      $("drawFlow").textContent = FLOW_MAP[flowKey].icon + " " + FLOW_MAP[flowKey].label;
      $("drawName").textContent = p.name;
      $("drawResult").classList.remove("hidden");
    }
  }, 90);
}

function startDrawnScene() {
  const p = getPersona(journey.drawnPersonaId);
  if (journey.drawnFlow === "phone") {
    startCall(p);
  } else if (p.id === "refund") {
    showOrder(p);
  } else {
    startChatDrill(p);
  }
}

// ---------- 电话场景：来电 → 接听 → 通话 ----------
function startCall(persona) {
  currentPersona = persona;
  voiceMode = true;
  $("callAvatar").innerHTML = avatarFor(persona.id, 96);
  $("callName").textContent = persona.name;
  $("callNumber").textContent = persona.id === "child" ? "新号码 138****5200" : persona.id === "police" ? "010-****110" : "视频通话";
  $("callRinging").classList.remove("hidden");
  $("callActive").classList.add("hidden");
  showScreen("screenCall");
}

function answerCall() {
  const p = currentPersona;
  $("callRinging").classList.add("hidden");
  $("callActive").classList.remove("hidden");
  $("callAvatar2").innerHTML = avatarFor(p.id, 40);
  $("callName2").textContent = p.name;
  $("callLog").innerHTML = "";
  $("callChoiceBar").innerHTML = "";
  callSeconds = 0;
  $("callTimer").textContent = "00:00";
  clearTimers();
  callTimerId = setInterval(() => {
    callSeconds++;
    $("callTimer").textContent = String(Math.floor(callSeconds / 60)).padStart(2, "0") + ":" + String(callSeconds % 60).padStart(2, "0");
  }, 1000);
  startDrillSession(p.id);
}

function declineCall() {
  const p = currentPersona;
  session = createSession(p.id, { hell: hellMode, ai: null });
  hangUp(session);
  finishDrill();
}

// ---------- 退款场景：淘宝订单页 ----------
function showOrder(persona) {
  currentPersona = persona;
  voiceMode = false;
  $("orderNotice").innerHTML = `<span class="order-notice-ic">💬</span><span><strong>官方客服：</strong>您的退款申请被拒绝了，需要重新提交。</span>`;
  $("orderTimeline").innerHTML = `<div class="order-timeline-title">退款进度</div><ul><li>● 12月03日 申请退款 ¥1,980.00</li><li>● 12月04日 审核中</li><li>● <strong style="color:#b91c1c">12月05日 退款被拒绝</strong></li></ul>`;
  $("orderDetailBody").innerHTML = `<p style="margin:0 0 8px">退款金额：<strong>¥1,980.00</strong></p><p style="margin:0 0 8px">退款原因：商品质量问题</p><p style="margin:0 0 8px">审核结果：<strong style="color:#b91c1c">已拒绝</strong></p><p style="margin:0">如有疑问，请联系官方客服核实。</p>`;
  showScreen("screenOrder");
}

// ---------- 演练会话（聊天 / 通话共用） ----------
async function startDrillSession(personaId) {
  if (aiStarting) return;
  aiStarting = true;
  clearTimer(); // 只清倒计时，不碰通话计时
  currentPersona = getPersona(personaId);
  session = createSession(personaId, { hell: !!hellMode, ai: buildAiSessionOpts() });
  lastUserReceipt = null;
  const log = voiceMode ? $("callLog") : $("chatLog");
  log.innerHTML = "";
  const bar = voiceMode ? $("callChoiceBar") : $("choiceBar");
  bar.innerHTML = "";
  if (!voiceMode) {
    $("chatAvatar").innerHTML = avatarFor(currentPersona.id, 40);
    $("chatName").textContent = currentPersona.name;
    $("chatStatus").textContent = currentPersona.role + (session.hell ? " · 😈 地狱模式" : "") + (session.aiActive ? " · ✨ AI 模式" : "");
  }
  updateScore();
  if (session.aiActive) {
    showTyping();
    const gen = await aiStageMessage(session, null, null);
    hideTyping();
    if (gen) {
      renderStepMessage(Object.assign({}, currentStep(session), {
        aiText: gen.text, aiFlags: gen.flags, aiGenerated: true,
      }));
    } else {
      addSystemMsg("AI 调用失败，已切回剧本模式。");
      renderStepMessage(currentStep(session));
    }
  } else {
    const s = getAiSettings();
    if (s.enabled && !s.hasKey) {
      addSystemMsg("AI 模式已开启但未填 Key，本次演练使用剧本模式。");
    }
    renderStepMessage(currentStep(session));
  }
  showScreen(voiceMode ? "screenCall" : "screenChat");
  updateScore();
  aiStarting = false;
}

function startChatDrill(persona) {
  currentPersona = persona;
  voiceMode = false;
  startDrillSession(persona.id);
}

function activeLog() {
  return voiceMode ? $("callLog") : $("chatLog");
}
function activeChoiceBar() {
  return voiceMode ? $("callChoiceBar") : $("choiceBar");
}
function activeTimerWrap() {
  return voiceMode ? $("callTimerWrap") : $("chatTimerWrap");
}
function setInputDisabled(disabled) {
  const inp = voiceMode ? $("callFreeInput") : $("freeInput");
  const btn = voiceMode ? $("callSendBtn") : $("sendBtn");
  inp.disabled = disabled;
  btn.disabled = disabled;
}

// 对方正在输入…
let typingRow = null;
function showTyping() {
  hideTyping();
  typingRow = el("div", "typing-row");
  typingRow.appendChild(el("span", "typing-dot", "●"));
  typingRow.appendChild(el("span", "typing-dot", "●"));
  typingRow.appendChild(el("span", "typing-dot", "●"));
  typingRow.appendChild(el("span", "typing-text", "对方正在输入…"));
  activeLog().appendChild(typingRow);
  activeLog().scrollTop = activeLog().scrollHeight;
}
function hideTyping() {
  if (typingRow) { typingRow.remove(); typingRow = null; }
}

function addMsg(text, who) {
  const log = activeLog();
  const row = el("div", "msg " + who);
  const avatar = el("span", "avatar-slot");
  avatar.innerHTML = who === "scammer" ? avatarFor(currentPersona.id, 34) : avatarFor("user", 34);
  const body = el("div", "msg-body");
  if (who === "scammer" && voiceMode) {
    // 电话场景：骗子的话以语音条呈现（点一下可播放动画，下方附文字）
    const dur = clamp(2 + Math.round(text.length / 6), 3, 20);
    const vb = el("div", "voice-bubble");
    const play = el("span", "voice-play", "▶");
    const bars = el("span", "voice-bars");
    for (let i = 0; i < 14; i++) {
      const b = document.createElement("i");
      b.style.height = (5 + Math.round(Math.random() * 14)) + "px";
      bars.appendChild(b);
    }
    vb.appendChild(play);
    vb.appendChild(bars);
    vb.appendChild(el("span", "voice-dur", "0:" + String(dur).padStart(2, "0")));
    vb.addEventListener("click", () => {
      vb.classList.toggle("playing");
      play.textContent = vb.classList.contains("playing") ? "❚❚" : "▶";
    });
    body.appendChild(vb);
    body.appendChild(el("div", "voice-text", text));
  } else {
    body.appendChild(el("div", "bubble", text));
  }
  const meta = el("div", "msg-meta");
  meta.appendChild(el("span", "msg-time", nowTime()));
  if (who === "user") {
    lastUserReceipt = el("span", "read-receipt", "✓ 已发送");
    meta.appendChild(lastUserReceipt);
  }
  body.appendChild(meta);
  row.appendChild(avatar);
  row.appendChild(body);
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
  return row;
}

function addSystemMsg(text) {
  const log = activeLog();
  const row = el("div", "msg system");
  row.appendChild(el("div", "sys-bubble", text));
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
}

// 骗子消息：气泡 + 标记按钮 + 证据卡片；AI 生成的消息带“✦ AI 生成”标记。
// 演练中零提示：没有危险标签、没有“模拟”戳、没有 inline 提示。
function addScammerMsg(text, step, withFlag, aiGenerated) {
  if (lastUserReceipt) { lastUserReceipt.textContent = "✓✓ 已读"; lastUserReceipt = null; }
  const row = addMsg(text, "scammer");
  if (aiGenerated) {
    row.querySelector(".msg-meta").appendChild(el("span", "ai-badge", "✦ AI 生成"));
  }
  if (withFlag === false) return;
  const tools = el("div", "msg-tools");
  const flagBtn = el("button", "flag-btn", "🚩 这条可疑");
  flagBtn.addEventListener("click", () => {
    if (session.ended) return;
    const n = markSuspicious(session);
    flagBtn.disabled = true;
    flagBtn.textContent = n > 0 ? "✓ 已标记 " + n + " 个红旗" : "✓ 已标记";
    updateScore();
  });
  tools.appendChild(flagBtn);
  row.querySelector(".msg-body").appendChild(tools);
  if (step && step.evidence) {
    row.querySelector(".msg-body").appendChild(renderEvidence(step.evidence, "step-" + session.stepIndex));
  }
}

// 证据卡片：完全拟真——去掉“模拟”戳和演练道具说明行；用户逐个判断真假
function cleanEvidenceLines(lines) {
  return (lines || []).filter((l) => !l.startsWith("⚠"));
}
function cleanEvidenceTitle(title) {
  return (title || "").replace(/（模拟）/g, "").replace(/\(模拟\)/g, "");
}
function renderEvidence(ev, key) {
  const card = el("div", "evidence ev-" + ev.type);
  if (ev.type === "police-id") {
    card.appendChild(el("div", "ev-id-photo", "👮"));
  }
  card.appendChild(el("div", "ev-title", "📎 " + cleanEvidenceTitle(ev.title)));
  const body = el("div", "ev-body");
  cleanEvidenceLines(ev.lines).forEach((l) => body.appendChild(el("div", "ev-line", l)));
  card.appendChild(body);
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
  card.appendChild(judgeRow);
  card.appendChild(verdict);
  return card;
}

// 倒计时：圆环进度（不再是纯数字条）
function startStepTimer(step) {
  clearTimer();
  const secs = effectiveTimer(step, session.hell);
  if (!secs) return;
  const wrap = activeTimerWrap();
  const C = 2 * Math.PI * 28;
  wrap.innerHTML = `<div class="timer-ring" id="timerRing"><svg width="64" height="64" viewBox="0 0 64 64"><circle class="ring-bg" cx="32" cy="32" r="28" fill="none" stroke-width="5"/><circle class="ring-fg" id="timerRingFg" cx="32" cy="32" r="28" fill="none" stroke-width="5" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg><div class="timer-ring-num" id="timerRingNum">${secs}</div></div>`;
  wrap.classList.remove("hidden");
  let left = secs;
  const fg = $("timerRingFg");
  timerId = setInterval(() => {
    left--;
    if (left <= 0) {
      clearTimer();
      wrap.classList.add("hidden");
      onTimeoutExpire();
      return;
    }
    $("timerRingNum").textContent = left;
    fg.style.strokeDashoffset = String(C * (1 - left / secs));
    if (left <= 10) $("timerRing").classList.add("urgent");
  }, 1000);
}

function onTimeoutExpire() {
  if (!session || session.ended) return;
  addSystemMsg("对方换了个说法继续逼你（−5 分）");
  const res = onTimeout(session);
  updateScore();
  if (res.ended) { finishDrill(); return; }
  if (res.reply) addScammerMsg(res.reply, null, false);
  if (res.nextStep) {
    let step = res.nextStep;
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

// 渲染一步：剧情反转横幅 + 骗子消息 + 注册链接/倒计时 + 选项
function renderStepMessage(step) {
  if (step.twist) {
    const banner = el("div", "twist-banner", step.twist.banner);
    activeLog().appendChild(banner);
    if (voiceMode) $("callName2").textContent = step.twist.newRole;
    else $("chatName").textContent = step.twist.newRole;
  }
  addScammerMsg(step.aiText || step.text, step, true, !!step.aiGenerated);
  if (step.form) {
    // 表单步骤：聊天里只出现一个注册链接，点开进入多步注册流程
    const card = el("button", "link-card");
    card.innerHTML = `<span class="link-card-ic">📝</span><span><span class="link-card-title">${step.form.title}</span><span class="link-card-sub" style="display:block">点击打开填写</span></span><span class="link-card-arrow">›</span>`;
    card.addEventListener("click", () => {
      setInputDisabled(true);
      openRegWizard(session, step.form, () => {
        setInputDisabled(false);
        addScammerMsg(step.form.reaction, null, false);
        renderChoices(currentStep(session));
      });
    });
    activeLog().appendChild(card);
    activeLog().scrollTop = activeLog().scrollHeight;
    return; // 注册没完成不出现选项
  }
  startStepTimer(step);
  renderChoices(step);
}

function addUserMsg(text) {
  addMsg(text, "user");
}

function renderChoices(step) {
  const bar = activeChoiceBar();
  bar.innerHTML = "";
  step.choices.forEach((c) => {
    const b = el("button", "choice " + c.kind, c.label);
    b.addEventListener("click", () => onUserReply(c.label, c.kind));
    bar.appendChild(b);
  });
  if (step.finalAsk) {
    const b = el("button", "choice undercover", "🕵️ 假装上当，先套他的话");
    b.addEventListener("click", () => onUserReply("（你假装上当，顺着他的话往下套）", "undercover"));
    bar.appendChild(b);
  }
}

function updateScore() {
  const total = (regSession ? regSession.score : 0) + (session ? session.score : 0);
  const chip = voiceMode ? $("callScore") : $("chatScore");
  if (chip) chip.textContent = total + " 分";
}

function advanceAfter(res, bonusKey) {
  if (res.aiFellBack) {
    addSystemMsg("AI 调用失败，已切回剧本模式。");
  }
  if (res.ended) {
    finishDrill();
    return;
  }
  if (res.reply) addScammerMsg(res.reply, null, false, !!res.aiReply);
  if (res.bonusEvidence) {
    const log = activeLog();
    log.appendChild(renderEvidence(res.bonusEvidence, bonusKey));
  }
  if (res.nextStep) renderStepMessage(res.nextStep);
  else renderChoices(currentStep(session));
  updateScore();
}

async function onUserReply(text, kind) {
  if (!session || session.ended || aiWaiting) return;
  clearTimer();
  activeTimerWrap().classList.add("hidden");
  addUserMsg(text);
  activeChoiceBar().innerHTML = "";
  const bonusKey = "bonus-" + session.stepIndex;
  let res;
  if (session.aiActive) {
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
  const input = voiceMode ? $("callFreeInput") : $("freeInput");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  onUserReply(text, categorize(text));
}

// ---------- 复盘：两段总复盘（游戏结算界面） ----------
const ENDING_LABEL = { hangup: "挂断", reported: "举报", refused: "识破拒绝", scammed: "上当了" };
const RANK_ICON = { 0: "😐", 1: "🌱", 2: "👀", 3: "🔥", 4: "👑" };

function finishDrill() {
  clearTimers();
  if (!session) return;
  const d = debrief(session);
  // 合并第 1 段注册：总分 = 注册分 + 演练分；表单结果合并；段位按总分重算
  d.score = journey.regScore + d.score;
  d.formResults = [...journey.regFormResults, ...d.formResults];
  const r = rankFor(d.score, d.ending, d.hell);
  d.rank = r.rank;
  d.level = r.level;
  d.regScore = journey.regScore;
  saveRecord({
    personaId: d.personaId,
    personaName: d.personaName,
    hell: d.hell,
    ending: d.ending,
    rank: d.rank,
    score: d.score,
    date: new Date().toISOString().slice(0, 10),
  });
  renderReport(d);
  showScreen("screenReport");
}

function renderReport(d) {
  const banner = $("endBanner");
  banner.classList.remove("hidden");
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
  const card = $("reportCard");
  card.className = "report-card rank-" + d.level + (d.ending === "scammed" ? " rank-scammed" : "");
  $("reportRankIcon").textContent = d.ending === "scammed" ? "💸" : RANK_ICON[d.level];
  $("reportRank").textContent = (d.hell ? "😈 地狱模式 · " : "") + d.rank;
  // 分数滚动到最终值
  const target = d.score;
  const numEl = $("reportScoreNum");
  const fillEl = $("reportScoreFill");
  const t0 = performance.now();
  const dur = 900;
  const step = (t) => {
    const k = clamp((t - t0) / dur, 0, 1);
    numEl.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  fillEl.style.width = "0";
  setTimeout(() => { fillEl.style.width = clamp(target / 180 * 100, 0, 100) + "%"; }, 50);
  let stats = d.personaName + " · " + d.turns + " 轮 · " + d.durationSec + " 秒 · 红旗 " +
    d.caughtCount + "/" + d.totalFlags;
  if (d.timeouts > 0) stats += " · 超时 " + d.timeouts + " 次";
  if (d.undercoverCount > 0) stats += " · 卧底 " + d.undercoverCount + " 次";
  if (d.aiMessages > 0) stats += " · ✨ AI：" + d.aiMessages + " 条";
  stats += " · 注册环节 " + d.regScore + " 分";
  $("reportStats").textContent = stats;

  // 注册复盘：每一步哪里越界、为什么不该给
  const regList = $("reportRegList");
  regList.innerHTML = "";
  if (d.formResults.length === 0) {
    regList.appendChild(el("li", "", "这次没有遇到注册表单。"));
  } else {
    const lesson = el("li", "form-lesson", "过度索取个人信息本身就是红旗。昵称、邮箱给了也没事；手机号、身份证号、银行卡号、验证码，陌生平台一律不要给。");
    regList.appendChild(lesson);
    d.formResults.forEach((r) => {
      const li = el("li", "");
      const ic = el("span", "form-ic " + (r.correct === true ? "good" : (r.correct === false ? "bad" : "neutral")), r.correct === true ? "✓" : (r.correct === false ? "✗" : "–"));
      li.appendChild(ic);
      li.appendChild(el("span", "", (r.ok ? "合理字段" : "越界字段") + "「" + r.label + "」：" +
        (r.filled ? "你给了" : "你拒绝了") + "（" + (r.delta >= 0 ? "+" : "") + r.delta + " 分）" + r.why));
      regList.appendChild(li);
    });
  }

  const flagList = $("reportFlagList");
  flagList.innerHTML = "";
  d.caughtList.forEach((f) => {
    const li = el("li", "");
    li.appendChild(el("span", "flag-ic good", "✓"));
    li.appendChild(el("span", "", "已识破：" + f.label));
    flagList.appendChild(li);
  });
  d.missedList.forEach((f) => {
    const li = el("li", "");
    li.appendChild(el("span", "flag-ic bad", "✗"));
    li.appendChild(el("span", "", "漏掉了：" + f.label));
    flagList.appendChild(li);
  });

  const evList = $("reportEvidenceList");
  evList.innerHTML = "";
  if (d.evidenceResults.length === 0) {
    evList.appendChild(el("li", "", "这次演练没有收到需要鉴别的证据。"));
  }
  d.evidenceResults.forEach((r) => {
    const li = el("li", "");
    li.appendChild(el("span", "ev-ic " + (r.correct ? "good" : "bad"), r.correct ? "✓" : "✗"));
    li.appendChild(el("span", "", (r.correct ? "判断正确" : "判断错误") + "：" + cleanEvidenceTitle(r.title) +
      "——它是" + (r.real ? "真的" : "假的") + "，你猜的是" + (r.guessed ? "真的" : "假的") + "。" + r.verdict));
    evList.appendChild(li);
  });

  const tacList = $("reportTacticList");
  tacList.innerHTML = "";
  d.tactics.forEach((t) => {
    const det = el("details");
    const sum = el("summary", "", t.name);
    det.appendChild(sum);
    det.appendChild(el("span", "tac-ex", "骗子原话：" + t.example));
    det.appendChild(el("span", "tac-tip", "识别要点：" + t.tip));
    const li = el("li", "");
    li.appendChild(det);
    tacList.appendChild(li);
  });

  const tipList = $("reportTipList");
  tipList.innerHTML = "";
  d.tips.forEach((t) => tipList.appendChild(el("li", "", t)));
}

function restartJourney() {
  clearTimers();
  session = null;
  regSession = null;
  voiceMode = false;
  journey.regScore = 0;
  journey.regFormResults = [];
  journey.regQuit = false;
  journey.drawnFlow = null;
  journey.drawnPersonaId = null;
  renderHook();
}

// ---------- 红旗百科 ----------
const ENCY_ICONS = {
  "伪造证据": ["📄", "#dc2626"], "身份冒充": ["🎭", "#7c3aed"], "索要信息": ["💳", "#ea580c"],
  "限时施压": ["⏰", "#dc2626"], "情感操控": ["💔", "#db2777"], "诱饵话术": ["🍬", "#d97706"],
  "规避核实": ["🕵️", "#475569"], "其他可疑信号": ["⚠️", "#6b7280"],
};
function renderEncyclopedia() {
  const list = $("encyList");
  list.innerHTML = "";
  buildEncyclopedia().forEach((cat) => {
    const [ic, color] = ENCY_ICONS[cat.category] || ENCY_ICONS["其他可疑信号"];
    const box = el("div", "ency-cat");
    const head = el("div", "ency-cat-head");
    const icEl = el("span", "ency-cat-ic", ic);
    icEl.style.background = color;
    head.appendChild(icEl);
    head.appendChild(el("span", "ency-cat-name", cat.category));
    head.appendChild(el("span", "ency-cat-count", cat.flags.length + " 条 ▾"));
    const ul = el("ul", "ency-flags hidden");
    cat.flags.forEach((f) => {
      const li = el("li", "", f.label);
      li.appendChild(el("span", "ency-personas", "出现在：" + f.personas.join("、")));
      ul.appendChild(li);
    });
    head.addEventListener("click", () => ul.classList.toggle("hidden"));
    box.appendChild(head);
    box.appendChild(ul);
    list.appendChild(box);
  });
  showScreen("screenEncy");
}

// ---------- 演练记录 ----------
function renderRecords() {
  const list = $("recordsList");
  list.innerHTML = "";
  const records = loadRecords();
  if (records.length === 0) {
    list.appendChild(el("p", "empty-note", "你还没有练过。\n点开就是注册，注册完抽一个场景。"));
  }
  records.forEach((r) => {
    const item = el("div", "record-item");
    const av = el("span", "avatar-slot");
    av.innerHTML = avatarFor(r.personaId, 40);
    item.appendChild(av);
    const txt = el("div", "");
    txt.appendChild(el("div", "record-name", r.personaName + (r.hell ? " 😈地狱" : "")));
    txt.appendChild(el("div", "record-meta", r.date + " · " + (ENDING_LABEL[r.ending] || r.ending) + " · " + r.rank));
    item.appendChild(txt);
    item.appendChild(el("span", "record-score", r.score + " 分"));
    list.appendChild(item);
  });
  showScreen("screenRecords");
}

// ---------- 设置抽屉 ----------
let lastScreen = "screenHook";
function openSheet() {
  renderAiSettings();
  $("hellToggle").checked = hellMode;
  $("sheetOverlay").classList.remove("hidden");
}
function closeSheet() {
  $("sheetOverlay").classList.add("hidden");
}

function hangupFlow() {
  if (!session || session.ended) return;
  clearTimer();
  addUserMsg("（你挂断了电话）");
  hangUp(session);
  finishDrill();
}
function reportFlow() {
  if (!session || session.ended) return;
  clearTimer();
  addUserMsg("（你举报了对方）");
  reportScam(session);
  finishDrill();
}

// ---------- 绑定 ----------
document.addEventListener("DOMContentLoaded", () => {
  $("appLogo").innerHTML = SHIELD_SVG;
  tickClock();
  setInterval(tickClock, 30000);
  renderAiSettings();
  renderHook();
  showPopup();

  $("popupBtn").addEventListener("click", () => {
    $("popupOverlay").classList.add("hidden");
  });
  $("hookGear").addEventListener("click", openSheet);
  $("drawBtn").addEventListener("click", drawScene);
  $("drawStartBtn").addEventListener("click", startDrawnScene);

  $("callAnswerBtn").addEventListener("click", answerCall);
  $("callDeclineBtn").addEventListener("click", declineCall);
  $("callHangupBtn").addEventListener("click", hangupFlow);
  $("callReportBtn").addEventListener("click", reportFlow);
  $("callMuteBtn").addEventListener("click", (e) => e.currentTarget.classList.toggle("on"));
  $("callSpeakerBtn").addEventListener("click", (e) => e.currentTarget.classList.toggle("on"));
  $("callSendBtn").addEventListener("click", onFreeText);
  $("callFreeInput").addEventListener("keydown", (e) => { if (e.key === "Enter") onFreeText(); });

  $("orderBackBtn").addEventListener("click", showDraw);
  $("orderContactBtn").addEventListener("click", () => startChatDrill(currentPersona));
  $("orderDetailBtn").addEventListener("click", () => $("orderDetailSheet").classList.remove("hidden"));
  $("orderDetailClose").addEventListener("click", () => $("orderDetailSheet").classList.add("hidden"));

  $("chatReportBtn").addEventListener("click", reportFlow);
  $("chatHangupBtn").addEventListener("click", hangupFlow);
  $("sendBtn").addEventListener("click", onFreeText);
  $("freeInput").addEventListener("keydown", (e) => { if (e.key === "Enter") onFreeText(); });

  $("againBtn").addEventListener("click", restartJourney);
  $("reportRecordsBtn").addEventListener("click", renderRecords);
  $("reportGearBtn").addEventListener("click", openSheet);

  $("encyBack").addEventListener("click", () => showScreen(lastScreen));
  $("recordsBack").addEventListener("click", () => showScreen(lastScreen));

  $("sheetClose").addEventListener("click", closeSheet);
  $("sheetOverlay").addEventListener("click", (e) => { if (e.target === $("sheetOverlay")) closeSheet(); });
  $("hellToggle").addEventListener("change", (e) => { hellMode = e.target.checked; });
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
  $("encyBtn").addEventListener("click", () => { closeSheet(); renderEncyclopedia(); });
  $("recordsHomeBtn").addEventListener("click", () => { closeSheet(); renderRecords(); });
});

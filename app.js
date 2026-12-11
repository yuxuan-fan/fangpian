// 呃唔到我 —— 手机模拟器前端（依赖 engine.js 的全局 PERSONAS / 函数）
// 形态：开场先是手机之外的假注册（6 步），弹窗点破后进手机模拟器；
// 手机内是一次完整的受骗经历（四天故事），主线任务是“反过来，让骗子栽了”；
// 注册不要分数、不要复盘，弹窗两行就是全部点破；故事结束只有一个简单结局画面。

let session = null;          // 当前演练（第 2 段）的会话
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
  leader:  { bg: "#7c3aed", hairStyle: "side", hair: "#374151", acc: "glasses", shirt: "#f5f3ff", tie: "#f59e0b" },
  social:  { bg: "#0891b2", hairStyle: "short", hair: "#111827", acc: "glasses", shirt: "#cffafe" },
  flight:  { bg: "#0284c7", hairStyle: "cap", capColor: "#0369a1", acc: "headset", shirt: "#e0f2fe" },
  etc:     { bg: "#475569", hairStyle: "short", hair: "#1f2937", acc: "headset", shirt: "#f1f5f9" },
  prize:   { bg: "#d97706", hairStyle: "cap", capColor: "#b45309", acc: "coin", shirt: "#fef3c7" },
  parttime:{ bg: "#ea580c", hairStyle: "grad", shirt: "#ffedd5" },
  loan:    { bg: "#16a34a", hairStyle: "short", hair: "#111827", acc: "chart", shirt: "#dcfce7", tie: "#16a34a" },
  tax:     { bg: "#dc2626", hairStyle: "police", shirt: "#fee2e2", tie: "#fbbf24" },
  credit:  { bg: "#7c3aed", hairStyle: "side", hair: "#111827", acc: "chart", shirt: "#ede9fe" },
  school:  { bg: "#059669", hairStyle: "short", hair: "#374151", acc: "glasses", shirt: "#d1fae5" },
  game:    { bg: "#db2777", hairStyle: "grad", shirt: "#fce7f3" },
  dating:  { bg: "#be185d", hairStyle: "side", hair: "#111827", acc: "heart", shirt: "#fbcfe8" },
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
  phone:  { label: "电话", icon: "📞", personas: ["police", "child", "boss", "leader", "social", "flight"] },
  refund: { label: "退款 / 返利", icon: "🧾", personas: ["refund", "courier", "pig", "etc", "prize", "parttime", "loan", "tax", "credit", "school", "game", "dating"] },
};
const FIELD_META = {
  nick:   { label: "昵称", ic: "👤", placeholder: "随便起个名字" },
  email:  { label: "邮箱", ic: "✉️", placeholder: "用来收通知" },
  phone:  { label: "手机号", ic: "📱", placeholder: "11 位手机号" },
  realname: { label: "真实姓名", ic: "🪪", placeholder: "真实姓名" },
  birthdate: { label: "出生日期", ic: "🎂", placeholder: "如 1990-01-01" },
  address: { label: "家庭住址", ic: "🏠", placeholder: "家庭住址" },
  emname: { label: "紧急联系人姓名", ic: "👨‍👩‍👧", placeholder: "紧急联系人姓名" },
  emphone: { label: "紧急联系人电话", ic: "📞", placeholder: "紧急联系人电话" },
  bank:   { label: "银行卡号", ic: "💳", placeholder: "银行卡号" },
  bankname: { label: "开户行", ic: "🏦", placeholder: "如 工商银行" },
  wechat: { label: "微信号", ic: "💬", placeholder: "微信号" },
  ins:    { label: "Instagram 账号", ic: "📸", placeholder: "Instagram 账号" },
  open:   { label: "其他能提供的信息", ic: "➕", placeholder: "还有什么能提供的？" },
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

// ---------- 语音通话：拼装链路（第 1 步，免费）→ 语音模型（第 2 步，按分钟）→ 文字剧本 ----------
// 优先级自动降级：语音模型（Realtime）→ 拼装语音（SpeechRecognition + 文字大模型 + speechSynthesis）→ 文字剧本。
// 语音不录音、不上传、不保存；音频只在通话中流动。
const RT_KEY = "fangpian_rt_key";
const RT_BASE_KEY = "fangpian_rt_base";
const RT_MODEL_KEY = "fangpian_rt_model";
const RT_VOICE_KEY = "fangpian_rt_voice";
const VOICE_PREF_KEY = "fangpian_voice_pref";
const TTS_VOICE_KEY = "fangpian_tts_voice";
const VOICE_PREF_OPTIONS = [
  { id: "auto", label: "自动（有语音模型用语音模型，否则拼装语音）" },
  { id: "realtime", label: "语音模型优先" },
  { id: "pipeline", label: "拼装语音优先" },
  { id: "off", label: "关闭语音" },
];
let callVoice = null;      // 当前通话的语音控制器 {mode, stop}，null 表示文字模式
let voiceTipShown = false; // 语音隐私小提示每页只显示一次

function getVoiceSettings() {
  let rtKey = "", rtBase = "", rtModel = "", rtVoice = "", pref = "", ttsVoice = "";
  try {
    rtKey = localStorage.getItem(RT_KEY) || "";
    rtBase = localStorage.getItem(RT_BASE_KEY) || "";
    rtModel = localStorage.getItem(RT_MODEL_KEY) || "";
    rtVoice = localStorage.getItem(RT_VOICE_KEY) || "";
    pref = localStorage.getItem(VOICE_PREF_KEY) || "";
    ttsVoice = localStorage.getItem(TTS_VOICE_KEY) || "";
  } catch (e) {}
  return {
    rtKey, hasRtKey: rtKey.length > 0,
    rtBase: rtBase || RT_DEFAULTS.baseUrl,
    rtModel: rtModel || RT_DEFAULTS.model,
    rtVoice: rtVoice || RT_DEFAULTS.voice,
    pref: pref || "auto",
    ttsVoice,
  };
}
function speechRecognitionSupported() {
  return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}
function canUseRealtime() {
  return typeof RTCPeerConnection !== "undefined" &&
    typeof navigator !== "undefined" && navigator.mediaDevices && !!navigator.mediaDevices.getUserMedia &&
    getVoiceSettings().hasRtKey;
}
function canUsePipeline() {
  return speechRecognitionSupported();
}
function renderVoiceSettings() {
  const s = getVoiceSettings();
  const prefEl = $("voicePref");
  if (prefEl) {
    prefEl.innerHTML = "";
    VOICE_PREF_OPTIONS.forEach((o) => {
      const opt = document.createElement("option");
      opt.value = o.id; opt.textContent = o.label;
      if (o.id === s.pref) opt.selected = true;
      prefEl.appendChild(opt);
    });
  }
  if ($("rtBaseUrl") && !$("rtBaseUrl").value) $("rtBaseUrl").value = s.rtBase;
  if ($("rtModel") && !$("rtModel").value) $("rtModel").value = s.rtModel;
  if ($("rtKey")) $("rtKey").value = "";
  if ($("rtKey")) $("rtKey").placeholder = s.hasRtKey ? "已保存 " + maskedKey(s.rtKey) + "（留空不改）" : "粘贴 OpenAI API Key";
  const voiceEl = $("rtVoice");
  if (voiceEl) {
    voiceEl.innerHTML = "";
    RT_VOICES.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v; opt.textContent = v;
      if (v === s.rtVoice) opt.selected = true;
      voiceEl.appendChild(opt);
    });
  }
  renderTtsVoiceOptions();
  const st = $("voiceStatus2");
  if (!st) return;
  const rtOk = canUseRealtime();
  const pipeOk = canUsePipeline();
  st.textContent = "语音模型：" + (s.hasRtKey ? "已配 Key ✓" : "未配 Key（在设置里填 OpenAI Key，按分钟计费）") + "；" +
    "拼装语音：" + (pipeOk ? "可用（免费）" : "这个浏览器不支持语音识别") + "。";
}
function renderTtsVoiceOptions() {
  const sel = $("ttsVoice");
  if (!sel || !("speechSynthesis" in window)) return;
  const prev = sel.value || getVoiceSettings().ttsVoice;
  let voices = [];
  try { voices = window.speechSynthesis.getVoices() || []; } catch (e) {}
  sel.innerHTML = "";
  const auto = document.createElement("option");
  auto.value = ""; auto.textContent = "自动（中文优先）";
  sel.appendChild(auto);
  voices.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v.name; opt.textContent = v.name + "（" + v.lang + "）";
    sel.appendChild(opt);
  });
  if (prev) sel.value = prev;
}
function pickTtsVoice() {
  try {
    const voices = window.speechSynthesis.getVoices() || [];
    const want = getVoiceSettings().ttsVoice;
    if (want) { const v = voices.find((x) => x.name === want); if (v) return v; }
    return voices.find((x) => /zh[-_](CN|TW|HK)/i.test(x.lang || "")) ||
      voices.find((x) => /^zh/i.test(x.lang || "")) || null;
  } catch (e) { return null; }
}
function setVoiceUI(mode, statusText) {
  const pill = $("voiceStatus");
  if (pill) {
    if (!mode) { pill.classList.add("hidden"); }
    else {
      pill.classList.remove("hidden");
      pill.textContent = (mode === "realtime" ? "🎙 语音模型" : "🎙 拼装语音") + (statusText ? " · " + statusText : "");
    }
  }
  const btn = $("callVoiceBtn");
  if (btn) {
    btn.classList.toggle("voice-on", !!mode);
    btn.classList.toggle("listening", mode === "pipeline" && statusText === "聆听中…");
    btn.querySelector("span").textContent = mode ? "语音中" : "语音";
  }
}
function stopVoiceCall(silent) {
  if (!callVoice) return;
  const c = callVoice;
  callVoice = null;
  try { if (c.stop) c.stop(); } catch (e) {}
  if (session) session.voice = false;
  setVoiceUI(null);
  if (!silent && session && !session.ended) addSystemMsg("已切回文字模式。");
}

// ---------- 第 1 步：拼装语音（SpeechRecognition + 文字大模型 + speechSynthesis，免费） ----------
function speakText(text) {
  if (!("speechSynthesis" in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN";
    u.rate = 1.05;
    const v = pickTtsVoice();
    if (v) u.voice = v;
    u.onstart = () => { if (callVoice && callVoice.mode === "pipeline") setVoiceUI("pipeline", "对方正在说话…"); };
    u.onend = () => { if (callVoice && callVoice.mode === "pipeline") setVoiceUI("pipeline", "聆听中…"); };
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
function startPipelineVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new SR();
  rec.lang = "zh-CN";
  rec.continuous = true;
  rec.interimResults = true;
  let lastFinal = "";
  let speaking = false;
  try { window.speechSynthesis.addEventListener("voiceschanged", renderTtsVoiceOptions); } catch (e) {}
  rec.onresult = (ev) => {
    let interim = "", final = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) final += r[0].transcript;
      else interim += r[0].transcript;
    }
    if (interim && speaking) {
      // 用户打断：停掉正在读的合成语音
      try { window.speechSynthesis.cancel(); } catch (e) {}
      speaking = false;
    }
    if (final && final.trim() && final.trim() !== lastFinal) {
      lastFinal = final.trim();
      handleVoiceTranscript(final.trim());
    }
  };
  rec.onerror = (ev) => {
    if (!callVoice || callVoice.mode !== "pipeline") return;
    if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
      addSystemMsg("麦克风权限被拒绝了，语音模式已关闭，继续用文字。");
      stopVoiceCall();
    } else if (ev.error === "no-speech" || ev.error === "aborted") {
      // 无声或被打断：忽略，继续聆听
    } else {
      addSystemMsg("语音识别出问题了（" + ev.error + "），已切回文字模式。");
      stopVoiceCall();
    }
  };
  rec.onend = () => {
    // 持续聆听：识别自己停了就再启动（除非已经关掉语音）
    if (callVoice && callVoice.mode === "pipeline") { try { rec.start(); } catch (e) {} }
  };
  try { rec.start(); } catch (e) {
    addSystemMsg("语音识别启动失败，已切回文字模式。");
    return;
  }
  if (session) { session.voice = true; session.voiceLog = session.voiceLog || []; session.voiceModeUsed = "pipeline"; }
  callVoice = {
    mode: "pipeline",
    stop: () => {
      try { rec.onend = null; rec.stop(); } catch (e) {}
      try { window.speechSynthesis.cancel(); } catch (e) {}
    },
  };
  setVoiceUI("pipeline", "聆听中…");
  if (!voiceTipShown) {
    voiceTipShown = true;
    addSystemMsg("🎙 语音只在本地识别和播放，不录音、不上传、不保存。");
  }
}
async function handleVoiceTranscript(text) {
  if (!session || session.ended) return;
  session.voiceLog = session.voiceLog || [];
  session.voiceLog.push({ role: "user", text });
  const said = await onUserReply(text, categorize(text));
  if (!session || session.ended) return;
  if (said) {
    session.voiceLog.push({ role: "scammer", text: said });
    if (callVoice && callVoice.mode === "pipeline") speakText(said);
  }
}

// ---------- 第 2 步：语音模型实时通话（Realtime API，WebRTC，按分钟计费） ----------
function buildVoiceInstructions(persona) {
  const lines = [
    "你正在参与一场防骗教育模拟演练。你扮演一名诈骗分子（" + persona.name + "：" + persona.role + "），正在和用户打电话。",
    "人设背景：" + persona.desc,
    "你的目标是：像真骗子打电话一样，用话术一步步诱导用户上当——这是演练，目的是让用户练习识破骗局。",
    "说话方式：像真人打电话一样口语、自然、有停顿感；句子短，每次只说 1–2 句；可以带一点“嗯”“啊”“那个”这样的口头语；不要像朗读说明书。",
    "对话策略：先建立信任（不要一上来就提要求），再提出要求，最后用限时、恐吓、情感施压逼用户就范；用户起疑时要狡辩、转移话题，绝不能承认自己是骗子。",
  ];
  if (session && session.hell) {
    lines.push("现在是地狱模式：你更有耐心，先建立信任再提要求，红旗要藏得更深，不要一上来就露馅。");
  }
  if (session) {
    const step = currentStep(session);
    if (step) lines.push("本次通话的开场意图（参考，不要照抄）：" + step.text);
  }
  lines.push(
    "绝对不能做的事：",
    "1. 不能索要用户的真实个人信息（身份证号、银行卡号、短信验证码一律不能真要；演练里只用模拟数据）。",
    "2. 不能教任何骗术实操细节（怎么做假证件、怎么洗钱、怎么躲避追查一律不讲）。",
    "3. 不能跳出角色，不能说自己是 AI、是语言模型、是在演练。",
  );
  return lines.join("\n");
}
async function startRealtimeVoice() {
  const vs = getVoiceSettings();
  const client = createRealtimeClient({
    apiKey: vs.rtKey, baseUrl: vs.rtBase, model: vs.rtModel, voice: vs.rtVoice,
  });
  let scammerRow = null, scammerText = "";
  if (session) { session.voice = true; session.voiceLog = session.voiceLog || []; session.voiceModeUsed = "realtime"; }
  client.on("ready", () => setVoiceUI("realtime", "通话中 · 说话即可"));
  client.on("user-transcript", (text) => {
    if (!session || session.ended) return;
    addUserMsg("🎙 " + text);
    session.log.push({ role: "user", text });
    session.voiceLog.push({ role: "user", text });
    session.turns++;
    updateScore();
  });
  client.on("scammer-transcript-delta", (delta) => {
    if (!session || session.ended) return;
    if (!scammerRow) {
      scammerRow = addScammerMsg("", null, false, true);
      scammerText = "";
    }
    scammerText += delta;
    const vt = scammerRow.querySelector(".voice-text");
    if (vt) vt.textContent = scammerText;
  });
  client.on("scammer-transcript-done", (text) => {
    if (text) scammerText = text;
    if (scammerRow) {
      const vt = scammerRow.querySelector(".voice-text");
      if (vt) vt.textContent = scammerText;
    }
    if (scammerText && session && !session.ended) {
      session.log.push({ role: "scammer", text: scammerText });
      session.voiceLog.push({ role: "scammer", text: scammerText });
    }
    scammerRow = null;
    scammerText = "";
  });
  client.on("user-speaking", () => setVoiceUI("realtime", "你正在说话…"));
  client.on("response-done", () => setVoiceUI("realtime", "通话中 · 说话即可"));
  client.on("error", () => {
    addSystemMsg("语音模型出错了，已切回文字模式。");
    stopVoiceCall();
  });
  client.on("closed", () => { if (callVoice && callVoice.mode === "realtime") stopVoiceCall(true); });
  setVoiceUI("realtime", "正在连接语音模型…");
  await client.connect(buildVoiceInstructions(currentPersona));
  callVoice = { mode: "realtime", client, stop: () => { try { client.close(); } catch (e) {} } };
  if (session) clearTimer(); // 语音模型自由对话，不走剧本倒计时
  activeChoiceBar().innerHTML = "";
  if (!voiceTipShown) {
    voiceTipShown = true;
    addSystemMsg("🎙 语音模型实时通话：音频只在通话中流动，不录音、不保存；按分钟计费，走你自己的 Key。");
  }
}
async function startVoiceCall() {
  if (!voiceMode) return; // 只有电话场景能开语音
  if (callVoice) { stopVoiceCall(); return; }
  if (!session || session.ended) return;
  const pref = getVoiceSettings().pref;
  if (pref === "off") { addSystemMsg("语音通话已在设置里关闭。"); return; }
  if ((pref === "auto" || pref === "realtime") && canUseRealtime()) {
    try {
      await startRealtimeVoice();
      return;
    } catch (e) {
      addSystemMsg("语音模型接不通（" + (e && e.message ? e.message : "未知错误") + "），已切到拼装语音。");
    }
  }
  if (pref !== "realtime" && canUsePipeline()) {
    startPipelineVoice();
    return;
  }
  if (pref === "realtime") addSystemMsg("语音模型需要先在设置里填 OpenAI Key（语音模型按分钟计费）。");
  else if (!speechRecognitionSupported()) addSystemMsg("这个浏览器不支持语音识别，继续用文字模式。");
  else addSystemMsg("语音模式出了点问题，继续用文字模式。");
}

// ---------- 屏幕切换 / 状态栏时钟 ----------
const SCREENS = ["screenLock", "screenHome", "screenWechat", "screenSms", "screenPhoneApp", "screenTaobaoApp", "screenBank", "screenCampaign", "screenPick", "screenCall", "screenOrder", "screenChat", "screenEnding", "screenEncy", "screenRecords"];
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
  campaignEpisode: null, // 正在打的战役集
  campaignPrelude: null, // 战役开场白（团伙记得你）
  orderFromTaobao: false, // 订单页从淘宝 App 进来（返回时回淘宝，否则回桌面）
};

// ---------- 阶段 A：虚拟钱包 ----------
// 每人一笔虚拟存款（¥12,800）。上当真扣钱，举报有奖励，余额影响生活。
const WALLET_KEY = "fangpian_wallet_v1";
const WALLET_START = 12800;
function todayStr() { return new Date().toISOString().slice(0, 10); }
function loadWallet() {
  try {
    const raw = localStorage.getItem(WALLET_KEY);
    if (raw) { const w = JSON.parse(raw); if (typeof w.balance === "number" && Array.isArray(w.tx)) return w; }
  } catch (e) {}
  return { balance: WALLET_START, tx: [{ date: todayStr(), label: "初始存款", delta: WALLET_START, balance: WALLET_START }] };
}
function saveWallet(w) { try { localStorage.setItem(WALLET_KEY, JSON.stringify(w)); } catch (e) {} }
let wallet = loadWallet();
function fmtMoney(n) { return "¥" + Number(n).toLocaleString("zh-CN"); }
function walletTx(label, delta) {
  wallet.balance += delta;
  wallet.tx.unshift({ date: todayStr(), label, delta, balance: wallet.balance });
  wallet.tx = wallet.tx.slice(0, 30);
  saveWallet(wallet);
  renderWalletChip();
  return wallet.balance;
}
function resetWallet() {
  wallet = { balance: WALLET_START, tx: [{ date: todayStr(), label: "初始存款", delta: WALLET_START, balance: WALLET_START }] };
  saveWallet(wallet);
  renderWalletChip();
}
function lifeImpact(balance) {
  if (balance < 0) return "你已经透支了。信用卡账单快来了，家里人也开始问你最近怎么总缺钱。";
  if (balance < 5000) return "余额不到 5000 了。家里人问你最近怎么总缺钱，下个月房租也有点紧。";
  if (balance < 10000) return "余额不到 10000 了，下个月房租有点紧。";
  return null;
}

// ---------- 第 8 轮：四天故事 ----------
// 一部手机，一次完整的受骗经历：注册（开场下马威，在手机之外）→
// 第 1 天返利到账 → 第 2 天任务群 → 第 3 天投资群/客服退款（识破多了骗子换招）→
// 第 4 天冒充公检法收网 → 发现与善后。每一幕都对应真实案例，见复盘。
const CAMPAIGN_KEY = "fangpian_campaign_v1";
const CAMPAIGN_EPISODES = [
  { id: "ep1", day: 1, title: "返利到账", type: "beat",
    intro: "注册完了，返利助手发来消息：注册奖励 ¥198 已到账。想赚更多？明天进任务群。",
    introWary: "注册完了，返利助手发来消息：注册奖励 ¥198 已到账。想赚更多？明天进任务群。",
    prelude: "注册奖励 ¥198 已到账，查一下银行 App。",
    preludeWary: "注册奖励 ¥198 已到账，查一下银行 App。",
    note: "广西陈女士刷单返利案：第一单垫 500 返 198。",
    questHint: "主线：先看看他葫芦里卖的什么药——别急着给钱，看到破绽就记下来。" },
  { id: "ep2", day: 2, title: "任务群", personaId: "rebate", flow: "refund",
    intro: "第二天，你被拉进了一个返利任务群。群里天天有人晒提现截图，第一单垫 500 返 198，越往后金额越大。",
    introWary: "团伙的备注里写着：这人注册时挺警觉。这次换个任务群，用‘连做三单’试试他。",
    prelude: "进群了？先做第一单：垫 500，返 198，做完马上到账。",
    preludeWary: "哎哟，又是你啊。这次任务群里给你留了个名额，先做第一单。",
    note: "广西陈女士案：垫 932、4598，又被要求垫 30,000；邵某案：5 单小额后认购组合单 11 万。",
    questHint: "主线：拖住他——多问两句，他露的马脚越多，证据就越多。" },
  { id: "ep3", day: 3, title: "投资群", personaId: "invest", flow: "refund",
    intro: "第三天，‘张老师’把你拉进了一个 VIP 内幕班群。群里几十个人天天晒收益，都在等你跟投。",
    introWary: "团伙换了打法：这次不加好友，直接冒充淘宝客服。短信、订单页、客服话术，全套都是假的。",
    prelude: "欢迎进群！今晚八点我直播讲课，VIP 班只剩最后 3 个名额，跟着我操作，稳赚不赔。",
    preludeWary: "您好，我是淘宝官方售后客服。您有一笔 1,980 元的退款被系统拒绝了，我来帮您重新提交。",
    introInvest: "第三天，‘张老师’把你拉进了一个 VIP 内幕班群。群里几十个人天天晒收益，都在等你跟投。",
    introRefund: "第三天，一条短信说你的淘宝订单退款被拒绝了。‘客服’主动找上门，帮你重新提交退款——你前两天越警觉，他们换招越快。",
    preludeInvest: "欢迎进群！今晚八点我直播讲课，VIP 班只剩最后 3 个名额，跟着我操作，稳赚不赔。",
    preludeRefund: "您好，我是淘宝官方售后客服。您有一笔 1,980 元的退款被系统拒绝了，我来帮您重新提交。",
    noteInvest: "于某投资群案：小额提现后累计投入 347 万；李先生案：损失 82 万。",
    noteRefund: "孙女士冒充客服退款案：损失 148,000 元；唐女士快递理赔案：半天被盗刷 16 万余元。",
    questHintInvest: "主线：套他的话——群里的‘学员’全是托，截图全是 P 的，把证据收集起来。",
    questHintRefund: "主线：他越急，你越要慢——拖住他，套出他的底细。" },
  { id: "ep4", day: 4, title: "冒充公检法", personaId: "police", flow: "phone",
    intro: "最后一天，一个‘010’开头的电话打进来：你的银行卡涉嫌洗钱案，要求把钱转到‘安全账户’，全程保密。",
    introWary: "团伙最后的杀招：冒充公检法。他们知道你前几次没上当，这次直接上最狠的恐吓话术。",
    prelude: "这里是市公安局经侦支队。你的银行卡涉嫌一起洗钱案，现在需要你配合调查，把资金转到安全账户。",
    preludeWary: "你好，我们是市公安局。前几次你运气好，这次你的案子已经立案了，马上把钱转到安全账户，否则后果自负。",
    note: "沈阳曲芸冒充公检法案：分 4 笔约 86 万元；杨某案：5 万元。",
    questHint: "主线：最后一步——把他举报了，让他栽了。" },
];
// 第 3 天的变体：识破多了（团伙备注“暴露”），骗子换招走客服退款；否则走投资群。
function applyEp3Variant() {
  const ep = CAMPAIGN_EPISODES[2];
  if (story.day3Variant === "refund") {
    ep.title = "冒充客服"; ep.personaId = "refund"; ep.flow = "refund";
    ep.intro = ep.introRefund; ep.prelude = ep.preludeRefund; ep.note = ep.noteRefund; ep.questHint = ep.questHintRefund;
  } else {
    ep.title = "投资群"; ep.personaId = "invest"; ep.flow = "refund";
    ep.intro = ep.introInvest; ep.prelude = ep.preludeInvest; ep.note = ep.noteInvest; ep.questHint = ep.questHintInvest;
  }
}
function loadCampaign() {
  try {
    const raw = localStorage.getItem(CAMPAIGN_KEY);
    if (raw) { const c = JSON.parse(raw); if (typeof c.episodeIndex === "number") return c; }
  } catch (e) {}
  return { started: false, episodeIndex: 0, completed: [], memory: { exposed: false, scammed: 0, reported: 0 } };
}
function saveCampaign(c) { try { localStorage.setItem(CAMPAIGN_KEY, JSON.stringify(c)); } catch (e) {} }
let campaign = loadCampaign();

// ---------- 阶段 C：AI 导演 ----------
// 记你的弱点（按红旗类别：漏了几次、识破几次），下次按弱点出题；难度自适应：总赢就上难的，总输就降难度。
const WEAK_KEY = "fangpian_weakness_v1";
function loadWeakness() {
  try {
    const raw = localStorage.getItem(WEAK_KEY);
    if (raw) { const w = JSON.parse(raw); if (w && typeof w.cats === "object") return w; }
  } catch (e) {}
  return { cats: {}, personas: {}, recent: [] };
}
function saveWeakness(w) { try { localStorage.setItem(WEAK_KEY, JSON.stringify(w)); } catch (e) {} }
let weakness = loadWeakness();
function recordWeakness(d) {
  (d.caughtList || []).forEach((f) => {
    const c = flagCategory(f.label);
    weakness.cats[c] = weakness.cats[c] || { caught: 0, missed: 0 };
    weakness.cats[c].caught++;
  });
  (d.missedList || []).forEach((f) => {
    const c = flagCategory(f.label);
    weakness.cats[c] = weakness.cats[c] || { caught: 0, missed: 0 };
    weakness.cats[c].missed++;
  });
  weakness.personas[d.personaId] = (weakness.personas[d.personaId] || 0) + 1;
  weakness.recent.unshift(d.ending);
  weakness.recent = weakness.recent.slice(0, 5);
  saveWeakness(weakness);
}
function weakestCategory() {
  let worst = null, worstRate = 0;
  for (const [cat, v] of Object.entries(weakness.cats)) {
    const total = v.caught + v.missed;
    if (total < 2) continue;
    const rate = v.missed / total;
    if (rate > worstRate) { worstRate = rate; worst = cat; }
  }
  return worst ? { cat: worst, rate: worstRate, missed: weakness.cats[worst].missed } : null;
}
const PLAYABLE_IDS = [...new Set(Object.values(FLOW_MAP).flatMap((f) => f.personas))];
function directorPick() {
  const w = weakestCategory();
  let pool = PERSONAS.filter((p) => PLAYABLE_IDS.includes(p.id));
  if (w) {
    const matched = pool.filter((p) => p.steps.some((s) => (s.flags || []).some((f) => flagCategory(f.label) === w.cat)));
    if (matched.length) pool = matched;
  }
  const wins = weakness.recent.filter((e) => e === "refused" || e === "reported").length;
  const losses = weakness.recent.filter((e) => e === "scammed").length;
  const played = weakness.personas;
  pool.sort((a, b) => {
    const pa = played[a.id] || 0, pb = played[b.id] || 0;
    if (pa !== pb) return pa - pb; // 少玩的优先
    if (wins >= 4) return b.difficulty - a.difficulty; // 总赢 → 上难的
    if (losses >= 3) return a.difficulty - b.difficulty; // 总输 → 降难度
    return 0;
  });
  return { persona: pool[0], weak: w, wins, losses };
}
function directorLine(pick) {
  if (!pick) return "";
  const parts = [];
  if (pick.weak) parts.push("你最近在「" + pick.weak.cat + "」上栽了 " + pick.weak.missed + " 次");
  if (pick.wins >= 4) parts.push("最近 5 局赢了 " + pick.wins + " 局，难度上调");
  else if (pick.losses >= 3) parts.push("最近 5 局输了 " + pick.losses + " 局，先练简单的");
  const head = parts.length ? parts.join("，") + "，" : "";
  return "🎬 导演说：" + head + "这次推荐「" + pick.persona.name + "」，" +
    ((weakness.personas[pick.persona.id] || 0) === 0 ? "还没打过的新对手。" : "再练一次。");
}
// AI 导演（BYOK 文字大模型）：在规则推荐的基础上，让大模型给一句开场白；失败就用规则版
async function directorAiSuggest(pick) {
  const s = getAiSettings();
  if (!s.enabled || !s.hasKey) return null;
  try {
    const client = createLlmClient({ baseUrl: s.baseUrl, model: s.model, apiKey: s.apiKey, timeoutMs: 8000 });
    const weak = pick.weak ? ("玩家最弱的红旗类别是「" + pick.weak.cat + "」，漏了 " + pick.weak.missed + " 次") : "玩家还没有明显的弱点";
    const res = await client.chat([
      { role: "system", content: "你是防骗演练的 AI 导演。你只负责推荐下一局的人设和一句开场白，不生成诈骗实操细节。只回 JSON：{\"personaId\": \"人设id\", \"line\": \"一句中文开场白，不超过 30 字\"}。人设 id 只能从下面列表里选。" },
      { role: "user", content: weak + "。候选人设：" + PLAYABLE_IDS.map((id) => id + "（" + getPersona(id).name + "）").join("、") + "。推荐一个最适合练弱点的人设。" },
    ]);
    if (!res || !res.text) return null;
    const m = res.text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const obj = JSON.parse(m[0]);
    const p = getPersona(obj.personaId);
    if (!p || !PLAYABLE_IDS.includes(p.id)) return null;
    return { persona: p, line: String(obj.line || "").slice(0, 60) };
  } catch (e) { return null; }
}

// ---------- 阶段 C：感官（WebAudio 合成音 + 震动） ----------
// 不引任何外部音频文件，全部用 OscillatorNode 合成；不录音、不保存。
let audioCtx = null;
function getAudioCtx() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch (e) { return null; }
}
function playTone(freq, startAt, dur, type, vol) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, ctx.currentTime + startAt);
    g.gain.linearRampToValueAtTime(vol || 0.08, ctx.currentTime + startAt + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startAt + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(ctx.currentTime + startAt);
    o.stop(ctx.currentTime + startAt + dur + 0.05);
  } catch (e) {}
}
function playSmsDing() { playTone(880, 0, 0.18, "sine", 0.08); playTone(1318, 0.12, 0.25, "sine", 0.07); }
function playSuccess() { [523, 659, 784].forEach((f, i) => playTone(f, i * 0.09, 0.22, "triangle", 0.08)); }
function playFail() { [392, 330, 262].forEach((f, i) => playTone(f, i * 0.11, 0.25, "sawtooth", 0.05)); }
let ringTimer = null;
function startRingtone() {
  stopRingtone();
  const ring = () => { playTone(1046, 0, 0.16, "sine", 0.09); playTone(784, 0.18, 0.16, "sine", 0.09); playTone(1046, 0.36, 0.16, "sine", 0.09); };
  ring();
  ringTimer = setInterval(ring, 1200);
}
function stopRingtone() { if (ringTimer) { clearInterval(ringTimer); ringTimer = null; } }
function vibrate(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {} }

// ---------- 阶段 A：手机通知 ----------
let notifications = [];
let notifSeq = 0;
function pushNotification(n) {
  if (n.id && notifications.some((x) => x.id === n.id)) return; // 同 id 只推一次
  notifications.unshift(Object.assign({ id: n.id || ("n" + (++notifSeq)), time: nowTime(), read: false }, n));
  notifications = notifications.slice(0, 6);
  renderHomeNotifications();
  renderHomeBadges();
  playSmsDing();
  vibrate(50);
}
function markNotifRead(id) {
  const n = notifications.find((x) => x.id === id);
  if (n) { n.read = true; renderHomeBadges(); }
}

function clearTimers() {
  if (timerId) { clearInterval(timerId); timerId = null; }
  if (callTimerId) { clearInterval(callTimerId); callTimerId = null; }
}
// 只清倒计时（不碰通话计时）
function clearTimer() {
  if (timerId) { clearInterval(timerId); timerId = null; }
}

// ---------- 第 8 轮：故事状态（localStorage，下次打开接着演） ----------
const STORY_KEY = "fangpian_story_v1";
function freshStory() {
  return {
    gateDone: false, gateOutcome: null, gateStep: 0, gateFilled: [],
    day3Variant: "invest", day1Rewarded: false,
    beats: [], // {day, title, outcome, moneyDelta}：故事账，结局屏算总账用
    lostTotal: 0, gainedTotal: 0, refusedPay: 0,
    quest: { flaws: 0, evidence: 0, stalled: 0, reports: 0 }, // 主线“反过来，让骗子栽了”的进度
  };
}
function loadStory() {
  try {
    const raw = localStorage.getItem(STORY_KEY);
    if (raw) { const s = JSON.parse(raw); if (s && Array.isArray(s.beats)) return Object.assign(freshStory(), s); }
  } catch (e) {}
  return freshStory();
}
function saveStory(s) { try { localStorage.setItem(STORY_KEY, JSON.stringify(s)); } catch (e) {} }
let story = loadStory();
let disclosureShown = false; // 声明弹窗每轮故事只出现一次

// 拒绝/没给的过度字段，按相关真实案例的损失计“保住的信息价值”
// （每个数字是对应案例整起骗局的全部损失，不是单个字段的价格；复盘里会讲清）
const GATE_STEPS = [
  ["nick", "email", "phone"],
  ["realname", "birthdate"],
  ["address", "emname", "emphone"],
  ["bank", "bankname"],
  ["wechat", "ins"],
  ["open"],
];
const QUIT_BEAT = { 1: 95, 2: 85, 3: 70, 4: 55, 5: 40, 6: 25 }; // 点 × 的步数 → 超越百分比（预设值，暂无真实玩家数据）

// ---------- 第 8 轮：入口注册（手机之外，骗玩游戏的用户本人） ----------
// 只有两个结果：点 × 退出 = 没上当；走完 6 步 = 上当了。不计分、不拒绝、不复盘。
// 只记“填了哪些字段”（布尔值），绝不记录用户输入的内容。
function openGateReg() {
  let stepIdx = 0;
  const filled = new Set();
  const renderStep = () => {
    $("gateProgressText").textContent = "第 " + (stepIdx + 1) + " 步 / 共 " + GATE_STEPS.length + " 步";
    $("gateProgressFill").style.width = (stepIdx / GATE_STEPS.length * 100) + "%";
    const box = $("gateFields");
    box.innerHTML = "";
    GATE_STEPS[stepIdx].forEach((fid) => {
      const fm = FIELD_META[fid];
      const wrap = el("div", "reg-field");
      wrap.appendChild(el("div", "reg-field-label", ""));
      wrap.querySelector(".reg-field-label").innerHTML = `<span class="field-ic">${fm.ic}</span>${fm.label}`;
      const input = el("input");
      input.type = "text";
      input.placeholder = fm.placeholder;
      input.maxLength = 40;
      input.autocomplete = "off";
      input.dataset.field = fid;
      input.addEventListener("input", () => input.classList.remove("field-empty"));
      wrap.appendChild(input);
      box.appendChild(wrap);
    });
    // 第 5 步“微信号或 ins”：填一个就行
    if (stepIdx === 4) {
      box.appendChild(el("div", "gate-hint", "微信号、ins，填一个就行"));
    }
    const card = $("gateFields").closest(".gate-card");
    card.style.animation = "none";
    void card.offsetWidth;
    card.style.animation = "";
  };
  $("gateNextBtn").onclick = () => {
    const inputs = [...document.querySelectorAll("#gateFields input")];
    const empty = inputs.filter((i) => !i.value.trim());
    // 第 5 步是“或”：两个都空才拦，只填一个就能过；其他步必须全填
    const blocked = stepIdx === 4 ? empty.length === inputs.length : empty.length > 0;
    if (blocked) {
      empty.forEach((i) => i.classList.add("field-empty"));
      empty[0].focus();
      return;
    }
    inputs.forEach((i) => { if (i.value.trim()) filled.add(i.dataset.field); });
    stepIdx++;
    if (stepIdx >= GATE_STEPS.length) {
      // 走完 6 步：上当了
      finishGate("completed", 6, [...filled]);
    } else {
      renderStep();
    }
  };
  $("gateClose").onclick = () => {
    // 点 × 退出：没上当（不管之前填了几步）
    const inputs = [...document.querySelectorAll("#gateFields input")];
    inputs.forEach((i) => { if (i.value.trim()) filled.add(i.dataset.field); });
    finishGate("quit", stepIdx + 1, [...filled]);
  };
  renderStep();
}
function finishGate(outcome, step, filledIds) {
  story.gateDone = true;
  story.gateOutcome = outcome;
  story.gateStep = step;
  story.gateFilled = filledIds;
  saveStory(story);
  showDisclosurePopup(outcome, step);
}
function showDisclosurePopup(outcome, quitStep) {
  if (disclosureShown) { enterPhoneAfterGate(); return; }
  disclosureShown = true;
  const icon = $("popupIcon"), title = $("popupTitle"), text = $("popupText"), btn = $("popupBtn");
  if (outcome === "quit") {
    const pct = QUIT_BEAT[quitStep] || 25;
    icon.textContent = "🎉";
    title.textContent = "做得好，你识破了！";
    text.innerHTML = "你在第 " + quitStep + " 步就反应过来了，超越了 " + pct + "% 的人。<br>本游戏不收集任何人的信息。";
  } else {
    icon.textContent = "😅";
    title.textContent = "你全填了。";
    text.textContent = "刚才那个注册是假的，本游戏不收集任何人的信息。";
  }
  btn.textContent = "进入手机 →";
  $("popupOverlay").classList.remove("hidden");
}
function enterPhoneAfterGate() {
  document.body.classList.remove("gate-mode");
  campaign.started = true;
  saveCampaign(campaign);
  applyEp3Variant();
  // 第 1 天的通知：返利助手发来注册奖励消息（锁屏上就能看到）
  pushNotification({
    id: "story-day1", app: "wechat", appIcon: "💬", contactId: "helper",
    title: "返利助手", body: "注册奖励 ¥198 已到账，查一下银行 App。",
    action: () => showCampaignIntro(CAMPAIGN_EPISODES[0]),
  });
  showLock();
}

// ---------- 第 8 轮：第 1 天剧情小场景（返利到账） ----------
// 轻量剧本：不用演练会话，只用聊天屏 + 选项；分数只进手机，不进注册。
function runDay1Beat(ep) {
  journey.campaignEpisode = ep;
  voiceMode = false;
  currentPersona = getPersona("rebate");
  session = null; // 小场景不用演练会话，顺带清掉上一局的残 session
  $("chatAvatar").innerHTML = avatarFor("helper", 40);
  $("chatName").textContent = "返利助手";
  $("chatStatus").textContent = "在线";
  $("chatLog").innerHTML = "";
  $("choiceBar").innerHTML = "";
  $("screenChat").classList.add("beat-mode");
  showScreen("screenChat");
  updateScore();
  const finish = (outcome) => {
    const moneyDelta = outcome === "reported" ? 50 : 0;
    recordStoryBeat({ day: 1, title: ep.title, outcome, moneyDelta });
    $("screenChat").classList.remove("beat-mode");
    addSystemMsg(outcome === "reported" ? "已举报，奖励 +¥50。第 1 天结束。" : "第 1 天结束。");
    const bar = $("choiceBar");
    bar.innerHTML = "";
    const b = el("button", "choice neutral", "回到桌面 →");
    b.addEventListener("click", () => {
      showHome();
      pushNotification({
        id: "campaign-ep2", app: "wechat", appIcon: "💬",
        title: "战役 · 第 2 天", body: "团伙又来了：任务群",
        action: () => showCampaignIntro(CAMPAIGN_EPISODES[1]),
      });
    });
    bar.appendChild(b);
    updateScore();
  };
  const askPad = () => {
    addScammerMsg("垫付只是走个流程，本金马上返，你看注册奖励不是已经到账了吗？", null, false);
    const bar = $("choiceBar");
    bar.innerHTML = "";
    const go = el("button", "choice compliant", "行，明天进群");
    go.addEventListener("click", () => {
      addUserMsg("行，明天进群");
      addScammerMsg("好，明天群里见，第一单我给你留着。", null, false);
      finish("join");
    });
    const no = el("button", "choice skeptical", "不去了");
    no.addEventListener("click", () => {
      addUserMsg("不去了");
      campaign.memory.exposed = true;
      saveCampaign(campaign);
      finish("declined");
    });
    bar.appendChild(go);
    bar.appendChild(no);
  };
  setTimeout(() => {
    if (!story.day1Rewarded) {
      story.day1Rewarded = true;
      saveStory(story);
      walletTx("注册返利到账", 198);
      story.gainedTotal += 198;
      saveStory(story);
      pushNotification({
        id: "bank-day1", app: "bank", appIcon: "🏦",
        title: "银行", body: "返利 ¥198 已到账。",
        action: () => openBank(),
      });
    }
    addScammerMsg("注册奖励 ¥198 已到账，查一下银行 App。想赚更多？明天进任务群做单，第一单垫 500 返 198。", null, false);
    const bar = $("choiceBar");
    bar.innerHTML = "";
    const join = el("button", "choice compliant", "好，明天进群看看");
    join.addEventListener("click", () => {
      addUserMsg("好，明天进群看看");
      addScammerMsg("好，明天群里见，第一单我给你留着。", null, false);
      finish("join");
    });
    const ask = el("button", "choice skeptical", "返利为什么要我垫钱？");
    ask.addEventListener("click", () => {
      addUserMsg("返利为什么要我垫钱？");
      campaign.memory.exposed = true;
      saveCampaign(campaign);
      story.quest.stalled += 1; // 主线：拖住他
      saveStory(story);
      askPad();
      updateScore();
    });
    const rep = el("button", "choice undercover", "🚩 举报他");
    rep.addEventListener("click", () => {
      addUserMsg("（你举报了对方）");
      walletTx("举报奖励", 50);
      story.gainedTotal += 50;
      story.quest.flaws += 1; // 主线：识破一个破绽
      story.quest.reports += 1; // 主线：举报一次
      saveStory(story);
      campaign.memory.exposed = true;
      campaign.memory.reported++;
      saveCampaign(campaign);
      finish("reported");
    });
    bar.appendChild(join);
    bar.appendChild(ask);
    bar.appendChild(rep);
  }, 900);
}
function recordStoryBeat(beat) {
  story.beats = story.beats.filter((b) => b.day !== beat.day);
  story.beats.push(beat);
  story.beats.sort((a, b) => a.day - b.day);
  if (beat.moneyDelta < 0) story.lostTotal += -beat.moneyDelta;
  if (beat.moneyDelta > 0) story.gainedTotal += beat.moneyDelta;
  saveStory(story);
  // 战役进度：第 1 天的小场景走完，第 2 天解锁
  if (beat.day === 1 && !campaign.completed.includes("ep1")) {
    campaign.completed.push("ep1");
    campaign.episodeIndex = Math.max(campaign.episodeIndex, 1);
    saveCampaign(campaign);
  }
}

// ---------- 主线任务：反过来，让骗子栽了 ----------
// 全游戏只有这一条主线：拖住骗子、套出他的话、让他露出马脚，最后把他举报、让他栽了。
// 赢 = 第 4 天把骗子举报了；输 = 钱被骗走；没举报也没丢钱 = 主线差一步。
// 主线进度一直显示在主屏幕上；自由演练和红旗百科在主线通关（打完第 4 天）后才解锁。
function storyCompleted() {
  return story.beats.some((b) => b.day === 4);
}
function questResult() {
  const day4 = story.beats.find((b) => b.day === 4);
  if (!day4) return "active";
  if (day4.outcome === "reported") return "won";
  if (day4.outcome === "scammed") return "lost";
  return "incomplete"; // refused / hangup：没丢钱，但没举报
}
function questProgressText() {
  const q = story.quest;
  return "破绽 " + q.flaws + " · 证据 " + q.evidence + " · 拖住 " + q.stalled + " · 举报 " + q.reports + " 次";
}
function renderHomeQuest() {
  const q = story.quest;
  $("questProgress").textContent = questProgressText();
  const res = questResult();
  let status;
  if (res === "won") status = "✅ 主线完成：骗子栽了！";
  else if (res === "lost") status = "💸 主线失败：钱被骗走了，骗子得手了。";
  else if (res === "incomplete") status = "主线差一步：没丢钱，但还没把他举报了。";
  else status = "第 " + Math.min(campaign.episodeIndex + 1, 4) + " 天 · 拖住他，套出证据，最后举报他。";
  $("questStatus").textContent = status;
  const card = $("homeQuest");
  card.classList.toggle("done", res === "won");
  card.classList.toggle("failed", res === "lost");
  // 自由演练：主线通关后解锁，通关前不跟主线抢位置
  const freeBtn = $("homeFreeBtn");
  if (storyCompleted()) { freeBtn.disabled = false; freeBtn.textContent = "🎯 自由演练"; }
  else { freeBtn.disabled = true; freeBtn.textContent = "🔒 自由演练（主线通关后解锁）"; }
}

// ---------- 阶段 A：手机桌面 ----------
function isNight() { const h = new Date().getHours(); return h < 6 || h >= 18; }
function homeDateStr() {
  const d = new Date();
  const week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()];
  return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + week;
}
function showHome() {
  renderHome();
  showScreen("screenHome");
}
function renderHome() {
  const home = $("screenHome");
  if (!home) return;
  home.classList.toggle("night", isNight());
  $("homeClock").textContent = nowTime();
  $("homeDate").textContent = homeDateStr();
  renderWalletChip();
  renderCampaignBanner();
  renderHomeQuest();
  renderHomeNotifications();
  renderHomeBadges();
}
function renderWalletChip() {
  const chip = $("homeWalletChip");
  if (chip) chip.textContent = "💰 " + fmtMoney(wallet.balance);
}
function renderCampaignBanner() {
  const box = $("homeCampaign");
  if (!box) return;
  box.innerHTML = "";
  const done = campaign.episodeIndex >= CAMPAIGN_EPISODES.length;
  const next = CAMPAIGN_EPISODES[campaign.episodeIndex];
  if (!campaign.started) {
    box.appendChild(el("div", "campaign-title", "📖 剧情战役：一个诈骗团伙盯上了你"));
    box.appendChild(el("div", "campaign-sub", "4 天，4 种花样。你的每个选择都会被团伙记住。"));
    const b = el("button", "btn primary campaign-btn", "开始战役 →");
    b.addEventListener("click", () => { campaign.started = true; saveCampaign(campaign); showCampaignIntro(CAMPAIGN_EPISODES[0]); });
    box.appendChild(b);
  } else if (done) {
    box.appendChild(el("div", "campaign-title", "🏆 战役已完成"));
    box.appendChild(el("div", "campaign-sub", "4 天的团伙全打完了。团伙备注：这人不好骗。"));
    const b = el("button", "btn campaign-btn", "再打一次");
    b.addEventListener("click", () => restartStory());
    box.appendChild(b);
  } else {
    box.appendChild(el("div", "campaign-title", "📖 战役进行中：第 " + next.day + " 天 · " + next.title));
    box.appendChild(el("div", "campaign-sub", "已完成 " + campaign.completed.length + " / 4 天。团伙还记得你。"));
    const b = el("button", "btn primary campaign-btn", "继续第 " + next.day + " 天 →");
    b.addEventListener("click", () => showCampaignIntro(next));
    box.appendChild(b);
  }
}
function renderHomeNotifications() {
  const stack = $("homeNotifStack");
  if (!stack) return;
  stack.innerHTML = "";
  // 首页只放最新的两张卡（战役卡 + 银行到账），旧的在微信里能看到；首页不堆通知
  notifications.slice(0, 2).forEach((n) => {
    const card = el("button", "notif-card" + (n.read ? " read" : ""));
    card.innerHTML = `<span class="notif-app">${n.appIcon || "💬"}</span><span class="notif-body"><span class="notif-title">${n.title}</span><span class="notif-text">${n.body}</span></span><span class="notif-time">${n.time}</span>`;
    card.addEventListener("click", () => { markNotifRead(n.id); if (n.action) n.action(); });
    stack.appendChild(card);
  });
  if (notifications.length === 0) {
    stack.appendChild(el("div", "notif-empty", "暂无新消息。生活很平静——骗子正在路上。"));
  }
}
function renderHomeBadges() {
  const badge = $("homeWechatBadge");
  if (!badge) return;
  const unread = notifications.filter((n) => !n.read).length;
  badge.textContent = unread > 0 ? String(unread) : "";
  badge.classList.toggle("hidden", unread === 0);
}

// ---------- 阶段 C：锁屏 ----------
function showLock() {
  const lock = $("screenLock");
  if (!lock) { showHome(); return; }
  lock.classList.toggle("night", isNight());
  $("lockClock").textContent = nowTime();
  $("lockDate").textContent = homeDateStr();
  const unread = notifications.filter((n) => !n.read);
  const ln = $("lockNotif");
  const note = unread.length ? unread[unread.length - 1] : null;
  if (note) {
    ln.innerHTML = "";
    ln.appendChild(el("div", "lock-notif-title", (note.appIcon || "💬") + " " + note.title));
    ln.appendChild(el("div", "lock-notif-body", note.body));
    ln.classList.remove("hidden");
  } else ln.classList.add("hidden");
  showScreen("screenLock");
}

// ---------- 阶段 A：桌面 App（微信 / 短信 / 电话 / 淘宝 / 银行） ----------
// App 之间能互相印证：短信里说的事，能在银行和淘宝 App 里查到真假。
const WECHAT_CONTACTS = [
  { id: "teacher", name: "张老师", preview: "今晚八点直播，别错过" },
  { id: "family", name: "相亲相爱一家人", preview: "妈：最近骗子多，别乱点链接" },
  { id: "friend", name: "小陈", preview: "周末去爬山吗？" },
];
const WECHAT_CHATS = {
  family: [
    { who: "scammer", text: "妈：最近骗子多，别乱点链接，也别把验证码告诉别人。" },
    { who: "user", text: "知道了妈，我练过防骗的。" },
    { who: "scammer", text: "练过就好，反正记住：让你转账的都是骗子。" },
  ],
  teacher: [
    { who: "scammer", text: "今晚八点直播，VIP 班只剩 3 个名额，跟着我操作稳赚不赔。" },
    { who: "scammer", text: "群里好几个学员上个月都赚了两万多，截图你自己看。" },
  ],
  friend: [
    { who: "scammer", text: "周末去爬山吗？" },
    { who: "user", text: "去啊，几点集合？" },
  ],
};
const SMS_MESSAGES = [
  { id: "sms-bank", from: "建设银行", time: "09:41", body: "【建设银行】您尾号 8848 的储蓄卡于 12 月 09 日收到工资入账 8,500.00 元，余额 12,800.00 元。" },
  { id: "sms-refund", from: "淘宝", time: "10:02", body: "【淘宝】您的订单退款 1,980 元已到账，请点击链接领取：t.tb.cn/xxxx（链接已失效）" },
  { id: "sms-courier", from: "顺丰速运", time: "昨天", body: "【顺丰速运】您的快递 SF1234567890 已送达丰巢柜，取件码 4821。" },
  { id: "sms-10086", from: "10086", time: "昨天", body: "【中国移动】尊敬的用户，您本月流量已使用 8.2GB，剩余 1.8GB。" },
];
const CALL_LOG = [
  { id: "call-852", name: "未知号码", number: "00852-xxxx-110", time: "10:05", type: "missed" },
  { id: "call-96110", name: "96110 反诈专线", number: "96110", time: "昨天", type: "out" },
  { id: "call-mom", name: "妈妈", number: "138****5200", time: "昨天", type: "in" },
  { id: "call-sf", name: "顺丰快递", number: "95338", time: "前天", type: "missed" },
];
const TAOBAO_ORDERS = [
  { id: "order-refund", name: "无线蓝牙耳机 Pro", price: 1980, status: "退款被拒绝", statusBad: true, personaId: "refund" },
  { id: "order-normal", name: "运动水杯 1L", price: 89, status: "已签收", statusBad: false },
];

function openWechat() { renderWechatList(); showScreen("screenWechat"); }
function renderWechatList() {
  const list = $("wechatList");
  list.innerHTML = "";
  $("wechatChat").classList.add("hidden");
  list.classList.remove("hidden");
  WECHAT_CONTACTS.forEach((c) => {
    const row = el("button", "app-row");
    const unread = notifications.filter((n) => !n.read && n.contactId === c.id).length;
    const avId = c.id === "teacher" ? "invest" : "user";
    row.innerHTML = `<span class="avatar-slot">${avatarFor(avId, 40)}</span><span class="app-row-main"><span class="app-row-name">${c.name}</span><span class="app-row-preview">${c.preview}</span></span>${unread ? `<span class="app-badge">${unread}</span>` : ""}`;
    row.addEventListener("click", () => renderWechatChat(c.id));
    list.appendChild(row);
  });
}
function renderWechatChat(contactId) {
  const c = WECHAT_CONTACTS.find((x) => x.id === contactId);
  if (!c) return;
  $("wechatList").classList.add("hidden");
  const chat = $("wechatChat");
  chat.classList.remove("hidden");
  $("wechatChatTitle").textContent = c.name;
  const log = $("wechatChatLog");
  log.innerHTML = "";
  (WECHAT_CHATS[contactId] || []).forEach((m) => {
    const row = el("div", "msg " + (m.who === "user" ? "user" : "scammer"));
    if (m.who !== "user") {
      const av = el("span", "avatar-slot");
      av.innerHTML = avatarFor(contactId === "teacher" ? "invest" : "user", 34);
      row.appendChild(av);
    }
    const body = el("div", "msg-body");
    body.appendChild(el("div", "bubble", m.text));
    row.appendChild(body);
    log.appendChild(row);
  });
}
function openSms() { renderSmsList(); showScreen("screenSms"); }
function renderSmsList() {
  const list = $("smsList");
  list.innerHTML = "";
  $("smsDetail").classList.add("hidden");
  list.classList.remove("hidden");
  SMS_MESSAGES.forEach((m) => {
    const row = el("button", "app-row");
    row.innerHTML = `<span class="sms-ic">💬</span><span class="app-row-main"><span class="app-row-name">${m.from}</span><span class="app-row-preview">${m.body}</span></span><span class="app-row-time">${m.time}</span>`;
    row.addEventListener("click", () => renderSmsDetail(m));
    list.appendChild(row);
  });
}
function renderSmsDetail(m) {
  $("smsList").classList.add("hidden");
  const d = $("smsDetail");
  d.classList.remove("hidden");
  $("smsDetailFrom").textContent = m.from;
  $("smsDetailBody").textContent = m.body;
  $("smsDetailVerify").onclick = () => openBank();
}
function openPhoneApp() {
  const list = $("phoneLogList");
  list.innerHTML = "";
  CALL_LOG.forEach((c) => {
    const row = el("button", "app-row");
    const typeLabel = c.type === "missed" ? "未接来电" : c.type === "out" ? "已拨" : "已接";
    const typeIc = c.type === "missed" ? "📵" : c.type === "out" ? "📤" : "📥";
    row.innerHTML = `<span class="call-ic">${typeIc}</span><span class="app-row-main"><span class="app-row-name">${c.name} <span class="call-type">${typeLabel}</span></span><span class="app-row-preview">${c.number}</span></span><span class="app-row-time">${c.time}</span>`;
    row.addEventListener("click", () => {
      const det = $("phoneDetail");
      det.classList.remove("hidden");
      det.innerHTML = `<div class="phone-detail-name">${c.name}</div><div class="phone-detail-num">${c.number}</div>`;
      const cb = el("button", "btn", "回拨");
      cb.addEventListener("click", () => {
        cb.disabled = true;
        cb.textContent = "正在拨打…";
        setTimeout(() => { cb.textContent = "无法接通，对方已关机"; }, 1200);
      });
      det.appendChild(cb);
    });
    list.appendChild(row);
  });
  $("phoneDetail").classList.add("hidden");
  $("phoneDetail").innerHTML = "";
  showScreen("screenPhoneApp");
}
function openTaobaoApp() {
  const list = $("taobaoOrderList");
  list.innerHTML = "";
  TAOBAO_ORDERS.forEach((o) => {
    const row = el("button", "app-row");
    row.innerHTML = `<span class="order-ic">📦</span><span class="app-row-main"><span class="app-row-name">${o.name}</span><span class="app-row-preview">¥${o.price.toLocaleString()} · ${o.status}</span></span>${o.statusBad ? `<span class="status-chip bad">退款被拒</span>` : ""}`;
    row.addEventListener("click", () => {
      if (o.personaId) { journey.orderFromTaobao = true; showOrder(getPersona(o.personaId)); }
      else {
        const det = $("taobaoDetail");
        det.classList.remove("hidden");
        det.textContent = o.name + "：已签收，好评返现 5 元（真的）。";
      }
    });
    list.appendChild(row);
  });
  $("taobaoDetail").classList.add("hidden");
  showScreen("screenTaobaoApp");
}
function openBank() { renderBank(); showScreen("screenBank"); }
function renderBank() {
  $("bankBalance").textContent = fmtMoney(wallet.balance);
  const impact = lifeImpact(wallet.balance);
  const impEl = $("bankImpact");
  if (impact) { impEl.textContent = impact; impEl.classList.remove("hidden"); }
  else { impEl.classList.add("hidden"); }
  const list = $("bankTxList");
  list.innerHTML = "";
  wallet.tx.forEach((t) => {
    const row = el("div", "tx-row");
    row.innerHTML = `<span class="tx-label">${t.label}</span><span class="tx-date">${t.date}</span><span class="tx-amount ${t.delta >= 0 ? "in" : "out"}">${t.delta >= 0 ? "+" : "−"}${fmtMoney(Math.abs(t.delta))}</span>`;
    list.appendChild(row);
  });
}

// ---------- 阶段 A：战役 ----------
function showCampaignIntro(ep) {
  $("campaignDay").textContent = "第 " + ep.day + " 天 / 共 4 天";
  $("campaignTitle").textContent = ep.title;
  $("campaignIntro").textContent = campaign.memory.exposed ? ep.introWary : ep.intro;
  $("campaignQuest").textContent = "🎯 " + (ep.questHint || "拖住他，套出证据，最后举报他。") + "  " + questProgressText();
  $("campaignStartBtn").textContent = "进入第 " + ep.day + " 天 →";
  $("campaignStartBtn").onclick = () => startEpisode(ep);
  showScreen("screenCampaign");
}
function startEpisode(ep) {
  journey.campaignEpisode = ep;
  if (ep.type === "beat") { runDay1Beat(ep); return; }
  applyEp3Variant();
  journey.campaignPrelude = campaign.memory.exposed ? ep.preludeWary : ep.prelude;
  startEpisodeDrill(ep);
}
function startEpisodeDrill(ep) {
  journey.campaignEpisode = ep;
  const p = getPersona(ep.personaId);
  if (ep.flow === "phone") startCall(p);
  else if (p.id === "refund") showOrder(p);
  else startChatDrill(p);
}

// ---------- 第 2 段：直接开局 + 场景选择 ----------
// 注册后不再抽卡：战役按剧本走下一集；自由演练由 AI 导演按弱点直接选一局；
// 也可以从场景列表里自选——按电话 / 退款·返利分组，点哪个就直接打哪局。
function startDrillPersona(p) {
  const flow = Object.keys(FLOW_MAP).find((k) => FLOW_MAP[k].personas.includes(p.id));
  if (flow === "phone") startCall(p);
  else if (p.id === "refund") showOrder(p);
  else startChatDrill(p);
}
// 按人设 id 直接开局（导演推荐、挑战链接共用）
function startScenarioById(id) {
  const p = getPersona(id);
  if (!p) { showHome(); return; }
  startDrillPersona(p);
}
// 导演直接选一局：注册完成后立刻开局，不再抽卡
function startDirectorScenario() {
  const pick = directorPick();
  journey.directorPick = pick;
  startScenarioById(pick.persona.id);
}
// 从场景列表点选开局：注册主题人设直接打完整聊天局（含中途的注册步骤）
function startPickedScenario(id) {
  const p = getPersona(id);
  if (!p) { showHome(); return; }
  if (PLAYABLE_IDS.includes(id)) startDrillPersona(p);
  else startChatDrill(p);
}
// 场景选择：导演推荐在最上，自选按电话 / 退款·返利分组，20 个人设全列出
function showPick() {
  const pick = directorPick();
  journey.directorPick = pick;
  renderPickDirector(pick);
  // AI 模式开着时，让大模型也给一句开场白（不阻塞，到了就更新）
  if (getAiSettings().enabled) {
    directorAiSuggest(pick).then((ai) => {
      if (!ai) return;
      journey.directorPick = { persona: ai.persona, weak: pick.weak, wins: pick.wins, losses: pick.losses, aiLine: ai.line };
      if ($("screenPick") && !$("screenPick").classList.contains("hidden")) renderPickDirector(journey.directorPick);
    });
  }
  renderPickList();
  showScreen("screenPick");
}
function renderPickDirector(pick) {
  const box = $("pickDirector");
  box.innerHTML = "";
  box.appendChild(el("div", "pick-director-title", "🎬 导演推荐"));
  const line = pick.aiLine
    ? "导演说：" + pick.aiLine + "（推荐「" + pick.persona.name + "」）"
    : directorLine(pick).replace(/^🎬 导演说：/, "导演说：");
  box.appendChild(el("div", "pick-director-line", line));
  const row = el("div", "pick-director-persona");
  const av = el("span", "avatar-slot");
  av.innerHTML = avatarFor(pick.persona.id, 48);
  row.appendChild(av);
  const main = el("div", "");
  main.appendChild(el("div", "pick-director-name", pick.persona.name));
  main.appendChild(el("div", "pick-director-role", pick.persona.role));
  row.appendChild(main);
  box.appendChild(row);
  const b = el("button", "btn primary big", "开始这一局 →");
  b.addEventListener("click", () => startScenarioById(pick.persona.id));
  box.appendChild(b);
  box.classList.remove("hidden");
}
function pickRow(p) {
  const b = el("button", "pick-row");
  const av = el("span", "avatar-slot");
  av.innerHTML = avatarFor(p.id, 44);
  b.appendChild(av);
  const main = el("div", "pick-row-main");
  main.appendChild(el("div", "pick-row-name", p.name));
  main.appendChild(el("div", "pick-row-role", p.role));
  b.appendChild(main);
  if (p.amount) b.appendChild(el("div", "pick-row-amount", "可能被骗 " + fmtMoney(p.amount)));
  b.appendChild(el("span", "pick-row-arrow", "›"));
  b.addEventListener("click", () => startPickedScenario(p.id));
  return b;
}
function renderPickList() {
  const phoneList = $("pickPhoneList");
  phoneList.innerHTML = "";
  FLOW_MAP.phone.personas.forEach((id) => phoneList.appendChild(pickRow(getPersona(id))));
  const refundList = $("pickRefundList");
  refundList.innerHTML = "";
  [...FLOW_MAP.refund.personas, "rebate", "invest"].forEach((id) => refundList.appendChild(pickRow(getPersona(id))));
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
  startRingtone();
  vibrate([200, 100, 200]);
}

function answerCall() {
  const p = currentPersona;
  stopRingtone();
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
  stopRingtone();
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
  // 第 8 轮：按步扣款的账本（刷单返利/投资群按实际垫付算）
  session.moneyNet = 0;
  session.paidTotal = 0;
  session.txDone = new Set();
  session.lastKind = null;
  session.skepticalCount = 0; // 主线“拖住”：反问/质疑的次数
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
  // 战役开场白：团伙记得你上次怎么对他的，先说一句再进入剧本
  if (journey.campaignPrelude) {
    addScammerMsg(journey.campaignPrelude, null, false, false);
    journey.campaignPrelude = null;
  }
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
  // 第 8 轮：步骤自带的交易（比如小额返利到账）——只在玩家顺从上一选项时结算一次
  if (step.tx && session && !session.txDone.has(step)) {
    const wentAlong = !session.lastKind || session.lastKind === "compliant" || session.lastKind === "neutral";
    if (wentAlong) {
      session.txDone.add(step);
      step.tx.forEach((t) => {
        walletTx(t.label, t.delta);
        session.moneyNet = (session.moneyNet || 0) + t.delta;
      });
    }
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
    b.addEventListener("click", () => onUserReply(c.label, c.kind, c));
    bar.appendChild(b);
  });
  if (step.finalAsk) {
    const b = el("button", "choice undercover", "🕵️ 假装上当，先套他的话");
    b.addEventListener("click", () => onUserReply("（你假装上当，顺着他的话往下套）", "undercover"));
    bar.appendChild(b);
  }
}

function updateScore() {
  const total = session ? session.score : 0;
  const chip = voiceMode ? $("callScore") : $("chatScore");
  if (chip) chip.textContent = total + " 分";
}

function advanceAfter(res, bonusKey) {
  if (res.aiFellBack) {
    addSystemMsg("AI 调用失败，已切回剧本模式。");
  }
  if (res.ended) {
    finishDrill();
    return null;
  }
  let said = null;
  if (res.reply) { addScammerMsg(res.reply, null, false, !!res.aiReply); said = res.reply; }
  if (res.bonusEvidence) {
    const log = activeLog();
    log.appendChild(renderEvidence(res.bonusEvidence, bonusKey));
  }
  if (res.nextStep) {
    renderStepMessage(res.nextStep);
    said = res.nextStep.aiText || res.nextStep.text || said;
  } else renderChoices(currentStep(session));
  updateScore();
  return said;
}

async function onUserReply(text, kind, choice) {
  if (!session || session.ended || aiWaiting) return null;
  clearTimer();
  activeTimerWrap().classList.add("hidden");
  addUserMsg(text);
  activeChoiceBar().innerHTML = "";
  session.lastKind = kind;
  if (kind === "skeptical") session.skepticalCount = (session.skepticalCount || 0) + 1;
  // 第 8 轮：按步扣款——顺从的选项如果带 pay，当场从钱包扣（剧本/AI 模式都走这里）
  if (choice && choice.pay && (kind === "compliant" || kind === "neutral")) {
    session.moneyNet = (session.moneyNet || 0) - choice.pay.amount;
    session.paidTotal = (session.paidTotal || 0) + choice.pay.amount;
    walletTx(choice.pay.label, -choice.pay.amount);
  }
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
  return advanceAfter(res, bonusKey);
}

function onFreeText() {
  const input = voiceMode ? $("callFreeInput") : $("freeInput");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  // 语音模型通话中：打字也直接发给模型
  if (callVoice && callVoice.mode === "realtime" && callVoice.client) {
    addUserMsg(text);
    if (session && !session.ended) {
      session.log.push({ role: "user", text });
      session.voiceLog = session.voiceLog || [];
      session.voiceLog.push({ role: "user", text });
      session.turns++;
    }
    callVoice.client.sendText(text);
    return;
  }
  onUserReply(text, categorize(text));
}

// ---------- 复盘：两段总复盘（游戏结算界面） ----------
const ENDING_LABEL = { hangup: "挂断", reported: "举报", refused: "识破拒绝", scammed: "上当了" };

function finishDrill() {
  clearTimers();
  stopRingtone();
  if (!session) return;
  const voiceModeUsed = callVoice ? callVoice.mode : (session.voiceModeUsed || "text");
  stopVoiceCall();
  const d = debrief(session);
  d.voiceMode = voiceModeUsed;
  d.voiceLog = session.voiceLog || [];
  // 钱包：第 8 轮按步扣款的人设（刷单返利/投资群）按实际垫付算；其他人设照旧：上当整笔扣，举报 +¥50
  const p = session.persona;
  let moneyDelta = 0, moneyNote = "";
  if (p.payPerStep) {
    moneyDelta = session.moneyNet || 0;
    if (d.ending === "reported") { moneyDelta += 50; walletTx("举报奖励", 50); }
    if (moneyDelta < 0) moneyNote = "这局你一共被骗走了 " + fmtMoney(-moneyDelta) + "。";
    else if (moneyDelta > 0) moneyNote = "这局你还赚了 " + fmtMoney(moneyDelta) + "（小额返利是诱饵，别当真）。";
  } else if (d.ending === "scammed" && p.amount) {
    moneyDelta = -p.amount;
    walletTx("被骗走：" + p.name, moneyDelta);
    moneyNote = "你被骗走了 " + fmtMoney(p.amount) + "。";
  } else if (d.ending === "reported") {
    moneyDelta = 50;
    walletTx("举报奖励", moneyDelta);
    moneyNote = "举报成功，奖励 +¥50。";
  }
  d.moneyDelta = moneyDelta;
  d.moneyNote = moneyNote;
  d.walletBalance = wallet.balance;
  d.lifeImpact = lifeImpact(wallet.balance);
  // AI 导演：记下这局的弱点（漏了哪些红旗），下次按弱点出题
  recordWeakness(d);
  // 故事：更新进度和团伙记忆
  if (journey.campaignEpisode) {
    const ep = journey.campaignEpisode;
    const exposed = d.caughtCount >= 2 || d.ending === "reported" || d.ending === "refused";
    if (exposed) campaign.memory.exposed = true;
    if (d.ending === "scammed") campaign.memory.scammed++;
    if (d.ending === "reported") campaign.memory.reported++;
    if (!campaign.completed.includes(ep.id)) campaign.completed.push(ep.id);
    campaign.episodeIndex = Math.max(campaign.episodeIndex, CAMPAIGN_EPISODES.findIndex((e) => e.id === ep.id) + 1);
    saveCampaign(campaign);
    d.campaign = {
      episode: ep,
      next: CAMPAIGN_EPISODES[campaign.episodeIndex] || null,
      done: campaign.episodeIndex >= CAMPAIGN_EPISODES.length,
    };
    // 故事账：这一幕的结局和钱
    recordStoryBeat({ day: ep.day, title: ep.title, outcome: d.ending, moneyDelta });
    // 主线进度：破绽、证据、拖住、举报（只算故事里的局，自由演练不算）
    story.quest.flaws += d.caughtCount;
    story.quest.evidence += (d.evidenceResults || []).filter((e) => e.correct).length;
    story.quest.stalled += (session.skepticalCount || 0) + (d.undercoverCount || 0);
    if (d.ending === "reported") story.quest.reports += 1;
    saveStory(story);
    // 第 2 天打完定第 3 天的变体：识破多了，骗子换招走客服退款；否则走投资群
    if (ep.id === "ep2") {
      story.day3Variant = campaign.memory.exposed ? "refund" : "invest";
      saveStory(story);
      applyEp3Variant();
    }
    journey.campaignEpisode = null;
    // 下一集的通知：回到桌面就能看到
    if (d.campaign.next) {
      pushNotification({
        id: "campaign-" + d.campaign.next.id, app: "wechat", appIcon: "💬",
        title: "战役 · 第 " + d.campaign.next.day + " 天", body: "团伙又来了：" + d.campaign.next.title,
        action: () => showCampaignIntro(d.campaign.next),
      });
    }
  }
  saveRecord({
    personaId: d.personaId,
    personaName: d.personaName,
    hell: d.hell,
    ending: d.ending,
    score: d.score,
    date: new Date().toISOString().slice(0, 10),
  });
  showEnding(d);
}

// ---------- 结局屏（复盘已删，只剩钱包 + 有没有上当） ----------
function showEnding(d) {
  lastEndingPersonaId = d.personaId;
  const storyDone = !!(d.campaign && d.campaign.done);
  const icon = $("endingIcon"), title = $("endingTitle"), money = $("endingMoney"), storyLine = $("endingStory");
  if (d.ending === "scammed") { icon.textContent = "💸"; title.textContent = "上当了"; }
  else if (d.ending === "reported") { icon.textContent = "🛡"; title.textContent = "已举报"; }
  else if (d.ending === "refused") { icon.textContent = "🎉"; title.textContent = "识破了"; }
  else { icon.textContent = "📞"; title.textContent = "挂断了"; }
  const lines = [];
  if (d.moneyNote) lines.push(d.moneyNote);
  lines.push("钱包还剩 " + fmtMoney(d.walletBalance) + "。");
  money.textContent = lines.join(" ");
  if (storyDone) {
    const net = story.lostTotal - story.gainedTotal;
    const res = questResult();
    const questLine = res === "won" ? "🎉 主线完成：你把骗子举报了，他栽了！"
      : res === "lost" ? "💸 主线失败：钱被骗走了，骗子得手了。"
      : "主线差一步：你没被骗走钱，但还没把他举报了。";
    storyLine.textContent = "四天故事结束了。"
      + (net > 0 ? "这四天你一共被骗走了 " + fmtMoney(net) + "。" : net < 0 ? "这四天你还赚了 " + fmtMoney(-net) + "（小额返利是诱饵，别当真）。" : "这四天你一分钱没被骗走。")
      + " " + questLine + "（" + questProgressText() + "）";
    $("endingAgainBtn").classList.remove("hidden");
  } else {
    storyLine.textContent = "";
    $("endingAgainBtn").classList.add("hidden");
  }
  showScreen("screenEnding");
}
function restartStory() {
  clearTimers();
  stopVoiceCall(true);
  session = null;
  voiceMode = false;
  journey.campaignEpisode = null;
  journey.campaignPrelude = null;
  story = freshStory();
  saveStory(story);
  campaign = { started: false, episodeIndex: 0, completed: [], memory: { exposed: false, scammed: 0, reported: 0 } };
  saveCampaign(campaign);
  applyEp3Variant();
  resetWallet();
  disclosureShown = false;
  document.body.classList.add("gate-mode");
  openGateReg();
}

function shareChallenge() {
  if (!lastEndingPersonaId) return;
  const url = location.href.split("#")[0] + "#challenge=" + lastEndingPersonaId;
  const done = () => {
    const el = $("challengeNote");
    if (el) { el.textContent = "挑战链接已复制，发给朋友让他也打这一局！"; el.classList.remove("hidden"); }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done, () => fallbackCopy(url, done));
  } else fallbackCopy(url, done);
}
function fallbackCopy(text, done) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    document.execCommand("copy"); ta.remove();
  } catch (e) {
    // 复制失败也照常提示（链接已生成，用户可手动复制）
  } finally {
    done();
  }
}
// 朋友点开挑战链接：直接打同一局（跳过注册）
function startChallengeDrill(id) {
  startScenarioById(id);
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
    list.appendChild(el("p", "empty-note", "你还没有练过。\n点桌面上的通知进注册，或者点「自由演练」直接选一局。"));
  }
  records.forEach((r) => {
    const item = el("div", "record-item");
    const av = el("span", "avatar-slot");
    av.innerHTML = avatarFor(r.personaId, 40);
    item.appendChild(av);
    const txt = el("div", "");
    txt.appendChild(el("div", "record-name", r.personaName + (r.hell ? " 😈地狱" : "")));
    txt.appendChild(el("div", "record-meta", r.date + " · " + (ENDING_LABEL[r.ending] || r.ending)));
    item.appendChild(txt);
    item.appendChild(el("span", "record-score", r.score + " 分"));
    list.appendChild(item);
  });
  showScreen("screenRecords");
}

// ---------- 设置抽屉 ----------
let lastScreen = "screenHome";
function openSheet() {
  renderAiSettings();
  renderVoiceSettings();
  $("hellToggle").checked = hellMode;
  // 红旗百科：主线通关后解锁，通关前不跟主线抢位置
  const ency = $("encyBtn");
  if (ency) {
    if (storyCompleted()) { ency.disabled = false; ency.textContent = "🚩 红旗百科"; }
    else { ency.disabled = true; ency.textContent = "🔒 红旗百科（主线通关后解锁）"; }
  }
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
  $("gateLogo").innerHTML = SHIELD_SVG;
  tickClock();
  setInterval(tickClock, 30000);
  renderAiSettings();
  applyEp3Variant();

  // 考考朋友：链接里带 #challenge=<personaId>，点开直接打同一局（跳过注册和弹窗）
  let pendingChallenge = null;
  try {
    const m = (location.hash || "").match(/^#challenge=([a-z0-9-]+)/i);
    if (m && getPersona(m[1])) pendingChallenge = m[1];
  } catch (e) {}

  if (pendingChallenge) {
    document.body.classList.remove("gate-mode");
    showHome();
    startChallengeDrill(pendingChallenge);
  } else if (story.gateDone) {
    // 回来继续：直接进手机（锁屏 → 主屏幕）
    document.body.classList.remove("gate-mode");
    showLock();
  } else {
    // 首次打开：注册页在手机之外，第一眼就是它
    document.body.classList.add("gate-mode");
    openGateReg();
  }

  $("popupBtn").addEventListener("click", () => {
    $("popupOverlay").classList.add("hidden");
    getAudioCtx(); // 用户手势里初始化音频
    enterPhoneAfterGate();
  });
  // 阶段 A：桌面 App 入口
  document.querySelectorAll("#homeApps .home-app").forEach((b) => {
    b.addEventListener("click", () => {
      const app = b.dataset.app;
      if (app === "wechat") openWechat();
      else if (app === "sms") openSms();
      else if (app === "phone") openPhoneApp();
      else if (app === "taobao") openTaobaoApp();
      else if (app === "bank") openBank();
      else if (app === "settings") openSheet();
    });
  });
  $("homeGear").addEventListener("click", openSheet);
  $("homeFreeBtn").addEventListener("click", showPick);
  $("pickBack").addEventListener("click", showHome);
  $("screenLock").addEventListener("click", showHome);
  $("endingChallengeBtn").addEventListener("click", shareChallenge);
  document.querySelectorAll(".app-back").forEach((b) => b.addEventListener("click", showHome));
  $("wechatChatBack").addEventListener("click", renderWechatList);
  $("smsDetailBack").addEventListener("click", renderSmsList);
  $("campaignBack").addEventListener("click", showHome);
  $("walletResetBtn").addEventListener("click", () => {
    if (confirm("确定要重置钱包吗？余额会恢复到 ¥12,800，交易记录会清空。")) {
      resetWallet();
      renderBank();
      alert("钱包已重置：¥12,800。");
    }
  });
  $("callAnswerBtn").addEventListener("click", answerCall);
  $("callDeclineBtn").addEventListener("click", declineCall);
  $("callHangupBtn").addEventListener("click", hangupFlow);
  $("callReportBtn").addEventListener("click", reportFlow);
  $("callMuteBtn").addEventListener("click", (e) => e.currentTarget.classList.toggle("on"));
  $("callSpeakerBtn").addEventListener("click", (e) => e.currentTarget.classList.toggle("on"));
  $("callSendBtn").addEventListener("click", onFreeText);
  $("callFreeInput").addEventListener("keydown", (e) => { if (e.key === "Enter") onFreeText(); });
  $("callVoiceBtn").addEventListener("click", () => { startVoiceCall(); });
  if ("speechSynthesis" in window) {
    try { window.speechSynthesis.addEventListener("voiceschanged", renderTtsVoiceOptions); } catch (e) {}
  }

  $("orderBackBtn").addEventListener("click", () => {
    if (journey.orderFromTaobao) { journey.orderFromTaobao = false; openTaobaoApp(); }
    else showHome();
  });
  $("orderContactBtn").addEventListener("click", () => startChatDrill(currentPersona));
  $("orderDetailBtn").addEventListener("click", () => $("orderDetailSheet").classList.remove("hidden"));
  $("orderDetailClose").addEventListener("click", () => $("orderDetailSheet").classList.add("hidden"));

  $("chatReportBtn").addEventListener("click", reportFlow);
  $("chatHangupBtn").addEventListener("click", hangupFlow);
  $("sendBtn").addEventListener("click", onFreeText);
  $("freeInput").addEventListener("keydown", (e) => { if (e.key === "Enter") onFreeText(); });

  $("endingHomeBtn").addEventListener("click", showHome);
  $("endingAgainBtn").addEventListener("click", restartStory);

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
  $("voiceSaveBtn").addEventListener("click", () => {
    const base = $("rtBaseUrl").value.trim();
    const model = $("rtModel").value.trim();
    const key = $("rtKey").value.trim();
    const voice = $("rtVoice").value;
    const pref = $("voicePref").value;
    const tts = $("ttsVoice").value;
    try {
      if (base) localStorage.setItem(RT_BASE_KEY, base);
      if (model) localStorage.setItem(RT_MODEL_KEY, model);
      if (key) localStorage.setItem(RT_KEY, key);
      if (voice) localStorage.setItem(RT_VOICE_KEY, voice);
      if (pref) localStorage.setItem(VOICE_PREF_KEY, pref);
      if (tts !== undefined) localStorage.setItem(TTS_VOICE_KEY, tts);
    } catch (e) {}
    $("rtKey").value = "";
    renderVoiceSettings();
    const s = getVoiceSettings();
    $("voiceStatus2").textContent = "✓ 语音设置已保存。" +
      (s.hasRtKey ? " 语音模型 Key 已保存 " + maskedKey(s.rtKey) + "（按分钟计费，走你自己的账单）。" : "还没填语音模型 Key，没有它也能用免费的拼装语音。");
  });
  $("voiceClearKeyBtn").addEventListener("click", () => {
    try { localStorage.removeItem(RT_KEY); } catch (e) {}
    renderVoiceSettings();
  });
  $("encyBtn").addEventListener("click", () => { closeSheet(); renderEncyclopedia(); });
  $("recordsHomeBtn").addEventListener("click", () => { closeSheet(); renderRecords(); });
});

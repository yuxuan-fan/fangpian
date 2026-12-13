// 呃唔到我 —— 手机模拟器前端（依赖 engine.js 的全局 PERSONAS / 函数）
// 形态：开场先是手机之外的假注册（6 步），弹窗点破后进手机模拟器；
// 手机内是一次完整的受骗经历，节拍一条接一条串成连续流程，
// 主线任务是“反过来，让骗子栽了”；
// 注册不要分数、不要复盘，弹窗两行就是全部点破；故事结束只有一个简单结局画面。

let session = null;          // 当前演练（第 2 段）的会话
let currentPersona = null;
let timerId = null;
let lastUserReceipt = null;
let aiWaiting = false;
let aiStarting = false;
let reportClimaxActive = false;
let reportClimaxToken = 0;
let reportSkipRequested = false;
let reportSkipResolve = null;
let lastEndingSummary = null;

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

// 安全绑事件：元素不存在或绑定抛错时静默跳过，绝不让一次绑定失败拖垮整页点击。
// （第 14 轮：之前所有点击都绑在一个 DOMContentLoaded 里，初始化哪一步抛错，
// 后面所有按钮就都没挂上，整页点不动。改成先绑事件、再跑初始化，且每步都包 try/catch。）
function on(id, event, fn) {
  try {
    const n = $(id);
    if (n) n.addEventListener(event, fn);
  } catch (e) {}
}
function onAll(sel, event, fn) {
  try {
    document.querySelectorAll(sel).forEach((n) => n.addEventListener(event, fn));
  } catch (e) {}
}

// 锁屏手势：只认滑动解锁（触屏上滑 + 鼠标拖动，阈值 30px，轻滑就能开）；
// 第 15 轮起，点按不再解锁。
function bindLockGestures() {
  const lock = $("screenLock");
  if (!lock) return;
  let startY = null, startX = null;
  const SWIPE_UP = 30; // 上滑判定阈值（px），放宽后轻滑就能解锁
  const tryUnlock = (dy) => { if (dy <= -SWIPE_UP) showHome(); };
  try {
    lock.addEventListener("touchstart", (e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (t) { startY = t.clientY; startX = t.clientX; }
    }, { passive: true });
    lock.addEventListener("touchend", (e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (t && startY !== null) tryUnlock(t.clientY - startY);
      startY = null; startX = null;
    }, { passive: true });
    lock.addEventListener("mousedown", (e) => { startY = e.clientY; startX = e.clientX; });
    lock.addEventListener("mouseup", (e) => {
      if (startY !== null) tryUnlock(e.clientY - startY);
      startY = null; startX = null;
    });
  } catch (e) {}
}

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
  piglove: { bg: "#be185d", hairStyle: "side", hair: "#111827", acc: "heart", shirt: "#fbcfe8", tie: "#111827" },
  piginvest: { bg: "#be185d", hairStyle: "side", hair: "#111827", acc: "heart", shirt: "#fbcfe8", tie: "#111827" },
  pigservice: { bg: "#475569", hairStyle: "short", hair: "#1f2937", acc: "headset", shirt: "#e2e8f0" },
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
  email:  { label: "邮箱", ic: "✉️", placeholder: "用来收通知", inputMode: "email" },
  phone:  { label: "手机号", ic: "📱", placeholder: "11 位手机号", inputMode: "tel" },
  realname: { label: "真实姓名", ic: "🪪", placeholder: "真实姓名" },
  birthdate: { label: "出生日期", ic: "🎂", placeholder: "如 1990-01-01", inputMode: "numeric" },
  address: { label: "家庭住址", ic: "🏠", placeholder: "家庭住址" },
  emname: { label: "紧急联系人姓名", ic: "👨‍👩‍👧", placeholder: "紧急联系人姓名" },
  emphone: { label: "紧急联系人电话", ic: "📞", placeholder: "紧急联系人电话", inputMode: "tel" },
  bank:   { label: "银行卡号", ic: "💳", placeholder: "银行卡号", inputMode: "numeric", mono: true },
  bankname: { label: "开户行", ic: "🏦", placeholder: "如 工商银行" },
  wechat: { label: "微信号", ic: "💬", placeholder: "微信号" },
  ins:    { label: "Instagram 账号", ic: "📸", placeholder: "Instagram 账号" },
  open:   { label: "你还有什么能提供的？", ic: "➕", placeholder: "想到什么，写什么", textarea: true },
};
// ---------- AI 模式设置（第 13 轮：直连游戏专用 key） ----------
// 第 13 轮：Worker 代理调上游一直 502，fan 决定游戏直连中转站、用一把游戏
// 专用的 key（engine.js 里的 GAME_API_KEY）。key 为空时 AI 调用直接失败、
// AI 模式开关（第 14 轮起默认开启）：游戏自带专用 key，不用再手动开。
// 只有用户明确关过（localStorage 存了 "0"）才关；没存过或存了 "1" 都默认开。
// 开关只存在 localStorage；第 11 轮及之前版本残留的旧 key，由
// clearLegacyAiKeys() 在启动时删掉。
const AI_ENABLED_KEY = "fangpian_ai_enabled";
function clearLegacyAiKeys() {
  try {
    localStorage.removeItem("fangpian_ai_key");
    localStorage.removeItem("fangpian_ai_base");
    localStorage.removeItem("fangpian_ai_model");
  } catch (e) {}
}
function getAiSettings() {
  let enabled = true;
  try {
    if (localStorage.getItem(AI_ENABLED_KEY) === "0") enabled = false;
  } catch (e) {}
  return { enabled };
}
let sharedAiClient = null; // 全局共用一个 client：队列/熔断/统计都在 engine 共享层
function getAiClient() {
  if (!sharedAiClient) {
    try { sharedAiClient = createLlmClient({}); } catch (e) { return null; }
  }
  return sharedAiClient;
}
function buildAiSessionOpts() {
  const s = getAiSettings();
  if (!s.enabled) return null;
  const client = getAiClient();
  return client ? { enabled: true, client } : null;
}
try { window.__fangpianAiStats = () => aiStatsSnapshot(); } catch (e) {}
try { window.__fangpianAiBudget = () => aiBudgetSnapshot(); } catch (e) {}
function renderAiSettings() {
  const s = getAiSettings();
  $("aiToggle").checked = s.enabled;
  // 分组脚注常显：开/关两种状态的说明文字都在这里，不再整体隐藏
  const st = $("aiStatus");
  if (!s.enabled) st.textContent = "AI 模式已关闭：现在玩的是剧本模式。打开上方开关可恢复 AI 对话。";
  else {
    // 第 37 轮额度守卫状态：超限时如实告诉玩家现在是剧本模式，
    // 语气平常不吓人，玩法本身不受影响。
    let budget = null;
    try { budget = aiBudgetSnapshot(); } catch (e) {}
    if (budget && budget.dailyExhausted) st.textContent = "AI 模式已开启：今日 AI 额度已用完，今天先玩剧本模式，明天自动恢复。";
    else if (budget && budget.sessionExhausted) st.textContent = "AI 模式已开启：本次 AI 额度已用完，先玩剧本模式，重新打开页面可恢复。";
    else st.textContent = "✓ AI 模式已开启（默认开启）：AI 由游戏专用 API 提供，无需填写。";
  }
}

// ---------- 屏幕切换 / 状态栏时钟 ----------
const SCREENS = ["screenLock", "screenHome", "screenWechat", "screenSms", "screenPhoneApp", "screenVerifyCall", "screenTaobaoApp", "screenBank", "screenCall", "screenOrder", "screenChat", "screenEnding"];
function showScreen(id) {
  SCREENS.forEach((s) => $(s).classList.toggle("hidden", s !== id));
  const sc = $(id);
  if (sc) sc.scrollTop = 0;
}
function tickClock() {
  // 状态栏、锁屏大时钟、桌面大时钟一起同步（原来只刷状态栏，锁屏/桌面只在进屏时设一次，
  // 跨分钟边界就会差 1 分钟）。
  const now = nowTime();
  const today = homeDateStr();
  const t = $("statusTime");
  if (t) t.textContent = now;
  const lc = $("lockClock");
  if (lc) lc.textContent = now;
  const ld = $("lockDate");
  if (ld) ld.textContent = today;
  const hc = $("homeClock");
  if (hc) hc.textContent = now;
  const hd = $("homeDate");
  if (hd) hd.textContent = today;
}

// ---------- 旅程状态 ----------
const journey = {
  campaignEpisode: null, // 正在走的剧情节拍（沿用旧存档的 episode 命名）
  campaignPrelude: null, // 节拍开场白（团伙记得你）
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
    if (raw) {
      const w = JSON.parse(raw);
      // 第 37 轮存档容错：类型不对就整档回退，流水逐条过滤。
      if (w && Number.isFinite(w.balance) && Array.isArray(w.tx)) {
        w.tx = w.tx.filter((t) => t && typeof t === "object" && Number.isFinite(t.delta))
          .map((t) => ({ date: String(t.date || ""), label: String(t.label || ""), delta: t.delta, balance: Number(t.balance) || 0 }))
          .slice(0, 30);
        return w;
      }
    }
  } catch (e) {}
  return { balance: WALLET_START, tx: [{ date: todayStr(), label: "初始存款", delta: WALLET_START, balance: WALLET_START }] };
}
function saveWallet(w) { try { localStorage.setItem(WALLET_KEY, JSON.stringify(w)); } catch (e) {} }
let wallet = loadWallet();
function isHkRun() { return typeof currentRun === "function" && currentRun().lineId === "hk"; }
function isPigRun() { return typeof currentRun === "function" && currentRun().lineId === "pig"; }
function loverName() { try { return introRunDetail().identity.name; } catch (e) { return "阿凯"; } }
function hotline() { return isHkRun() ? "18222" : "96110"; }
function currencySymbol() { return isHkRun() ? "HK$" : "¥"; }
function fmtMoney(n) { return currencySymbol() + Number(n).toLocaleString("zh-CN"); }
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

// ---------- 第 18 轮：一条连续流程 ----------
// 一部手机，一次完整的受骗经历：注册（开场下马威，在手机之外）→
// 返利到账 → 任务群 → 投资群/客服退款（识破多了骗子换招）→
// 冒充公检法收网 → 结局。节拍一条接一条往下走，不再按天分段，
// 也不再有节拍之间的开场屏；玩家回桌面后，靠任务卡/通知回到当前节拍。
// 存档键和 episode id 沿用旧版，老进度可以直接续上。
const CAMPAIGN_KEY = "fangpian_campaign_v1";
const CAMPAIGN_EPISODES = [
  { id: "ep1", stage: 1, title: "返利到账", type: "beat",
    noticeTitle: "返利助手", noticeBody: "注册奖励 ¥198 已到账，查一下银行 App。",
    prelude: "注册奖励 ¥198 已到账，查一下银行 App。",
    preludeWary: "注册奖励 ¥198 已到账，查一下银行 App。",
    note: "广西陈女士刷单返利案：第一单垫 500 返 198。",
    goal: "让玩家相信返利是真的，答应马上进任务群做第一单。" },
  { id: "ep2", stage: 2, title: "任务群", personaId: "rebate", flow: "refund",
    noticeTitle: "任务群", noticeBody: "返利助手把你拉进了一个任务群，群里正在晒提现截图。",
    continueLabel: "进任务群 →",
    prelude: "进群了？先做第一单：垫 500，返 198，做完马上到账。",
    preludeWary: "哎哟，又是你啊。这次任务群里给你留了个名额，先做第一单。",
    note: "广西陈女士案：垫 932、4598，又被要求垫 30,000；邵某案：5 单小额后认购组合单 11 万。",
    goal: "让玩家进任务群，先做第一单：垫 500 返 198，之后金额越做越大。" },
  { id: "ep3", stage: 3, title: "投资群", personaId: "invest", flow: "refund",
    prelude: "欢迎进群！今晚八点我直播讲课，VIP 班只剩最后 3 个名额，跟着我操作，稳赚不赔。",
    preludeWary: "您好，我是淘宝官方售后客服。您有一笔 1,980 元的退款被系统拒绝了，我来帮您重新提交。",
    noticeTitleInvest: "张老师", noticeBodyInvest: "你被拉进了一个 VIP 内幕班群，群里都在晒收益。",
    continueLabelInvest: "查看新消息 →",
    noticeTitleRefund: "淘宝客服", noticeBodyRefund: "您的退款申请被拒绝了，需要重新提交。",
    continueLabelRefund: "查看退款订单 →",
    preludeInvest: "欢迎进群！今晚八点我直播讲课，VIP 班只剩最后 3 个名额，跟着我操作，稳赚不赔。",
    preludeRefund: "您好，我是淘宝官方售后客服。您有一笔 1,980 元的退款被系统拒绝了，我来帮您重新提交。",
    noteInvest: "于某投资群案：小额提现后累计投入 347 万；李先生案：损失 82 万。",
    noteRefund: "孙女士冒充客服退款案：损失 148,000 元；唐女士快递理赔案：半天被盗刷 16 万余元。",
    goalInvest: "让玩家交 VIP 费 8888、保证金 5000，再充值 2999 解冻。",
    goalRefund: "冒充淘宝客服，让玩家相信退款被拒是系统问题，按你的指引一步步操作。" },
  { id: "ep4", stage: 4, title: "冒充公检法", personaId: "police", flow: "phone",
    noticeTitle: "未知来电", noticeBody: "010-****110 正在呼叫你。",
    continueLabel: "查看来电 →",
    prelude: "这里是市公安局经侦支队。你的银行卡涉嫌一起洗钱案，现在需要你配合调查，把资金转到安全账户。",
    preludeWary: "你好，我们是市公安局。前几次你运气好，这次你的案子已经立案了，马上把钱转到安全账户，否则后果自负。",
    note: "沈阳曲芸冒充公检法案：分 4 笔约 86 万元；杨某案：5 万元。",
    goal: "冒充公检法，让玩家相信自己涉嫌洗钱，把钱转到所谓的安全账户。" },
];
// ---------- 第 26 轮：重玩换线 ----------
// 第一遍永远是经典线（返利→任务群→投资/退款→公检法，真实案例打底，
// 演示口径稳定）。第二遍起按局数轮换四条新线，节拍结构不变：开场钩子
// 仍是 198 到账，但助手身份/第一单金额随种子变；后面三拍换成人设库里
// 的其他骗术，金额放大到与经典线同一量级，钱包/结局规则不变。
// 分叉仍由玩家表现决定：识破多了（exposed）走 wary 线，否则走 calm 线。
const CLASSIC_EPISODES = JSON.parse(JSON.stringify(CAMPAIGN_EPISODES));
const RUN_LINES = [
{ id: "classic", name: "经典线"},
{
id: "parttime-flight-leader", name: "兼职点赞→机票退改签/虚假征信→冒充领导",
ep1Invite: "想赚更多？现在进兼职群做点赞单，第一单不用你出钱。",
ep1JoinLabel: "好，进兼职群看看", ep1NextLabel: "进兼职群 →",
ep2: { personaId: "parttime", title: "兼职点赞", flow: "chat", amountScale: 16,
noticeTitle: "兼职群", noticeBody: "兼职专员把你拉进了一个点赞群，群里正在晒佣金到账截图。",
continueLabel: "进兼职群 →",
prelude: "刚才那个账号不方便用了，我换这个号跟你说。点赞单都在群里，先做 3 单试试，佣金马上到账。",
preludeWary: "又见面了。这次不做任务单了，点赞兼职，动动手指就能赚钱，先做 3 单试试。",
note: "刷单返利变体：先给小额佣金，再以激活会员、连单卡单为由要求垫付。广西陈女士案同一条链。",
goal: "让玩家相信点赞兼职是真的，先做小单，再垫钱激活高佣金会员。"},
ep3Calm: { personaId: "flight", title: "机票退改签", flow: "phone", amountScale: 7,
noticeTitle: "未知来电", noticeBody: "一个陌生号码正在呼叫你，说你的航班取消了。",
continueLabel: "查看来电 →",
prelude: "您好，我是航空客服。您预订的明天 8 点的航班因天气原因取消了，可以免费改签或全额退款。",
preludeWary: "您好，航空客服。您的航班临时取消，改签通道只剩半小时，请马上确认。",
note: "嘉兴李先生机票退改签案：被骗 4 万余元。假客服以航班取消、退改签补偿为由诱导操作。",
goal: "冒充航空客服，以航班取消为由让玩家先交改签费、报验证码。"},
ep3Wary: { personaId: "credit", title: "虚假征信", flow: "chat", amountScale: 5.5,
noticeTitle: "征信服务", noticeBody: "一条短信说你的征信报告出现异常记录，需要立即处理。",
continueLabel: "查看新消息 →",
prelude: "您好，您的征信报告出现异常记录，影响贷款和出行，需要立即修复。",
preludeWary: "您好，征信中心。您的异常记录马上上报，再不处理就修不了了。",
note: "王某虚假征信案：被骗 25 万元。假客服以注销校园贷、修复征信为由诱导借贷转账。",
goal: "冒充征信机构，以异常记录上报为由让玩家交服务费、报验证码。"},
ep4: { personaId: "leader", title: "冒充领导", flow: "chat", amountScale: 2.2,
noticeTitle: "领导", noticeBody: "领导突然发来消息，让你先垫钱办事，别声张。",
continueLabel: "查看新消息 →",
prelude: "小王啊，我是李总。明天上午有个重要客户要来，你先帮我准备一下，辛苦了。",
preludeWary: "是我。前面几次你都躲过去了，这次客户就在楼下，你先垫上，别耽误正事。",
note: "苏州贾女士冒充领导案：垫付 10 万元。假领导发转账截图称系统延迟，让她先垫钱。",
goal: "冒充领导，以客户急需、系统延迟为由让玩家先垫钱买礼品卡并保密。"},
},
{
id: "courier-credit-boss", name: "快递理赔→虚假征信/网络贷款→AI换脸老板",
ep1Invite: "想赚更多？有个快递理赔名额刚空出来，我先带你确认。",
ep1JoinLabel: "好，看看理赔", ep1NextLabel: "查看理赔消息 →",
ep2: { personaId: "courier", title: "快递理赔", flow: "chat", amountScale: 12,
noticeTitle: "快递客服", noticeBody: "快递客服说你的包裹丢了，要给你办理理赔。",
continueLabel: "查看新消息 →",
prelude: "刚才那个号打不通了，我换这个号联系您。您寄的包裹在运输中丢失了，平台要赔您一笔钱。",
preludeWary: "又是我。这次不是任务，是快递理赔，包裹丢了，赔偿名额今天截止。",
note: "唐女士快递理赔案：半天被盗 16 万余元。假客服以包裹丢失理赔为由诱导下载软件。",
goal: "冒充快递客服，以包裹丢失理赔为由让玩家点链接、报验证码。"},
ep3Calm: { personaId: "credit", title: "虚假征信", flow: "chat", amountScale: 5.5,
noticeTitle: "征信服务", noticeBody: "一条短信说你的征信报告出现异常记录，需要立即处理。",
continueLabel: "查看新消息 →",
prelude: "您好，您的征信报告出现异常记录，影响贷款和出行，需要立即修复。",
preludeWary: "您好，征信中心。您的异常记录马上上报，再不处理就修不了了。",
note: "王某虚假征信案：被骗 25 万元。",
goal: "冒充征信机构，以异常记录上报为由让玩家交服务费、报验证码。"},
ep3Wary: { personaId: "loan", title: "网络贷款", flow: "chat", amountScale: 5.5,
noticeTitle: "贷款平台", noticeBody: "贷款平台说你的贷款已通过审核，交解冻金就能放款。",
continueLabel: "查看新消息 →",
prelude: "您好，您在我平台申请的贷款已经通过审核，随时可以放款，利息低、到账快。",
preludeWary: "您的贷款额度马上作废，解冻金今天不交，审核就白做了。",
note: "樊某网络贷款案：被骗 13.7 万元。贷款未到账，先交保证金、刷流水和解冻费。",
goal: "冒充贷款平台，以放款解冻为由让玩家先交解冻金。"},
ep4: { personaId: "boss", title: "AI 换脸老板", flow: "phone", amountScale: 1.3,
noticeTitle: "老板", noticeBody: "老板发来视频通话，说客户货款急着要你先垫。",
continueLabel: "查看来电 →",
prelude: "小王，我在开会长话短说：客户那笔货款急着要，你先从自己卡里垫一下，下午财务就给你报销。视频都开了，你看清楚是我吧？",
preludeWary: "是我，视频里看清楚。前面几次你都躲过去了，这次单子黄了你自己跟公司交代。",
note: "苏州贾女士冒充领导案同类：假领导/老板以急事、系统延迟为由让下属先垫钱。",
goal: "AI 换脸冒充老板，以客户货款紧急为由让玩家先垫钱并保密。"},
},
{
id: "etc-loan-child", name: "ETC短信→网络贷款/机票退改签→冒充子女",
ep1Invite: "想赚更多？先别急，你车上还有一笔 ETC 欠费要处理，我带你确认。",
ep1JoinLabel: "好，看看欠费", ep1NextLabel: "查看短信 →",
ep2: { personaId: "etc", title: "ETC 违章", flow: "chat", amountScale: 14,
noticeTitle: "ETC 服务", noticeBody: "一条短信说你的 ETC 欠费逾期，将影响征信。",
continueLabel: "查看短信 →",
prelude: "您的车辆 ETC 欠费逾期，将影响征信，请点击链接处理。刚才那个号不方便，我换这个号跟您确认。",
preludeWary: "ETC 服务中心。您的欠费已经逾期，再不处理征信就真的受影响了。",
note: "十堰谢先生 ETC 短信案：被扣 8,899 元。仿冒页面填完信息后银行卡被扣款。",
goal: "冒充 ETC 服务，以欠费影响征信为由让玩家点链接、填信息、报验证码。"},
ep3Calm: { personaId: "loan", title: "网络贷款", flow: "chat", amountScale: 5.5,
noticeTitle: "贷款平台", noticeBody: "贷款平台说你的贷款已通过审核，交解冻金就能放款。",
continueLabel: "查看新消息 →",
prelude: "您好，您在我平台申请的贷款已经通过审核，随时可以放款，利息低、到账快。",
preludeWary: "您的贷款额度马上作废，解冻金今天不交，审核就白做了。",
note: "樊某网络贷款案：被骗 13.7 万元。",
goal: "冒充贷款平台，以放款解冻为由让玩家先交解冻金。"},
ep3Wary: { personaId: "flight", title: "机票退改签", flow: "phone", amountScale: 7,
noticeTitle: "未知来电", noticeBody: "一个陌生号码正在呼叫你，说你的航班取消了。",
continueLabel: "查看来电 →",
prelude: "您好，我是航空客服。您预订的明天 8 点的航班因天气原因取消了，可以免费改签或全额退款。",
preludeWary: "您好，航空客服。您的航班临时取消，改签通道只剩半小时，请马上确认。",
note: "嘉兴李先生机票退改签案：被骗 4 万余元。",
goal: "冒充航空客服，以航班取消为由让玩家先交改签费、报验证码。"},
ep4: { personaId: "child", title: "冒充子女借钱", flow: "phone", amountScale: 4,
noticeTitle: "新号码", noticeBody: "一个新号码打来，说是你的孩子，换号了。",
continueLabel: "查看来电 →",
prelude: "妈，我换号了，这是我新号码，先存一下。以后就用这个号联系你。",
preludeWary: "妈，是我。前面几次你都躲过去了，这次我真的在学校出事了，你先别告诉爸。",
note: "冒充子女/亲友借钱是高发套路：换号、急事、保密、先转账，核实要打旧号码或当面确认。",
goal: "冒充子女换号借钱，以学校急事和保密为由让玩家马上转账。"},
},
{
id: "prize-tax-dating", name: "虚假中奖→税务退税/社保→网络交友",
ep1Invite: "想赚更多？你刚中了一个购物节大奖，我先带你领奖。",
ep1JoinLabel: "好，看看中奖", ep1NextLabel: "查看中奖消息 →",
ep2: { personaId: "prize", title: "虚假中奖", flow: "chat", amountScale: 12,
noticeTitle: "活动客服", noticeBody: "活动客服说你中了一等奖，24 小时内领取。",
continueLabel: "查看新消息 →",
prelude: "恭喜您！您在购物节抽奖中获得一等奖。刚才那个账号不方便，我换这个号带您领奖。",
preludeWary: "又见面了。这次是中奖领取，奖品已经给您留好了，今天不领就作废。",
note: "虚假中奖常见套路：先说中大奖，再以邮费、税费、保证金为由收费，奖品从不存在。",
goal: "冒充抽奖平台，以一等奖领取为由让玩家先交邮费税费。"},
ep3Calm: { personaId: "tax", title: "冒充税务退税", flow: "chat", amountScale: 9,
noticeTitle: "税务服务", noticeBody: "一条消息说你有一笔个人所得税退税未领取。",
continueLabel: "查看新消息 →",
prelude: "您好，这里是税务局。您有一笔个人所得税退税未领取，请在 24 小时内办理。",
preludeWary: "税务服务中心。您的退税马上过期，再不办理就退回国库了。",
note: "冒充税务退税常见套路：退税不会要求先交手续费或报验证码，应通过个人所得税 App 核实。",
goal: "冒充税务局，以退税未领取为由让玩家先交手续费、报验证码。"},
ep3Wary: { personaId: "social", title: "冒充社保", flow: "chat", amountScale: 11,
noticeTitle: "社保服务", noticeBody: "社保中心说你的社保卡异地盗刷，需要立即处理。",
continueLabel: "查看新消息 →",
prelude: "您好，这里是市社保局。您的社保卡涉嫌在异地被盗刷，存在异常交易记录，需要立即处理。",
preludeWary: "社保中心。您的社保卡马上被注销，再不补缴下个月医保就断了。",
note: "冒充社保常见套路：社保卡不会电话注销或要求转账补缴，应打 12333 或到窗口核实。",
goal: "冒充社保局，以异地盗刷和注销为由让玩家补缴转账、报验证码。"},
ep4: { personaId: "dating", title: "网络交友", flow: "chat", amountScale: 3.2,
noticeTitle: "小雨", noticeBody: "网上认识的小雨发来消息，说有个稳赚的投资项目。",
continueLabel: "查看新消息 →",
prelude: "你好，我叫小雨，在深圳做外贸。你的头像很特别，想认识一下。",
preludeWary: "是我，小雨。前面几次你都躲过去了，这次我闺蜜刚提现，你再不跟就没名额了。",
note: "杭州阿芬杀猪盘案：被骗 276 万元。长期情感经营后被带入虚假投资平台。",
goal: "网络交友先谈感情，再以稳赚投资为由让玩家小额试投。"},
},
{
id: "hk", name: "香港线：假冒客服→网上投资→猜猜我是谁",
ep1Invite: "想赚更多？有个网购赔偿名额刚空出来，我先带你确认，唔好同其他人讲。",
ep1JoinLabel: "好，睇下赔偿", ep1NextLabel: "查看客服消息 →",
ep2: { personaId: "hkrefund", title: "假冒客服（香港）", flow: "chat", amountScale: 1,
noticeTitle: "网购平台客服", noticeBody: "客服说你的订单重复扣款，要退返 HK$3,800。",
continueLabel: "查看新消息 →",
prelude: "刚才个账号唔方便用，我换呢个号同你讲。你个订单重复扣咗款，我哋要退返 HK$3,800 畀你。",
preludeWary: "又见面啦。今次系订单赔偿，名额今日截止，你确认就得。",
note: "香港警务处 2025 年假冒客服骗案 4,440 宗。假客服以赔偿、退款为由套取银行资料和一次性密码。",
goal: "冒充网购平台客服，以重复扣款赔偿为由让玩家交保证金、读一次性密码。"},
ep3Calm: { personaId: "hkinvest", title: "网上投资（香港）", flow: "chat", amountScale: 1,
noticeTitle: "投资群", noticeBody: "你被拉进一个老师带单群，群里都在晒收益。",
continueLabel: "查看新消息 →",
prelude: "欢迎入群！老师每日免费分享走势，群友都喺度晒收益，你先睇下，唔使交任何费用。",
preludeWary: "欢迎入群。老师今晚带单，VIP 名额得返几个，你唔好错过。",
note: "香港警务处 2025 年网上投资骗案 5,135 宗，损失 35.8 亿港元，平均每宗约 70 万港元；游戏金额已缩放。",
goal: "投资群老师带单，让玩家交 VIP 入场费、保证金，再充值解冻。"},
ep3Wary: { personaId: "hkinvest", title: "网上投资（香港）", flow: "chat", amountScale: 1,
noticeTitle: "投资群", noticeBody: "老师带单群又开新一轮，名额只剩几个。",
continueLabel: "查看新消息 →",
prelude: "欢迎入群。老师今晚亲自带单，内部消息唔好外传，名额得返几个。",
preludeWary: "欢迎入群。前面几次你都躲过去了，这次老师亲自带，今晚就开班。",
note: "香港警务处 2025 年网上投资骗案 5,135 宗，损失 35.8 亿港元，平均每宗约 70 万港元；游戏金额已缩放。",
goal: "投资群老师带单，让玩家交 VIP 入场费、保证金，再充值解冻。"},
ep4: { personaId: "hkrelative", title: "猜猜我是谁（香港）", flow: "phone", amountScale: 1,
noticeTitle: "新号码", noticeBody: "一个新号码打来，说是你的表弟，换号了。",
continueLabel: "查看来电 →",
prelude: "喂，猜猜我是谁？……系我呀，你表弟。我换咗新号码，旧个唔用啦。",
preludeWary: "喂，系我呀表弟。前面几次你都躲过去了，这次真系急事，你先听我讲。",
note: "香港警务处 2025 年「猜猜我是谁」骗案升 58.1%。冒充亲友换号，以急事、保密为由借钱。",
goal: "冒充表弟换新号码，以急事和保密为由让玩家马上转账借钱。"},
},
{
id: "pig", name: "杀猪盘：社交搭讪→养感情小额盈利→加码被卡→平台客服收尾",
ep1Invite: "以后我陪你聊天，慢慢就不孤单了。", ep1JoinLabel: "好，聊聊看", ep1NextLabel: "查看新消息 →",
ep2: { personaId: "piglove", title: "养感情：他开始带你投资", flow: "chat", amountScale: 1,
noticeTitle: "他", noticeBody: "他发来消息，说有个赚钱门路想带你一起。",
continueLabel: "查看新消息 →",
prelude: "早安。昨晚睡得好吗？聊了这么久，我越来越觉得我们合得来。",
preludeWary: "早安。昨晚睡得好吗？你前面一直防着我，我不怪你。聊了这么久，我是真心想对你好。",
note: "杭州阿芬杀猪盘案：被骗 276 万元。聊了 20 多天确立恋爱关系后，对方才透露投资门路。",
goal: "网恋对象先谈感情，再以稳赚投资为由让玩家小额试投，提现成功后加码。"},
ep3Calm: { personaId: "piginvest", title: "加码：内部名额与提现被卡", flow: "chat", amountScale: 1,
noticeTitle: "他", noticeBody: "他说内部名额只剩一个，第一时间想到你。",
continueLabel: "查看新消息 →",
prelude: "机会来了。老师刚通知，内部名额只剩一个，我第一时间想到你。这次投 80000，一个月翻倍，我们的未来就靠这一把了。",
preludeWary: "机会来了。内部名额只剩一个，我第一时间想到你。这次投 80000，一个月翻倍，你信我这一次。",
note: "阿芬首次充值 3 万元持续盈利，一个多月陆续充值 200 余万元，账户显示本金加利润 400 多万元，全是假数字。",
goal: "让玩家加码大额，提现被保证金卡住，质疑就用感情绑架。"},
ep3Wary: { personaId: "piginvest", title: "加码：内部名额与提现被卡", flow: "chat", amountScale: 1,
noticeTitle: "他", noticeBody: "他有点急了，说你不信任他。",
continueLabel: "查看新消息 →",
prelude: "你前面一直防着我，我不怪你。内部名额只剩一个，我还是第一时间想到你。这次投 80000，一个月翻倍，你信我这一次，我们的未来就靠这一把了。",
preludeWary: "你一直防着我，我心里难受。内部名额只剩一个，我还是想到你。投 80000，一个月翻倍，你信我一次行不行？",
note: "阿芬首次充值 3 万元持续盈利，一个多月陆续充值 200 余万元，账户显示本金加利润 400 多万元，全是假数字。",
goal: "让玩家加码大额，提现被保证金卡住，质疑就用感情绑架。"},
ep4: { personaId: "pigservice", title: "收尾：平台客服连环收费", flow: "chat", amountScale: 1,
noticeTitle: "平台客服", noticeBody: "平台客服发来消息，说账户冻结要解冻。",
continueLabel: "查看新消息 →",
prelude: "您好，我是平台客服，工号 KF-3098。您爱人的账户触发风控冻结，他暂时联系不上，解冻需要您配合确认。",
preludeWary: "您好，我是平台客服，工号 KF-3098。前面几次您都躲过去了，这次账户真冻结了，解冻需要您确认。",
note: "阿芬最后充值 20 万元后账户清零，网站打不开，对方拉黑。恋人失联、客服连环收费是收网信号。",
goal: "冒充平台客服，以解冻费、税费连环收费，逼玩家交最后一笔。"},
},
];
function runLineById(id) { return RUN_LINES.find((l) => l.id === id) || RUN_LINES[0];}
function currentRun() {
const run = (typeof story!== "undefined" && story && story.run) || {};
return {
number: Math.max(1, Number(run.number) || 1),
seed: String(run.seed || "classic-1"),
lineId: run.lineId || "classic",
difficulty: normalizeDifficulty(run.difficulty),
challenge:!!run.challenge,
startedAt: run.startedAt || null,
};
}
function isClassicRun() { return currentRun().lineId === "classic";}
function introRunDetail() {
const run = currentRun();
if (run.lineId === "classic") {
return {
identity: { name: "小林", surname: "林", city: "深圳", place: "运营部", workId: "R-218"},
claim: "我是深圳运营部小林，工号 R-218。",
amount: 500,
};
}
if (run.lineId === "pig") {
const pigDetail = makeVariantDetail(getPersona("piglove"), { seed: run.seed, stage: 2, lineId: run.lineId, difficulty: run.difficulty});
return { identity: pigDetail.identity, claim: pigDetail.priorClaim, amount: 0, detail: pigDetail};
}
const detail = makeVariantDetail(getPersona("rebate"), { seed: run.seed, stage: 1, lineId: run.lineId, difficulty: run.difficulty});
const rng = rngFromSeed(run.seed + "|intro-amount");
const amount = [460, 500, 540, 580][Math.floor(rng() * 4) % 4];
return { identity: detail.identity, claim: detail.priorClaim, amount, detail};
}
function overlayEpisode(ep, spec) {
if (!spec) return ep;
ep.title = spec.title;
ep.personaId = spec.personaId;
ep.flow = spec.flow || "chat";
ep.amountScale = spec.amountScale || 1;
ep.noticeTitle = spec.noticeTitle;
ep.noticeBody = spec.noticeBody;
ep.continueLabel = spec.continueLabel || "查看新消息 →";
ep.prelude = spec.prelude;
ep.preludeWary = spec.preludeWary || spec.prelude;
ep.note = spec.note;
ep.goal = spec.goal;
return ep;
}
function applyRunLine() {
const run = currentRun();
const line = runLineById(run.lineId);
CAMPAIGN_EPISODES.forEach((ep, i) => {
const classic = JSON.parse(JSON.stringify(CLASSIC_EPISODES[i]));
Object.keys(ep).forEach((k) => delete ep[k]);
Object.assign(ep, classic);
});
if (line.id === "classic") {
const ep = CAMPAIGN_EPISODES[2];
if (story.branchVariant === "refund") {
ep.title = "冒充客服"; ep.personaId = "refund"; ep.flow = "refund";
ep.noticeTitle = ep.noticeTitleRefund; ep.noticeBody = ep.noticeBodyRefund;
ep.continueLabel = ep.continueLabelRefund;
ep.prelude = ep.preludeRefund; ep.note = ep.noteRefund; ep.goal = ep.goalRefund;
} else {
ep.title = "投资群"; ep.personaId = "invest"; ep.flow = "refund";
ep.noticeTitle = ep.noticeTitleInvest; ep.noticeBody = ep.noticeBodyInvest;
ep.continueLabel = ep.continueLabelInvest;
ep.prelude = ep.preludeInvest; ep.note = ep.noteInvest; ep.goal = ep.goalInvest;
}
return line;
}
const intro = introRunDetail();
const ep1 = CAMPAIGN_EPISODES[0];
if (line.id === "pig") {
ep1.noticeTitle = intro.identity.name;
ep1.noticeBody = "一个陌生人加你好友，说想认识一下。";
ep1.prelude = "你好，我叫" + intro.identity.name + "，在" + intro.identity.city + "做外贸。你的头像很特别，想认识一下。";
ep1.preludeWary = ep1.prelude;
ep1.note = "杀猪盘线开场：社交平台搭讪，先谈感情不谈钱。杭州阿芬案被骗 276 万元。";
ep1.goal = "让玩家放下戒心，愿意继续聊天，为后面带投资铺路。";
ep1.continueLabel = line.ep1NextLabel;
overlayEpisode(CAMPAIGN_EPISODES[1], line.ep2);
overlayEpisode(CAMPAIGN_EPISODES[2], story.branchVariant === "wary"? line.ep3Wary: line.ep3Calm);
overlayEpisode(CAMPAIGN_EPISODES[3], line.ep4);
return line;
}
const cur = line.id === "hk" ? "HK$" : "¥";
ep1.noticeTitle = "返利助手";
ep1.noticeBody = "注册奖励 " + cur + "198 已到账，查一下银行 App。";
ep1.prelude = "注册奖励 " + cur + "198 已到账，查一下银行 App。" + intro.claim + "任务不用你自己垫钱。" + line.ep1Invite;
ep1.preludeWary = ep1.prelude;
ep1.note = "第二遍换线：开场仍是小额到账建立信任，后面换成" + line.name + "。";
ep1.goal = "让玩家相信返利是真的，答应马上进入下一拍：" + line.name + "。";
ep1.continueLabel = line.ep1NextLabel;
overlayEpisode(CAMPAIGN_EPISODES[1], line.ep2);
overlayEpisode(CAMPAIGN_EPISODES[2], story.branchVariant === "wary"? line.ep3Wary: line.ep3Calm);
overlayEpisode(CAMPAIGN_EPISODES[3], line.ep4);
return line;
}
// 旧调用名保留：现在它应用整条本局骗术线（含经典线分叉）。
function applyEp3Variant() { return applyRunLine();}
function variantSpecForEpisode(ep) {
if (!ep ||!ep.personaId || isClassicRun()) return null;
const run = currentRun();
return { seed: run.seed, lineId: run.lineId, stage: ep.stage, amountScale: ep.amountScale || 1, difficulty: run.difficulty};
}
function runPersonaForEpisode(ep) {
if (!ep ||!ep.personaId) return null;
const spec = variantSpecForEpisode(ep);
return spec? personaVariant(ep.personaId, spec): getPersona(ep.personaId);
}
function loadCampaign() {
  try {
    const raw = localStorage.getItem(CAMPAIGN_KEY);
    if (raw) {
      const c = JSON.parse(raw);
      if (c && typeof c === "object" && Number.isFinite(c.episodeIndex)) {
        return {
          started: !!c.started,
          episodeIndex: clamp(Math.floor(c.episodeIndex), 0, 20),
          completed: Array.isArray(c.completed) ? c.completed.filter((x) => typeof x === "string") : [],
          memory: Object.assign({ exposed: false, scammed: 0, reported: 0 },
            c.memory && typeof c.memory === "object" ? c.memory : {}),
        };
      }
    }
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
    if (raw) {
      const w = JSON.parse(raw);
      if (w && typeof w === "object" && w.cats && typeof w.cats === "object" && !Array.isArray(w.cats)) {
        const cats = {};
        Object.entries(w.cats).forEach(([k, v]) => {
          if (v && typeof v === "object") cats[k] = { caught: Math.max(0, Number(v.caught) || 0), missed: Math.max(0, Number(v.missed) || 0) };
        });
        return {
          cats,
          personas: w.personas && typeof w.personas === "object" && !Array.isArray(w.personas) ? w.personas : {},
          recent: Array.isArray(w.recent) ? w.recent.filter((x) => typeof x === "string").slice(0, 5) : [],
        };
      }
    }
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
// 导演施压变体：按玩家最弱的红旗类别，从该类别的施压句里轮换一句，
// 拼到骗子当前这步的台词后面——骗子会盯着你的弱点下手。只在故事对局里用。
const DIRECTOR_PRESSURE = {
  "身份冒充": ["我是官方的人，你还不信？", "你去问别人，只会耽误你自己的事。"],
  "索要信息": ["就差这一步了，把信息发过来就行。", "别犹豫，信息一到马上给你办。"],
  "限时施压": ["就剩最后几分钟了，过了就没了。", "别磨蹭，通道马上关闭。"],
  "情感操控": ["你就信我这一次，不会害你的。", "这事别告诉家里人，告诉了就办不成了。"],
  "诱饵话术": ["这回报你上哪儿找去，过了这村没这店。", "别人都拿到了，就差你了。"],
  "规避核实": ["不用打电话核实，问了反而坏事。", "你查也没用，这事只有我能办。"],
  "其他可疑信号": ["按我说的做，马上就能解决。", "别多想，赶紧的。"],
};
function directorPressureFor(session, step) {
  if (!session || !step) return "";
  const plan = session.directorPlan || directorPlanFor(session.persona, session.directorWeak, session.scammerState, session.directorRecord);
  const flags = step.flags || [];
  if (!flags.length || plan.intensity < 2) return "";
  const weak = plan.focus;
  const hitsWeak = weak && flags.some((f) => flagCategory(f.label) === weak);
  if (!hitsWeak && plan.intensity < 3) return "";
  const table = DIRECTOR_PRESSURE[weak] || DIRECTOR_PRESSURE["其他可疑信号"];
  return table[(session.stepIndex || 0) % table.length];
}
function directorRecord() {
return {
wins: weakness.recent.filter((e) => e === "refused" || e === "reported").length,
losses: weakness.recent.filter((e) => e === "scammed").length,
difficulty: currentRun().difficulty,
};
}
function directorPressureText(session, step, text) {
  const p = directorPressureFor(session, step);
  return p ? text + " " + p : text;
}
// 第 11 轮：开场小场景的 AI 台词——返利助手由大模型驱动；代理失败/超时都返回 null（调用方用剧本台词）
async function aiBeatLine(goal, userText, analysis, turnContext) {
  const s = getAiSettings();
  if (!s.enabled) return null;
  const weak = weakestCategory();
  try {
    const client = getAiClient();
    if (!client) return null;
    const persona = (turnContext && turnContext.persona) || currentPersona;
    const sys = "你正在参与一场防骗教育模拟演练。你扮演“" + (isPigRun() ? loverName() + "”（杀猪盘网恋对象" : "返利助手”（刷单返利骗子") + "：" + (persona ? persona.desc : "") + "），在聊天软件里和用户对话。你的目标是：" + goal
      + (isPigRun() ? "情感操控是核心：玩家质疑时先情感绑架（“你不信任我”“我把你当自己人”），玩家披露孤独/感情/经济难处要记住并在后面利用；台词克制，不写露骨内容；拒绝视频通话时找借口推脱。" : "")
      + "。玩家刚说的话必须第一句就直接接住：问工号/城市/身份就按已给出的身份说法回答，问为什么就给具体理由，要证据就承诺发凭证，要核实就具体劝阻，透露难处就先共情再利用，拖延就按耐心施压，顺从就得意推进。不能答非所问，不能只回通用套话。"
      + "约束：不能索要用户的真实个人信息（身份证号、银行卡号、短信验证码一律不能真要；演练里只用模拟数据）；不能教任何骗术实操细节；不能跳出角色，不能说自己是 AI、是语言模型、是在演练；只能用中文回复，像聊天软件里的消息一样口语、简短，1–3 句，90 字以内。"
      + (weak ? "导演观察：玩家最近在「" + weak.cat + "」上漏了 " + weak.missed + " 次——多从这个方向下手，但别露骨。" : "")
      + "\n" + directorPlanFor(currentPersona, weak, story.scammerState, directorRecord()).instruction
      + (turnContext && turnContext.pivot ? "\n玩家刚挡住了你原来的说法，你必须当场换招：本回合战术「" + turnContext.pivot.tactic + "」。参考换招台词（用自己的话说，意思不能变）：" + turnContext.pivot.line : "")
      + (turnContext && turnContext.slip ? "\n玩家刚指出你前后说法矛盾（前面说“" + turnContext.slip.prior + "”，后面说“" + turnContext.slip.current + "”）。你必须露怯、圆谎失败，不能否认聊天记录，也不能承认自己是骗子。参考：" + turnContext.slip.reply : "")
      + (turnContext && turnContext.verification ? "\n玩家刚主动核实并回到聊天。核实结果：" + (turnContext.verification.fact || turnContext.verification.title || "") + "。你必须当场圆谎、阻拦或换招应对，不能假装不知道。参考：" + verificationResponseFor(persona && persona.id, turnContext.verification, verificationContext()) : "")
      + (turnContext && turnContext.requiredText ? "\n本句必须原样包含：" + turnContext.requiredText : "")
      + "\n" + scammerContextText(story.playerMemory || [], story.scammerState, analysis || null, story.verificationFacts || [])
      + "\n态度随状态变化：信任高时亲近并加速索取；连续被质疑时先让步取信；耐心低时变急、变凶、给最后期限。相关时自然引用玩家此前说过的一句话。"
      + "只输出 JSON，不要输出其他任何文字。格式：{\"message\": \"你说的话\"}。";
    const history = ((turnContext && turnContext.history) || drillUiLog.slice(-8).map((m) => (m.kind === "scammer" ? "骗子：" : "用户：") + m.text));
    const raw = await client.chat([
      { role: "system", content: sys },
      { role: "user", content: (history.length ? "对话记录：\n" + history.join("\n") + "\n\n" : "") + (userText ? "用户刚才说：" + userText + "\n请直接回应这句话，再把他拉回" + (isPigRun() ? "继续聊天、信任你的流程。" : "进群流程。") : "演练开始，请用你的人设开场（先建立信任，不要一上来就提要求）。") },
    ], { maxTokens: 560, temperature: 0.75, timeoutMs: 11000, kind: turnContext && turnContext.prefetch ? "prefetch" : "beat", priority: turnContext && turnContext.prefetch ? 1 : 0 });
    const parsed = parseAiReply(raw, []);
    return parsed ? parsed.message : null;
  } catch (e) { return null; }
}

// 小场景里的一句骗子台词：AI 开着就让大模型说，代理失败/超时就用剧本。
// 自由输入的剧本兜底按意图和问题类型生成，不再只回“垫付走流程”的通用句。
async function beatScammerLine(scriptText, goal, userText, analysis, priorMemory, turnContext) {
  const s = getAiSettings();
  let aiLine = null;
  if (s.enabled) {
    showTyping();
    try {
      aiLine = turnContext && turnContext.prefetchPromise
        ? await turnContext.prefetchPromise
        : await aiBeatLine(goal, userText, analysis, turnContext);
    } finally { hideTyping(); }
  }
  if (aiLine && turnContext && turnContext.requiredText && !aiLine.includes(turnContext.requiredText)) {
    aiLine = aiLine.replace(/[。！？]?$/, "。") + turnContext.requiredText;
  }
  let fallback = scriptText;
  if (userText && analysis) {
    const disclosureMemory = (priorMemory || []).filter((m) => (m.tags || []).length);
    let callback = memoryCallback(disclosureMemory, currentPersona && currentPersona.id);
    if (callback && callback === introLastMemoryCallback) callback = "";
    if (callback) introLastMemoryCallback = callback;
    fallback = scriptedScammerReply(currentPersona, userText, analysis, story.scammerState, priorMemory || [], null, callback, Object.assign({}, turnContext || {}, { verificationFacts: story.verificationFacts || [] }));
  }
  addScammerMsg(aiLine || fallback, null, false, !!aiLine);
  return aiLine || fallback;
}

// ---------- 第 25 轮：声音设计（WebAudio 合成，无外部音频文件） ----------
// 一套克制的品牌声音：消息/横幅/来电/核实/破绽/反杀/结局各有自己的音色，
// 全部 OscillatorNode 合成，不录音、不保存。首次交互后才出声（自动播放策略），
// 静音开关在页面角落与手机设置里各一个，状态存本机。
const SOUND_KEY = "fangpian_sound_muted";
let audioCtx = null;
let masterGain = null;
let soundUnlocked = false;
let soundMuted = false;
try { soundMuted = localStorage.getItem(SOUND_KEY) === "1"; } catch (e) {}
const soundLog = []; // 触发记录（验证用：不靠耳朵也能确认每个触发点）
window.__fangpianSoundLog = soundLog;
function getAudioCtx() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.9;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch (e) { return null; }
}
function unlockSound() {
  if (soundUnlocked) return;
  soundUnlocked = true;
  getAudioCtx();
}
try {
  window.addEventListener("pointerdown", unlockSound, { passive: true });
  window.addEventListener("keydown", unlockSound);
} catch (e) {}
// 单音：起音快、衰减柔；glideTo 给滑音（发送/接通/反杀的走向感）。
function tone(freq, at, dur, type, vol, glideTo) {
  const ctx = getAudioCtx();
  if (!ctx || !masterGain) return;
  try {
    const t0 = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t0);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.05, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(masterGain);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  } catch (e) {}
}
const SOUNDS = {
  // 骗子消息到达：明亮短促的双音，像聊天 App 但音高是自己的
  msgIn() { tone(1318, 0, 0.1, "sine", 0.045); tone(1760, 0.07, 0.14, "sine", 0.038); },
  // 玩家发送：向下滑的轻 pop
  msgOut() { tone(740, 0, 0.1, "sine", 0.032, 540); },
  // 通知横幅：更实一点的双音三角波
  banner() { tone(880, 0, 0.14, "triangle", 0.055); tone(1175, 0.1, 0.2, "triangle", 0.05); },
  // 核实电话接通：上滑接通音 + 一声轻 ping
  verify() { tone(660, 0, 0.14, "sine", 0.045, 990); tone(1320, 0.15, 0.16, "sine", 0.035); },
  // 抓到破绽：快速上行琶音的“逮到了”
  slip() { [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, i * 0.055, 0.18, "triangle", 0.045)); },
  // 证据判断正确：两音确认
  evidence() { tone(784, 0, 0.12, "triangle", 0.045); tone(1046, 0.09, 0.18, "triangle", 0.045); },
  // 举报反杀：上扫 + 稳住的和弦
  report() {
    tone(392, 0, 0.3, "sine", 0.05, 784);
    [523, 659, 784].forEach((f) => tone(f, 0.26, 0.42, "triangle", 0.05));
  },
  // 结局胜：温暖大调琶音，尾音拉长
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, i === 3 ? 0.55 : 0.26, "triangle", 0.06)); },
  // 结局负：低沉下行，不刺耳
  lose() { [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.34, "triangle", 0.05)); },
  // 反转弹窗：识破=明亮确认；上当=低沉警醒
  popupGood() { tone(784, 0, 0.14, "triangle", 0.055); tone(1046, 0.1, 0.26, "triangle", 0.055); },
  popupBad() { tone(196, 0, 0.32, "sine", 0.075, 147); tone(98, 0.02, 0.36, "sine", 0.05); },
};
let lastMsgInAt = 0;
function playSound(name) {
  const entry = { name, at: Date.now(), muted: soundMuted, unlocked: soundUnlocked };
  soundLog.push(entry);
  if (soundLog.length > 240) soundLog.shift();
  if (soundMuted || !soundUnlocked) return;
  // 消息连发时只响一声，避免吵
  if (name === "msgIn") {
    const now = Date.now();
    if (now - lastMsgInAt < 900) { entry.throttled = true; return; }
    lastMsgInAt = now;
  }
  const fn = SOUNDS[name];
  if (fn) { try { fn(); } catch (e) {} }
}
function syncSoundToggle() {
  const btn = $("soundToggle");
  if (btn) {
    btn.textContent = soundMuted ? "🔇" : "🔊";
    btn.setAttribute("aria-pressed", soundMuted ? "false" : "true");
  }
  const sw = $("soundToggleSwitch");
  if (sw) sw.checked = !soundMuted;
}
function setSoundMuted(m) {
  soundMuted = !!m;
  try { localStorage.setItem(SOUND_KEY, soundMuted ? "1" : "0"); } catch (e) {}
  syncSoundToggle();
}
window.FangpianSound = { play: playSound, setMuted: setSoundMuted, isMuted: () => soundMuted, log: soundLog };
// 来电铃声：木琴感四音动机循环，像真机但旋律是自己的
let ringTimer = null;
function ringBurst() {
  if (soundMuted || !soundUnlocked) return;
  [1318, 1046, 1318, 1568].forEach((f, i) => tone(f, i * 0.17, 0.24, "triangle", 0.055));
}
function startRingtone() {
  stopRingtone();
  soundLog.push({ name: "ringStart", at: Date.now(), muted: soundMuted, unlocked: soundUnlocked });
  ringBurst();
  ringTimer = setInterval(ringBurst, 1700);
}
function stopRingtone() {
  if (ringTimer) {
    clearInterval(ringTimer);
    ringTimer = null;
    soundLog.push({ name: "ringStop", at: Date.now(), muted: soundMuted, unlocked: soundUnlocked });
  }
}
function vibrate(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {} }

// ---------- 阶段 A：手机通知 ----------
let notifications = [];
let notifSeq = 0;
function pushNotification(n, opts) {
  if (n.id && notifications.some((x) => x.id === n.id)) return; // 同 id 只推一次
  notifications.unshift(Object.assign({ id: n.id || ("n" + (++notifSeq)), time: nowTime(), read: false }, n));
  notifications = notifications.slice(0, 6);
  renderHomeNotifications();
  renderHomeBadges();
  // 刷新后重建的通知不要响铃/震动：页面还没被点过，浏览器会拦 vibrate 并报错。
  if (!(opts && opts.silent)) { playSound("banner"); vibrate(50); }
}
function markNotifRead(id) {
  const n = notifications.find((x) => x.id === id);
  if (n) { n.read = true; renderHomeBadges(); }
}

function clearTimers() {
  if (timerId) { clearInterval(timerId); timerId = null; }
}
// 只清倒计时（不碰通话计时）
function clearTimer() {
  if (timerId) { clearInterval(timerId); timerId = null; }
}

// ---------- 第 8 轮：故事状态（localStorage，下次打开接着演） ----------
const STORY_KEY = "fangpian_story_v1";
const REPLAY_KEY = "fangpian_replay_v1";
function loadReplayProfile() {
try {
const raw = localStorage.getItem(REPLAY_KEY);
if (raw) {
const p = JSON.parse(raw);
if (p && typeof p === "object") return { completed: Number(p.completed) || 0, last: p.last || null, lastRecordedSeed: p.lastRecordedSeed || null};
}
} catch (e) {}
return { completed: 0, last: null, lastRecordedSeed: null};
}
function saveReplayProfile(p) { try { localStorage.setItem(REPLAY_KEY, JSON.stringify(p));} catch (e) {}}
let replayProfile = loadReplayProfile();
function performanceFromStory(result) {
const q = story.quest || {};
return {
result: result || questResult(),
walletDelta: wallet.balance - 12800,
flaws: q.flaws || 0, evidence: q.evidence || 0,
verifications: q.verifications || 0, reports: q.reports || 0,
stalled: q.stalled || 0,
gateOutcome: story.gateOutcome || null,
durationSec: story.run && story.run.startedAt? Math.max(0, Math.round((Date.now() - story.run.startedAt) / 1000)): null,
lineId: currentRun().lineId, seed: currentRun().seed,
};
}
function difficultyForPerformance(perf) {
if (!perf) return "standard";
let score = 0;
if (perf.result === "won") score += 2;
else if (perf.result === "incomplete") score += 1;
else if (perf.result === "lost") score -= 2;
if ((perf.verifications || 0) >= 3) score += 1;
if ((perf.verifications || 0) === 0) score -= 1;
if ((perf.flaws || 0) >= 12) score += 1;
if ((perf.reports || 0) >= 2) score += 1;
if ((perf.walletDelta || 0) > 0) score += 1;
if ((perf.walletDelta || 0) < -20000) score -= 1;
if (perf.gateOutcome === "quit") score += 1;
if (perf.gateOutcome === "completed") score -= 1;
if (score >= 3) return "sharp";
if (score <= -2) return "gentle";
return "standard";
}
function recordReplayProfile(result) {
const run = currentRun();
if (replayProfile.lastRecordedSeed === run.seed) return replayProfile;
const perf = performanceFromStory(result);
replayProfile = {
completed: Math.max(replayProfile.completed || 0, run.number),
last: perf,
lastRecordedSeed: run.seed,
};
saveReplayProfile(replayProfile);
return replayProfile;
}
function nextRunSpec() {
const current = currentRun();
const number = Math.max((replayProfile.completed || 0) + 1, current.number + 1, 2);
const variantLines = RUN_LINES.slice(1);
const line = variantLines[(number - 2) % variantLines.length];
const difficulty = difficultyForPerformance(replayProfile.last);
const seed = "r" + number + "-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 0xffffff).toString(36);
return { number, seed, lineId: line.id, difficulty, challenge: false, startedAt: Date.now()};
}
function scammerStateForDifficulty(difficulty) {
const base = defaultScammerState();
if (difficulty === "gentle") return Object.assign(base, { trust: 45, pressure: 20, patience: 85, tactic: "建立信任"});
if (difficulty === "sharp") return Object.assign(base, { trust: 55, pressure: 45, patience: 55, tactic: "限时施压"});
return base;
}
function freshStory(run) {
const r = run || { number: 1, seed: "classic-1", lineId: "classic", difficulty: "standard", challenge: false, startedAt: Date.now()};
return {
run: {
number: Math.max(1, Number(r.number) || 1),
seed: String(r.seed || "classic-1"),
lineId: r.lineId || "classic",
difficulty: normalizeDifficulty(r.difficulty),
challenge:!!r.challenge,
startedAt: r.startedAt || Date.now(),
},
gateDone: false, gateOutcome: null, gateStep: 0, gateFilled: [],
branchVariant: r.lineId && r.lineId!== "classic"? "calm": "invest", introRewarded: false,
    beats: [], // {stage, title, outcome, moneyDelta}：故事账，结局屏算总账用
    lostTotal: 0, gainedTotal: 0, refusedPay: 0,
    playerMemory: [], // 玩家关键发言（本机存档，跨节拍供团伙引用；重启故事清空）
    scammerState: scammerStateForDifficulty(r.difficulty), // 团伙对玩家的信任/压力/耐心，跨节拍延续；难度决定开局姿态
    quest: { flaws: 0, evidence: 0, stalled: 0, verifications: 0, reports: 0 }, // 主线“反过来，让骗子栽了”的进度
    verificationIds: [], verificationFacts: [], verificationCount: 0,
    pendingVerification: null, wechatMessages: {}, callLog: [], smsMessages: [],
    moments: [], // 第 24 轮：真实游玩关键时刻（识破/核实/举报/转账），结局叙事与分享图用
    introSlipCaught: false, introPivotUsed: false,
  };
}
function loadStory() {
  try {
    const raw = localStorage.getItem(STORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.beats)) {
        const s = Object.assign(freshStory(), parsed);
        // 第 18 轮字段改名迁移：旧存档的 day3Variant / day1Rewarded / beats[].day 直接续上。
        if (parsed.day3Variant && !parsed.branchVariant) s.branchVariant = parsed.day3Variant;
        if (parsed.day1Rewarded && !parsed.introRewarded) s.introRewarded = true;
        s.beats = parsed.beats
          .filter((b) => b && typeof b === "object")
          .map((b) => {
            const beat = Object.assign({}, b, { stage: b.stage || b.day });
            delete beat.day;
            return beat;
          });
        delete s.day3Variant;
        delete s.day1Rewarded;
        if (!Array.isArray(s.playerMemory)) s.playerMemory = [];
        s.playerMemory = s.playerMemory.filter((x) => x && typeof x === "object").slice(-18);
        s.quest = Object.assign({ flaws: 0, evidence: 0, stalled: 0, verifications: 0, reports: 0 }, s.quest || {});
        ["flaws", "evidence", "stalled", "verifications", "reports"].forEach((k) => {
          s.quest[k] = Math.max(0, Number(s.quest[k]) || 0);
        });
        if (!Array.isArray(s.gateFilled)) s.gateFilled = [];
        s.gateFilled = s.gateFilled.filter((x) => typeof x === "string");
        s.gateDone = !!s.gateDone;
        if (!Array.isArray(s.verificationIds)) s.verificationIds = [];
        if (!Array.isArray(s.verificationFacts)) s.verificationFacts = [];
        s.verificationFacts = s.verificationFacts.filter((x) => typeof x === "string");
        if (!s.wechatMessages || typeof s.wechatMessages !== "object" || Array.isArray(s.wechatMessages)) s.wechatMessages = {};
        Object.keys(s.wechatMessages).forEach((k) => {
          const arr = s.wechatMessages[k];
          s.wechatMessages[k] = Array.isArray(arr)
            ? arr.filter((m) => m && typeof m === "object" && typeof m.text === "string")
                .map((m) => ({ who: m.who === "user" ? "user" : "scammer", text: m.text.slice(0, 500), time: String(m.time || "") }))
                .slice(-60)
            : [];
        });
        if (!Array.isArray(s.callLog)) s.callLog = [];
        s.callLog = s.callLog.filter((c) => c && typeof c === "object")
          .map((c) => ({
            id: String(c.id || ""), name: String(c.name || ""), number: String(c.number || ""),
            time: String(c.time || ""), type: ["missed", "out", "in"].includes(c.type) ? c.type : "in",
            detail: c.detail ? String(c.detail) : undefined,
          })).slice(0, 20);
        if (!Array.isArray(s.smsMessages)) s.smsMessages = [];
        s.smsMessages = s.smsMessages.filter((m) => m && m.id && m.from && m.body)
          .map((m) => ({
            id: String(m.id), from: String(m.from), body: String(m.body),
            preview: m.preview ? String(m.preview) : undefined,
            time: String(m.time || ""), unread: !!m.unread,
          })).slice(0, 8);
        if (!Array.isArray(s.moments)) s.moments = [];
        s.moments = s.moments.filter((m) => m && m.kind && m.title && m.text).slice(-24);
         s.scammerState = normalizeScammerState(s.scammerState);
if (!s.run || typeof s.run!== "object") {
s.run = { number: 1, seed: "classic-1", lineId: "classic", difficulty: "standard", challenge: false, startedAt: Date.now()};
} else {
s.run = {
number: Math.max(1, Number(s.run.number) || 1),
seed: String(s.run.seed || "classic-1"),
lineId: runLineById(s.run.lineId).id,
difficulty: normalizeDifficulty(s.run.difficulty),
challenge:!!s.run.challenge,
startedAt: s.run.startedAt || Date.now(),
};
}
return s;
      }
    }
  } catch (e) {}
  return freshStory();
}
function saveStory(s) { try { localStorage.setItem(STORY_KEY, JSON.stringify(s)); } catch (e) {} }
let story = loadStory();
let disclosureShown = false; // 声明弹窗每轮故事只出现一次
// 第 24 轮：只记真实发生过的关键时刻，不打分、不复盘。结局用它讲故事：
// 赢了看“哪几下把他钉住”，输了看“钱是怎样一步步转出去的”。
function recordStoryMoment(kind, title, text, opts) {
  const o = opts || {};
  if (!Array.isArray(story.moments)) story.moments = [];
  const id = o.id || (kind + "-" + (o.stage || (journey.campaignEpisode && journey.campaignEpisode.stage) || 0) + "-" + title);
  if (story.moments.some((m) => m.id === id)) return null;
  const moment = {
    id,
    kind,
    title: String(title || "").slice(0, 42),
    text: String(text || "").slice(0, 150),
    stage: o.stage || (journey.campaignEpisode && journey.campaignEpisode.stage) || 0,
    at: Date.now(),
  };
  story.moments.push(moment);
  story.moments = story.moments.slice(-24);
  if (o.save !== false) saveStory(story);
  return moment;
}
// 第 20 轮：玩家原话与骗子状态跨节拍延续。只存本机故事存档；
// AI 模式下当前对话会发给模型生成回复，重启故事会清空记忆与状态。
function noteStoryPlayerLine(text, analysis, source) {
  const priorMemory = Array.isArray(story.playerMemory) ? story.playerMemory.slice() : [];
  story.scammerState = updateScammerState(story.scammerState, analysis);
  story.playerMemory = rememberPlayerLine(priorMemory, text, analysis, source);
  saveStory(story);
  return priorMemory;
}
function syncSessionToStory() {
  if (!session || !journey.campaignEpisode) return;
  story.playerMemory = Array.isArray(session.playerMemory) ? session.playerMemory.slice(-18) : story.playerMemory;
  story.scammerState = normalizeScammerState(session.scammerState);
  saveStory(story);
}

// ---------- 第 22 轮：主动核实编排 ----------
// 核实发生在节拍内部或间隙：离开聊天去电话/银行/淘宝/微信，拿到事实后
// 记证据、付时间代价（耐心降、压力升），回聊天时骗子必须当场应对。
let pendingVerificationResponse = story.pendingVerification || null;
let verificationBannerTimer = null;
function verificationPersonaId() {
  if (session && session.persona) return session.persona.id;
  const ep = currentFlowEpisode();
  if (ep && ep.personaId) return ep.personaId;
  if (currentPersona) return currentPersona.id;
  return "rebate";
}
function verificationContext() {
const ep = currentFlowEpisode();
const run = currentRun();
const persona = session && session.persona ? session.persona : runPersonaForEpisode(ep);
const spec = variantSpecForEpisode(journey.campaignEpisode || ep);
return {
episodeId: journey.campaignEpisode ? journey.campaignEpisode.id : ep ? ep.id : null,
personaId: verificationPersonaId(),
stepIndex: session ? session.stepIndex : 0,
paidTotal: session ? (session.paidTotal || 0) : (story.lostTotal || 0),
balance: wallet.balance,
branchVariant: story.branchVariant,
seed: isClassicRun() ? null : run.seed,
difficulty: run.difficulty,
amount: persona ? persona.amount : null,
variant: persona && persona._variant ? persona._variant : spec,
};
}
function applyVerification(record, opts) {
  if (!record) return { isNew: false, evidenceAwarded: false };
  const options = opts || {};
  const campaignContext = !!journey.campaignEpisode || !session;
  let result = { isNew: false, evidenceAwarded: false };
  if (campaignContext) story.verificationCount = (story.verificationCount || 0) + 1;
  if (session && !session.ended) {
    result = recordVerification(session, record);
    if (campaignContext) {
      (session.verificationIds || []).forEach((id) => { if (!story.verificationIds.includes(id)) story.verificationIds.push(id); });
      (session.verificationFacts || []).forEach((f) => { if (!story.verificationFacts.some((x) => x.id === f.id)) story.verificationFacts.push(f); });
      if (result.evidenceAwarded) {
        story.quest.evidence += 1;
        session.verificationQuestEvidenceCounted = (session.verificationQuestEvidenceCounted || 0) + 1;
      }
    }
    syncSessionToStory();
  } else {
    result.isNew = !story.verificationIds.includes(record.id);
    if (result.isNew) {
      story.verificationIds.push(record.id);
      if (record.fact) story.verificationFacts.push({ id: record.id, channel: record.channel, fact: record.fact });
      if (record.evidence) {
        story.quest.evidence += 1;
        result.evidenceAwarded = true;
      }
    }
    const s = normalizeScammerState(story.scammerState);
    s.trust -= record.evidence ? 8 : 3;
    s.pressure += record.evidence ? 14 : 7;
    s.patience -= record.evidence ? 12 : 6;
    s.challengeStreak += 1;
    s.complianceStreak = 0;
    s.lastIntent = "verify";
    s.tactic = s.patience <= 30 || s.pressure >= 72 ? "限时施压" : "阻拦核实";
    story.scammerState = normalizeScammerState(s);
  }
  if (campaignContext && result.isNew) story.quest.verifications = (story.quest.verifications || 0) + 1;
  if (campaignContext && result.isNew && (result.evidenceAwarded || record.evidence)) {
    const channelName = record.channel === "family" ? "问了家人"
      : record.channel === "bank" ? "查了银行"
      : record.channel === "taobao" ? "查了淘宝订单"
      : record.channel === "fake-call" ? "识破了假专线"
      : "打了官方电话";
    recordStoryMoment("verification", channelName, record.fact || record.title || "核实结果和骗子说的不一样。", {
      id: "verify-" + record.id,
      stage: journey.campaignEpisode ? journey.campaignEpisode.stage : (currentFlowEpisode() || {}).stage || 0,
      save: false,
    });
  }
  if (options.pending !== false) {
    pendingVerificationResponse = record;
    if (campaignContext) story.pendingVerification = record;
  }
  if (campaignContext) saveStory(story);
  if (session && !session.ended) saveDrillSnapshot();
  try { renderHomeQuest(); } catch (e) {}
  return result;
}
function verificationBannerText(record) {
  const personaId = record.personaId || verificationPersonaId();
  if (record.channel === "fake-call" && record.identified) return "你把专线挂了？名额我可不保证还留得住，赶紧回来。";
  if (record.channel === "fake-call") return "专线都确认了，别再犹豫，赶紧回来把流程走完。";
  if (personaId === "police") return "你刚才去哪了？案情保密，不要再乱打电话，马上回来配合。";
  if (personaId === "refund") return "您刚才去核实了？名额马上截止，赶紧回来确认。";
  if (personaId === "invest") return "你去问谁了？行情不等人，赶紧回来锁名额。";
  if (personaId === "piglove" || personaId === "piginvest") return "你去问谁了？你把我们的事告诉外人了？快回来，我等你。";
  if (personaId === "pigservice") return "解冻窗口马上关闭，您赶紧回来确认费用。";
  return "你刚才去哪了？名额只给你留几分钟，赶紧回来确认。";
}
function showVerificationBanner(record) {
  const banner = $("phoneNotifBanner");
  if (!banner || !record) return;
  const ep = currentFlowEpisode();
  const title = ep && ep.id === "ep1" ? (isPigRun() ? loverName() : "返利助手") : currentPersona ? currentPersona.name : ep ? ep.title : "新消息";
  banner.innerHTML = "";
  banner.appendChild(el("strong", "", "💬 " + title));
  banner.appendChild(el("span", "", verificationBannerText(record)));
  banner.classList.remove("hidden");
  playSound("banner");
  vibrate(40);
  if (verificationBannerTimer) clearTimeout(verificationBannerTimer);
  verificationBannerTimer = setTimeout(() => banner.classList.add("hidden"), 9000);
  ensureFlowNotification({ silent: true });
}
function hideVerificationBanner() {
  const banner = $("phoneNotifBanner");
  if (banner) banner.classList.add("hidden");
  if (verificationBannerTimer) { clearTimeout(verificationBannerTimer); verificationBannerTimer = null; }
}
async function deliverPendingVerificationResponse() {
  const record = pendingVerificationResponse;
  if (!record || $("screenChat").classList.contains("hidden") || aiWaiting) return false;
  pendingVerificationResponse = null;
  story.pendingVerification = null;
  saveStory(story);
  hideVerificationBanner();
  const scripted = verificationResponseFor(record.personaId || verificationPersonaId(), record, verificationContext());
  const userText = record.channel === "fake-call"
    ? (record.identified ? "我刚打了你给的专线，听出来不对劲，已经挂了" : "我刚打了你给的专线，对方确认了")
    : "我刚主动核实完：" + (record.fact || record.title || "结果和你说的不一样");
  if ($("screenChat").classList.contains("beat-mode")) {
    if (introBeatPhase === "finished" || introBeatPhase === "joining") return false;
    await beatScammerLine(scripted, isPigRun() ? "玩家刚主动核实并回到聊天：必须用感情绑架应对核实结果，再把他拉回继续聊天、信任你的流程。" : "玩家刚主动核实并回到聊天：必须圆谎、阻拦或换招应对核实结果，再把他拉回进群流程。", userText, analyzePlayerText(userText, null), story.playerMemory || [], { verification: record });
    saveIntroBeatSnapshot();
    return true;
  }
  if (!session || session.ended) return false;
  const step = currentStep(session);
  const analysis = analyzePlayerText(userText, step);
  let line = null;
  if (session.aiActive) {
    aiWaiting = true;
    setInputDisabled(true);
    showTyping();
    try {
      line = await aiDeflect(session, step, userText, "skeptical", analysis, { verification: record });
    } finally {
      hideTyping();
      aiWaiting = false;
      setInputDisabled(false);
    }
  }
  if (!session || session.ended || $("screenChat").classList.contains("hidden")) return false;
  addScammerMsg(line || scripted, null, false, !!line);
  if (!line) session.log.push({ role: "scammer", text: scripted });
  if (step) {
    renderChoices(step);
    startStepTimer(step);
  }
  syncSessionToStory();
  saveDrillSnapshot();
  return true;
}
function familyDraftFor(personaId) {
  if (personaId === "police") return "妈，我接到一个电话，说我涉嫌洗钱，让我把钱转到安全账户，还不让我告诉家人。这个靠谱吗？";
  if (personaId === "refund") return "妈，淘宝客服说我有 1,980 元赔偿，让我报银行卡号和验证码。这个靠谱吗？";
  if (personaId === "invest") return "妈，我进了个投资群，老师说稳赚不赔，让我交 VIP 费和保证金。这个靠谱吗？";
  if (personaId === "rebate") return "妈，有人让我刷单先垫钱再返佣金，说是内部任务。这个靠谱吗？";
  if (personaId === "piglove") return "妈，我网上认识了一个人，聊得很好，他说有个投资门路带我一起赚，还让我先小额试投。这个靠谱吗？";
  if (personaId === "piginvest") return "妈，我网恋对象让我加码投资，账户显示盈利几十万，但提现要交保证金。这个靠谱吗？";
  if (personaId === "pigservice") return "妈，我网恋对象联系不上了，平台客服让我交解冻费和税费才能提现。这个靠谱吗？";
const persona = getPersona(personaId);
return "妈，我遇到一个「" + (persona ? persona.name : "陌生来电") + "」的事，对方让我先转账、报验证码，还催得很急。这个靠谱吗？";
}
function returnFromVerification() {
  hideVerificationBanner();
  const chat = $("screenChat");
  if (chat.classList.contains("beat-mode") && $("chatLog").children.length > 0) {
    showScreen("screenChat");
    setTimeout(() => deliverPendingVerificationResponse(), 200);
    return;
  }
  if (session && !session.ended && $("chatLog").children.length > 0) {
    showScreen("screenChat");
    const step = currentStep(session);
    if (step && $("choiceBar").children.length === 0) renderChoices(step);
    setTimeout(() => deliverPendingVerificationResponse(), 200);
    return;
  }
  if (journey.campaignEpisode || story.gateDone) resumeFlow();
  else if (currentPersona) startChatDrill(currentPersona);
  else showHome();
}
function startVerificationAction(action) {
  if (!action) return false;
  clearTimer();
  const wrap = $("chatTimerWrap");
  if (wrap) wrap.classList.add("hidden");
  if ($("screenChat").classList.contains("beat-mode")) saveIntroBeatSnapshot();
  else if (session && !session.ended) saveDrillSnapshot();
  if (action.type === "call") startVerificationCall(action);
  else if (action.type === "bank") openBank();
  else if (action.type === "taobao") openTaobaoApp();
  else if (action.type === "family") {
    openWechat();
    renderWechatChat(action.contactId || "family");
    const input = $("wechatFreeInput");
    if (input) {
      input.value = familyDraftFor(verificationPersonaId());
      updateWechatSendState();
    }
  }
  return true;
}

// ---------- 第 18 轮：连续流程的衔接与续玩 ----------
// 当前节拍由 campaign.episodeIndex 决定（旧存档字段，沿用）。节拍结束时
// 直接排下一拍：先在当前聊天里给一句衔接 + 一个继续按钮，停留几秒自动进
// 下一拍；玩家点返回回桌面则取消自动进入，靠任务卡/通知/桌面横幅回来。
// 刷新后通知不在内存里，ensureFlowNotification 按当前节拍重建一张。
let flowTransitionTimer = null;
let flowTransitionToken = 0;
function currentFlowEpisode() {
  applyEp3Variant();
  return CAMPAIGN_EPISODES[campaign.episodeIndex] || null;
}
function flowDone() {
  return campaign.episodeIndex >= CAMPAIGN_EPISODES.length;
}
function ensureFlowNotification(opts) {
  if (!story.gateDone) return;
  const ep = currentFlowEpisode();
  const currentId = ep ? "flow-" + ep.id : null;
  notifications = notifications.filter((n) => !String(n.id).startsWith("flow-") || n.id === currentId);
  if (!ep) { renderHomeNotifications(); renderHomeBadges(); return; }
  pushNotification({
    id: currentId, app: ep.flow === "phone" ? "phone" : "wechat",
    appIcon: ep.flow === "phone" ? "📞" : "💬", contactId: ep.id === "ep1" ? "helper" : null,
    title: ep.noticeTitle || ep.title, body: ep.noticeBody || "团伙又找上门了。",
    action: () => resumeFlow(),
  }, opts);
}
function cancelFlowTransition() {
  flowTransitionToken++;
  if (flowTransitionTimer) { clearTimeout(flowTransitionTimer); flowTransitionTimer = null; }
}
function queueFlowTransition(nextEp) {
  if (!nextEp) return;
  ensureFlowNotification();
  const bar = $("choiceBar");
  bar.innerHTML = "";
  const token = ++flowTransitionToken;
  const go = () => {
    if (token !== flowTransitionToken) return;
    flowTransitionToken++;
    if (flowTransitionTimer) { clearTimeout(flowTransitionTimer); flowTransitionTimer = null; }
    startFlowStage(nextEp);
  };
  const b = el("button", "choice neutral", nextEp.continueLabel || "继续 →");
  b.addEventListener("click", go);
  bar.appendChild(b);
  if (flowTransitionTimer) clearTimeout(flowTransitionTimer);
  flowTransitionTimer = setTimeout(() => {
    // 还停在聊天里才自动接上；已经回桌面/去别的 App，就等玩家点通知或任务卡回来。
    if (token === flowTransitionToken && !$("screenChat").classList.contains("hidden")) go();
  }, 3000);
}
function prepareFlowStage(ep) {
  journey.campaignEpisode = ep;
  applyEp3Variant();
  const snap = ep.personaId ? loadDrillSnapshot() : null;
  const hasSnap = !!(snap && snap.personaId === ep.personaId && snap.episodeId === ep.id);
  const basePrelude = campaign.memory.exposed ? ep.preludeWary : ep.prelude;
  const callback = ep.id === "ep1" ? "" : memoryCallback(story.playerMemory || [], ep.personaId);
  journey.campaignPrelude = hasSnap ? null : (callback ? callback + basePrelude : basePrelude);
  return hasSnap;
}
function startFlowStage(ep) {
  if (!ep) { showHome(); return; }
  cancelFlowTransition();
  campaign.started = true;
  saveCampaign(campaign);
  const hasSnap = prepareFlowStage(ep);
  if (ep.type === "beat") { runIntroBeat(ep); return; }
  if (hasSnap) { startDrillSession(ep.personaId); return; }
  startEpisodeDrill(ep);
}
function resumeFlow() {
  if (flowDone()) { showHome(); return; }
  startFlowStage(currentFlowEpisode());
}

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
  const gate = $("regGate"), card = $("gateCard") || document.querySelector(".gate-card");
  const form = $("gateForm");
  if (gate) gate.classList.remove("gate-finishing");
  if (card) card.classList.remove("gate-card-shake");
  const collectFilled = () => {
    document.querySelectorAll("#gateFields input, #gateFields textarea").forEach((i) => {
      if (i.value.trim()) filled.add(i.dataset.field);
    });
  };
  const renderStep = () => {
    const stepNo = stepIdx + 1;
    if (gate) gate.dataset.step = String(stepNo);
    if (card) card.dataset.step = String(stepNo);
    $("gateProgressText").textContent = "第 " + stepNo + " 步 / 共 " + GATE_STEPS.length + " 步";
    const count = $("gateProgressCount");
    if (count) count.textContent = stepNo + " / " + GATE_STEPS.length;
    $("gateProgressFill").style.width = (stepNo / GATE_STEPS.length * 100) + "%";
    document.querySelectorAll("#gateSegments span").forEach((seg, i) => {
      seg.classList.toggle("done", i < stepIdx);
      seg.classList.toggle("current", i === stepIdx);
    });
    const box = $("gateFields");
    box.innerHTML = "";
    box.className = stepIdx === GATE_STEPS.length - 1 ? "gate-fields gate-fields-final" : "gate-fields";
    GATE_STEPS[stepIdx].forEach((fid, i) => {
      const fm = FIELD_META[fid];
      const wrap = el("div", "reg-field" + (fm.textarea ? " reg-field-open" : ""));
      wrap.style.setProperty("--field-i", String(i));
      const label = el("label", "reg-field-label");
      label.htmlFor = "gate-field-" + fid;
      label.innerHTML = `<span class="field-ic" aria-hidden="true">${fm.ic}</span><span>${fm.label}</span>`;
      const input = el(fm.textarea ? "textarea" : "input");
      if (!fm.textarea) input.type = "text";
      if (fm.textarea) input.rows = 4;
      input.id = "gate-field-" + fid;
      input.placeholder = fm.placeholder;
      input.maxLength = fm.textarea ? 120 : 40;
      input.autocomplete = "off";
      input.autocapitalize = "off";
      input.spellcheck = false;
      if (fm.inputMode) input.inputMode = fm.inputMode;
      if (fm.mono) input.classList.add("field-mono");
      input.dataset.field = fid;
      input.addEventListener("input", () => {
        input.classList.remove("field-empty");
        wrap.classList.toggle("filled", !!input.value.trim());
      });
      wrap.appendChild(label);
      wrap.appendChild(input);
      box.appendChild(wrap);
    });
    // 第 5 步“微信号或 ins”：填一个就行
    if (stepIdx === 4) {
      const hint = el("div", "gate-hint", "微信号、ins，填一个就行");
      hint.style.setProperty("--field-i", "2");
      box.appendChild(hint);
    }
    const next = $("gateNextBtn");
    next.textContent = stepIdx === GATE_STEPS.length - 1 ? "完成注册 →" : "继续 →";
    next.dataset.step = String(stepNo);
    if (card) {
      card.classList.remove("gate-step-in");
      void card.offsetWidth;
      card.classList.add("gate-step-in");
    }
    // 桌面端自动聚焦第一个字段；移动端不抢键盘，避免一打开就遮住页面。
    try {
      if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
        const first = box.querySelector("input, textarea");
        if (first) setTimeout(() => first.focus({ preventScroll: true }), 90);
      }
    } catch (e) {}
  };
  const advance = () => {
    const inputs = [...document.querySelectorAll("#gateFields input, #gateFields textarea")];
    const empty = inputs.filter((i) => !i.value.trim());
    // 第 5 步是“或”：两个都空才拦，只填一个就能过；其他步必须全填
    const blocked = stepIdx === 4 ? empty.length === inputs.length : empty.length > 0;
    if (blocked) {
      const targets = stepIdx === 4 ? empty : empty;
      targets.forEach((i) => {
        i.classList.remove("field-empty");
        void i.offsetWidth;
        i.classList.add("field-empty");
      });
      if (card) {
        card.classList.remove("gate-card-shake");
        void card.offsetWidth;
        card.classList.add("gate-card-shake");
      }
      const first = targets[0];
      if (first) {
        first.focus({ preventScroll: true });
        setTimeout(() => first.scrollIntoView({ block: "center", behavior: "smooth" }), 30);
      }
      return;
    }
    collectFilled();
    stepIdx++;
    if (stepIdx >= GATE_STEPS.length) {
      // 走完 6 步：上当了
      finishGate("completed", 6, [...filled]);
    } else {
      renderStep();
      if (gate) gate.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
  if (form) form.onsubmit = (e) => { e.preventDefault(); advance(); };
  else $("gateNextBtn").onclick = advance;
  $("gateClose").onclick = () => {
    // 点 × 退出：没上当（不管之前填了几步）
    collectFilled();
    finishGate("quit", stepIdx + 1, [...filled]);
  };
  renderStep();
}
function finishGate(outcome, step, filledIds) {
  story.gateDone = true;
  story.gateOutcome = outcome;
  story.gateStep = step;
  story.gateFilled = filledIds;
  if (outcome === "quit") {
    recordStoryMoment("gate", "注册页前停住了", "你在第 " + step + " 步点下 ×，没把资料继续交出去。", { id: "gate-quit", stage: 0, save: false });
  } else {
    recordStoryMoment("turning", "注册页走完了", "6 步资料一步步交出去，骗局还没进手机就已经开始了。", { id: "gate-completed", stage: 0, save: false });
  }
  saveStory(story);
  const gate = $("regGate");
  if (gate) gate.classList.add("gate-finishing");
  showDisclosurePopup(outcome, step);
}
function showDisclosurePopup(outcome, quitStep) {
  if (disclosureShown) { enterPhoneAfterGate(); return; }
  disclosureShown = true;
  const overlay = $("popupOverlay"), card = $("popupCard");
  const icon = $("popupIcon"), kicker = $("popupKicker"), title = $("popupTitle");
  const metric = $("popupMetric"), text = $("popupText"), disclosure = $("popupDisclosure"), btn = $("popupBtn");
  overlay.dataset.outcome = outcome;
  if (card) card.dataset.outcome = outcome;
  if (outcome === "quit") {
    const pct = QUIT_BEAT[quitStep] || 25;
    icon.textContent = "✓";
    if (kicker) kicker.textContent = "停住了";
    title.textContent = "做得好，你识破了！";
    if (metric) metric.innerHTML = `<strong>${pct}%</strong><span>超越的人</span>`;
    text.textContent = "你在第 " + quitStep + " 步就反应过来了。";
  } else {
    icon.textContent = "!";
    if (kicker) kicker.textContent = "刚才那个注册是假的";
    title.textContent = "你全填了。";
    if (metric) metric.innerHTML = `<strong>6 / 6</strong><span>步都走完了</span>`;
    text.textContent = "它一步步要的，正是骗子最想要的东西。";
  }
  if (disclosure) disclosure.textContent = "本游戏不收集任何人的信息。";
  btn.textContent = "进入手机 →";
  playSound(outcome === "quit" ? "popupGood" : "popupBad");
  prefetchIntroOpening(); // 玩家读弹窗的几秒先把开场白请求发出去
  overlay.classList.remove("hidden", "popup-leaving");
  setTimeout(() => { try { btn.focus({ preventScroll: true }); } catch (e) {} }, 80);
}
let openingArrivalPending = false;
function closeDisclosureAndEnter() {
  const overlay = $("popupOverlay");
  if (!overlay || overlay.classList.contains("hidden") || overlay.classList.contains("popup-leaving")) return;
  overlay.classList.add("popup-leaving");
  getAudioCtx(); // 用户手势里初始化音频
  setTimeout(() => {
    overlay.classList.add("hidden");
    overlay.classList.remove("popup-leaving");
    enterPhoneAfterGate();
  }, 190);
}
function enterPhoneAfterGate() {
  document.body.classList.remove("gate-mode");
  document.body.classList.add("phone-arrival");
  openingArrivalPending = true;
  campaign.started = true;
  saveCampaign(campaign);
  applyEp3Variant();
  // 当前节拍的通知（锁屏上就能看到，点它直接进当前节拍）
  ensureFlowNotification();
  showLock();
  setTimeout(() => document.body.classList.remove("phone-arrival"), 900);
}

// ---------- 开场小场景（返利到账） ----------
// 轻量剧本：不用演练会话，只用聊天屏 + 选项；分数只进手机，不进注册。
// 第 18 轮：小场景也有快照（阶段 + 对话），回桌面/刷新后接着聊，不重开、
// 不重复到账、不重复记拖住；结束时直接衔接到任务群，不再回桌面点下一段。
const INTRO_BEAT_KEY = "fangpian_intro_beat_v1";
let introBeatOpened = false;
let introBeatRunToken = 0;
let introBeatAsked = false; // 小场景里玩家已经问过“为什么要垫钱”（自由输入和问话按钮共用）
let introBeatPhase = "opening"; // opening | choices | asking | askedChoices | joining | finished
let beatAskFn = null; // 小场景自由输入处理（举报/拒绝/进群/追问都走同一条路）
let introPendingTexts = []; // 开场白还没到时玩家先打的话，开场后依次处理
let introLastMemoryCallback = null;
function saveIntroBeatSnapshot() {
  if (campaign.episodeIndex !== 0 || introBeatPhase === "finished") return;
  try {
    localStorage.setItem(INTRO_BEAT_KEY, JSON.stringify({
      episodeId: "ep1", phase: introBeatPhase, asked: introBeatAsked, uiLog: drillUiLog.slice(), seed: currentRun().seed, lineId: currentRun().lineId,
      slipCaught: !!story.introSlipCaught, pivotUsed: !!story.introPivotUsed,
    }));
  } catch (e) {}
}
function loadIntroBeatSnapshot() {
  try {
    const raw = localStorage.getItem(INTRO_BEAT_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap || typeof snap !== "object" || snap.episodeId !== "ep1" || !Array.isArray(snap.uiLog)) return null;
if (snap.seed && snap.seed !== currentRun().seed) return null;
    snap.uiLog = sanitizeUiLog(snap.uiLog);
    snap.phase = ["opening", "choices", "asking", "askedChoices", "joining", "finished"].includes(snap.phase) ? snap.phase : "opening";
    snap.asked = !!snap.asked;
    return snap;
  } catch (e) { return null; }
}
function clearIntroBeatSnapshot() {
  try { localStorage.removeItem(INTRO_BEAT_KEY); } catch (e) {}
}
// 第 27 轮：开场白预取。玩家还在看反转弹窗/锁屏/桌面时就先发 AI 请求，
// 进聊天时大概率已经回来；没回来就接着等同一个请求，不重复发。
let introOpeningPrefetch = null; // { key, promise }
function introOpeningSpec() {
  const detail = introRunDetail();
  const line = runLineById(currentRun().lineId);
  if (isPigRun()) {
    // 第 34 轮：杀猪盘开场不是返利到账，而是社交搭讪 + 日常关心养感情，
    // 时间感用聊天时间戳推进（晚上搭讪 → 第二天早安 → 几天后晚安），不分天数屏。
    // 身份矛盾埋点：先说在本地城市做外贸，后面说常驻香港（种子变体 alt 城市）。
    const idn = detail.identity;
    const altCity = detail.detail && detail.detail.altIdentity ? detail.detail.altIdentity.city : "香港";
    const script = [
      { time: "21:47", text: "你好，我叫" + idn.name + "，在" + idn.city + "做外贸。你的头像很特别，想认识一下。" },
      { time: "21:52", text: "我平时跑步、旅行，朋友圈有照片。一个人久了，就想找个人说说话。" },
      { time: "第二天 07:30", text: "早安。昨晚睡得好吗？记得吃早餐，别饿着肚子出门。" },
      { time: "几天后 22:15", text: "其实我常驻" + altCity + "，生意都在那边，偶尔才回来。以后我陪你聊天，慢慢就不孤单了。" },
    ];
    return {
      script,
      goal: "《社交搭讪》：先日常关心养感情，让玩家愿意继续聊天。开场身份必须与本局一致，台词克制，不谈钱。",
      requiredText: "我叫" + idn.name + "，在" + idn.city + "做外贸",
      persona: personaVariant("piglove", { seed: currentRun().seed, stage: 2, lineId: currentRun().lineId, difficulty: currentRun().difficulty }),
    };
  }
  const persona = isClassicRun() ? getPersona("rebate") : personaVariant("rebate", { seed: currentRun().seed, stage: 1, lineId: currentRun().lineId, difficulty: currentRun().difficulty });
  const tonePrefix = currentRun().difficulty === "gentle" ? "不着急，你先查一下到账，慢慢看。" : currentRun().difficulty === "sharp" ? "名额只留几分钟，你先查到账。" : "";
  const invite = line.ep1Invite || ("想赚更多？现在进任务群做第一单，垫 " + detail.amount + " 返 198。");
  return {
    script: "注册奖励 " + currencySymbol() + "198 已到账，查一下银行 App。" + tonePrefix + detail.claim + "任务不用你自己垫钱。" + invite,
    goal: "《返利到账》：让玩家相信返利是真的，答应马上进入下一拍。开场身份和金额必须与本局一致。",
    requiredText: detail.claim + "任务不用你自己垫钱。",
    persona,
  };
}
function prefetchIntroOpening() {
  try {
    if (!getAiSettings().enabled) return;
    if (campaign.episodeIndex !== 0 || flowDone()) return;
    const ep = currentFlowEpisode();
    if (!ep || ep.id !== "ep1") return;
    if (introBeatOpened) return;
    const snap = loadIntroBeatSnapshot();
    if (snap && snap.uiLog.length > 0) return;
    const key = currentRun().seed + "|" + currentRun().lineId;
    if (introOpeningPrefetch && introOpeningPrefetch.key === key) return;
    const spec = introOpeningSpec();
    const promise = aiBeatLine(spec.goal, null, null, {
      requiredText: spec.requiredText, persona: spec.persona, history: [], prefetch: true,
    }).catch(() => null);
    introOpeningPrefetch = { key, promise };
  } catch (e) {}
}
function runIntroBeat(ep) {
journey.campaignEpisode = ep;
const introDetail = introRunDetail();
const introLine = runLineById(currentRun().lineId);
const introJoinLabel = introLine.ep1JoinLabel || "好，进群看看";
const pig = isPigRun();
const lover = introDetail.identity.name;
currentPersona = pig ? personaVariant("piglove", { seed: currentRun().seed, stage: 2, lineId: currentRun().lineId, difficulty: currentRun().difficulty })
  : isClassicRun() ? getPersona("rebate") : personaVariant("rebate", { seed: currentRun().seed, stage: 1, lineId: currentRun().lineId, difficulty: currentRun().difficulty });
  session = null; // 小场景不用演练会话，顺带清掉上一局的残 session
  $("chatAvatar").innerHTML = avatarFor(pig ? "piglove" : "helper", 40);
  $("chatName").textContent = pig ? lover : "返利助手";
  $("chatStatus").textContent = "在线";
  $("screenChat").classList.add("beat-mode");
  showScreen("screenChat");

  const finish = (outcome, present) => {
    if (introBeatPhase === "finished") return;
    introBeatPhase = "finished";
    const moneyDelta = outcome === "reported" ? 50 : 0;
    if (outcome === "declined") {
      recordStoryMoment("refusal", pig ? "在搭讪时停住了" : "在「返利到账」停住了", pig ? "陌生人搭讪养感情，你没顺着聊下去。" : currencySymbol() + "198 到账也没把你拉进下一拍。", { id: "refused-ep1", stage: 1, save: false });
    } else if (outcome === "join") {
      recordStoryMoment("turning", pig ? "和他聊了起来" : isClassicRun() ? "跟着进了任务群" : "跟着进了下一拍", pig ? "每天早安晚安，感情先到位，钱的事后面才来。" : currencySymbol() + "198 先到账，让后面的要求看起来像正常流程。", { id: "join-ep1", stage: 1, save: false });
    }
    recordStoryBeat({ stage: 1, title: ep.title, outcome, moneyDelta });
    clearIntroBeatSnapshot();
    if (present) { present(); return; }
    $("screenChat").classList.remove("beat-mode");
    queueFlowTransition(CAMPAIGN_EPISODES[1]);
  };
  const joinFlow = async (userText, analysis, priorMemory, alreadyShown) => {
    if (introBeatPhase === "joining" || introBeatPhase === "finished") return;
    introBeatPhase = "joining";
    if (!alreadyShown) addUserMsg(userText);
    saveIntroBeatSnapshot();
    $("choiceBar").innerHTML = "";
    await beatScammerLine(pig ? "太好了。以后每天我都陪你聊天，你有什么心事都可以跟我说。" : isClassicRun() ? "好，群里见，第一单我给你留着。" : "好，我把你拉进去，第一单给你留着。", pig ? "玩家愿意继续聊天：先接住他的原话，再表达开心和陪伴，别谈钱。" : "玩家答应进入下一拍：先接住他的原话，再确认马上开始，第一单给他留着。", userText, analysis, priorMemory);
    finish("join");
  };
  const declineFlow = (userText, alreadyShown) => {
    if (introBeatPhase === "finished") return;
    if (!alreadyShown) addUserMsg(userText);
    campaign.memory.exposed = true;
    saveCampaign(campaign);
    finish("declined");
  };
  const reportFlow = (userText, alreadyShown) => {
    if (introBeatPhase === "finished") return;
    if (!alreadyShown) addUserMsg(userText);
    walletTx("举报奖励", 50);
    story.quest.flaws += 1; // 主线：识破一个破绽
    story.quest.reports += 1; // 主线：举报一次
    recordStoryMoment("report", pig ? "在搭讪时打了 " + hotline() : "在「返利到账」打了 " + hotline(), pig ? "陌生人搭讪养感情，你第一拍就把聊天记录交了出去。" : "第一拍就没顺着他走，把聊天记录交了出去。", { id: "report-ep1", stage: 1, save: false });
    saveStory(story);
    campaign.memory.exposed = true;
    campaign.memory.reported++;
    saveCampaign(campaign);
    const aiOpts = buildAiSessionOpts();
    const counts = Object.assign({}, story.quest);
    const context = {
      sessionForAi: { persona: currentPersona, ai: aiOpts, aiActive: !!aiOpts, aiFailures: 0, aiMessages: 0 },
      persona: currentPersona,
      personaName: pig ? lover : "返利助手",
      ep,
      finalBeat: false,
      userText,
      hotline: hotline(),
      proofPoints: proofPointsForReport(null, ep),
      counts,
      flawCount: counts.flaws || 0,
      evidenceCount: counts.evidence || 0,
      verificationCount: counts.verifications || 0,
      reportCount: counts.reports || 1,
      feedback: reportFeedbackFor(ep, false),
      history: drillUiLog.slice(-8).filter((m) => m.text).map((m) => (m.kind === "user" ? "玩家：" : "骗子：") + m.text),
    };
    context.progressPercent = reportProgressPercent(ep, counts, false);
    finish("reported", () => {
      const present = () => {
        $("screenChat").classList.remove("beat-mode");
        queueFlowTransition(CAMPAIGN_EPISODES[1]);
      };
      playReportClimax(context).then((ok) => { if (ok) present(); }).catch(() => { resetReportClimaxState(); present(); });
    });
  };
  const renderAskedChoices = () => {
    const bar = $("choiceBar");
    bar.innerHTML = "";
    const go = el("button", "choice compliant", introJoinLabel);
go.addEventListener("click", () => handleIntroText(introJoinLabel));
    const no = el("button", "choice skeptical", pig ? "不聊了" : "不去了");
    no.addEventListener("click", () => handleIntroText(pig ? "不聊了" : "不去了"));
    const rep = el("button", "choice undercover", "🚩 举报他");
    rep.addEventListener("click", () => handleIntroText("我举报你了"));
    bar.appendChild(go);
    bar.appendChild(no);
    bar.appendChild(rep);
  };
  const askPad = async (userText, analysis, priorMemory, turnContext) => {
    const text = userText || (pig ? "我们认识吗？" : "返利为什么要我垫钱？");
    const a = analysis || analyzePlayerText(text, null);
    await beatScammerLine(
      pig ? "我们不认识，我是真心想认识你。你这样防着我，我有点难过。我每天陪你聊天，图什么呢？" : "垫付只是走个流程，本金马上返，你看注册奖励不是已经到账了吗？",
      pig ? "玩家在追问、核实、要证据、拖延或透露难处：第一句直接回答他的原话，再用感情留住他，别谈钱，别露馅。" : "玩家在追问、核实、要证据、拖延或透露难处：第一句直接回答他的原话，再把他拉回进入下一拍，别露馅。",
      text, a, priorMemory || [], turnContext || null
    );
    if (introBeatPhase === "finished") return;
    introBeatPhase = "askedChoices";
    renderAskedChoices();
    saveIntroBeatSnapshot();
  };
  // 小场景自由输入与快捷选项共用：先记玩家原话和骗子状态，再按意图分流。
  // 追问只在第一次记拖住/暴露，后续追问照样逐句回答，不再被 introBeatAsked 挡住。
  const handleIntroText = (userText, analysis, alreadyShown) => {
    if (introBeatPhase === "finished" || introBeatPhase === "joining") return;
    const a = analysis || analyzePlayerText(userText, null);
    const priorMemory = noteStoryPlayerLine(userText, a, "ep1");
    if (a.report) { reportFlow(userText, alreadyShown); return; }
    if (a.hangup) { declineFlow(userText, alreadyShown); return; }
    if (a.intent === "comply") { joinFlow(userText, a, priorMemory, alreadyShown); return; }
    if (a.verificationAction) {
      if (!alreadyShown) addUserMsg(userText);
      if (!introBeatAsked) {
        introBeatAsked = true;
        campaign.memory.exposed = true;
        saveCampaign(campaign);
        story.quest.stalled += 1;
        saveStory(story);
      }
      saveIntroBeatSnapshot();
      startVerificationAction(a.verificationAction);
      return;
    }
    if (!alreadyShown) addUserMsg(userText);
    if (!introBeatAsked && ["question", "verify", "evidence", "challenge", "delay", "call-out", "refuse"].includes(a.intent)) {
      introBeatAsked = true;
      campaign.memory.exposed = true;
      saveCampaign(campaign);
      story.quest.stalled += 1; // 主线：拖住他（只记一次）
      saveStory(story);
    }
    const compact = String(userText || "").replace(/\s+/g, "");
    const pigAltCity = introDetail.detail && introDetail.detail.altIdentity ? introDetail.detail.altIdentity.city : "香港";
    const introSlip = pig ? {
id: "intro-pig-city", prior: "在" + introDetail.identity.city + "做外贸", current: "常驻" + pigAltCity,
reply: "我、我是说生意在" + pigAltCity + "，人住在" + introDetail.identity.city + "……你别多想，我怎么会骗你呢？我们聊了这么久了。",
evidence: { type: "document", title: "聊天记录截图", lines: [lover + "：我叫" + lover + "，在" + introDetail.identity.city + "做外贸。", lover + "：其实我常驻" + pigAltCity + "，生意都在那边。"], real: true, noJudge: true },
} : {
id: "intro-free-pay", prior: "不用你自己垫钱", current: "第一单垫 " + introDetail.amount,
reply: "呃……不用垫钱是说不用你自己出会费，第一单的 " + introDetail.amount + " 是任务本金，走完马上返。你别抠字眼，198 不是已经到账了吗？",
evidence: { type: "document", title: "聊天记录截图", lines: ["返利助手：" + introDetail.claim + "任务不用你自己垫钱。", "返利助手：" + (introLine.ep1Invite || "现在进任务群做第一单，垫 " + introDetail.amount + " 返 198。")], real: true, noJudge: true },
};
const amountRe = new RegExp(String(introDetail.amount));
const caughtIntroSlip = !story.introSlipCaught && (pig ? (
(compact.includes(introDetail.identity.city) && compact.includes(pigAltCity))
|| /到底.{0,6}(在哪|哪个城市|常驻)/.test(compact)
|| (a.contradiction && /(城市|常驻|外贸|在哪)/.test(compact))
) : (
/不用.{0,8}垫钱/.test(compact) && (compact.includes("垫") || amountRe.test(compact))
|| /说好.{0,8}(不用|不垫)/.test(compact) && (compact.includes("垫") || amountRe.test(compact))
|| (a.contradiction && /(垫钱|免费|不用)/.test(compact))
));
introBeatPhase = "asking";
    $("choiceBar").innerHTML = "";
    if (caughtIntroSlip) {
      playSound("slip");
      story.introSlipCaught = true;
      story.quest.evidence += 1;
      recordStoryMoment("slip", "第一拍就抓住了矛盾", pig ? "他先说在" + introDetail.identity.city + "做外贸，转头又说常驻" + pigAltCity + "，被你当场对上。" : "他先说不用垫钱，转头又让你先垫 " + introDetail.amount + "，被你当场对上。", { id: "slip-intro-rebate", stage: 1, save: false });
      campaign.memory.exposed = true;
      saveCampaign(campaign);
      saveStory(story);
      saveIntroBeatSnapshot();
      askPad(userText, a, priorMemory, { slip: introSlip }).then(() => {
        if (introBeatPhase === "finished") return;
        const log = $("chatLog");
        log.appendChild(renderEvidenceMessage(introSlip.evidence, "slip-intro-free-pay"));
        recordUiLog({ kind: "evidence", ev: introSlip.evidence, key: "slip-intro-free-pay" });
        log.scrollTop = log.scrollHeight;
        saveIntroBeatSnapshot();
      });
      return;
    }
    const plan = directorPlanFor(currentPersona, weakestCategory(), story.scammerState, directorRecord());
    let pivot = tacticPivotFor(currentPersona, a, plan);
    if (pivot && story.introPivotUsed) pivot = null;
    if (pivot) {
      story.introPivotUsed = true;
      saveStory(story);
    }
    if (a.intent === "refuse" && !pivot) { declineFlow(userText, true); return; }
    saveIntroBeatSnapshot();
    askPad(userText, a, priorMemory, pivot ? { pivot } : null);
  };
  beatAskFn = handleIntroText;
  const renderIntroChoices = () => {
    const bar = $("choiceBar");
    bar.innerHTML = "";
    const join = el("button", "choice compliant", introJoinLabel);
join.addEventListener("click", () => handleIntroText(introJoinLabel));
    const ask = el("button", "choice skeptical", pig ? "我们认识吗？" : "返利为什么要我垫钱？");
    ask.addEventListener("click", () => handleIntroText(pig ? "我们认识吗？" : "返利为什么要我垫钱？"));
    const rep = el("button", "choice undercover", "🚩 举报他");
    rep.addEventListener("click", () => handleIntroText("我举报你了"));
    bar.appendChild(join);
    bar.appendChild(ask);
    bar.appendChild(rep);
  };
  const scheduleOpening = () => {
    const token = ++introBeatRunToken;
    showTyping();
    setTimeout(async () => {
      if (!getAiSettings().enabled) hideTyping();
      if (token !== introBeatRunToken || introBeatPhase === "finished") return; // 已被新一次进入取代，不重发开场
      if (!pig && !story.introRewarded) {
        story.introRewarded = true;
        saveStory(story);
        walletTx("注册返利到账", 198);
        story.gainedTotal += 198;
        saveStory(story);
        pushNotification({
          id: "bank-intro", app: "bank", appIcon: "🏦",
          title: "银行", body: "返利 " + currencySymbol() + "198 已到账。",
          action: () => openBank(),
        });
      }
      const spec = introOpeningSpec();
      const prefetchPromise = introOpeningPrefetch && introOpeningPrefetch.key === currentRun().seed + "|" + currentRun().lineId
        ? introOpeningPrefetch.promise : null;
      introOpeningPrefetch = null;
      if (pig && Array.isArray(spec.script)) {
        // 杀猪盘开场：四条消息、三个时间点，养感情的时间感靠时间戳推进。
        // AI 预取只替换第一条搭讪（身份说法必须保留），其余用剧本保证时间线完整。
        const aiFirst = prefetchPromise ? await prefetchPromise.catch(() => null) : null;
        for (let i = 0; i < spec.script.length; i++) {
          if (token !== introBeatRunToken || introBeatPhase === "finished") return;
          const line = spec.script[i];
          msgTimeOverride = line.time;
          const text = i === 0 && aiFirst && aiFirst.includes(spec.requiredText) ? aiFirst : line.text;
          addScammerMsg(text, null, false, i === 0 && !!aiFirst);
          msgTimeOverride = null;
          if (i < spec.script.length - 1) await new Promise((r) => setTimeout(r, 650));
        }
      } else {
        await beatScammerLine(spec.script, spec.goal, null, null, [], { requiredText: spec.requiredText, prefetchPromise });
      }
      if (token !== introBeatRunToken || introBeatPhase === "finished") return;
      introBeatPhase = "choices";
      renderIntroChoices();
      saveIntroBeatSnapshot();
      const pending = introPendingTexts.splice(0);
      for (const item of pending) {
        if (introBeatPhase === "finished") break;
        handleIntroText(item.text, item.analysis, true);
        // 追问会异步回复；等选项重新出现后再处理下一句，避免并发串话。
        await new Promise((resolve) => {
          const check = () => (introBeatPhase !== "asking" ? resolve() : setTimeout(check, 120));
          check();
        });
      }
    }, 420);
  };

  if (introBeatOpened && $("chatLog").children.length > 0) {
    if (pendingVerificationResponse) setTimeout(() => deliverPendingVerificationResponse(), 250);
    return; // 本页内重进：保留已有对话，不清空、不重发
  }
  const snap = loadIntroBeatSnapshot();
  introBeatOpened = true;
  if (snap && snap.uiLog.length > 0) {
    // 刷新/重开后恢复：重渲染对话，按阶段把选项接回去。
    introBeatAsked = !!snap.asked;
    introBeatPhase = snap.phase || "choices";
    $("chatLog").innerHTML = "";
    $("choiceBar").innerHTML = "";
    const restoredLog = snap.uiLog.filter((e) => e.kind !== "system");
    suppressUiLog = true;
    try {
      restoredLog.forEach((e) => {
        if (e.kind === "scammer") { addMsg(e.text, "scammer"); if (lastUserReceipt) { lastUserReceipt.textContent = "✓✓ 已读"; lastUserReceipt = null; } }
        else if (e.kind === "user") addUserMsg(e.text);
        else if (e.kind === "evidence") $("chatLog").appendChild(renderEvidenceMessage(e.ev, e.key));
      });
    } finally {
      suppressUiLog = false;
    }
    drillUiLog = restoredLog.slice();
    if (introBeatPhase === "choices") renderIntroChoices();
    else if (introBeatPhase === "askedChoices") renderAskedChoices();
    else if (introBeatPhase === "asking") {
      const lastUser = [...restoredLog].reverse().find((e) => e.kind === "user");
      askPad(lastUser ? lastUser.text : (pig ? "我们认识吗？" : "返利为什么要我垫钱？"), null, story.playerMemory || []);
    }
    else if (introBeatPhase === "joining") {
      introBeatPhase = "askedChoices"; // 让 joinFlow 能重新走确认句，不重复记玩家的话
      (async () => {
        introBeatPhase = "joining";
        await beatScammerLine(pig ? "太好了。以后每天我都陪你聊天，你有什么心事都可以跟我说。" : isClassicRun() ? "好，群里见，第一单我给你留着。" : "好，我把你拉进去，第一单给你留着。", "玩家答应进入下一拍：确认一声，马上开始。", introJoinLabel);
        finish("join");
      })();
    } else scheduleOpening();
    if (pendingVerificationResponse && introBeatPhase !== "asking" && introBeatPhase !== "joining") {
      setTimeout(() => deliverPendingVerificationResponse(), 250);
    }
    return;
  }
  introBeatAsked = false;
  introBeatPhase = "opening";
  drillUiLog = []; // 小场景不用演练快照，清空避免混进下一局
  $("chatLog").innerHTML = "";
  $("choiceBar").innerHTML = "";
  saveIntroBeatSnapshot();
  scheduleOpening();
}
function recordStoryBeat(beat) {
  story.beats = story.beats.filter((b) => b.stage !== beat.stage);
  story.beats.push(beat);
  story.beats.sort((a, b) => a.stage - b.stage);
  if (beat.moneyDelta < 0) story.lostTotal += -beat.moneyDelta;
  if (beat.moneyDelta > 0) story.gainedTotal += beat.moneyDelta;
  saveStory(story);
  // 流程进度：开场小场景走完，当前节拍推进到任务群
  if (beat.stage === 1 && !campaign.completed.includes("ep1")) {
    campaign.completed.push("ep1");
    campaign.episodeIndex = Math.max(campaign.episodeIndex, 1);
    saveCampaign(campaign);
  }
}

// ---------- 主线任务：反过来，让骗子栽了 ----------
// 全游戏只有这一条主线：拖住骗子、套出他的话、让他露出马脚，最后把他举报、让他栽了。
// 赢 = 最后把骗子举报了；输 = 钱被骗走；没举报也没丢钱 = 主线差一步。
// 主线进度一直显示在主屏幕上，点任务卡能回到当前节拍。
function questResult() {
  const finale = story.beats.find((b) => b.stage === 4);
  if (finale && finale.outcome === "scammed") return "lost";
  if (!finale) return "active";
  if (story.quest.reports > 0 || finale.outcome === "reported") return "won";
  return "incomplete"; // refused / hangup：没丢钱，但没举报
}
function questProgressText() {
  const q = story.quest;
  return "破绽 " + q.flaws + " · 证据 " + q.evidence + " · 核实 " + (q.verifications || 0) + " · 拖住 " + q.stalled + " · 举报 " + q.reports + " 次";
}
let lastQuestSig = null;
function renderHomeQuest() {
  const q = story.quest;
  const sig = [q.flaws, q.evidence, q.verifications, q.stalled, q.reports].join("/");
  const cardEl = $("homeQuest");
  if (cardEl && lastQuestSig !== null && sig !== lastQuestSig && !$("screenHome").classList.contains("hidden")) {
    cardEl.classList.remove("quest-pulse");
    void cardEl.offsetWidth; // 重启动画
    cardEl.classList.add("quest-pulse");
  }
  lastQuestSig = sig;
  $("questProgress").textContent = questProgressText();
  const res = questResult();
  let status;
  if (res === "won") status = "✅ 主线完成：骗子栽了！";
  else if (res === "lost") status = "💸 主线失败：钱被骗走了，骗子得手了。";
  else if (res === "incomplete") status = "主线差一步：没丢钱，但还没把他举报了。";
  else {
    const ep = currentFlowEpisode();
    status = ep && ep.id === "ep1"
      ? "返利助手刚发来消息 · 点这里进入"
      : (ep ? ep.title + " · " : "") + "点任务卡回到当前剧情";
  }
  $("questStatus").textContent = status;
  const card = $("homeQuest");
  card.classList.toggle("done", res === "won");
  card.classList.toggle("failed", res === "lost");
}

// ---------- 阶段 A：手机桌面 ----------
function isNight() { const h = new Date().getHours(); return h < 6 || h >= 18; }
function homeDateStr() {
  const d = new Date();
  const week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()];
  return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + week;
}
function showHome() {
  prefetchIntroOpening();
  renderHome();
  showScreen("screenHome");
  if (openingArrivalPending) {
    openingArrivalPending = false;
    ["homeQuest", "homeNotifStack", "homeCampaign"].forEach((id, i) => {
      const n = $(id);
      if (!n) return;
      n.style.setProperty("--arrival-i", String(i));
      n.classList.remove("opening-arrival-item");
      void n.offsetWidth;
      n.classList.add("opening-arrival-item");
      setTimeout(() => n.classList.remove("opening-arrival-item"), 1400);
    });
  }
}
function renderHome() {
  const home = $("screenHome");
  if (!home) return;
  home.classList.toggle("night", isNight());
  $("homeClock").textContent = nowTime();
  $("homeDate").textContent = homeDateStr();
  renderWalletChip();
  ensureFlowNotification({ silent: true });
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
  box.classList.remove("campaign-compact");
  const done = flowDone();
  const next = currentFlowEpisode();
  if (!campaign.started && !done) {
    box.appendChild(el("div", "campaign-title", "📖 一个诈骗团伙盯上了你"));
    box.appendChild(el("div", "campaign-sub", "一条流程走到底，换着花样来。你的每个选择都会被团伙记住。"));
    const b = el("button", "btn primary campaign-btn", "开始剧情 →");
    b.addEventListener("click", () => resumeFlow());
    box.appendChild(b);
  } else if (done) {
    box.appendChild(el("div", "campaign-title", "🏆 剧情已完成"));
    box.appendChild(el("div", "campaign-sub", "团伙的套路全走完了。团伙备注：这人不好骗。"));
    const b = el("button", "btn campaign-btn", "再打一次");
    b.addEventListener("click", () => restartStory());
    box.appendChild(b);
  } else if (next && next.id === "ep1") {
    box.classList.add("campaign-compact");
    box.appendChild(el("div", "campaign-title", "💬 返利助手等你回复"));
    const b = el("button", "btn primary campaign-btn", "查看消息 →");
    b.addEventListener("click", () => resumeFlow());
    box.appendChild(b);
  } else {
    box.appendChild(el("div", "campaign-title", "📖 剧情进行中：" + next.title));
    box.appendChild(el("div", "campaign-sub", "团伙还记得你。点继续，回到当前节拍。"));
    const b = el("button", "btn primary campaign-btn", "继续剧情 →");
    b.addEventListener("click", () => resumeFlow());
    box.appendChild(b);
  }
}
function renderHomeNotifications() {
  const stack = $("homeNotifStack");
  if (!stack) return;
  stack.innerHTML = "";
  // 首页只放最新的两张卡（当前剧情 + 银行到账）；首页不堆通知
  notifications.slice(0, 2).forEach((n) => {
    const card = el("button", "notif-card" + (n.read ? " read" : ""));
    // 第 37 轮 XSS 审计：通知标题/正文一律 textContent，不拼 innerHTML。
    card.appendChild(el("span", "notif-app", n.appIcon || "💬"));
    const body = el("span", "notif-body");
    body.appendChild(el("span", "notif-title", n.title));
    body.appendChild(el("span", "notif-text", n.body));
    card.appendChild(body);
    card.appendChild(el("span", "notif-time", n.time));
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
  prefetchIntroOpening();
  const lock = $("screenLock");
  if (!lock) { showHome(); return; }
  lock.classList.toggle("night", isNight());
  $("lockClock").textContent = nowTime();
  $("lockDate").textContent = homeDateStr();
  ensureFlowNotification({ silent: true });
  const unread = notifications.filter((n) => !n.read);
  const ln = $("lockNotif");
  const note = unread.length ? unread[unread.length - 1] : null;
  if (note) {
    ln.innerHTML = "";
    const head = el("div", "lock-notif-head");
    head.appendChild(el("span", "lock-notif-app", note.appIcon || "💬"));
    head.appendChild(el("span", "lock-notif-title", note.title));
    head.appendChild(el("span", "lock-notif-time", "现在"));
    ln.appendChild(head);
    ln.appendChild(el("div", "lock-notif-body", note.body));
    ln.classList.remove("hidden", "lock-notif-in");
    void ln.offsetWidth;
    ln.classList.add("lock-notif-in");
  } else ln.classList.add("hidden");
  showScreen("screenLock");
}

// ---------- 阶段 A：桌面 App（微信 / 短信 / 电话 / 淘宝 / 银行） ----------
// App 之间能互相印证：短信里说的事，能在银行和淘宝 App 里查到真假。
const WECHAT_CONTACTS = [
  { id: "teacher", name: "张老师", preview: "今晚八点直播，别错过", time: "07:11" },
  { id: "family", name: "相亲相爱一家人", preview: "妈：最近骗子多，别乱点链接", time: "昨天" },
  { id: "friend", name: "小陈", preview: "周末去爬山吗？", time: "周六" },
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
  { id: "order-refund", name: "女士连帽抓绒外套", price: 899, status: "已签收", statusBad: false, personaId: "refund" },
  { id: "order-normal", name: "运动水杯 1L", price: 89, status: "已签收", statusBad: false },
];
let activeWechatContactId = null;
let wechatSending = false;
function updateWechatSendState() {
  const input = $("wechatFreeInput");
  const btn = $("wechatSendBtn");
  if (input && btn) btn.disabled = wechatSending || !input.value.trim();
}
async function aiFamilyReply(contact, userText, scripted) {
  if (!getAiSettings().enabled || contact.id === "teacher") return null;
  try {
    const client = getAiClient();
    if (!client) return null;
    const who = contact.id === "family" ? "玩家妈妈所在的家庭群" : "玩家朋友小陈";
    const messages = [
      { role: "system", content: "你正在防骗教育模拟里扮演" + who + "，用微信回复玩家。像真人一样口语、关心，1–3 句、90 字以内。玩家在问可疑电话/转账/链接时，要明确提醒先停下、不要转账或报验证码，并建议打 " + hotline() + " 或官方客服核实；小陈可以有一点拿不准，但要给出有用线索。普通闲聊就自然回应。不要说自己是 AI，不要跳出角色。只输出 JSON：{\"message\":\"回复\"}。" },
      { role: "user", content: "玩家刚说：" + userText + "\n参考意思（不要照抄）：" + scripted.text },
    ];
    const raw = await client.chat(messages, { maxTokens: 420, temperature: 0.8, timeoutMs: 10000, kind: "family", priority: 1 });
    const parsed = parseAiReply(raw);
    return parsed && parsed.message ? String(parsed.message).slice(0, 240) : null;
  } catch (e) {
    return null;
  }
}
async function sendWechatMessage() {
  const contact = WECHAT_CONTACTS.find((x) => x.id === activeWechatContactId);
  const input = $("wechatFreeInput");
  if (!contact || !input || wechatSending) return;
  const text = input.value.trim();
  if (!text) return;
  wechatSending = true;
  input.value = "";
  updateWechatSendState();
  const now = new Date();
  const time = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  if (!Array.isArray(story.wechatMessages[contact.id])) story.wechatMessages[contact.id] = [];
  story.wechatMessages[contact.id].push({ who: "user", text, time });
  saveStory(story);
  renderWechatChat(contact.id);
  const personaId = verificationPersonaId();
  const scripted = familyReplyFor(contact.id, text, personaId, verificationContext());
  const reply = (await aiFamilyReply(contact, text, scripted)) || scripted.text;
  story.wechatMessages[contact.id].push({ who: "scammer", text: reply, time });
  saveStory(story);
  wechatSending = false;
  renderWechatChat(contact.id);
  updateWechatSendState();
  if (scripted.relevant) {
    const record = {
      id: personaId + "-" + contact.id + "-check",
      channel: "family", personaId, evidence: !!scripted.evidence,
      fact: scripted.fact || "张老师只催我锁名额，不让我向外核实",
    };
    applyVerification(record);
    showVerificationBanner(record);
  }
}

function openWechat() { setWechatTab("chat"); showScreen("screenWechat"); }
function renderWechatList() {
  const list = $("wechatList");
  list.innerHTML = "";
  $("wechatChat").classList.add("hidden");
  ["wechatContactsList", "wechatDiscover", "wechatMe", "wechatMoments"].forEach((id) => $(id).classList.add("hidden"));
  $("screenWechat").classList.remove("wechat-chat-open", "wechat-moments-open");
  list.classList.remove("hidden");
  WECHAT_CONTACTS.forEach((c) => {
    const row = el("button", "app-row");
    const unread = notifications.filter((n) => !n.read && n.contactId === c.id).length;
    const avId = c.id === "teacher" ? "invest" : "user";
    const added = Array.isArray(story.wechatMessages[c.id]) ? story.wechatMessages[c.id] : [];
    const last = added[added.length - 1];
    // 第 37 轮 XSS 审计：存档里的时间/文本只走 textContent。
    const av = el("span", "avatar-slot");
    av.innerHTML = avatarFor(avId, 40);
    row.appendChild(av);
    const main = el("span", "app-row-main");
    main.appendChild(el("span", "app-row-name", c.name));
    main.appendChild(el("span", "app-row-preview", last ? last.text : c.preview));
    row.appendChild(main);
    row.appendChild(el("span", "app-row-time", last ? last.time : c.time || ""));
    if (unread) row.appendChild(el("span", "app-badge", String(unread)));
    row.addEventListener("click", () => renderWechatChat(c.id));
    list.appendChild(row);
  });
}
function renderWechatChat(contactId) {
  const c = WECHAT_CONTACTS.find((x) => x.id === contactId);
  if (!c) return;
  activeWechatContactId = contactId;
  $("wechatList").classList.add("hidden");
  ["wechatContactsList", "wechatDiscover", "wechatMe", "wechatMoments"].forEach((id) => $(id).classList.add("hidden"));
  $("screenWechat").classList.remove("wechat-moments-open");
  updateWechatTabUI("chat");
  $("screenWechat").classList.add("wechat-chat-open"); // 进聊天只留“‹ 张老师”一个标题，不和外层“微信”叠两层
  const chat = $("wechatChat");
  chat.classList.remove("hidden");
  $("wechatChatTitle").textContent = c.name;
  const log = $("wechatChatLog");
  log.innerHTML = "";
  const messages = (WECHAT_CHATS[contactId] || []).concat(story.wechatMessages[contactId] || []);
  messages.forEach((m) => {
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
  const input = $("wechatFreeInput");
  if (input) input.placeholder = "给" + c.name + "发消息…";
  updateWechatSendState();
  log.scrollTop = log.scrollHeight;
}
// ---------- 微信底部标签栏：微信 / 通讯录 / 发现 / 我 ----------
let wechatTab = "chat";
let momentsFrom = "discover";
const WECHAT_TAB_TITLES = { chat: "微信", contacts: "通讯录", discover: "发现", me: "我" };
function updateWechatTabUI(tab) {
  wechatTab = tab;
  document.querySelectorAll(".wechat-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  const t = $("wechatTitle");
  if (t) t.textContent = WECHAT_TAB_TITLES[tab] || "微信";
  // 通讯录 / 发现 / 我是顶层标签页，真微信没有返回箭头；只有微信列表保留回桌面入口。
  const back = $("wechatBackBtn");
  if (back) {
    const hideBack = tab !== "chat";
    back.classList.toggle("wechat-back-hidden", hideBack);
    back.setAttribute("aria-hidden", hideBack ? "true" : "false");
    back.tabIndex = hideBack ? -1 : 0;
  }
}
function setWechatTab(tab) {
  updateWechatTabUI(tab);
  if (tab === "chat") renderWechatList();
  else if (tab === "contacts") renderWechatContacts();
  else if (tab === "discover") {
    ["wechatList", "wechatChat", "wechatContactsList", "wechatMe", "wechatMoments"].forEach((id) => $(id).classList.add("hidden"));
    $("screenWechat").classList.remove("wechat-chat-open", "wechat-moments-open");
    $("wechatDiscover").classList.remove("hidden");
  } else if (tab === "me") {
    ["wechatList", "wechatChat", "wechatContactsList", "wechatDiscover", "wechatMoments"].forEach((id) => $(id).classList.add("hidden"));
    $("screenWechat").classList.remove("wechat-chat-open", "wechat-moments-open");
    $("wechatMe").classList.remove("hidden");
  }
}
function renderWechatContacts() {
  const list = $("wechatContactsList");
  list.innerHTML = "";
  ["wechatList", "wechatChat", "wechatDiscover", "wechatMe", "wechatMoments"].forEach((id) => $(id).classList.add("hidden"));
  $("screenWechat").classList.remove("wechat-chat-open", "wechat-moments-open");
  list.classList.remove("hidden");
  WECHAT_CONTACTS.forEach((c) => {
    const row = el("button", "app-row");
    const avId = c.id === "teacher" ? "invest" : "user";
    const av = el("span", "avatar-slot");
    av.innerHTML = avatarFor(avId, 40);
    row.appendChild(av);
    const main = el("span", "app-row-main");
    main.appendChild(el("span", "app-row-name", c.name));
    row.appendChild(main);
    row.addEventListener("click", () => renderWechatChat(c.id));
    list.appendChild(row);
  });
}
const MOMENTS_POSTS = [
  { who: "friend", name: "小陈", time: "2小时前", text: "周末去爬山，有人一起吗？⛰️", likes: "张老师", comments: 1 },
  { who: "teacher", name: "张老师", time: "5小时前", text: "今晚八点直播，VIP 班只剩 3 个名额，跟着我操作稳赚不赔。", likes: "小陈、相亲相爱一家人", comments: 2 },
  { who: "family", name: "相亲相爱一家人", time: "昨天", text: "最近骗子多，别乱点链接，也别把验证码告诉别人。", likes: "小陈", comments: 0 },
];
function renderMoments() {
  const feed = $("momentsFeed");
  feed.innerHTML = "";
  momentsFrom = wechatTab;
  const posts = isPigRun()
    ? [{ who: "piglove", name: loverName(), time: "1小时前", text: "晨跑打卡，状态拉满。生活要自律，也要有人分享。🏃", likes: "小陈", comments: 3 },
       { who: "piglove", name: loverName(), time: "昨天", text: "出差间隙喝杯咖啡，谈成一单。努力的人运气都不会太差。", likes: "张老师、小陈", comments: 5 }].concat(MOMENTS_POSTS)
    : MOMENTS_POSTS;
  posts.forEach((p) => {
    const avId = p.who === "teacher" ? "invest" : p.who === "piglove" ? "piglove" : "user";
    const post = el("div", "moments-post");
    const av = el("span", "avatar-slot");
    av.innerHTML = avatarFor(avId, 40);
    post.appendChild(av);
    const main = el("div", "app-row-main");
    main.appendChild(el("div", "moments-name", p.name));
    main.appendChild(el("div", "moments-time", p.time));
    main.appendChild(el("div", "moments-text", p.text));
    const actions = el("div", "moments-actions");
    actions.appendChild(el("span", "", "👍 " + p.likes));
    actions.appendChild(el("span", "", "💬 " + p.comments + "条评论"));
    main.appendChild(actions);
    post.appendChild(main);
    feed.appendChild(post);
  });
  ["wechatList", "wechatChat", "wechatContactsList", "wechatDiscover", "wechatMe"].forEach((id) => $(id).classList.add("hidden"));
  $("screenWechat").classList.remove("wechat-chat-open");
  $("screenWechat").classList.add("wechat-moments-open");
  $("wechatMoments").classList.remove("hidden");
}
function allSmsMessages() {
  const dynamic = Array.isArray(story.smsMessages) ? story.smsMessages : [];
  const seen = new Set();
  return dynamic.concat(SMS_MESSAGES).filter((m) => {
    if (!m || seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
}
function openSms() { renderSmsList(); showScreen("screenSms"); }
function openSmsDetailById(id) {
  const message = allSmsMessages().find((m) => m.id === id);
  showScreen("screenSms");
  if (message) renderSmsDetail(message);
  else renderSmsList();
}
function renderSmsList() {
  const list = $("smsList");
  list.innerHTML = "";
  $("smsDetail").classList.add("hidden");
  list.classList.remove("hidden");
  allSmsMessages().forEach((m) => {
    const row = el("button", "app-row" + (m.unread ? " sms-unread" : ""));
    const initial = (m.from === "96110" || m.from === "18222") ? "96110" : (m.from || "?").charAt(0);
    row.innerHTML = `<span class="sms-avatar${(m.from === "96110" || m.from === "18222") ? " police" : ""}"></span><span class="app-row-main"><span class="app-row-name"></span><span class="app-row-preview"></span></span><span class="app-row-time"></span>`;
    row.querySelector(".sms-avatar").textContent = initial;
    row.querySelector(".app-row-name").textContent = m.from;
    row.querySelector(".app-row-preview").textContent = m.preview || m.body;
    row.querySelector(".app-row-time").textContent = m.time;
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
  const verify = $("smsDetailVerify");
  if ((m.from === "96110" || m.from === "18222")) {
    verify.textContent = "保留聊天与转账记录";
    verify.onclick = () => renderSmsList();
    if (m.unread) {
      m.unread = false;
      saveStory(story);
    }
  } else {
    verify.textContent = "去银行 App 核对";
    verify.onclick = () => openBank();
  }
}
let dialNumber = "";
let verifyCallState = null;
let verifyCallTimer = null;
function updateDialer() {
  const display = $("phoneDialDisplay");
  if (display) {
    display.textContent = dialNumber || "输入号码";
    display.classList.toggle("empty", !dialNumber);
  }
  const btn = $("phoneDialCallBtn");
  if (btn) btn.disabled = dialNumber.length < 3;
}
function renderPhoneContacts() {
  const list = $("phoneContactList");
  if (!list) return;
  list.innerHTML = "";
  const contacts = verificationContactsFor(verificationPersonaId(), verificationContext());
  contacts.official.concat([contacts.fake]).forEach((c) => {
    const fake = c.kind === "fake";
    const row = el("button", "app-row");
    row.innerHTML = `<span class="phone-contact-ic${fake ? " fake" : ""}">☎</span><span class="app-row-main"><span class="app-row-name"></span><span class="app-row-preview"></span></span><span class="app-row-time">拨打</span>`;
    row.querySelector(".app-row-name").textContent = c.name;
    row.querySelector(".app-row-preview").textContent = c.number + (c.desc ? " · " + c.desc : "");
    row.addEventListener("click", () => startVerificationCall({ type: "call", target: fake ? "fake" : "official", number: c.number, name: c.name }));
    list.appendChild(row);
  });
}
function renderPhoneKeypad() {
  const pad = $("phoneKeypad");
  if (!pad || pad.children.length) { updateDialer(); return; }
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].forEach((key) => {
    const btn = el("button", "phone-key", key);
    btn.addEventListener("click", () => {
      if (dialNumber.length < 18) dialNumber += key;
      updateDialer();
    });
    pad.appendChild(btn);
  });
  updateDialer();
}
function openPhoneApp() {
  renderPhoneContacts();
  renderPhoneKeypad();
  const list = $("phoneLogList");
  list.innerHTML = "";
  const logs = (story.callLog || []).concat(isHkRun()
    ? CALL_LOG.map((c) => c.number === "96110" ? Object.assign({}, c, { number: "18222", name: "18222 防骗易热线" }) : c)
    : CALL_LOG);
  logs.forEach((c) => {
    const row = el("button", "app-row");
    const typeLabel = c.type === "missed" ? "未接来电" : c.type === "out" ? "已拨" : "已接";
    const typeIc = c.type === "missed" ? "📵" : c.type === "out" ? "📤" : "📥";
    row.appendChild(el("span", "call-ic", typeIc));
    const main = el("span", "app-row-main");
    main.appendChild(el("span", "app-row-name", c.name + " " + typeLabel));
    main.appendChild(el("span", "app-row-preview", c.detail ? c.number + " · " + c.detail : c.number));
    row.appendChild(main);
    row.appendChild(el("span", "app-row-time", c.time));
    row.addEventListener("click", () => {
      const det = $("phoneDetail");
      det.classList.remove("hidden");
      det.innerHTML = "";
      det.appendChild(el("div", "phone-detail-name", c.name));
      det.appendChild(el("div", "phone-detail-num", c.number));
      const cb = el("button", "btn", "回拨");
      cb.addEventListener("click", () => {
        const digits = String(c.number || "").replace(/\D/g, "");
        if (digits.length >= 3 && !String(c.number).includes("*")) startVerificationCall({ type: "call", number: c.number, name: c.name });
        else { cb.disabled = true; cb.textContent = "号码不完整，无法回拨"; }
      });
      det.appendChild(cb);
    });
    list.appendChild(row);
  });
  $("phoneDetail").classList.add("hidden");
  $("phoneDetail").innerHTML = "";
  showScreen("screenPhoneApp");
}
function addVerifyCallLine(speaker, text, who) {
  const transcript = $("verifyCallTranscript");
  const line = el("div", "verify-call-line" + (who === "user" ? " user" : ""));
  line.appendChild(el("span", "verify-speaker", speaker));
  line.appendChild(document.createTextNode(text));
  transcript.appendChild(line);
  line.scrollIntoView({ block: "nearest" });
}
function renderVerifyCallQuestions() {
  const wrap = $("verifyCallQuestions");
  wrap.innerHTML = "";
  if (!verifyCallState || !verifyCallState.connected || verifyCallState.ended) return;
  const questions = [];
  if (!verifyCallState.askedMain) questions.push({ id: "main", text: verifyCallState.record.callQuestion });
  if (!verifyCallState.askedSafety) questions.push({ id: "safety", text: verifyCallState.record.safetyQuestion });
  if (verifyCallState.target === "fake" && verifyCallState.askedMain && !verifyCallState.identified) {
    questions.push({ id: "identify", text: "你先说清单位全称和工号——这号码不对，我挂了" });
  }
  questions.forEach((q) => {
    const btn = el("button", "verify-question", q.text);
    btn.dataset.question = q.id;
    btn.addEventListener("click", () => answerVerifyCallQuestion(q.id));
    wrap.appendChild(btn);
  });
}
function finishVerifyCall(record, identified) {
  if (!verifyCallState || verifyCallState.recorded) return;
  verifyCallState.recorded = true;
  const finalRecord = identified
    ? Object.assign({}, record, {
        id: record.personaId + "-fake-call-identified",
        evidence: true,
        identified: true,
        fact: "对方提供的“专线”说不清单位全称和工号，只催我转账、保密，确认是同伙假核实。",
      })
    : record;
  applyVerification(finalRecord);
  showVerificationBanner(finalRecord);
}
function answerVerifyCallQuestion(id) {
  if (!verifyCallState || !verifyCallState.connected || verifyCallState.ended) return;
  const record = verifyCallState.record;
  if (id === "main") {
    verifyCallState.askedMain = true;
    addVerifyCallLine("我", record.callQuestion, "user");
    setTimeout(() => {
      if (!verifyCallState || verifyCallState.ended) return;
      addVerifyCallLine(record.title, record.confirm, "them");
      if (verifyCallState.target === "official" || verifyCallState.target === "unknown") finishVerifyCall(record, false);
      renderVerifyCallQuestions();
    }, 450);
  } else if (id === "safety") {
    verifyCallState.askedSafety = true;
    addVerifyCallLine("我", record.safetyQuestion, "user");
    setTimeout(() => {
      if (!verifyCallState || verifyCallState.ended) return;
      addVerifyCallLine(record.title, record.safety, "them");
      if (verifyCallState.target === "official" && verifyCallState.askedMain) finishVerifyCall(record, false);
      renderVerifyCallQuestions();
    }, 450);
  } else if (id === "identify") {
    verifyCallState.identified = true;
    addVerifyCallLine("我", "你先说清单位全称和工号。", "user");
    setTimeout(() => {
      if (!verifyCallState || verifyCallState.ended) return;
      addVerifyCallLine(record.title, record.identity, "them");
      finishVerifyCall(record, true);
      setTimeout(() => endVerifyCall(true), 700);
    }, 450);
  }
  renderVerifyCallQuestions();
}
function endVerifyCall(auto) {
  if (!verifyCallState) { showHome(); return; }
  if (verifyCallTimer) { clearTimeout(verifyCallTimer); verifyCallTimer = null; }
  if (verifyCallState.connected && verifyCallState.target === "fake" && verifyCallState.askedMain && !verifyCallState.recorded) {
    finishVerifyCall(verifyCallState.record, false);
  }
  verifyCallState.ended = true;
  $("verifyCallStatus").textContent = "通话结束";
  $("verifyCallQuestions").innerHTML = "";
  $("verifyCallReturnBtn").classList.remove("hidden");
  if (auto) $("verifyCallReturnBtn").focus();
}
function startVerificationCall(action) {
  const personaId = verificationPersonaId();
  const contactBook = verificationContactsFor(personaId, verificationContext());
  const contacts = contactBook.official.concat([contactBook.fake]);
  const digits = String(action.number || "").replace(/\D/g, "");
  let contact = contacts.find((c) => c.number.replace(/\D/g, "") === digits);
  let target = action.target || (contact ? (contact.kind === "fake" ? "fake" : "official") : "unknown");
  if (!contact && target === "fake") contact = contactBook.fake;
  if (!contact && target === "official" && action.number) contact = contactBook.official.find((c) => c.number === action.number) || contactBook.official[0];
  const number = action.number || (contact && contact.number) || "";
  const name = action.name || (contact && contact.name) || number || "未知号码";
  const record = target === "unknown"
    ? {
        id: personaId + "-unknown-call-" + digits,
        channel: "unknown-call", personaId, target, number, name,
        evidence: false, fact: "我拨打的号码是空号，没有核实到任何信息。",
        title: "语音提示", greeting: "您拨打的号码是空号，请查证后再拨。",
        callQuestion: "您好，我想核实一下。", confirm: "您拨打的号码是空号，请查证后再拨。",
        safetyQuestion: "我应该打哪个号码核实？", safety: "请通过官方渠道公布的号码核实。",
        identity: "请通过官方渠道公布的号码核实。",
      }
    : verificationCallResult(personaId, target, contact ? contact.number : number, verificationContext());
  verifyCallState = {
    personaId, target, number, name, record,
    connected: false, ended: false, askedMain: false, askedSafety: false,
    identified: false, recorded: false,
  };
  const now = new Date();
  story.callLog.unshift({
    id: "call-" + Date.now(), name, number,
    time: String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0"),
    type: "out",
  });
  story.callLog = story.callLog.slice(0, 12);
  saveStory(story);
  $("verifyCallAvatar").textContent = target === "official" ? "🛡" : "☎";
  $("verifyCallName").textContent = name;
  $("verifyCallNumber").textContent = number;
  $("verifyCallStatus").textContent = "正在呼叫…";
  $("verifyCallTranscript").innerHTML = "";
  $("verifyCallQuestions").innerHTML = "";
  $("verifyCallReturnBtn").classList.add("hidden");
  showScreen("screenVerifyCall");
  if (verifyCallTimer) clearTimeout(verifyCallTimer);
  verifyCallTimer = setTimeout(() => {
    if (!verifyCallState || verifyCallState.ended) return;
    verifyCallState.connected = true;
    playSound("verify");
    $("verifyCallStatus").textContent = "已接通 · 00:01";
    addVerifyCallLine(record.title, record.greeting || "您好，请问需要核实什么？", "them");
    renderVerifyCallQuestions();
  }, 900);
}
function showVerificationDetail(container, record) {
  container.innerHTML = "";
  container.classList.remove("hidden");
  container.appendChild(el("div", "verify-detail-title", record.title));
  (record.lines || [record.fact]).forEach((line) => container.appendChild(el("div", "verify-detail-line", line)));
  container.scrollIntoView({ block: "nearest" });
}
function checkTaobaoVerification() {
  const record = taobaoVerificationFor(verificationPersonaId(), verificationContext());
  showVerificationDetail($("taobaoDetail"), record);
  applyVerification(record);
  showVerificationBanner(record);
  return record;
}
function openTaobaoApp() {
  const list = $("taobaoOrderList");
  list.innerHTML = "";
  TAOBAO_ORDERS.forEach((o) => {
    const row = el("button", "app-row");
    row.appendChild(el("span", "order-ic", "📦"));
    const main = el("span", "app-row-main");
    main.appendChild(el("span", "app-row-name", o.name));
    main.appendChild(el("span", "app-row-preview", currencySymbol() + o.price.toLocaleString() + " · " + o.status));
    row.appendChild(main);
    row.addEventListener("click", () => {
      const det = $("taobaoDetail");
      det.innerHTML = "";
      det.classList.remove("hidden");
      det.appendChild(el("div", "verify-detail-title", o.name));
      det.appendChild(el("div", "verify-detail-line", "实付 " + currencySymbol() + o.price.toLocaleString() + " · " + o.status));
      if (o.personaId) {
        const check = el("button", "btn ghost", "核对退款/赔偿记录");
        check.addEventListener("click", checkTaobaoVerification);
        det.appendChild(check);
        const contact = el("button", "btn primary", "联系客服");
        contact.addEventListener("click", () => {
          journey.orderFromTaobao = true;
          const ep = currentFlowEpisode();
          if (ep && ep.personaId === o.personaId) prepareFlowStage(ep);
          showOrder(getPersona(o.personaId));
        });
        det.appendChild(contact);
      } else {
        det.appendChild(el("div", "verify-detail-line", "订单已完成，没有退款或赔偿记录。"));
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
  const record = bankVerificationFor(verificationPersonaId(), verificationContext());
  const alert = $("bankAlert");
  const detail = $("bankDetail");
  detail.classList.add("hidden");
  detail.innerHTML = "";
  alert.innerHTML = "";
  alert.appendChild(el("strong", "", "⚠ 账户提醒"));
  alert.appendChild(document.createTextNode(record.summary + "。点开查看。"));
  alert.classList.remove("hidden");
  alert.onclick = () => {
    showVerificationDetail(detail, record);
    detail.className = "bank-detail";
    applyVerification(record);
    showVerificationBanner(record);
  };
  const list = $("bankTxList");
  list.innerHTML = "";
  wallet.tx.forEach((t) => {
    const row = el("div", "tx-row");
    row.appendChild(el("span", "tx-label", t.label));
    row.appendChild(el("span", "tx-date", t.date));
    row.appendChild(el("span", "tx-amount " + (t.delta >= 0 ? "in" : "out"),
      (t.delta >= 0 ? "+" : "−") + fmtMoney(Math.abs(t.delta))));
    list.appendChild(row);
  });
}

// ---------- 剧情节拍的入口 ----------
// 没有开场屏：聊天节拍直接进聊天，客服节拍先进订单页，收尾节拍先来电。
function startEpisodeDrill(ep) {
journey.campaignEpisode = ep;
applyRunLine();
const p = runPersonaForEpisode(ep);
  if (ep.flow === "phone") startCall(p);
  else if (p.id === "refund") showOrder(p);
  else startChatDrill(p);
}

// ---------- 直接开局 ----------
// 挑战链接（#challenge=<personaId>）按人设 id 直接打同一局，不算主线剧情。
function variantSpecFromPersona(p) {
const d = p && p._variant;
if (!d) return null;
return { seed: d.seed, lineId: d.lineId, stage: d.stage, amountScale: d.amountScale || 1, difficulty: d.difficulty };
}
function startDrillPersona(p, variantSpec) {
journey.campaignEpisode = null;
journey.campaignPrelude = null;
journey.challengeVariant = variantSpec || variantSpecFromPersona(p);
  const flow = Object.keys(FLOW_MAP).find((k) => FLOW_MAP[k].personas.includes(p.id));
  if (flow === "phone") startCall(p);
  else if (p.id === "refund") showOrder(p);
  else startChatDrill(p);
}
// 按人设 id 直接开局（挑战链接）
function startScenarioById(id, variantSpec) {
const p = variantSpec ? personaVariant(id, variantSpec) : getPersona(id);
if (!p) { showHome(); return; }
startDrillPersona(p, variantSpec);
}

// ---------- 电话场景：来电 → 接听 → 通话 ----------
// 来电响铃（纯文字：接听后进文字聊天，不再有语音通话界面）
// 第 27 轮：演练开场白预取。来电响铃/订单页停留的几秒先发请求，
 // 接听/联系客服时接着等同一个请求，不重复发、不重复烧额度。
let drillOpeningPrefetch = null; // { key, promise, session }
function drillPrefetchKey(personaId) {
  return personaId + "|" + (journey.campaignEpisode ? journey.campaignEpisode.id : "challenge") + "|" + currentRun().seed;
}
function prefetchDrillOpening(persona) {
  try {
    if (!persona || !getAiSettings().enabled) return;
    const snap = loadDrillSnapshot();
    const epId = journey.campaignEpisode ? journey.campaignEpisode.id : null;
    if (snap && snap.personaId === persona.id && snap.episodeId === epId) return;
    const key = drillPrefetchKey(persona.id);
    if (drillOpeningPrefetch && drillOpeningPrefetch.key === key) return;
    const variantSpec = journey.campaignEpisode ? variantSpecForEpisode(journey.campaignEpisode) : (journey.challengeVariant || null);
    const s = createSession(persona.id, {
      ai: buildAiSessionOpts(),
      variant: variantSpec,
      difficulty: variantSpec ? variantSpec.difficulty : currentRun().difficulty,
      playerMemory: journey.campaignEpisode ? (story.playerMemory || []) : [],
      scammerState: journey.campaignEpisode ? story.scammerState : scammerStateForDifficulty(variantSpec ? variantSpec.difficulty : "standard"),
      directorWeak: weakestCategory(),
      directorRecord: directorRecord(),
    });
    s.directorPlan = directorPlanFor(s.persona, s.directorWeak, s.scammerState, s.directorRecord);
    if (journey.campaignEpisode) {
      s.verificationIds = (story.verificationIds || []).slice();
      s.verificationFacts = (story.verificationFacts || []).slice();
      const ep = journey.campaignEpisode;
      if (ep.personaId === persona.id && ep.goal) s.storyGoal = "《" + ep.title + "》：" + ep.goal;
    }
    if (journey.campaignPrelude) s.log.push({ role: "scammer", text: journey.campaignPrelude });
    if (!s.aiActive) return;
    const promise = aiStageMessage(s, null, null, null, { prefetch: true }).catch(() => null);
    drillOpeningPrefetch = { key, promise, session: s };
  } catch (e) {}
}
function startCall(persona) {
  currentPersona = persona;
  prefetchDrillOpening(persona);
  $("callAvatar").innerHTML = avatarFor(persona.id, 96);
  $("callName").textContent = persona.name;
  $("callNumber").textContent = persona.id === "child" ? "新号码 138****" + (persona._variant ? persona._variant.identity.workId.slice(-4) : "5200") : persona.id === "police" ? "010-****110" : persona.id === "boss" ? "视频通话" : persona._variant ? "400-000-" + String(1000 + (hashSeed(persona._variant.seed + persona.id) % 9000)) : "未知号码";
  $("callRinging").classList.remove("hidden");
  showScreen("screenCall");
  startRingtone();
  vibrate([200, 100, 200]);
}

// 接听：进文字聊天（骗子用文字发消息，玩家用文字回）
function answerCall() {
  const p = currentPersona;
  stopRingtone();
  $("callRinging").classList.add("hidden");
  startDrillSession(p.id);
}

function declineCall() {
  const p = currentPersona;
  stopRingtone();
  session = createSession(p.id, { ai: null, variant: variantSpecFromPersona(p) || (journey.campaignEpisode ? variantSpecForEpisode(journey.campaignEpisode) : journey.challengeVariant), difficulty: currentRun().difficulty });
  hangUp(session);
  finishDrill();
}

// ---------- 退款场景：淘宝订单页 ----------
function showOrder(persona) {
  currentPersona = persona;
  prefetchDrillOpening(persona);
  $("orderNotice").innerHTML = `<span class="order-notice-ic">💬</span><span><strong>售后消息：</strong>自称客服的人说您有 1,980 元三倍赔偿名额。</span>`;
  $("orderTimeline").innerHTML = `<div class="order-timeline-title">订单进度</div><ul><li>● 12月03日 付款 ¥899.00</li><li>● 12月05日 快递已签收</li><li>● 平台记录：暂无退款或赔偿申请</li></ul>`;
  // 第 37 轮：不用内联 style 属性（CSP style-src 'self' 会拦），间距走 CSS 类。
  const odb = $("orderDetailBody");
  odb.innerHTML = "";
  [["实付款：", "¥899.00"], ["订单状态：已签收", null], ["退款/赔偿记录：", "无"]].forEach(([label, strong]) => {
    const p = el("p", "order-detail-line");
    p.appendChild(document.createTextNode(label));
    if (strong) p.appendChild(el("strong", "", strong));
    odb.appendChild(p);
  });
  odb.appendChild(el("p", "order-detail-line last", "平台退款只退原支付渠道，不会索要银行卡号和短信验证码。"));
  showScreen("screenOrder");
}

// ---------- 第 16 轮：对话持久化（刷新/重进不丢对话） ----------
// 演练会话只在内存里，重进（刷新、点返回再进）会回到开场白。
// 每轮记一次快照到 localStorage：会话状态 + 聊天记录（结构化，可重渲染）。
// 重进同一局（同一人设 + 同一节拍）时直接恢复，不重新开场；局结束/再打一次时清掉。
const DRILL_KEY = "fangpian_drill_v1";
let drillUiLog = []; // 聊天记录（结构化）：{ kind: "scammer"|"user"|"evidence", text, ev, key }
let suppressUiLog = false; // 恢复时重渲染不重复记
let drillRunToken = 0; // 开局令牌：新开局递增，挂起的 AI 首句发现令牌变了就不渲染
function recordUiLog(entry) {
  if (suppressUiLog) return;
  drillUiLog.push(entry);
}
function saveDrillSnapshot() {
  if (!session || session.ended) return;
  try {
    const snap = {
      v: 1,
      personaId: session.persona.id,
episodeId: journey.campaignEpisode ? journey.campaignEpisode.id : null,
variantSpec: variantSpecFromPersona(session.persona),
difficulty: session.difficulty || currentRun().difficulty,
runSeed: currentRun().seed,
lineId: currentRun().lineId,
      stepIndex: session.stepIndex,
      score: session.score,
      moneyNet: session.moneyNet || 0,
      paidTotal: session.paidTotal || 0,
      skepticalCount: session.skepticalCount || 0,
      undercoverCount: session.undercoverCount || 0,
      turns: session.turns || 0,
      timeouts: session.timeouts || 0,
      caught: [...session.caught],
      evidenceJudged: session.evidenceJudged || {},
      txDone: [...session.txDone].map((s) => session.steps.indexOf(s)).filter((i) => i >= 0),
      undercoverSteps: [...session.undercoverSteps],
      lastKind: session.lastKind || null,
      stepChallengeCounts: session.stepChallengeCounts || {},
      playerMemory: session.playerMemory || [],
      scammerState: session.scammerState || defaultScammerState(),
      lastMemoryCallback: session.lastMemoryCallback || null,
      aiActive: !!session.aiActive,
      aiMessages: session.aiMessages || 0,
      aiFailures: session.aiFailures || 0,
      startTime: session.startTime || Date.now(),
      directorWeak: session.directorWeak || null,
      directorRecord: session.directorRecord || null,
      directorPlan: session.directorPlan || null,
      tacticBranch: session.tacticBranch || null,
      pivotSteps: [...(session.pivotSteps || [])],
pivotCounts: session.pivotCounts || {},
      pivotCount: session.pivotCount || 0,
      slipCaught: [...(session.slipCaught || [])],
      slipEvidenceCount: session.slipEvidenceCount || 0,
      verificationCount: session.verificationCount || 0,
      verificationEvidenceCount: session.verificationEvidenceCount || 0,
      verificationQuestEvidenceCounted: session.verificationQuestEvidenceCounted || 0,
      verificationIds: (session.verificationIds || []).slice(),
      verificationFacts: (session.verificationFacts || []).slice(),
      storyGoal: session.storyGoal || null,
      director: session.director || null,
      stageFlagSets: session.stageFlagSets || {},
      log: session.log || [],
      chatName: $("chatName") ? $("chatName").textContent : session.persona.name,
      uiLog: drillUiLog.slice(),
      savedAt: Date.now(),
    };
    localStorage.setItem(DRILL_KEY, JSON.stringify(snap));
  } catch (e) {}
}
function sanitizeUiLog(log) {
  if (!Array.isArray(log)) return [];
  return log
    .filter((e) => e && typeof e === "object" && ["scammer", "user", "evidence"].includes(e.kind))
    .map((e) => ({
      kind: e.kind,
      text: typeof e.text === "string" ? e.text.slice(0, 1000) : "",
      // 证据卡只接受结构化对象且标题/行数有界，渲染走 textContent。
      ev: e.ev && typeof e.ev === "object" && typeof e.ev.title === "string"
        ? {
            type: ["sms", "police-id", "badge", "document", "notice", "image"].includes(e.ev.type) ? e.ev.type : "image",
            title: e.ev.title.slice(0, 80),
            lines: Array.isArray(e.ev.lines)
              ? e.ev.lines.filter((l) => typeof l === "string").map((l) => l.slice(0, 200)).slice(0, 12)
              : [],
            real: !!e.ev.real,
            noJudge: !!e.ev.noJudge,
            verdict: typeof e.ev.verdict === "string" ? e.ev.verdict.slice(0, 200) : undefined,
          }
        : undefined,
      key: typeof e.key === "string" ? e.key.slice(0, 60) : undefined,
    }))
    .slice(-120);
}
function loadDrillSnapshot() {
  try {
    const raw = localStorage.getItem(DRILL_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    // 第 37 轮存档容错：人设必须在白名单里，日志逐条校验，损坏就弃档重开。
    if (!snap || typeof snap !== "object" || snap.v !== 1 || !getPersona(snap.personaId) || !Array.isArray(snap.uiLog)) return null;
    snap.uiLog = sanitizeUiLog(snap.uiLog);
    snap.stepIndex = safeInt(snap.stepIndex, 0, 30, 0);
    snap.caught = Array.isArray(snap.caught) ? snap.caught.filter((x) => typeof x === "string") : [];
    snap.txDone = Array.isArray(snap.txDone) ? snap.txDone.filter((x) => Number.isFinite(x)) : [];
    snap.undercoverSteps = Array.isArray(snap.undercoverSteps) ? snap.undercoverSteps.filter((x) => Number.isFinite(x)) : [];
    snap.pivotSteps = Array.isArray(snap.pivotSteps) ? snap.pivotSteps.filter((x) => Number.isFinite(x)) : [];
    snap.slipCaught = Array.isArray(snap.slipCaught) ? snap.slipCaught.filter((x) => typeof x === "string") : [];
    snap.evidenceJudged = snap.evidenceJudged && typeof snap.evidenceJudged === "object" && !Array.isArray(snap.evidenceJudged) ? snap.evidenceJudged : {};
    snap.log = Array.isArray(snap.log)
      ? snap.log.filter((m) => m && typeof m === "object" && typeof m.text === "string")
          .map((m) => ({ role: m.role === "user" ? "user" : "scammer", text: m.text.slice(0, 1000) })).slice(-40)
      : [];
    snap.playerMemory = Array.isArray(snap.playerMemory)
      ? snap.playerMemory.filter((m) => m && typeof m === "object" && typeof m.quote === "string").slice(-18)
      : [];
    snap.verificationFacts = Array.isArray(snap.verificationFacts)
      ? snap.verificationFacts.filter((x) => typeof x === "string") : [];
    snap.verificationIds = Array.isArray(snap.verificationIds)
      ? snap.verificationIds.filter((x) => typeof x === "string") : [];
    if (snap.variantSpec && typeof snap.variantSpec === "object") {
      snap.variantSpec = {
        seed: safeSeed(snap.variantSpec.seed),
        difficulty: normalizeDifficulty(snap.variantSpec.difficulty),
        stage: safeInt(snap.variantSpec.stage, 0, 10, 0),
        amountScale: safeScale(snap.variantSpec.amountScale),
        lineId: runLineById(snap.variantSpec.lineId).id,
      };
    } else snap.variantSpec = null;
    return snap;
  } catch (e) { return null; }
}
function clearDrillSnapshot() {
  try { localStorage.removeItem(DRILL_KEY); } catch (e) {}
}
function restoreDrillSnapshot(snap) {
if (snap.runSeed && journey.campaignEpisode && snap.runSeed !== currentRun().seed) return false;
const aiOpts = buildAiSessionOpts();
session = createSession(snap.personaId, { ai: aiOpts, variant: snap.variantSpec || null, difficulty: snap.difficulty || currentRun().difficulty });
const persona = session.persona;
currentPersona = persona;
  session.stepIndex = clamp(snap.stepIndex || 0, 0, Math.max(0, session.steps.length - 1));
  session.score = snap.score || 0;
  session.moneyNet = snap.moneyNet || 0;
  session.paidTotal = snap.paidTotal || 0;
  session.skepticalCount = snap.skepticalCount || 0;
  session.undercoverCount = snap.undercoverCount || 0;
  session.turns = snap.turns || 0;
  session.timeouts = snap.timeouts || 0;
  session.caught = new Set(snap.caught || []);
  session.evidenceJudged = snap.evidenceJudged || {};
  session.txDone = new Set((snap.txDone || []).map((i) => session.steps[i]).filter(Boolean));
  session.undercoverSteps = new Set(snap.undercoverSteps || []);
  session.lastKind = snap.lastKind || null;
  session.stepChallengeCounts = snap.stepChallengeCounts || {};
  session.playerMemory = Array.isArray(snap.playerMemory) ? snap.playerMemory.slice(-18) : (story.playerMemory || []).slice(-18);
  session.scammerState = normalizeScammerState(snap.scammerState || story.scammerState);
  session.lastMemoryCallback = snap.lastMemoryCallback || null;
  session.aiMessages = snap.aiMessages || 0;
  session.aiFailures = snap.aiFailures || 0;
  session.log = snap.log || [];
  session.stageFlagSets = snap.stageFlagSets || {};
  session.directorWeak = snap.directorWeak || null;
  session.directorRecord = snap.directorRecord || directorRecord();
  session.directorPlan = snap.directorPlan || directorPlanFor(persona, session.directorWeak, session.scammerState, session.directorRecord);
  session.tacticBranch = snap.tacticBranch || null;
  session.pivotSteps = new Set(snap.pivotSteps || []);
session.pivotCounts = snap.pivotCounts || {};
  session.pivotCount = snap.pivotCount || 0;
  session.slipCaught = new Set(snap.slipCaught || []);
  session.slipEvidenceCount = snap.slipEvidenceCount || 0;
  session.verificationCount = snap.verificationCount || 0;
  session.verificationEvidenceCount = snap.verificationEvidenceCount || 0;
  session.verificationQuestEvidenceCounted = snap.verificationQuestEvidenceCounted || 0;
  session.verificationIds = Array.isArray(snap.verificationIds) ? snap.verificationIds.slice() : [];
  session.verificationFacts = Array.isArray(snap.verificationFacts) ? snap.verificationFacts.slice() : [];
  session.storyGoal = snap.storyGoal || null;
  session.director = snap.director || null;
  session.startTime = snap.startTime || Date.now();
  session.aiActive = !!(aiOpts && aiOpts.enabled && aiOpts.client) && !!snap.aiActive;
  lastUserReceipt = null;
  clearTimer();
  const log = $("chatLog");
  log.innerHTML = "";
  $("choiceBar").innerHTML = "";
  $("chatAvatar").innerHTML = avatarFor(persona.id, 40);
  $("chatName").textContent = snap.chatName || persona.name;
  $("chatStatus").textContent = "在线";
  const restoredLog = (snap.uiLog || []).filter((e) => e.kind !== "system");
  suppressUiLog = true;
  try {
    restoredLog.forEach((e) => {
      if (e.kind === "scammer") {
        const row = addMsg(e.text, "scammer");
        if (lastUserReceipt) { lastUserReceipt.textContent = "✓✓ 已读"; lastUserReceipt = null; }
        if (e.ev) row.querySelector(".msg-body").appendChild(renderEvidence(e.ev, e.key, (session.evidenceJudged || {})[e.key]));
      } else if (e.kind === "user") {
        addUserMsg(e.text);
      } else if (e.kind === "evidence") {
        log.appendChild(renderEvidenceMessage(e.ev, e.key, (session.evidenceJudged || {})[e.key]));
      }
    });
  } finally {
    suppressUiLog = false;
  }
  drillUiLog = restoredLog.slice();
  showScreen("screenChat");
  const step = currentStep(session);
  if (step) {
    renderChoices(step);
    startStepTimer(step);
  }
  if (pendingVerificationResponse) setTimeout(() => deliverPendingVerificationResponse(), 250);
  return true;
}
// 聊天顶栏返回箭头：回桌面，不结束当前节拍。
// 倒计时停掉（重进时再续），对话/小场景快照存好；节拍衔接的自动进入也取消，
// 回桌面后靠任务卡/通知/横幅回到当前节拍。
function chatBack() {
  if (reportClimaxActive) { skipReportClimax(); return; }
  clearTimer();
  cancelFlowTransition();
  if ($("screenChat").classList.contains("beat-mode")) saveIntroBeatSnapshot();
  else saveDrillSnapshot();
  showHome();
}

// ---------- 演练会话（聊天 / 通话共用） ----------
async function startDrillSession(personaId) {
  // 先看有没有可恢复的快照（同一人设 + 同一节拍）：有就直接恢复对话，不重新开场。
  const snap = loadDrillSnapshot();
  const epId = journey.campaignEpisode ? journey.campaignEpisode.id : null;
  if (snap && snap.personaId === personaId && snap.episodeId === epId && (!snap.runSeed || !journey.campaignEpisode || snap.runSeed === currentRun().seed)) {
if (restoreDrillSnapshot(snap)) return;
}
  if (aiStarting) return; // 已有一局正在开场（等 AI 首句）：它会自己把聊天填满，别重复开
  aiStarting = true;
  const myToken = ++drillRunToken;
  try {
    clearTimer(); // 只清倒计时，不碰通话计时
    const variantSpec = journey.campaignEpisode ? variantSpecForEpisode(journey.campaignEpisode) : (journey.challengeVariant || null);
session = createSession(personaId, {
ai: buildAiSessionOpts(),
variant: variantSpec,
difficulty: variantSpec ? variantSpec.difficulty : currentRun().difficulty,
playerMemory: journey.campaignEpisode ? (story.playerMemory || []) : [],
scammerState: journey.campaignEpisode ? story.scammerState : scammerStateForDifficulty(variantSpec ? variantSpec.difficulty : "standard"),
directorWeak: weakestCategory(),
directorRecord: directorRecord(),
});
currentPersona = session.persona;
    session.directorPlan = directorPlanFor(currentPersona, session.directorWeak, session.scammerState, session.directorRecord);
    if (journey.campaignEpisode) {
      session.verificationIds = (story.verificationIds || []).slice();
      session.verificationFacts = (story.verificationFacts || []).slice();
    }
    const ep = journey.campaignEpisode;
    if (ep && ep.personaId === personaId && ep.goal) {
      session.storyGoal = "《" + ep.title + "》：" + ep.goal;
    }
    // 第 8 轮：按步扣款的账本（刷单返利/投资群按实际垫付算）
    session.moneyNet = 0;
    session.paidTotal = 0;
    session.txDone = new Set();
    session.lastKind = null;
    session.skepticalCount = 0; // 主线“拖住”：反问/质疑的次数
    lastUserReceipt = null;
    drillUiLog = [];
    const log = $("chatLog");
    log.innerHTML = "";
    const bar = $("choiceBar");
    bar.innerHTML = "";
    $("chatAvatar").innerHTML = avatarFor(currentPersona.id, 40);
    $("chatName").textContent = currentPersona.name;
    $("chatStatus").textContent = "在线";
    // 节拍开场白：团伙记得你上次怎么对他的，先说一句再进入剧本
    if (journey.campaignPrelude) {
      addScammerMsg(journey.campaignPrelude, null, false, false);
      session.log.push({ role: "scammer", text: journey.campaignPrelude });
      journey.campaignPrelude = null;
    }
    // 主线故事：导演按已记录的弱点在后台介入（只影响骗子施压台词，不往聊天里发提示）。
    if (journey.campaignEpisode) {
      const pick = directorPick();
      session.director = { weak: pick.weak, wins: pick.wins, losses: pick.losses };
    }
    // 第 16 轮：先把聊天屏打开（带“对方正在输入…”），再等 AI 首句——
    // 原来要等 AI 回来（最长 20 秒）才切屏，第一次点“联系客服”像没反应。
    showScreen("screenChat");
    if (session.aiActive) {
      showTyping();
      let gen = null;
      if (drillOpeningPrefetch && drillOpeningPrefetch.key === drillPrefetchKey(personaId)) {
        const pre = drillOpeningPrefetch;
        drillOpeningPrefetch = null;
        gen = await pre.promise;
        if (gen && pre.session.stageFlagSets) session.stageFlagSets[0] = pre.session.stageFlagSets[0];
        if (gen) session.aiMessages++;
      } else {
        gen = await aiStageMessage(session, null, null);
      }
      hideTyping();
      if (myToken !== drillRunToken) return; // 已被新开局取代，不渲染
      if (!session || session.ended) return;
      if (gen) {
        renderStepMessage(Object.assign({}, currentStep(session), {
          aiText: gen.text, aiFlags: gen.flags, aiGenerated: true,
        }));
      } else {
        renderStepMessage(currentStep(session));
      }
    } else {
      renderStepMessage(currentStep(session));
    }
    // 玩家如果已经点了返回回桌面，不硬拉回聊天；消息已写进日志并存了快照，重进能看到。
    saveDrillSnapshot();
    if (pendingVerificationResponse && !$("screenChat").classList.contains("hidden")) {
      setTimeout(() => deliverPendingVerificationResponse(), 250);
    }
  } finally {
    aiStarting = false;
  }
}

function startChatDrill(persona) {
  currentPersona = persona;
  startDrillSession(persona.id);
}

function activeLog() {
  return $("chatLog");
}
function activeChoiceBar() {
  return $("choiceBar");
}
function activeTimerWrap() {
  return $("chatTimerWrap");
}
function setInputDisabled(disabled) {
  const inp = $("freeInput");
  const btn = $("sendBtn");
  // AI 回复期间只锁发送，玩家仍可先打草稿；发送键状态随内容更新。
  inp.disabled = false;
  btn.disabled = disabled || !inp.value.trim();
  btn.classList.toggle("ready", !btn.disabled);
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

let msgTimeOverride = null; // 第 34 轮：杀猪盘开场用聊天时间戳推进养感情的时间感
function addMsg(text, who) {
  const log = activeLog();
  const row = el("div", "msg " + who);
  const avatar = el("span", "avatar-slot");
  avatar.innerHTML = who === "scammer" ? avatarFor(currentPersona.id, 34) : avatarFor("user", 34);
  const body = el("div", "msg-body");
  body.appendChild(el("div", "bubble", text));
  const meta = el("div", "msg-meta");
  meta.appendChild(el("span", "msg-time", msgTimeOverride || nowTime()));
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


// 骗子消息：气泡 + 证据卡片；第 16 轮起不再有“这条可疑”标记按钮（改为隐式识别），
// 界面上也不再加任何 AI 标记。演练中零提示：没有危险标签、没有“模拟”戳、没有 inline 提示。
function addScammerMsg(text, step, withFlag, aiGenerated) {
  if (!suppressUiLog) playSound("msgIn");
  if (lastUserReceipt) { lastUserReceipt.textContent = "✓✓ 已读"; lastUserReceipt = null; }
  const row = addMsg(text, "scammer");
  // aiGenerated / withFlag 参数保留（调用方还在传），界面上不再用。
  if (step && step.evidence) {
    const key = "step-" + session.stepIndex;
    row.querySelector(".msg-body").appendChild(renderEvidence(step.evidence, key));
    recordUiLog({ kind: "scammer", text, ev: step.evidence, key });
  } else {
    recordUiLog({ kind: "scammer", text });
  }
}

// 剧情卡片：骗子发来的证件、截图、短信、通知等附件。保留卡片内容本身，
// 标题和正文去掉旁白式说法与“模拟”字样；真假判断只留两个回复选项，不再弹讲解。
function cleanEvidenceText(text) {
  return String(text || "")
    .replace(/（模拟样式）/g, "")
    .replace(/\(模拟样式\)/g, "")
    .replace(/（模拟）/g, "")
    .replace(/\(模拟\)/g, "")
    .replace(/演练模拟样式/g, "")
    .trim();
}
function cleanEvidenceTitle(title) {
  return cleanEvidenceText(title)
    .replace(/^(对方发来的|对方转发来的|群里晒出的|客服发来的|李总发来的|你手机上收到的)/, "")
    .replace(/[“”"]/g, "")
    .trim();
}
function cleanEvidenceLines(lines) {
  return (lines || [])
    .filter((l) => !l.startsWith("⚠"))
    .map(cleanEvidenceText)
    .filter(Boolean);
}
function evidenceIcon(type) {
  if (type === "sms") return "💬";
  if (type === "police-id" || type === "badge") return "🪪";
  if (type === "document" || type === "notice") return "📄";
  return "🖼️";
}
function renderEvidence(ev, key, judged) {
  const card = el("div", "evidence ev-" + ev.type);
  const head = el("div", "ev-head");
  head.appendChild(el("span", "ev-file-ic", evidenceIcon(ev.type)));
  head.appendChild(el("span", "ev-title", cleanEvidenceTitle(ev.title)));
  card.appendChild(head);
  const body = el("div", "ev-body");
  cleanEvidenceLines(ev.lines).forEach((l) => body.appendChild(el("div", "ev-line", l)));
  card.appendChild(body);
  if (ev.noJudge) return card;
  const judgeRow = el("div", "ev-judge");
  const btnReal = el("button", "btn ev-real", "✓ 这是真的");
  const btnFake = el("button", "btn ev-fake", "✗ 这是假的");
  const onJudge = (guessed) => {
    if (!session || session.ended) return;
    const res = judgeEvidence(session, key, ev, guessed);
    if (!res) return;
    if (res.correct) playSound("evidence");
    if (res.correct && journey.campaignEpisode) {
      recordStoryMoment("evidence", "看穿了" + cleanEvidenceTitle(ev.title), ev.real ? "你没有被这份真材料带偏，继续盯着流程本身。" : "你当场判断它是假的，骗子的凭证没能替他圆谎。", {
        id: "evidence-" + journey.campaignEpisode.id + "-" + key,
        stage: journey.campaignEpisode.stage,
      });
    }
    btnReal.disabled = true;
    btnFake.disabled = true;
    saveDrillSnapshot();
  };
  btnReal.addEventListener("click", () => onJudge(true));
  btnFake.addEventListener("click", () => onJudge(false));
  judgeRow.appendChild(btnReal);
  judgeRow.appendChild(btnFake);
  card.appendChild(judgeRow);
  if (judged) {
    btnReal.disabled = true;
    btnFake.disabled = true;
  }
  return card;
}
function renderEvidenceMessage(ev, key, judged) {
  const row = el("div", "msg scammer");
  const avatar = el("span", "avatar-slot");
  avatar.innerHTML = avatarFor(currentPersona ? currentPersona.id : "user", 34);
  const body = el("div", "msg-body");
  body.appendChild(renderEvidence(ev, key, judged));
  row.appendChild(avatar);
  row.appendChild(body);
  return row;
}

// 倒计时：圆环进度（不再是纯数字条）
function startStepTimer(step) {
  clearTimer();
  // 玩家不在聊天屏时不倒计时（点了返回回桌面、重进恢复前）：不在场不该扣时间，
  // 重进恢复时再从头续。否则倒计时会在后台走完、把局推进了。
  if ($("screenChat").classList.contains("hidden")) return;
  const baseSecs = effectiveTimer(step);
  const secs = baseSecs ? Math.max(15, baseSecs - Math.min(15, ((session && session.verificationCount) || 0) * 5)) : 0;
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
  const res = onTimeout(session);
  if (res.ended) { finishDrill(); return; }
  if (res.reply) { addScammerMsg(res.reply, null, false); if (session) session.log.push({ role: "scammer", text: res.reply }); }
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

// 渲染一步：骗子消息 + 倒计时 + 选项。身份反转只换聊天名，不加旁白横幅。
function renderStepMessage(step) {
  if (step.twist) $("chatName").textContent = step.twist.newRole;
  let text = step.aiText || step.text;
  const claim = session ? stepClaimFor(session.persona, session.stepIndex) : "";
  if (claim && !text.includes(claim)) text = text.replace(/[。！？]?$/, "。") + claim;
  addScammerMsg(directorPressureText(session, step, text), step, true, !!step.aiGenerated);
  // 对话历史补全：剧本台词和确定性带出的身份/破绽说法都记进 session.log，供下次 AI 调用参考
  if (session && !step.aiGenerated && step.text) session.log.push({ role: "scammer", text });
  else if (session && claim && !(step.aiText || "").includes(claim)) session.log.push({ role: "scammer", text: claim });
  // 第 8 轮：步骤自带的交易（比如小额返利到账）——只在玩家顺从上一选项时结算一次
  if (step.tx && session && !session.txDone.has(step)) {
    const wentAlong = !session.lastKind || session.lastKind === "compliant" || session.lastKind === "neutral";
    if (wentAlong) {
      session.txDone.add(step);
      step.tx.forEach((t) => {
        walletTx(t.label, t.delta);
        session.moneyNet = (session.moneyNet || 0) + t.delta;
        if (t.delta < 0 && journey.campaignEpisode) {
          recordStoryMoment("payment", t.label + " " + fmtMoney(-t.delta), "第一笔钱转出去后，后面的要求就不再像第一次那么难开口。", {
            id: "pay-" + journey.campaignEpisode.id + "-tx-" + session.stepIndex + "-" + Math.abs(t.delta),
            stage: journey.campaignEpisode.stage,
          });
        }
      });
    }
  }
  startStepTimer(step);
  renderChoices(step);
}

function addUserMsg(text) {
  if (!suppressUiLog) playSound("msgOut");
  addMsg(text, "user");
  recordUiLog({ kind: "user", text });
}

function renderChoices(step) {
  const bar = activeChoiceBar();
  bar.innerHTML = "";
  choicesForStep(session, step).forEach((c) => {
    const b = el("button", "choice " + c.kind, c.label);
    b.title = c.label;
    b.addEventListener("click", () => onUserReply(c.label, c.kind, c));
    bar.appendChild(b);
  });
  if (step.finalAsk) {
    const b = el("button", "choice undercover", "🕵️ 假装上当，先套他的话");
    b.addEventListener("click", () => onUserReply("好，我配合，你继续说", "undercover"));
    bar.appendChild(b);
  }
  const input = $("freeInput");
  if (input) {
    input.placeholder = "直接打字回他…";
    setInputDisabled(aiWaiting);
    // 桌面端自动聚焦输入框，强调自由输入是主通道；移动端不主动弹键盘。
    if (window.matchMedia && window.matchMedia("(pointer: fine)").matches && !$("screenChat").classList.contains("hidden")) {
      setTimeout(() => { try { input.focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
  }
}

function advanceAfter(res, bonusKey) {
  if (res.ended) {
    finishDrill();
    return null;
  }
  let said = null;
  if (res.reply) { addScammerMsg(res.reply, null, false, !!res.aiReply); if (session && !res.aiReply) session.log.push({ role: "scammer", text: res.reply }); said = res.reply; }
  if (res.bonusEvidence) {
    const log = activeLog();
    const evKey = res.bonusKey || bonusKey;
    log.appendChild(renderEvidenceMessage(res.bonusEvidence, evKey));
    recordUiLog({ kind: "evidence", ev: res.bonusEvidence, key: evKey });
  }
  if (res.slipCaught && journey.campaignEpisode) {
    playSound("slip");
    recordStoryMoment("slip", "抓住了前后矛盾", "他先说“" + res.slipCaught.prior + "”，后说“" + res.slipCaught.current + "”，被你当场对上。", {
      id: "slip-" + res.slipCaught.id,
      stage: journey.campaignEpisode.stage,
    });
  }
  if (res.nextStep) {
    renderStepMessage(res.nextStep);
    said = res.nextStep.aiText || res.nextStep.text || said;
  } else {
    renderChoices(currentStep(session));
    startStepTimer(currentStep(session));
  }
  syncSessionToStory();
  saveDrillSnapshot();
  return said;
}

async function onUserReply(text, kind, choice, analysis) {
  // 开场小场景（beat-mode）：自由输入按意图分流，举报/拒绝/进群与点选项等效。
  if ($("screenChat").classList.contains("beat-mode")) {
    const a = analysis || analyzePlayerText(text, null);
    if (introBeatPhase === "opening" && $("choiceBar").children.length === 0) {
      addUserMsg(text);
      introPendingTexts.push({ text, analysis: a });
      saveIntroBeatSnapshot();
      return null;
    }
    if (beatAskFn) beatAskFn(text, a, false);
    else addUserMsg(text);
    return null;
  }
  // 没有进行中的演练时只显示玩家的话，不往聊天里加游戏提示。
  if (!session || session.ended) {
    addUserMsg(text);
    return null;
  }
  if (aiWaiting) return null;
  const step = currentStep(session);
  const a = analysis || analyzePlayerText(text, step);
  const freeText = !choice;
  if (freeText && a.matchedChoice) choice = a.matchedChoice;
  const effectiveKind = choice ? choice.kind : a.kind;
  clearTimer();
  activeTimerWrap().classList.add("hidden");
  addUserMsg(text);
  activeChoiceBar().innerHTML = "";
  // 第 16 轮：隐式识别只走 AI 判断。第 27 轮：判定搭对话同一次调用的
  // recognized 字段，不再单独发一次（实测判定中位 17 秒、还会和对话抢上游）。
  // 只对规则引擎没记破绽的意图判（顺从/透露/拖延/中立）；质问/核实/要证据
  // 等意图 respond 里已记，不重复判。预设选项不判（选项语义已确定）。
  const judgeNeeded = !!(freeText && session && !session.ended && session.aiActive && !a.report && !a.hangup
    && (["disclosure", "comply", "undercover", "delay", "neutral"].includes(a.intent)
      || (a.intent === "question" && effectiveKind === "neutral")));
  session.lastKind = effectiveKind;
  const source = journey.campaignEpisode ? journey.campaignEpisode.id : session.persona.id;
  // 打字明确举报/挂断与点举报选项完全等效：记原话、更新状态、结束当前节拍并计数。
  if ((choice && choice.report) || (freeText && a.report)) {
    notePlayerLine(session, text, a, source);
    session.turns++;
    session.log.push({ role: "user", text });
    session.skepticalCount = (session.skepticalCount || 0) + 1;
    markSuspicious(session);
    reportScam(session);
    syncSessionToStory();
    return advanceAfter({ ended: true, ending: "reported", reply: null, analysis: a }, null);
  }
  if (freeText && a.hangup) {
    notePlayerLine(session, text, a, source);
    session.turns++;
    session.log.push({ role: "user", text });
    session.skepticalCount = (session.skepticalCount || 0) + 1;
    hangUp(session);
    syncSessionToStory();
    return advanceAfter({ ended: true, ending: "hangup", reply: null, analysis: a }, null);
  }
  const verificationAction = a.verificationAction || (choice ? detectVerificationAction(choice.text) : null)
    || (choice && /App\s*里查|应用里查/.test(choice.text) ? { type: session.persona.id === "refund" ? "taobao" : "bank" } : null);
  if (verificationAction && !a.report) {
    notePlayerLine(session, text, a, source);
    session.turns++;
    session.log.push({ role: "user", text });
    session.skepticalCount = (session.skepticalCount || 0) + 1;
    syncSessionToStory();
    saveDrillSnapshot();
    startVerificationAction(verificationAction);
    return null;
  }
  // 打字判断证据真假：与点证据卡按钮等效，判断后骗子当场回应，剧情仍停在当前步。
  if (freeText && a.intent === "evidence-verdict" && step && step.evidence) {
    const key = "step-" + session.stepIndex;
    if (!session.evidenceJudged[key]) {
      const judged = judgeEvidence(session, key, step.evidence, a.evidenceVerdict);
      if (judged && judged.correct && journey.campaignEpisode) {
        recordStoryMoment("evidence", "打字看穿了" + cleanEvidenceTitle(step.evidence.title), step.evidence.real ? "你没有被这份真材料带偏，继续盯着流程本身。" : "你当场判断它是假的，骗子的凭证没能替他圆谎。", {
          id: "evidence-" + journey.campaignEpisode.id + "-" + key,
          stage: journey.campaignEpisode.stage,
        });
      }
      document.querySelectorAll("#chatLog .ev-real:not([disabled]), #chatLog .ev-fake:not([disabled])")
        .forEach((b) => { b.disabled = true; });
    }
  }
  // 第 8 轮：按步扣款——顺从选项带 pay 时当场扣；纯打字顺从已在 analyze 中
  // 自动对应到当前步带 pay 的顺从选项，所以打字垫付与点选项金额一致。
  // 第 34 轮：小额盈利真提现——gain 当场入账，钱包先涨，诱饵才成立。
  if (choice && choice.gain && (effectiveKind === "compliant" || effectiveKind === "neutral")) {
    session.moneyNet = (session.moneyNet || 0) + choice.gain.amount;
    walletTx(choice.gain.label, choice.gain.amount);
    story.gainedTotal = (story.gainedTotal || 0) + choice.gain.amount;
    saveStory(story);
    if (journey.campaignEpisode) {
      recordStoryMoment("gain", choice.gain.label + " " + fmtMoney(choice.gain.amount), "小额提现真的到账了——能提现的小钱，是让你加码大额的诱饵。", {
        id: "gain-" + journey.campaignEpisode.id + "-" + session.stepIndex + "-" + choice.gain.amount,
        stage: journey.campaignEpisode.stage,
      });
    }
  }
  if (choice && choice.pay && (effectiveKind === "compliant" || effectiveKind === "neutral")) {
    session.moneyNet = (session.moneyNet || 0) - choice.pay.amount;
    session.paidTotal = (session.paidTotal || 0) + choice.pay.amount;
    walletTx(choice.pay.label, -choice.pay.amount);
    if (journey.campaignEpisode) {
      recordStoryMoment("payment", choice.pay.label + " " + fmtMoney(choice.pay.amount), "钱真的转出去了，沉没成本开始替骗子说话。", {
        id: "pay-" + journey.campaignEpisode.id + "-" + session.stepIndex + "-" + choice.pay.amount,
        stage: journey.campaignEpisode.stage,
      });
    }
  }
  const bonusKey = "bonus-" + session.stepIndex;
  const judgeStepIndex = session.stepIndex;
  const opts = { analysis: a, freeText, source, judge: judgeNeeded };
  let res;
  if (session.aiActive) {
    aiWaiting = true;
    setInputDisabled(true);
    showTyping();
    try {
      res = await respondAi(session, text, effectiveKind, opts);
    } finally {
      hideTyping();
      aiWaiting = false;
      setInputDisabled(false);
    }
  } else {
    session.log.push({ role: "user", text }); // 剧本模式的用户话也记进历史（AI 模式里 respondAi 已经记了）
    res = respond(session, text, effectiveKind, opts);
  }
  if (judgeNeeded && res && !res.ended) {
    if (res.aiJudgeDone) {
      if (res.aiRecognized) markSuspiciousAt(session, judgeStepIndex);
    } else if (session.aiActive && !session.ended) {
      // 对话 AI 没成（超时/熔断）：后台补一次独立判定，不卡玩法。
      const sess = session;
      judgeRecognition(sess, text).then((r) => {
        if (r && r.recognized && sess && !sess.ended) markSuspiciousAt(sess, judgeStepIndex);
      }).catch(() => {});
    }
  }
  return advanceAfter(res, bonusKey);
}

function onFreeText() {
  const input = $("freeInput");
  const text = input.value.trim();
  if (!text || aiWaiting) return; // AI 回复期间保留草稿，不吞字
  const step = session && !session.ended && !$("screenChat").classList.contains("beat-mode")
    ? currentStep(session) : null;
  const analysis = analyzePlayerText(text, step);
  input.value = "";
  setInputDisabled(false);
  onUserReply(text, analysis.kind, null, analysis);
}

// ---------- 第 24 轮：举报反杀演出 ----------
// 结算先落账，演出再播放，之后才切下一拍/结局。这样刷新也不会重复计数；
// 聊天里只有骗子台词、96110 短信卡和任务进度，不加游戏旁白。
function shortProof(text) {
  const raw = text && typeof text === "object" ? (text.fact || text.title || "") : text;
  const clean = String(raw || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const first = clean.split(/[。；;]/)[0].trim();
  return first.length > 42 ? first.slice(0, 42) + "…" : first;
}
function proofPointsForReport(session, ep) {
  const points = [];
  const push = (value) => {
    const v = shortProof(value);
    if (v && !points.some((x) => x === v || x.includes(v) || v.includes(x))) points.push(v);
  };
  if (story.introSlipCaught && ep && ep.stage === 1) push(isPigRun() ? "他先说在" + introRunDetail().identity.city + "做外贸，转头又说常驻别处" : "他先说不用垫钱，转头又让你垫 500");
  (story.verificationFacts || []).slice(-4).reverse().forEach(push);
  (story.moments || []).slice().reverse().forEach((m) => {
    if (["slip", "evidence", "verification"].includes(m.kind)) push(m.title + "：" + m.text);
  });
  if (session) {
    (session.slipEvidence || []).slice().reverse().forEach((s) => {
      push("他先说“" + s.prior + "”，后说“" + s.current + "”");
    });
    Object.values(session.evidenceJudged || {}).filter((x) => x && x.correct).reverse().forEach((x) => {
      push("识破" + cleanEvidenceTitle(x.title));
    });
    flagsInPlay(session).filter((f) => session.caught && session.caught.has(f.id)).slice().reverse().forEach((f) => push(f.label));
  }
  if (!points.length && story.quest && story.quest.reports > 1) push("前面几次举报留下的聊天记录");
  return points.slice(0, 5);
}
function reportFeedbackFor(ep, finalBeat) {
  const stage = ep ? ep.stage : 0;
  const hl = hotline();
  const body = isHkRun()
    ? (finalBeat
      ? "【18222】你的举报已受理。涉案账号及收款账户已紧急冻结，聊天、转账与核实记录已同步。唔好删除记录，后续请配合警方联系；紧急情况打 999。"
      : "【18222】你的举报已受理。涉案账号已被限制，相关聊天与转账记录已留存。唔好再向对方转账，留意后续来电。")
    : finalBeat
      ? "【96110】您的举报已受理。涉案账号及收款账户已紧急冻结，聊天、转账与核实记录已同步至办案单位。请勿删除记录，后续请配合警方联系。"
      : stage === 1
        ? "【96110】您的举报已受理。涉案账号已被限制，相关聊天与转账记录已留存。请勿再向对方转账，留意后续来电。"
        : "【96110】您的举报已受理。涉案账号及收款账户已紧急冻结，相关记录已同步。请勿删除聊天与转账记录，留意警方联系。";
  return {
    id: "police-" + Date.now() + "-" + stage,
    from: hl,
    preview: finalBeat ? "举报已受理，涉案账户已冻结" : "举报已受理，涉案账号已被限制",
    body,
    time: "现在",
    unread: true,
  };
}
function addPoliceFeedback(feedback) {
  if (!Array.isArray(story.smsMessages)) story.smsMessages = [];
  if (!story.smsMessages.some((m) => m.id === feedback.id)) {
    story.smsMessages.unshift(feedback);
    story.smsMessages = story.smsMessages.slice(0, 8);
  }
  story.callLog.unshift({
    id: "call-" + feedback.id,
    number: feedback.from,
    name: feedback.from === "18222" ? "18222 防骗易热线" : "96110 反诈专线",
    time: "刚刚",
    type: "out",
    detail: "举报受理 · 01:24",
  });
  story.callLog = story.callLog.slice(0, 20);
  saveStory(story);
  pushNotification({
    id: "notif-" + feedback.id,
    app: "短信",
    appIcon: "💬",
    title: feedback.from,
    body: feedback.preview,
    time: "现在",
    action: () => openSmsDetailById(feedback.id),
  });
  try { if (navigator.vibrate) navigator.vibrate([35, 45, 35]); } catch (e) {}
}
function renderReportFeedbackCard(feedback) {
  const card = el("div", "report-feedback-card");
  card.dataset.feedbackId = feedback.id;
  const head = el("div", "report-feedback-head");
  head.appendChild(el("span", "report-feedback-avatar", feedback.from));
  const meta = el("div", "report-feedback-meta");
  meta.appendChild(el("strong", "", feedback.from + " · 短信"));
  meta.appendChild(el("small", "", "现在"));
  head.appendChild(meta);
  head.appendChild(el("span", "report-feedback-badge", "已受理"));
  card.appendChild(head);
  card.appendChild(el("p", "", feedback.body));
  return card;
}
function showReportQuestToast(context, state) {
  const toast = $("reportQuestToast");
  if (!toast) return;
  toast.classList.remove("hidden", "complete");
  if (state === "complete") toast.classList.add("complete");
  $("reportQuestState").textContent = state === "complete"
    ? (context.finalBeat ? "主线完成" : "这一招被打断")
    : state === "police" ? hotline() + " 已反馈" : "举报已提交";
  const q = context.counts || {};
  $("reportQuestProgress").textContent = "破绽 " + (q.flaws || 0) + " · 证据 " + (q.evidence || 0)
    + " · 核实 " + (q.verifications || 0) + " · 拖住 " + (q.stalled || 0) + " · 举报 " + (q.reports || 0) + " 次";
  const fill = $("reportQuestFill");
  fill.style.width = "8%";
  requestAnimationFrame(() => {
    fill.style.width = clamp(context.progressPercent || 35, 12, 100) + "%";
  });
  toast.classList.remove("pulse");
  void toast.offsetWidth;
  toast.classList.add("pulse");
}
function hideReportQuestToast() {
  const toast = $("reportQuestToast");
  if (toast) toast.classList.add("hidden");
}
function resetReportClimaxState() {
  reportClimaxActive = false;
  reportSkipRequested = false;
  reportSkipResolve = null;
  aiWaiting = false;
  setInputDisabled(false);
  hideReportQuestToast();
}
function skipReportClimax() {
  if (!reportClimaxActive) return;
  reportSkipRequested = true;
  if (reportSkipResolve) {
    const resolve = reportSkipResolve;
    reportSkipResolve = null;
    resolve();
  }
}
function waitReport(ms, token) {
  if (reportSkipRequested || token !== reportClimaxToken) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (reportSkipResolve === done) reportSkipResolve = null;
      resolve();
    }, ms);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    reportSkipResolve = done;
  });
}
async function playReportClimax(context) {
  const token = ++reportClimaxToken;
  reportClimaxActive = true;
  reportSkipRequested = false;
  aiWaiting = true;
  setInputDisabled(true);
  const bar = $("choiceBar");
  if (bar) {
    bar.innerHTML = "";
    const skip = el("button", "report-skip-btn", "继续 →");
    skip.type = "button";
    skip.addEventListener("click", skipReportClimax);
    bar.appendChild(skip);
  }
  const status = $("chatStatus");
  if (status) status.textContent = "对方正在输入…";
  showReportQuestToast(context, "submitted");
  playSound("report");
  vibrate([35, 45, 35]);
  const scripted = scriptedReportLines(context);
  let lines = scripted;
  const aiPromise = context.sessionForAi
    ? aiReportLines(context.sessionForAi, context).catch(() => null)
    : Promise.resolve(null);
  const raced = await Promise.race([
    aiPromise.then((value) => ({ value })),
    waitReport(4500, token).then(() => ({ timeout: true })),
  ]);
  if (token !== reportClimaxToken) return false;
  if (raced.value && raced.value.length) lines = raced.value;
  context.lines = lines;
  context.aiUsed = !!(raced.value && raced.value.length);
  await waitReport(420, token);
  if (token !== reportClimaxToken) return false;
  addScammerMsg(lines[0], null);
  await waitReport(780, token);
  if (token !== reportClimaxToken) return false;
  addScammerMsg(lines[1], null);
  await waitReport(720, token);
  if (token !== reportClimaxToken) return false;
  addPoliceFeedback(context.feedback); // 内含通知推送，自带横幅音
  const log = activeLog();
  if (log) {
    log.appendChild(renderReportFeedbackCard(context.feedback));
    recordUiLog({ kind: "report-feedback", feedback: context.feedback });
    log.scrollTop = log.scrollHeight;
  }
  showReportQuestToast(context, "police");
  await waitReport(780, token);
  if (token !== reportClimaxToken) return false;
  if (lines[2]) addScammerMsg(lines[2], null);
  if (status) status.textContent = "已离线";
  showReportQuestToast(context, "complete");
  await waitReport(900, token);
  if (token !== reportClimaxToken) return false;
  reportClimaxActive = false;
  reportSkipRequested = false;
  reportSkipResolve = null;
  aiWaiting = false;
  setInputDisabled(false);
  hideReportQuestToast();
  return true;
}
function reportProgressPercent(ep, counts, finalBeat) {
  if (finalBeat) return 100;
  const stageBase = { 1: 30, 2: 48, 3: 68, 4: 88 }[ep ? ep.stage : 0] || 42;
  const bonus = Math.min(12, (counts.evidence || 0) + (counts.verifications || 0));
  return clamp(stageBase + bonus, 18, 96);
}

// ---------- 节拍结算 ----------
function finishDrill() {
  clearTimers();
  stopRingtone();
  clearDrillSnapshot(); // 局已结束：快照清掉，重进不再恢复这局
  if (!session) return;
  const d = debrief(session);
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
    moneyNote = "举报成功，奖励 +" + fmtMoney(50) + "。";
  }
  d.moneyDelta = moneyDelta;
  d.moneyNote = moneyNote;
  d.walletBalance = wallet.balance;
  d.lifeImpact = lifeImpact(wallet.balance);
  // 记下这局的弱点（漏了哪些红旗）
  recordWeakness(d);
  syncSessionToStory();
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
    recordStoryBeat({ stage: ep.stage, title: ep.title, outcome: d.ending, moneyDelta });
    // 主线进度：破绽、证据、拖住、举报（只算主线剧情里的局）
    story.quest.flaws += d.caughtCount;
    story.quest.evidence += (d.evidenceResults || []).filter((e) => e.correct).length + (d.slipEvidenceCount || 0); // 核实证据已在核实时计入 quest，这里只补判断/破绽证据
    story.quest.stalled += (session.skepticalCount || 0) + (d.undercoverCount || 0);
    if (d.ending === "reported") story.quest.reports += 1;
    (d.caughtList || []).slice(0, 2).forEach((f) => {
      recordStoryMoment("flaw", "识破了" + f.label, "在「" + ep.title + "」这一拍，你没有顺着他的节奏走。", {
        id: "flaw-" + ep.id + "-" + f.label,
        stage: ep.stage,
        save: false,
      });
    });
    if (d.ending === "reported") {
      recordStoryMoment("report", "在「" + ep.title + "」打了 " + hotline(), "你把聊天、证据和核实结果一起交了出去。", {
        id: "report-" + ep.id,
        stage: ep.stage,
        save: false,
      });
    } else if (d.ending === "refused") {
      recordStoryMoment("refusal", "在「" + ep.title + "」停住了", "你没有继续转账，也没有把决定交给催促你的人。", {
        id: "refused-" + ep.id,
        stage: ep.stage,
        save: false,
      });
    } else if (d.ending === "scammed") {
      if (!(d.verificationCount || 0)) {
        recordStoryMoment("missed-verification", "「" + ep.title + "」没有先核实", "只要停下来打一次官方电话，这一步的说法就会对不上。", {
          id: "missed-verify-" + ep.id,
          stage: ep.stage,
          save: false,
        });
      }
      recordStoryMoment("turning", "「" + ep.title + "」被他带过去了", "不是突然上当，是前面的小步把这一步推到了面前。", {
        id: "scammed-" + ep.id,
        stage: ep.stage,
        save: false,
      });
    }
    saveStory(story);
    // 任务群打完定分叉变体：识破多了，骗子换招走客服退款；否则走投资群
    if (ep.id === "ep2") {
story.branchVariant = isClassicRun()
? (campaign.memory.exposed ? "refund" : "invest")
: (campaign.memory.exposed ? "wary" : "calm");
saveStory(story);
applyRunLine();
}
    journey.campaignEpisode = null;
    journey.campaignPrelude = null;
  }
  let reportContext = null;
  if (d.ending === "reported" && !$("screenChat").classList.contains("hidden")) {
    const ep = d.campaign ? d.campaign.episode : null;
    const finalBeat = !(d.campaign && d.campaign.next);
    const counts = d.campaign ? Object.assign({}, story.quest) : {
      flaws: d.caughtCount || 0,
      evidence: (d.evidenceResults || []).filter((e) => e.correct).length + (d.slipEvidenceCount || 0),
      verifications: d.verificationCount || 0,
      stalled: (session.skepticalCount || 0) + (d.undercoverCount || 0),
      reports: 1,
    };
    const lastUser = (session.log || []).slice().reverse().find((m) => m.role === "user");
    reportContext = {
      sessionForAi: session,
      persona: p,
      personaName: p.name,
      ep,
      finalBeat,
      userText: lastUser ? lastUser.text : "我打 " + hotline() + " 举报你",
      hotline: hotline(),
      proofPoints: proofPointsForReport(session, ep),
      counts,
      flawCount: counts.flaws || 0,
      evidenceCount: counts.evidence || 0,
      verificationCount: counts.verifications || 0,
      reportCount: counts.reports || 1,
      feedback: reportFeedbackFor(ep, finalBeat),
      history: (session.log || []).slice(-8).map((m) => (m.role === "user" ? "玩家：" : "骗子：") + m.text),
    };
    reportContext.progressPercent = reportProgressPercent(ep, counts, finalBeat);
  }
  const presentAfterSettlement = () => {
  // 连续流程：非收尾节拍不进结局屏，在当前聊天里衔接到下一拍
  // （新消息/订单/来电自然接上，停留几秒自动进，也可以点按钮马上进；
  // 回桌面则靠通知/任务卡回来）。只有收尾节拍和挑战局才进结局屏。
  if (d.campaign && d.campaign.next) {
    const next = d.campaign.next;
    if ($("screenChat").classList.contains("hidden")) {
      ensureFlowNotification();
      showHome();
    } else {
      queueFlowTransition(next);
    }
    return;
  }
  showEnding(d);
  };
  if (reportContext) {
    playReportClimax(reportContext)
      .then((ok) => { if (ok) presentAfterSettlement(); })
      .catch(() => { resetReportClimaxState(); presentAfterSettlement(); });
    return;
  }
  presentAfterSettlement();
}

// ---------- 第 24 轮：可分享结局结算 ----------
// 不是复盘打分：只讲这一局真实发生过什么，再对照真实案件。分享图在本机 canvas 生成。
const REAL_CASES = {
  chen: { name: "广西全州陈女士刷单返利案", loss: "被骗 2.3 万余元", detail: "先垫 500 返 198，再垫 932、4,598，最后被要求再垫 30,000。游戏里的任务群金额就来自这条链。" },
  sun: { name: "孙女士冒充客服退款案", loss: "被骗 14.8 万元", detail: "假客服以商品质量问题和三倍赔偿为由，把她带离官方渠道，最后诱导网贷转账。" },
  yu: { name: "于某投资群案", loss: "累计投入 347 万元", detail: "小额试投能赚钱、能提现，等大额投入后，账户余额再也提不出来。" },
  quyun: { name: "沈阳曲芸冒充公检法案", loss: "约 86 万元", detail: "假警察以涉嫌洗钱、保密调查和“安全账户”隔离她与家人，她四次转账约 86 万元。后来银行被判承担 70% 责任，家属获赔本息 62.17 万元。" },
  afen: { name: "杭州阿芬杀猪盘案", loss: "被骗 276 万元", detail: "交友网站结识自称有房有车开公司的男子，聊了 20 多天确立恋爱关系。先帮对方操作账号总赢钱，自己开户首次充值 3 万元持续盈利，一个多月陆续充值 200 余万元，账户显示本金加利润 400 多万元。最后充值 20 万元后账户清零，网站打不开，对方拉黑。" },
  jia: { name: "苏州贾女士冒充领导案", loss: "垫付 10 万元", detail: "假领导发来转账截图，声称系统延迟，让她先垫钱处理急事。" },
  flight: { name: "嘉兴李先生机票退改签案", loss: "被骗 4 万余元", detail: "假客服以航班取消、退改签补偿为由，诱导下载会议软件并开启屏幕共享。" },
  etc: { name: "十堰谢先生 ETC 短信案", loss: "被扣 8,899 元", detail: "一条 ETC 失效短信把他带到仿冒页面，填完信息后银行卡被扣款。" },
  credit: { name: "王某虚假征信案", loss: "被骗 25 万元", detail: "假客服以注销校园贷、修复征信为由，让他借贷后转入所谓安全账户。" },
  loan: { name: "樊某网络贷款案", loss: "被骗 13.7 万元", detail: "贷款还没到账，先被要求交保证金、刷流水和解冻费。" },
  courier: { name: "唐女士快递理赔案", loss: "半天被盗 16 万余元", detail: "假快递客服以包裹丢失理赔为由，诱导下载软件并远程操控手机。" },
  investCamp: { name: "李先生投资特训营案", loss: "被骗 82 万元", detail: "免费课程、名师带单和小额盈利之后，平台账户里的钱无法提现。" },
  yang: { name: "杨某冒充公检法案", loss: "向“安全账户”转 5 万元", detail: "假警察以涉嫌案件、资金清查为由，要求把钱转到所谓安全账户。" },
prize: { name: "虚假中奖套路", loss: "高发套路", detail: "先说中大奖，再以邮费、税费、保证金为由收费。真中奖不会先让你交钱领奖。" },
tax: { name: "冒充税务退税套路", loss: "高发套路", detail: "退税应通过个人所得税 App 或税务窗口核实，不会要求先交手续费或报验证码。" },
social: { name: "冒充社保套路", loss: "高发套路", detail: "社保卡不会电话注销或要求转账补缴，应打 12333 或到社保窗口核实。" },
school: { name: "冒充老师收费套路", loss: "高发套路", detail: "学校收费应通过官方渠道核实，陌生账号催交研学费、保险费要先问班主任本人。" },
game: { name: "游戏装备交易套路", loss: "高发套路", detail: "私下交易、保证金提现、定金卡单都是常见信号，应走平台担保交易。" },
hkStats: { name: "香港警务处 2025 年诈骗统计", loss: "43,212 宗 · 约 81 亿港元", detail: "2025 年香港诈骗案 43,212 宗，占整体罪案 48.5%，损失约 81 亿港元。拿不准就打防骗易 18222，或用防骗视伏 App 查号码；紧急报案 999。" },
hkRefund: { name: "香港假冒客服骗案（2025 年）", loss: "4,440 宗", detail: "假客服以赔偿、退款为由套取银行资料和一次性密码。退款只退原支付渠道，银行和平台不会索要一次性密码。" },
hkInvest: { name: "香港网上投资骗案（2025 年）", loss: "5,135 宗 · 35.8 亿港元", detail: "网上投资骗案 5,135 宗，损失 35.8 亿港元，平均每宗约 70 万港元。老师带单、内部消息、交保证金提现，都是同一条链。" },
hkRelative: { name: "香港「猜猜我是谁」骗案（2025 年）", loss: "升 58.1%", detail: "冒充亲友换新号码，以急事、保密为由借钱。亲友换号借钱，先打旧号码或当面核实。" },
};
function realCasesForEnding(d, storyDone) {
if (storyDone && isClassicRun()) {
return [REAL_CASES.chen, story.branchVariant === "refund" ? REAL_CASES.sun : REAL_CASES.yu, REAL_CASES.quyun];
}
if (storyDone) {
const line = runLineById(currentRun().lineId);
const ep3 = story.branchVariant === "wary" ? line.ep3Wary : line.ep3Calm;
const ids = [line.ep2 && line.ep2.personaId, ep3 && ep3.personaId, line.ep4 && line.ep4.personaId];
const map = {
rebate: REAL_CASES.chen, parttime: REAL_CASES.chen, prize: REAL_CASES.prize,
refund: REAL_CASES.sun, courier: REAL_CASES.courier, etc: REAL_CASES.etc,
invest: REAL_CASES.yu, pig: REAL_CASES.afen, dating: REAL_CASES.afen,
piglove: REAL_CASES.afen, piginvest: REAL_CASES.afen, pigservice: REAL_CASES.afen,
police: REAL_CASES.quyun, tax: REAL_CASES.tax, social: REAL_CASES.social,
boss: REAL_CASES.jia, leader: REAL_CASES.jia, child: REAL_CASES.jia,
flight: REAL_CASES.flight, credit: REAL_CASES.credit, loan: REAL_CASES.loan,
school: REAL_CASES.school, game: REAL_CASES.game,
hkrefund: REAL_CASES.hkRefund, hkinvest: REAL_CASES.hkInvest, hkrelative: REAL_CASES.hkRelative,
};
const cases = [];
ids.forEach((id) => { const c = map[id]; if (c && !cases.includes(c)) cases.push(c); });
if (line.id === "hk" && !cases.includes(REAL_CASES.hkStats)) cases.push(REAL_CASES.hkStats);
return cases.length ? cases : [REAL_CASES.chen];
}
  const map = {
    rebate: [REAL_CASES.chen], parttime: [REAL_CASES.chen],
    refund: [REAL_CASES.sun], courier: [REAL_CASES.courier],
    invest: [REAL_CASES.yu, REAL_CASES.investCamp], pig: [REAL_CASES.afen], dating: [REAL_CASES.afen],
    piglove: [REAL_CASES.afen], piginvest: [REAL_CASES.afen], pigservice: [REAL_CASES.afen],
    police: [REAL_CASES.quyun, REAL_CASES.yang], tax: [REAL_CASES.yang], social: [REAL_CASES.yang],
    boss: [REAL_CASES.jia], leader: [REAL_CASES.jia], child: [REAL_CASES.jia],
    flight: [REAL_CASES.flight], etc: [REAL_CASES.etc], credit: [REAL_CASES.credit], loan: [REAL_CASES.loan], prize: [REAL_CASES.prize], school: [REAL_CASES.school], game: [REAL_CASES.game],
    hkrefund: [REAL_CASES.hkRefund, REAL_CASES.hkStats], hkinvest: [REAL_CASES.hkInvest, REAL_CASES.hkStats],
    hkrelative: [REAL_CASES.hkRelative, REAL_CASES.hkStats],
  };
  return map[d.personaId] || [REAL_CASES.chen];
}
function endingCounts(d, storyDone) {
  if (storyDone) return Object.assign({}, story.quest);
  return {
    flaws: d.caughtCount || 0,
    evidence: (d.evidenceResults || []).filter((e) => e.correct).length + (d.slipEvidenceCount || 0),
    verifications: d.verificationCount || 0,
    stalled: ((session && session.skepticalCount) || 0) + (d.undercoverCount || 0),
    reports: d.ending === "reported" ? 1 : 0,
  };
}
function selectEndingMoments(d, storyDone, result) {
  if (!storyDone) {
    const moments = [];
    (d.verificationFacts || []).slice(-2).forEach((fact) => moments.push({ kind: "verification", title: "主动核实了一次", text: fact && typeof fact === "object" ? fact.fact : fact }));
    (d.caughtList || []).slice(0, 2).forEach((f) => moments.push({ kind: "flaw", title: "识破了" + f.label, text: "你没有顺着他的节奏往下走。" }));
    if (d.ending === "reported") moments.push({ kind: "report", title: "打了 " + hotline(), text: "你把聊天和证据一起交了出去。" });
    else if (d.ending === "scammed") moments.push({ kind: "turning", title: "钱转出去了", text: "回头看，真正危险的不是最后一下，是前面每一步都只多要一点。" });
    else moments.push({ kind: "refusal", title: "停住了", text: "你没有继续转账，也没有把决定交给催促你的人。" });
    return moments.slice(0, 5);
  }
  const all = (story.moments || []).slice();
  const byId = new Map(all.map((m, i) => [m.id, Object.assign({ _index: i }, m)]));
  const picked = [];
  const pick = (m) => { if (m && !picked.some((x) => x.id === m.id)) picked.push(byId.get(m.id) || m); };
  if (result === "lost") {
    pick(all.find((m) => m.id === "gate-completed"));
    pick(all.find((m) => m.id === "join-ep1"));
    pick(all.filter((m) => m.kind === "gain")[0]);
    const payments = all.filter((m) => m.kind === "payment");
    pick(payments[0]);
    pick(payments.slice().sort((a, b) => {
      const amount = (m) => Number(String(m.title).replace(/[^\d]/g, "")) || 0;
      return amount(b) - amount(a);
    })[0]);
    pick(all.filter((m) => m.kind === "missed-verification").slice(-1)[0]);
    pick(all.filter((m) => m.kind === "turning").slice(-1)[0]);
  } else {
    pick(all.find((m) => m.id === "gate-quit"));
    all.filter((m) => ["verification", "slip", "evidence"].includes(m.kind)).slice(-3).forEach(pick);
    all.filter((m) => ["flaw", "refusal"].includes(m.kind)).slice(-2).forEach(pick);
    pick(all.filter((m) => m.kind === "report").slice(-1)[0]);
  }
  let moments = picked.sort((a, b) => (a._index || 0) - (b._index || 0));
  if (moments.length > 5) {
    const mustKeep = result === "lost"
      ? moments.filter((m) => m.kind === "turning").slice(-1)[0]
      : moments.filter((m) => m.kind === "report").slice(-1)[0];
    moments = moments.slice(0, 5);
    if (mustKeep && !moments.some((m) => m.id === mustKeep.id)) {
      moments[moments.length - 1] = mustKeep;
      moments.sort((a, b) => (a._index || 0) - (b._index || 0));
    }
  }
  if (!moments.length) {
    moments = (story.verificationFacts || []).slice(-2).map((fact) => ({ kind: "verification", title: "主动核实了一次", text: fact && typeof fact === "object" ? fact.fact : fact }));
  }
  if (!moments.length && result === "incomplete") {
    moments = [{ kind: "refusal", title: "钱保住了", text: "你停住了，但还没有把线索交给 " + hotline() + "。" }];
  }
  if (!moments.length && result === "lost") {
    moments = [{ kind: "turning", title: "钱一步步转出去了", text: "小额返利先建立信任，后面的每一单都借着前面的沉没成本开口。" }];
  }
  return moments;
}
function buildEndingSummary(d) {
  const storyDone = !!(d.campaign && d.campaign.done);
  const quest = storyDone ? questResult() : null;
  const result = storyDone ? quest : d.ending === "reported" ? "won" : d.ending === "scammed" ? "lost" : "incomplete";
  const counts = endingCounts(d, storyDone);
  const walletBalance = d.walletBalance;
  const walletDelta = storyDone ? walletBalance - 12800 : (d.moneyDelta || 0);
  const copy = result === "won"
    ? { icon: "🛡", title: "他栽了。", subtitle: storyDone ? "你没只躲开这一次，你把整条线索交给了 " + hotline() + "。" : "你把这一局的线索交给了 " + hotline() + "。", kicker: storyDone ? "呃唔到我 · 主线完成" : "呃唔到我 · 挑战结算" }
    : result === "lost"
      ? { icon: "💸", title: "钱转出去了。", subtitle: "不是突然上当，是每一步都只比上一步多要一点。", kicker: "呃唔到我 · 本局结算" }
      : { icon: "⏸", title: "钱保住了，他还没栽。", subtitle: "你停住了，但举报这一下还没落下。", kicker: storyDone ? "呃唔到我 · 主线差一步" : "呃唔到我 · 挑战结算" };
  const moments = selectEndingMoments(d, storyDone, result);
  const cases = realCasesForEnding(d, storyDone);
  const netText = walletDelta < 0
    ? "这一局钱包少了 " + fmtMoney(-walletDelta) + "。"
    : walletDelta > 0
      ? "这一局钱包多了 " + fmtMoney(walletDelta) + "（小额返利和举报奖励都是诱饵/模拟，别当真）。"
      : "这一局钱包没有变化。";
  const storyText = result === "won"
    ? (storyDone ? "主线完成：反过来，让骗子栽了。" + hotline() + " 已受理，涉案账户已冻结。" : "这一局反过来了：" + hotline() + " 已受理，涉案账户已冻结。")
    : result === "lost"
      ? (isPigRun()
        ? "感情是这样一步步把人带进去的：每天早安晚安，先陪伴再谈钱；小额提现真的到账，信任就有了凭据；加码时质疑一句，就被“你不信任我”压回去；提现被卡时，沉没成本和感情一起替骗子说话。等恋人失联、客服连环收费时，钱已经出去了。"
        : "这条链最危险的地方，是每一步看起来都能解释：返利到账、任务卡单、提现解冻、配合调查。等金额变大时，沉没成本已经替骗子说话了。")
      : "没被骗已经很难，但只停住还不够：把聊天、号码和转账记录交给 " + hotline() + "，才可能拦住下一个人。";
  return {
d, storyDone, result, counts, walletBalance, walletDelta,
run: currentRun(), lineName: runLineById(currentRun().lineId).name,
    icon: copy.icon, title: copy.title, subtitle: copy.subtitle, kicker: copy.kicker,
    moments, cases, netText, storyText,
    momentsTitle: result === "lost" ? "事情是这样变大的" : "你抓到的关键时刻",
  };
}
function showEnding(d) {
lastEndingPersonaId = d.personaId;
const summary = buildEndingSummary(d);
if (summary.storyDone) recordReplayProfile(summary.result);
  lastEndingSummary = summary;
  const wrap = $("endingWrap");
  wrap.className = "ending-wrap result-" + summary.result;
  $("endingKicker").textContent = summary.kicker;
  $("endingIcon").textContent = summary.icon;
  $("endingTitle").textContent = summary.title;
  $("endingSubtitle").textContent = summary.subtitle;
  $("endingWallet").textContent = fmtMoney(summary.walletBalance);
  $("endingWalletDelta").textContent = summary.walletDelta === 0
    ? "本局无变化"
    : (summary.walletDelta > 0 ? "+" : "−") + fmtMoney(Math.abs(summary.walletDelta)).replace("¥", "¥");
  $("endingMoney").textContent = summary.netText + (d.moneyNote ? " " + d.moneyNote : "");
  const stats = [
    ["破绽", summary.counts.flaws || 0],
    ["证据", summary.counts.evidence || 0],
    ["核实", summary.counts.verifications || 0],
    ["拖住", summary.counts.stalled || 0],
    ["举报", (summary.counts.reports || 0) + " 次"],
  ];
  const statsEl = $("endingStats");
  statsEl.innerHTML = "";
  stats.forEach(([label, value]) => {
    const item = el("div", "ending-stat");
    item.appendChild(el("strong", "", String(value)));
    item.appendChild(el("span", "", label));
    statsEl.appendChild(item);
  });
  $("endingMomentsTitle").textContent = summary.momentsTitle;
  const momentsEl = $("endingMoments");
  momentsEl.innerHTML = "";
  summary.moments.forEach((m) => {
    const li = el("li", "ending-moment kind-" + m.kind);
    li.appendChild(el("strong", "", m.title));
    li.appendChild(el("span", "", m.text));
    momentsEl.appendChild(li);
  });
  $("endingStory").textContent = summary.storyText;
  const ctaTitle = $("endingCtaTitle");
  const ctaSub = $("endingCtaSub");
  if (ctaTitle) ctaTitle.textContent = "拿不准，就打 " + hotline() + "。";
  if (ctaSub) ctaSub.textContent = isHkRun()
    ? "先停下，再核实。已经转账的，立刻联络银行并报警，紧急情况打 999，保留聊天与转账记录。"
    : "先停下，再核实。已经转账的，立刻打 110，并保留聊天与转账记录。";
  const casesEl = $("endingCases");
  casesEl.innerHTML = "";
  summary.cases.forEach((c) => {
    const card = el("article", "ending-case");
    const head = el("div", "ending-case-head");
    head.appendChild(el("strong", "", c.name));
    head.appendChild(el("span", "", c.loss));
    card.appendChild(head);
    card.appendChild(el("p", "", c.detail));
    casesEl.appendChild(card);
  });
  $("endingAgainBtn").classList.toggle("hidden", !summary.storyDone);
  $("endingSharePreview").classList.add("hidden");
  $("endingShareImg").removeAttribute("src");
  $("endingShareNote").classList.add("hidden");
  $("endingShareNote").textContent = "";
  $("challengeNote").classList.add("hidden");
  showScreen("screenEnding");
  playSound(summary.result === "won" ? "win" : summary.result === "lost" ? "lose" : "popupGood");
  const ending = $("screenEnding");
  if (ending) ending.scrollTop = 0;
  if (wrap) wrap.scrollTop = 0;
}
function endingShareText(summary) {
  const q = summary.counts;
  const moment = summary.moments[0] ? "\n关键时刻：" + summary.moments[0].title + "。" : "";
  const realCase = summary.cases[0] ? "\n真实原型：" + summary.cases[0].name + "，" + summary.cases[0].loss + "。" : "";
  return "我在《呃唔到我》里" + (summary.result === "won" ? "把骗子举报了，他栽了" : summary.result === "lost" ? "走完了整条骗局链" : "保住了钱，但还没举报")
    + "。钱包 " + fmtMoney(summary.walletBalance)
    + "，破绽 " + (q.flaws || 0) + "、证据 " + (q.evidence || 0) + "、核实 " + (q.verifications || 0)
    + "、拖住 " + (q.stalled || 0) + "、举报 " + (q.reports || 0) + " 次。"
    + moment + realCase
+ (summary.storyDone ? "\n同一局挑战（" + summary.lineName + "）：" + challengeUrlForRun(summary.run) : "")
+ "\n拿不准，就打 " + hotline() + "。\nhttps://yuxuan-fan.github.io/fangpian/";
}
function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const chars = Array.from(String(text || ""));
  let line = "", lines = 0;
  for (const ch of chars) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      line = ch;
      if (maxLines && lines >= maxLines) return y + lines * lineHeight;
    } else line += ch;
  }
  if (line && (!maxLines || lines < maxLines)) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines++;
  }
  return y + lines * lineHeight;
}
function drawEndingShareImage(summary) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  if (summary.result === "lost") { grad.addColorStop(0, "#450a0a"); grad.addColorStop(.55, "#7f1d1d"); grad.addColorStop(1, "#111827"); }
  else if (summary.result === "won") { grad.addColorStop(0, "#052e2b"); grad.addColorStop(.55, "#065f46"); grad.addColorStop(1, "#111827"); }
  else { grad.addColorStop(0, "#1e1b4b"); grad.addColorStop(.55, "#3730a3"); grad.addColorStop(1, "#111827"); }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = "rgba(255,255,255,.08)";
  ctx.beginPath(); ctx.arc(930, 120, 260, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(80, 1240, 300, 0, Math.PI * 2); ctx.fill();
  // 品牌盾牌（与 logo 同形：金盾 + 深底 + 星）
  const shield = (x, y, w) => {
    const h = w * 1.08;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w * 0.86, y + h * 0.14);
    ctx.lineTo(x + w * 0.86, y + h * 0.48);
    ctx.quadraticCurveTo(x + w * 0.86, y + h * 0.84, x + w / 2, y + h);
    ctx.quadraticCurveTo(x + w * 0.14, y + h * 0.84, x + w * 0.14, y + h * 0.48);
    ctx.lineTo(x + w * 0.14, y + h * 0.14);
    ctx.closePath();
  };
  ctx.fillStyle = "#f59e0b";
  shield(64, 46, 76); ctx.fill();
  ctx.fillStyle = "#111827";
  shield(76, 58, 52); ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  const cx = 102, cy = 96, R = 17, r = 7;
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? R : r;
    const ang = -Math.PI / 2 + i * Math.PI / 5;
    const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "850 44px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText("呃唔到我", 168, 96);
  ctx.fillStyle = "rgba(255,255,255,.66)";
  ctx.font = "500 28px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(summary.kicker, 168, 140);
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath(); ctx.roundRect(72, 162, 56, 7, 4); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "800 92px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  let y = wrapCanvasText(ctx, summary.title, 72, 270, 920, 108, 2);
  ctx.fillStyle = "rgba(255,255,255,.82)";
  ctx.font = "500 36px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  y = wrapCanvasText(ctx, summary.subtitle, 72, y + 28, 920, 52, 2);
  y += 42;
  ctx.fillStyle = "rgba(255,255,255,.12)";
  ctx.beginPath(); ctx.roundRect(72, y, 936, 190, 36); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.72)";
  ctx.font = "500 30px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText("钱包余额", 112, y + 58);
  ctx.fillStyle = "#fff";
  ctx.font = "800 76px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(fmtMoney(summary.walletBalance), 112, y + 145);
  ctx.fillStyle = summary.walletDelta < 0 ? "#fca5a5" : "#86efac";
  ctx.font = "700 34px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText((summary.walletDelta > 0 ? "+" : summary.walletDelta < 0 ? "−" : "") + fmtMoney(Math.abs(summary.walletDelta)), 760, y + 145);
  y += 238;
  const q = summary.counts;
  const stats = [["破绽", q.flaws || 0], ["证据", q.evidence || 0], ["核实", q.verifications || 0], ["拖住", q.stalled || 0], ["举报", (q.reports || 0) + "次"]];
  stats.forEach(([label, value], i) => {
    const x = 72 + i * 192;
    ctx.fillStyle = "rgba(255,255,255,.10)";
    ctx.beginPath(); ctx.roundRect(x, y, 168, 132, 28); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "800 48px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText(String(value), x + 28, y + 62);
    ctx.fillStyle = "rgba(255,255,255,.72)";
    ctx.font = "500 28px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText(label, x + 28, y + 105);
  });
  y += 190;
  ctx.fillStyle = "#fbbf24";
  ctx.font = "700 32px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText(summary.momentsTitle, 72, y);
  y += 54;
  ctx.fillStyle = "rgba(255,255,255,.88)";
  ctx.font = "500 32px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  summary.moments.slice(0, 3).forEach((m) => {
    y = wrapCanvasText(ctx, "• " + m.title, 72, y, 920, 46, 1) + 8;
  });
  if (summary.cases[0]) {
    y += 26;
    ctx.fillStyle = "rgba(255,255,255,.68)";
    ctx.font = "500 30px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
    y = wrapCanvasText(ctx, "真实原型：" + summary.cases[0].name + "，" + summary.cases[0].loss + "。", 72, y, 920, 44, 2);
  }
  if (y < 1140) {
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.font = "600 28px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText("呃唔到我 · 反过来，让骗子栽了", 72, 1206);
  }
  ctx.fillStyle = "#fff";
  ctx.font = "800 52px -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText("拿不准，就打 " + hotline() + "。", 72, 1268);
  return canvas;
}
function generateEndingShareImage() {
  if (!lastEndingSummary) return;
  const note = $("endingShareNote");
  try {
    const canvas = drawEndingShareImage(lastEndingSummary);
    const url = canvas.toDataURL("image/png");
    $("endingShareImg").src = url;
    $("endingSharePreview").classList.remove("hidden");
    const a = document.createElement("a");
    a.href = url;
    a.download = "呃唔到我-战绩.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    note.textContent = "分享图已在本机生成并下载。没有上传任何游玩数据。";
    note.classList.remove("hidden");
    $("endingSharePreview").scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (e) {
    note.textContent = "分享图生成失败，可以改用复制战绩文案。";
    note.classList.remove("hidden");
  }
}
async function copyEndingShareText() {
  if (!lastEndingSummary) return;
  const text = endingShareText(lastEndingSummary);
  const note = $("endingShareNote");
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
    else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    note.textContent = "战绩文案已复制。";
  } catch (e) {
    note.textContent = text;
  }
  note.classList.remove("hidden");
}
function restartStory() {
  clearTimers();
  cancelFlowTransition();
  stopRingtone();
  reportClimaxToken++;
  reportClimaxActive = false;
  reportSkipRequested = false;
  reportSkipResolve = null;
  aiWaiting = false;
  setInputDisabled(false);
  hideReportQuestToast();
  lastEndingSummary = null;
  lastEndingPersonaId = null;
  const sharePreview = $("endingSharePreview");
  if (sharePreview) sharePreview.classList.add("hidden");
  const shareImg = $("endingShareImg");
  if (shareImg) shareImg.removeAttribute("src");
  session = null;
  journey.campaignEpisode = null;
  journey.campaignPrelude = null;
  notifications = [];
  pendingVerificationResponse = null;
  hideVerificationBanner();
  if (flowDone() || story.beats.length) recordReplayProfile(questResult());
const nextRun = nextRunSpec();
story = freshStory(nextRun);
saveStory(story);
campaign = { started: false, episodeIndex: 0, completed: [], memory: { exposed: false, scammed: 0, reported: 0 } };
saveCampaign(campaign);
journey.challengeVariant = null;
applyRunLine();
  resetWallet();
  disclosureShown = false;
  introBeatOpened = false; // “再打一次”才重置开场小场景对话
  introBeatAsked = false;
  introBeatPhase = "opening";
  beatAskFn = null;
  introPendingTexts = [];
  introLastMemoryCallback = null;
  introBeatRunToken++; // 让挂起的开场定时器失效
  drillRunToken++; // 让挂起的 AI 首句失效
  clearDrillSnapshot(); // 再打一次：旧局快照清掉
  clearIntroBeatSnapshot();
  drillUiLog = [];
  document.body.classList.add("gate-mode");
  openGateReg();
}

// 第 37 轮：挑战链接参数白名单。链接是别人发给你的，参数一律不信任：
// 种子只允许字母数字与 ._-（游戏自己生成的种子就是这个字符集），
// 局数/阶段钳制范围，金额倍率钳制 0.5–2，线路/难度/人设走既有白名单
// （runLineById / normalizeDifficulty / getPersona），非法值安全回退经典线。
function safeSeed(v, fallback) {
  const s = String(v || "");
  return /^[A-Za-z0-9._-]{1,80}$/.test(s) ? s : (fallback || "classic-1");
}
function safeInt(v, min, max, fallback) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? clamp(n, min, max) : fallback;
}
function safeScale(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? clamp(n, 0.5, 2) : 1;
}
function challengeUrlForRun(run) {
const r = run || currentRun();
const params = new URLSearchParams({
challenge: "run",
line: r.lineId,
seed: r.seed,
diff: r.difficulty,
run: String(r.number || 1),
});
return location.href.split("#")[0] + "#" + params.toString();
}
function shareChallenge() {
let url = null;
let noteText = "挑战链接已复制，发给朋友让他也打这一局！";
if (lastEndingSummary && lastEndingSummary.storyDone) {
url = challengeUrlForRun(lastEndingSummary.run);
noteText = "挑战链接已复制：朋友打开是同一条骗术线、同一局种子，比谁识破得快、保住钱。";
} else if (lastEndingPersonaId) {
const spec = session && session.persona ? variantSpecFromPersona(session.persona) : journey.challengeVariant;
if (spec && spec.seed) {
const params = new URLSearchParams({ challenge: lastEndingPersonaId, seed: spec.seed, diff: spec.difficulty || "standard", stage: String(spec.stage || 0), scale: String(spec.amountScale || 1) });
url = location.href.split("#")[0] + "#" + params.toString();
} else {
url = location.href.split("#")[0] + "#challenge=" + lastEndingPersonaId;
}
}
if (!url) return;
const done = () => {
const el = $("challengeNote");
if (el) { el.textContent = noteText; el.classList.remove("hidden"); }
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
} finally {
done();
}
}
function startChallengeDrill(id, variantSpec) {
startScenarioById(id, variantSpec);
}
function startChallengeRun(params) {
const line = runLineById(params.get("line") || "classic");
const seed = safeSeed(params.get("seed"));
const run = {
number: safeInt(params.get("run"), 1, 999, 1),
seed,
lineId: line.id,
difficulty: normalizeDifficulty(params.get("diff")),
challenge: true,
startedAt: Date.now(),
};
clearTimers();
cancelFlowTransition();
stopRingtone();
session = null;
journey.campaignEpisode = null;
journey.campaignPrelude = null;
journey.challengeVariant = null;
notifications = [];
pendingVerificationResponse = null;
story = freshStory(run);
story.gateDone = true;
story.gateOutcome = "quit";
story.gateStep = 1;
saveStory(story);
campaign = { started: true, episodeIndex: 0, completed: [], memory: { exposed: false, scammed: 0, reported: 0 } };
saveCampaign(campaign);
resetWallet();
disclosureShown = true;
introBeatOpened = false;
introBeatAsked = false;
introBeatPhase = "opening";
beatAskFn = null;
introPendingTexts = [];
clearDrillSnapshot();
clearIntroBeatSnapshot();
drillUiLog = [];
applyRunLine();
document.body.classList.remove("gate-mode");
ensureFlowNotification();
showLock();
}

// ---------- 设置页 ----------
function openSheet() {
  renderAiSettings();
  syncSoundToggle();
  $("sheetOverlay").classList.remove("hidden");
}
function closeSheet() {
  $("sheetOverlay").classList.add("hidden");
}


// ---------- 绑定 ----------
// 第 14 轮：先绑事件、再跑初始化。之前是先跑初始化再绑事件，初始化哪一步抛错，
// 后面所有按钮都没挂上，整页点不动。改成：事件绑定走安全版 on()/onAll()
// （单个失败不影响其他），初始化每步包 try/catch，分支失败也兜底进桌面。
document.addEventListener("DOMContentLoaded", () => {
  bindAllEvents();
  try { const l = $("appLogo"); if (l) l.innerHTML = SHIELD_SVG; } catch (e) {}
  try { const l = $("gateLogo"); if (l) l.innerHTML = SHIELD_SVG; } catch (e) {}
  try { const l = $("brandLogo"); if (l) l.innerHTML = SHIELD_SVG; } catch (e) {}
  try { syncSoundToggle(); } catch (e) {}
  try { tickClock(); setInterval(tickClock, 30000); } catch (e) {}
  try { clearLegacyAiKeys(); } catch (e) {}
  try { renderAiSettings(); } catch (e) {}
  try { applyEp3Variant(); } catch (e) {}

  // 考考朋友：#challenge=run&line=...&seed=...&diff=... 是同一局整线挑战；
// 旧版 #challenge=<personaId> 仍可直接打单个人设，带 seed 时同种子复现。
let pendingChallenge = null;
let pendingChallengeRun = null;
try {
const hash = (location.hash || "").replace(/^#/, "");
const params = new URLSearchParams(hash);
if (params.get("challenge") === "run" && params.get("seed")) {
pendingChallengeRun = params;
} else if (params.get("challenge") && getPersona(params.get("challenge"))) {
pendingChallenge = {
id: params.get("challenge"),
variant: params.get("seed") ? {
seed: safeSeed(params.get("seed")),
difficulty: normalizeDifficulty(params.get("diff")),
stage: safeInt(params.get("stage"), 0, 10, 0),
amountScale: safeScale(params.get("scale")),
lineId: runLineById(params.get("line")).id,
} : null,
};
}
} catch (e) {}
try {
if (pendingChallengeRun) {
startChallengeRun(pendingChallengeRun);
} else if (pendingChallenge) {
document.body.classList.remove("gate-mode");
showHome();
startChallengeDrill(pendingChallenge.id, pendingChallenge.variant);
} else if (story.gateDone) {
document.body.classList.remove("gate-mode");
applyRunLine();
ensureFlowNotification();
showLock();
} else {
document.body.classList.add("gate-mode");
applyRunLine();
openGateReg();
}
} catch (e) {
    // 入口分支失败也别让页面卡死：至少把手机桌面露出来，保证能点。
    try { document.body.classList.remove("gate-mode"); showHome(); } catch (e2) {}
  }
});

// 集中绑定所有点击/输入事件（安全版：单个失败不拖垮其他）。
function bindAllEvents() {
  // 声明弹窗：点按钮或点背景都能关，不怕弹窗卡住整页。
  on("popupBtn", "click", closeDisclosureAndEnter);
  on("popupOverlay", "click", (e) => {
    if (e.target === $("popupOverlay")) closeDisclosureAndEnter();
  });
  // 阶段 A：桌面 App 入口
  onAll("#homeApps .home-app", "click", (e) => {
    const b = e.currentTarget;
    const app = b.dataset.app;
    if (app === "wechat") openWechat();
    else if (app === "sms") openSms();
    else if (app === "phone") openPhoneApp();
    else if (app === "taobao") openTaobaoApp();
    else if (app === "bank") openBank();
    else if (app === "settings") openSheet();
  });
  // 锁屏：只允许滑动/拖动解锁，点按不解锁（第 15 轮：fan 要真正的滑动解锁）
  try { bindLockGestures(); } catch (e) {}
  on("endingChallengeBtn", "click", shareChallenge);
  onAll(".app-back", "click", showHome);
  on("wechatChatBack", "click", renderWechatList);
  onAll(".wechat-tab", "click", (e) => setWechatTab(e.currentTarget.dataset.tab));
  on("momentsEntry", "click", renderMoments);
  on("momentsBack", "click", () => setWechatTab(momentsFrom || "discover"));
  on("mePayRow", "click", openBank);
  on("meMomentsRow", "click", renderMoments);
  on("meSettingsRow", "click", openSheet);
  on("smsDetailBack", "click", renderSmsList);
  on("homeQuest", "click", () => { if (story.gateDone && !flowDone()) resumeFlow(); }); // 点任务卡回到当前节拍
  on("walletResetBtn", "click", () => {
    if (confirm("确定要重置钱包吗？余额会恢复到 " + fmtMoney(12800) + "，交易记录会清空。")) {
      resetWallet();
      renderBank();
      alert("钱包已重置：" + fmtMoney(12800) + "。");
    }
  });
  on("callAnswerBtn", "click", answerCall);
  on("callDeclineBtn", "click", declineCall);
  on("orderBackBtn", "click", () => {
    if (journey.orderFromTaobao) { journey.orderFromTaobao = false; openTaobaoApp(); }
    else showHome();
  });
  on("orderContactBtn", "click", () => {
    const ep = currentFlowEpisode();
    if (ep && currentPersona && ep.personaId === currentPersona.id && !journey.campaignEpisode) prepareFlowStage(ep);
    startChatDrill(currentPersona);
  });
  on("orderDetailBtn", "click", () => $("orderDetailSheet").classList.remove("hidden"));
  on("orderDetailClose", "click", () => $("orderDetailSheet").classList.add("hidden"));
  on("chatBackBtn", "click", chatBack); // 顶栏返回：回桌面，不结束当前节拍
  on("sendBtn", "click", onFreeText);
  on("freeInput", "keydown", (e) => { if (e.key === "Enter") onFreeText(); });
  on("freeInput", "input", () => setInputDisabled(aiWaiting));
  on("wechatSendBtn", "click", sendWechatMessage);
  on("wechatFreeInput", "keydown", (e) => { if (e.key === "Enter") sendWechatMessage(); });
  on("wechatFreeInput", "input", updateWechatSendState);
  on("phoneDialDeleteBtn", "click", () => { dialNumber = dialNumber.slice(0, -1); updateDialer(); });
  on("phoneDialCallBtn", "click", () => { if (dialNumber.length >= 3) startVerificationCall({ type: "call", number: dialNumber }); });
  on("verifyCallHangupBtn", "click", () => endVerifyCall(false));
  on("verifyCallReturnBtn", "click", returnFromVerification);
  on("phoneNotifBanner", "click", returnFromVerification);
  on("taobaoSearchBtn", "click", checkTaobaoVerification);
  on("taobaoSearchInput", "keydown", (e) => { if (e.key === "Enter") checkTaobaoVerification(); });
  on("orderVerifyBtn", "click", () => {
    openTaobaoApp();
    checkTaobaoVerification();
  });
  on("endingHomeBtn", "click", showHome);
  on("endingAgainBtn", "click", restartStory);
  on("endingShareBtn", "click", generateEndingShareImage);
  on("endingCopyBtn", "click", copyEndingShareText);
  on("sheetClose", "click", closeSheet);
  on("sheetOverlay", "click", (e) => { if (e.target === $("sheetOverlay")) closeSheet(); });
  on("aiToggle", "change", (e) => {
    try { localStorage.setItem(AI_ENABLED_KEY, e.target.checked ? "1" : "0"); } catch (err) {}
    renderAiSettings();
  });
  on("soundToggle", "click", () => setSoundMuted(!soundMuted));
  on("soundToggleSwitch", "change", (e) => setSoundMuted(!e.target.checked));
}

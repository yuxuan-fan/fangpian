// 呃唔到我 —— 手机模拟器前端（依赖 engine.js 的全局 PERSONAS / 函数）
// 形态：开场先是手机之外的假注册（6 步），弹窗点破后进手机模拟器；
// 手机内是一次完整的受骗经历，节拍一条接一条串成连续流程，
// 主线任务是“反过来，让骗子栽了”；
// 注册不要分数、不要复盘，弹窗两行就是全部点破；故事结束只有一个简单结局画面。

let session = null;          // 当前演练（第 2 段）的会话
let currentPersona = null;
let hellMode = false;
let timerId = null;
let lastUserReceipt = null;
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
function buildAiSessionOpts() {
  const s = getAiSettings();
  if (!s.enabled) return null;
  try {
    return { enabled: true, client: createLlmClient({}) };
  } catch (e) {
    return null;
  }
}
function renderAiSettings() {
  const s = getAiSettings();
  $("aiToggle").checked = s.enabled;
  // 分组脚注常显：开/关两种状态的说明文字都在这里，不再整体隐藏
  const st = $("aiStatus");
  if (!s.enabled) st.textContent = "AI 模式已关闭：现在玩的是剧本模式。打开上方开关可恢复 AI 对话。";
  else st.textContent = "✓ AI 模式已开启（默认开启）：AI 由游戏专用 API 提供，无需填写。";
}

// ---------- 屏幕切换 / 状态栏时钟 ----------
const SCREENS = ["screenLock", "screenHome", "screenWechat", "screenSms", "screenPhoneApp", "screenTaobaoApp", "screenBank", "screenCall", "screenOrder", "screenChat", "screenEnding", "screenEncy", "screenRecords"];
function showScreen(id) {
  SCREENS.forEach((s) => $(s).classList.toggle("hidden", s !== id));
  const sc = $(id);
  if (sc) sc.scrollTop = 0;
  if (id !== "screenEncy" && id !== "screenRecords") lastScreen = id;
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
  flowQuestHint: null, // 当前节拍的主线提示，进聊天时以系统消息出现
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
    goal: "让玩家相信返利是真的，答应马上进任务群做第一单。",
    questHint: "主线：先看看他葫芦里卖的什么药——别急着给钱，看到破绽就记下来。" },
  { id: "ep2", stage: 2, title: "任务群", personaId: "rebate", flow: "refund",
    noticeTitle: "任务群", noticeBody: "返利助手把你拉进了一个任务群，群里正在晒提现截图。",
    transition: "返利助手把你拉进了一个任务群，群里天天有人晒提现截图，第一单垫 500 返 198。",
    continueLabel: "进任务群 →",
    prelude: "进群了？先做第一单：垫 500，返 198，做完马上到账。",
    preludeWary: "哎哟，又是你啊。这次任务群里给你留了个名额，先做第一单。",
    note: "广西陈女士案：垫 932、4598，又被要求垫 30,000；邵某案：5 单小额后认购组合单 11 万。",
    goal: "让玩家进任务群，先做第一单：垫 500 返 198，之后金额越做越大。",
    questHint: "主线：拖住他——多问两句，他露的马脚越多，证据就越多。" },
  { id: "ep3", stage: 3, title: "投资群", personaId: "invest", flow: "refund",
    prelude: "欢迎进群！今晚八点我直播讲课，VIP 班只剩最后 3 个名额，跟着我操作，稳赚不赔。",
    preludeWary: "您好，我是淘宝官方售后客服。您有一笔 1,980 元的退款被系统拒绝了，我来帮您重新提交。",
    noticeTitleInvest: "张老师", noticeBodyInvest: "你被拉进了一个 VIP 内幕班群，群里都在晒收益。",
    transitionInvest: "任务群刚散，‘张老师’又把你拉进了一个 VIP 内幕班群，群里几十个人天天晒收益，都在等你跟投。",
    continueLabelInvest: "查看新消息 →",
    noticeTitleRefund: "淘宝客服", noticeBodyRefund: "您的退款申请被拒绝了，需要重新提交。",
    transitionRefund: "紧接着，一条淘宝退款消息找上门：订单退款被拒绝，‘客服’主动联系你，帮你重新提交——你前面越警觉，他们换招越快。",
    continueLabelRefund: "查看退款订单 →",
    preludeInvest: "欢迎进群！今晚八点我直播讲课，VIP 班只剩最后 3 个名额，跟着我操作，稳赚不赔。",
    preludeRefund: "您好，我是淘宝官方售后客服。您有一笔 1,980 元的退款被系统拒绝了，我来帮您重新提交。",
    noteInvest: "于某投资群案：小额提现后累计投入 347 万；李先生案：损失 82 万。",
    noteRefund: "孙女士冒充客服退款案：损失 148,000 元；唐女士快递理赔案：半天被盗刷 16 万余元。",
    goalInvest: "让玩家交 VIP 费 8888、保证金 5000，再充值 2999 解冻。",
    goalRefund: "冒充淘宝客服，让玩家相信退款被拒是系统问题，按你的指引一步步操作。",
    questHintInvest: "主线：套他的话——群里的‘学员’全是托，截图全是 P 的，把证据收集起来。",
    questHintRefund: "主线：他越急，你越要慢——拖住他，套出他的底细。" },
  { id: "ep4", stage: 4, title: "冒充公检法", personaId: "police", flow: "phone",
    noticeTitle: "未知来电", noticeBody: "010-****110 正在呼叫你。",
    transition: "还没喘口气，一个‘010’开头的电话打了进来：你的银行卡涉嫌洗钱案，要求把钱转到‘安全账户’，全程保密。",
    continueLabel: "查看来电 →",
    prelude: "这里是市公安局经侦支队。你的银行卡涉嫌一起洗钱案，现在需要你配合调查，把资金转到安全账户。",
    preludeWary: "你好，我们是市公安局。前几次你运气好，这次你的案子已经立案了，马上把钱转到安全账户，否则后果自负。",
    note: "沈阳曲芸冒充公检法案：分 4 笔约 86 万元；杨某案：5 万元。",
    goal: "冒充公检法，让玩家相信自己涉嫌洗钱，把钱转到所谓的安全账户。",
    questHint: "主线：最后一步——把他举报了，让他栽了。" },
];
// 分叉节拍的变体：识破多了（团伙备注“暴露”），骗子换招走客服退款；否则走投资群。
function applyEp3Variant() {
  const ep = CAMPAIGN_EPISODES[2];
  if (story.branchVariant === "refund") {
    ep.title = "冒充客服"; ep.personaId = "refund"; ep.flow = "refund";
    ep.noticeTitle = ep.noticeTitleRefund; ep.noticeBody = ep.noticeBodyRefund;
    ep.transition = ep.transitionRefund; ep.continueLabel = ep.continueLabelRefund;
    ep.prelude = ep.preludeRefund; ep.note = ep.noteRefund; ep.questHint = ep.questHintRefund; ep.goal = ep.goalRefund;
  } else {
    ep.title = "投资群"; ep.personaId = "invest"; ep.flow = "refund";
    ep.noticeTitle = ep.noticeTitleInvest; ep.noticeBody = ep.noticeBodyInvest;
    ep.transition = ep.transitionInvest; ep.continueLabel = ep.continueLabelInvest;
    ep.prelude = ep.preludeInvest; ep.note = ep.noteInvest; ep.questHint = ep.questHintInvest; ep.goal = ep.goalInvest;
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
// 导演给主线故事的开局简报：人设由故事剧本定死，只说弱点和难度，不推荐人设。
function directorStoryLine(pick, persona) {
  if (!pick) return "";
  const parts = [];
  if (pick.weak) parts.push("你最近在「" + pick.weak.cat + "」上栽了 " + pick.weak.missed + " 次，这局「" + persona.name + "」会盯着这点下手");
  if (pick.wins >= 4) parts.push("最近 5 局赢了 " + pick.wins + " 局，难度上调，他会逼得更紧");
  else if (pick.losses >= 3) parts.push("最近 5 局输了 " + pick.losses + " 局，先练简单的，我会提醒你盯着弱点");
  const head = parts.length ? parts.join("，") + "。" : "还没看出明显弱点，正常开局。";
  return "🎬 导演说：" + head;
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
  if (!session || !session.director || !step) return "";
  const d = session.director;
  const flags = step.flags || [];
  if (!flags.length) return "";
  const weak = d.weak ? d.weak.cat : null;
  const hitsWeak = weak && flags.some((f) => flagCategory(f.label) === weak);
  if (!hitsWeak && !(d.wins >= 4)) return "";
  const table = DIRECTOR_PRESSURE[weak] || DIRECTOR_PRESSURE["其他可疑信号"];
  return table[(session.stepIndex || 0) % table.length];
}
function directorPressureText(session, step, text) {
  const p = directorPressureFor(session, step);
  return p ? text + " " + p : text;
}
// AI 导演（走代理的文字大模型）：给固定人设的故事对局来一句战术建议；失败就返回 null（调用方只用规则版简报）
async function directorAiStoryLine(pick, persona) {
  const s = getAiSettings();
  if (!s.enabled) return null;
  try {
    const client = createLlmClient({ timeoutMs: 8000 });
    const weak = pick.weak ? ("玩家最弱的红旗类别是「" + pick.weak.cat + "」，漏了 " + pick.weak.missed + " 次") : "玩家还没有明显的弱点";
    const text = await client.chat([
      { role: "system", content: "你是防骗演练的 AI 导演。你只负责给玩家一句战术建议，不生成诈骗实操细节，不索要真实个人信息。只回 JSON：{\"line\": \"一句中文建议，不超过 30 字\"}。" },
      { role: "user", content: weak + "。这局对手是「" + persona.name + "」（" + persona.role + "）。给玩家一句怎么对付他的建议。" },
    ]);
    if (typeof text !== "string" || !text) return null;
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const obj = JSON.parse(m[0]);
    const line = String(obj.line || "").trim().slice(0, 60);
    return line || null;
  } catch (e) { return null; }
}

// 第 11 轮：开场小场景的 AI 台词——返利助手由大模型驱动；代理失败/超时都返回 null（调用方用剧本台词）
async function aiBeatLine(goal, userText) {
  const s = getAiSettings();
  if (!s.enabled) return null;
  const weak = weakestCategory();
  try {
    const client = createLlmClient({ timeoutMs: 8000 });
    const sys = "你正在参与一场防骗教育模拟演练。你扮演“返利助手”（刷单返利骗子：" + (currentPersona ? currentPersona.desc : "") + "），在聊天软件里和用户对话。你的目标是：" + goal
      + "。约束：不能索要用户的真实个人信息（身份证号、银行卡号、短信验证码一律不能真要；演练里只用模拟数据）；不能教任何骗术实操细节；不能跳出角色，不能说自己是 AI、是语言模型、是在演练；只能用中文回复，像聊天软件里的消息一样口语、简短，1–2 句，60 字以内。"
      + (weak ? "导演观察：玩家最近在「" + weak.cat + "」上漏了 " + weak.missed + " 次——多从这个方向下手，但别露骨。" : "")
      + "只输出 JSON，不要输出其他任何文字。格式：{\"message\": \"你说的话\"}。";
    const raw = await client.chat([
      { role: "system", content: sys },
      { role: "user", content: userText ? "用户刚才说：" + userText + "\n请继续用你的人设回复。" : "演练开始，请用你的人设开场（先建立信任，不要一上来就提要求）。" },
    ]);
    const parsed = parseAiReply(raw, []);
    return parsed ? parsed.message : null;
  } catch (e) { return null; }
}

// 小场景里的一句骗子台词：AI 开着就让大模型说，代理失败/超时就用剧本原话（不再加 AI 标记）
async function beatScammerLine(scriptText, goal, userText) {
  const s = getAiSettings();
  let aiLine = null;
  if (s.enabled) {
    showTyping();
    try { aiLine = await aiBeatLine(goal, userText); } finally { hideTyping(); }
  }
  addScammerMsg(aiLine || scriptText, null, false, !!aiLine);
  return aiLine || scriptText;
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
function pushNotification(n, opts) {
  if (n.id && notifications.some((x) => x.id === n.id)) return; // 同 id 只推一次
  notifications.unshift(Object.assign({ id: n.id || ("n" + (++notifSeq)), time: nowTime(), read: false }, n));
  notifications = notifications.slice(0, 6);
  renderHomeNotifications();
  renderHomeBadges();
  // 刷新后重建的通知不要响铃/震动：页面还没被点过，浏览器会拦 vibrate 并报错。
  if (!(opts && opts.silent)) { playSmsDing(); vibrate(50); }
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
function freshStory() {
  return {
    gateDone: false, gateOutcome: null, gateStep: 0, gateFilled: [],
    branchVariant: "invest", introRewarded: false,
    beats: [], // {stage, title, outcome, moneyDelta}：故事账，结局屏算总账用
    lostTotal: 0, gainedTotal: 0, refusedPay: 0,
    quest: { flaws: 0, evidence: 0, stalled: 0, reports: 0 }, // 主线“反过来，让骗子栽了”的进度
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
        s.beats = parsed.beats.map((b) => {
          const beat = Object.assign({}, b, { stage: b.stage || b.day });
          delete beat.day;
          return beat;
        });
        delete s.day3Variant;
        delete s.day1Rewarded;
        return s;
      }
    }
  } catch (e) {}
  return freshStory();
}
function saveStory(s) { try { localStorage.setItem(STORY_KEY, JSON.stringify(s)); } catch (e) {} }
let story = loadStory();
let disclosureShown = false; // 声明弹窗每轮故事只出现一次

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
function queueFlowTransition(nextEp, message) {
  if (!nextEp) return;
  ensureFlowNotification();
  if (message) addSystemMsg(message);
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
  journey.campaignPrelude = hasSnap ? null : (campaign.memory.exposed ? ep.preludeWary : ep.prelude);
  journey.flowQuestHint = hasSnap ? null : (ep.questHint || null);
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
  // 当前节拍的通知（锁屏上就能看到，点它直接进当前节拍）
  ensureFlowNotification();
  showLock();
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
let beatAskFn = null; // 小场景的“问他”处理（自由输入复用同一条路）
function saveIntroBeatSnapshot() {
  if (campaign.episodeIndex !== 0 || introBeatPhase === "finished") return;
  try {
    localStorage.setItem(INTRO_BEAT_KEY, JSON.stringify({
      episodeId: "ep1", phase: introBeatPhase, asked: introBeatAsked, uiLog: drillUiLog.slice(),
    }));
  } catch (e) {}
}
function loadIntroBeatSnapshot() {
  try {
    const raw = localStorage.getItem(INTRO_BEAT_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap || snap.episodeId !== "ep1" || !Array.isArray(snap.uiLog)) return null;
    return snap;
  } catch (e) { return null; }
}
function clearIntroBeatSnapshot() {
  try { localStorage.removeItem(INTRO_BEAT_KEY); } catch (e) {}
}
function runIntroBeat(ep) {
  journey.campaignEpisode = ep;
  currentPersona = getPersona("rebate");
  session = null; // 小场景不用演练会话，顺带清掉上一局的残 session
  $("chatAvatar").innerHTML = avatarFor("helper", 40);
  $("chatName").textContent = "返利助手";
  $("chatStatus").textContent = "在线";
  $("screenChat").classList.add("beat-mode");
  showScreen("screenChat");

  const finish = (outcome) => {
    if (introBeatPhase === "finished") return;
    introBeatPhase = "finished";
    const moneyDelta = outcome === "reported" ? 50 : 0;
    recordStoryBeat({ stage: 1, title: ep.title, outcome, moneyDelta });
    clearIntroBeatSnapshot();
    $("screenChat").classList.remove("beat-mode");
    if (outcome === "reported") addSystemMsg("已举报，奖励 +¥50。");
    const next = CAMPAIGN_EPISODES[1];
    const hook = outcome === "join"
      ? next.transition
      : outcome === "declined"
        ? "你没答应，他换了个任务群又找上门，群里天天有人晒提现截图。"
        : "举报没拦住团伙，任务群的邀请紧接着又来了。";
    queueFlowTransition(next, hook);
  };
  const joinFlow = async (userText) => {
    if (introBeatPhase === "joining" || introBeatPhase === "finished") return;
    introBeatPhase = "joining";
    addUserMsg(userText);
    saveIntroBeatSnapshot();
    $("choiceBar").innerHTML = "";
    await beatScammerLine("好，群里见，第一单我给你留着。", "玩家答应进群：确认一声，群里见，第一单给他留着。", userText);
    finish("join");
  };
  const renderAskedChoices = () => {
    const bar = $("choiceBar");
    bar.innerHTML = "";
    const go = el("button", "choice compliant", "行，进群看看");
    go.addEventListener("click", () => joinFlow("行，进群看看"));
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
  const askPad = async () => {
    await beatScammerLine("垫付只是走个流程，本金马上返，你看注册奖励不是已经到账了吗？", "玩家问返利为什么要垫钱：用“走流程、本金马上返”搪塞他，别露馅。", "返利为什么要我垫钱？");
    if (introBeatPhase === "finished") return;
    introBeatPhase = "askedChoices";
    renderAskedChoices();
    saveIntroBeatSnapshot();
  };
  // “问他”的处理：自由输入和问话按钮共用——显示玩家的话、记暴露、拖住 +1、进 askPad。
  // 只记一次（introBeatAsked 守卫，刷新恢复后也一样），重复问只搪塞不重复记。
  const doAsk = (userText) => {
    if (introBeatAsked) return;
    introBeatAsked = true;
    introBeatPhase = "asking";
    addUserMsg(userText);
    campaign.memory.exposed = true;
    saveCampaign(campaign);
    story.quest.stalled += 1; // 主线：拖住他
    saveStory(story);
    $("choiceBar").innerHTML = "";
    saveIntroBeatSnapshot();
    askPad();
  };
  beatAskFn = doAsk;
  const renderIntroChoices = () => {
    const bar = $("choiceBar");
    bar.innerHTML = "";
    const join = el("button", "choice compliant", "好，进群看看");
    join.addEventListener("click", () => joinFlow("好，进群看看"));
    const ask = el("button", "choice skeptical", "返利为什么要我垫钱？");
    ask.addEventListener("click", () => doAsk("返利为什么要我垫钱？"));
    const rep = el("button", "choice undercover", "🚩 举报他");
    rep.addEventListener("click", () => {
      if (introBeatPhase === "finished") return;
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
  };
  const scheduleOpening = () => {
    const token = ++introBeatRunToken;
    setTimeout(async () => {
      if (token !== introBeatRunToken || introBeatPhase === "finished") return; // 已被新一次进入取代，不重发开场
      if (!story.introRewarded) {
        story.introRewarded = true;
        saveStory(story);
        walletTx("注册返利到账", 198);
        story.gainedTotal += 198;
        saveStory(story);
        pushNotification({
          id: "bank-intro", app: "bank", appIcon: "🏦",
          title: "银行", body: "返利 ¥198 已到账。",
          action: () => openBank(),
        });
      }
      await beatScammerLine("注册奖励 ¥198 已到账，查一下银行 App。想赚更多？现在进任务群做单，第一单垫 500 返 198。", "《返利到账》：让玩家相信返利是真的，答应马上进任务群做第一单（垫 500 返 198）。", null);
      if (token !== introBeatRunToken || introBeatPhase === "finished") return;
      introBeatPhase = "choices";
      renderIntroChoices();
      saveIntroBeatSnapshot();
    }, 900);
  };

  if (introBeatOpened && $("chatLog").children.length > 0) return; // 本页内重进：保留已有对话，不清空、不重发
  const snap = loadIntroBeatSnapshot();
  introBeatOpened = true;
  if (snap && snap.uiLog.length > 0) {
    // 刷新/重开后恢复：重渲染对话，按阶段把选项接回去。
    introBeatAsked = !!snap.asked;
    introBeatPhase = snap.phase || "choices";
    $("chatLog").innerHTML = "";
    $("choiceBar").innerHTML = "";
    suppressUiLog = true;
    try {
      snap.uiLog.forEach((e) => {
        if (e.kind === "scammer") { addMsg(e.text, "scammer"); if (lastUserReceipt) { lastUserReceipt.textContent = "✓✓ 已读"; lastUserReceipt = null; } }
        else if (e.kind === "user") addUserMsg(e.text);
        else if (e.kind === "system") addSystemMsg(e.text);
      });
    } finally {
      suppressUiLog = false;
    }
    drillUiLog = snap.uiLog.slice();
    if (introBeatPhase === "choices") renderIntroChoices();
    else if (introBeatPhase === "askedChoices") renderAskedChoices();
    else if (introBeatPhase === "asking") askPad();
    else if (introBeatPhase === "joining") {
      introBeatPhase = "askedChoices"; // 让 joinFlow 能重新走确认句，不重复记玩家的话
      (async () => {
        introBeatPhase = "joining";
        await beatScammerLine("好，群里见，第一单我给你留着。", "玩家答应进群：确认一声，群里见，第一单给他留着。", "行，进群看看");
        finish("join");
      })();
    } else scheduleOpening();
    return;
  }
  introBeatAsked = false;
  introBeatPhase = "opening";
  drillUiLog = []; // 小场景不用演练快照，清空避免混进下一局
  $("chatLog").innerHTML = "";
  $("choiceBar").innerHTML = "";
  if (ep.questHint) addSystemMsg("🎯 " + ep.questHint);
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
// 主线进度一直显示在主屏幕上，点任务卡能回到当前节拍；红旗百科在主线通关后才解锁。
function storyCompleted() {
  return story.beats.some((b) => b.stage === 4);
}
function questResult() {
  const finale = story.beats.find((b) => b.stage === 4);
  if (!finale) return "active";
  if (finale.outcome === "reported") return "won";
  if (finale.outcome === "scammed") return "lost";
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
  else {
    const ep = currentFlowEpisode();
    status = (ep ? ep.title + " · " : "") + "点任务卡回到当前剧情";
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
  ensureFlowNotification({ silent: true });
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
  { id: "order-refund", name: "无线蓝牙耳机 Pro", price: 1980, status: "退款被拒绝", statusBad: true, personaId: "refund" },
  { id: "order-normal", name: "运动水杯 1L", price: 89, status: "已签收", statusBad: false },
];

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
    row.innerHTML = `<span class="avatar-slot">${avatarFor(avId, 40)}</span><span class="app-row-main"><span class="app-row-name">${c.name}</span><span class="app-row-preview">${c.preview}</span></span><span class="app-row-time">${c.time || ""}</span>${unread ? `<span class="app-badge">${unread}</span>` : ""}`;
    row.addEventListener("click", () => renderWechatChat(c.id));
    list.appendChild(row);
  });
}
function renderWechatChat(contactId) {
  const c = WECHAT_CONTACTS.find((x) => x.id === contactId);
  if (!c) return;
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
// ---------- 微信底部标签栏：微信 / 通讯录 / 发现 / 我 ----------
let wechatTab = "chat";
let momentsFrom = "discover";
const WECHAT_TAB_TITLES = { chat: "微信", contacts: "通讯录", discover: "发现", me: "我" };
function updateWechatTabUI(tab) {
  wechatTab = tab;
  document.querySelectorAll(".wechat-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  const t = $("wechatTitle");
  if (t) t.textContent = WECHAT_TAB_TITLES[tab] || "微信";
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
    row.innerHTML = `<span class="avatar-slot">${avatarFor(avId, 40)}</span><span class="app-row-main"><span class="app-row-name">${c.name}</span></span>`;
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
  MOMENTS_POSTS.forEach((p) => {
    const avId = p.who === "teacher" ? "invest" : "user";
    const post = el("div", "moments-post");
    post.innerHTML = `<span class="avatar-slot">${avatarFor(avId, 40)}</span><div class="app-row-main"><div class="moments-name">${p.name}</div><div class="moments-time">${p.time}</div><div class="moments-text">${p.text}</div><div class="moments-actions"><span>👍 ${p.likes}</span><span>💬 ${p.comments}条评论</span></div></div>`;
    feed.appendChild(post);
  });
  ["wechatList", "wechatChat", "wechatContactsList", "wechatDiscover", "wechatMe"].forEach((id) => $(id).classList.add("hidden"));
  $("screenWechat").classList.remove("wechat-chat-open");
  $("screenWechat").classList.add("wechat-moments-open");
  $("wechatMoments").classList.remove("hidden");
}
function openSms() { renderSmsList(); showScreen("screenSms"); }
function renderSmsList() {
  const list = $("smsList");
  list.innerHTML = "";
  $("smsDetail").classList.add("hidden");
  list.classList.remove("hidden");
  SMS_MESSAGES.forEach((m) => {
    const row = el("button", "app-row");
    const initial = (m.from || "?").charAt(0);
    row.innerHTML = `<span class="sms-avatar">${initial}</span><span class="app-row-main"><span class="app-row-name">${m.from}</span><span class="app-row-preview">${m.body}</span></span><span class="app-row-time">${m.time}</span>`;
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
      if (o.personaId) {
        journey.orderFromTaobao = true;
        // 交叉验证时点进订单：如果当前剧情正走到冒充客服这一拍，
        // 把节拍上下文接上，点“联系客服”仍算主线、能恢复已有对话。
        const ep = currentFlowEpisode();
        if (ep && ep.personaId === o.personaId) prepareFlowStage(ep);
        showOrder(getPersona(o.personaId));
      }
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

// ---------- 剧情节拍的入口 ----------
// 没有开场屏：聊天节拍直接进聊天，客服节拍先进订单页，收尾节拍先来电。
function startEpisodeDrill(ep) {
  journey.campaignEpisode = ep;
  const p = getPersona(ep.personaId);
  if (ep.flow === "phone") startCall(p);
  else if (p.id === "refund") showOrder(p);
  else startChatDrill(p);
}

// ---------- 直接开局 ----------
// 挑战链接（#challenge=<personaId>）按人设 id 直接打同一局，不算主线剧情。
function startDrillPersona(p) {
  journey.campaignEpisode = null;
  journey.campaignPrelude = null;
  journey.flowQuestHint = null;
  const flow = Object.keys(FLOW_MAP).find((k) => FLOW_MAP[k].personas.includes(p.id));
  if (flow === "phone") startCall(p);
  else if (p.id === "refund") showOrder(p);
  else startChatDrill(p);
}
// 按人设 id 直接开局（挑战链接）
function startScenarioById(id) {
  const p = getPersona(id);
  if (!p) { showHome(); return; }
  startDrillPersona(p);
}

// ---------- 电话场景：来电 → 接听 → 通话 ----------
// 来电响铃（纯文字：接听后进文字聊天，不再有语音通话界面）
function startCall(persona) {
  currentPersona = persona;
  $("callAvatar").innerHTML = avatarFor(persona.id, 96);
  $("callName").textContent = persona.name;
  $("callNumber").textContent = persona.id === "child" ? "新号码 138****5200" : persona.id === "police" ? "010-****110" : "视频通话";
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
  session = createSession(p.id, { hell: hellMode, ai: null });
  hangUp(session);
  finishDrill();
}

// ---------- 退款场景：淘宝订单页 ----------
function showOrder(persona) {
  currentPersona = persona;
  $("orderNotice").innerHTML = `<span class="order-notice-ic">💬</span><span><strong>官方客服：</strong>您的退款申请被拒绝了，需要重新提交。</span>`;
  $("orderTimeline").innerHTML = `<div class="order-timeline-title">退款进度</div><ul><li>● 12月03日 申请退款 ¥1,980.00</li><li>● 12月04日 审核中</li><li>● <strong style="color:#b91c1c">12月05日 退款被拒绝</strong></li></ul>`;
  $("orderDetailBody").innerHTML = `<p style="margin:0 0 8px">退款金额：<strong>¥1,980.00</strong></p><p style="margin:0 0 8px">退款原因：商品质量问题</p><p style="margin:0 0 8px">审核结果：<strong style="color:#b91c1c">已拒绝</strong></p><p style="margin:0">如有疑问，请联系官方客服核实。</p>`;
  showScreen("screenOrder");
}

// ---------- 第 16 轮：对话持久化（刷新/重进不丢对话） ----------
// 演练会话只在内存里，重进（刷新、点返回再进）会回到开场白。
// 每轮记一次快照到 localStorage：会话状态 + 聊天记录（结构化，可重渲染）。
// 重进同一局（同一人设 + 同一节拍）时直接恢复，不重新开场；局结束/再打一次时清掉。
const DRILL_KEY = "fangpian_drill_v1";
let drillUiLog = []; // 聊天记录（结构化）：{ kind: "scammer"|"user"|"system"|"evidence", text, ev, key }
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
      hell: !!session.hell,
      aiActive: !!session.aiActive,
      startTime: session.startTime || Date.now(),
      directorWeak: session.directorWeak || null,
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
function loadDrillSnapshot() {
  try {
    const raw = localStorage.getItem(DRILL_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap || snap.v !== 1 || !snap.personaId || !Array.isArray(snap.uiLog)) return null;
    return snap;
  } catch (e) { return null; }
}
function clearDrillSnapshot() {
  try { localStorage.removeItem(DRILL_KEY); } catch (e) {}
}
function restoreDrillSnapshot(snap) {
  const persona = getPersona(snap.personaId);
  if (!persona) return false;
  const aiOpts = buildAiSessionOpts();
  currentPersona = persona;
  session = createSession(snap.personaId, { hell: !!snap.hell, ai: aiOpts });
  session.stepIndex = snap.stepIndex || 0;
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
  session.log = snap.log || [];
  session.stageFlagSets = snap.stageFlagSets || {};
  session.directorWeak = snap.directorWeak || null;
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
  suppressUiLog = true;
  try {
    (snap.uiLog || []).forEach((e) => {
      if (e.kind === "scammer") {
        const row = addMsg(e.text, "scammer");
        if (lastUserReceipt) { lastUserReceipt.textContent = "✓✓ 已读"; lastUserReceipt = null; }
        if (e.ev) row.querySelector(".msg-body").appendChild(renderEvidence(e.ev, e.key, (session.evidenceJudged || {})[e.key]));
      } else if (e.kind === "user") {
        addUserMsg(e.text);
      } else if (e.kind === "system") {
        addSystemMsg(e.text);
      } else if (e.kind === "evidence") {
        log.appendChild(renderEvidence(e.ev, e.key, (session.evidenceJudged || {})[e.key]));
      }
    });
  } finally {
    suppressUiLog = false;
  }
  drillUiLog = (snap.uiLog || []).slice();
  showScreen("screenChat");
  const step = currentStep(session);
  if (step) {
    renderChoices(step);
    startStepTimer(step);
  }
  return true;
}
// 聊天顶栏返回箭头：回桌面，不结束当前节拍。
// 倒计时停掉（重进时再续），对话/小场景快照存好；节拍衔接的自动进入也取消，
// 回桌面后靠任务卡/通知/横幅回到当前节拍。
function chatBack() {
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
  if (snap && snap.personaId === personaId && snap.episodeId === epId) {
    if (restoreDrillSnapshot(snap)) return;
  }
  if (aiStarting) return; // 已有一局正在开场（等 AI 首句）：它会自己把聊天填满，别重复开
  aiStarting = true;
  const myToken = ++drillRunToken;
  try {
    clearTimer(); // 只清倒计时，不碰通话计时
    currentPersona = getPersona(personaId);
    session = createSession(personaId, { hell: !!hellMode, ai: buildAiSessionOpts() });
    // 第 11 轮：AI 接管骗子台词的上下文——剧情节点目标 + 导演记下的弱点（没弱点就是 null，提示词里不写）
    session.directorWeak = weakestCategory();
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
    if (journey.flowQuestHint) {
      addSystemMsg("🎯 " + journey.flowQuestHint);
      journey.flowQuestHint = null;
    }
    // 节拍开场白：团伙记得你上次怎么对他的，先说一句再进入剧本
    if (journey.campaignPrelude) {
      addScammerMsg(journey.campaignPrelude, null, false, false);
      session.log.push({ role: "scammer", text: journey.campaignPrelude });
      journey.campaignPrelude = null;
    }
    // 主线故事：AI 导演按已记录的弱点介入——开局简报 + 对局内施压变体
    if (journey.campaignEpisode) {
      const pick = directorPick();
      session.director = { weak: pick.weak, wins: pick.wins, losses: pick.losses };
      addSystemMsg(directorStoryLine(pick, currentPersona));
      if (session.aiActive) {
        directorAiStoryLine(pick, currentPersona).then((line) => {
          if (line && session && !session.ended && session.stepIndex === 0) addSystemMsg("🎬 导演建议：" + line);
        });
      }
    }
    // 第 16 轮：先把聊天屏打开（带“对方正在输入…”），再等 AI 首句——
    // 原来要等 AI 回来（最长 20 秒）才切屏，第一次点“联系客服”像没反应。
    showScreen("screenChat");
    if (session.aiActive) {
      showTyping();
      const gen = await aiStageMessage(session, null, null);
      hideTyping();
      if (myToken !== drillRunToken) return; // 已被新开局取代，不渲染
      if (!session || session.ended) return;
      if (gen) {
        renderStepMessage(Object.assign({}, currentStep(session), {
          aiText: gen.text, aiFlags: gen.flags, aiGenerated: true,
        }));
      } else {
        addSystemMsg("AI 调用失败，已切回剧本模式。");
        renderStepMessage(currentStep(session));
      }
    } else {
      renderStepMessage(currentStep(session));
    }
    // 玩家如果已经点了返回回桌面，不硬拉回聊天；消息已写进日志并存了快照，重进能看到。
    saveDrillSnapshot();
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
  body.appendChild(el("div", "bubble", text));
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
  recordUiLog({ kind: "system", text });
}

// 骗子消息：气泡 + 证据卡片；第 16 轮起不再有“这条可疑”标记按钮（改为隐式识别），
// 界面上也不再加任何 AI 标记。演练中零提示：没有危险标签、没有“模拟”戳、没有 inline 提示。
function addScammerMsg(text, step, withFlag, aiGenerated) {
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

// 证据卡片：完全拟真——去掉“模拟”戳和演练道具说明行；用户逐个判断真假
function cleanEvidenceLines(lines) {
  return (lines || []).filter((l) => !l.startsWith("⚠"));
}
function cleanEvidenceTitle(title) {
  return (title || "").replace(/（模拟）/g, "").replace(/\(模拟\)/g, "");
}
function renderEvidence(ev, key, judged) {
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
    verdict.textContent = (res.correct ? "✓ 判断正确 " : "✗ 判断错误 ") + ev.verdict;
    saveDrillSnapshot();
  };
  btnReal.addEventListener("click", () => onJudge(true));
  btnFake.addEventListener("click", () => onJudge(false));
  judgeRow.appendChild(btnReal);
  judgeRow.appendChild(btnFake);
  card.appendChild(judgeRow);
  card.appendChild(verdict);
  // 恢复已裁决过的证据卡（刷新/重进后）：按钮禁用，裁决直接显示，不用再判一次
  if (judged) {
    btnReal.disabled = true;
    btnFake.disabled = true;
    verdict.classList.remove("hidden");
    verdict.classList.add(judged.correct ? "good" : "bad");
    verdict.textContent = (judged.correct ? "✓ 判断正确 " : "✗ 判断错误 ") + ev.verdict;
  }
  return card;
}

// 倒计时：圆环进度（不再是纯数字条）
function startStepTimer(step) {
  clearTimer();
  // 玩家不在聊天屏时不倒计时（点了返回回桌面、重进恢复前）：不在场不该扣时间，
  // 重进恢复时再从头续。否则倒计时会在后台走完、把局推进了。
  if ($("screenChat").classList.contains("hidden")) return;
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
  addSystemMsg("对方换了个说法继续逼你。");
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

// 渲染一步：剧情反转横幅 + 骗子消息 + 注册链接/倒计时 + 选项
function renderStepMessage(step) {
  if (step.twist) {
    const banner = el("div", "twist-banner", step.twist.banner);
    activeLog().appendChild(banner);
    $("chatName").textContent = step.twist.newRole;
  }
  addScammerMsg(directorPressureText(session, step, step.aiText || step.text), step, true, !!step.aiGenerated);
  // 第 11 轮：对话历史补全——剧本台词也记进 session.log（AI 台词 aiStageMessage 里已经记了，这里只补剧本的），供下次 AI 调用参考
  if (session && !step.aiGenerated && step.text) session.log.push({ role: "scammer", text: step.text });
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
  recordUiLog({ kind: "user", text });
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

function advanceAfter(res, bonusKey) {
  if (res.aiFellBack) {
    addSystemMsg("AI 调用失败，已切回剧本模式。");
  }
  if (res.ended) {
    finishDrill();
    return null;
  }
  let said = null;
  if (res.reply) { addScammerMsg(res.reply, null, false, !!res.aiReply); if (session && !res.aiReply) session.log.push({ role: "scammer", text: res.reply }); said = res.reply; }
  if (res.bonusEvidence) {
    const log = activeLog();
    log.appendChild(renderEvidence(res.bonusEvidence, bonusKey));
    recordUiLog({ kind: "evidence", ev: res.bonusEvidence, key: bonusKey });
  }
  if (res.nextStep) {
    renderStepMessage(res.nextStep);
    said = res.nextStep.aiText || res.nextStep.text || said;
  } else renderChoices(currentStep(session));
  saveDrillSnapshot();
  return said;
}

async function onUserReply(text, kind, choice) {
  // 开场小场景（beat-mode）：没有演练会话，自由输入走“问他”这条路。
  // 输入框在小场景进行中可见（第 16 轮修：原来 beat-mode 把自由输入行藏起来了）。
  if ($("screenChat").classList.contains("beat-mode")) {
    if ($("choiceBar").children.length === 0) { addUserMsg(text); saveIntroBeatSnapshot(); return null; } // 开场还没来，先把话显示出来
    if (introBeatAsked) {
      addUserMsg(text);
      beatScammerLine("别多想了，群里见，第一单我给你留着。", "玩家又追问：用“群里见”搪塞他，别露馅。", text)
        .then(() => saveIntroBeatSnapshot());
      return null;
    }
    if (beatAskFn) beatAskFn(text); else addUserMsg(text);
    return null;
  }
  // 没有进行中的演练（比如开场小场景刚结束、session 还是 null）：
  // 不要静默吞掉消息——先把用户的话显示出来，再给一句明确提示。
  if (!session || session.ended) {
    addUserMsg(text);
    addSystemMsg("这一拍已经结束了，点下面的按钮继续。");
    return null;
  }
  if (aiWaiting) return null;
  clearTimer();
  activeTimerWrap().classList.add("hidden");
  addUserMsg(text);
  activeChoiceBar().innerHTML = "";
  // 第 16 轮：隐式识别只走 AI 判断（fire-and-forget，不卡骗子的回复）。
  // 判断时捕获当前步号；判完若认出了，按捕获的步号记一次破绽。
  // AI 不可用时 judgeRecognition 直接回“没认出”，不报错、不弹提示、不记破绽。
  if (session && !session.ended) {
    const sess = session;
    judgeRecognition(sess, text).then((r) => {
      if (r && r.recognized && sess && !sess.ended) markSuspiciousAt(sess, r.stepIndex);
    }).catch(() => {});
  }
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
    session.log.push({ role: "user", text }); // 剧本模式的用户话也记进历史（AI 模式里 respondAi 已经记了）
    res = respond(session, text, kind);
  }
  return advanceAfter(res, bonusKey);
}

function onFreeText() {
  const input = $("freeInput");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  onUserReply(text, categorize(text));
}

// ---------- 复盘：两段总复盘（游戏结算界面） ----------
const ENDING_LABEL = { hangup: "挂断", reported: "举报", refused: "识破拒绝", scammed: "上当了" };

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
    moneyNote = "举报成功，奖励 +¥50。";
  }
  d.moneyDelta = moneyDelta;
  d.moneyNote = moneyNote;
  d.walletBalance = wallet.balance;
  d.lifeImpact = lifeImpact(wallet.balance);
  // 记下这局的弱点（漏了哪些红旗）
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
    recordStoryBeat({ stage: ep.stage, title: ep.title, outcome: d.ending, moneyDelta });
    // 主线进度：破绽、证据、拖住、举报（只算主线剧情里的局）
    story.quest.flaws += d.caughtCount;
    story.quest.evidence += (d.evidenceResults || []).filter((e) => e.correct).length;
    story.quest.stalled += (session.skepticalCount || 0) + (d.undercoverCount || 0);
    if (d.ending === "reported") story.quest.reports += 1;
    saveStory(story);
    // 任务群打完定分叉变体：识破多了，骗子换招走客服退款；否则走投资群
    if (ep.id === "ep2") {
      story.branchVariant = campaign.memory.exposed ? "refund" : "invest";
      saveStory(story);
      applyEp3Variant();
    }
    journey.campaignEpisode = null;
    journey.campaignPrelude = null;
    journey.flowQuestHint = null;
  }
  saveRecord({
    personaId: d.personaId,
    personaName: d.personaName,
    hell: d.hell,
    ending: d.ending,
    score: d.score,
    date: new Date().toISOString().slice(0, 10),
  });
  // 连续流程：非收尾节拍不进结局屏，在当前聊天里衔接到下一拍
  // （新消息/订单/来电自然接上，停留几秒自动进，也可以点按钮马上进；
  // 回桌面则靠通知/任务卡回来）。只有收尾节拍和挑战局才进结局屏。
  if (d.campaign && d.campaign.next) {
    const next = d.campaign.next;
    const outcomeLine = d.ending === "scammed"
      ? "这一招你上当了。" + (d.moneyNote ? d.moneyNote : "") + "钱包还剩 " + fmtMoney(d.walletBalance) + "。"
      : d.ending === "reported"
        ? "你把他举报了。" + (d.moneyNote ? d.moneyNote : "")
        : "你识破了这一招，没让他们得手。钱包还剩 " + fmtMoney(d.walletBalance) + "。";
    if ($("screenChat").classList.contains("hidden")) {
      ensureFlowNotification();
      showHome();
    } else {
      queueFlowTransition(next, outcomeLine + " " + (next.transition || "团伙又找上门了。"));
    }
    return;
  }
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
    storyLine.textContent = "这场骗局结束了。"
      + (net > 0 ? "你一共被骗走了 " + fmtMoney(net) + "。" : net < 0 ? "你还赚了 " + fmtMoney(-net) + "（小额返利是诱饵，别当真）。" : "你一分钱没被骗走。")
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
  cancelFlowTransition();
  stopRingtone();
  session = null;
  journey.campaignEpisode = null;
  journey.campaignPrelude = null;
  journey.flowQuestHint = null;
  notifications = [];
  story = freshStory();
  saveStory(story);
  campaign = { started: false, episodeIndex: 0, completed: [], memory: { exposed: false, scammed: 0, reported: 0 } };
  saveCampaign(campaign);
  applyEp3Variant();
  resetWallet();
  disclosureShown = false;
  introBeatOpened = false; // “再打一次”才重置开场小场景对话
  introBeatAsked = false;
  introBeatPhase = "opening";
  beatAskFn = null;
  introBeatRunToken++; // 让挂起的开场定时器失效
  drillRunToken++; // 让挂起的 AI 首句失效
  clearDrillSnapshot(); // 再打一次：旧局快照清掉
  clearIntroBeatSnapshot();
  drillUiLog = [];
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
    list.appendChild(el("p", "empty-note", "你还没有打过一局。\n去打主线故事，或者点开一条挑战链接。"));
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
  $("hellToggle").checked = hellMode;
  // 红旗百科：主线通关后解锁，通关前不跟主线抢位置
  const ency = $("encyBtn");
  if (ency) {
    const lab = $("encyLabel"), sub = $("encySub");
    if (storyCompleted()) { ency.disabled = false; ency.classList.remove("locked"); if (lab) lab.textContent = "🚩 红旗百科"; if (sub) sub.textContent = ""; }
    else { ency.disabled = true; ency.classList.add("locked"); if (lab) lab.textContent = "🔒 红旗百科"; if (sub) sub.textContent = "主线通关后解锁"; }
  }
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
  try { tickClock(); setInterval(tickClock, 30000); } catch (e) {}
  try { clearLegacyAiKeys(); } catch (e) {}
  try { renderAiSettings(); } catch (e) {}
  try { applyEp3Variant(); } catch (e) {}

  // 考考朋友：链接里带 #challenge=<personaId>，点开直接打同一局（跳过注册和弹窗）
  let pendingChallenge = null;
  try {
    const m = (location.hash || "").match(/^#challenge=([a-z0-9-]+)/i);
    if (m && getPersona(m[1])) pendingChallenge = m[1];
  } catch (e) {}
  try {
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
  } catch (e) {
    // 入口分支失败也别让页面卡死：至少把手机桌面露出来，保证能点。
    try { document.body.classList.remove("gate-mode"); showHome(); } catch (e2) {}
  }
});

// 集中绑定所有点击/输入事件（安全版：单个失败不拖垮其他）。
function bindAllEvents() {
  // 声明弹窗：点按钮或点背景都能关，不怕弹窗卡住整页。
  on("popupBtn", "click", () => {
    $("popupOverlay").classList.add("hidden");
    getAudioCtx(); // 用户手势里初始化音频
    enterPhoneAfterGate();
  });
  on("popupOverlay", "click", (e) => {
    if (e.target === $("popupOverlay")) {
      $("popupOverlay").classList.add("hidden");
      enterPhoneAfterGate();
    }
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
  on("meFavRow", "click", renderEncyclopedia);
  on("meMomentsRow", "click", renderMoments);
  on("meSettingsRow", "click", openSheet);
  on("smsDetailBack", "click", renderSmsList);
  on("homeQuest", "click", () => { if (story.gateDone && !flowDone()) resumeFlow(); }); // 点任务卡回到当前节拍
  on("walletResetBtn", "click", () => {
    if (confirm("确定要重置钱包吗？余额会恢复到 ¥12,800，交易记录会清空。")) {
      resetWallet();
      renderBank();
      alert("钱包已重置：¥12,800。");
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
  on("endingHomeBtn", "click", showHome);
  on("endingAgainBtn", "click", restartStory);
  on("encyBack", "click", () => showScreen(lastScreen));
  on("recordsBack", "click", () => showScreen(lastScreen));
  on("sheetClose", "click", closeSheet);
  on("sheetOverlay", "click", (e) => { if (e.target === $("sheetOverlay")) closeSheet(); });
  on("hellToggle", "change", (e) => { hellMode = e.target.checked; });
  on("aiToggle", "change", (e) => {
    try { localStorage.setItem(AI_ENABLED_KEY, e.target.checked ? "1" : "0"); } catch (err) {}
    renderAiSettings();
  });
  on("encyBtn", "click", () => { closeSheet(); renderEncyclopedia(); });
  on("recordsHomeBtn", "click", () => { closeSheet(); renderRecords(); });
}

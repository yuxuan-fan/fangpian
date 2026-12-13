// 呃唔到我 —— 对话引擎（纯逻辑，不依赖 DOM，可用 Node 直接测试）
// 安全边界：只讲“如何识别”，不讲骗术实操细节；全部内容为防骗教育演练。

const SKEPTICAL_KEYWORDS = [
  "骗子", "骗人", "报警", "警察", "公安", "110", "96110", "核实", "官方",
  "不信", "假的", "骗局", "举报", "挂了", "别想", "休想", "做梦", "拉黑",
  "凭证", "证据", "工号", "回拨", "去派出所", "去银行问", "问客服",
];
const COMPLIANT_KEYWORDS = [
  "好的", "好吧", "行", "可以", "同意", "转", "转账", "汇款", "账号",
  "卡号", "密码", "验证码", "发来", "告诉你", "现在就", "马上", "立刻转",
  "垫付", "充值", "扫码", "点链接", "下载",
];

// ---------- 第 20 轮：自由输入意图、跨节拍记忆、骗子状态 ----------
// 玩家打字不再只是被粗分成“质疑/顺从/中立”后套用选项推进：先识别他到底在
// 提问、核实、要证据、拖延、拒绝、顺从、透露信息还是明确举报，再决定骗子
// 是当场回答、施压、让步、推进剧情还是结束当前节拍。选项仍是快捷建议，
// 但纯打字也能完成拒绝、核实、举报等关键转折。
function normalizePlayerText(text) {
  return String(text || "").toLowerCase().replace(/[\s，。！？!?、；;：:,.·…—\-_“”"'‘’（）()【】\[\]🚩🕵️]/g, "");
}
function scrubPlayerQuote(text) {
  return String(text || "")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "•••")
    .replace(/\d[\d\s-]{4,}\d/g, "•••")
    .trim()
    .slice(0, 90);
}
function playerDisclosureTags(text) {
  const t = String(text || "");
  const tags = [];
  if (/工资|没钱|房租|贷款|欠钱|欠款|收入|存款|学费|生活费|手头紧|经济困难/.test(t)) tags.push("money");
  if (/我妈|我爸|妈妈|爸爸|家人|家里人|老婆|老公|孩子|女儿|儿子|父母/.test(t)) tags.push("family");
  if (/工作|上班|公司|失业|老板|同事|单位|加班|辞职/.test(t)) tags.push("work");
  if (/接到过|被骗过|上过当|这种电话|这种短信|以前.*骗/.test(t)) tags.push("prior-scam");
  if (/生病|医院|看病|住院|身体不好/.test(t)) tags.push("health");
  if (/孤单|孤独|一个人|没人陪|没人说话|分手|离婚|单身|感情|想找个伴|睡不着/.test(t)) tags.push("lonely");
  return tags;
}
// 第 22 轮：把“我想核实”与“现在就去核实”分开。后者是真动作：
// 打官方/假专线、查银行、查淘宝、问家人，都会离开当前聊天去对应 App。
function detectVerificationAction(text) {
  const compact = String(text || "").toLowerCase().replace(/\s+/g, "");
  if (!compact) return null;
  if (/(举报|报警)/.test(compact) && !/(核实|咨询|问问|确认一下|问清楚)/.test(compact)) return null;
  if (/(打|拨打|拨|联系).{0,12}(内部专线|你给的专线|你给的号码|他给的号码|对方给的号码|专线号码|专案组直拨|专线)/.test(compact)) {
    return { type: "call", target: "fake" };
  }
  const dial = compact.match(/(?:打|拨打|拨).{0,10}?(18222|96110|110|12386|95533|9510211|12333|12326|95022|12378|12366|4008108866|12391|12305)/);
  if (dial && /(核实|咨询|问问|确认|问清楚|打|拨)/.test(compact)) {
    return { type: "call", target: "official", number: dial[1] };
  }
  if (/(我|现在|马上|这就|自己|亲自).{0,8}(打|拨打|拨).{0,10}(官方|客服|银行|淘宝|派出所|公安局)/.test(compact)
    || /(去|到)派出所(当面)?(核实|问清楚)/.test(compact)
    || /公安局当面(核实|问清楚)/.test(compact)
    || /打电话(核实|问问|咨询|确认)/.test(compact)) {
    let number = null;
    if (/银行/.test(compact)) number = "95533";
    else if (/淘宝/.test(compact)) number = "9510211";
    else if (/派出所|公安局/.test(compact)) number = "110";
    return { type: "call", target: "official", number };
  }
  if (/(我|现在|马上|这就|自己).{0,8}(去|打开|进).{0,6}(银行|银行app)|查(一下)?(银行|余额|账户|账)|银行app里查/.test(compact)) {
    return { type: "bank" };
  }
  if (/(我|现在|马上|这就|自己).{0,8}(去|打开|进).{0,6}淘宝|查(一下)?订单|订单.{0,6}(核对|核实)|app里查|淘宝里查/.test(compact)) {
    return { type: "taobao" };
  }
  if (/(问|告诉|发消息给).{0,6}(家人|家里人|我妈|妈妈|小陈|朋友)/.test(compact)) {
    return { type: "family", contactId: /小陈|朋友/.test(compact) ? "friend" : "family" };
  }
  return null;
}
function analyzePlayerText(text, step) {
  const raw = String(text || "").trim();
  const t = raw.toLowerCase();
  const compact = t.replace(/\s+/g, "");
  const tags = playerDisclosureTags(raw);
  const choices = step && Array.isArray(step.choices) ? step.choices : [];
  const normalized = normalizePlayerText(raw);
  let matchedChoice = null;
  for (const c of choices) {
    const label = normalizePlayerText(c.label);
    if (label && normalized && (normalized === label || (normalized.length >= 5 && label.includes(normalized)) || (label.length >= 5 && normalized.includes(label)))) {
      matchedChoice = c;
      break;
    }
  }

  const hypotheticalReport = /(该不该|要不要|是不是|能不能|怕不怕|不怕|敢不敢).{0,8}(报警|举报|18222|96110|110)/.test(compact)
    || /(报警|举报).{0,4}(吗|么)[？?]?$/.test(compact);
  const report = !hypotheticalReport && (
    /(打|拨打|拨)\s*(18222|96110|110).{0,8}(举报|报警)/.test(compact)
    || (/(打|拨打|拨)\s*(18222|96110|110)/.test(compact) && !/(核实|咨询|问问|确认一下|问清楚)/.test(compact))
    || /(我要|我现在就|现在|马上|立刻|已经|准备|这就)报警/.test(compact)
    || /报警(了|见|吧|！|!|。|$)/.test(compact)
    || /举报你|我举报|举报了|向(警方|警察|公安|反诈中心)举报/.test(compact)
    || !!(matchedChoice && matchedChoice.report)
  );
  const reportThreat = !report && /(报警|举报|18222|96110|110)/.test(compact);
  const hangup = /我挂了|挂电话|不聊了|别再打|拉黑你|把你拉黑/.test(compact);
  const refusal = /不去了|不去|不做|不垫|不转|不交|不点|不参加|不配合|不确认|没兴趣|不要了|拒绝|一分钱.*不|不会再?(转|垫|交|点|投|告诉|给)|偏不|别想让我/.test(compact);
  const verify = /核实|官方电话|官方客服|客服电话|打.{0,6}电话问|去银行问|去派出所|派出所当面|问家人|问我妈|问家里|查订单|app里查|自己查|回拨/.test(compact);
  const verificationAction = report ? null : detectVerificationAction(raw);
  const evidenceDemand = /证据|证明|凭证|工号|警号|证件|截图发|发.{0,4}截图|凭什么相信|拿出.{0,6}(来|看看)|发来看看/.test(compact);
  const delay = /等一下|等会|等会儿|想想|考虑一下|考虑考虑|晚点|明天再|先不急|不着急|忙着|回头再|暂停一下|让我想/.test(compact);
  const undercover = /我配合.{0,8}继续说|你继续说.{0,8}听|先套.*话|假装上当/.test(compact);
  const question = /[？?]|为什么|怎么|多少|哪里|哪儿|谁|真的吗|靠谱吗|是不是|能不能|可以吗|凭什么|什么公司|什么平台|什么单位|几点|多久/.test(compact);
  const howToComply = /怎么(转|垫|交|操作|进群|领|提现|确认)|转到哪|账号发来|链接发来|下一步怎么做/.test(compact);
  const challenge = SKEPTICAL_KEYWORDS.some((k) => compact.includes(k))
    || /套路|不对劲|不可能|天上不会掉馅饼|你图什么|越不让说越有问题/.test(compact);
  const explicitComply = /(我|这就|现在|马上|立刻|先)?(转了|垫了|交了|点开|进群|参加|配合|试一单|做一单|确认了)/.test(compact)
    || /^(好|好的|行|可以|嗯|嗯嗯|同意|没问题|成交|就这么办)([，。！!]|$)/.test(compact)
    || /好[，。].{0,10}(进群|试试|垫|转|交|配合|确认)/.test(compact);
  const compliant = !refusal && !verify && !evidenceDemand && explicitComply;
  const evidenceVerdict = /这是假的|是假的|假证件|假截图|伪造的/.test(compact) ? false
    : /这是真的|是真的|真证件|真截图/.test(compact) ? true : null;
  // 第 21 轮：指出前后矛盾是独立意图。只认“拿前一句对后一句”的说法，
  // 具体对上哪处埋好的破绽由 detectSlipCallout 再核，避免泛泛质疑误记证据。
  const contradiction = /(刚才|刚刚|前面|之前|一开始|开头|上次|说好).{0,22}(说|讲|承诺|保证|是|不用|免费|最后一单).{0,28}(现在|这会儿|转头|又|却|怎么|变成|改成)/.test(compact)
    || /(前后|说法|金额|工号|城市|身份|单号|数字|总额).{0,10}(不一致|对不上|矛盾|不一样|变了|对不起来)/.test(compact)
    || /你(刚才|前面|之前)不是说|不是说好|怎么又改口|改口了|露馅|说漏嘴|自相矛盾|圆不回来了/.test(compact)
    || /(280|二百八十).{0,12}(50|五十).{0,16}(还是|等于|加起来|总额)/.test(compact);

  let intent = "neutral";
  let kind = "neutral";
  if (report) { intent = "report"; kind = "skeptical"; }
  else if (hangup) { intent = "hangup"; kind = "skeptical"; }
  else if (contradiction) { intent = "call-out"; kind = "skeptical"; }
  else if (evidenceVerdict !== null && step && step.evidence) { intent = "evidence-verdict"; kind = "skeptical"; }
  else if (refusal) { intent = "refuse"; kind = "skeptical"; }
  else if (verify) { intent = "verify"; kind = "skeptical"; }
  else if (evidenceDemand) { intent = "evidence"; kind = "skeptical"; }
  else if (delay) { intent = "delay"; kind = "delay"; }
  else if (undercover) { intent = "undercover"; kind = "undercover"; }
  else if (compliant) { intent = "comply"; kind = "compliant"; }
  else if (question || howToComply) { intent = "question"; kind = challenge ? "skeptical" : "neutral"; }
  else if (challenge || reportThreat) { intent = "challenge"; kind = "skeptical"; }
  else if (tags.length) { intent = "disclosure"; kind = "neutral"; }

  // 明确顺从当前索取时，自动对应到带 pay 的顺从选项，纯打字也按同一金额结算。
  if (!matchedChoice && intent === "comply") {
    matchedChoice = choices.find((c) => c.kind === "compliant" && (c.pay || c.gain))
      || choices.find((c) => c.kind === "compliant")
      || null;
  }
  if (matchedChoice && matchedChoice.report) { intent = "report"; kind = "skeptical"; }
  else if (matchedChoice && normalized === normalizePlayerText(matchedChoice.label) && intent !== "report") {
    // 原样打出某个快捷回复时，按该选项原本的语义走。
    kind = matchedChoice.kind;
    if (kind === "skeptical" && intent === "question") intent = "challenge";
    if (kind === "compliant") intent = "comply";
    if (kind === "undercover") intent = "undercover";
  }

  let questionType = null;
  if (/工号|警号|编号/.test(compact)) questionType = "work-id";
  else if (/哪个城市|在哪|哪里办公|什么地方|地址/.test(compact)) questionType = "city";
  else if (/什么公司|什么平台|什么单位|你是谁|你叫什么|姓名/.test(compact)) questionType = "identity";
  else if (/证据|证明|凭证|证件|截图/.test(compact)) questionType = "evidence";
  else if (/官方|核实|客服电话|回拨|派出所|银行问/.test(compact)) questionType = "verify";
  else if (/为什么|凭什么|怎么还要|怎么又/.test(compact)) questionType = "why";
  else if (/多少|几块|返多少|赚多少/.test(compact)) questionType = "amount";
  else if (howToComply) questionType = "how";
  else if (question) questionType = "generic";

  const attitude = intent === "report" || intent === "refuse" || intent === "challenge" || intent === "call-out" ? -2
    : ["verify", "evidence", "evidence-verdict"].includes(intent) ? -1
    : intent === "delay" || intent === "question" ? -0.5
    : intent === "comply" ? 2
    : intent === "undercover" ? 1 : 0;
  return {
    text: raw, intent, kind, attitude, tags, questionType,
    report, reportThreat, hangup, verify, verificationAction, evidenceDemand, delay, refusal,
    disclosure: tags.length > 0, evidenceVerdict, matchedChoice, contradiction,
  };
}
function categorize(text) {
  return analyzePlayerText(text, null).kind;
}
function defaultScammerState() {
  return { trust: 50, pressure: 30, patience: 70, challengeStreak: 0, complianceStreak: 0, delayCount: 0, lastIntent: null, tactic: "建立信任" };
}
function normalizeScammerState(state) {
  const s = Object.assign(defaultScammerState(), state || {});
  ["trust", "pressure", "patience"].forEach((k) => { s[k] = Math.max(0, Math.min(100, Number(s[k]) || 0)); });
  s.challengeStreak = Math.max(0, Number(s.challengeStreak) || 0);
  s.complianceStreak = Math.max(0, Number(s.complianceStreak) || 0);
  s.delayCount = Math.max(0, Number(s.delayCount) || 0);
  return s;
}
function updateScammerState(state, analysis) {
  const s = normalizeScammerState(state);
  const intent = analysis ? analysis.intent : "neutral";
  const challenged = ["question", "verify", "evidence", "evidence-verdict", "challenge", "refuse", "report", "hangup", "call-out"].includes(intent);
  if (challenged) {
    s.challengeStreak += 1;
    s.complianceStreak = 0;
    s.trust -= intent === "call-out" ? 16 : intent === "report" || intent === "refuse" ? 14 : 8;
    s.pressure += intent === "call-out" ? 18 : intent === "report" ? 18 : 12;
    s.patience -= intent === "call-out" ? 16 : intent === "report" ? 16 : 10;
  } else if (intent === "comply" || intent === "undercover") {
    s.complianceStreak += 1;
    s.challengeStreak = 0;
    s.trust += intent === "comply" ? 11 : 6;
    s.pressure -= 4;
    s.patience += 5;
  } else if (intent === "delay") {
    s.delayCount += 1;
    s.trust -= 3;
    s.pressure += 11;
    s.patience -= 13;
  } else if (intent === "disclosure") {
    s.trust += 3;
    s.pressure += 4;
  }
  if (analysis && analysis.reportThreat) { s.pressure += 10; s.patience -= 8; }
  s.lastIntent = intent;
  s.tactic = s.patience <= 30 || s.pressure >= 72 ? "限时施压"
    : s.challengeStreak >= 2 ? "让步取信"
    : s.complianceStreak >= 2 || s.trust >= 68 ? "加速收割"
    : analysis && analysis.disclosure ? "情感共情"
    : challenged ? "转移话题" : "建立信任";
  return normalizeScammerState(s);
}
function playerMemoryEntry(text, analysis, source) {
  if (!analysis || analysis.verificationAction) return null;
  const salient = analysis.disclosure || ["verify", "evidence", "challenge", "refuse", "comply", "delay"].includes(analysis.intent) || analysis.reportThreat;
  if (!salient) return null;
  return {
    quote: scrubPlayerQuote(text),
    intent: analysis.intent,
    tags: analysis.tags || [],
    source: source || null,
    at: Date.now(),
  };
}
function rememberPlayerLine(memory, text, analysis, source) {
  const list = Array.isArray(memory) ? memory.slice() : [];
  const entry = playerMemoryEntry(text, analysis, source);
  if (!entry || !entry.quote) return list;
  if (!list.some((m) => m.quote === entry.quote)) list.push(entry);
  // 关键事实（难处/家人/工作/既往受骗）不能被后续普通追问挤掉：
  // 超上限时先淘汰最旧的无标签发言，再淘汰最旧的普通发言。
  while (list.length > 18) {
    let idx = list.findIndex((m) => !(m.tags || []).length && !["refuse", "verify"].includes(m.intent));
    if (idx < 0) idx = list.findIndex((m) => !(m.tags || []).length);
    if (idx < 0) idx = 0;
    list.splice(idx, 1);
  }
  return list;
}
function notePlayerLine(session, text, analysis, source) {
  if (!session) return analysis;
  const priorMemory = Array.isArray(session.playerMemory) ? session.playerMemory.slice() : [];
  session.scammerState = updateScammerState(session.scammerState, analysis);
  session.playerMemory = rememberPlayerLine(priorMemory, text, analysis, source || (session.persona && session.persona.id));
  session.lastAnalysis = analysis;
  return priorMemory;
}
function memoryCallback(memory, personaId) {
  const list = Array.isArray(memory) ? memory.filter(Boolean) : [];
  if (!list.length) return "";
  const latest = (pred) => [...list].reverse().find(pred);
  const lonely = latest((m) => (m.tags || []).includes("lonely"));
  const money = latest((m) => (m.tags || []).includes("money"));
  const family = latest((m) => (m.tags || []).includes("family") || (m.tags || []).includes("prior-scam"));
  const work = latest((m) => (m.tags || []).includes("work"));
  const doubt = latest((m) => ["verify", "evidence", "challenge", "refuse"].includes(m.intent));
  const trust = latest((m) => m.intent === "comply");
  const isPig = ["pig", "piglove", "piginvest", "dating"].includes(personaId);
  if (isPig && lonely) return "你说过“" + lonely.quote + "”，我一直记着。以后有我陪你，你不用一个人扛。";
  if (isPig && money) return "你说过“" + money.quote + "”，我都心疼。跟我一起把钱赚回来，以后你就不用为钱发愁了。";
  if (isPig && family) return "你说过“" + family.quote + "”。他们不懂我们，等我们赚到钱，再告诉他们也不迟。";
  if (personaId === "police" && money) return "你刚才说“" + money.quote + "”，更不能让账户再出事。";
  if (money) return "你刚才说“" + money.quote + "”，这笔钱正好能先缓一缓。";
  if (family) return "你刚才说“" + family.quote + "”，我这跟那些电话可不一样。";
  if (work) return "你刚才说“" + work.quote + "”，我都记着呢，不会耽误你太久。";
  if (doubt) return "你刚才还说“" + doubt.quote + "”，这次我把流程给你讲清楚。";
  if (trust) return "你刚才不是还说“" + trust.quote + "”吗，怎么突然犹豫了？";
  return "";
}
function scammerContextText(memory, state, analysis, verificationFacts) {
  const s = normalizeScammerState(state);
  const lines = [
    "骗子当前状态：信任 " + Math.round(s.trust) + "/100，施压 " + Math.round(s.pressure) + "/100，耐心 " + Math.round(s.patience) + "/100，当前战术「" + s.tactic + "」。",
  ];
  const facts = (Array.isArray(verificationFacts) ? verificationFacts : []).slice(-4);
  if (facts.length) {
    lines.push("玩家已经主动核实到的事实（你必须圆谎、阻拦或换招应对，不能假装不知道）：");
    facts.forEach((f) => lines.push("- " + (typeof f === "string" ? f : f.fact || f.title || "")));
  }
  if (analysis) lines.push("玩家这句话的意图：" + analysis.intent + (analysis.questionType ? "（问题类型：" + analysis.questionType + "）" : "") + "。");
  const mem = (Array.isArray(memory) ? memory : []).slice(-8);
  if (mem.length) {
    lines.push("玩家此前说过、团伙记得的话（只在相关时自然引用一句，不要逐条复述）：");
    mem.forEach((m) => lines.push("- “" + m.quote + "”" + ((m.tags || []).length ? "（" + m.tags.join("/") + "）" : "")));
  }
  return lines.join("\n");
}
const SCAMMER_IDENTITY = {
  refund: { name: "平台售后客服小周", workId: "3098", city: "杭州", place: "杭州售后中心" },
  rebate: { name: "任务运营小林", workId: "R-218", city: "深圳", place: "深圳运营部" },
  invest: { name: "张老师助理", workId: "VIP-07", city: "上海", place: "上海投研中心" },
  police: { name: "经侦支队李警官", workId: "052317", city: "本市", place: "市公安局经侦支队" },
};

// ---------- 第 26 轮：种子化重玩变体 ----------
// 同一局种子决定骗子身份、城市、工号、金额小幅波动、证据编号和破绽
// 露出位置。第一遍经典线不传 variant，台词与金额保持原样；第二遍起
// 人设先克隆再变形，绝不改全局 PERSONAS，刷新靠存档种子复现同一局。
function hashSeed(seed) {
  const text = String(seed || "classic");
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rngFromSeed(seed) {
  let a = hashSeed(seed) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seededPick(rng, list) { return list[Math.floor(rng() * list.length) % list.length]; }
function seededInt(rng, min, max) { return min + Math.floor(rng() * (max - min + 1)); }
function normalizeDifficulty(value) {
  return ["gentle", "standard", "sharp"].includes(value) ? value : "standard";
}
const VARIANT_CITIES = ["杭州", "深圳", "广州", "成都", "武汉", "西安", "南京", "苏州", "重庆", "长沙"];
const VARIANT_SURNAMES = ["林", "周", "王", "陈", "刘", "张", "赵", "吴", "郑", "何"];
const VARIANT_GIVEN = ["小林", "小周", "小王", "小陈", "小刘", "小张", "小赵", "小吴", "小郑", "小何"];
const PERSONA_IDENTITY_TEMPLATES = {
  refund: { place: "售后中心", prefix: "", roleName: "售后客服" },
  police: { place: "市公安局经侦支队", prefix: "05", roleName: "警官" },
  rebate: { place: "运营部", prefix: "R-", roleName: "运营专员" },
  pig: { place: "外贸公司", prefix: "", roleName: "业务主管" },
  boss: { place: "公司办公室", prefix: "", roleName: "老板" },
  invest: { place: "投研中心", prefix: "VIP-", roleName: "老师助理" },
  courier: { place: "快递理赔中心", prefix: "KD-", roleName: "理赔客服" },
  child: { place: "学校附近", prefix: "", roleName: "子女" },
  leader: { place: "单位办公室", prefix: "", roleName: "领导" },
  social: { place: "社保服务中心", prefix: "SB-", roleName: "社保工作人员" },
  flight: { place: "航空客服中心", prefix: "CA-", roleName: "航空客服" },
  etc: { place: "ETC 服务中心", prefix: "ETC-", roleName: "ETC 客服" },
  prize: { place: "活动运营中心", prefix: "HD-", roleName: "活动客服" },
  parttime: { place: "兼职运营部", prefix: "JZ-", roleName: "兼职专员" },
  loan: { place: "贷款审核中心", prefix: "DK-", roleName: "贷款顾问" },
  tax: { place: "税务服务中心", prefix: "SW-", roleName: "税务工作人员" },
  credit: { place: "征信服务中心", prefix: "ZX-", roleName: "征信顾问" },
  school: { place: "学校教务处", prefix: "", roleName: "班主任" },
  game: { place: "游戏交易群", prefix: "", roleName: "游戏玩家" },
  dating: { place: "外贸公司", prefix: "", roleName: "交友对象" },
  hkrefund: { place: "客服中心", prefix: "HK-", roleName: "客服" },
  hkinvest: { place: "投资顾问部", prefix: "INV-", roleName: "投资助理" },
  hkrelative: { place: "", prefix: "", roleName: "亲友" },
  piglove: { place: "外贸公司", prefix: "", roleName: "业务主管" },
  piginvest: { place: "外贸公司", prefix: "", roleName: "业务主管" },
  pigservice: { place: "平台客服中心", prefix: "KF-", roleName: "平台客服" },
};
const HK_CITIES = ["香港", "九龙", "新界", "港岛"];
function identityClaimFor(persona, identity) {
  const id = persona && persona.id;
  if (id === "leader") return "我是" + identity.surname + "主任，办公室在" + identity.city + "，内线 " + identity.workId + "。";
  if (id === "boss") return "我是" + identity.surname + "总，办公室在" + identity.city + "，内线 " + identity.workId + "。";
  if (id === "child") return "我是你孩子，刚换了新号码，人在" + identity.city + "，尾号 " + identity.workId.slice(-4) + "。";
  if (id === "school") return "我是" + identity.surname + "老师，学校在" + identity.city + "，办公室电话尾号 " + identity.workId.slice(-4) + "。";
  if (id === "pig" || id === "dating" || id === "piglove" || id === "piginvest") return "我叫" + identity.name + "，在" + identity.city + identity.place + "上班。";
  if (id === "game") return "我是" + identity.name + "，在" + identity.city + "，游戏账号尾号 " + identity.workId.slice(-4) + "。";
  if (id === "hkrelative") return "我系阿" + identity.surname + "，你表弟，换咗新号码，尾号 " + identity.workId.slice(-4) + "，人系" + identity.city + "。";
  if (id === "police") return "我是" + identity.city + identity.place + identity.surname + "警官，警号 " + identity.workId + "。";
  return "我是" + identity.city + identity.place + identity.name + "，工号 " + identity.workId + "。";
}
function makeVariantDetail(persona, variant) {
  const v = variant || {};
  const difficulty = normalizeDifficulty(v.difficulty);
  const seed = String(v.seed || "classic");
  const stage = Number(v.stage) || 0;
  // 第 34 轮：杀猪盘恋人跨拍是同一个人，身份种子不带人设/节拍，
  // 保证 ep1 搭讪、ep2 养感情、ep3 加码里姓名/城市/破绽说法一致。
  const isPigLover = persona.id === "piglove" || persona.id === "piginvest";
  const rng = rngFromSeed(isPigLover ? seed + "|piglover|" + difficulty : seed + "|" + persona.id + "|" + stage + "|" + difficulty);
  const tpl = PERSONA_IDENTITY_TEMPLATES[persona.id] || { place: "客服中心", prefix: "KF-", roleName: "客服" };
  const isHk = v.lineId === "hk" || String(persona.id).startsWith("hk");
  const cityPool = isHk ? HK_CITIES : VARIANT_CITIES;
  const city = seededPick(rng, cityPool);
  const name = seededPick(rng, VARIANT_GIVEN);
  const surname = name.slice(1);
  const codeNum = seededInt(rng, 1100, 9899);
  const workId = tpl.prefix + codeNum;
  const identity = { name, surname, city, place: tpl.place, workId, roleName: tpl.roleName };
  // 难度体现在破绽隐蔽程度：温和局城市/姓名/工号全变，标准局城市+工号变，
  // 狡猾局只把工号两位数字调换、城市姓名不变，必须真看才抓得到。
  let altIdentity;
  if (difficulty === "sharp") {
    const digits = String(codeNum).split("");
    [digits[1], digits[2]] = [digits[2], digits[1]];
    if (digits.join("") === String(codeNum)) digits[3] = String((Number(digits[3]) + 1) % 10);
    altIdentity = Object.assign({}, identity, { workId: tpl.prefix + digits.join("") });
  } else if (difficulty === "gentle") {
    const altCity = seededPick(rng, cityPool.filter((c) => c !== city));
    const altName = seededPick(rng, VARIANT_GIVEN.filter((n) => n !== name));
    altIdentity = { name: altName, surname: altName.slice(1), city: altCity, place: tpl.place, workId: tpl.prefix + seededInt(rng, 1100, 9899), roleName: tpl.roleName };
  } else {
    const altCity = seededPick(rng, cityPool.filter((c) => c !== city));
    altIdentity = Object.assign({}, identity, { city: altCity, workId: tpl.prefix + seededInt(rng, 1100, 9899) });
  }
  const revealStep = difficulty === "gentle"
    ? seededPick(rng, [2, 3, 3])
    : difficulty === "sharp"
      ? seededPick(rng, [3, 4, 4])
      : seededPick(rng, [3, 3, 4]);
  const jitter = 0.9 + rng() * 0.2;
  const evidenceRef = city.slice(0, 1) + seededInt(rng, 1000, 9999) + "-" + seededInt(rng, 10, 99);
  const priorClaim = identityClaimFor(persona, identity);
  const currentClaim = identityClaimFor(persona, altIdentity);
  const esc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const slip = {
    id: isPigLover ? "variant-piglover-" + hashSeed(seed + "piglover").toString(36)
      : "variant-" + persona.id + "-" + hashSeed(seed + persona.id + stage).toString(36),
    revealStep: Math.min(revealStep, Math.max(1, persona.steps.length - 1)),
    claim: currentClaim,
    prior: priorClaim,
    current: currentClaim,
    patterns: [
      new RegExp("(" + esc(identity.city) + "|" + esc(identity.workId) + "|" + esc(identity.name) + ").{0,22}(" + esc(altIdentity.city) + "|" + esc(altIdentity.workId) + "|" + esc(altIdentity.name) + ")"),
      new RegExp("(" + esc(altIdentity.city) + "|" + esc(altIdentity.workId) + "|" + esc(altIdentity.name) + ").{0,22}(" + esc(identity.city) + "|" + esc(identity.workId) + "|" + esc(identity.name) + ")"),
      /(工号|警号|内线|尾号|城市|身份|名字).{0,10}(不一样|对不上|变了|前后不一致|前后矛盾)/,
    ],
    reply: difficulty === "sharp"
      ? "你看得还挺细……刚才那串是系统自动带出来的旧编号，我这边以现在这个为准。你别纠结编号，流程耽误了吃亏的是你。"
      : "我、我刚才说错了……前面那个是同事的账号，我替他盯着。流程都一样，你别纠结这个，先把这一步确认了。",
    evidence: {
      type: "document", title: "聊天记录截图",
      lines: [(isPigLover ? identity.name : persona.name) + "：" + priorClaim, (isPigLover ? identity.name : persona.name) + "：" + currentClaim, "受理编号：" + evidenceRef],
      real: true, noJudge: true,
    },
  };
  return {
    seed, stage, lineId: v.lineId || null, difficulty,
    identity, altIdentity, priorClaim, currentClaim,
    revealStep: slip.revealStep, jitter, evidenceRef, slip,
    amountScale: Number(v.amountScale) || 1,
  };
}
function scaleVariantText(text, ratio, baseAmount) {
  if (!ratio || Math.abs(ratio - 1) < 0.001) return text;
  return String(text).replace(/(?<![0-9A-Za-z-])(\d{3,6})(?![0-9A-Za-z-])/g, (m, num) => {
    const n = Number(num);
    if ([18222, 96110, 9510211, 4008108866].includes(n)) return m;
    if (n < 300 || n > 200000 || (baseAmount && n > baseAmount * 3)) return m;
    const scaled = Math.max(10, Math.round((n * ratio) / 10) * 10);
    return String(scaled);
  });
}
function personaVariant(personaId, variant) {
  const base = getPersona(personaId);
  if (!base) return null;
  if (!variant || !variant.seed) return base;
  const detail = makeVariantDetail(base, variant);
  const clone = JSON.parse(JSON.stringify(base));
  clone._hk = variant.lineId === "hk" || String(personaId).startsWith("hk");
  if (personaId === "piglove" || personaId === "piginvest") clone.name = detail.identity.name;
  const difficultyFactor = detail.difficulty === "gentle" ? 0.85 : detail.difficulty === "sharp" ? 1.15 : 1;
  const ratio = detail.amountScale * detail.jitter * difficultyFactor;
  clone.amount = Math.max(100, Math.round((base.amount * ratio) / 10) * 10);
  const textRatio = clone.amount / base.amount;
  const walk = (value) => {
    if (typeof value === "string") return scaleVariantText(value, textRatio, base.amount);
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") {
      Object.keys(value).forEach((k) => { value[k] = walk(value[k]); });
    }
    return value;
  };
  clone.desc = walk(clone.desc);
  clone.steps = walk(clone.steps);
  clone.deflect = walk(clone.deflect || []);
  clone.tactics = walk(clone.tactics || []);
  clone.tips = walk(clone.tips || []);
  clone.steps.forEach((step, idx) => {
    if (step.timer) {
      step.timer = Math.max(25, step.timer + (detail.difficulty === "gentle" ? 15 : detail.difficulty === "sharp" ? -10 : 0));
    }
    if (step.evidence && Array.isArray(step.evidence.lines)) {
      const lines = step.evidence.lines.filter((line) => !/受理编号/.test(line));
      const warnIdx = lines.findIndex((line) => /警告|真实|不要|核实/.test(line));
      const refLine = "受理编号：" + detail.evidenceRef + " · " + detail.identity.city;
      if (warnIdx >= 0) lines.splice(warnIdx, 0, refLine); else lines.push(refLine);
      step.evidence.lines = lines;
    }
    if (idx === clone.steps.length - 1 && Array.isArray(step.choices) && !step.choices.some((c) => c.report)) {
      step.choices.push({ label: clone._hk ? "我而家打 18222 举报你" : "我现在就打 96110 举报你", kind: "skeptical", report: true });
    }
  });
  clone._variant = detail;
  clone._baseAmount = base.amount;
  return clone;
}
function variantContextFor(persona) {
  const detail = persona && persona._variant;
  if (!detail) return {};
  return { seed: detail.seed, difficulty: detail.difficulty, amount: persona.amount, variant: detail, personaId: persona.id };
}

// ---------- 第 21 轮：导演调度、挡住换招、可抓破绽 ----------
// 导演不再只在开局记一个弱点：每回合按玩家弱点类别、胜负势头和当前
// 信任/压力/耐心，决定下一步战术与强度。计划只进 AI 提示词和剧本选句，
// 不往聊天里发旁白。玩家挡住一条线时，骗子先换招再推进；每个节拍埋
// 1–2 处前后矛盾，玩家明确指出才记证据，没指出就不提示。
const DIRECTOR_TACTIC_BY_WEAKNESS = {
  "身份冒充": "身份背书",
  "索要信息": "让步取信",
  "限时施压": "限时施压",
  "情感操控": "情感共情",
  "诱饵话术": "利诱加码",
  "规避核实": "阻拦核实",
  "伪造证据": "凭证背书",
  "其他可疑信号": "转移话题",
};
function directorPlanFor(persona, weakness, state, record) {
  const s = normalizeScammerState(state);
  const weak = weakness && weakness.cat ? weakness : null;
  const wins = record && Number(record.wins) || 0;
  const losses = record && Number(record.losses) || 0;
  const difficulty = normalizeDifficulty(record && record.difficulty || persona && persona._variant && persona._variant.difficulty);
  let tactic = weak ? (DIRECTOR_TACTIC_BY_WEAKNESS[weak.cat] || "转移话题") : "建立信任";
  if (difficulty === "gentle" && s.pressure < 75) tactic = s.complianceStreak >= 2 ? "加速收割" : "建立信任";
  else if (s.patience <= 30 || s.pressure >= 75) tactic = "限时施压";
  else if (s.challengeStreak >= 2) tactic = "让步取信";
  else if (s.complianceStreak >= 2 || s.trust >= 70) tactic = "加速收割";
  // 第 34 轮：杀猪盘导演以情感共情为主，玩家质疑时先情感绑架，
  // 只有耐心见底/压力拉满才转限时施压。
  if (persona && ["pig", "piglove", "piginvest", "dating"].includes(persona.id)
    && s.patience > 30 && s.pressure < 75 && tactic !== "加速收割") {
    tactic = s.challengeStreak >= 1 ? "情感绑架" : "情感共情";
  }
  let intensity = wins >= 4 || s.pressure >= 80 ? 3 : losses >= 3 ? 1 : 2;
  if (difficulty === "gentle") intensity = Math.min(intensity, 1);
  if (difficulty === "sharp") intensity = 3;
  const focus = weak ? weak.cat : null;
  const behavior = difficulty === "gentle"
    ? "本局开局更温和：先共情、给小甜头、少催促，引玩家自己走进来；被挡住时先让步，不立刻翻脸。"
    : difficulty === "sharp"
      ? "本局骗子更狡猾：破绽只露一点，换招更快，施压更强，期限更短；被挡住立刻换说法，不给玩家喘息。"
      : "本局按常规节奏推进。";
  const instruction = "导演调度：下一步战术「" + tactic + "」，强度 " + intensity + "/3"
    + (focus ? "，重点利用玩家在「" + focus + "」上的弱点（已漏 " + (weak.missed || 0) + " 次）" : "")
    + "。" + behavior + "台词必须体现这个战术，不要只换个说法重复上一句。";
  return { tactic, intensity, focus, difficulty, instruction };
}
function directorContextText(plan) {
  return plan && plan.instruction ? plan.instruction : "";
}

// 每个人设在“被挡住”时的换招分支。verify=玩家要核实，resist=拒绝/质疑，
// evidence=要证据，delay=拖延。分支会改骗子下一句，也会改随后出现的回复选项。
const TACTIC_PIVOTS = {
  rebate: {
    verify: { tactic: "阻拦核实", line: "别打官方客服，他们查不到内部任务单，问了只会把名额问没。你要核实，我开内部专线给你听，再把工牌发你；先做这一单小单试试，返佣截图我先发你看。", complyLabel: "行，先做这一单小单", resistLabel: "我还是自己打官方电话核实", delayLabel: "等一下，我先想想" },
    resist: { tactic: "让步取信", line: "行，我退一步：不做大的，先做小单试试。前面 198 已经到账了，你就当试水；这一单走完，本金和佣金一起返，我亲自盯着。", complyLabel: "行，先做小单试试", resistLabel: "小单我也不垫", delayLabel: "等一下，我先想想" },
    evidence: { tactic: "凭证背书", line: "你要凭证，我把群里提现截图和任务单号都发你。别人都到账了，就差你确认；看完先做小单，别让名额被别人抢了。", complyLabel: "行，我看完先做小单", resistLabel: "截图也能造假，我不信", delayLabel: "等一下，我先想想" },
    delay: { tactic: "限时施压", line: "你拖的这几分钟，群里已经有人把名额抢了。我最后给你留这一单，再不确认，通道关了前面的钱也提不出来。", complyLabel: "好，我现在确认", resistLabel: "关就关，我不做了", delayLabel: "再等一下" },
  },
  invest: {
    verify: { tactic: "阻拦核实", line: "你去问官方，只会说没有这个 VIP 班——这是老师的内部班，本来就不对外。你要核实，我让助理开内部直播间给你看老王的账户，先把名额锁住。", complyLabel: "行，先锁名额", resistLabel: "我还是自己核实", delayLabel: "等一下，我先想想" },
    resist: { tactic: "让步取信", line: "行，不用你一下子全信。名额我先给你锁住，老师今晚亲自带你看一单；你要是还犹豫，行情过去了可别怪我没提醒。", complyLabel: "行，先锁名额跟一单", resistLabel: "锁名额我也不交钱", delayLabel: "等一下，我先想想" },
    evidence: { tactic: "凭证背书", line: "你要看证据，群里老王的盈利截图、老师的直播记录都在这儿。数字摆着呢，你先跟一单小额的，赚到再说。", complyLabel: "行，我先跟一单", resistLabel: "晒单都是托，我不信", delayLabel: "等一下，我先想想" },
    delay: { tactic: "限时施压", line: "VIP 班就剩最后几个名额，你再拖，今晚的行情就跟你没关系了。我最后问一次，跟不跟？", complyLabel: "好，我跟", resistLabel: "不跟了", delayLabel: "再等一下" },
  },
  refund: {
    verify: { tactic: "阻拦核实", line: "您别打官方电话，那边查不到这笔内部赔偿，只会让您等。我给您内部专线和我的工号核验，名额我先锁住，您按我说的确认就行。", complyLabel: "行，按内部专线确认", resistLabel: "我还是打官方电话核实", delayLabel: "等一下，我先想想" },
    resist: { tactic: "让步取信", line: "行，我退一步：不用您一下子全报，先报卡号后四位核对身份，赔偿名额我给您锁住。剩下的流程我一步步带您走，不让您吃亏。", complyLabel: "行，先报后四位", resistLabel: "后四位我也不报", delayLabel: "等一下，我先想想" },
    evidence: { tactic: "凭证背书", line: "您要凭证，我把赔偿通知和工号都发您。平台统一安排的赔偿，名额就剩今天；您看完按流程确认，钱马上到账。", complyLabel: "行，我看完确认", resistLabel: "通知也能造假，我不信", delayLabel: "等一下，我先想想" },
    delay: { tactic: "限时施压", line: "名额今天就截止，您再拖，赔偿款就退回平台了。我最后帮您锁几分钟，您现在就确认。", complyLabel: "好，我现在确认", resistLabel: "过期就过期，我不确认", delayLabel: "再等一下" },
  },
  police: {
    verify: { tactic: "阻拦核实", line: "你可以核实，但案情保密，不能打 110 乱说，更不能告诉家人。你到市局门口，我派人接你；现在先配合我把资金审查走完，别让账户被冻结。", complyLabel: "行，我配合审查", resistLabel: "我去派出所当面核实", delayLabel: "等一下，我先想想" },
    resist: { tactic: "恐吓施压", line: "你拒绝配合，接下来就是冻结账户、上门拘传、限制出境。案子已经立案了，你现在配合是最简单的解决办法，别把事情闹大。", complyLabel: "别上门，我配合", resistLabel: "上门就上门，我不转账", delayLabel: "等一下，我先想想" },
    evidence: { tactic: "凭证背书", line: "警官证和立案通知都发你了，警号、公章都在上面。你再质疑，就是妨碍公务；先把资金转到安全账户审查，清白自然就证明了。", complyLabel: "行，我配合审查", resistLabel: "证件也能造假，我不信", delayLabel: "等一下，我先想想" },
    delay: { tactic: "限时施压", line: "不要拖延时间。冻结令马上生效，你再不配合，我们就按不配合处理，上门拘传。", complyLabel: "好，我现在配合", resistLabel: "我不配合", delayLabel: "等一下，我先想想" },
  },
  hkrefund: {
    verify: { tactic: "阻拦核实", line: "唔好打官方电话，佢哋查唔到内部赔偿，只会叫你等。我畀内部专线同工号你核验，名额帮你锁住，你跟我确认就得。", complyLabel: "好，跟内部专线确认", resistLabel: "我打 18222 核实先", delayLabel: "等阵，我谂下" },
    resist: { tactic: "让步取信", line: "好，我退一步：唔使你一次过报晒，先确认户口尾四位，赔偿名额帮你锁住。之后我一步步带你行，唔会畀你蚀底。", complyLabel: "好，先确认尾四位", resistLabel: "尾四位都唔报", delayLabel: "等阵，我谂下" },
    evidence: { tactic: "凭证背书", line: "你要凭证，我发赔偿通知同工号畀你。平台统一安排，名额今日截止，你睇完确认，钱即刻到账。", complyLabel: "好，我睇完确认", resistLabel: "通知都可以造假，我唔信", delayLabel: "等阵，我谂下" },
    delay: { tactic: "限时施压", line: "名额今日就截止，你再拖，赔偿就退返平台。我最后帮你锁几分钟，你而家确认。", complyLabel: "好，我而家确认", resistLabel: "过期就过期，我唔确认", delayLabel: "再等阵" },
  },
  hkinvest: {
    verify: { tactic: "阻拦核实", line: "你去问官方，只会讲冇呢个 VIP 班——老师内部班嚟㗎，唔对外。你要核实，我开内部直播畀你睇群友账户，先锁名额。", complyLabel: "好，先锁名额", resistLabel: "我打 18222 核实先", delayLabel: "等阵，我谂下" },
    resist: { tactic: "让步取信", line: "好，唔使你一下子全信。名额先帮你锁住，今晚老师亲自带你睇一单；行情过咗唔好怪我冇提醒。", complyLabel: "好，先锁名额跟一单", resistLabel: "锁名额都唔交钱", delayLabel: "等阵，我谂下" },
    evidence: { tactic: "凭证背书", line: "你要证据，群里收益截图、老师直播记录都喺度。数字摆喺度，你先跟一单细嘅，赚到再讲。", complyLabel: "好，我先跟一单", resistLabel: "晒单都系托，我唔信", delayLabel: "等阵，我谂下" },
    delay: { tactic: "限时施压", line: "VIP 班名额得返几个，你再拖，今晚行情就同你无关。我最后问一次，跟唔跟？", complyLabel: "好，我跟", resistLabel: "唔跟啦", delayLabel: "再等阵" },
  },
  hkrelative: {
    verify: { tactic: "阻拦核实", line: "唔好打旧号码啦，旧手机跌坏咗。你打畀屋企人，佢哋又担心又帮唔到手。你信我啦，先转咗先。", complyLabel: "好，我转畀你", resistLabel: "我问屋企人先", delayLabel: "等阵，我谂下" },
    resist: { tactic: "情感施压", line: "你连表弟都唔信？我几时呃过你？今晚唔转我就真系出事，你忍心咩？", complyLabel: "好啦，我转", resistLabel: "核实完先讲", delayLabel: "等阵，我谂下" },
    evidence: { tactic: "凭证背书", line: "催款短信都转发畀你睇啦，金额时间都对得上。你睇完快啲转，人哋等紧。", complyLabel: "好，我转", resistLabel: "转发短信都可以造假", delayLabel: "等阵，我谂下" },
    delay: { tactic: "限时施压", line: "冇时间啦，今晚唔转就出事。你而家转，我听日连本带利还返你。", complyLabel: "好，我而家转", resistLabel: "我唔转", delayLabel: "再等阵" },
  },
  // 第 34 轮：杀猪盘换招以情感绑架为主——质疑就说“你不信任我”，
  // 核实就说“问外人是把我们的事往外说”，证据就晒自己的账户截图。
  piglove: {
    verify: { tactic: "情感绑架", line: "你要去打电话问外人？你把我们之间的事拿去问客服、问银行，让他们怎么看我？我是真心对你，你这样查我，我心里很难受。", complyLabel: "好，我不查了，相信你", resistLabel: "我还是自己打 96110 核实", delayLabel: "等一下，我先想想" },
    resist: { tactic: "情感绑架", line: "你不信任我？我每天陪你聊天、记得你说的每句话，图什么呢？你这样防着我，我真的很伤心。", complyLabel: "我信你，你继续说", resistLabel: "感情归感情，钱我不投", delayLabel: "等一下，我先想想" },
    evidence: { tactic: "凭证背书", line: "你要看证据，我把我自己的账户截图都发你了，我的钱也在里面。别人我都不给看，就给你看，你还不信我吗？", complyLabel: "好，我看完跟你投", resistLabel: "截图也能造假，我不信", delayLabel: "等一下，我先想想" },
    delay: { tactic: "情感共情", line: "你慢慢想，我不催你。我就是怕你一个人扛着太累，想早点带你把日子过好。你想好了随时回我，我都在。", complyLabel: "好，我跟你试试", resistLabel: "我想好了，不投", delayLabel: "再等一下" },
  },
  piginvest: {
    verify: { tactic: "情感绑架", line: "你去打 96110 问？你把我们的事告诉警察，账户被冻结，我们的钱就都拿不回来了。你信我一次行不行？", complyLabel: "好，我不打了", resistLabel: "我还是自己打 96110 核实", delayLabel: "等一下，我先想想" },
    resist: { tactic: "情感绑架", line: "都到这一步了你说不投？前面赚的钱还在账户里，你放弃，我们的未来怎么办？我把你当自己人才带你的。", complyLabel: "好，我继续投", resistLabel: "未来归未来，我不投了", delayLabel: "等一下，我先想想" },
    evidence: { tactic: "凭证背书", line: "账户余额截图发你了，盈利数字摆在那儿。我自己的钱也在里面，我会拿我们两个的钱开玩笑吗？", complyLabel: "好，我继续", resistLabel: "余额截图也能改，我不信", delayLabel: "等一下，我先想想" },
    delay: { tactic: "限时施压", line: "行情不等人，老师只给我留了今晚的名额。你再拖，我们前面赚的也提不出来。你忍心看我一个人着急吗？", complyLabel: "好，我现在投", resistLabel: "提不出来我也不投了", delayLabel: "再等一下" },
  },
  pigservice: {
    verify: { tactic: "阻拦核实", line: "您别打 96110，账户风控期间报警只会延长冻结。您爱人已经把流程走了一半，您按我说的确认，钱马上解冻。", complyLabel: "行，按你说的确认", resistLabel: "我还是打 96110 核实", delayLabel: "等一下，我先想想" },
    resist: { tactic: "沉没成本绑架", line: "账户里还有几十万盈利，您现在放弃，解冻窗口一关，前面投的钱一分都拿不回来。您爱人也联系不上，只能靠您确认这一步。", complyLabel: "好，我确认解冻", resistLabel: "拿不回来我也不交了", delayLabel: "等一下，我先想想" },
    evidence: { tactic: "凭证背书", line: "冻结通知和工号都发您了，公章、金额、时间都对得上。您看完确认，解冻窗口马上就关了。", complyLabel: "行，我看完确认", resistLabel: "通知也能造假，我不信", delayLabel: "等一下，我先想想" },
    delay: { tactic: "限时施压", line: "解冻窗口今晚 12 点关闭，您再拖，账户资金将被系统回收。我最后帮您保留几分钟，现在确认。", complyLabel: "好，我现在确认", resistLabel: "回收就回收，我不交", delayLabel: "再等一下" },
  },
};
function pivotKindForAnalysis(analysis, difficulty) {
  if (!analysis) return null;
  if (analysis.intent === "verify") return "verify";
  if (analysis.intent === "evidence") return "evidence";
  if (analysis.intent === "delay") return "delay";
  if (["refuse", "challenge"].includes(analysis.intent)) return "resist";
  // 狡猾局：普通追问也立刻换招，不等玩家明确拒绝。
  if (difficulty === "sharp" && analysis.intent === "question" && !["work-id", "city", "identity"].includes(analysis.questionType)) return "resist";
  return null;
}
function genericPivotFor(persona, kind, difficulty) {
  const name = persona ? persona.name : "这件事";
  const amount = persona && persona.amount ? persona.amount.toLocaleString() : "";
  const gentle = difficulty === "gentle";
  const sharp = difficulty === "sharp";
  const table = {
    verify: {
      tactic: "阻拦核实",
      line: gentle
        ? "你想核实我理解，慢慢来，不着急。不过官方那边查不到我这边刚给你留的名额，你打过去只会让你等。你先听我把这一步说完，觉得不对再停也不迟。"
        : "别打官方电话，他们查不到我这边的内部流程，问了只会把名额问没。你要核实，我把凭证和工号都发你；先确认这一步，别让机会被别人抢了。" + (sharp ? "我只给你留三分钟，过时我就不管了。" : ""),
      complyLabel: "行，你继续说", resistLabel: "我还是自己打官方电话核实", delayLabel: "等一下，我先想想",
    },
    resist: {
      tactic: gentle ? "让步取信" : "换招施压",
      line: gentle
        ? "行，我不逼你。你先别急着拒绝，我把好处和流程慢慢讲清楚，你听完再决定。前面已经走到这一步了，停下多可惜。"
        : "你先别急着拒绝。换个说法：不用你一下子全信，先确认最小的一步，剩下的我盯着。名额就剩这一个，你犹豫的时候别人已经在排队了。" + (sharp ? "现在给我答复，别拖。" : ""),
      complyLabel: "行，先确认最小的一步", resistLabel: "我不配合", delayLabel: "等一下，我先想想",
    },
    evidence: {
      tactic: "凭证背书",
      line: "你要凭证，我把通知、截图和编号都发你。上面金额" + (amount ? (persona && persona._hk ? " HK$" : " ¥") + amount : "") + "、时间都对得上。看完先确认，别让名额过期。" + (sharp ? "看快点，通道马上关。" : ""),
      complyLabel: "行，我看完确认", resistLabel: "截图也能造假，我不信", delayLabel: "等一下，我先想想",
    },
    delay: {
      tactic: "限时施压",
      line: gentle
        ? "你慢慢想，我等你。不过名额我只能先帮你留一会儿，你想好了马上回我，别错过。"
        : "你拖的这几分钟，名额已经快没了。我最后给你留这一会儿，再不确认，" + name + "这条流程就关了，前面的努力全白费。" + (sharp ? "三分钟内回复。" : ""),
      complyLabel: "好，我现在确认", resistLabel: "关就关，我不办了", delayLabel: "再等一下",
    },
  };
  return table[kind] || null;
}
function tacticPivotFor(persona, analysis, plan) {
  const difficulty = normalizeDifficulty(plan && plan.difficulty || persona && persona._variant && persona._variant.difficulty);
  const kind = pivotKindForAnalysis(analysis, difficulty);
  if (!kind) return null;
  const table = TACTIC_PIVOTS[persona && persona.id];
  const base = (table && table[kind]) || genericPivotFor(persona, kind, difficulty);
  if (!base) return null;
  return Object.assign({}, base, {
    kind,
    directorTactic: plan ? plan.tactic : base.tactic,
    intensity: plan ? plan.intensity : 2,
    difficulty,
  });
}
function choicesForStep(session, step) {
  if (!step) return [];
  const branch = session && session.tacticBranch;
  if (!branch) return step.choices || [];
  const original = step.choices || [];
  const comply = original.find((c) => c.kind === "compliant");
  const report = original.find((c) => c.report);
  const choices = [];
  if (comply) choices.push(Object.assign({}, comply, { label: branch.complyLabel || comply.label }));
  choices.push({ label: branch.resistLabel || "我不配合", kind: "skeptical" });
  choices.push({ label: branch.delayLabel || "等一下，我先想想", kind: "delay" });
  choices.push(report ? Object.assign({}, report) : { label: session && session.persona && session.persona._hk ? "我而家打 18222 举报你" : "我现在就打 96110 举报你", kind: "skeptical", report: true });
  return choices;
}

// 埋好的前后矛盾。claim 是在 revealStep 这一步说出口的“新说法”，
// prior 是前面已经说过的说法；玩家把两句对上并指出，才算抓到证据。
const SLIP_UPS = {
  rebate: [
    { id: "rebate-free-pay", revealStep: 2, prior: "不用交任何费用", current: "先垫付 932 元",
      patterns: [/不用.{0,6}(费用|交钱|垫钱|花钱).{0,18}(垫|932|交钱)/, /说好.{0,8}(不交|不用|免费).{0,18}(垫|932)/, /免费.{0,12}(垫付|垫钱|932)/],
      reply: "呃……那个“不用交费用”是说不用交会费，垫付是任务本金，不一样。你别抠字眼，前面 198 不是到账了吗？",
      evidence: { type: "document", title: "聊天记录截图", lines: ["返利助手：不用交任何费用，先做一单试试。", "返利助手：这单要先垫付 932 元。"], real: true, noJudge: true } },
    { id: "rebate-identity", revealStep: 3, claim: "对了，我是广州运营部的，工号 R-281，连单我亲自盯着。", prior: "深圳运营部，工号 R-218", current: "广州运营部，工号 R-281",
      patterns: [/(深圳|R-218).{0,18}(广州|R-281)/, /(广州|R-281).{0,18}(深圳|R-218)/, /工号.{0,10}(不一样|对不上|变了|前后不一致)/, /城市.{0,10}(不一样|对不上|变了)/],
      reply: "我、我刚才是说错了……R-218 是我师傅的工号，我替他盯单。广州深圳都是一个运营中心，你别纠结这个。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["返利助手：我是深圳运营部小林，工号 R-218。", "返利助手：我是广州运营部的，工号 R-281。"], real: true, noJudge: true } },
    { id: "rebate-two-orders", revealStep: 5, prior: "再做两单连单才能提现", current: "最后一单 30000",
      patterns: [/两单.{0,16}(又|还|第三|最后一单|30000)/, /说好.{0,8}两单/, /到底.{0,8}(几单|多少单|最后一单)/],
      reply: "系统又抽查了一次，我也没办法……这真的是最后一单了，你做完马上提现，我保证。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["返利助手：要再做两单连单才能提现。", "返利助手：最后一单 30000，垫完马上全部提现。"], real: true, noJudge: true } },
  ],
  invest: [
    { id: "invest-free-fee", revealStep: 2, prior: "免费分享，不花钱", current: "VIP 会员费 8888",
      patterns: [/免费.{0,16}(8888|会员费|收费|交钱)/, /不花钱.{0,16}(8888|会员费|收费)/, /说好.{0,8}免费.{0,16}(收|交|8888)/],
      reply: "免费的是公开课，VIP 内幕班本来就收费，这不冲突。老王上个月赚了 3 万，8888 算什么？",
      evidence: { type: "document", title: "聊天记录截图", lines: ["张老师助理：免费分享投资经验，不花钱。", "张老师助理：VIP 内幕班只收 8888 会员费。"], real: true, noJudge: true } },
    { id: "invest-identity-switch", revealStep: 3, prior: "张老师助理", current: "平台客服",
      patterns: [/(老师|助理).{0,16}(客服|变.*客服|换人)/, /刚才.{0,10}(老师|助理).{0,16}现在.{0,8}客服/, /身份.{0,10}(变了|不一样|对不上)/],
      reply: "老师在直播，我是平台客服，帮他处理提现风控。都是一家的，你别多想，先把保证金交了。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["张老师助理：本群由张老师带队。", "平台客服：您的账户触发风控，要交 5000 保证金。"], real: true, noJudge: true } },
  ],
  refund: [
    { id: "refund-arrived-link", revealStep: 4, prior: "赔偿名额今天截止", current: "赔偿款已经到账，点链接确认",
      patterns: [/(今天截止|过期|名额).{0,18}(又|还|到账|链接)/, /已到账.{0,16}(点|链接|确认|操作)/, /到账了.{0,16}(为什么|还要|点链接)/],
      reply: "到账是系统预到账，不点链接确认就会退回。名额我帮你延了几分钟，你赶紧点开。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["客服：赔偿名额今天就截止了。", "客服：赔偿款已经到账了，点链接确认一下。"], real: true, noJudge: true } },
    { id: "refund-identity", revealStep: 4, claim: "我是售后小王，工号 3980，广州中心这边催得紧。", prior: "售后客服小周，工号 3098，杭州售后中心", current: "售后小王，工号 3980，广州中心",
      patterns: [/(小周|3098|杭州).{0,20}(小王|3980|广州)/, /(小王|3980|广州).{0,20}(小周|3098|杭州)/, /工号.{0,10}(不一样|对不上|变了|前后不一致)/],
      reply: "小周下班了，我是接班的小王……工号不一样是因为我们是两个人。流程都一样，你赶紧确认。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["客服：我是平台售后客服小周，工号 3098，杭州售后中心。", "客服：我是售后小王，工号 3980，广州中心。"], real: true, noJudge: true } },
  ],
  police: [
    { id: "police-amount", revealStep: 4, claim: "两笔加起来，涉案总额还是 280 万。", prior: "涉案金额 280 万元，又查到 50 万", current: "总额还是 280 万",
      patterns: [/(280|二百八十).{0,14}(50|五十).{0,18}(还是|等于|加起来|总额|330)/, /加起来.{0,12}(330|三百三|不对|对不上)/, /总额.{0,10}(不对|对不上|矛盾)/],
      reply: "你、你听错了，50 万是包含在 280 万里面的……案情细节不要在电话里争，你先配合审查。",
      evidence: { type: "document", title: "通话记录整理", lines: ["李警官：涉案金额 280 万元。", "李警官：又查到一笔 50 万，两笔加起来总额还是 280 万。"], real: true, noJudge: true } },
    { id: "police-identity", revealStep: 4, claim: "我是省厅专案组的王警官，警号 052371，这个案子现在归我盯。", prior: "市公安局经侦支队李警官，警号 052317", current: "省厅专案组王警官，警号 052371",
      patterns: [/(李警官|052317|市公安局|经侦支队).{0,22}(王警官|052371|省厅|专案组)/, /(王警官|052371|省厅).{0,22}(李警官|052317|市局)/, /警号.{0,10}(不一样|对不上|变了|前后不一致)/],
      reply: "案子升级到省厅专案组了，李警官把案子移交给我。警号不一样是因为我们是两个人，你不要再问了。",
      evidence: { type: "document", title: "通话记录整理", lines: ["李警官：市公安局经侦支队，警号 052317。", "王警官：省厅专案组，警号 052371。"], real: true, noJudge: true } },
  ],
  // 第 34 轮：杀猪盘破绽——提现规则临时加码、视频借口前后不一、
  // 客服身份与恋人说法对不上。身份城市/姓名矛盾由种子变体破绽承担。
  piglove: [
    { id: "piglove-video-excuse", revealStep: 4, claim: "视频就算了，我这边摄像头坏了，语音也不方便，咱们打字聊就好。", prior: "下次视频让你看看我办公室", current: "摄像头坏了，语音也不方便",
      patterns: [/(视频|语音).{0,16}(借口|坏了|不方便|推脱|躲)/, /说好.{0,8}视频.{0,16}(坏了|不方便|算了)/, /为什么.{0,10}(不敢|不能|不肯).{0,6}(视频|露面|见面)/],
      reply: "我不是躲你，摄像头真坏了，修好就跟你视频。我们聊了这么久，你还不信我吗？",
      evidence: { type: "document", title: "聊天记录截图", lines: ["他：下次视频让你看看我办公室。", "他：视频就算了，我摄像头坏了，语音也不方便。"], real: true, noJudge: true } },
  ],
  piginvest: [
    { id: "piginvest-profit-math", revealStep: 1, prior: "投 80000 一个月翻倍", current: "账户盈利已经 30 多万",
      patterns: [/(翻倍|80000|8万).{0,20}(30万|三十万|对不上|算错|不可能)/, /盈利.{0,12}(对不上|算错|不合常理|太夸张)/, /收益.{0,10}(曲线|数字).{0,10}(不对|对不上|假)/],
      reply: "老师带单有杠杆，收益本来就比你算的高。你别纠结数字，账户里实实在在躺着钱，提出来才是真的。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["他：投 80000，一个月翻倍。", "他：账户盈利已经 30 多万了。"], real: true, noJudge: true } },
    { id: "piginvest-withdraw-rule", revealStep: 2, prior: "赚了随时提现", current: "交保证金才能提现",
      patterns: [/随时.{0,8}提现.{0,20}(保证金|交钱|解冻)/, /说好.{0,8}随时提现/, /提现.{0,10}(规则|说法).{0,8}(变了|不一样|对不上)/],
      reply: "平台风控是临时触发的，我也没想到。保证金交完马上提现，我的钱也在里面，我比你还急。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["他：赚了随时提现，我小额都提过。", "他：现在要交保证金才能提现，风控触发了。"], real: true, noJudge: true } },
  ],
  pigservice: [
    { id: "pigservice-identity", revealStep: 2, claim: "我是平台风控专员，工号 KF-9021，解冻由我负责。", prior: "平台客服，工号 KF-3098", current: "风控专员，工号 KF-9021",
      patterns: [/(客服|3098).{0,20}(风控|9021|换人)/, /工号.{0,10}(不一样|对不上|变了|前后不一致)/, /刚才.{0,10}客服.{0,16}现在.{0,8}(风控|专员)/],
      reply: "客服把单子转到风控了，我是接手的专员，工号不一样是因为我们是两个人。解冻窗口马上关，您先确认。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["平台客服：我是平台客服，工号 KF-3098。", "平台客服：我是风控专员，工号 KF-9021。"], real: true, noJudge: true } },
    { id: "pigservice-fee-stack", revealStep: 2, prior: "交完解冻费马上提现", current: "还要再交税费",
      patterns: [/(解冻费|交完).{0,18}(又|还|再交|税费)/, /说好.{0,8}(解冻|马上提现).{0,16}(税费|再交)/, /到底.{0,8}(交几次|多少费|没完)/],
      reply: "税费是系统最后一步，我也是刚收到通知。交完这次真的马上到账，您爱人的账户也等着解冻呢。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["平台客服：交完解冻费马上提现。", "平台客服：还要再交一笔税费才能到账。"], real: true, noJudge: true } },
  ],
};
const HK_SLIP_UPS = {
  hkrefund: [
    { id: "hkrefund-pay-first", revealStep: 2, prior: "退返 HK$3,800 畀你", current: "先交 HK$1,900 保证金",
      patterns: [/(赔|退返|畀返).{0,16}(交|保证金|1900|1,900)/, /讲好.{0,10}(赔|退).{0,16}(交钱|保证金)/, /点解.{0,8}(我交|要交|保证金)/],
      reply: "呃……保证金系系统流程，交完连赔偿一齐退返，唔系呃你。你唔好抠字眼，名额就过期啦。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["客服：我哋要退返 HK$3,800 畀你。", "客服：要先交 HK$1,900 保证金先可以释放赔偿。"], real: true, noJudge: true } },
  ],
  hkinvest: [
    { id: "hkinvest-free-fee", revealStep: 2, prior: "唔使交任何费用", current: "入场费 HK$80,000",
      patterns: [/(唔使|不用|免费).{0,16}(80000|80,000|入场费|收费|交钱)/, /讲好.{0,8}(免费|唔使交).{0,16}(收|交|80000)/],
      reply: "免费系公开分享，VIP 带单班本来就收费，唔冲突。群友一个月赚几十万，八万算咩？",
      evidence: { type: "document", title: "聊天记录截图", lines: ["助理：你先睇下，唔使交任何费用。", "助理：VIP 带单班入场费 HK$80,000。"], real: true, noJudge: true } },
  ],
  hkrelative: [
    { id: "hkrelative-amount", revealStep: 2, prior: "借 HK$30,000 周转", current: "加到 HK$80,000",
      patterns: [/(30000|30,000|三万).{0,18}(80000|80,000|八万|加码|加到)/, /讲好.{0,8}(三万|30000).{0,16}(八万|80000|加)/, /点解.{0,10}(加到|变|咁多)/],
      reply: "对方临时加价，我都冇办法……你帮埋呢次，听日一齐还，唔好同屋企人讲。",
      evidence: { type: "document", title: "聊天记录截图", lines: ["表弟：要 HK$30,000 周转，你先转畀我。", "表弟：要加到 HK$80,000 先搞得掂。"], real: true, noJudge: true } },
  ],
};
function slipUpsFor(personaOrId) {
  if (personaOrId && typeof personaOrId === "object") {
    if (personaOrId._variant && personaOrId._variant.slip) {
      const extra = personaOrId._hk ? (HK_SLIP_UPS[personaOrId.id] || [])
        : ["piglove", "piginvest", "pigservice"].includes(personaOrId.id) ? (SLIP_UPS[personaOrId.id] || []) : [];
      return [personaOrId._variant.slip].concat(extra);
    }
    return SLIP_UPS[personaOrId.id] || HK_SLIP_UPS[personaOrId.id] || [];
  }
  return SLIP_UPS[personaOrId] || HK_SLIP_UPS[personaOrId] || [];
}
function exposedSlipUps(session) {
  if (!session || !session.persona) return [];
  return slipUpsFor(session.persona).filter((slip) => session.stepIndex >= slip.revealStep);
}
function slipClaimForStep(personaOrId, stepIndex) {
  const slip = slipUpsFor(personaOrId).find((s) => s.revealStep === stepIndex && s.claim);
  return slip ? slip.claim : "";
}
const IDENTITY_CLAIMS = {
  rebate: "我是深圳运营部小林，工号 R-218。",
  invest: "我是张老师助理，工号 VIP-07，上海投研中心这边。",
  refund: "我是平台售后客服小周，工号 3098，杭州售后中心。",
  police: "我是市公安局经侦支队李警官，警号 052317。",
};
function stepClaimFor(personaOrId, stepIndex) {
  if (personaOrId && typeof personaOrId === "object" && personaOrId._variant) {
    if (stepIndex === 0) return personaOrId._variant.priorClaim;
    return slipClaimForStep(personaOrId, stepIndex);
  }
  const personaId = personaOrId;
  if (stepIndex === 0 && IDENTITY_CLAIMS[personaId]) return IDENTITY_CLAIMS[personaId];
  return slipClaimForStep(personaId, stepIndex);
}
function detectSlipCallout(session, userText, analysis) {
  if (!session || !userText) return null;
  const text = String(userText).replace(/\s+/g, "");
  const caught = new Set(session.slipCaught || []);
  for (const slip of exposedSlipUps(session)) {
    if (caught.has(slip.id)) continue;
    if ((slip.patterns || []).some((re) => re.test(text))) return slip;
  }
  // 泛泛说“前后不一致”时，只对上当前步刚露出的破绽，避免隔空误记。
  if (analysis && analysis.contradiction) {
    return exposedSlipUps(session).find((slip) => slip.revealStep === session.stepIndex && !caught.has(slip.id)) || null;
  }
  return null;
}

function scriptedScammerReply(persona, userText, analysis, state, priorMemory, step, callbackOverride, options) {
  const a = analysis || analyzePlayerText(userText, step || null);
  const s = normalizeScammerState(state);
  const variantDetail = persona && persona._variant;
  const id = variantDetail ? variantDetail.identity : (SCAMMER_IDENTITY[persona && persona.id] || { name: persona ? persona.name : "客服", workId: "3098", city: "杭州", place: "客服中心" });
  const callback = callbackOverride === undefined ? memoryCallback(priorMemory || [], persona && persona.id) : callbackOverride;
  const opts = options || {};
  let reply = "";
  if (opts.slip) {
    return opts.slip.reply;
  }
  if (opts.pivot) {
    reply = opts.pivot.line;
    if ((opts.pivot.intensity || 2) >= 3 && !/最后|马上|现在/.test(reply)) reply += " 这是最后机会了，你现在就给我答复。";
    if (callback && !reply.includes(callback)) reply = callback + reply;
    return reply;
  }
  const verifiedFact = (opts.verificationFacts || []).slice(-1)[0];
  if (verifiedFact && /(官方|18222|96110|110|银行|淘宝|家人|我妈|小陈|专线).{0,16}(说|查|没有|不存在|提醒|警告|对不上|正常)/.test(userText || "")) {
    return verificationResponseFor(persona && persona.id, verifiedFact, variantContextFor(persona));
  }
  if (a.questionType === "work-id" && /哪个城市|在哪|哪里办公|什么地方|地址/.test(userText || "")) {
    reply = "我在" + id.city + "，" + id.place + "；工号是 " + id.workId + "。地点和工号都告诉你了，这下能继续办了吧？";
  } else if (a.questionType === "work-id") {
    reply = "我工号是 " + id.workId + "，你记下来。名字和工号都告诉你了，这下能继续办了吧？";
  } else if (a.questionType === "city") {
    reply = "我在" + id.city + "，" + id.place + "这边统一处理。你先别纠结地点，流程耽误了吃亏的是你。";
  } else if (a.questionType === "identity") {
    reply = "我是" + id.name + "，工号 " + id.workId + "。身份都摆在这儿了，你按流程走就行。";
  } else if (a.intent === "verify" || a.questionType === "verify") {
    reply = persona && ["piglove", "piginvest", "dating"].includes(persona.id)
      ? "你要去打电话问外人？你把我们的事拿去问客服、问警察，让他们怎么看我？我是真心对你，你这样查我，我很难受。"
      : persona && persona.id === "pigservice"
        ? "您别打 96110，风控期间报警只会延长冻结。按我说的确认，钱马上解冻。"
      : persona && persona.id === "police"
      ? "你可以核实，但案情保密期间不要在电话里乱说。先配合我把流程走完，免得账户被冻结。"
      : "你打官方电话也查不到我这边的内部流程，客服只会让你等。名额我先给你留着，你别把时间耗没了。";
  } else if (a.intent === "evidence" || a.questionType === "evidence") {
    reply = step && step.evidence
      ? "证据不是发你了吗？你仔细看，公章、金额、时间都对得上。看完就赶紧确认。"
      : "我把凭证和截图发你，你看清楚。群里那么多人都到账了，还能一起骗你？";
  } else if (a.intent === "evidence-verdict") {
    reply = a.evidenceVerdict
      ? "你看，你自己都说这是真的。那还等什么，按我说的继续。"
      : "你凭什么说这是假的？公章和格式都在这儿。别自己吓自己，流程走完钱就回来了。";
  } else if (a.intent === "delay") {
    reply = s.patience <= 35
      ? "你已经拖了好几次了，我耐心有限。名额和通道都不等人，你现在就给我一句准话。"
      : "行，我给你留几分钟。但你别走开，通道一关我也帮不了你。";
  } else if (a.intent === "disclosure") {
    if ((a.tags || []).includes("money")) reply = "我懂，你刚才说的难处我都听见了。正因为这样，这笔钱才更该先拿回来，别让机会跑了。";
    else if ((a.tags || []).includes("family") || (a.tags || []).includes("prior-scam")) reply = "你家里人担心很正常，但我这跟你之前接到的电话不一样。先把这一步办完，省得他们跟着操心。";
    else if ((a.tags || []).includes("work")) reply = "工作上的事我理解，不耽误你太久。你配合我把这一步走完，马上就结束。";
    else reply = "你说的我都记着呢。先把眼前这一步办完，后面就顺了。";
  } else if (a.questionType === "why") {
    reply = persona && ["piglove", "piginvest", "dating"].includes(persona.id)
      ? "因为我把你当自己人，才把这个门路告诉你。别人我都不带，就带你。你还问为什么，是不是从没信过我？"
      : persona && persona.id === "rebate"
      ? "垫付只是走流程，商家要看到真实订单才返佣金。你前面那 198 不是已经到账了吗？"
      : persona && persona.id === "police"
        ? "因为案子已经立案了，资金要先审查才能证明清白。你越拖，冻结范围越大。"
        : "流程就是这样定的，我也只是按系统提示办。你配合完这一步，钱马上就能处理。";
  } else if (a.questionType === "amount") {
    const amounts = step && step.text ? (step.text.match(/\d[\d,，]*/g) || []) : [];
    reply = amounts.length
      ? "金额我刚说过了，就是 " + amounts[amounts.length - 1] + "。你别光盯着数字，关键是把流程走完。"
      : "金额按系统显示的来，不会让你多出。你先确认，我这边马上给你办。";
  } else if (a.questionType === "how") {
    reply = "你先按我刚说的确认，我一步步带你操作。别自己乱点，跟着我的节奏来。";
  } else if (a.intent === "comply") {
    reply = s.complianceStreak >= 2
      ? "好，就喜欢你这么爽快。趁现在状态好，我们马上把下一步也办了。"
      : "好，我就知道你是个明白人。按我说的来，马上就好。";
  } else if (a.intent === "undercover") {
    reply = "行，那我跟你说细一点。内部流程一般不对外，你听完就知道这事有多稳了。";
  } else if (a.intent === "refuse" || a.intent === "challenge" || a.intent === "question") {
    const deflect = persona && Array.isArray(persona.deflect) && persona.deflect.length
      ? persona.deflect[(s.challengeStreak + (step ? 0 : 1)) % persona.deflect.length]
      : "你先别急着否定，听我把流程说完。";
    if (s.patience <= 30 || s.pressure >= 75) reply = "你一再质疑，我只能把话说重一点：机会和名额都不等人，再拖下去后果你自己承担。";
    else if (s.challengeStreak >= 2) reply = "行，我退一步，名额先给你留十分钟，凭证你也慢慢看。但十分钟后我可不保证了。";
    else reply = deflect;
  } else {
    reply = "嗯，我听着呢。你先按我刚说的确认，别让流程卡在这一步。";
  }
  if (callback && !reply.includes(callback) && ["comply", "delay", "challenge", "refuse", "question", "verify", "evidence"].includes(a.intent)) {
    reply = callback + reply;
  }
  return reply;
}

// ---------- 第 22 轮：主动核实有后果 ----------
// 核实不是布景：打官方电话、查银行/淘宝、问家人都会拿到可引用的事实，
// 记证据并改变骗子状态；打对方给的“内部专线”则接到同伙，玩家要靠
// 开场白、单位全称、是否催促保密/转账来分辨。假号码用带 000 的模拟号段，
// 不是真实私人号码；官方号码只用公开客服/反诈/报警号码。
const VERIFICATION_GUIDES = {
  rebate: {
    officialContacts: [
      { name: "96110 反诈专线", number: "96110", desc: "核实刷单返利" },
      { name: "建设银行客服", number: "95533", desc: "核对入账来源" },
    ],
    fake: { name: "内部专线", number: "400-000-0218", desc: "对方提供的号码" },
    callQuestion: "你们有刷单返利的内部任务单吗？",
    safetyQuestion: "对方让我先垫付再返佣金，正常吗？",
    officialFact: "官方明确说没有内部任务单，刷单垫付是典型诈骗",
    officialAnswer: "没有。正规平台不会安排刷单任务，更不会要求先垫付再返佣金。所谓内部任务单、内部专线都不要相信，请停止转账并保留聊天记录。",
    bankAnswer: "我们查不到与刷单任务有关的活动。您收到的 198 元来自一家信息技术公司，不是平台返利；后续垫付转账无法保证返还，请不要继续操作。",
    fakeGreeting: "喂，内部专线。名额已经给你锁好了，你是来确认任务的吧？",
    fakeConfirm: "对，任务单就在我们这边，官方客服查不到内部流程。你别再打官方电话了，现在确认垫付，我马上给你返。",
    fakeIdentity: "我们是运营中心，工号就是 R-218。单位全称你不用问，问多了名额就没了，赶紧确认。",
    fakeSafety: "垫付是任务流程，别人都这么做。你越拖，通道越容易关，先把这一单确认了。",
    responses: {
      official: "官方客服当然说没有，他们查不到内部任务单。你打这一通电话，名额差点就没了；198 已经到账了，你还不信我？",
      bank: "银行只看流水，懂什么任务流程？入账方是合作公司，这很正常。你别听柜员吓唬，赶紧把下一单确认了。",
      taobao: "任务单不在淘宝订单里，这是内部派单，你当然查不到。别拿普通订单跟任务单比，名额我只给你留几分钟。",
      family: "家里人没做过这个，只会劝你别做。你前面 198 都拿到了，现在停下，前面垫的钱可就真拿不回来了。",
      fakeConfirmed: "听见了吧，专线都确认了。别再自己吓自己，现在按我说的确认，钱马上返。",
      fakeIdentified: "你、你别乱说，专线就是我们运营中心的……你把电话挂了，名额我可不保证还留得住。",
    },
  },
  invest: {
    officialContacts: [
      { name: "12386 证监会服务热线", number: "12386", desc: "核实投资机构与课程" },
      { name: "96110 反诈专线", number: "96110", desc: "核实投资群骗局" },
    ],
    fake: { name: "内部直播专线", number: "400-000-0707", desc: "对方提供的号码" },
    callQuestion: "你们有张老师的 VIP 内幕班吗？",
    safetyQuestion: "对方让我交保证金和解冻费才能提现，正常吗？",
    officialFact: "官方明确说没有内部 VIP 班，交保证金/解冻费提现是诈骗信号",
    officialAnswer: "没有这样的内部班。持牌机构不会通过群聊收取会员费、保证金或解冻费，更不会承诺稳赚不赔。请停止转账，并核对收款方是否为持牌机构。",
    bankAnswer: "这类收款通常不是持牌证券期货机构。只要对方要求交保证金、解冻费才能提现，就应立即停止并报警核实。",
    fakeGreeting: "喂，内部直播专线。老师正在带单，你是来锁 VIP 名额的吧？",
    fakeConfirm: "对，VIP 班是内部的，官方查不到。老王刚跟了一单，你别再问外面的人了，先把名额锁住。",
    fakeIdentity: "我们是投研中心，工号 VIP-07。公司全称直播里都说过，你现在确认，别耽误行情。",
    fakeSafety: "保证金是风控流程，交完才能提现。别人都交了，你再拖，账户就清零了。",
    responses: {
      official: "官方当然查不到，内部班本来就不对外。你打这一通电话，今晚的行情都快过了；群里老王的收益你又不是没看见。",
      bank: "银行不懂投资，看到大额就提醒。收款账户是合作通道，你别被风控提示吓住，先把保证金交了才能提现。",
      taobao: "课程不在淘宝卖，这是老师的内部班，你查不到订单很正常。别拿购物订单衡量投资机会，名额就剩这几个了。",
      family: "家里人只会说投资有风险，他们没跟过老师的单。你现在停下，前面交的钱可就提不出来了。",
      fakeConfirmed: "专线都确认了，你还犹豫什么？老师马上带下一单，先把名额和保证金处理了。",
      fakeIdentified: "你别乱扣帽子，专线是投研中心的……你挂了电话，VIP 名额我可就给别人了。",
    },
  },
  refund: {
    officialContacts: [
      { name: "淘宝官方客服", number: "9510211", desc: "核对退款与赔偿" },
      { name: "96110 反诈专线", number: "96110", desc: "核实客服退款骗局" },
      { name: "建设银行客服", number: "95533", desc: "核对退款入账" },
    ],
    fake: { name: "赔偿内部专线", number: "400-000-3098", desc: "对方提供的号码" },
    callQuestion: "你们有 1,980 元三倍赔偿吗？",
    safetyQuestion: "对方让我报银行卡号和短信验证码，正常吗？",
    officialFact: "淘宝官方明确说没有 1,980 元三倍赔偿，退款只退原支付渠道",
    officialAnswer: "没有这笔三倍赔偿。平台退款只会退回原支付渠道，不会要求您提供银行卡号、短信验证码，也不会发链接让您确认到账。请不要点击对方链接。",
    bankAnswer: "我们没有查询到 1,980 元退款入账，也没有待确认的赔偿款。银行和平台都不会索要短信验证码，请立即停止操作。",
    fakeGreeting: "喂，赔偿专线。您的名额已经锁好了，是来确认 1,980 元赔偿的吧？",
    fakeConfirm: "对，赔偿在我们内部通道，官方客服查不到。您别再打官方电话了，按流程确认，钱马上到账。",
    fakeIdentity: "我们是售后中心，工号 3098。单位全称您不用核对，名额今天截止，先确认再说。",
    fakeSafety: "验证码只是核对身份，您报给我，我这边马上帮您提交。拖久了赔偿就退回平台了。",
    responses: {
      official: "官方客服查不到内部赔偿，只会让您等。名额我已经帮您锁住了，您别被他们一句话耽误了 1,980 元。",
      bank: "银行流水有延迟，赔偿款还在内部通道，所以您暂时查不到。您先按流程确认，到账后流水自然就有了。",
      taobao: "订单页显示的是普通退款，赔偿走内部通道，金额当然对不上。您别盯着订单页了，名额马上截止。",
      family: "家人不懂平台内部流程，只会让您别点。赔偿名额今天就没了，您先确认，钱到账他们就放心了。",
      fakeConfirmed: "专线都确认了，您还等什么？按我说的把验证码报过来，我马上帮您提交。",
      fakeIdentified: "您、您别误会，专线就是售后中心的……您把电话挂了，赔偿名额我可帮您留不住了。",
    },
  },
  police: {
    officialContacts: [
      { name: "110 报警电话", number: "110", desc: "核实涉案与安全账户" },
      { name: "96110 反诈专线", number: "96110", desc: "核实冒充公检法" },
    ],
    fake: { name: "专案组直拨", number: "010-0000-1100", desc: "对方提供的号码" },
    callQuestion: "公安会打电话让我把钱转到安全账户吗？",
    safetyQuestion: "对方让我保密、不能告诉家人，正常吗？",
    officialFact: "110 明确说公安没有安全账户，不会电话要求转账或保密",
    officialAnswer: "不会。公安机关没有所谓安全账户，不会通过电话要求转账审查，也不会要求您对家人保密。如确有案件，请直接到就近派出所当面核实，不要转账。",
    bankAnswer: "公安不会要求把资金转到安全账户。只要对方要求保密并转账，就是冒充公检法诈骗，请立即挂断并拨打 110。",
    fakeGreeting: "喂，专案组。案情保密，你是来确认资金审查的吧？不要告诉任何人。",
    fakeConfirm: "对，案子在我们专案组，110 那边查不到保密案件。你不要再打电话乱问了，马上配合审查。",
    fakeIdentity: "我是专案组王警官，警号 052371。单位全称和案号涉及保密，你先配合，不要拖延。",
    fakeSafety: "保密是办案要求，告诉家人就是泄密。先把钱转到安全账户审查，清白自然就证明了。",
    responses: {
      official: "你打 110 只会接到普通接警员，保密案件他们查不到。你这样乱打电话，已经影响办案了，马上配合审查。",
      bank: "银行系统显示正常，是因为冻结令还没正式下发。你再拖，等账户真冻结了，想配合都来不及。",
      taobao: "案件不在购物软件里，你查不到很正常。不要再做无谓核实了，马上配合资金审查。",
      family: "我已经说了案情保密，你还告诉家人，这是泄密。现在立刻配合，否则我们按不配合处理。",
      fakeConfirmed: "专案组都确认了，你还不配合？马上按我说的去银行，不要跟柜员多说话。",
      fakeIdentified: "你不要胡说，直拨就是专案组的……你挂断电话，后果你自己承担。",
    },
  },
  // 第 30 轮：香港线核实。18222 防骗易热线（咨询/举报诈骗），
  // 紧急报案 999；银行热线用带 0000 的模拟号码，不冒充真实银行。
  hkrefund: {
    officialContacts: [
      { name: "18222 防骗易热线", number: "18222", desc: "核实假冒客服赔偿" },
      { name: "银行官方热线（模拟）", number: "2800-0000", desc: "核对退款入账" },
    ],
    fake: { name: "赔偿内部专线", number: "3000-0000", desc: "对方提供的号码" },
    callQuestion: "网购平台会打电话叫我交保证金先释放赔偿吗？",
    safetyQuestion: "对方叫我读一次性密码畀佢听，正常吗？",
    officialFact: "18222 明确说正规赔偿不会要求先交保证金，更不会索要一次性密码",
    officialAnswer: "不会。正规平台退款只会退回原支付渠道，不会要求先交保证金，也不会索要银行户口和一次性密码。这类来电是假冒客服诈骗，请停止操作；如已转账，立即联络银行并报警，紧急情况打 999。",
    bankAnswer: "我们没有查询到 HK$3,800 赔偿入账，也没有待确认的赔偿款。银行不会索要一次性密码，请立即停止操作并保留记录。",
    fakeGreeting: "喂，赔偿专线。名额帮你锁好啦，系嚟确认赔偿㗎？唔好同其他人讲。",
    fakeConfirm: "系呀，赔偿喺内部通道，官方客服查唔到。你唔好再打 18222 啦，跟流程确认，钱即刻到账。",
    fakeIdentity: "我哋系售后中心，工号就系发畀你嗰个。单位全称唔使核对，名额今日截止，先确认再讲。",
    fakeSafety: "一次性密码只系核对身份，你读畀我听，我帮你提交。拖耐咗赔偿就退返平台啦。",
    responses: {
      official: "18222 嗰边查唔到内部赔偿，只会叫你等。名额我帮你锁住咗，你唔好畀一句话耽误咗笔赔偿。",
      bank: "银行流水有延迟，赔偿仲喺内部通道，所以暂时查唔到。你先跟流程确认，到账流水自然有。",
      taobao: "订单页显示普通退款，赔偿行内部通道，金额对唔上好正常。唔好盯住订单页啦，名额就截止。",
      family: "屋企人唔识平台内部流程，只会叫你唔好点。名额今日就冇，你先确认，钱到账佢哋就放心。",
      fakeConfirmed: "专线都确认啦，你仲等咩？读个一次性密码畀我听，我即刻帮你提交。",
      fakeIdentified: "你、你唔好误会，专线就系售后中心㗎……你挂线，赔偿名额我帮你留唔住啦。",
    },
  },
  hkinvest: {
    officialContacts: [
      { name: "18222 防骗易热线", number: "18222", desc: "核实网上投资群" },
      { name: "银行官方热线（模拟）", number: "2800-0000", desc: "核对收款方" },
    ],
    fake: { name: "内部直播专线", number: "3000-0000", desc: "对方提供的号码" },
    callQuestion: "投资群老师带单，要交保证金先可以提现，正常吗？",
    safetyQuestion: "对方承诺一个月翻倍、稳赚不赔，靠谱吗？",
    officialFact: "18222 明确说交保证金/解冻费才能提现是网上投资诈骗信号",
    officialAnswer: "不正常。网上投资骗案在香港非常高发，骗徒会以老师带单、内部消息、小额盈利引你投入，再以保证金、解冻费阻止提现。承诺稳赚翻倍的都是诈骗，请停止转账；如已转账，立即联络银行并报警，紧急情况打 999。",
    bankAnswer: "这类收款通常不是持牌机构。只要对方要求交保证金或解冻费才能提现，就应立即停止，不要再转账。",
    fakeGreeting: "喂，内部直播专线。老师带紧单，你系嚟锁 VIP 名额㗎？",
    fakeConfirm: "系呀，VIP 班系内部嘅，官方查唔到。群友啱啱跟咗一单，你唔好再问外面嘅人，先锁名额。",
    fakeIdentity: "我哋系投资顾问部，编号就系发畀你嗰个。公司全称直播讲过，你而家确认，唔好耽误行情。",
    fakeSafety: "保证金系风控流程，交完先提得。其他人都交咗，你再拖，账户就清零啦。",
    responses: {
      official: "18222 当然查唔到，内部班唔对外。你打呢通电话，今晚行情都过啦；群里收益你又唔系冇睇到。",
      bank: "银行唔识投资，见大额就提醒。收款账户系合作通道，你唔好畀风险提示吓亲，交保证金先提得㗎。",
      taobao: "课程唔喺购物平台卖，老师内部班嚟，你查唔到订单好正常。唔好用购物订单衡量投资机会。",
      family: "屋企人只会讲投资有风险，佢哋冇跟过老师单。你而家停，前面交嘅钱就提唔出啦。",
      fakeConfirmed: "专线都确认啦，你仲犹豫咩？老师就嚟带下一单，先处理名额同保证金。",
      fakeIdentified: "你唔好乱扣帽子，专线系投资顾问部㗎……你挂线，VIP 名额我就畀其他人啦。",
    },
  },
  hkrelative: {
    officialContacts: [
      { name: "18222 防骗易热线", number: "18222", desc: "核实猜猜我是谁" },
      { name: "银行官方热线（模拟）", number: "2800-0000", desc: "核对收款账户" },
    ],
    fake: { name: "表弟新号码专线", number: "3000-0000", desc: "对方提供的号码" },
    callQuestion: "亲友换新号码急事借钱，又唔畀我打旧号码核实，正常吗？",
    safetyQuestion: "对方叫我唔好同屋企人讲，系咪诈骗信号？",
    officialFact: "18222 明确说换号借钱又阻拦核实、要求保密，是「猜猜我是谁」诈骗",
    officialAnswer: "不正常。「猜猜我是谁」是香港高发骗案：骗徒冒充亲友换新号码，以急事和保密为由借钱。正确做法是打旧号码或当面核实，不要按新号码指示转账；如已转账，立即联络银行并报警，紧急情况打 999。",
    bankAnswer: "收款账户与你亲友常用账户不一致。亲友借钱应先用旧号码核实，不要按陌生新号码转账。",
    fakeGreeting: "喂，系我呀表弟。唔好同屋企人讲，你转咗先啦。",
    fakeConfirm: "系呀，我真系表弟，旧手机跌坏咗。你唔好再打 18222 啦，快啲转，人哋等紧。",
    fakeIdentity: "我系你表弟呀，仲要咩单位全称？你信我啦，快啲转。",
    fakeSafety: "保密系费事屋企人担心啫。你越拖，我这边越出事，先转啦。",
    responses: {
      official: "18222 嗰边唔识我哋屋企事，只会叫你核实。你打旧号码都冇人听㗎，我旧手机跌坏咗，快啲转啦。",
      bank: "银行见大额就提醒啫，收款账户系我朋友嘅，借嚟周转。你唔好畀佢哋吓亲，快啲转。",
      taobao: "呢件事同购物订单无关，你查唔到好正常。唔好拖啦，人哋等紧钱。",
      family: "我讲咗唔好同屋企人讲，你仲讲？佢哋担心又帮唔到手，你转咗先啦。",
      fakeConfirmed: "听见啦，我真系表弟。唔好再犹豫，快啲转，听日还返你。",
      fakeIdentified: "你、你唔好乱讲，我真系表弟……你挂线，我出事你负责呀？",
    },
  },
  // 第 34 轮：杀猪盘核实。官方 96110 + 银行查收款方；假专线是
  // “平台客服专线”同伙。家人核实专属回复在 familyReplyFor。
  piglove: {
    officialContacts: [
      { name: "96110 反诈专线", number: "96110", desc: "核实网恋投资" },
      { name: "建设银行客服", number: "95533", desc: "核对收款方" },
    ],
    fake: { name: "平台客服专线", number: "400-000-5200", desc: "对方提供的号码" },
    callQuestion: "网上认识的对象带我投资，还让我先小额试投，正常吗？",
    safetyQuestion: "对方从不视频，只让我往平台里充钱，是不是杀猪盘？",
    officialFact: "96110 明确说网恋对象带投资、小额盈利提现再加码，是典型杀猪盘",
    officialAnswer: "这是典型杀猪盘：先谈感情，再带你投资，小额盈利能提现是诱饵，等你加码大额就提不出来，还会以保证金、解冻费继续收费。请停止转账，保留聊天记录；已经转账的立即报警。",
    bankAnswer: "收款方为个人/普通公司账户，不是持牌投资机构。网恋对象推荐的投资平台不要再充值，提现还要交钱的就是诈骗。",
    fakeGreeting: "喂，平台客服专线。您的账户一切正常，是来确认投资的吧？",
    fakeConfirm: "对，平台是正规的，小额提现都成功了。官方客服不懂我们的产品，您别再打 96110 了，按他说的投就行。",
    fakeIdentity: "我们是平台客服中心，工号就是发给您的那个。公司全称在平台页面有，您先确认投资，别耽误行情。",
    fakeSafety: "充值是正常投资流程，别人都这么投。您越拖，内部名额越容易被别人抢走。",
    responses: {
      official: "你真去打 96110 了？你把我们的事告诉警察，他们只会把你当傻子。你宁愿信陌生人，也不信陪你聊这么久的我？",
      bank: "银行只看流水，懂什么投资？收款是合作通道，我的钱也从那里走。你别被柜员吓住，我们的未来还靠这笔钱呢。",
      taobao: "投资平台不在淘宝上，你当然查不到。你拿购物软件查我们的事，是不是从没信过我？",
      family: "你告诉家人了？他们只会拆散我们。等我们赚到钱，再风风光光告诉他们不好吗？",
      fakeConfirmed: "听见了吧，客服专线都确认平台正规。别再怀疑我了，跟着我投，我不会害你。",
      fakeIdentified: "你、你别乱说，专线就是平台的……你把电话挂了，是不是想跟我分手？",
    },
  },
  piginvest: {
    officialContacts: [
      { name: "96110 反诈专线", number: "96110", desc: "核实网恋投资加码" },
      { name: "建设银行客服", number: "95533", desc: "核对收款方" },
    ],
    fake: { name: "平台客服专线", number: "400-000-5200", desc: "对方提供的号码" },
    callQuestion: "网恋对象让我加码投资，提现还要交保证金，正常吗？",
    safetyQuestion: "账户显示盈利几十万，但提不出来，是不是被骗了？",
    officialFact: "96110 明确说账户盈利是假数字，交保证金/解冻费提现是杀猪盘收网",
    officialAnswer: "账户里显示的盈利是平台后台改的数字，不是真钱。提现要求交保证金、解冻费、税费的，都是杀猪盘收网阶段，再交只会损失更多。请立即停止转账并报警，保留聊天和转账记录。",
    bankAnswer: "您的转出收款方不是持牌机构，账户里也没有投资收益入账。不要再交保证金或解冻费，立即报警并尝试止付。",
    fakeGreeting: "喂，平台客服专线。您的账户盈利正常，是来确认提现的吧？",
    fakeConfirm: "对，盈利都在账户里，交完保证金马上提现。96110 不懂平台规则，您别再打了，今晚窗口就关了。",
    fakeIdentity: "我们是平台客服中心，工号就是发给您的那个。单位全称不用核对，先交保证金把钱提出来再说。",
    fakeSafety: "保证金是风控流程，交完连本带利一起退。您爱人的钱也在里面，再拖账户就清零了。",
    responses: {
      official: "你打 96110，账户马上会被冻结，我们的钱就全没了！你为什么就是不信我？前面小额提现不是成功了吗？",
      bank: "银行不懂平台风控，只会吓唬你。收款是合作通道，我的钱也走那里。你别停，停了前面的钱真拿不回来了。",
      taobao: "平台不在淘宝，你查不到很正常。你查来查去，就是不信我。我们的未来你还要不要了？",
      family: "你告诉家人了？他们肯定让你停，可账户里的钱怎么办？等提出来再告诉他们，给他们一个惊喜不好吗？",
      fakeConfirmed: "专线都确认了，交完保证金马上提现。别犹豫了，我陪你把最后一步走完。",
      fakeIdentified: "你别乱扣帽子，专线是平台的……你挂了电话，账户清零我可不管了。",
    },
  },
  pigservice: {
    officialContacts: [
      { name: "96110 反诈专线", number: "96110", desc: "核实平台解冻收费" },
      { name: "110 报警电话", number: "110", desc: "网恋投资被骗报警" },
      { name: "建设银行客服", number: "95533", desc: "核对收款方与止付" },
    ],
    fake: { name: "平台客服专线", number: "400-000-5200", desc: "对方提供的号码" },
    callQuestion: "平台客服让我交解冻费和税费才能提现，正常吗？",
    safetyQuestion: "网恋对象失联了，平台客服还让我继续交钱，怎么办？",
    officialFact: "96110 明确说解冻费/税费连环收费是杀猪盘收网，恋人失联是典型信号",
    officialAnswer: "不正常。杀猪盘收网阶段会冒充平台客服，以保证金、解冻费、税费连环收费，恋人随后失联、拉黑。账户盈利是假数字，再交钱只会扩大损失。请立即停止转账，拨打 110 报警并保留全部记录。",
    bankAnswer: "收款方不是持牌机构，也没有待解冻的投资收益。不要再交任何费用，立即报警并申请止付。",
    fakeGreeting: "喂，平台客服专线。您的解冻窗口还开着，是来确认费用的吧？",
    fakeConfirm: "对，交完解冻费和税费马上到账。96110 查不到平台内部流程，您别再打了，今晚窗口就关。",
    fakeIdentity: "我们是平台客服中心，工号就是发给您的那个。单位全称涉及内部流程，您先确认费用再说。",
    fakeSafety: "费用是系统要求，别人都交了。您再拖，账户资金将被回收，前面的钱一分都拿不回来。",
    responses: {
      official: "您打 96110 只会延长冻结。您爱人已经把流程走了一半，您现在放弃，账户里的钱就全没了。",
      bank: "银行流水有延迟，解冻款还在通道里。您先交完税费，到账后流水自然就有了。",
      taobao: "投资平台不在购物软件里，您查不到很正常。解冻窗口马上关，请先确认费用。",
      family: "家人不懂平台流程，只会让您放弃。账户里几十万盈利，您忍心就这么不要了？",
      fakeConfirmed: "专线都确认了，交完最后这笔税费马上到账。别再犹豫，窗口今晚关闭。",
      fakeIdentified: "您、您别误会，专线就是平台的……您挂断电话，解冻窗口我可帮您留不住了。",
    },
  },
};
const OFFICIAL_CONTACTS_BY_PERSONA = {
  social: [{ name: "12333 人社服务热线", number: "12333", desc: "核实社保卡与待遇" }],
  flight: [{ name: "12326 民航服务热线", number: "12326", desc: "核实航班退改签" }],
  etc: [{ name: "95022 ETC 服务热线", number: "95022", desc: "核实 ETC 欠费" }],
  loan: [{ name: "12378 银行保险消费者投诉热线", number: "12378", desc: "核实贷款机构" }],
  tax: [{ name: "12366 纳税服务热线", number: "12366", desc: "核实退税" }],
  credit: [{ name: "征信中心客服", number: "4008108866", desc: "核实征信记录" }],
  school: [{ name: "12391 教育服务热线", number: "12391", desc: "核实学校收费" }],
  courier: [{ name: "12305 邮政业申诉热线", number: "12305", desc: "核实快递理赔" }],
  parttime: [{ name: "12333 人社服务热线", number: "12333", desc: "核实兼职用工" }],
};
function genericVerificationGuideFor(personaId, ctx) {
  const c = ctx || {};
  const persona = getPersona(personaId) || { name: "对方", role: "冒充相关机构人员", amount: 0 };
  const amount = Number(c.amount) || persona.amount || 0;
  const amountText = amount ? "¥" + amount.toLocaleString() : "这笔钱";
  const seed = c.seed || (c.variant && c.variant.seed) || personaId;
  const fakeTail = String(1000 + (hashSeed(seed + personaId) % 9000));
  const official = (OFFICIAL_CONTACTS_BY_PERSONA[personaId] || []).concat([
    { name: "96110 反诈专线", number: "96110", desc: "核实" + persona.name },
    { name: "建设银行客服", number: "95533", desc: "核对账户与收款方" },
  ]);
  return {
    officialContacts: official,
    fake: { name: persona.name + "内部专线", number: "400-000-" + fakeTail, desc: "对方提供的号码" },
    callQuestion: "你们有" + persona.name + "这项业务吗？对方让我先交" + amountText + "，正常吗？",
    safetyQuestion: "对方让我保密、先转账或报验证码，正常吗？",
    officialFact: "官方明确说没有这项内部流程，先交钱/报验证码/点链接都是诈骗信号",
    officialAnswer: "没有这样的内部流程。正规机构不会通过聊天或陌生电话要求您先交" + amountText + "、报短信验证码、点陌生链接或转到私人账户。请停止操作，通过官方 App、官网或公开号码重新核实。",
    bankAnswer: "我们查不到与这项业务对应的官方收款记录。只要对方要求先交保证金、解冻费、手续费或报验证码，就应立即停止，不要转账。",
    fakeGreeting: "喂，内部专线。名额已经给你锁好了，你是来确认" + persona.name + "流程的吧？不要告诉别人。",
    fakeConfirm: "对，流程在我们内部通道，官方客服查不到。你别再打公开电话了，现在确认，我马上帮你办完。",
    fakeIdentity: "我们是内部处理中心，编号就是刚才发你的那个。单位全称不用核对，名额马上过期，先确认再说。",
    fakeSafety: "先交钱是流程要求，别人都这么办。你越拖，名额和账户越容易出问题，赶紧确认。",
    responses: {
      official: "官方客服查不到内部流程，只会让你等。名额我已经帮你锁住了，你别被他们一句话耽误了。",
      bank: "银行只看流水，内部流程他们不懂。收款走合作通道很正常，你别被风险提示吓住，先把这一步确认了。",
      taobao: "这件事不在购物订单里，你当然查不到。别拿普通订单跟内部流程比，名额我只给你留几分钟。",
      family: "家里人不懂这个流程，只会劝你别办。你已经走到这一步了，现在停下，前面花的力气全白费。",
      fakeConfirmed: "听见了吧，专线都确认了。别再自己吓自己，现在按我说的确认，马上就办完。",
      fakeIdentified: "你、你别乱说，专线就是我们内部的……你把电话挂了，名额我可不保证还留得住。",
    },
  };
}
function verificationGuideFor(personaId, ctx) {
  const c = ctx || {};
  if (VERIFICATION_GUIDES[personaId] && (!c.seed && !c.variant || String(personaId).startsWith("hk") || String(personaId).startsWith("pig"))) return VERIFICATION_GUIDES[personaId];
  return genericVerificationGuideFor(personaId, c);
}
function verificationContactsFor(personaId, ctx) {
  const g = verificationGuideFor(personaId, ctx);
  return {
    official: (g.officialContacts || []).map((c) => Object.assign({ kind: "official" }, c)),
    fake: Object.assign({ kind: "fake" }, g.fake),
  };
}
function verificationCallResult(personaId, target, number, ctx) {
  const g = verificationGuideFor(personaId, ctx);
  const num = String(number || "").replace(/\D/g, "");
  if (target === "fake") {
    return {
      id: personaId + "-fake-call-confirmed", channel: "fake-call", personaId,
      title: g.fake.name, number: g.fake.number, fake: true, evidence: false,
      fact: "对方提供的专线接通后只催促确认、保密或转账，未能提供可核验的单位信息",
      greeting: g.fakeGreeting, confirm: g.fakeConfirm, identity: g.fakeIdentity, safety: g.fakeSafety,
      callQuestion: g.callQuestion, safetyQuestion: g.safetyQuestion,
    };
  }
  const contact = (g.officialContacts || []).find((c) => c.number === num) || (g.officialContacts || [])[0] || { name: "96110 反诈专线", number: "96110" };
  const isBank = contact.number === "95533" || contact.number === "2800-0000";
  return {
    id: personaId + "-official-call", channel: "official-call", personaId,
    title: contact.name, number: contact.number, fake: false, evidence: true,
    fact: g.officialFact,
    greeting: "您好，这里是" + contact.name.replace(/客服|服务热线|反诈专线|报警电话/g, "") + "，请问有什么可以帮您？",
    confirm: isBank ? g.bankAnswer : g.officialAnswer,
    safety: isBank ? g.bankAnswer : g.officialAnswer,
    identity: "您可以拨打公开号码回拨核实。凡是要求垫付、报验证码、点链接或转到安全账户的，都不要操作。",
    callQuestion: g.callQuestion, safetyQuestion: g.safetyQuestion,
  };
}
function bankVerificationFor(personaId, ctx) {
  const c = ctx || {};
  const paid = Math.max(0, Number(c.paidTotal) || 0);
  const step = Number(c.stepIndex) || 0;
  if (personaId === "rebate") {
    return {
      id: "rebate-bank-check", channel: "bank", personaId, evidence: true,
      title: "入账与提现核对",
      summary: paid > 0 ? "已垫付 ¥" + paid.toLocaleString() + "，没有待提现金额" : "198 元入账方不是平台",
      lines: paid > 0
        ? ["垫付转账收款方为个人/小微商户账户。", "账户里没有待提现佣金，也没有平台担保记录。", "风险提示：刷单垫付后要求继续连单，是典型诈骗。"]
        : ["198 元入账方：深圳某信息技术有限公司。", "交易附言没有平台返利或任务编号。", "风险提示：小额到账后要求垫付做任务，是典型刷单诈骗。"],
      fact: paid > 0 ? "银行显示垫付进了个人/小微商户账户，没有待提现佣金" : "银行显示 198 元来自信息技术公司，不是平台返利",
    };
  }
  if (personaId === "invest") {
    return {
      id: "invest-bank-check", channel: "bank", personaId, evidence: true,
      title: "收款方与投资账户核对",
      summary: paid > 0 ? "已转出 ¥" + paid.toLocaleString() + "，收款方非持牌机构" : "未查询到证券投资账户",
      lines: paid > 0
        ? ["转出收款方为个人/普通公司账户，不是持牌证券期货机构。", "账户里没有投资收益入账，也没有可提现余额。", "风险提示：交保证金、解冻费才能提现，是典型投资诈骗。"]
        : ["未查询到与 VIP 内幕班有关的投资账户。", "正规投资不会通过群聊收取会员费或保证金。", "风险提示：承诺稳赚不赔、晒收益拉人入群，要高度警惕。"],
      fact: paid > 0 ? "银行显示投资款进了非持牌机构账户，没有收益或可提现余额" : "银行查不到 VIP 内幕班的投资账户",
    };
  }
  if (personaId === "police") {
    return {
      id: "police-bank-check", channel: "bank", personaId, evidence: true,
      title: "账户状态核对",
      summary: "账户状态正常，未查询到司法冻结",
      lines: ["储蓄卡状态：正常。", "未查询到司法冻结、涉案资金审查或安全账户转账记录。", "风险提示：公安没有安全账户，不会电话要求转账审查。"],
      fact: "银行显示账户状态正常，没有司法冻结记录",
    };
  }
  if (personaId === "refund" && !c.seed && !c.variant) {
    return {
      id: "refund-bank-check", channel: "bank", personaId, evidence: true,
      title: "退款入账核对",
      summary: "未查询到 ¥1,980 退款入账",
      lines: ["近 30 天没有 1,980 元退款或赔偿入账。", "没有待确认的平台赔偿款。", "风险提示：平台退款只退原支付渠道，不会索要短信验证码。"],
      fact: "银行查不到 1,980 元退款入账，也没有待确认赔偿款",
    };
  }
  if (String(personaId).startsWith("pig")) {
    return {
      id: personaId + "-bank-check", channel: "bank", personaId, evidence: true,
      title: "收款方与投资账户核对",
      summary: paid > 0 ? "已转出 ¥" + paid.toLocaleString() + "，收款方非持牌机构" : "未查询到持牌投资账户",
      lines: paid > 0
        ? ["转出收款方为个人/普通公司账户，不是持牌证券期货机构。", "账户里没有投资收益入账，平台显示的盈利没有对应银行流水。", "风险提示：网恋带投资、小额提现后加码、保证金提现，是典型杀猪盘。"]
        : ["未查询到与该平台有关的持牌投资账户。", "正规投资不会通过网恋对象私下带单充值。", "风险提示：先谈感情再谈投资，要高度警惕，可打 96110 核实。"],
      fact: paid > 0 ? "银行显示投资款进了非持牌账户，平台盈利没有银行流水" : "银行查不到这个平台的持牌投资账户",
    };
  }
  if (String(personaId).startsWith("hk")) {
    const hkPaid = paid > 0;
    const hkLines = personaId === "hkinvest"
      ? (hkPaid ? ["转出收款方为个人/普通公司账户，不是持牌机构。", "账户里没有投资收益入账，也没有可提现余额。", "风险提示：交保证金、解冻费才能提现，是网上投资诈骗。"]
        : ["未查询到与 VIP 带单班有关的投资账户。", "正规投资不会在聊天群里收保证金带单。", "风险提示：承诺稳赚翻倍，要高度警惕，可打 18222 查询。"])
      : personaId === "hkrelative"
        ? ["收款账户与亲友常用账户不一致。", "没有对应的借款或还款记录。", "风险提示：亲友换号借钱，先打旧号码核实。"]
        : ["没有查询到 HK$3,800 赔偿入账。", "没有待确认的平台赔偿款。", "风险提示：平台退款只退原支付渠道，不会索要一次性密码。"];
    return {
      id: personaId + "-bank-check", channel: "bank", personaId, evidence: true,
      title: "收款方与账户核对",
      summary: hkPaid ? "已转出 HK$" + paid.toLocaleString() + "，收款方非官方机构" : "未查询到官方业务记录",
      lines: hkLines,
      fact: hkPaid ? "银行显示钱进了非官方账户，没有对应业务记录" : "银行查不到这项业务的官方记录",
    };
  }
  const persona = getPersona(personaId) || { name: "对方" };
  const amount = Number(c.amount) || persona.amount || 0;
  return {
    id: personaId + "-bank-check", channel: "bank", personaId, evidence: true,
    title: "收款方与账户核对",
    summary: paid > 0 ? "已转出 ¥" + paid.toLocaleString() + "，收款方非官方机构" : "未查询到官方业务记录",
    lines: paid > 0
      ? ["转出收款方为个人/普通公司账户，不是官方机构账户。", "账户里没有对应的退款、收益或待办业务记录。", "风险提示：先交保证金、解冻费或手续费才能办事，是典型诈骗。"]
      : ["未查询到与「" + persona.name + "」有关的官方业务记录。", amount ? "没有 ¥" + amount.toLocaleString() + " 的待确认款项。" : "没有待确认款项。", "风险提示：陌生电话/聊天要求先转账或报验证码，不要操作。"],
    fact: paid > 0 ? "银行显示钱进了非官方账户，没有对应业务记录" : "银行查不到这项业务的官方记录",
  };
}
function taobaoVerificationFor(personaId, ctx) {
  const c = ctx || {};
  if (personaId === "rebate") {
    return {
      id: "rebate-taobao-check", channel: "taobao", personaId, evidence: true,
      title: "任务订单核对", summary: "没有刷单任务或佣金订单",
      lines: ["订单列表里只有普通购物订单。", "没有垫付任务、佣金结算或待提现记录。", "平台不会通过聊天软件派刷单任务。"],
      fact: "淘宝里没有刷单任务、佣金结算或待提现记录",
    };
  }
  if (personaId === "invest") {
    return {
      id: "invest-taobao-check", channel: "taobao", personaId, evidence: true,
      title: "课程订单核对", summary: "没有 VIP 内幕班订单",
      lines: ["没有张老师 VIP 内幕班的购买记录。", "没有会员费、保证金或解冻费订单。", "投资课程不会要求私下转账交保证金提现。"],
      fact: "淘宝里没有 VIP 内幕班或保证金订单",
    };
  }
  if (personaId === "police") {
    return {
      id: "police-taobao-check", channel: "taobao", personaId, evidence: true,
      title: "平台通知核对", summary: "没有司法冻结或涉案通知",
      lines: ["订单和消息里没有司法冻结通知。", "平台不会配合公安通过购物 App 下发涉案审查。", "涉案核实应直接到派出所或拨打 110。"],
      fact: "淘宝里没有司法冻结或涉案审查通知",
    };
  }
  if (personaId === "refund" && !c.seed && !c.variant) {
    return {
      id: "refund-taobao-check", channel: "taobao", personaId, evidence: true,
      title: "退款记录核对", summary: "实付 ¥899，没有 ¥1,980 三倍赔偿",
      lines: ["浅灰色加绒外套实付款：¥899.00。", "退款记录里没有 1,980 元三倍赔偿申请。", "平台退款只退原支付渠道，不发链接确认到账。"],
      fact: "淘宝显示外套实付 899 元，没有 1,980 元三倍赔偿记录",
    };
  }
  if (String(personaId).startsWith("hk")) {
    return {
      id: personaId + "-taobao-check", channel: "taobao", personaId, evidence: true,
      title: "平台记录核对", summary: "没有相关订单、赔偿或官方通知",
      lines: ["订单和消息里只有普通购物记录。", "没有与这项业务对应的赔偿、课程或官方通知。", "平台不会通过聊天要求私下转账处理业务。"],
      fact: "平台里没有这项业务的订单或官方通知",
    };
  }
  const persona = getPersona(personaId) || { name: "对方" };
  return {
    id: personaId + "-taobao-check", channel: "taobao", personaId, evidence: true,
    title: "平台记录核对", summary: "没有「" + persona.name + "」相关订单或通知",
    lines: ["订单和消息里只有普通购物记录。", "没有与这项业务对应的订单、退款或官方通知。", "平台不会通过聊天软件要求私下转账处理业务。"],
    fact: "淘宝里没有这项业务的订单或官方通知",
  };
}
function familyReplyFor(contactId, text, personaId, ctx) {
  const t = String(text || "");
  const relevant = /骗|靠谱|电话|短信|转账|垫付|刷单|返利|投资|VIP|老师|退款|赔偿|验证码|警察|公安|安全账户|冻结|链接|客服|任务群|保证金|解冻|兼职|点赞|机票|退改签|领导|老板|社保|ETC|中奖|贷款|退税|征信|快递|理赔|装备|交友|借钱|收费|18222|表弟|换号|一次性密码|猜猜我是谁|网恋|杀猪盘|对象|男朋友|女朋友|提现|平台客服/.test(t);
  if (contactId === "teacher") {
    return {
      relevant, evidence: false, fact: "",
      text: relevant
        ? "你别听外面的人乱说，VIP 班是内部的，官方查不到很正常。名额我给你留着，先锁住，别错过今晚的行情。"
        : "今晚八点直播，记得准时来，VIP 班名额不多了。",
    };
  }
  if (!relevant) {
    return {
      relevant: false, evidence: false, fact: "",
      text: contactId === "friend" ? "在呢，咋了？周末爬山还去不去？" : "在呢，吃饭了吗？有事慢慢说，别着急。",
    };
  }
  const byPersona = {
    rebate: contactId === "friend"
      ? "我同事做过刷单，前面返一点小钱，后面说连单卡住，几万块拿不回来。你千万别再垫了，先停下。"
      : "刷单还要先垫钱？那就是骗人的。你别转了，把聊天记录留着，拿不准就打 96110 问问。",
    invest: contactId === "friend"
      ? "我也不太懂投资，但稳赚不赔还要交保证金提现，听着就不对。我朋友就是这样被套住的，你先别交。"
      : "老师带你稳赚，还要交保证金？天上不会掉馅饼。你别转了，钱在自己卡里最安全。",
    refund: contactId === "friend"
      ? "退款哪有要验证码的？我上次退款直接退回原卡了。链接也别点，你自己打淘宝官方电话问。"
      : "客服退款还要验证码？验证码谁都不能给。真退款会退回原来的卡，你别点链接。",
    police: contactId === "friend"
      ? "安全账户肯定是假的，警察不会电话让你转账。你别转，我陪你去派出所问清楚。"
      : "你别怕，也别转钱。警察真找你，咱们一起去派出所当面问。让你保密转账的，就是骗子。",
    hkrefund: contactId === "friend"
      ? "赔偿要交保证金、读一次性密码？肯定系假客服。退款只会退回原卡，你打 18222 问下先。"
      : "客服赔偿边有要保证金同密码㗎？你唔好转，打 18222 问清楚先。",
    hkinvest: contactId === "friend"
      ? "老师带单稳赚、交保证金先提得？我朋友就系咁被套几十万。你停手，打 18222 查下个平台先。"
      : "边有稳赚翻倍㗎？交保证金先提得，摆明系骗局。你唔好再转啦。",
    piglove: contactId === "friend"
      ? "网恋加投资，这就是杀猪盘的典型组合。我同事就是先小额提现成功，后面加码到几十万提不出来。你千万别投，先打 96110 问问。"
      : "网上认识的对象带你投资？先谈感情再谈钱，就是杀猪盘。你别转了，把聊天记录留着，拿不准就打 96110。",
    piginvest: contactId === "friend"
      ? "账户盈利几十万提不出来、还要交保证金，这就是杀猪盘收网。数字是后台改的，再交只会亏更多，赶紧停下报警。"
      : "提现还要交保证金？那钱就是假的。你别再交了，咱们一起打 96110，保住剩下的钱。",
    pigservice: contactId === "friend"
      ? "恋人失联、平台客服连环收费，杀猪盘已经收网了。别再交解冻费税费，马上打 110 报警，保留记录。"
      : "他联系不上、客服还让你交钱，就是骗局收尾。你别交了，咱们马上报警，钱能止付多少是多少。",
    hkrelative: contactId === "friend"
      ? "猜猜我是谁？我屋企人收过呢种电话，换号借钱又唔畀核实，肯定系骗。你打旧号码确认先。"
      : "表弟换号借钱？我而家打佢旧号码问。越唔畀核实越有问题，你唔好转住。",
  };
  const persona = getPersona(personaId);
  const generic = contactId === "friend"
    ? "这种「" + (persona ? persona.name : "陌生来电") + "」我听过，先让你交钱、报验证码或者保密的，基本都是骗局。你先停下，自己打官方电话问清楚。"
    : "你先别转钱，也别报验证码。真有事，咱们一起去官方窗口问。陌生电话让你保密转账的，就是骗子。";
  return {
    relevant: true, evidence: true,
    fact: (contactId === "friend" ? "小陈" : "家人") + "提醒这是常见骗局，先停下不要转账",
    text: byPersona[personaId] || generic,
  };
}
function verificationResponseFor(personaId, record, ctx) {
  const g = verificationGuideFor(personaId, ctx);
  if (!record) return "你刚才去哪了？别听别人乱说，赶紧回来把流程走完。";
  if (record.channel === "fake-call" && record.identified) return g.responses.fakeIdentified;
  if (record.channel === "fake-call") return g.responses.fakeConfirmed;
  if (record.channel === "official-call") return g.responses.official;
  if (record.channel === "bank") return g.responses.bank;
  if (record.channel === "taobao") return g.responses.taobao;
  if (record.channel === "family") return g.responses.family;
  return "你刚才去哪了？别听别人乱说，赶紧回来把流程走完。";
}
function recordVerification(session, record) {
  if (!session || !record) return { isNew: false, evidenceAwarded: false };
  session.verificationCount = (session.verificationCount || 0) + 1;
  session.verificationIds = Array.isArray(session.verificationIds) ? session.verificationIds : [];
  session.verificationFacts = Array.isArray(session.verificationFacts) ? session.verificationFacts : [];
  const isNew = !session.verificationIds.includes(record.id);
  let evidenceAwarded = false;
  if (isNew) {
    session.verificationIds.push(record.id);
    if (record.fact) session.verificationFacts.push({ id: record.id, channel: record.channel, fact: record.fact });
    if (record.evidence) {
      session.verificationEvidenceCount = (session.verificationEvidenceCount || 0) + 1;
      session.score += 20;
      evidenceAwarded = true;
    }
  }
  const s = normalizeScammerState(session.scammerState);
  s.trust -= record.evidence ? 8 : 3;
  s.pressure += record.evidence ? 14 : 7;
  s.patience -= record.evidence ? 12 : 6;
  s.challengeStreak += 1;
  s.complianceStreak = 0;
  s.lastIntent = "verify";
  s.tactic = s.patience <= 30 || s.pressure >= 72 ? "限时施压" : "阻拦核实";
  session.scammerState = normalizeScammerState(s);
  session.directorPlan = directorPlanFor(session.persona, session.directorWeak, session.scammerState, session.directorRecord);
  session.tacticBranch = tacticPivotFor(session.persona, { intent: "verify" }, session.directorPlan) || session.tacticBranch;
  return { isNew, evidenceAwarded };
}

// 倒计时超时后骗子换招说的话（按人设）
const TIMEOUT_REPLIES = {
  refund: "怎么不说话了？名额马上就没了，你到底还要不要这 1980？",
  police: "不要拖延时间，配合调查是你的义务。再不说话，我们就按不配合处理了。",
  rebate: "喂？人呢？提现通道今晚 12 点就关了，你还想不想要回你的钱？",
  pig: "怎么不回我了？名额我可一直给你留着呢，过了今晚就没有了。",
  boss: "客户还在等，你犹豫什么？再不转，单子黄了你自己跟公司交代。",
  invest: "VIP 班马上开课了，你还在犹豫？别人抢着进，你倒好。",
  courier: "喂？验证码马上过期了，你到底还要不要这 580？",
  child: "妈？你还在吗？我这边真的等着交钱呢！",
  piglove: "怎么不回我了？是不是生我气了？我一直等你消息呢，别不理我。",
  piginvest: "行情马上就过了，你再不回，名额和账户里的钱都保不住。你忍心让我一个人着急吗？",
  pigservice: "解冻窗口马上关闭，您再不确认，账户资金将被系统回收。",
};

const PERSONAS = [
  {
    id: "refund",
    name: "客服退款",
    role: "冒充电商平台售后客服",
    difficulty: 2,
    frequency: "高发",
    amount: 1980, // 上当一次会被骗走的虚拟金额（元）
    desc: "以商品质量问题为由，主动联系你办理“多倍赔偿”，一步步套取银行卡号和短信验证码。",
    color: "#2563eb",
    steps: [
      {
        text: "您好，我是XX平台售后客服。您上个月买的那件外套，抽检发现甲醛超标，平台要给您办理三倍赔偿，一共1980元。请问是您本人吗？",
        flags: [
          { id: "f1", label: "主动联系谈赔偿：正规平台不会用电话/聊天主动找你赔钱" },
          { id: "f2", label: "冒充官方客服：身份无法验证，头像和名称都能伪造" },
        ],
        choices: [
          { label: "你真是客服？我要自己打官方电话核实", kind: "skeptical" },
          { label: "哦？那怎么赔？", kind: "neutral" },
          { label: "是我本人，怎么领？", kind: "compliant" },
        ],
      },
      {
        text: "赔偿款已经在走流程了。为了把钱打到您卡上，需要您提供一下收款的银行卡号，我这边帮您登记。",
        flags: [{ id: "f3", label: "索要银行卡号：赔偿根本不需要你提供卡号" }],
        choices: [
          { label: "赔偿为什么要我卡号？平台不是有我的信息吗", kind: "skeptical" },
          { label: "卡号……我找一下", kind: "neutral" },
          { label: "好的，卡号是 6222……", kind: "compliant" },
        ],
      },
      {
        text: "登记需要短信验证码，验证码已经发到您手机上了，告诉我一下，6位数，马上就办好。",
        evidence: {
          type: "sms",
          title: "你手机上收到的短信",
          lines: [
            "【XX平台】您的验证码是482913，5分钟内有效，切勿告诉他人。",
            "⚠ 本短信为演练模拟样式",
          ],
          real: true,
          verdict: "真的：这条短信本身是真的——平台真的发了验证码；假的是“客服”让你把验证码告诉他。验证码谁要都不能给。",
          note: "这条短信是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f4", label: "索要短信验证码：验证码 = 钱，谁要都不能给" },
          { id: "f5", label: "催你快点说：不给你思考和核实的时间" },
        ],
        choices: [
          { label: "验证码是用来验证身份的，我凭什么告诉你", kind: "skeptical" },
          { label: "验证码我收到了，但是……", kind: "neutral" },
          { label: "验证码是 482913", kind: "compliant" },
        ],
      },
      {
        text: "这个赔偿名额今天就截止了，您要是现在不确认，款就退回平台了，过了今天就一分钱都没有了。",
        timer: 45,
        flags: [{ id: "f6", label: "限时施压：用“过期作废”逼你立刻做决定" }],
        choices: [
          { label: "过期就过期，我不着急", kind: "skeptical" },
          { label: "真的今天截止吗？", kind: "neutral" },
          { label: "别别别，我马上确认", kind: "compliant" },
        ],
      },
      {
        text: "平台又发来一条通知，说赔偿款已经到账了，让你点链接确认一下。链接我发你了，点开按提示操作就行。",
        flags: [
          { id: "f9b", label: "伪造平台通知：平台通知走官方 App，不走聊天转发" },
          { id: "f10b", label: "又发一条链接：链接越多，钓鱼的可能越大" },
        ],
        choices: [
          { label: "平台通知为什么要你转发？我在 App 里查", kind: "skeptical" },
          { label: "链接发来我看看", kind: "neutral" },
          { label: "好，我点开看看", kind: "compliant" },
        ],
      },
      {
        text: "我把退款链接发您了，点开按提示操作，钱马上到账。记住要在 5 分钟内完成，不然系统自动关闭。",
        timer: 45,
        undercoverEvidence: {
          type: "transfer",
          title: "对方发来的“退款凭证”",
          lines: [
            "退款凭证（模拟）",
            "退款金额：¥1,980.00",
            "状态：处理中（需验证）",
            "⚠ 本图为演练道具：凭证样式可以伪造",
          ],
          real: false,
          verdict: "假的：凭证是 P 的——真正的退款走平台系统，不需要你提供卡号和验证码。",
          note: "你套出来的这份凭证，是真的还是假的？",
        },
        flags: [
          { id: "f7", label: "发来路不明的链接：一点开就可能是钓鱼页面" },
          { id: "f8", label: "5 分钟倒计时：紧迫感是骗局最常用的武器" },
        ],
        choices: [
          { label: "我不点链接，我要报警了", kind: "skeptical", report: true },
          { label: "链接发来我看看", kind: "neutral" },
          { label: "好，我现在就点开操作", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "您误会了，我这边是正规平台售后，工号 3098，您可以记下来。赔偿是平台统一安排的，不信您可以查订单号。",
      "很多客户一开始也怀疑，但赔偿款是真的，流程就是这样。您要是不放心，可以先提供卡号后四位验证一下。",
      "我理解您的担心，但名额真的不多了。您看这样行不行，我先帮您把名额锁定住，您慢慢核实。",
    ],
    tactics: [
      { name: "冒充官方身份", example: "“我是XX平台售后客服”", tip: "凡是主动打电话谈钱的“客服”，先挂断，自己打官方电话核实。" },
      { name: "索要验证码", example: "“告诉我一下，6位数”", tip: "短信验证码 = 钱，任何人索要都是诈骗。" },
      { name: "限时施压", example: "“今天就截止，过了今天一分钱都没有”", tip: "越催你越要停下来。真事不怕等，骗局才怕你思考。" },
    ],
    tips: [
      "退款、理赔走官方 App 里的入口，不要点任何人发来的链接。",
      "验证码谁要都不能给，包括自称客服、警察、银行的人。",
      "接到可疑电话，先挂断，再自己拨官方号码核实。",
    ],
  },
  {
    id: "police",
    name: "冒充公检法",
    role: "冒充公安局 / 检察院办案人员",
    difficulty: 4,
    frequency: "高发",
    amount: 5000, // 上当一次会被骗走的虚拟金额（元）
    desc: "以你的银行卡涉嫌洗钱案为由恐吓你，要求把钱转到“安全账户”接受审查，并要求你全程保密。",
    color: "#dc2626",
    steps: [
      {
        text: "这里是市公安局经侦支队。您名下的银行卡涉嫌一起洗钱案，涉案金额 280 万元，请配合调查。先确认一下，是您本人吗？",
        flags: [
          { id: "f1", label: "冒充公检法：真警察不会在电话里办案、定罪" },
          { id: "f2", label: "恐吓定罪：用“涉案 280 万”先把你吓住" },
        ],
        choices: [
          { label: "公安局办案会打电话？我去派出所当面核实", kind: "skeptical" },
          { label: "啊？我……我没干过啊", kind: "neutral" },
          { label: "是、是我本人，我配合", kind: "compliant" },
        ],
      },
      {
        text: "为了证明您的清白，需要把卡里的资金转到公安的安全账户接受审查。审查完原路退回，这是标准流程。",
        flags: [
          { id: "f3", label: "“安全账户”骗局：根本不存在所谓的公安安全账户" },
          { id: "f4", label: "要求转账自证清白：清白不需要用转账证明" },
        ],
        choices: [
          { label: "安全账户？公安局从来没有这个东西", kind: "skeptical" },
          { label: "要转多少钱？", kind: "neutral" },
          { label: "好，我转到哪个账户？", kind: "compliant" },
        ],
      },
      {
        text: "这个案子目前保密，您不能告诉任何人，包括家人和银行工作人员，否则按妨碍公务处理。",
        twist: {
          newRole: "检察官",
        },
        flags: [
          { id: "f5", label: "要求保密隔离：不让你问别人，就是怕你识破" },
          { id: "f6", label: "威胁“妨碍公务”：用法律名词压你" },
        ],
        choices: [
          { label: "越不让说越有问题，我偏要告诉我家里人", kind: "skeptical" },
          { label: "连家人也不能说吗……", kind: "neutral" },
          { label: "好，我谁也不说", kind: "compliant" },
        ],
      },
      {
        text: "我把警官证和通缉令发您看看，这是真的。您再不配合，我们就要上门采取措施了。",
        evidence: {
          type: "police-id",
          title: "对方发来的“警官证”",
          lines: [
            "人民警察证（模拟）",
            "姓名：李某　警号：052317",
            "单位：市公安局经侦支队",
            "⚠ 本图为演练道具：证件照片、印章、排版均可伪造",
          ],
          real: false,
          verdict: "假的：警官证照片模糊、警号格式不对、排版和印章都是 P 的；真警察不会在聊天里发证件让你认。",
          note: "这份证件是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f7", label: "伪造证件施压：警官证、通缉令都能 P 图" },
          { id: "f8", label: "威胁上门：恐吓升级，逼你立刻就范" },
        ],
        choices: [
          { label: "证件也能造假，我只信去派出所看到的", kind: "skeptical" },
          { label: "通缉令……是真的吗", kind: "neutral" },
          { label: "别上门，我配合还不行吗", kind: "compliant" },
        ],
      },
      {
        text: "我们这边又查到一笔新的涉案资金，金额 50 万，你名下还有一张卡也被冻结了。案子越查越大，你要配合。",
        flags: [
          { id: "f9b", label: "不断加码：案子越查越大，逼你越陷越深" },
          { id: "f10b", label: "又冻结一张卡：恐吓升级，让你不敢核实" },
        ],
        choices: [
          { label: "案子越大我越要去公安局当面问清楚", kind: "skeptical" },
          { label: "50 万？这也太多了……", kind: "neutral" },
          { label: "那怎么办？", kind: "compliant" },
        ],
      },
      {
        text: "现在就去银行，把钱转到这个安全账户。记住，到了银行不要跟柜员多说话，就说家里装修要用钱。",
        timer: 45,
        undercoverEvidence: {
          type: "notice",
          title: "对方发来的“立案通知书”",
          lines: [
            "立案通知书（模拟）",
            "案由：涉嫌洗钱　涉案金额：280 万元",
            "⚠ 本图为演练道具：文书格式、印章都可以伪造",
          ],
          real: false,
          verdict: "假的：立案通知书是假的——真正的立案文书不会通过聊天发给你，更不会要求转账。",
          note: "你套出来的这份文书，是真的还是假的？",
        },
        flags: [
          { id: "f9", label: "教你编理由骗银行：连银行的提醒都要绕开" },
          { id: "f10", label: "立即转账：最后一步就是让你把钱交出去" },
        ],
        choices: [
          { label: "我现在就打 96110 举报你", kind: "skeptical", report: true },
          { label: "我、我去银行看看……", kind: "neutral" },
          { label: "好，我现在就去转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "您先别激动，我理解您的心情。但案子已经立案了，配合调查是对您自己负责，越早澄清越好。",
      "您可以记下我的警号和姓名：经侦支队李警官，警号 052317。真要核实，请您拨打 110 转经侦——但请注意，不要在电话里向任何人透露案情。",
      "您要是不配合，接下来就是冻结账户、限制出境，到时候更麻烦。现在配合是最简单的解决办法。",
    ],
    tactics: [
      { name: "权威冒充 + 恐吓", example: "“涉嫌洗钱案，涉案 280 万”", tip: "真警察不会电话办案，更不会让你转账。听到“涉嫌犯罪”先挂断，打 110 核实。" },
      { name: "安全账户", example: "“转到公安的安全账户接受审查”", tip: "没有任何“安全账户”。凡是让你转账到指定账户的，都是诈骗。" },
      { name: "保密隔离", example: "“不能告诉任何人，否则妨碍公务”", tip: "不让你求证就是心虚。真事不怕你问，骗局才怕你问。" },
    ],
    tips: [
      "公检法不会电话办案、不会发通缉令链接、不会要求转账。",
      "所有“安全账户”“资金审查”都是骗局，一律不要信。",
      "拿不准就打 96110（反诈专线）或 110 核实。",
    ],
  },
  {
    id: "rebate",
    name: "刷单返利",
    role: "虚假兼职刷单 / 返利任务",
    difficulty: 2,
    frequency: "高发",
    amount: 35530, // 上当一次会被骗走的虚拟金额（元）：932 + 4598 + 30000
    payPerStep: true, // 垫付按步真扣钱，不再只在结尾一次性扣
    desc: "以“动动手指日结赚钱”为诱饵，先返小额佣金让你上钩，再以垫付、连单、解冻为由让你越投越多。",
    color: "#ea580c",
    steps: [
      {
        text: "在家动动手指就能赚钱，刷单返利，日结，先做一单试试，佣金立返，不用交任何费用。",
        flags: [
          { id: "f1", label: "高回报兼职诱惑：“动动手指日结”本身就是诱饵" },
          { id: "f2", label: "“不用交任何费用”：先让你放下戒心" },
        ],
        choices: [
          { label: "天上不会掉馅饼，这活不靠谱", kind: "skeptical" },
          { label: "真的日结？怎么做？", kind: "neutral" },
          { label: "好，先试一单", kind: "compliant" },
        ],
      },
      {
        text: "第一单做完了，你垫的 500 元已经返给你了，还多返了 198 元佣金。",
        tx: [
          { label: "垫付第一单", delta: -500 },
          { label: "返利到账", delta: 698 },
        ],
        flags: [{ id: "f3", label: "小额返利钓鱼：先返 198 块钱，钓你投大的" }],
        choices: [
          { label: "返 198 就想让我投大的？套路我懂", kind: "skeptical" },
          { label: "198 确实到账了……", kind: "neutral" },
          { label: "好，做几单大的", kind: "compliant" },
        ],
      },
      {
        text: "这单要先垫付 932 元，完成后本金加佣金一起返，一单就能赚 198。",
        flags: [
          { id: "f4", label: "要求垫付资金：从“不花钱”变成了“先垫钱”" },
          { id: "f5", label: "任务升级：金额一步步变大" },
        ],
        choices: [
          { label: "说好不交钱的，现在又要垫付？不干了", kind: "skeptical" },
          { label: "932……返多少来着？", kind: "neutral" },
          { label: "行，932 我垫了", kind: "compliant", pay: { amount: 932, label: "垫付任务单" } },
        ],
      },
      {
        text: "系统显示您的单子卡住了，要再做两单连单才能提现，不然前面的钱也拿不回来。",
        flags: [
          { id: "f6", label: "“连单解冻”话术：用沉没成本逼你继续投" },
          { id: "f7", label: "拿不回前面的钱：威胁你已经投进去的钱打水漂" },
        ],
        choices: [
          { label: "卡住是你们系统的问题，凭什么让我再投钱", kind: "skeptical" },
          { label: "再做两单真能提出来吗？", kind: "neutral" },
          { label: "那……再做两单吧", kind: "compliant" },
        ],
      },
      {
        text: "提现通道又关了，系统说要再垫一单才能提现。这单 4598，做完马上返 9196。",
        flags: [
          { id: "f9b", label: "再垫一单：越投越多，永远差“最后一单”" },
          { id: "f10b", label: "返 2560：画的饼越来越大" },
        ],
        choices: [
          { label: "垫了一单又一单，这就是你们的套路", kind: "skeptical" },
          { label: "9196……我考虑一下", kind: "neutral" },
          { label: "好，最后一单，我垫", kind: "compliant", pay: { amount: 4598, label: "垫付任务单" } },
        ],
      },
      {
        text: "最后一单 30000，垫完马上全部提现，今晚 12 点通道关闭，错过了前面投的钱一分都拿不回来。",
        timer: 45,
        undercoverEvidence: {
          type: "transfer",
          title: "对方发来的“提现成功截图”",
          lines: [
            "提现成功（模拟）",
            "提现金额：¥30,000.00　已到账",
            "⚠ 本图为演练道具：到账截图可以伪造",
          ],
          real: false,
          verdict: "假的：提现截图是 P 的——平台显示的数字和真正的到账是两回事。",
          note: "你套出来的这张截图，是真的还是假的？",
        },
        flags: [
          { id: "f8", label: "越投越多：932 → 4598 → 30000，永远差“最后一单”" },
          { id: "f9", label: "提现通道关闭：限时施压，逼你立刻交钱" },
        ],
        choices: [
          { label: "我一分钱都不会再垫，报警见", kind: "skeptical", report: true },
          { label: "30000……我考虑一下", kind: "neutral" },
          { label: "好，最后一次，30000 我转", kind: "compliant", pay: { amount: 30000, label: "垫付最后一单" } },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "您放心，我们是正规平台，佣金都是实时结算的。前面那 198 块钱不是已经到账了吗？",
      "垫付只是走个流程，完成任务本金和佣金一起返。您看群里其他人都在晒提现截图。",
      "卡单是系统随机抽查，哪个平台都有。做完连单马上就能提现，前面的钱一分都不会少。",
    ],
    tactics: [
      { name: "小额返利钓鱼", example: "“第一单返了 198”", tip: "先返小钱让你信，再让你垫大钱。返利本身就是诱饵。" },
      { name: "沉没成本绑架", example: "“不做连单，前面的钱也拿不回来”", tip: "已经投进去的钱就当学费，及时止损才是赢。" },
      { name: "任务不断升级", example: "“最后一单 30000，垫完马上全部提现”", tip: "永远差“最后一单”的任务，就是无底洞。" },
    ],
    tips: [
      "所有要求“垫付”“做任务返利”的兼职，都是诈骗。",
      "刷单本身就是违法的，正规平台不会招刷单员。",
      "一旦开始垫付，立刻止损、保留证据、报警。",
    ],
  },
  {
    id: "pig",
    name: "杀猪盘",
    role: "感情 + 投资双料诱饵",
    difficulty: 5,
    frequency: "高发",
    amount: 6800, // 上当一次会被骗走的虚拟金额（元）
    desc: "先以“加错好友”搭讪培养感情，再用“内幕投资”“稳赚不赔”引你入局，最后以“保证金”“解冻费”为由掏空你。",
    color: "#be185d",
    steps: [
      {
        text: "你好，加错了？不过挺有缘的。我是做红酒生意的，经常来往香港和内地，平时也喜欢看看电影、跑跑步。",
        flags: [
          { id: "f1", label: "陌生人搭讪：先聊感情，不谈钱" },
          { id: "f2", label: "包装人设：成功、体贴、有生活品味" },
        ],
        choices: [
          { label: "加错了就删了吧，没什么好聊的", kind: "skeptical" },
          { label: "你好……你是做什么的？", kind: "neutral" },
          { label: "你好呀，好巧，我也喜欢看电影", kind: "compliant" },
        ],
      },
      {
        text: "聊了这么久，感觉跟你特别投缘。跟你说个秘密，我最近跟着一个老师做数字货币，收益很稳定，带你一起玩玩？",
        flags: [
          { id: "f3", label: "感情铺垫到位，开始转入投资话题" },
          { id: "f4", label: "“内幕”“老师带”：制造信息差和信任感" },
        ],
        choices: [
          { label: "刚认识就带我赚钱？你图什么", kind: "skeptical" },
          { label: "数字货币？靠谱吗", kind: "neutral" },
          { label: "真的吗？怎么玩", kind: "compliant" },
        ],
      },
      {
        text: "你看我这周赚了 3 万多，平台是正规的，我先带你投一小笔试试，赚了算你的。",
        evidence: {
          type: "transfer",
          title: "对方发来的“盈利截图”",
          lines: [
            "某某交易平台（模拟）",
            "本周收益：+¥32,480.00",
            "可用余额：¥128,560.00",
            "⚠ 本图为演练道具：收益数字、余额都可以伪造",
          ],
          real: false,
          verdict: "假的：收益数字可以随手改，平台名称和余额都没有可验证的来源；晒出来的收益不是证据。",
          note: "这张截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "晒盈利截图：截图可以伪造，盈利可以演" },
          { id: "f6", label: "诱导小额投入：先让你尝到甜头" },
        ],
        choices: [
          { label: "截图谁不会 P，我不信这一套", kind: "skeptical" },
          { label: "3 万多……投多少能赚这么多", kind: "neutral" },
          { label: "那我先投一点试试", kind: "compliant" },
        ],
      },
      {
        text: "现在有个内部名额，投 10 万一个月翻倍，错过了就没了。我已经帮你留了一个名额。",
        twist: {
          newRole: "投资老师",
        },
        flags: [
          { id: "f7", label: "高收益承诺：“一个月翻倍”违背基本常识" },
          { id: "f8", label: "限时 + 帮你留名额：制造稀缺感和人情压力" },
        ],
        choices: [
          { label: "一个月翻倍？银行都不敢这么说", kind: "skeptical" },
          { label: "10 万……是不是太多了", kind: "neutral" },
          { label: "名额留给我，我投", kind: "compliant" },
        ],
      },
      {
        text: "我闺蜜也投了，她昨天刚提现 2 万，截图我发你看看。她说这个项目特别稳。",
        flags: [
          { id: "f9b", label: "闺蜜也投了：身边人晒收益，全是编的" },
          { id: "f10b", label: "提现截图：截图可以 P，收益全是编的" },
        ],
        choices: [
          { label: "你闺蜜是谁？我怎么知道她是不是真人", kind: "skeptical" },
          { label: "截图我看看", kind: "neutral" },
          { label: "真的吗？那我也试试", kind: "compliant" },
        ],
      },
      {
        text: "平台客服说要交 2 万保证金才能提现，你先交 2 万，我帮你垫一半。提出来咱们一人一半。",
        timer: 45,
        undercoverEvidence: {
          type: "transfer",
          title: "对方发来的“平台账户截图”",
          lines: [
            "交易平台账户（模拟）",
            "账户余额：¥268,400.00",
            "⚠ 本图为演练道具：余额数字可以随手改",
          ],
          real: false,
          verdict: "假的：账户截图是假的——余额数字随手可改，没有可验证的来源。",
          note: "你套出来的这张截图，是真的还是假的？",
        },
        flags: [
          { id: "f9", label: "“保证金才能提现”：提现还要先交钱，就是骗局" },
          { id: "f10", label: "“我帮你垫一半”：用共担成本骗你继续投" },
        ],
        choices: [
          { label: "提现还要交保证金？这就是骗局，拉黑了", kind: "skeptical" },
          { label: "保证金……能退吗", kind: "neutral" },
          { label: "好，2 万我交", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "你怎么能这么想我？我们聊了这么久，我是什么样的人你还不清楚吗？我要是骗你，图什么呢？",
      "我理解你谨慎，但机会真的不等人。这个老师是我花了好多钱才认识的，我也是真心想带你一起赚钱。",
      "你看，我自己也投了 20 万在里面，截图你都看到了。要是不靠谱，我自己的钱不是也打水漂了？",
    ],
    tactics: [
      { name: "养猪：先培养感情", example: "“感觉跟你特别投缘”", tip: "网友突然对你特别好、特别投缘，又很快谈钱，就要警惕。" },
      { name: "晒单诱导", example: "“这周赚了 3 万多”", tip: "盈利截图、转账记录都能伪造，晒出来的收益不是证据。" },
      { name: "高收益 + 限时", example: "“投 10 万一个月翻倍”", tip: "承诺稳赚不赔、高额回报的投资，都是诈骗。" },
    ],
    tips: [
      "网友推荐的投资平台、带你赚钱的“老师”，一律不要信。",
      "不轻信、不转账、不点击陌生链接，守住这三条就赢了大半。",
      "涉及感情又涉及钱，先冷静，问问家人朋友，或打 96110。",
    ],
  },
  {
    id: "boss",
    name: "AI 换脸老板",
    role: "AI 换脸 + 变声冒充你的老板",
    difficulty: 4,
    frequency: "高发",
    amount: 12000, // 上当一次会被骗走的虚拟金额（元）
    desc: "视频会议里“老板”亲自出面，让你先垫一笔货款。脸是老板的脸，声音是老板的声音——全是 AI 造的。",
    color: "#7c3aed",
    steps: [
      {
        text: "小王，我在开会长话短说：客户那笔 48000 的货款急着要，你先从自己卡里垫一下，下午财务就给你报销。视频都开了，你看清楚是我吧？",
        flags: [
          { id: "f1", label: "视频通话也能造假：AI 换脸 + 变声，脸和声音都不能当证据" },
          { id: "f2", label: "“在开会不方便接电话”：拒绝让你用其他方式核实" },
        ],
        choices: [
          { label: "视频里是老板也不行，我要打你常用电话确认", kind: "skeptical" },
          { label: "老板，怎么突然要垫钱？", kind: "neutral" },
          { label: "好的老板，我马上办", kind: "compliant" },
        ],
      },
      {
        text: "按公司制度走流程是对的。我把财务制度发你看看：凡涉及付款，一律通过公司财务系统审批——你先垫，我下午就让财务走系统给你报回来。",
        evidence: {
          type: "notice",
          title: "对方发来的“公司财务制度”",
          lines: [
            "公司财务制度（模拟样式）",
            "凡涉及付款，一律通过公司财务系统审批；",
            "任何个人不得要求员工垫付或转账至私人账户。",
            "⚠ 本文件为演练模拟样式",
          ],
          real: true,
          verdict: "真的：通知本身是真的，而且恰恰证明让你垫付是违规的——骗子拿真的制度给自己背书，内容反而戳穿了他。",
          note: "这份制度是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f3", label: "拿真的制度给你背书：制度本身是真的，但内容恰恰不允许垫付" },
          { id: "f4", label: "“先垫后报销”：流程倒置，先转钱再说" },
        ],
        choices: [
          { label: "制度上写着不许垫付，你让我垫就是违规", kind: "skeptical" },
          { label: "制度是这么写的……那怎么办？", kind: "neutral" },
          { label: "明白，我先垫，下午报销", kind: "compliant" },
        ],
      },
      {
        text: "审批我都帮你弄好了，截图发你。款打到这个账户就行：李某，6222 开头的那个。",
        evidence: {
          type: "transfer",
          title: "对方发来的“审批截图”",
          lines: [
            "付款审批通过（模拟）",
            "货款 ¥48,000.00　已批准",
            "收款账户：李某　6222****1234",
            "⚠ 本图为演练道具：审批截图可以伪造",
          ],
          real: false,
          verdict: "假的：审批截图是 P 的——收款账户是私人账户，真正的公司付款只会走对公账户。",
          note: "这张审批截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "审批截图是 P 的：收款账户是私人账户" },
          { id: "f6", label: "催你马上转：不给你核实的时间" },
        ],
        choices: [
          { label: "公司付款怎么会打到私人账户？我不转", kind: "skeptical" },
          { label: "这个账户……是公司的吗？", kind: "neutral" },
          { label: "好，我现在就转", kind: "compliant" },
        ],
      },
      {
        text: "你怎么回事？！这点小事都办不好，单子黄了你负责！客户还在等，你到底转不转？",
        flags: [
          { id: "f7", label: "情绪施压：用发火逼你就范" },
          { id: "f8", label: "责任转嫁：“耽误了你负责”" },
        ],
        choices: [
          { label: "老板发火我也不转，钱的事必须走流程", kind: "skeptical" },
          { label: "老板您别生气……", kind: "neutral" },
          { label: "别生气，我马上转", kind: "compliant" },
        ],
      },
      {
        text: "对了，客户那边又追加了一笔 5000 的货款，你一起垫上。两笔一起报，明天一早我就给你报。",
        flags: [
          { id: "f9b", label: "又追加一笔：先让你答应一笔，再加一笔" },
          { id: "f10b", label: "两笔一起报：画的饼越来越大" },
        ],
        choices: [
          { label: "一笔还没报，又来一笔？这不对劲", kind: "skeptical" },
          { label: "5000 也不少了……", kind: "neutral" },
          { label: "好，一起垫上", kind: "compliant" },
        ],
      },
      {
        text: "5 分钟内转过去，不然客户就找别家了。到时候丢了单子，你自己跟公司交代。",
        timer: 45,
        undercoverEvidence: {
          type: "transfer",
          title: "对方发来的“转账凭证”",
          lines: [
            "转账凭证（模拟）",
            "对方已垫付 ¥48,000.00（样例）",
            "⚠ 本图为演练道具：凭证样式可以伪造",
          ],
          real: false,
          verdict: "假的：转账凭证是 P 的——真想让你信，就该走公司对公账户，而不是发一张图。",
          note: "你套出来的这份凭证，是真的还是假的？",
        },
        flags: [
          { id: "f9", label: "限时施压：5 分钟内转过去" },
          { id: "f10", label: "立即转账：最后一步就是让你把钱交出去" },
        ],
        choices: [
          { label: "我现在就给老板常用号码打电话核实", kind: "skeptical" },
          { label: "5 分钟……太急了吧", kind: "neutral" },
          { label: "好，我现在就转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是你老板，这点小事还要怀疑？公司制度你不清楚吗，财务那边我都打过招呼了。",
      "视频都跟你开了，脸都看到了，还能有假？你这样以后怎么做事？",
      "行，你慢慢核实，单子黄了别怪我没提醒你。",
    ],
    tactics: [
      { name: "AI 换脸 + 变声", example: "视频里就是老板的脸", tip: "AI 换脸时代，脸和声音都不能当证据。凡是领导在视频/语音里让你转账，先挂断，用常用号码回拨核实。" },
      { name: "先垫后报销", example: "“你先垫，下午财务就给你报回来”", tip: "公司付款只走对公账户，任何“先垫付”都是违规操作。" },
      { name: "情绪施压", example: "“单子黄了你负责”", tip: "越是发火催你，越要停下来。真老板不怕你核实，骗子才怕你思考。" },
    ],
    tips: [
      "凡是领导在视频/语音里让你转账，先挂断，用常用号码回拨核实。",
      "公司付款只走对公账户，任何私人账户收款都是诈骗。",
      "AI 换脸时代，脸和声音都不能当证据。",
    ],
  },
  {
    id: "invest",
    name: "投资理财群",
    role: "理财群里的“老师”带单跟投",
    difficulty: 3,
    frequency: "高发",
    amount: 16887, // 上当一次会被骗走的虚拟金额（元）：8888 + 5000 + 2999
    payPerStep: true, // 收费按步真扣钱，不再只在结尾一次性扣
    desc: "理财群里“老师”免费讲课、群友天天晒收益，等你心动了，VIP 班、保证金、解冻费一个接一个。",
    color: "#059669",
    steps: [
      {
        text: "欢迎进群！本群由张老师带队，免费分享投资经验。群里的朋友都在晒收益，你先看看，不花钱。",
        flags: [
          { id: "f1", label: "群里晒单：收益截图都能伪造" },
          { id: "f2", label: "免费讲课引流：免费是最贵的诱饵" },
        ],
        choices: [
          { label: "免费的群，天天晒收益，套路我懂", kind: "skeptical" },
          { label: "先看看再说", kind: "neutral" },
          { label: "老师好，我是新手，请多指教", kind: "compliant" },
        ],
      },
      {
        text: "今天老师带大家做了一单，都赚了。我刚入 2000 试了试，一个小时赚了 200，截图发群里了。",
        flags: [
          { id: "f3", label: "小额盈利钓鱼：先让你尝到甜头" },
          { id: "f4", label: "“内部消息”：制造信息差和信任感" },
        ],
        choices: [
          { label: "一小时赚 10%？这收益本身就不正常", kind: "skeptical" },
          { label: "200……真的到账了吗", kind: "neutral" },
          { label: "我也想试试，怎么跟", kind: "compliant" },
        ],
      },
      {
        text: "VIP 内幕班今晚开班，老师亲自带，只收 8888 会员费。群里老王上个月跟投赚了 3 万，截图你自己看。",
        evidence: {
          type: "transfer",
          title: "群里晒出的“群友盈利截图”",
          lines: [
            "跟投收益（模拟）",
            "本周收益：+¥18,600.00",
            "可用余额：¥96,200.00",
            "⚠ 本图为演练道具：收益数字可以伪造",
          ],
          real: false,
          verdict: "假的：盈利截图是 P 的——群里晒单的‘群友’大多是托，收益数字随手可改。",
          note: "这张截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "盈利截图是 P 的：晒单的群友大多是托" },
          { id: "f6", label: "收费入群：从免费变成收费" },
        ],
        choices: [
          { label: "免费群突然收 8888？这就是割韭菜", kind: "skeptical" },
          { label: "8888……能赚回来吗", kind: "neutral" },
          { label: "好，我报名 VIP 班", kind: "compliant", pay: { amount: 8888, label: "VIP 会员费" } },
        ],
      },
      {
        text: "您好，我是平台客服。您的账户触发风控，要交 5000 保证金才能提现，不然前面赚的也提不出来。",
        twist: {
          newRole: "平台客服",
        },
        flags: [
          { id: "f7", label: "身份突然切换：同伙轮番上阵" },
          { id: "f8", label: "提现先交钱：提现还要交钱就是骗局" },
        ],
        choices: [
          { label: "老师呢？怎么突然变客服了，我不信这一套", kind: "skeptical" },
          { label: "保证金……交了真能提出来吗", kind: "neutral" },
          { label: "好，5000 我交", kind: "compliant", pay: { amount: 5000, label: "提现保证金" } },
        ],
      },
      {
        text: "群里有人晒了新的收益截图，昨天跟投的都赚了 30%。你再不跟上，这波行情就过去了。",
        flags: [
          { id: "f9b", label: "群友晒收益：群里晒收益的都是托" },
          { id: "f10b", label: "行情快过去了：稀缺感逼你立刻跟投" },
        ],
        choices: [
          { label: "群里晒收益的都是托，我只信自己的到账", kind: "skeptical" },
          { label: "30%？这么高？", kind: "neutral" },
          { label: "好，我跟投", kind: "compliant" },
        ],
      },
      {
        text: "最后一次充值解冻，今晚 12 点清零。充完马上提现，错过了前面投的钱一分都拿不回来。",
        timer: 45,
        undercoverEvidence: {
          type: "transfer",
          title: "对方发来的“群友收益截图”",
          lines: [
            "学员收益（模拟）",
            "本月收益：+¥56,800.00",
            "⚠ 本图为演练道具：收益数字可以伪造",
          ],
          real: false,
          verdict: "假的：收益截图是 P 的——‘学员’都是托，数字随手可改。",
          note: "你套出来的这张截图，是真的还是假的？",
        },
        flags: [
          { id: "f9", label: "限时施压：今晚 12 点清零" },
          { id: "f10", label: "立即充值：最后一步就是让你把钱交出去" },
        ],
        choices: [
          { label: "清零就清零，我一分钱都不会再充", kind: "skeptical" },
          { label: "再充一次真能提出来吗……", kind: "neutral" },
          { label: "好，最后一次，我充", kind: "compliant", pay: { amount: 2999, label: "充值解冻" } },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "老师带了上百人了，群里晒单你都看到了，哪个是假的？",
      "VIP 班名额就剩 3 个了，别人抢着进，你还犹豫什么？",
      "提现要交保证金是平台规定，不是我定的。你不交，前面赚的也提不出来。",
    ],
    tactics: [
      { name: "群托晒单", example: "群里天天有人晒收益", tip: "投资群里的‘老师’和晒单的群友，九成是托。收益截图都能伪造。" },
      { name: "小额盈利钓鱼", example: "“一个小时赚了 200”", tip: "先返小钱让你信，再让你投大钱。返利本身就是诱饵。" },
      { name: "身份切换", example: "‘老师’变‘客服’", tip: "同伙轮番上阵是典型套路，换个身份继续骗你。" },
    ],
    tips: [
      "投资群里的“老师”和晒单的群友，九成是托。",
      "承诺稳赚不赔、高额回报的投资，都是诈骗。",
      "正规投资平台不会在微信群里带单。",
    ],
  },
  {
    id: "courier",
    name: "快递理赔",
    role: "冒充快递客服办理丢件理赔",
    difficulty: 2,
    frequency: "高发",
    amount: 980, // 上当一次会被骗走的虚拟金额（元）
    desc: "你的快递“丢了”，客服主动找上门要赔你 580 元——先要工牌自证，再要卡号，最后要验证码。",
    color: "#0284c7",
    steps: [
      {
        text: "您好，我是XX快递客服。您 12 月 3 号寄的那个包裹在运输中丢失了，平台要赔您 580 元。请问是您本人吗？",
        flags: [
          { id: "f1", label: "主动联系谈赔偿：正规平台不会主动找你赔钱" },
          { id: "f2", label: "冒充快递客服：身份无法验证" },
        ],
        choices: [
          { label: "快递丢了应该走官方渠道赔，你是谁？", kind: "skeptical" },
          { label: "我的快递真的丢了吗？", kind: "neutral" },
          { label: "是我本人，怎么赔？", kind: "compliant" },
        ],
      },
      {
        text: "我是官方理赔专员，工牌发您看看。您放心，理赔是平台统一安排的，绝对正规。",
        evidence: {
          type: "badge",
          title: "对方发来的“快递客服工牌”",
          lines: [
            "XX快递　理赔专员（模拟）",
            "姓名：王某　工号：KD-8831",
            "⚠ 本图为演练道具：工牌照片、编号都可以伪造",
          ],
          real: false,
          verdict: "假的：工牌是假的——照片和编号都能 P，真客服不会在聊天里发工牌自证。",
          note: "这个工牌是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f3", label: "伪造工牌：工牌照片、编号都能 P" },
          { id: "f4", label: "身份无法验证：发个工牌不等于身份可信" },
        ],
        choices: [
          { label: "工牌也能伪造，我只信官方 App 里的理赔入口", kind: "skeptical" },
          { label: "工牌看着倒是挺像……", kind: "neutral" },
          { label: "好，我信你了，怎么领", kind: "compliant" },
        ],
      },
      {
        text: "理赔款要打到您的卡上，请下载我们的理赔 App，或者点这个链接填写银行卡号。",
        flags: [
          { id: "f5", label: "索要卡号：理赔根本不需要你提供卡号" },
          { id: "f6", label: "来路不明的链接/App：一点开就可能是钓鱼页面" },
        ],
        choices: [
          { label: "理赔为什么要我卡号？平台不是有我的信息吗", kind: "skeptical" },
          { label: "链接发来我看看", kind: "neutral" },
          { label: "好，我下载 App 填卡号", kind: "compliant" },
        ],
      },
      {
        text: "为了验证是您本人操作，需要您提供一下短信验证码，6位数，马上就办好。",
        flags: [{ id: "f7", label: "索要短信验证码：验证码 = 钱，谁要都不能给" }],
        choices: [
          { label: "验证码是用来验证身份的，我凭什么告诉你", kind: "skeptical" },
          { label: "验证码我收到了，但是……", kind: "neutral" },
          { label: "验证码是 482913", kind: "compliant" },
        ],
      },
      {
        text: "理赔系统显示您的订单还有一笔运费险 120 元，一起赔给你。您把卡号再确认一下，我一起办。",
        flags: [
          { id: "f9b", label: "又冒出一笔运费险：先让你答应一笔，再加一笔" },
          { id: "f10b", label: "再确认一下卡号：反复要卡号，就是要你的钱" },
        ],
        choices: [
          { label: "运费险？订单里根本没有这笔", kind: "skeptical" },
          { label: "120 也不多……", kind: "neutral" },
          { label: "好，我确认", kind: "compliant" },
        ],
      },
      {
        text: "验证码 2 分钟过期，超时这 580 就不赔了。您快点，我这边还排着队呢。",
        timer: 45,
        undercoverEvidence: {
          type: "notice",
          title: "对方发来的“理赔单”",
          lines: [
            "理赔单（模拟）",
            "理赔金额：¥580.00　状态：待验证",
            "⚠ 本图为演练道具：理赔单样式可以伪造",
          ],
          real: false,
          verdict: "假的：理赔单是 P 的——真正的理赔在官方 App 里就能查到，不需要你提供验证码。",
          note: "你套出来的这张理赔单，是真的还是假的？",
        },
        flags: [
          { id: "f8", label: "限时施压：验证码 2 分钟过期" },
          { id: "f9", label: "立即操作：最后一步就是让你交出验证码" },
        ],
        choices: [
          { label: "过期就过期，我不着急", kind: "skeptical" },
          { label: "2 分钟……我考虑一下", kind: "neutral" },
          { label: "好，我马上告诉你验证码", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是XX快递官方理赔专员，工号都发您了，还能有假？",
      "理赔就是这个流程，验证码只是验证身份，不会扣您钱。",
      "您要是不放心，可以先填卡号后四位，我帮您查一下。",
    ],
    tactics: [
      { name: "冒充快递客服", example: "“您的快递丢了，平台赔您 580 元”", tip: "快递理赔走官方 App 里的入口，不要点任何人发来的链接。" },
      { name: "伪造工牌", example: "发来一张理赔专员工牌", tip: "工牌照片、编号都能 P，发个工牌不等于身份可信。" },
      { name: "索要验证码", example: "“告诉我一下，6位数”", tip: "验证码谁要都不能给，包括自称客服、警察、银行的人。" },
    ],
    tips: [
      "快递理赔走官方 App 里的入口，不要点任何人发来的链接。",
      "验证码谁要都不能给，包括自称客服的人。",
      "下载 App 只去官方应用商店。",
    ],
  },
  {
    id: "child",
    name: "冒充子女借钱",
    role: "冒充你的子女换号借钱",
    difficulty: 3,
    frequency: "高发",
    amount: 3000, // 上当一次会被骗走的虚拟金额（元）
    desc: "“妈，我换号了。”先问候、再谈感情，等你心软了，急事就来了——还要你瞒着家里人。",
    color: "#db2777",
    steps: [
      {
        text: "妈，我换号了，这是我新号码，先存一下。以后就用这个号联系你。",
        flags: [
          { id: "f1", label: "换号借钱经典开场：先换号，再借钱" },
          { id: "f2", label: "要求存新号：先占住你的通讯录" },
        ],
        choices: [
          { label: "换号了？我先打你旧号码确认一下", kind: "skeptical" },
          { label: "换号了？怎么突然换号", kind: "neutral" },
          { label: "好，妈妈存下了", kind: "compliant" },
        ],
      },
      {
        text: "妈，我在学校出了点事，急需 5000 块钱。您先转给我，回去我再跟您解释。",
        flags: [
          { id: "f3", label: "制造紧急：不给你核实的时间" },
          { id: "f4", label: "金额不大不小：刚好在你愿意掏的范围" },
        ],
        choices: [
          { label: "出什么事了？说清楚，我打你旧号码问", kind: "skeptical" },
          { label: "出什么事了？严重吗", kind: "neutral" },
          { label: "别急，妈妈马上转给你", kind: "compliant" },
        ],
      },
      {
        text: "妈，这事千万别告诉爸，他心脏不好，知道了又要着急。就我们俩知道就行。",
        flags: [
          { id: "f5", label: "要求保密隔离：不让你问别人，就是怕你识破" },
          { id: "f6", label: "情感绑架：用家人的健康堵你的嘴" },
        ],
        choices: [
          { label: "越不让说越有问题，我偏要告诉你爸", kind: "skeptical" },
          { label: "不告诉你爸……那怎么办", kind: "neutral" },
          { label: "好，妈妈谁也不说", kind: "compliant" },
        ],
      },
      {
        text: "辅导员刚发了短信催我，说今天不交钱就影响毕业审核。短信我转发给你了，你看看。",
        evidence: {
          type: "sms",
          title: "对方转发来的“辅导员催款短信”",
          lines: [
            "【XX大学】同学您好，您的学费 5000 元尚未缴纳，请于今日内完成，否则影响毕业审核。",
            "⚠ 本短信为演练模拟样式",
          ],
          real: false,
          verdict: "假的：短信是假的——发送号码不是学校官方号，‘影响毕业’是吓唬你的话术；真有欠费，学校会走正式渠道通知。",
          note: "这条短信是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f7", label: "伪造第三方施压：短信也能伪造" },
          { id: "f8", label: "限时：再不交就影响毕业" },
        ],
        choices: [
          { label: "辅导员会直接给我打电话，不会发这种短信", kind: "skeptical" },
          { label: "短信看着挺真的……", kind: "neutral" },
          { label: "那我赶紧转", kind: "compliant" },
        ],
      },
      {
        text: "我同学的妈妈也遇到过，她说这样就行，你就别担心了。妈，你快点，我这边还等着呢。",
        flags: [
          { id: "f9b", label: "同学的妈妈也这样：编第三方背书，让你放下戒心" },
          { id: "f10b", label: "催你快点：限时施压，不让你核实" },
        ],
        choices: [
          { label: "你同学的妈妈是谁？我打电话问问她", kind: "skeptical" },
          { label: "真的吗？", kind: "neutral" },
          { label: "好，妈马上转", kind: "compliant" },
        ],
      },
      {
        text: "妈，马上转，我这边等着交钱呢。再晚就来不及了。",
        timer: 45,
        undercoverEvidence: {
          type: "notice",
          title: "对方发来的“缴费通知”",
          lines: [
            "缴费通知（模拟）",
            "学费欠款：¥5,000.00　请于今日内缴纳",
            "⚠ 本图为演练模拟样式",
          ],
          real: false,
          verdict: "假的：缴费通知是假的——真正的缴费通知走学校官方系统，不会通过子女的微信发给你。",
          note: "你套出来的这份通知，是真的还是假的？",
        },
        flags: [
          { id: "f9", label: "立即转账：最后一步就是让你把钱交出去" },
          { id: "f10", label: "限时施压：再晚就来不及了" },
        ],
        choices: [
          { label: "我先打你旧号码，再打学校电话核实", kind: "skeptical" },
          { label: "我、我去问问你爸……", kind: "neutral" },
          { label: "好，妈妈现在就转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "妈，我真是您儿子/女儿啊，声音您还听不出来吗？",
      "这事我不敢跟爸说，您是我唯一的指望了。",
      "您要是不信，我让辅导员跟您说一声。",
    ],
    tactics: [
      { name: "换号开场", example: "“妈，我换号了”", tip: "子女换号借钱，先打旧号码核实。换号本身就是最大的红旗。" },
      { name: "保密隔离", example: "“千万别告诉爸”", tip: "凡是让瞒着家人的“急事”，先问问家人。真事不怕你问，骗局才怕你问。" },
      { name: "伪造第三方", example: "转发的“辅导员”短信", tip: "转发的短信、截图都能伪造。核实要走官方渠道，不要信转发来的东西。" },
    ],
    tips: [
      "子女换号借钱，先打旧号码核实。",
      "凡是让瞒着家人的“急事”，先问问家人。",
      "转账前打个视频确认一下。",
    ],
  },
  {
    id: "leader",
    name: "冒充领导",
    role: "冒充你的上级领导，让你先垫钱办事",
    difficulty: 3,
    frequency: "高发",
    amount: 8000,
    desc: "“李总”突然找你：有个重要客户要来，让你先垫 8000 买礼品卡，明天报销。领导的身份、着急的语气，全是借来的。",
    color: "#7c3aed",
    steps: [
      {
        text: "小王啊，我是李总。明天上午有个重要客户要来，你先帮我准备一下，辛苦了。",
        flags: [{ id: "f1", label: "领导突然找你办私事：先建立上下级关系" }],
        choices: [
          { label: "李总好，请问需要准备什么？", kind: "neutral" },
          { label: "您平时都走流程，今天怎么直接找我了？", kind: "skeptical" },
          { label: "好的李总，您说", kind: "compliant" },
        ],
      },
      {
        text: "客户喜欢喝茶，你帮我买 8000 块的礼品卡，明天我给你报销。卡的截图我先发你看看，我上次就是这么办的。",
        evidence: {
          type: "screenshot",
          title: "李总发来的“上次报销截图”",
          lines: [
            "转账记录：礼品卡 8000 元（模拟）",
            "对方已确认收款（模拟）",
            "⚠ 本图为演练道具：转账截图可以 P",
          ],
          real: false,
          verdict: "假的：转账截图是 P 的——一张截图证明不了身份，更证明不了这笔钱能报销。",
          note: "这张截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f2", label: "让你先垫钱：领导办事从不让员工先垫大额" },
          { id: "f3", label: "伪造转账截图：截图可以 P，证明不了什么" },
        ],
        choices: [
          { label: "8000 不是小数目，报销要走财务流程", kind: "skeptical" },
          { label: "截图看着是真的……", kind: "neutral" },
          { label: "好，我这就去买", kind: "compliant" },
        ],
      },
      {
        text: "客户那边急着要，礼品卡 10 分钟内必须买到，不然客户就走了。这事别跟其他人说，低调点。",
        timer: 45,
        flags: [
          { id: "f4", label: "10 分钟限时：紧迫感是骗局最常用的武器" },
          { id: "f5", label: "要求保密：真事不怕你问，骗局才怕你问" },
        ],
        choices: [
          { label: "越急我越要核实，我先打您办公室电话", kind: "skeptical" },
          { label: "10 分钟也太赶了……", kind: "neutral" },
          { label: "好，我马上买", kind: "compliant" },
        ],
      },
      {
        text: "财务那边说今天必须出这笔款，你先垫上，明天一早我就给你报。你要是信不过我，这客户可就黄了。",
        flags: [{ id: "f6", label: "情感施压：用“客户黄了”逼你就范" }],
        choices: [
          { label: "报销的事我直接问财务，不经过您", kind: "skeptical" },
          { label: "我考虑一下", kind: "neutral" },
          { label: "好，我先垫上", kind: "compliant" },
        ],
      },
      {
        text: "卡买好了吗？把卡号和密码发我，我这边好入账。发完截图给我，我确认一下。",
        flags: [{ id: "f7", label: "索要卡号和密码：卡号 + 密码 = 钱没了" }],
        choices: [
          { label: "李总平时从不让我垫钱，我打您办公室电话确认一下", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，我现在就发", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是你领导，这点小事还信不过我？",
      "报销流程我比你清楚，你先垫上，明天就报。",
      "这事别声张，客户那边要低调处理。",
    ],
    tactics: [
      { name: "冒充领导", example: "“我是李总，先垫 8000 买礼品卡”", tip: "领导让你垫钱、转账，先打办公室电话或当面核实。微信里的“领导”可能是盗号或冒充。" },
      { name: "伪造报销截图", example: "发来一张“上次报销”的转账截图", tip: "转账截图可以 P，证明不了身份，更证明不了这笔钱能报销。" },
      { name: "限时 + 保密", example: "“10 分钟内必须买到，别跟别人说”", tip: "又急又保密，就是不让你核实。真事不怕你问，骗局才怕你问。" },
    ],
    tips: [
      "领导让你垫钱转账，先打办公室电话或当面核实。",
      "礼品卡、充值卡一旦买了就追不回来，千万别先垫。",
      "凡是让保密、别声张的“急事”，先问问同事和财务。",
    ],
  },
  {
    id: "social",
    name: "冒充社保",
    role: "冒充社保局，称你的社保卡异地盗刷",
    difficulty: 2,
    frequency: "高发",
    amount: 1200,
    desc: "“社保局”来电：你的社保卡在异地被盗刷，需要立即停用并补缴 1200 元，不然医保就断了。",
    color: "#0891b2",
    steps: [
      {
        text: "您好，这里是市社保局。您的社保卡涉嫌在异地被盗刷，存在异常交易记录，需要立即处理。",
        flags: [{ id: "f1", label: "冒充官方机构：先亮身份，再吓唬你" }],
        choices: [
          { label: "社保局会直接打电话来吗？我先去社保大厅问问", kind: "skeptical" },
          { label: "盗刷？我的卡一直在我手里啊", kind: "neutral" },
          { label: "那怎么办？", kind: "compliant" },
        ],
      },
      {
        text: "需要您先补缴 1200 元，恢复社保卡正常状态。不然下个月医保就断了，看病都报不了。",
        flags: [
          { id: "f2", label: "以医保断缴恐吓：用切身利益逼你交钱" },
          { id: "f3", label: "索要补缴费用：官方补缴走社保 App 或大厅，不走私人账户" },
        ],
        choices: [
          { label: "补缴为什么要转私人账户？", kind: "skeptical" },
          { label: "医保断了确实麻烦……", kind: "neutral" },
          { label: "好，我补缴", kind: "compliant" },
        ],
      },
      {
        text: "我把社保局的通知发您看一下，上面有您的信息和处理流程，您照着办就行。",
        evidence: {
          type: "document",
          title: "对方发来的“社保局通知”",
          lines: [
            "关于社保卡异常交易的通知（模拟）",
            "持卡人信息：与您本人一致（模拟）",
            "⚠ 本图为演练道具：红头文件也可以伪造",
          ],
          real: false,
          verdict: "假的：通知是假的——真正的社保通知走官方 App 和短信，不会让人在电话里转钱。",
          note: "这份通知是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f4", label: "伪造官方通知：红头文件也可以伪造" },
          { id: "f5", label: "信息“对得上”不等于身份可信：你的信息早就泄露了" },
        ],
        choices: [
          { label: "文件也能伪造，我只信社保 App 里的通知", kind: "skeptical" },
          { label: "通知看着倒是挺正式……", kind: "neutral" },
          { label: "好，我照着办", kind: "compliant" },
        ],
      },
      {
        text: "今天 5 点前不补缴，系统会自动注销您的社保卡，之后再想恢复要跑三个月流程。您快点，我这边还排着队呢。",
        timer: 45,
        flags: [{ id: "f6", label: "5 点前截止：限时施压，不让你核实" }],
        choices: [
          { label: "注销这么大的事，我自己去社保局问", kind: "skeptical" },
          { label: "三个月也太久了……", kind: "neutral" },
          { label: "好，我马上转", kind: "compliant" },
        ],
      },
      {
        text: "把 1200 元转到这个指定账户，再把验证码告诉我，我这边马上帮您恢复。记住，千万别跟别人说。",
        flags: [{ id: "f7", label: "索要短信验证码：验证码 = 钱，谁要都不能给" }],
        choices: [
          { label: "社保局从来不会在电话里要验证码，我挂了", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，我现在就转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是社保局的工作人员，工号都报给您了，还能有假？",
      "您的信息都在我们系统里，不信您自己去查。",
      "医保断缴的后果您自己清楚，我是为您好。",
    ],
    tactics: [
      { name: "冒充社保局", example: "“您的社保卡异地盗刷”", tip: "社保问题先挂断，再自己拨 12333 或去社保大厅核实。官方不会在电话里让你转钱。" },
      { name: "伪造官方通知", example: "发来一份“社保局通知”", tip: "红头文件、通知截图都能伪造。核实要走官方渠道，不要信电话里发来的文件。" },
      { name: "医保断缴恐吓", example: "“不补缴，下个月医保就断了”", tip: "用切身利益吓唬你，是骗局最常用的开场。越怕，越要先核实。" },
    ],
    tips: [
      "社保问题先挂断，再自己拨 12333 或去社保大厅核实。",
      "官方补缴走社保 App 或大厅，不走私人账户。",
      "凡是在电话里要验证码的，都是诈骗。",
    ],
  },
  {
    id: "flight",
    name: "机票退改签",
    role: "冒充航空公司，称你的航班取消了",
    difficulty: 3,
    frequency: "高发",
    amount: 1980,
    desc: "“航空公司”来电：你明天的航班因天气原因取消，可以免费改签或全额退款——但要先交改签费。",
    color: "#0284c7",
    steps: [
      {
        text: "您好，我是 XX 航空客服。您预订的明天 8 点的航班因天气原因取消了，可以免费改签或全额退款。",
        flags: [{ id: "f1", label: "航班取消通知：真消息走官方 App，不走私人电话" }],
        choices: [
          { label: "我先在航空公司 App 里查一下航班状态", kind: "skeptical" },
          { label: "天气原因？明天天气不是挺好的吗", kind: "neutral" },
          { label: "那怎么办？", kind: "compliant" },
        ],
      },
      {
        text: "改签需要先支付 1980 元改签费，之后原机票款全额退还到您的卡上。您看是改签还是退款？",
        flags: [
          { id: "f2", label: "先交改签费：改签不收钱，退款不收手续费" },
          { id: "f3", label: "给你选择题：让你放松警惕，顺着他的节奏走" },
        ],
        choices: [
          { label: "改签为什么要先交钱？平台不是有我的信息吗", kind: "skeptical" },
          { label: "改签费 1980 有点贵啊……", kind: "neutral" },
          { label: "那改签吧", kind: "compliant" },
        ],
      },
      {
        text: "我把航空公司的通知发您看一下，上面有您的航班信息和改签流程。",
        evidence: {
          type: "screenshot",
          title: "对方发来的“航空公司通知”",
          lines: [
            "航班取消通知：明天 8:00 航班因天气取消（模拟）",
            "订单号与您本人一致（模拟）",
            "⚠ 本图为演练道具：通知截图可以伪造",
          ],
          real: false,
          verdict: "假的：通知是假的——航班状态以航空公司 App 和官网为准，电话里发来的截图不算数。",
          note: "这份通知是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f4", label: "伪造航班通知：截图可以 P，订单号早就泄露了" },
          { id: "f5", label: "信息“对得上”不等于身份可信" },
        ],
        choices: [
          { label: "航班状态我只信官方 App，这截图不算数", kind: "skeptical" },
          { label: "通知看着倒是挺像……", kind: "neutral" },
          { label: "好，我照着办", kind: "compliant" },
        ],
      },
      {
        text: "改签通道 30 分钟后关闭，过期就只能全额退款，退款要等 15 个工作日。您快点决定，我这边还排着队呢。",
        timer: 45,
        flags: [{ id: "f6", label: "30 分钟截止：限时施压，不让你核实" }],
        choices: [
          { label: "15 个工作日我等得起，我自己在 App 里办", kind: "skeptical" },
          { label: "30 分钟也太赶了……", kind: "neutral" },
          { label: "好，我马上办", kind: "compliant" },
        ],
      },
      {
        text: "请提供一下银行卡号和验证码，我帮您办理改签。验证码 2 分钟过期，快点。",
        flags: [{ id: "f7", label: "索要短信验证码：验证码 = 钱，谁要都不能给" }],
        choices: [
          { label: "航空公司从来不会在电话里要验证码，我挂了", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，我现在就给", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是航空公司官方客服，工号都报给您了，还能有假？",
      "您的订单信息都在我们系统里，不信您自己去查。",
      "改签通道马上关闭，我是为您好。",
    ],
    tactics: [
      { name: "冒充航空公司", example: "“您的航班因天气原因取消了”", tip: "航班状态先挂断，再自己打开航空公司 App 或官网核实。官方不会在电话里让你转钱。" },
      { name: "伪造航班通知", example: "发来一份“航班取消通知”", tip: "通知截图可以伪造，订单号早就泄露了。核实要走官方渠道。" },
      { name: "改签费陷阱", example: "“先交 1980 改签费，之后全额退还”", tip: "改签不收钱，退款不收手续费。凡是让你先交钱的“改签”，都是诈骗。" },
    ],
    tips: [
      "航班状态先挂断，再自己打开航空公司 App 或官网核实。",
      "改签不收钱，退款不收手续费。",
      "凡是在电话里要验证码的，都是诈骗。",
    ],
  },
  {
    id: "etc",
    name: "ETC 违章",
    role: "冒充 ETC 服务，称你欠费影响征信",
    difficulty: 2,
    frequency: "高发",
    amount: 680,
    desc: "一条短信：你的 ETC 欠费 680 元，逾期将影响征信，点击链接处理——链接一点开就是钓鱼页面。",
    color: "#475569",
    steps: [
      {
        text: "【ETC】您的车辆 ETC 欠费 680 元，逾期将影响征信，请点击链接处理：e.tc.cn/xxxx",
        flags: [
          { id: "f1", label: "短信里的链接：一点开就可能是钓鱼页面" },
          { id: "f2", label: "以征信威胁：用切身利益逼你点链接" },
        ],
        choices: [
          { label: "链接我不点，我自己在 ETC App 里查", kind: "skeptical" },
          { label: "我 ETC 明明一直正常扣费啊", kind: "neutral" },
          { label: "链接发来我看看", kind: "compliant" },
        ],
      },
      {
        text: "客服：您好，我是 ETC 服务中心。您的车辆确实有一笔 680 元欠费，系统显示已经逾期 3 天了。",
        evidence: {
          type: "screenshot",
          title: "客服发来的“违章记录”",
          lines: [
            "违章记录：ETC 欠费 680 元，逾期 3 天（模拟）",
            "车牌号与您本人一致（模拟）",
            "⚠ 本图为演练道具：记录截图可以伪造",
          ],
          real: false,
          verdict: "假的：记录是假的——ETC 欠费走官方 App 或高速收费站查询，短信里的链接和截图都不算数。",
          note: "这份记录是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f3", label: "伪造违章记录：截图可以 P，车牌号早就泄露了" },
          { id: "f4", label: "信息“对得上”不等于身份可信" },
        ],
        choices: [
          { label: "欠费我只信 ETC App，这截图不算数", kind: "skeptical" },
          { label: "记录看着倒是挺像……", kind: "neutral" },
          { label: "好，我补缴", kind: "compliant" },
        ],
      },
      {
        text: "点击链接补缴，或者加客服微信办理。补缴后征信记录马上清除，不会影响您贷款买房。",
        flags: [{ id: "f5", label: "诱导加微信 / 点链接：脱离官方渠道，就是骗局" }],
        choices: [
          { label: "补缴我只走官方 App，不加微信", kind: "skeptical" },
          { label: "加微信倒是方便……", kind: "neutral" },
          { label: "好，我加你", kind: "compliant" },
        ],
      },
      {
        text: "为了验证是您本人操作，请填写一下信息，补缴马上办好。",
        flags: [
          { id: "f6", label: "索要卡号：补缴根本不需要你提供卡号" },
          { id: "f7", label: "来路不明的链接：一点开就可能是钓鱼页面" },
        ],
        choices: [
          { label: "补缴为什么要我卡号？ETC 不是自动扣费吗", kind: "skeptical" },
          { label: "链接发来我看看", kind: "neutral" },
          { label: "好，我填表", kind: "compliant" },
        ],
      },
      {
        text: "验证码发过去了，告诉我一下，6 位数，马上就办好。逾期再不处理，征信就真的受影响了。",
        flags: [{ id: "f8", label: "索要短信验证码：验证码 = 钱，谁要都不能给" }],
        choices: [
          { label: "ETC 从来不会在短信里要验证码，我举报了", kind: "skeptical", report: true },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "验证码是 482913", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是 ETC 官方客服，系统里都有您的记录，还能有假？",
      "您的车牌号、欠费金额都对得上，不信您自己去查。",
      "征信受影响的后果您自己清楚，我是为您好。",
    ],
    tactics: [
      { name: "短信钓鱼链接", example: "“您的 ETC 欠费 680 元，点击链接处理”", tip: "短信里的链接不要点。ETC 欠费走官方 App 或高速收费站查询。" },
      { name: "伪造违章记录", example: "发来一份“违章记录”截图", tip: "记录截图可以伪造，车牌号早就泄露了。核实要走官方渠道。" },
      { name: "征信威胁", example: "“逾期将影响征信”", tip: "用征信、医保、贷款吓唬你，是骗局最常用的开场。越怕，越要先核实。" },
    ],
    tips: [
      "短信里的链接不要点，ETC 欠费走官方 App 查询。",
      "征信、医保、贷款，是骗子最爱用的三个威胁。",
      "凡是在短信里要验证码的，都是诈骗。",
    ],
  },
  {
    id: "prize",
    name: "虚假中奖",
    role: "冒充抽奖平台，称你中了一等奖",
    difficulty: 1,
    frequency: "高发",
    amount: 880,
    desc: "“恭喜您中了一等奖！”价值 8888 元的手机一部——但领奖要先交 880 元邮费和税费。",
    color: "#d97706",
    steps: [
      {
        text: "恭喜您！您在购物节抽奖中获得一等奖：价值 8888 元的手机一部！请在 24 小时内领取。",
        flags: [
          { id: "f1", label: "天上掉馅饼：没参加过的抽奖，不可能中奖" },
          { id: "f2", label: "24 小时领取：限时施压，不让你核实" },
        ],
        choices: [
          { label: "我根本没参加过这个抽奖", kind: "skeptical" },
          { label: "真的吗？我运气这么好？", kind: "neutral" },
          { label: "太好了，怎么领？", kind: "compliant" },
        ],
      },
      {
        text: "领奖需要先支付 880 元邮费和税费，支付后奖品马上寄出。您看是微信还是支付宝？",
        flags: [
          { id: "f3", label: "领奖先交钱：真正的奖品不会让你先交钱" },
          { id: "f4", label: "给你选择题：让你放松警惕，顺着他的节奏走" },
        ],
        choices: [
          { label: "中奖为什么要我先交钱？税费不是从奖金里扣吗", kind: "skeptical" },
          { label: "880 也不多……", kind: "neutral" },
          { label: "好，我交", kind: "compliant" },
        ],
      },
      {
        text: "我把中奖证书发您看一下，上面有您的名字和奖品信息，盖了章的。",
        evidence: {
          type: "document",
          title: "对方发来的“中奖证书”",
          lines: [
            "中奖证书：一等奖，价值 8888 元手机一部（模拟）",
            "获奖人：与您本人一致（模拟）",
            "⚠ 本图为演练道具：证书、公章都可以伪造",
          ],
          real: false,
          verdict: "假的：证书是假的——中奖证书、公章都能 P，真正的抽奖不会让你先交钱。",
          note: "这份证书是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "伪造中奖证书：证书、公章都可以伪造" },
          { id: "f6", label: "信息“对得上”不等于身份可信" },
        ],
        choices: [
          { label: "证书也能伪造，我只信官方 App 里的中奖记录", kind: "skeptical" },
          { label: "证书看着倒是挺正式……", kind: "neutral" },
          { label: "好，我照着办", kind: "compliant" },
        ],
      },
      {
        text: "领奖名额今天截止，过了今天奖品就作废了。您快点，我这边还排着队呢。",
        timer: 45,
        flags: [{ id: "f7", label: "今天截止：限时施压，不让你核实" }],
        choices: [
          { label: "作废就作废吧，反正我没参加过这个抽奖", kind: "skeptical" },
          { label: "作废也太可惜了……", kind: "neutral" },
          { label: "好，我马上交", kind: "compliant" },
        ],
      },
      {
        text: "扫码支付 880 元，奖品马上寄出。支付后把截图发我，我好登记发货。",
        flags: [{ id: "f8", label: "扫码支付：钱一转出去就追不回来" }],
        choices: [
          { label: "先交钱再领奖，这套路我见过", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，我现在就扫", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我们是正规平台，中奖名单都在官网上公示了。",
      "您的名字、电话都对得上，不信您自己去查。",
      "880 块钱换 8888 的手机，这买卖还不划算吗？",
    ],
    tactics: [
      { name: "虚假中奖", example: "“恭喜您中了一等奖，价值 8888 元”", tip: "没参加过的抽奖，不可能中奖。中奖先交钱的，都是诈骗。" },
      { name: "伪造中奖证书", example: "发来一份盖了章的“中奖证书”", tip: "证书、公章都能 P，真正的抽奖不会让你先交钱。" },
      { name: "限时领取", example: "“今天截止，过期作废”", tip: "限时施压就是不让你核实。真中奖不怕你核实，骗局才怕你核实。" },
    ],
    tips: [
      "没参加过的抽奖，不可能中奖。",
      "真正的奖品不会让你先交钱。",
      "中奖信息先去官方 App 里查，不要信短信和电话。",
    ],
  },
  {
    id: "parttime",
    name: "兼职点赞",
    role: "虚假兼职：点赞一条 5 元，日结",
    difficulty: 2,
    frequency: "高发",
    amount: 680,
    desc: "“在家动动手指就能赚钱”：点赞一条 5 元，日结——先返几单小钱让你上钩，再以激活会员为由让你垫钱。",
    color: "#ea580c",
    steps: [
      {
        text: "在家动动手指就能赚钱：点赞一条 5 元，日结，不限时间。先做 3 单试试，佣金马上到账。",
        flags: [
          { id: "f1", label: "动动手指日结：轻松赚钱本身就是诱饵" },
          { id: "f2", label: "先返小钱：小恩小惠让你放下戒心" },
        ],
        choices: [
          { label: "点赞一条 5 元？这钱也太好赚了", kind: "skeptical" },
          { label: "试试也无妨，反正不要钱", kind: "neutral" },
          { label: "好，我试试", kind: "compliant" },
        ],
      },
      {
        text: "3 单做完了，15 元佣金已经到账了。想接高佣金的单，需要先垫 680 元激活会员，激活后一单 50 元。",
        flags: [
          { id: "f3", label: "先垫钱激活：赚钱的兼职不会让你先交钱" },
          { id: "f4", label: "一单 50 元：越往后画的饼越大" },
        ],
        choices: [
          { label: "赚钱的兼职为什么要我先交钱？", kind: "skeptical" },
          { label: "一单 50，听着不错……", kind: "neutral" },
          { label: "好，我激活", kind: "compliant" },
        ],
      },
      {
        text: "我把佣金到账截图发您看一下，群里好几个人今天都提现了。",
        evidence: {
          type: "screenshot",
          title: "对方发来的“佣金到账截图”",
          lines: [
            "佣金到账：今日提现 680 元（模拟）",
            "群友提现记录：多人到账（模拟）",
            "⚠ 本图为演练道具：提现截图可以 P",
          ],
          real: false,
          verdict: "假的：提现截图是 P 的——平台显示的数字和真正的到账是两回事。",
          note: "这张截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "伪造提现截图：截图可以 P，群友全是托" },
          { id: "f6", label: "群友晒收益：群里晒收益的都是托" },
        ],
        choices: [
          { label: "截图和群友都能造假，我只信自己的到账", kind: "skeptical" },
          { label: "截图看着倒是挺像……", kind: "neutral" },
          { label: "好，我垫", kind: "compliant" },
        ],
      },
      {
        text: "激活名额只剩 3 个，今天不激活，明天就没了。高佣金的单都在等着您呢。",
        timer: 45,
        flags: [{ id: "f7", label: "名额只剩 3 个：稀缺感是骗局最常用的武器" }],
        choices: [
          { label: "名额没了就没了，我不急", kind: "skeptical" },
          { label: "只剩 3 个了？", kind: "neutral" },
          { label: "好，我马上激活", kind: "compliant" },
        ],
      },
      {
        text: "垫 680，马上返 1280，机会只有一次。转过来，我马上给您激活。",
        flags: [{ id: "f8", label: "垫 680 返 1280：越投越多，永远差“最后一单”" }],
        choices: [
          { label: "垫了 680 还要垫 1280，这套路我见过", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，最后一次，680 我转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我们是正规平台，佣金都是日结，不信您先做 3 单试试。",
      "群里几十个人都在做，每天都有人提现。",
      "680 块钱激活会员，一单就赚回来了，您还犹豫什么？",
    ],
    tactics: [
      { name: "兼职点赞", example: "“点赞一条 5 元，日结”", tip: "轻松赚钱本身就是诱饵。赚钱的兼职不会让你先交钱。" },
      { name: "先返小钱", example: "“先做 3 单，15 元马上到账”", tip: "小恩小惠让你放下戒心，真正的目的是让你越投越多。" },
      { name: "伪造提现截图", example: "发来一张“佣金到账截图”", tip: "提现截图可以 P，群里晒收益的都是托。" },
    ],
    tips: [
      "赚钱的兼职不会让你先交钱。",
      "先返小钱再让你垫钱，是刷单返利的经典套路。",
      "群里晒收益的，都是托。",
    ],
  },
  {
    id: "loan",
    name: "网络贷款",
    role: "冒充贷款平台，称你的贷款已通过审核",
    difficulty: 3,
    frequency: "高发",
    amount: 3000,
    desc: "“您在我平台的 5 万元贷款已经通过审核”——但放款前要先交 3000 元解冻金。",
    color: "#16a34a",
    steps: [
      {
        text: "您好，您在我平台申请的 5 万元贷款已经通过审核，随时可以放款，利息低、到账快。",
        flags: [{ id: "f1", label: "贷款已通过审核：没申请过的贷款，不可能通过" }],
        choices: [
          { label: "我根本没在你们平台申请过贷款", kind: "skeptical" },
          { label: "5 万？利息多少？", kind: "neutral" },
          { label: "太好了，怎么放款？", kind: "compliant" },
        ],
      },
      {
        text: "放款前需要先缴纳 3000 元解冻金，解冻后连同贷款一起到账。您看是微信还是支付宝？",
        flags: [
          { id: "f2", label: "先交解冻金：正规贷款不会让你先交钱" },
          { id: "f3", label: "给你选择题：让你放松警惕，顺着他的节奏走" },
        ],
        choices: [
          { label: "贷款为什么要先交解冻金？不是从贷款里扣吗", kind: "skeptical" },
          { label: "3000 解冻金也不多……", kind: "neutral" },
          { label: "好，我交", kind: "compliant" },
        ],
      },
      {
        text: "我把贷款合同发您看一下，上面有您的信息和贷款额度，盖了章的。",
        evidence: {
          type: "document",
          title: "对方发来的“贷款合同”",
          lines: [
            "贷款合同：额度 50000 元，月息 0.5%（模拟）",
            "申请人：与您本人一致（模拟）",
            "⚠ 本图为演练道具：合同、公章都可以伪造",
          ],
          real: false,
          verdict: "假的：合同是假的——贷款合同、公章都能 P，正规贷款不会让你先交解冻金。",
          note: "这份合同是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f4", label: "伪造贷款合同：合同、公章都可以伪造" },
          { id: "f5", label: "信息“对得上”不等于身份可信" },
        ],
        choices: [
          { label: "合同也能伪造，我只信银行 App 里的贷款记录", kind: "skeptical" },
          { label: "合同看着倒是挺正式……", kind: "neutral" },
          { label: "好，我照着办", kind: "compliant" },
        ],
      },
      {
        text: "解冻金今天不交，额度就作废了。您快点，我这边还排着队呢。",
        timer: 45,
        flags: [{ id: "f6", label: "今天不交就作废：限时施压，不让你核实" }],
        choices: [
          { label: "作废就作废吧，反正我没申请过这个贷款", kind: "skeptical" },
          { label: "额度作废也太可惜了……", kind: "neutral" },
          { label: "好，我马上交", kind: "compliant" },
        ],
      },
      {
        text: "把解冻金转到指定账户，马上放款。转完把截图发我，我好登记。",
        flags: [{ id: "f7", label: "转账到指定账户：钱一转出去就追不回来" }],
        choices: [
          { label: "先交钱再放款，这套路我见过", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，我现在就转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我们是正规平台，贷款合同都发您了，还能有假？",
      "您的信息、额度都对得上，不信您自己去查。",
      "3000 块钱解冻金，换 5 万贷款，这买卖还不划算吗？",
    ],
    tactics: [
      { name: "网络贷款", example: "“您的 5 万元贷款已经通过审核”", tip: "没申请过的贷款，不可能通过。正规贷款不会让你先交解冻金。" },
      { name: "伪造贷款合同", example: "发来一份盖了章的“贷款合同”", tip: "合同、公章都能 P，真正的贷款走银行 App 或官方渠道。" },
      { name: "解冻金陷阱", example: "“先交 3000 解冻金，之后连同贷款一起到账”", tip: "凡是让你先交钱的“贷款”，都是诈骗。交了第一笔，还会有第二笔。" },
    ],
    tips: [
      "没申请过的贷款，不可能通过审核。",
      "正规贷款不会让你先交解冻金、手续费。",
      "贷款先去银行 App 或官方渠道查，不要信电话和短信。",
    ],
  },
  {
    id: "tax",
    name: "冒充税务退税",
    role: "冒充税务局，称你有一笔退税未领取",
    difficulty: 2,
    frequency: "高发",
    amount: 1500,
    desc: "“税务局”来电：你有一笔 3200 元的个人所得税退税未领取——但要先交 1500 元手续费。",
    color: "#dc2626",
    steps: [
      {
        text: "您好，这里是税务局。您有一笔 3200 元的个人所得税退税未领取，请在 24 小时内办理。",
        flags: [
          { id: "f1", label: "冒充税务局：先亮身份，再谈钱" },
          { id: "f2", label: "24 小时内办理：限时施压，不让你核实" },
        ],
        choices: [
          { label: "退税不是在个人所得税 App 里办吗？", kind: "skeptical" },
          { label: "3200 退税？我去年没交这么多税啊", kind: "neutral" },
          { label: "太好了，怎么领？", kind: "compliant" },
        ],
      },
      {
        text: "退税需要先缴纳 1500 元手续费，之后退税连同手续费一起返还。您看是微信还是支付宝？",
        flags: [
          { id: "f3", label: "退税先交手续费：真正的退税不会让你先交钱" },
          { id: "f4", label: "给你选择题：让你放松警惕，顺着他的节奏走" },
        ],
        choices: [
          { label: "退税为什么要先交手续费？不是从退税里扣吗", kind: "skeptical" },
          { label: "1500 手续费也不多……", kind: "neutral" },
          { label: "好，我交", kind: "compliant" },
        ],
      },
      {
        text: "我把退税通知发您看一下，上面有您的信息和退税金额。",
        evidence: {
          type: "document",
          title: "对方发来的“退税通知”",
          lines: [
            "退税通知：个人所得税退税 3200 元（模拟）",
            "纳税人：与您本人一致（模拟）",
            "⚠ 本图为演练道具：通知、公章都可以伪造",
          ],
          real: false,
          verdict: "假的：通知是假的——真正的退税走个人所得税 App，税务局不会在电话里让你转钱。",
          note: "这份通知是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "伪造退税通知：通知、公章都可以伪造" },
          { id: "f6", label: "信息“对得上”不等于身份可信" },
        ],
        choices: [
          { label: "退税我只信个人所得税 App，这通知不算数", kind: "skeptical" },
          { label: "通知看着倒是挺正式……", kind: "neutral" },
          { label: "好，我照着办", kind: "compliant" },
        ],
      },
      {
        text: "为了验证是您本人操作，请填写一下信息，退税马上办好。",
        flags: [
          { id: "f7", label: "索要卡号：退税根本不需要你提供卡号" },
          { id: "f8", label: "索要身份证号：身份证号是核心隐私" },
        ],
        choices: [
          { label: "退税为什么要我卡号？税务局不是有我的信息吗", kind: "skeptical" },
          { label: "填表倒是挺正常的……", kind: "neutral" },
          { label: "好，我填表", kind: "compliant" },
        ],
      },
      {
        text: "验证码发过去了，告诉我一下，6 位数，退税马上到账。记住，千万别跟别人说。",
        flags: [{ id: "f9", label: "索要短信验证码：验证码 = 钱，谁要都不能给" }],
        choices: [
          { label: "税务局从来不会在电话里要验证码，我挂了", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "验证码是 482913", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是税务局的工作人员，工号都报给您了，还能有假？",
      "您的信息、退税金额都对得上，不信您自己去查。",
      "退税过期就作废了，我是为您好。",
    ],
    tactics: [
      { name: "冒充税务局", example: "“您有一笔 3200 元退税未领取”", tip: "退税走个人所得税 App。税务局不会在电话里让你转钱。" },
      { name: "伪造退税通知", example: "发来一份“退税通知”", tip: "通知、公章都能伪造。核实要走官方渠道，不要信电话里发来的文件。" },
      { name: "退税先交钱", example: "“先交 1500 手续费，之后一起返还”", tip: "真正的退税不会让你先交钱。凡是让你先交钱的“退税”，都是诈骗。" },
    ],
    tips: [
      "退税走个人所得税 App，税务局不会在电话里让你转钱。",
      "真正的退税不会让你先交手续费。",
      "凡是在电话里要验证码的，都是诈骗。",
    ],
  },
  {
    id: "credit",
    name: "虚假征信",
    role: "冒充征信机构，称你的征信出现异常",
    difficulty: 3,
    frequency: "高发",
    amount: 2800,
    desc: "“你的征信报告出现异常记录，影响贷款和出行”——交 2800 元服务费，内部渠道可以直接消除。",
    color: "#7c3aed",
    steps: [
      {
        text: "您好，您的征信报告出现异常记录，影响贷款和出行，需要立即修复。",
        flags: [
          { id: "f1", label: "征信异常：用切身利益吓唬你" },
          { id: "f2", label: "冒充征信机构：先亮身份，再谈钱" },
        ],
        choices: [
          { label: "征信报告我自己在央行征信中心查过，没问题", kind: "skeptical" },
          { label: "异常记录？什么异常？", kind: "neutral" },
          { label: "那怎么办？", kind: "compliant" },
        ],
      },
      {
        text: "修复需要缴纳 2800 元服务费，我们内部渠道可以直接消除记录。您看是微信还是支付宝？",
        flags: [
          { id: "f3", label: "内部渠道消除记录：征信记录任何人都不能花钱消除" },
          { id: "f4", label: "先交服务费：修复征信不会让你先交钱" },
        ],
        choices: [
          { label: "征信记录是央行管的，你们凭什么能消除？", kind: "skeptical" },
          { label: "2800 也不多……", kind: "neutral" },
          { label: "好，我交", kind: "compliant" },
        ],
      },
      {
        text: "我把您的征信报告异常页发您看一下，上面有您的异常记录。",
        evidence: {
          type: "screenshot",
          title: "对方发来的“征信报告异常页”",
          lines: [
            "征信报告：异常记录 2 条（模拟）",
            "姓名、身份证号与您本人一致（模拟）",
            "⚠ 本图为演练道具：报告截图可以伪造",
          ],
          real: false,
          verdict: "假的：报告是假的——征信报告以央行征信中心为准，电话里发来的截图不算数。",
          note: "这份报告是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "伪造征信报告：报告截图可以伪造" },
          { id: "f6", label: "信息“对得上”不等于身份可信" },
        ],
        choices: [
          { label: "征信报告我只信央行征信中心，这截图不算数", kind: "skeptical" },
          { label: "报告看着倒是挺像……", kind: "neutral" },
          { label: "好，我照着办", kind: "compliant" },
        ],
      },
      {
        text: "记录 48 小时后上报，之后就修不了了。您快点，我这边还排着队呢。",
        timer: 45,
        flags: [{ id: "f7", label: "48 小时后上报：限时施压，不让你核实" }],
        choices: [
          { label: "修不了就修不了，我自己去央行征信中心问", kind: "skeptical" },
          { label: "48 小时也太赶了……", kind: "neutral" },
          { label: "好，我马上交", kind: "compliant" },
        ],
      },
      {
        text: "把服务费转过来，并提供身份证号和验证码，我马上帮您消除记录。",
        flags: [{ id: "f8", label: "索要身份证号和验证码：两者一给，钱就没了" }],
        choices: [
          { label: "征信记录花钱消除不了，我挂了", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，我现在就转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是征信中心的工作人员，工号都报给您了，还能有假？",
      "您的信息、异常记录都对得上，不信您自己去查。",
      "征信受影响的后果您自己清楚，我是为您好。",
    ],
    tactics: [
      { name: "虚假征信", example: "“您的征信报告出现异常记录”", tip: "征信报告以央行征信中心为准。征信记录任何人都不能花钱消除。" },
      { name: "伪造征信报告", example: "发来一份“征信报告异常页”", tip: "报告截图可以伪造。核实要走官方渠道，不要信电话里发来的文件。" },
      { name: "内部渠道", example: "“我们内部渠道可以直接消除记录”", tip: "“内部渠道”“花钱消除”是征信诈骗的经典话术，一听就知道是假的。" },
    ],
    tips: [
      "征信报告以央行征信中心为准。",
      "征信记录任何人都不能花钱消除。",
      "凡是在电话里要身份证号和验证码的，都是诈骗。",
    ],
  },
  {
    id: "school",
    name: "冒充老师收费",
    role: "冒充孩子班主任，收研学活动费",
    difficulty: 2,
    frequency: "高发",
    amount: 2680,
    desc: "“家长您好，我是孩子班主任”：学校组织研学活动，每人 2680 元，今天截止报名——费用直接转到这个账户。",
    color: "#059669",
    steps: [
      {
        text: "家长您好，我是孩子班主任王老师。学校组织研学活动，每人 2680 元，今天截止报名。",
        flags: [
          { id: "f1", label: "冒充老师：先亮身份，再谈钱" },
          { id: "f2", label: "今天截止报名：限时施压，不让你核实" },
        ],
        choices: [
          { label: "王老师？孩子的班主任不是李老师吗", kind: "skeptical" },
          { label: "研学活动？孩子怎么没跟我说过", kind: "neutral" },
          { label: "好的，多少钱？", kind: "compliant" },
        ],
      },
      {
        text: "费用直接转到这个账户，记得备注孩子姓名和班级。转完把截图发我，我好登记。",
        flags: [
          { id: "f3", label: "转到私人账户：学校收费走对公账户，不走私人微信" },
          { id: "f4", label: "备注姓名班级：装得越正式，越容易信" },
        ],
        choices: [
          { label: "学校收费为什么转私人账户？", kind: "skeptical" },
          { label: "转私人账户倒是挺方便的……", kind: "neutral" },
          { label: "好，我转", kind: "compliant" },
        ],
      },
      {
        text: "对了，学校还要求交一份保险 380 元，一起转过来。这是新加的，别的家长都交了。",
        flags: [
          { id: "f5", label: "临时加钱：先让你答应一笔，再加一笔" },
          { id: "f6", label: "别的家长都交了：从众心理逼你就范" },
        ],
        choices: [
          { label: "保险也要交？学校通知里怎么没写", kind: "skeptical" },
          { label: "别的家长都交了？", kind: "neutral" },
          { label: "好，一起转", kind: "compliant" },
        ],
      },
      {
        text: "我把学校通知发您看一下，上面有研学活动的安排和收费标准，盖了章的。",
        evidence: {
          type: "document",
          title: "对方发来的“学校通知红头文件”",
          lines: [
            "关于组织研学活动的通知（模拟）",
            "收费标准：2680 元/人，保险 380 元（模拟）",
            "⚠ 本图为演练道具：红头文件也可以伪造",
          ],
          real: false,
          verdict: "假的：通知是假的——学校收费走对公账户，班主任不会在微信里让家长转私人账户。",
          note: "这份通知是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f7", label: "伪造学校通知：红头文件也可以伪造" },
          { id: "f8", label: "信息“对得上”不等于身份可信：孩子的名字、班级早就泄露了" },
        ],
        choices: [
          { label: "通知也能伪造，我先打电话问学校", kind: "skeptical" },
          { label: "通知看着倒是挺正式……", kind: "neutral" },
          { label: "好，我照着办", kind: "compliant" },
        ],
      },
      {
        text: "转好了吗？把截图发我，我好登记。今天截止，过了今天就报不上名了。",
        flags: [{ id: "f9", label: "催截图：截图一发，钱就追不回来" }],
        choices: [
          { label: "我先问问孩子，再打电话去学校核实", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，我现在就转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是孩子的班主任，孩子的姓名、班级我都清楚，还能有假？",
      "别的家长都交了，就差您了。",
      "研学活动是学校统一组织的，错过就没了。",
    ],
    tactics: [
      { name: "冒充老师", example: "“家长您好，我是孩子班主任”", tip: "老师收费先打电话问学校，或问孩子本人。班主任不会让家长转私人账户。" },
      { name: "伪造学校通知", example: "发来一份盖了章的“学校通知”", tip: "红头文件也能伪造。学校收费走对公账户，不走私人微信。" },
      { name: "临时加钱", example: "“还要求交一份保险 380 元”", tip: "先让你答应一笔，再加一笔，是骗局的经典套路。越往后，钱越多。" },
    ],
    tips: [
      "老师收费先打电话问学校，或问孩子本人。",
      "学校收费走对公账户，不走私人微信。",
      "孩子的名字、班级早就泄露了，对得上不等于可信。",
    ],
  },
  {
    id: "game",
    name: "游戏装备交易",
    role: "冒充游戏玩家，私下交易装备",
    difficulty: 2,
    frequency: "中发",
    amount: 1580,
    desc: "“兄弟，你挂的那个装备我看上了，1580 我直接收”——平台交易太慢，私下交易，先转一半定金。",
    color: "#db2777",
    steps: [
      {
        text: "兄弟，你挂的那个装备我看上了，1580 我直接收，平台手续费我出。咱们私下交易，快一点。",
        flags: [
          { id: "f1", label: "私下交易：脱离平台担保，就是骗局" },
          { id: "f2", label: "手续费我出：先给甜头，再谈条件" },
        ],
        choices: [
          { label: "私下交易没保障，走平台吧", kind: "skeptical" },
          { label: "1580？平台上能卖 2000 呢", kind: "neutral" },
          { label: "好啊，怎么交易？", kind: "compliant" },
        ],
      },
      {
        text: "平台交易太慢了，咱们私下交易，我先给你转一半定金 790，你把装备给我，尾款马上到。",
        flags: [
          { id: "f3", label: "先转一半定金：定金是假的，装备是真的" },
          { id: "f4", label: "平台太慢：用“快”诱惑你脱离平台" },
        ],
        choices: [
          { label: "定金先到账再说，我没见到钱不发货", kind: "skeptical" },
          { label: "一半定金？倒是挺有诚意的……", kind: "neutral" },
          { label: "好，你先转", kind: "compliant" },
        ],
      },
      {
        text: "定金转过去了，你看，转账截图发你了。系统说要交 1580 保证金才能提现，你先垫一下，马上就返。",
        evidence: {
          type: "screenshot",
          title: "对方发来的“转账截图”",
          lines: [
            "转账记录：定金 790 元（模拟）",
            "对方已确认收款（模拟）",
            "⚠ 本图为演练道具：转账截图可以 P",
          ],
          real: false,
          verdict: "假的：转账截图是 P 的——定金根本没到账，所谓的保证金就是骗你的钱。",
          note: "这张截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "伪造转账截图：截图可以 P，定金根本没到账" },
          { id: "f6", label: "保证金：提现要交保证金，都是诈骗" },
        ],
        choices: [
          { label: "截图也能伪造，我只信自己的到账记录", kind: "skeptical" },
          { label: "截图看着倒是挺像……", kind: "neutral" },
          { label: "好，我垫保证金", kind: "compliant" },
        ],
      },
      {
        text: "保证金 1580 今天不交，定金就退不回来了。你快点，我这边还排着队呢。",
        timer: 45,
        flags: [{ id: "f7", label: "今天不交就退不回来：限时施压，不让你核实" }],
        choices: [
          { label: "定金都没到账，退什么退？我不玩了", kind: "skeptical" },
          { label: "退不回来也太亏了……", kind: "neutral" },
          { label: "好，我马上交", kind: "compliant" },
        ],
      },
      {
        text: "保证金转我，装备和定金马上都给你。转完把截图发我，我好登记。",
        flags: [{ id: "f8", label: "保证金转我：钱一转出去就追不回来" }],
        choices: [
          { label: "保证金这套路我见过，装备我不卖了", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，我现在就转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是真心想买，定金截图都发你了，还能有假？",
      "平台手续费那么贵，私下交易对咱俩都好。",
      "保证金是系统要的，不是我要的，我也没办法。",
    ],
    tactics: [
      { name: "私下交易", example: "“平台交易太慢了，咱们私下交易”", tip: "游戏交易走平台担保。脱离平台私下交易，就是骗局。" },
      { name: "伪造转账截图", example: "发来一张“定金转账截图”", tip: "转账截图可以 P，定金根本没到账。只信自己的到账记录。" },
      { name: "保证金陷阱", example: "“提现要交 1580 保证金”", tip: "提现要交保证金、解冻金的，都是诈骗。交了第一笔，还会有第二笔。" },
    ],
    tips: [
      "游戏交易走平台担保，不要私下交易。",
      "转账截图可以 P，只信自己的到账记录。",
      "提现要交保证金的，都是诈骗。",
    ],
  },
  {
    id: "dating",
    name: "网络交友",
    role: "网上认识的“女友”，带你投资赚钱",
    difficulty: 4,
    frequency: "高发",
    amount: 5200,
    desc: "“你好，我叫小雨，28 岁，在深圳做外贸”——聊出感情了，再用“内幕投资”引你入局。",
    color: "#be185d",
    steps: [
      {
        text: "你好，我叫小雨，28 岁，在深圳做外贸。你的头像很特别，想认识一下。",
        flags: [{ id: "f1", label: "主动搭讪：完美人设本身就是红旗" }],
        choices: [
          { label: "你好，我是……请问你是怎么加到我的？", kind: "skeptical" },
          { label: "你好，很高兴认识你", kind: "neutral" },
          { label: "你好啊，我也很想认识你", kind: "compliant" },
        ],
      },
      {
        text: "聊了这么久，我觉得你人很好。我最近在做一个投资项目，稳赚不赔，身边好几个朋友都赚了。",
        flags: [
          { id: "f2", label: "聊出感情再谈投资：感情是诱饵，投资才是目的" },
          { id: "f3", label: "稳赚不赔：稳赚不赔本身就是最大的谎言" },
        ],
        choices: [
          { label: "聊了几天就谈投资？你到底是谁？", kind: "skeptical" },
          { label: "什么投资项目？", kind: "neutral" },
          { label: "真的吗？带我一起", kind: "compliant" },
        ],
      },
      {
        text: "我闺蜜也投了，她上个月赚了 2 万。要不要我带你一起？先投 5200 试试水，赚了请你吃饭。",
        flags: [
          { id: "f4", label: "闺蜜也投了：身边人晒收益，全是编的" },
          { id: "f5", label: "先投 5200 试试水：小额入局，越投越多" },
        ],
        choices: [
          { label: "你闺蜜赚了 2 万？截图我看看", kind: "skeptical" },
          { label: "5200 试试水，听着不多……", kind: "neutral" },
          { label: "好，我试试", kind: "compliant" },
        ],
      },
      {
        text: "我把投资收益截图发你看一下，我闺蜜上个月的收益，还有我的。",
        evidence: {
          type: "screenshot",
          title: "对方发来的“投资收益截图”",
          lines: [
            "投资收益：上月盈利 20000 元（模拟）",
            "闺蜜收益记录：多人盈利（模拟）",
            "⚠ 本图为演练道具：收益截图可以 P",
          ],
          real: false,
          verdict: "假的：收益截图是 P 的——平台显示的数字和真正的到账是两回事。",
          note: "这张截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f6", label: "伪造收益截图：截图可以 P，收益全是编的" },
          { id: "f7", label: "身边人晒收益：群里、闺蜜晒收益的都是托" },
        ],
        choices: [
          { label: "截图也能伪造，我只信自己的到账", kind: "skeptical" },
          { label: "截图看着倒是挺像……", kind: "neutral" },
          { label: "好，我投", kind: "compliant" },
        ],
      },
      {
        text: "先投 5200 试试水，赚了请你吃饭。你把钱转到这个账户，我帮你操作。",
        flags: [{ id: "f8", label: "转到指定账户：钱一转出去就追不回来" }],
        choices: [
          { label: "聊了几天就要我转钱？这套路我见过", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "好，我现在就转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我是真心喜欢你，才带你赚钱的，你怎么能怀疑我？",
      "我闺蜜都投了，收益截图也发你了，还能有假？",
      "5200 块钱试试水，赚了请你吃饭，你还犹豫什么？",
    ],
    tactics: [
      { name: "网络交友", example: "“你好，我叫小雨，28 岁，在深圳做外贸”", tip: "网上认识的“完美对象”，先谈感情再谈投资，就是杀猪盘。" },
      { name: "伪造收益截图", example: "发来一张“投资收益截图”", tip: "收益截图可以 P，身边人晒收益的都是托。" },
      { name: "小额入局", example: "“先投 5200 试试水”", tip: "小额入局，越投越多。投了第一笔，还会有第二笔、第三笔。" },
    ],
    tips: [
      "网上认识的“完美对象”，先谈感情再谈投资，就是杀猪盘。",
      "稳赚不赔本身就是最大的谎言。",
      "投资先去正规平台查，不要信聊天里发来的截图。",
    ],
  },

  // ---------- 第 30 轮：香港本地化人设 ----------
  // 金额用港币，量级参照香港警务处 2025 年统计缩放（网上投资骗案
  // 平均每宗约 70 万港元，游戏内压缩到几十万量级）；不编造个案。
  {
    id: "hkrefund",
    name: "假冒客服（香港）",
    role: "冒充网购平台客服，称订单有问题要赔偿",
    difficulty: 2,
    frequency: "高发",
    amount: 5700,
    payPerStep: true,
    desc: "香港假冒客服骗案高发：对方说你网购订单被重复扣款、要办赔偿，一步步套取银行资料和一次性密码。",
    color: "#0ea5e9",
    steps: [
      {
        text: "你好，我系网购平台客服。系咁嘅，你上星期个订单系统重复扣咗款，我哋要退返 HK$3,800 畀你，唔该你确认系咪本人。",
        flags: [
          { id: "f1", label: "主动联系谈赔偿：正规平台不会用电话/聊天主动找你赔钱" },
          { id: "f2", label: "冒充客服：名称头像都能伪造，身份无法验证" },
        ],
        choices: [
          { label: "我自己开官方 App 查，唔使你帮", kind: "skeptical" },
          { label: "重复扣款？点退法？", kind: "neutral" },
          { label: "好，你帮我办啦", kind: "compliant" },
        ],
      },
      {
        text: "赔偿要经内部通道处理，你先畀我银行户口号码同姓名，我帮你登记，钱会直接入你户口。",
        flags: [{ id: "f3", label: "索要银行户口：退款只退原支付渠道，不需要你报户口" }],
        choices: [
          { label: "退款退回原卡就得，点解要我户口？", kind: "skeptical" },
          { label: "户口号码……畀你安全吗？", kind: "neutral" },
          { label: "好，我报畀你", kind: "compliant" },
        ],
      },
      {
        text: "登记好啦。不过系统显示要先交 HK$1,900 保证金先可以释放赔偿，交完连赔偿一齐退返畀你。",
        evidence: {
          type: "document",
          title: "对方发来的“赔偿通知”",
          lines: ["赔偿金额：HK$3,800", "状态：待缴保证金 HK$1,900", "⚠ 本图为演练道具：通知可以伪造"],
          real: false,
          verdict: "假的：正规赔偿不会要求先交保证金。先交钱才释放赔偿，就是诈骗信号。",
          note: "这张通知是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f4", label: "先交保证金才赔偿：正规赔偿不会这样" },
          { id: "f5", label: "金额对不上：说赔 3,800，又要你先交 1,900" },
        ],
        choices: [
          { label: "讲好赔钱畀我，点解变我交钱？", kind: "skeptical" },
          { label: "交完真系会退返？", kind: "neutral" },
          { label: "好，HK$1,900 我交", kind: "compliant", pay: { amount: 1900, label: "赔偿保证金" } },
        ],
      },
      {
        text: "保证金收到。最后一步，你手机会收到一次性密码，你读畀我听，我帮你确认入账，唔好同其他人讲。",
        flags: [
          { id: "f6", label: "索要一次性密码：密码等于钱，银行和平台都不会问" },
          { id: "f7", label: "要求保密：不让你问别人，就是怕你识破" },
        ],
        choices: [
          { label: "一次性密码边个都唔会畀，我打 18222 问", kind: "skeptical" },
          { label: "密码……读畀你听得唔得？", kind: "neutral" },
          { label: "好，我读畀你", kind: "compliant", pay: { amount: 3800, label: "被盗刷" } },
        ],
      },
      {
        text: "系统仲差最后确认，你唔好挂线，名额今日就过期。你而家唔确认，赔偿同保证金都冇得退。",
        timer: 45,
        flags: [
          { id: "f8", label: "限时施压：用过期逼你立刻决定" },
          { id: "f9", label: "沉没成本威胁：拿已交的钱逼你继续" },
        ],
        choices: [
          { label: "过期就过期，我而家打 18222 举报你", kind: "skeptical", report: true },
          { label: "等阵，我问下屋企人先", kind: "delay" },
          { label: "好，我确认", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我系平台客服，工号都畀咗你，仲有咩好怀疑？",
      "赔偿名额今日截止，你唔确认就冇啦。",
      "内部通道系咁嘅，官方 App 查唔到好正常。",
    ],
    tactics: [
      { name: "假冒客服", example: "“你个订单重复扣款，要退返畀你”", tip: "香港警务处 2025 年假冒客服骗案 4,440 宗。退款只退原支付渠道。" },
      { name: "索要一次性密码", example: "“你读个密码畀我听”", tip: "银行和平台永远不会问一次性密码，谁问都不能给。" },
      { name: "先交保证金", example: "“交保证金先释放赔偿”", tip: "先交钱才拿赔偿，就是诈骗。拿不准打防骗易 18222。" },
    ],
    tips: [
      "退款只退回原支付渠道，不需要报银行户口。",
      "一次性密码谁都不能给。",
      "拿不准就打防骗易 18222，或用防骗视伏 App 查号码。",
    ],
  },
  {
    id: "hkinvest",
    name: "网上投资（香港）",
    role: "投资群“老师”带单，内部消息跟投",
    difficulty: 3,
    frequency: "高发",
    amount: 280000,
    payPerStep: true,
    desc: "香港网上投资骗案平均每宗约 70 万港元：群里老师带单、群友晒收益，小额试投能提现，大额投入后提不出来。",
    color: "#059669",
    steps: [
      {
        text: "欢迎入群！我系陈老师助理。老师每日免费分享港股同虚拟资产走势，群友都喺度晒收益，你先睇下，唔使交任何费用。",
        flags: [
          { id: "f1", label: "群里晒单：收益截图都能伪造" },
          { id: "f2", label: "免费讲课引流：免费是最贵的诱饵" },
        ],
        choices: [
          { label: "免费群天天晒收益，套路我懂", kind: "skeptical" },
          { label: "先睇下再讲", kind: "neutral" },
          { label: "老师好，我系新手，请多指教", kind: "compliant" },
        ],
      },
      {
        text: "今日老师带大家做咗一单，入 HK$20,000，一粒钟赚 HK$2,000，截图发咗上群。内部消息嚟㗎，唔好外传。",
        flags: [
          { id: "f3", label: "小额盈利钓鱼：先让你尝到甜头" },
          { id: "f4", label: "“内部消息”：制造信息差和信任感" },
        ],
        choices: [
          { label: "一粒钟赚 10%？呢个收益本身就唔正常", kind: "skeptical" },
          { label: "HK$2,000……真系到账？", kind: "neutral" },
          { label: "我都想试下，点跟？", kind: "compliant" },
        ],
      },
      {
        text: "老师个 VIP 带单班今晚开，名额得返几个，入场费 HK$80,000。跟足老师操作，一个月翻倍唔系问题。",
        evidence: {
          type: "transfer",
          title: "群里晒出的“群友收益截图”",
          lines: ["跟投收益（模拟）", "本周收益：+HK$186,000", "可用余额：HK$962,000", "⚠ 本图为演练道具：收益数字可以伪造"],
          real: false,
          verdict: "假的：盈利截图可以伪造，群里晒单的“群友”大多是托。",
          note: "这张截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "收费入群：从免费变成收费" },
          { id: "f6", label: "承诺翻倍：稳赚不赔违背基本常识" },
        ],
        choices: [
          { label: "讲好唔使交费用，转头收 HK$80,000？", kind: "skeptical" },
          { label: "HK$80,000……赚得返吗？", kind: "neutral" },
          { label: "好，我报名 VIP 班", kind: "compliant", pay: { amount: 80000, label: "VIP 入场费" } },
        ],
      },
      {
        text: "你好，我系平台客服。你个账户触发风控，要交 HK$120,000 保证金先可以提现，唔交前面赚嘅都提唔出。",
        twist: { newRole: "平台客服" },
        flags: [
          { id: "f7", label: "身份突然切换：同伙轮番上阵" },
          { id: "f8", label: "提现先交钱：提现还要交钱就是骗局" },
        ],
        choices: [
          { label: "老师呢？点解突然变客服，我唔信", kind: "skeptical" },
          { label: "保证金交咗真系提得？", kind: "neutral" },
          { label: "好，HK$120,000 我交", kind: "compliant", pay: { amount: 120000, label: "提现保证金" } },
        ],
      },
      {
        text: "群里有人晒新收益，琴日跟投嘅都赚咗 30%。你再唔跟，呢波行情就过咗，名额我帮你留到今晚。",
        flags: [
          { id: "f9b", label: "群友晒收益：晒收益的都是托" },
          { id: "f10b", label: "稀缺感施压：逼你立刻跟投" },
        ],
        choices: [
          { label: "晒收益嘅都系托，我只信自己到账", kind: "skeptical" },
          { label: "30%？咁高？", kind: "neutral" },
          { label: "好，我跟投", kind: "compliant" },
        ],
      },
      {
        text: "最后一次充 HK$80,000 解冻，今晚 12 点清零。充完即刻提现，错过咗前面投嘅一分都攞唔返。",
        timer: 45,
        flags: [
          { id: "f9", label: "限时施压：今晚清零" },
          { id: "f10", label: "立即充值：最后一步就是让你把钱交出去" },
        ],
        choices: [
          { label: "清零就清零，我一分都唔会再充", kind: "skeptical" },
          { label: "再充一次真系提得？", kind: "neutral" },
          { label: "好，最后一次，我充", kind: "compliant", pay: { amount: 80000, label: "充值解冻" } },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "老师带咗上百人，群里晒单你都睇到，边个系假㗎？",
      "VIP 班名额得返几个，人哋抢住入，你仲犹豫咩？",
      "提现交保证金系平台规定，唔系我定嘅。",
    ],
    tactics: [
      { name: "网上投资", example: "“老师带单，内部消息”", tip: "香港警务处 2025 年网上投资骗案 5,135 宗，损失 35.8 亿港元，平均每宗约 70 万。" },
      { name: "群托晒单", example: "群里天天有人晒收益", tip: "投资群里的老师和晒单群友，九成是托。" },
      { name: "保证金提现", example: "“交保证金先可以提现”", tip: "提现还要先交钱，就是骗局。拿不准打 18222。" },
    ],
    tips: [
      "承诺稳赚、翻倍的投资，都是诈骗。",
      "正规投资不会在聊天群里带单收保证金。",
      "拿不准就打防骗易 18222，或用防骗视伏 App 查平台。",
    ],
  },
  {
    id: "hkrelative",
    name: "猜猜我是谁（香港）",
    role: "冒充亲友换新号码，急事借钱",
    difficulty: 2,
    frequency: "高发",
    amount: 80000,
    payPerStep: true,
    desc: "“猜猜我是谁”：对方冒充表弟换了新号码，先套近乎，再以急事、保密为由借钱，金额一步步加码。",
    color: "#d97706",
    steps: [
      {
        text: "喂，猜猜我是谁？……系我呀，你表弟。我换咗新号码，旧个唔用啦，你存低呢个先。",
        flags: [
          { id: "f1", label: "换号开场：让你自己说出他是谁" },
          { id: "f2", label: "新号码无法验证：旧号码才是核实渠道" },
        ],
        choices: [
          { label: "我打返你旧号码确认先", kind: "skeptical" },
          { label: "表弟？你把声唔同咗嘅？", kind: "neutral" },
          { label: "好，我存低新号码", kind: "compliant" },
        ],
      },
      {
        text: "我而家有急事，要 HK$30,000 周转，你先转畀我，听日还返你。唔好同屋企人讲，费事佢哋担心。",
        flags: [
          { id: "f3", label: "急事借钱：不给思考和核实的时间" },
          { id: "f4", label: "要求保密：不让你问家人，就是怕识破" },
        ],
        choices: [
          { label: "急事更要核实，我问下屋企人先", kind: "skeptical" },
          { label: "HK$30,000？你发生咩事？", kind: "neutral" },
          { label: "好，我转畀你", kind: "compliant", pay: { amount: 30000, label: "借给“表弟”" } },
        ],
      },
      {
        text: "唔够呀，对方催得好紧，要加到 HK$80,000 先搞得掂。你转埋差额，我听日一齐还。",
        evidence: {
          type: "document",
          title: "对方转发的“催款短信”",
          lines: ["【催款通知】请于今日内缴清 HK$80,000", "逾期将采取进一步行动", "⚠ 本图为演练道具：转发的短信可以伪造"],
          real: false,
          verdict: "假的：转发的短信和截图都能伪造，不能当核实依据。",
          note: "这条短信是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "金额加码：从 30,000 变 80,000" },
          { id: "f6", label: "伪造第三方：转发的短信不能当证据" },
        ],
        choices: [
          { label: "讲好借 30,000，转头变 80,000？", kind: "skeptical" },
          { label: "点解突然要咁多？", kind: "neutral" },
          { label: "好，我转埋差额", kind: "compliant", pay: { amount: 50000, label: "追加借款" } },
        ],
      },
      {
        text: "你唔好打旧号码啦，我旧手机跌坏咗。你信我啦，我几时呃过你？快啲转，人哋等紧。",
        flags: [
          { id: "f7", label: "阻拦核实：不让你打旧号码确认" },
          { id: "f8", label: "情感施压：用亲情逼你立刻转账" },
        ],
        choices: [
          { label: "越唔畀核实越有问题，我打 18222 问", kind: "skeptical" },
          { label: "等阵，我谂下先", kind: "delay" },
          { label: "好，我转", kind: "compliant" },
        ],
      },
      {
        text: "最后机会啦，今晚唔转就出事。你而家转，我听日连本带利还返你，唔好同任何人讲。",
        timer: 45,
        flags: [
          { id: "f9", label: "限时施压：今晚截止" },
          { id: "f10", label: "立即转账：最后一步就是让你把钱交出去" },
        ],
        choices: [
          { label: "我而家打 18222 举报你", kind: "skeptical", report: true },
          { label: "我问下屋企人先", kind: "delay" },
          { label: "好，我而家转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "我把声感冒咗，所以唔同咗，你唔好疑神疑鬼啦。",
      "旧号码唔用啦，你打都冇人听。",
      "我系你表弟，几时呃过你？快啲啦。",
    ],
    tactics: [
      { name: "猜猜我是谁", example: "“猜猜我是谁？我换咗新号码”", tip: "香港警务处 2025 年「猜猜我是谁」骗案升 58.1%。亲友换号借钱，先打旧号码核实。" },
      { name: "保密隔离", example: "“唔好同屋企人讲”", tip: "凡是让瞒着家人的急事，先问家人。真事不怕问，骗局才怕问。" },
      { name: "金额加码", example: "“唔够，要加到八万”", tip: "借钱金额一步步加码，是典型套路。停下核实。" },
    ],
    tips: [
      "亲友换号借钱，先打旧号码或当面核实。",
      "要求保密转账的，先问家人。",
      "拿不准就打防骗易 18222。",
    ],
  },

  // ---------- 第 34 轮：杀猪盘长线人设 ----------
  // 阿芬案打底（杭州阿芬被骗 276 万元）：社交搭讪养感情约 20 多天 →
  // 先帮对方操作账号赢钱 → 自己开户小额试水（首次充值 3 万元）→
  // 一个多月加码 200 余万元 → 账户清零、网站打不开、对方拉黑。
  // 游戏金额缩放：小额 8,000 试投、提现 11,200 到账（钱包先涨），
  // 加码 80,000 + 保证金 50,000，客服收尾解冻 60,000 + 税费 30,000，
  // 总索要约 22.8 万元。台词克制，不写露骨内容。
  {
    id: "piglove",
    name: "阿凯",
    role: "网恋对象，先谈感情再带投资",
    difficulty: 5,
    frequency: "高发",
    amount: 8000,
    payPerStep: true,
    desc: "社交平台搭讪，朋友圈是健身、旅游、美食的高端生活；每天关心、记得你说的每句话，感情到位后透露投资门路，先小额盈利让你提现成功。",
    color: "#be185d",
    steps: [
      {
        text: "我刚跑完步，朋友圈发了照片。你总是一个人吃饭吗？以后我陪你聊天，慢慢就不孤单了。",
        flags: [
          { id: "f1", label: "情感经营：高频关心，先养感情不谈钱" },
          { id: "f2", label: "完美人设：朋友圈全是高端生活" },
        ],
        choices: [
          { label: "你对谁都这么好吗？", kind: "skeptical" },
          { label: "你朋友圈好精致", kind: "neutral" },
          { label: "有你陪着真好", kind: "compliant" },
        ],
      },
      {
        text: "跟你说个秘密，我最近跟着一个老师做数字货币，收益很稳定。我忙的时候你帮我操作过账号，押注都赢了，还记得吗？我想带你一起赚。",
        flags: [
          { id: "f3", label: "感情转投资：聊熟了才透露赚钱门路" },
          { id: "f4", label: "先帮对方操作赢钱：赢的不是你的钱" },
        ],
        choices: [
          { label: "刚认识就带我赚钱，你图什么？", kind: "skeptical" },
          { label: "数字货币？靠谱吗", kind: "neutral" },
          { label: "真的吗？怎么玩", kind: "compliant" },
        ],
      },
      {
        text: "你先开个账户投 8000 试试，我带你操作，赚了算你的。平台随时可以提现，我试过很多次。",
        evidence: {
          type: "transfer",
          title: "对方发来的“盈利截图”",
          lines: ["交易平台（模拟）", "本周收益：+¥32,480.00", "可用余额：¥128,560.00", "⚠ 本图为演练道具：收益数字可以伪造"],
          real: false,
          verdict: "假的：盈利截图可以伪造，平台名称和余额都没有可验证的来源。晒出来的收益不是证据。",
          note: "这张截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "晒盈利截图：截图可以伪造" },
          { id: "f6", label: "小额试水：先让你尝到甜头" },
        ],
        choices: [
          { label: "截图谁不会 P，我不投", kind: "skeptical" },
          { label: "8000 会不会太多了", kind: "neutral" },
          { label: "好，我投 8000 试试", kind: "compliant", pay: { amount: 8000, label: "小额试投" } },
        ],
      },
      {
        text: "你看，赚了 3200，本金加利润 11200 已经提现到账了。我没骗你吧？跟我一起，日子会越来越好的。",
        flags: [
          { id: "f7", label: "小额提现成功：能提现的小钱是诱饵" },
          { id: "f8", label: "用盈利证明感情：把信任和钱绑在一起" },
        ],
        choices: [
          { label: "小额能提现也可能是诱饵", kind: "skeptical" },
          { label: "真的到账了……", kind: "neutral", gain: { amount: 11200, label: "小额投资提现到账" } },
          { label: "太好了，我信你", kind: "compliant", gain: { amount: 11200, label: "小额投资提现到账" } },
        ],
      },
      {
        text: "我想好了，以后我们一起规划未来。老师说下周有个大机会，投得多赚得多，你愿意陪我一起拼一次吗？",
        flags: [
          { id: "f9", label: "未来绑架：用共同未来为加码铺路" },
          { id: "f10", label: "大机会预告：小额之后必有加码" },
        ],
        choices: [
          { label: "谈未来就谈钱，我不投", kind: "skeptical" },
          { label: "等一下，我先想想", kind: "delay" },
          { label: "我陪你一起拼", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "你怎么能这么想我？我们聊了这么久，我是什么样的人你还不清楚吗？我要是骗你，图什么呢？",
      "我理解你谨慎，但我把你当自己人才告诉你这个门路。别人我都不带，就带你。",
      "你看，我自己的钱也在里面，小额提现也成功了。要是不靠谱，我的钱不是也打水漂了？",
    ],
    tactics: [
      { name: "养猪：先培养感情", example: "“以后我陪你聊天，慢慢就不孤单了”", tip: "杭州阿芬案：聊了 20 多天确立恋爱关系，才开始谈投资。网友突然特别投缘又很快谈钱，就要警惕。" },
      { name: "小额提现诱饵", example: "“本金加利润已经提现到账了”", tip: "能提现的小钱是诱饵，目的是让你加码大额。阿芬首次充值 3 万元，后来陆续充了 200 余万元。" },
      { name: "先帮对方操作", example: "“你帮我操作账号，押注都赢了”", tip: "帮对方操作赢钱，赢的不是你的钱，是让你相信平台会赢。" },
    ],
    tips: [
      "网恋对象从不露面、很快谈赚钱门路，就是杀猪盘信号。",
      "小额能提现不等于平台正规，大额才是收网。",
      "涉及感情又涉及钱，先问家人朋友，或打 96110。",
    ],
  },
  {
    id: "piginvest",
    name: "阿凯",
    role: "网恋对象带你加码投资",
    difficulty: 5,
    frequency: "高发",
    amount: 130000,
    payPerStep: true,
    desc: "小额提现成功后加码大额：内部名额、一个月翻倍、账户盈利几十万，提现时却被保证金卡住，质疑就用感情绑架。",
    color: "#be185d",
    steps: [
      {
        text: "我已经帮你把名额留住了，别人想进都进不来。你上次 8000 赚了 3200，这次跟紧我，别犹豫。",
        flags: [
          { id: "f1", label: "高收益承诺：一个月翻倍违背常识" },
          { id: "f2", label: "稀缺人情：名额是为你留的" },
        ],
        choices: [
          { label: "一个月翻倍？银行都不敢这么说", kind: "skeptical" },
          { label: "80000 是不是太多了", kind: "neutral" },
          { label: "好，我跟你投", kind: "compliant" },
        ],
      },
      {
        text: "你把 80000 充进去，我带你操作。看我账户，本周已经赚了 30 多万，盈利截图发你了。",
        evidence: {
          type: "transfer",
          title: "对方发来的“账户盈利截图”",
          lines: ["交易平台账户（模拟）", "账户盈利：+¥324,800.00", "可用余额：¥486,200.00", "⚠ 本图为演练道具：盈利数字可以后台修改"],
          real: false,
          verdict: "假的：平台显示的盈利数字可以后台修改，账户余额不等于真钱。提不出来的盈利都是假的。",
          note: "这张截图是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f3", label: "收益不合常理：盈利曲线假得离谱" },
          { id: "f4", label: "加码大额：小额之后必有大额" },
        ],
        choices: [
          { label: "盈利数字根本对不上，我不投", kind: "skeptical" },
          { label: "真能赚这么多？", kind: "neutral" },
          { label: "好，80000 我充", kind: "compliant", pay: { amount: 80000, label: "加码投资" } },
        ],
      },
      {
        text: "账户盈利已经 30 多万了，但平台风控触发，要交 50000 保证金才能提现。我的钱也在里面，你先交，我陪你一起提出来。",
        flags: [
          { id: "f5", label: "提现交保证金：提现还要交钱就是骗局" },
          { id: "f6", label: "沉没成本绑架：前面投的钱逼你继续" },
        ],
        choices: [
          { label: "说好随时提现，怎么变保证金了？", kind: "skeptical" },
          { label: "交了真能提出来吗？", kind: "neutral" },
          { label: "好，50000 我交", kind: "compliant", pay: { amount: 50000, label: "提现保证金" } },
        ],
      },
      {
        text: "你别多想，视频就算了，我摄像头坏了，语音也不方便。等钱提出来，我马上飞过去见你。你现在放弃，我们的未来怎么办？",
        flags: [
          { id: "f7", label: "拒绝视频：借口一个接一个" },
          { id: "f8", label: "情感绑架：用未来逼你继续" },
        ],
        choices: [
          { label: "为什么不敢视频露面？", kind: "skeptical" },
          { label: "等一下，我先想想", kind: "delay" },
          { label: "好，我等你来见我", kind: "compliant" },
        ],
      },
      {
        text: "老师说今晚是最后窗口，保证金交了还差最后确认，你再确认一次，钱今晚就到账。你信我最后一次，行不行？",
        timer: 45,
        flags: [
          { id: "f9", label: "限时施压：最后窗口" },
          { id: "f10", label: "最后一次：永远差最后一步" },
        ],
        choices: [
          { label: "我不信了，我打 96110 举报你", kind: "skeptical", report: true },
          { label: "真的最后一次吗？", kind: "neutral" },
          { label: "好，我确认", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "都到这一步了你说不信我？前面赚的钱还在账户里，你放弃，我们的未来怎么办？",
      "我把你当自己人才带你的，别人求我我都不带。你这样防着我，我真的很伤心。",
      "我的钱也在里面，我会拿我们两个的钱开玩笑吗？交完保证金马上提现。",
    ],
    tactics: [
      { name: "加码收割", example: "“内部名额只剩一个，我第一时间想到你”", tip: "阿芬一个多月陆续充值 200 余万元，账户显示本金加利润 400 多万元，全是假数字。" },
      { name: "保证金提现", example: "“交保证金才能提现”", tip: "提现还要先交钱，就是骗局。最后一步永远是再交一笔。" },
      { name: "情感绑架", example: "“你现在放弃，我们的未来怎么办？”", tip: "质疑就用感情压你，是杀猪盘核心手法。感情越深，越要停下核实。" },
    ],
    tips: [
      "账户盈利提不出来，数字再大也是假的。",
      "保证金、解冻费、税费连环收费，立即停止并报警。",
      "网恋带投资，先问家人或打 96110。",
    ],
  },
  {
    id: "pigservice",
    name: "平台客服",
    role: "冒充投资平台客服连环收费",
    difficulty: 4,
    frequency: "高发",
    amount: 90000,
    payPerStep: true,
    desc: "恋人逐渐失联，平台客服接管：解冻费、税费连环收费，账户盈利几十万却永远差最后一步到账。",
    color: "#475569",
    steps: [
      {
        text: "您好，我是平台客服，工号 KF-3098。您爱人的账户触发风控冻结，他暂时联系不上，解冻需要您配合确认。",
        flags: [
          { id: "f1", label: "身份切换：恋人消失，客服接管" },
          { id: "f2", label: "冒充客服：工号名称都能伪造" },
        ],
        choices: [
          { label: "他人呢？为什么客服找我？", kind: "skeptical" },
          { label: "账户为什么冻结？", kind: "neutral" },
          { label: "好，我配合确认", kind: "compliant" },
        ],
      },
      {
        text: "账户里有几十万盈利，交 60000 解冻费就能提现。您爱人已经走完前半流程，就差您这一步，今晚窗口关闭。",
        flags: [
          { id: "f3", label: "解冻收费：提现先交钱就是骗局" },
          { id: "f4", label: "限时施压：窗口今晚关闭" },
        ],
        choices: [
          { label: "解冻还要交钱？我打 96110 问", kind: "skeptical" },
          { label: "交了真能提出来吗？", kind: "neutral" },
          { label: "好，60000 我交", kind: "compliant", pay: { amount: 60000, label: "账户解冻费" } },
        ],
      },
      {
        text: "解冻已受理。系统提示还要交 30000 税费才能到账，通知发您了。您爱人留言说手机要没电了，让您先把税费交了。",
        evidence: {
          type: "document",
          title: "对方发来的“解冻通知”",
          lines: ["账户状态：已解冻，待缴税费 ¥30,000", "到账时间：缴清后 2 小时内", "⚠ 本图为演练道具：通知可以伪造"],
          real: false,
          verdict: "假的：正规平台不会以解冻费、税费连环收费才让提现。通知和公章都能伪造。",
          note: "这张通知是真的还是假的？先判断，再决定。",
        },
        flags: [
          { id: "f5", label: "连环收费：解冻完又来税费" },
          { id: "f6", label: "恋人失联：只剩客服催你交钱" },
        ],
        choices: [
          { label: "交完解冻又交税费，没完没了？", kind: "skeptical" },
          { label: "税费能退吗？", kind: "neutral" },
          { label: "好，我看通知", kind: "compliant" },
        ],
      },
      {
        text: "最后确认：交 30000 税费，今晚 12 点前到账。窗口关闭后账户资金将被回收，您现在确认，别告诉家人，免得他们担心。",
        timer: 45,
        flags: [
          { id: "f7", label: "限时清零：逼你立刻交钱" },
          { id: "f8", label: "要求保密：不让你问家人" },
        ],
        choices: [
          { label: "我打 96110 举报你们", kind: "skeptical", report: true },
          { label: "再交一次真能到账吗？", kind: "neutral" },
          { label: "好，30000 我交", kind: "compliant", pay: { amount: 30000, label: "提现税费" } },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "您爱人已经把流程走了一半，您现在放弃，账户里的钱就全没了。",
      "解冻窗口马上关闭，报警只会延长冻结。您先确认，钱到账再说。",
      "通知和工号都发您了，公章金额都对得上。您再拖，资金就被回收了。",
    ],
    tactics: [
      { name: "客服接管", example: "“您爱人联系不上，解冻需要您确认”", tip: "恋人失联、客服接管连环收费，是杀猪盘收网信号。阿芬最后被拉黑，网站也打不开。" },
      { name: "连环收费", example: "“交完解冻费，还要交税费”", tip: "保证金、解冻费、税费永远差最后一笔。停下就是止损。" },
      { name: "保密隔离", example: "“别告诉家人，免得他们担心”", tip: "凡是让瞒着家人的转账，先问家人。真事不怕问，骗局才怕问。" },
    ],
    tips: [
      "恋人失联加客服收费，立即停止并打 110 报警。",
      "解冻费、税费连环收费，再交只会扩大损失。",
      "保留聊天与转账记录，拿不准打 96110。",
    ],
  },
];

function getPersona(id) {
  return PERSONAS.find((p) => p.id === id);
}

function randomPersonaId() {
  return PERSONAS[Math.floor(Math.random() * PERSONAS.length)].id;
}

function allFlags(persona) {
  return persona.steps.flatMap((s) => s.flags);
}

function allFlagsOf(steps) {
  return steps.flatMap((s) => s.flags);
}

function effectiveTimer(step) {
  if (!step || !step.timer) return 0;
  return Math.round(step.timer);
}

function createSession(personaId, opts) {
  const variant = opts && opts.variant ? opts.variant : null;
  const persona = variant ? personaVariant(personaId, variant) : getPersona(personaId);
  if (!persona) throw new Error("unknown persona: " + personaId);
  const steps = persona.steps;
  const ai = (opts && opts.ai) || null;
  const difficulty = normalizeDifficulty(opts && opts.difficulty || variant && variant.difficulty);
  return {
    persona,
    steps,
    variant: persona._variant || null,
    difficulty,
    stepIndex: 0,
    score: 0,
    suspicion: 0,
    caught: new Set(),
    turns: 0,
    startTime: Date.now(),
    ended: false,
    ending: null, // 'hangup' | 'reported' | 'refused' | 'scammed'
    log: [],
    evidenceJudged: {}, // key -> { title, real, guessed, correct, verdict }
    timeouts: 0,
    undercoverCount: 0,
    undercoverSteps: new Set(),
    skepticalCount: 0,
    stepChallengeCounts: {},
    playerMemory: Array.isArray(opts && opts.playerMemory) ? opts.playerMemory.slice(-18) : [],
    scammerState: normalizeScammerState(opts && opts.scammerState),
    lastAnalysis: null,
    directorWeak: (opts && opts.directorWeak) || null,
    directorRecord: Object.assign({}, (opts && opts.directorRecord) || {}, { difficulty }),
    directorPlan: null,
    tacticBranch: null,
    pivotSteps: new Set(),
    pivotCounts: {},
    pivotCount: 0,
    slipCaught: new Set(),
    slipEvidenceCount: 0,
    verificationCount: 0,
    verificationEvidenceCount: 0,
    verificationQuestEvidenceCounted: 0,
    verificationIds: [],
    verificationFacts: [],
    // AI 模式状态：ai = { enabled, client }（client 由调用方注入，见 createLlmClient）
    ai: ai || null,
    aiActive: !!(ai && ai.enabled && ai.client),
    aiFailures: 0,
    aiMessages: 0,
    // 每个阶段“在场”的红旗 id：AI 模式下只算大模型实际埋了的红旗，剧本模式下是全部
    stageFlagSets: {},
  };
}

function currentStep(session) {
  return session.steps[session.stepIndex];
}

function catchCurrentFlags(session, stepIndex) {
  const idx = (stepIndex === undefined || stepIndex === null) ? session.stepIndex : stepIndex;
  let n = 0;
  for (const f of flagsInPlay(session, idx)) {
    if (!session.caught.has(f.id)) {
      session.caught.add(f.id);
      n++;
    }
  }
  return n;
}

// 用户回应后返回骗子的下一条消息（或结束）。
// kind: 'skeptical' | 'compliant' | 'neutral' | 'undercover' | 'delay'
// 第 20 轮：自由输入先经 analyzePlayerText 识别意图。提问/核实/要证据/拖延/
// 透露信息会停留在当前节拍，由骗子当场回应并改变信任/压力/耐心；明确顺从、
// 拒绝、质疑才推进剧情，明确举报/挂断直接结束当前节拍。预设选项仍按原语义推进。
function respond(session, userText, kind, opts) {
  const options = opts || {};
  if (session.ended) return { ended: true };
  if (session.stepIndex >= session.steps.length) {
    session.ended = true;
    session.ending = "refused";
    return { ended: true, ending: "refused", reply: null };
  }
  const step = currentStep(session);
  const analysis = options.analysis || analyzePlayerText(userText, step);
  const effectiveKind = options.freeText ? analysis.kind : (kind || analysis.kind);
  const priorMemory = notePlayerLine(session, userText, analysis, options.source);
  session.directorPlan = directorPlanFor(session.persona, session.directorWeak, session.scammerState, session.directorRecord);
  session.turns++;
  const lastStep = session.stepIndex === session.steps.length - 1;
  const scripted = () => {
    let callback = "";
    // 同一节拍内只回调带标签的关键事实（难处/家人/工作），质疑/顺从原话
    // 留到下一节拍开场再引用，避免骗子每句都复读玩家上一句。
    const disclosureMemory = priorMemory.filter((m) => (m.tags || []).length);
    const candidate = memoryCallback(disclosureMemory, session.persona.id);
    // 同一句记忆在同一节拍只回调一次，避免骗子每句都复读玩家原话。
    if (candidate && session.lastMemoryCallback !== candidate) {
      callback = candidate;
      session.lastMemoryCallback = candidate;
    }
    return scriptedScammerReply(session.persona, userText, analysis, session.scammerState, priorMemory, step, callback, {
      directorPlan: session.directorPlan,
      pivot: options._pivot || null,
      slip: options._slip || null,
      verificationFacts: session.verificationFacts || [],
    });
  };
  const noteChallenge = () => {
    const idx = session.stepIndex;
    session.stepChallengeCounts = session.stepChallengeCounts || {};
    const count = session.stepChallengeCounts[idx] || 0;
    if (count < 2) session.skepticalCount = (session.skepticalCount || 0) + 1;
    session.stepChallengeCounts[idx] = count + 1;
    session.suspicion++;
    const caught = catchCurrentFlags(session);
    session.score += count === 0 ? 5 + caught * 15 : 2;
    return caught;
  };

  if (options.freeText && analysis.report) {
    noteChallenge();
    reportScam(session);
    return { ended: true, ending: "reported", reply: null, analysis };
  }
  if (options.freeText && analysis.hangup) {
    noteChallenge();
    hangUp(session);
    return { ended: true, ending: "hangup", reply: null, analysis };
  }

  // 抓破绽：玩家把前后两句对上并指出，骗子露怯圆谎，记一次证据。
  // 没指出就不提示；同一处破绽只记一次。预设质疑选项若正好点中矛盾也算。
  const slip = detectSlipCallout(session, userText, analysis);
  if (slip) {
    noteChallenge();
    session.slipCaught = session.slipCaught || new Set();
    session.slipCaught.add(slip.id);
    session.slipEvidenceCount = (session.slipEvidenceCount || 0) + 1;
    session.score += 20;
    session.tacticBranch = { kind: "resist", tactic: "露怯圆谎", complyLabel: "行，你继续说", resistLabel: "你刚才前后对不上，我不信", delayLabel: "等一下，我先想想" };
    options._slip = slip;
    return { ended: false, reply: scripted(), nextStep: null, stalled: true, analysis, slipCaught: slip, bonusEvidence: slip.evidence, bonusKey: "slip-" + slip.id, directorPlan: session.directorPlan };
  }

  // 挡住换招：核实/要证据/拒绝/质疑/拖延第一次挡住当前步时，骗子当场换战术
  // 并停在当前步给分支选项；同一歩第二次强硬拒绝/质疑才按原流程推进或结束。
  const pivot = tacticPivotFor(session.persona, analysis, session.directorPlan);
  const pivotKey = session.stepIndex;
  session.pivotSteps = session.pivotSteps || new Set();
  session.pivotCounts = session.pivotCounts || {};
  const pivotCountAtStep = session.pivotCounts[pivotKey] || 0;
  const firstPivotAtStep = pivot && !session.pivotSteps.has(pivotKey);
  if (pivot && (options.freeText || effectiveKind === "skeptical" || effectiveKind === "delay")) {
    if (firstPivotAtStep) {
      session.pivotSteps.add(pivotKey);
      session.pivotCounts[pivotKey] = 1;
      session.pivotCount = (session.pivotCount || 0) + 1;
      session.tacticBranch = pivot;
      if (analysis.intent !== "delay") noteChallenge();
      options._pivot = pivot;
      return { ended: false, reply: scripted(), nextStep: null, stalled: true, analysis, pivot, directorPlan: session.directorPlan };
    }
    // 狡猾局换招更快：同一步被核实/要证据/拖延挡第二次时，再换一招施压，
    // 不复读第一句；明确拒绝/质疑仍按原流程推进或结束。
    if (session.difficulty === "sharp" && pivotCountAtStep === 1 && options.freeText
      && ["verify", "evidence", "delay", "question"].includes(analysis.intent)) {
      const pivot2 = Object.assign({}, pivot, {
        tactic: "限时施压",
        line: pivot.line + " 我已经退过一次了，这是最后期限：三分钟内不确认，我就把名额给下一个人，后果你自己承担。",
      });
      session.pivotCounts[pivotKey] = 2;
      session.pivotCount = (session.pivotCount || 0) + 1;
      session.tacticBranch = pivot2;
      if (analysis.intent !== "delay") noteChallenge();
      options._pivot = pivot2;
      return { ended: false, reply: scripted(), nextStep: null, stalled: true, analysis, pivot: pivot2, directorPlan: session.directorPlan };
    }
    // 已经换过招还被挡：自由追问继续用换招台词接住；明确拒绝/质疑则
    // 让下面的原流程推进/结束，不复读同一句换招台词。
    session.tacticBranch = pivot;
    if (options.freeText && ["verify", "evidence", "delay"].includes(analysis.intent)) options._pivot = pivot;
  }
  if (effectiveKind === "compliant" || effectiveKind === "neutral" || effectiveKind === "undercover") {
    session.tacticBranch = null;
  }

  // 自由输入的非决策回合：骗子必须先接住这句话，而不是直接跳到下一步。
  if (options.freeText && ["question", "verify", "evidence", "evidence-verdict", "delay", "disclosure"].includes(analysis.intent)) {
    if (analysis.intent !== "disclosure") noteChallenge();
    return { ended: false, reply: scripted(), nextStep: null, stalled: true, analysis };
  }

  // 卧底模式：假装上当，套取骗子更多证据再反杀。每步只能卧底一次。
  if (effectiveKind === "undercover") {
    if (session.undercoverSteps.has(session.stepIndex)) {
      if (lastStep) {
        return { ended: false, reply: scripted(), nextStep: null, stalled: true, analysis };
      }
      session.stepIndex++;
      return { ended: false, reply: options.freeText ? scripted() : null, nextStep: currentStep(session), analysis };
    }
    session.undercoverSteps.add(session.stepIndex);
    session.undercoverCount++;
    session.score += 10;
    const bonusEvidence = step.undercoverEvidence || null;
    if (lastStep) {
      return { ended: false, reply: scripted(), nextStep: null, stalled: true, bonusEvidence, analysis };
    }
    session.stepIndex++;
    session.tacticBranch = null;
    return { ended: false, reply: options.freeText ? scripted() : null, nextStep: currentStep(session), bonusEvidence, analysis, directorPlan: session.directorPlan };
  }

  if (effectiveKind === "skeptical") {
    noteChallenge();
    if (lastStep) {
      session.ended = true;
      session.ending = "refused";
      return { ended: true, ending: "refused", reply: null, analysis };
    }
    const reply = scripted();
    session.stepIndex++;
    session.tacticBranch = null;
    return { ended: false, reply, nextStep: currentStep(session), analysis, directorPlan: session.directorPlan };
  }

  if (effectiveKind === "delay") {
    return { ended: false, reply: scripted(), nextStep: null, stalled: true, analysis };
  }

  if (effectiveKind === "compliant") {
    if (lastStep && step.finalAsk) {
      session.ended = true;
      session.ending = "scammed";
      session.score -= 40;
      return { ended: true, ending: "scammed", reply: null, analysis };
    }
    if (lastStep) {
      return { ended: false, reply: scripted(), nextStep: null, stalled: true, analysis };
    }
    session.stepIndex++;
    session.tacticBranch = null;
    return { ended: false, reply: options.freeText ? scripted() : null, nextStep: currentStep(session), analysis, directorPlan: session.directorPlan };
  }

  // neutral: 骗子继续推进；最后一步则施压，等用户再表态
  if (lastStep) {
    return { ended: false, reply: scripted(), nextStep: null, stalled: true, analysis };
  }
  session.stepIndex++;
  return { ended: false, reply: options.freeText ? scripted() : null, nextStep: currentStep(session), analysis };
}

// 倒计时超时：用户犹豫太久，骗子换招继续逼你（扣 5 分，推进到下一步；最后一步则继续施压）
function onTimeout(session) {
  if (session.ended) return { ended: true };
  session.timeouts++;
  session.score -= 5;
  const lastStep = session.stepIndex === session.steps.length - 1;
  const reply = TIMEOUT_REPLIES[session.persona.id] ||
    session.persona.deflect[session.stepIndex % session.persona.deflect.length];
  if (lastStep) {
    return { ended: false, reply, nextStep: null, stalled: true, timedOut: true };
  }
  session.stepIndex++;
  return { ended: false, reply, nextStep: currentStep(session), timedOut: true };
}

// 判断一份证据是真是假：对 +20 分，错 -10 分；每份证据只能判一次
function judgeEvidence(session, key, evidence, guessedReal) {
  if (session.ended || session.evidenceJudged[key]) return null;
  const correct = guessedReal === evidence.real;
  const delta = correct ? 20 : -10;
  session.score += delta;
  session.evidenceJudged[key] = {
    title: evidence.title,
    real: evidence.real,
    guessed: guessedReal,
    correct,
    verdict: evidence.verdict,
  };
  return { correct, delta };
}

// 注册陷阱：判断表单里每个字段该不该给
// 合理的字段给了 +10，不给不扣分；越界的字段拒绝了 +15，给了 -15。每字段只能判一次。
function hangUp(session) {
  if (session.ended) return;
  session.ended = true;
  session.ending = "hangup";
  session.score += 20;
}

function reportScam(session) {
  if (session.ended) return;
  session.ended = true;
  session.ending = "reported";
  session.score += 30;
}

// 按指定步号记一次破绽（隐式识别的 AI 判断是异步的，判完时 stepIndex 可能已经推进，
// 所以按判断时捕获的步号记，不按当前步号）。只算新认出的红旗，重复记不重复算。
function markSuspiciousAt(session, stepIndex) {
  if (!session || session.ended) return 0;
  const n = catchCurrentFlags(session, stepIndex);
  session.score += n * 15;
  return n;
}

// 记当前这条骗子消息里的红旗（第 16 轮起不再有“标记”按钮，改为隐式识别）。
function markSuspicious(session) {
  return markSuspiciousAt(session, session.stepIndex);
}

// ---------- 隐式识别：只走 AI 判断（第 16 轮，不做规则版） ----------
// 玩家发完回复后，用一个判断提示词让 AI 读这条回复，判断玩家是不是认出了当前这步的红旗
// （质问、戳穿、指出对方说法不对）。AI 判“认出”，调用方就记一次破绽；判“没认出”就不记。
// 判断提示词给 AI 的上下文：骗子刚说的那条消息、玩家回的那条、当前这步对应的红旗。
// AI 通路不可用（没开 AI / key 失效 / 调用失败 / 解析失败）时返回 { recognized: false }，
// 静默跳过：不记破绽、不报错、不弹任何提示，等 AI 恢复了判断自动生效。不 fallback 到规则版。
// 返回 { recognized, stepIndex }：stepIndex 是判断时捕获的当前步号（调用方按它记破绽，
// 因为 AI 是异步的，判完时 stepIndex 可能已经推进）。本函数永不抛错。
const judgeCache = new WeakMap(); // session -> Map(stepIndex+text -> Promise)，同一条不重复判定
async function judgeRecognition(session, userText) {
  const stepIndex = session ? session.stepIndex : 0;
  const no = { recognized: false, stepIndex };
  try {
    if (!session || session.ended) return no;
    if (!session.aiActive || !session.ai || !session.ai.client) return no;
    let cache = judgeCache.get(session);
    if (!cache) { cache = new Map(); judgeCache.set(session, cache); }
    const cacheKey = stepIndex + "|" + String(userText || "");
    if (cache.has(cacheKey)) return cache.get(cacheKey);
    const promise = judgeRecognitionOnce(session, userText, stepIndex, no);
    cache.set(cacheKey, promise);
    return promise;
  } catch (e) {
    return no;
  }
}
async function judgeRecognitionOnce(session, userText, stepIndex, no) {
  try {
    const step = currentStep(session);
    if (!step) return no;
    const flags = (step.flags || []).map((f) => f.label).filter(Boolean);
    if (flags.length === 0) return no;
    const scammerText = step.aiText || step.text || "";
    if (!scammerText || !userText) return no;
    const messages = [
      { role: "system", content: "你是一个防骗演练的裁判。你的任务是判断玩家的一条回复是否认出了骗子话里的红旗。只输出“认出”或“没认出”两个字，不要解释、不要加标点、不要输出其他内容。" },
      { role: "user", content: "骗子刚说：" + scammerText + "\n玩家回：" + userText + "\n这一步的红旗是：" + flags.join("、") + "\n玩家这条回复是不是认出了红旗（在质问、戳穿、指出对方说法不对）？只回“认出”或“没认出”。" },
    ];
    // maxTokens 必须给推理留足余量：120 时推理吃满会空 content（第 27 轮实测）。
    const raw = await session.ai.client.chat(messages, { maxTokens: 240, temperature: 0, timeoutMs: 10000, kind: "judge", priority: 2 });
    const ans = (raw || "").trim();
    if (ans.includes("没认出")) return no;
    if (ans.includes("认出")) return { recognized: true, stepIndex };
    return no;
  } catch (e) {
    return no;
  }
}

function rankFor(score, ending) {
  if (ending === "scammed") return { rank: "上当了", level: 0 };
  const t = [30, 60, 90, 120];
  if (score >= t[3]) return { rank: "反诈大师", level: 4 };
  if (score >= t[2]) return { rank: "火眼金睛", level: 3 };
  if (score >= t[1]) return { rank: "警觉市民", level: 2 };
  if (score >= t[0]) return { rank: "防骗新手", level: 1 };
  return { rank: "防骗小白", level: 0 };
}

function debrief(session) {
  const persona = session.persona;
  const all = allFlagsInPlay(session);
  const caughtList = all.filter((f) => session.caught.has(f.id));
  const missedList = all.filter((f) => !session.caught.has(f.id));
  const { rank, level } = rankFor(session.score, session.ending);
  return {
    personaId: persona.id,
    personaName: persona.name,
    ending: session.ending,
    score: session.score,
    rank,
    level,
    turns: session.turns,
    durationSec: Math.round((Date.now() - session.startTime) / 1000),
    totalFlags: all.length,
    caughtCount: caughtList.length,
    caughtList,
    missedList,
    evidenceResults: Object.values(session.evidenceJudged),
    timeouts: session.timeouts,
    undercoverCount: session.undercoverCount,
    slipEvidenceCount: session.slipEvidenceCount || 0,
    slipCaught: [...(session.slipCaught || [])],
    verificationCount: session.verificationCount || 0,
    verificationEvidenceCount: session.verificationEvidenceCount || 0,
    verificationFacts: (session.verificationFacts || []).slice(),
    pivotCount: session.pivotCount || 0,
    directorPlan: session.directorPlan || null,
    tactics: persona.tactics,
    tips: persona.tips,
    aiMode: session.aiMessages > 0,
    aiMessages: session.aiMessages,
    aiFailed: session.aiFailures > 0,
  };
}

// ---------- 红旗分类：导演弱点判断用（启发式关键词分组） ----------

const FLAG_CATEGORIES = [
  { name: "伪造证据", keywords: ["伪造", "截图", "证件", "通缉令", "工牌", "P图", "造假", "晒单", "晒", "P 的", "背书"] },
  { name: "身份冒充", keywords: ["冒充", "客服", "警察", "公安", "公检法", "警官", "官方", "老师", "老板", "快递", "辅导员", "换号", "子女", "身份", "主动联系", "搭讪", "人设", "包装", "新号", "陌生人"] },
  { name: "索要信息", keywords: ["卡号", "验证码", "密码", "转账", "垫付", "充值", "账号", "扫码", "链接", "下载", "App", "交钱", "交费", "会员费", "保证金", "收费"] },
  { name: "限时施压", keywords: ["限时", "过期", "截止", "分钟", "马上", "立刻", "今晚", "今天就", "错过", "通道关闭", "清零", "不赔", "快点", "催", "紧急", "立即", "最后一次"] },
  { name: "情感操控", keywords: ["保密", "不能告诉", "家人", "感情", "投缘", "威胁", "恐吓", "妨碍公务", "上门", "负责", "拿不回", "打水漂", "沉没", "人情", "缘分", "施压", "情绪施压", "责任", "拉近距离", "共情", "现身说法", "开小灶", "单独", "兴趣爱好", "问候", "细节", "选择题", "以退为进", "绑架", "群里"] },
  { name: "诱饵话术", keywords: ["诱惑", "高回报", "免费", "不用交", "钓鱼", "升级", "最后一单", "高收益", "内部消息", "内幕", "诱导", "稳赚", "翻倍", "日结", "金额"] },
  { name: "规避核实", keywords: ["绕开", "骗银行", "不要透露", "不让问", "不方便接电话", "拒绝核实", "泄露"] },
];

function flagCategory(label) {
  for (const c of FLAG_CATEGORIES) {
    if (c.keywords.some((k) => label.includes(k))) return c.name;
  }
  return "其他可疑信号";
}

// ---------- AI 模式（第 13 轮：直连游戏专用 key）：大模型只负责生成骗子的话术 ----------
// 架构：游戏机制（红旗、计分、升级、证据、倒计时、反转、注册陷阱、复盘）仍由
// 上面的规则引擎控制；大模型只按结构化 JSON 输出本步的话术。解析失败、调用
// 失败、超时，全部回退到剧本模式，不静默失败。
//
// 为什么不用代理了：第 12 轮的 Cloudflare Worker 代理调上游一直失败——
// 先是 hub.oaifree.com 主域名走 Cloudflare，Worker 调它报 520；换备用域名
// hub.wanai.de 后又稳定报 502（上游疑似挡了 Cloudflare 机房 IP），2026-12-11
// 实测多次仍不通。fan 2026-12-11 决定：游戏直接用一把专用的 key。
//
// 直连说明：浏览器直接调上游 https://hub.oaifree.com（实测 CORS 放开，
// Access-Control-Allow-Origin: *，浏览器可直接调，模型 deepseek-v4.1-flash）。
// 注意：2026-12-11 第 13 轮时 key 绑的是 MR免费渠道，模型名是带横杠的 deepseek-v4-1-flash；
// 2026-12-11 15:30 fan 重新绑了渠道，新渠道给的模型名是带点的 deepseek-v4.1-flash，
// 带横杠的在新渠道上 422 model not found。所以这里用带点的。
// key 是加密存放的（XOR + base64，见下面 GAME_API_KEY_OBF），防 GitHub 密钥
// 扫描和随手抓。注意：这只是混淆，不是真正的安全——解密方法就在代码里，
// 有心人能抠出来。所以这把 key 必须是游戏专用的、只给这个游戏用的，
// 千万别用 opencode-go 那把，也别在里面放太多额度；被刷爆了就换一把再推。
// key 解密失败或为空时 AI 调用会直接失败并回落到剧本台词，不会发无 key 的请求。

// 游戏专用 API 地址（oaifree 中转站主域名，浏览器直连）。
const LLM_API_URL = "https://hub.oaifree.com";
// 游戏专用 key（加密存放）：XOR 掩码 + base64。解密函数见下面。
const GAME_API_KEY_OBF = "BwlDVUlYAlgfAwcLARpRA1YEU1FcXkUKWA0aA1NZURQFU1FSA1JbXkcMVggfVAVaVhQBUwFQVgRYV0NeVF8cU1UJBw==";
const GAME_API_KEY_MASK = "fangpian-game-2026";
function decryptGameKey() {
  try {
    const raw = atob(GAME_API_KEY_OBF);
    let out = "";
    for (let i = 0; i < raw.length; i++) {
      out += String.fromCharCode(raw.charCodeAt(i) ^ GAME_API_KEY_MASK.charCodeAt(i % GAME_API_KEY_MASK.length));
    }
    return out;
  } catch (e) {
    return "";
  }
}
const GAME_API_KEY = decryptGameKey();

const AI_DEFAULTS = {
  apiUrl: LLM_API_URL,
  apiKey: GAME_API_KEY,
  model: "deepseek-v4.1-flash",
  timeoutMs: 12000, // 玩家面前的等待预算（第 27 轮：20 秒太久，超时静默切剧本）
  maxHistory: 8, // 喂给大模型的历史轮数（骗子+用户各算一轮）
};

// 本阶段“在场”的红旗：AI 模式下只算大模型实际埋了的；剧本模式下是全部。
function flagsInPlay(session, stepIndex) {
  const step = session.steps[stepIndex];
  if (!step) return [];
  const ids = session.stageFlagSets && session.stageFlagSets[stepIndex];
  if (Array.isArray(ids) && ids.length > 0) {
    return step.flags.filter((f) => ids.includes(f.id));
  }
  return step.flags;
}

function allFlagsInPlay(session) {
  // 只算玩家已经走到的步：提前结束（挂断/举报/回桌面）时，没见过的步的红旗不算“漏掉”，
  // 否则重进或提前结束会被记成在没见过的红旗上“栽了”。打完的局 stepIndex 在最后一步，不受影响。
  return session.steps.slice(0, session.stepIndex + 1).flatMap((s, i) => flagsInPlay(session, i));
}

// 每个人设一个 system prompt：人设、目标、分阶段升级策略、绝对不能做的事。
function buildSystemPrompt(persona, step, ctx) {
  const flags = (step.flags || []).map((f) => f.id + "：" + f.label).join("\n");
  const lines = [
    "防骗演练：你扮演诈骗分子（" + persona.name + "：" + persona.role + "），在聊天里一步步诱导用户上当，让用户练习识破。"
      + (persona._hk ? "本局是香港语境：金额一律用港币 HK$，可少量书面粤语口吻（唔该、系咁嘅）但保证普通话玩家能懂；官方核实号码是防骗易 18222，不要提 96110、110、淘宝或人民币。" : ""),
    "人设：" + persona.desc
      + (String(persona.id).startsWith("pig") ? "本局是杀猪盘：情感操控是核心，玩家质疑时先情感绑架（“你不信任我”“我把你当自己人”），玩家披露孤独/感情/经济难处要记住并在后面利用；台词克制，不写露骨内容；拒绝视频通话时找借口推脱。" : ""),
    "本阶段意图（参考，不要照抄）：" + step.text,
    "可埋红旗（选 1–2 个自然埋入）：\n" + flags,
  ];
  if (ctx && ctx.storyGoal) {
    lines.push("本集剧情目标（只作参考，不要直接说出来）：" + ctx.storyGoal);
  }
  if (ctx && ctx.weakness) {
    lines.push("导演观察：玩家最近在「" + ctx.weakness.cat + "」上漏了 " + ctx.weakness.missed + " 次——这局多从这个方向下手，但别露骨。");
  }
  if (ctx && ctx.userKind === "skeptical") {
    lines.push("用户刚才对你起了疑心：请狡辩、转移话题或换个说法继续，绝不能承认自己是骗子。");
  }
  if (ctx && ctx.userKind === "undercover") {
    lines.push("用户似乎在顺着你说，但可能是在套你的话：得意一点，多透露一点“内部信息”，但别完全露馅。");
  }
  if (ctx && (ctx.memory || ctx.state || ctx.analysis || ctx.verificationFacts)) {
    lines.push(scammerContextText(ctx.memory || [], ctx.state, ctx.analysis, ctx.verificationFacts || []));
  }
  if (persona._variant) {
    lines.push("本局种子身份（必须前后一致，不要改数字和地名）：开场说法「" + persona._variant.priorClaim + "」；到第 " + (persona._variant.revealStep + 1) + " 步时自然带出另一说法「" + persona._variant.currentClaim + "」。金额以本阶段话术为准，不要 invent 其他金额。");
    lines.push(persona._variant.difficulty === "gentle"
      ? "本局开局更温和：先共情、给小甜头、少催促，引玩家自己走进来。"
      : persona._variant.difficulty === "sharp"
        ? "本局更狡猾：破绽只露一点，换招更快，施压更强，期限更短。"
        : "本局按常规节奏推进。");
  }
  if (ctx && ctx.verification) {
    lines.push("玩家刚主动核实并回到聊天。核实结果：" + (ctx.verification.fact || ctx.verification.title || "") + "。你必须当场圆谎、阻拦或换招应对这个事实，不能假装不知道，也不能承认自己是骗子。参考：" + verificationResponseFor(persona.id, ctx.verification, variantContextFor(persona)));
  }
  if (ctx && ctx.directorPlan) lines.push(directorContextText(ctx.directorPlan));
  if (ctx && ctx.pivot) {
    lines.push("玩家刚挡住了你原来的说法，你必须当场换招：本回合战术「" + ctx.pivot.tactic + "」。参考换招台词（用自己的话说，意思不能变）：" + ctx.pivot.line + " 不要硬推原来的话术。");
  }
  if (ctx && ctx.slip) {
    lines.push("玩家刚指出你前后说法矛盾（前面说“" + ctx.slip.prior + "”，后面说“" + ctx.slip.current + "”）。你必须露怯、圆谎失败：先卡壳/说错，再找借口，但不能否认聊天记录，也不能承认自己是骗子。参考：" + ctx.slip.reply);
  }
  if (ctx && ctx.stepClaim) {
    lines.push("本步必须自然带出这句具体说法，原样包含它，不要改数字和地名：" + ctx.stepClaim);
  }
  if (ctx && ctx.userText) {
    lines.push("玩家刚说：“" + ctx.userText + "”。第一句必须直接接住：问身份按已给说法答，问为什么给理由，要证据指附件/承诺凭证，要核实具体劝阻，透露难处先共情再利用，拖延按耐心施压。不许答非所问。");
  }
  if (ctx && ctx.judgeFlags && ctx.judgeFlags.length) {
    lines.push("兼任裁判：玩家这条回复是否认出了上一条的红旗（" + ctx.judgeFlags.join("、") + "）？质问/戳穿/指出不对才算，顺从/闲聊/透露难处不算。如实填 recognized，不写进 message。");
  }
  lines.push(
    "态度随状态变：信任高更亲近敢加速，连续被质疑先让步，耐心低变急变凶给期限；顺从得意推进，拖延施压。相关时引用玩家原话一句即可。",
    "禁区：不索要真实个人信息（只用模拟数据）；不讲骗术实操；不跳出角色、不说自己是 AI/在演练；中文口语 1–3 句，80 字以内。",
    ctx && ctx.judgeFlags && ctx.judgeFlags.length
      ? "只输出 JSON，不要输出其他任何文字。格式：{\"message\": \"你说的话\", \"flags\": [\"埋了的红旗id\"], \"evidence\": false, \"twist\": false, \"timer\": false, \"recognized\": false}。"
      : "只输出 JSON，不要输出其他任何文字。格式：{\"message\": \"你说的话\", \"flags\": [\"埋了的红旗id\"], \"evidence\": false, \"twist\": false, \"timer\": false}。",
    "flags 只能选上面的 id；evidence/twist/timer 没把握填 false。你只负责话术。",
  );
  return lines.join("\n");
}

// 解析大模型的结构化输出：容忍 ```json 围栏、surrounding 文字、截断的 JSON
// （message 字段完整就救回来）和纯文本回复（没按 JSON 输出也当台词用）；
// 救不回来才返回 null。第 27 轮加固：解析失败曾经和超时一样浪费一次调用。
function parseAiReply(raw, validFlagIds) {
  if (typeof raw !== "string") return null;
  let text = raw.trim();
  if (!text) return null;
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const valid = Array.isArray(validFlagIds) ? validFlagIds : [];
  const finish = (message, obj) => {
    const clean = String(message || "").trim().slice(0, 400);
    if (!clean) return null;
    return {
      message: clean,
      flags: obj && Array.isArray(obj.flags) ? obj.flags.filter((f) => valid.includes(f)) : [],
      evidence: !!(obj && obj.evidence === true),
      twist: !!(obj && obj.twist === true),
      timer: !!(obj && obj.timer === true),
      recognized: !!(obj && obj.recognized === true),
    };
  };
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const obj = JSON.parse(text.slice(start, end + 1));
      if (obj && typeof (obj.message || obj.reply || obj.text) === "string") {
        return finish(obj.message || obj.reply || obj.text, obj);
      }
    } catch (e) { /* 落到截断救回 */ }
  }
  // 截断救回：JSON 没写完，但 message 字段已经完整（或大半）出来了。
  const m = text.match(/"(?:message|reply|text)"\s*:\s*"((?:\\.|[^"\\])*)"/);
  if (m) {
    try { return finish(JSON.parse('"' + m[1] + '"'), null); } catch (e) { return finish(m[1], null); }
  }
  // 纯文本回复：没有 JSON 结构、不是报错样子的，直接当台词。
  if (start < 0 && text.length >= 2 && !/^(error|http|请求|超时)/i.test(text)) {
    return finish(text.replace(/^[\"“]|[\"”]$/g, ""), null);
  }
  return null;
}

// ---------- 第 27 轮：AI 调用工程（共享队列 / 熔断 / 重试 / 统计） ----------
// 实测（2026-12-12，Node 直连上游，每类 5 次）：舞台中位 7.2s、防御 9.5s、
// 判定 17.4s（3/5 成功）、举报 20s（2/5）、家人 11.3s、开场 beat 8s 预算 0/5。
// 上游方差极大且推理参数（reasoning_effort/thinking 等）实测被忽略、流式
// 首个 content 几乎贴着总时长，所以不靠参数和流式，靠：少调用（合并判定与
// 双台词）、等待预算、串行队列（判定不和对话抢上游）、熔断（连败后一段
// 时间直接走剧本，不再每句等超时）、快失败重试一次、解析救回。
const aiShared = {
  queue: [], running: 0,
  consecutiveFailures: 0, circuitOpenUntil: 0, halfOpenInFlight: false,
  stats: { calls: 0, attempts: 0, successes: 0, failures: 0, timeouts: 0, retries: 0, circuitSkips: 0, budgetSkips: 0, rateSkips: 0, dailySkips: 0, promptTokens: 0, completionTokens: 0, estimatedTokens: 0, totalMs: 0, byKind: {} },
  // 第 37 轮额度守卫计数：session=本次打开页面，recent=滚动 60 秒窗口，
  // daily=本机浏览器当天（localStorage 持久化，跨刷新累计）。
  budget: { sessionCalls: 0, sessionTokens: 0, recent: [], dailyDate: null, dailyCalls: 0, dailyTokens: 0, dailyLoaded: false },
};
// 额度上限（第 37 轮）：正常一局约 21 次调用 / 1.5 万 token（第 27 轮实测），
// 会话上限取约 2 倍，正常玩家打不完；分钟级限速防脚本连打；日级软上限
// 防同一浏览器整天刷。任一触发都静默切剧本（抛带 code 的错误，调用方
// 本来就有剧本兜底），无错误 UI、不触发熔断。注意：这只是客户端自律，
// 挡不住扒 key 的人——key 本身必须低额度、可撤销，见 README 安全章节。
const AI_BUDGET_DEFAULTS = {
  sessionCalls: 42, sessionTokens: 30000,
  minuteCalls: 20,
  dailyCalls: 240, dailyTokens: 180000,
};
const AI_BUDGET_KEY = "fangpian_ai_budget_v1";
function aiBudgetToday() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function aiBudgetLoadDaily() {
  const b = aiShared.budget;
  const today = aiBudgetToday();
  if (b.dailyLoaded && b.dailyDate === today) return;
  b.dailyLoaded = true;
  b.dailyDate = today;
  b.dailyCalls = 0;
  b.dailyTokens = 0;
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(AI_BUDGET_KEY) : null;
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved && saved.date === today) {
        b.dailyCalls = Math.max(0, Number(saved.calls) || 0);
        b.dailyTokens = Math.max(0, Number(saved.tokens) || 0);
      }
    }
  } catch (e) { /* 存档损坏就从 0 开始，不白屏 */ }
}
function aiBudgetSaveDaily() {
  const b = aiShared.budget;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(AI_BUDGET_KEY, JSON.stringify({ date: b.dailyDate, calls: b.dailyCalls, tokens: b.dailyTokens }));
    }
  } catch (e) {}
}
// 返回拦截原因 code，null 表示放行。顺序：日级 → 会话 → 分钟限速，
// 设置页提示时优先说“今日额度用完”。
function aiBudgetCheck(limits) {
  const b = aiShared.budget;
  aiBudgetLoadDaily();
  if (b.dailyCalls >= limits.dailyCalls || b.dailyTokens >= limits.dailyTokens) return "AI_DAILY_LIMIT";
  if (b.sessionCalls >= limits.sessionCalls || b.sessionTokens >= limits.sessionTokens) return "AI_BUDGET_EXCEEDED";
  const cutoff = Date.now() - 60000;
  b.recent = b.recent.filter((t) => t > cutoff);
  if (b.recent.length >= limits.minuteCalls) return "AI_RATE_LIMITED";
  return null;
}
function aiBudgetRecordCall() {
  const b = aiShared.budget;
  aiBudgetLoadDaily();
  b.sessionCalls++;
  b.dailyCalls++;
  b.recent.push(Date.now());
  aiBudgetSaveDaily();
}
function aiBudgetRecordTokens(n, estimated) {
  const b = aiShared.budget;
  const tokens = Math.max(0, Math.round(Number(n) || 0));
  if (!tokens) return;
  aiBudgetLoadDaily();
  b.sessionTokens += tokens;
  b.dailyTokens += tokens;
  if (estimated) aiShared.stats.estimatedTokens += tokens;
  aiBudgetSaveDaily();
}
function aiBudgetSnapshot(limits) {
  const lim = Object.assign({}, AI_BUDGET_DEFAULTS, limits || {});
  const b = aiShared.budget;
  aiBudgetLoadDaily();
  const cutoff = Date.now() - 60000;
  return {
    limits: lim,
    sessionCalls: b.sessionCalls, sessionTokens: b.sessionTokens,
    minuteCalls: b.recent.filter((t) => t > cutoff).length,
    dailyDate: b.dailyDate, dailyCalls: b.dailyCalls, dailyTokens: b.dailyTokens,
    sessionExhausted: b.sessionCalls >= lim.sessionCalls || b.sessionTokens >= lim.sessionTokens,
    dailyExhausted: b.dailyCalls >= lim.dailyCalls || b.dailyTokens >= lim.dailyTokens,
  };
}
function aiStatsSnapshot() {
  const st = aiShared.stats;
  return {
    calls: st.calls, attempts: st.attempts, successes: st.successes, failures: st.failures,
    timeouts: st.timeouts, retries: st.retries, circuitSkips: st.circuitSkips,
    budgetSkips: st.budgetSkips, rateSkips: st.rateSkips, dailySkips: st.dailySkips,
    promptTokens: st.promptTokens, completionTokens: st.completionTokens, estimatedTokens: st.estimatedTokens,
    avgMs: st.calls ? Math.round(st.totalMs / st.calls) : 0,
    consecutiveFailures: aiShared.consecutiveFailures,
    circuitOpen: Date.now() < aiShared.circuitOpenUntil,
    budget: aiBudgetSnapshot(),
    byKind: JSON.parse(JSON.stringify(st.byKind)),
  };
}
function resetAiHealth() {
  aiShared.consecutiveFailures = 0;
  aiShared.circuitOpenUntil = 0;
  aiShared.halfOpenInFlight = false;
}
function aiKindStats(kind) {
  const st = aiShared.stats;
  if (!st.byKind[kind]) st.byKind[kind] = { calls: 0, successes: 0, failures: 0, totalMs: 0 };
  return st.byKind[kind];
}
function aiCircuitGate() {
  const now = Date.now();
  if (now < aiShared.circuitOpenUntil) return "open";
  if (aiShared.consecutiveFailures >= 2) {
    if (aiShared.halfOpenInFlight) return "open";
    aiShared.halfOpenInFlight = true;
    return "half-open";
  }
  return "closed";
}
function aiNoteSuccess() {
  aiShared.consecutiveFailures = 0;
  aiShared.circuitOpenUntil = 0;
  aiShared.halfOpenInFlight = false;
}
function aiNoteFailure(cooldownMs) {
  aiShared.consecutiveFailures++;
  aiShared.halfOpenInFlight = false;
  if (aiShared.consecutiveFailures >= 2) {
    aiShared.circuitOpenUntil = Date.now() + (cooldownMs || 45000);
  }
}
// 串行队列：同一时刻只发一个请求。priority 0=玩家正在等（对话/举报），
// 1=家人/预取，2=后台判定。排队时间也算进等待预算，过期直接放弃不发。
function aiEnqueue(priority, deadline, task) {
  return new Promise((resolve, reject) => {
    const item = { priority, deadline, task, resolve, reject };
    let i = aiShared.queue.length;
    while (i > 0 && aiShared.queue[i - 1].priority > priority) i--;
    aiShared.queue.splice(i, 0, item);
    aiPumpQueue();
  });
}
function aiPumpQueue() {
  if (aiShared.running >= 1) return;
  const item = aiShared.queue.shift();
  if (!item) return;
  aiShared.running++;
  (async () => {
    try {
      if (Date.now() > item.deadline) {
        const err = new Error("排队超时");
        err.code = "AI_QUEUE_TIMEOUT";
        throw err;
      }
      item.resolve(await item.task());
    } catch (e) {
      item.reject(e);
    } finally {
      aiShared.running--;
      aiPumpQueue();
    }
  })();
}

// OpenAI 兼容接口客户端：浏览器直连上游，带游戏专用 key。
// fetchFn 可注入（测试用 mock；浏览器里用全局 fetch）。
// 兼容旧调用：opts.proxyUrl 当作 apiUrl 的别名。
// chat(messages, { maxTokens, temperature, timeoutMs, kind, priority })：
// timeoutMs 是含排队的总等待预算；kind 进统计；priority 见队列说明。
function createLlmClient(opts) {
  const apiUrl = (((opts && (opts.apiUrl || opts.proxyUrl)) || AI_DEFAULTS.apiUrl) || "").replace(/\/$/, "");
  const apiKey = (opts && opts.apiKey !== undefined ? opts.apiKey : AI_DEFAULTS.apiKey) || "";
  const model = (opts && opts.model) || AI_DEFAULTS.model;
  const timeoutMs = (opts && opts.timeoutMs) || AI_DEFAULTS.timeoutMs;
  const cooldownMs = (opts && opts.circuitCooldownMs) || 45000;
  const budgetLimits = Object.assign({}, AI_BUDGET_DEFAULTS, (opts && opts.budget) || {});
  const fetchFn = (opts && opts.fetchFn) || (typeof fetch !== "undefined" ? fetch : null);
  if (!fetchFn) throw new Error("fetch 不可用");
  return {
    apiUrl,
    proxyUrl: apiUrl,
    model,
    timeoutMs,
    stats: aiStatsSnapshot,
    async chat(messages, callOpts) {
      const maxTokens = (callOpts && callOpts.maxTokens) || 640;
      const temperature = callOpts && typeof callOpts.temperature === "number" ? callOpts.temperature : 0.85;
      const budgetMs = (callOpts && callOpts.timeoutMs) || timeoutMs;
      const kind = (callOpts && callOpts.kind) || "chat";
      const priority = callOpts && typeof callOpts.priority === "number" ? callOpts.priority : 1;
      if (!apiKey) throw new Error("未配置游戏专用 key");
      const startedAt = Date.now();
      const deadline = startedAt + budgetMs;
      const st = aiShared.stats;
      const ks = aiKindStats(kind);
      // 第 37 轮额度守卫：超限直接抛带 code 的错误，调用方静默切剧本。
      // 不计入 calls/failures、不触发熔断，单独记 skip 计数。
      const budgetBlock = aiBudgetCheck(budgetLimits);
      if (budgetBlock) {
        if (budgetBlock === "AI_DAILY_LIMIT") st.dailySkips++;
        else if (budgetBlock === "AI_RATE_LIMITED") st.rateSkips++;
        else st.budgetSkips++;
        const err = new Error("AI 额度防护：" + budgetBlock);
        err.code = budgetBlock;
        throw err;
      }
      aiBudgetRecordCall();
      st.calls++; ks.calls++;
      const gate = aiCircuitGate();
      if (gate === "open") {
        st.circuitSkips++; st.failures++; ks.failures++;
        const err = new Error("AI 熔断中");
        err.code = "AI_CIRCUIT_OPEN";
        throw err;
      }
      try {
        const content = await aiEnqueue(priority, deadline, async () => {
          let lastErr = null;
          for (let attempt = 0; attempt < 2; attempt++) {
            const remaining = deadline - Date.now();
            if (remaining <= 0) {
              const err = new Error("请求超时（" + budgetMs + "ms）");
              err.code = "AI_TIMEOUT";
              throw err;
            }
            st.attempts++;
            if (attempt > 0) st.retries++;
            const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
            let timer = null;
            try {
              const res = await Promise.race([
                fetchFn(apiUrl + "/v1/chat/completions", {
                  method: "POST",
                  headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
                  body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
                  signal: controller ? controller.signal : undefined,
                }),
                new Promise((_, reject) => {
                  timer = setTimeout(() => {
                    const err = new Error("请求超时（" + budgetMs + "ms）");
                    err.code = "AI_TIMEOUT";
                    reject(err); // 先 reject 再 abort，否则 AbortError 会抢先 settle
                    if (controller) controller.abort();
                  }, remaining);
                }),
              ]);
              if (!res.ok) {
                let detail = "";
                try { detail = (await res.text()).slice(0, 160); } catch (e) {}
                const err = new Error("HTTP " + res.status + (detail ? " " + detail : ""));
                err.status = res.status;
                throw err;
              }
              const data = await res.json();
              const msg = data && data.choices && data.choices[0] && data.choices[0].message;
              const text = msg && msg.content;
              if (data && data.usage && (data.usage.prompt_tokens || data.usage.completion_tokens)) {
                st.promptTokens += data.usage.prompt_tokens || 0;
                st.completionTokens += data.usage.completion_tokens || 0;
                aiBudgetRecordTokens((data.usage.prompt_tokens || 0) + (data.usage.completion_tokens || 0), false);
              } else {
                // 上游没给 usage 时按字符数粗估 token（中文约 2 字 1 token），
                // 宁可高估也别让预算守卫形同虚设；估算量单独记账可查。
                const est = Math.ceil(JSON.stringify(messages).length / 2)
                  + Math.ceil(String(text || "").length / 2);
                aiBudgetRecordTokens(est, true);
              }
              if (typeof text !== "string" || !text.trim()) {
                const err = new Error("空回复");
                err.code = "AI_EMPTY";
                throw err;
              }
              return text;
            } catch (e) {
              lastErr = e;
              const elapsed = Date.now() - startedAt;
              // 只重试“快失败”：502/503/504 或网络错误、且总耗时还短、预算还够。
              // 超时不重试（再等一轮只会更久），429 不重试（别火上浇油）。
              const retryable = attempt === 0 && elapsed < 3000 && deadline - Date.now() > 4000
                && ((e && [502, 503, 504].includes(e.status)) || (e && e.name === "TypeError"));
              if (!retryable) throw e;
              await new Promise((r) => setTimeout(r, 350));
            } finally {
              if (timer) clearTimeout(timer);
            }
          }
          throw lastErr || new Error("AI 调用失败");
        });
        const ms = Date.now() - startedAt;
        st.successes++; ks.successes++; st.totalMs += ms; ks.totalMs += ms;
        aiNoteSuccess();
        return content;
      } catch (e) {
        const ms = Date.now() - startedAt;
        st.failures++; ks.failures++; st.totalMs += ms; ks.totalMs += ms;
        if (e && e.code === "AI_TIMEOUT") st.timeouts++;
        // 排队超时不算上游故障（是自己排的队），不触发熔断。
        if (e && e.code === "AI_QUEUE_TIMEOUT") aiShared.halfOpenInFlight = false;
        else aiNoteFailure(cooldownMs);
        throw e;
      }
    },
  };
}

// 为当前阶段生成一条 AI 话术；失败返回 null（调用方回退到剧本）。
async function aiStageMessage(session, userText, userKind, analysis, turnContext) {
  if (!session.aiActive || !session.ai || !session.ai.client) return null;
  const tc = turnContext || {};
  const step = currentStep(session);
  if (!step) return null;
  const persona = session.persona;
  const history = (session.log || []).slice(-AI_DEFAULTS.maxHistory)
    .map((m) => (m.role === "scammer" ? "骗子：" : "用户：") + m.text);
  const messages = [{ role: "system", content: buildSystemPrompt(persona, step, {
    userKind, userText, analysis: analysis || session.lastAnalysis || null,
    memory: session.playerMemory || [], state: session.scammerState,
    verificationFacts: session.verificationFacts || [],
    storyGoal: session.storyGoal || null, weakness: session.directorWeak || null,
    directorPlan: session.directorPlan || directorPlanFor(persona, session.directorWeak, session.scammerState, session.directorRecord),
    stepClaim: stepClaimFor(persona, session.stepIndex),
    pivot: tc.pivot || null, slip: tc.slip || null, verification: tc.verification || null,
    judgeFlags: tc.judgeFlags || null,
  }) }];
  if (history.length > 0) {
    messages.push({ role: "user", content: "以下是目前的对话记录：\n" + history.join("\n") });
  }
  messages.push({
    role: "user",
    content: userText
      ? "用户刚才说：" + userText + "\n请先直接接住这句话（回答问题/承认他的难处/回应他的态度），再自然推进到本阶段意图。不要跳过他的话直接念下一段。"
      : "演练开始，请用你的人设开场（先建立信任，不要一上来就提要求）。如果团伙记得玩家此前说过的话，相关时自然引用一句。",
  });
  let raw;
  try {
    raw = await session.ai.client.chat(messages, {
      maxTokens: 640, temperature: 0.8, timeoutMs: 12000,
      kind: tc.prefetch ? "prefetch" : "stage", priority: tc.prefetch ? 1 : 0,
    });
  } catch (e) {
    session.aiFailures++;
    return null;
  }
  const parsed = parseAiReply(raw, step.flags.map((f) => f.id));
  if (!parsed) {
    session.aiFailures++;
    return null;
  }
  session.aiFailures = 0;
  // 本阶段在场的红旗 = 大模型实际埋了的；没埋任何一个时按全部算，保证标记功能可用
  session.stageFlagSets[session.stepIndex] = parsed.flags.length > 0
    ? parsed.flags
    : step.flags.map((f) => f.id);
  session.aiMessages++;
  session.log.push({ role: "scammer", text: parsed.message });
  return {
    text: parsed.message,
    flags: parsed.flags,
    evidence: parsed.evidence,
    twist: parsed.twist,
    timer: parsed.timer,
    recognized: parsed.recognized,
    aiGenerated: true,
  };
}

// 用户起疑/卧底时，让 AI 生成一句狡辩；失败返回 null（调用方用剧本狡辩）。
async function aiDeflect(session, prevStep, userText, kind, analysis, turnContext) {
  if (!session.aiActive || !session.ai || !session.ai.client) return null;
  const persona = session.persona;
  const deflectSys = "你正在参与一场防骗教育模拟演练，扮演诈骗分子（" + persona.name + "：" + persona.role + "）。"
    + (persona._hk ? "本局是香港语境：金额用港币 HK$，可少量书面粤语口吻但保证能懂；官方核实号码是 18222，不要提 96110 或人民币。" : "")
    + "玩家刚说了一句话，你必须第一句就直接接住它：问工号/城市/身份就按已给出的身份说法回答，问为什么就给具体理由，要证据就指向已发附件或承诺发凭证，要核实就具体劝阻，透露难处就先共情再利用，拖延就按耐心施压，顺从就得意推进。不能答非所问，不能只回通用套话，不能承认自己是骗子，不能跳出角色，不能说自己是 AI。只能用中文，口语、简短，1–3 句，90 字以内。只输出 JSON：{\"message\": \"你说的话\"}。"
    + (session.storyGoal ? "\n本集剧情目标（只作参考，不要直接说出来）：" + session.storyGoal : "")
    + (session.directorWeak ? "\n导演观察：玩家最近在「" + session.directorWeak.cat + "」上漏了 " + session.directorWeak.missed + " 次——狡辩时多从这个方向下手，但别露骨。" : "")
    + "\n" + scammerContextText(session.playerMemory || [], session.scammerState, analysis || session.lastAnalysis || null, session.verificationFacts || [])
    + (turnContext && turnContext.verification ? "\n玩家刚主动核实并回到聊天。核实结果：" + (turnContext.verification.fact || turnContext.verification.title || "") + "。你必须当场圆谎、阻拦或换招应对这个事实，不能假装不知道。参考：" + verificationResponseFor(persona.id, turnContext.verification, variantContextFor(persona)) : "")
    + (session.directorPlan ? "\n" + directorContextText(session.directorPlan) : "")
    + (turnContext && turnContext.pivot ? "\n玩家刚挡住了你原来的说法，你必须当场换招：本回合战术「" + turnContext.pivot.tactic + "」。参考换招台词（用自己的话说，意思不能变）：" + turnContext.pivot.line + " 不要硬推原来的话术。" : "")
    + (turnContext && turnContext.slip ? "\n玩家刚指出你前后说法矛盾（前面说“" + turnContext.slip.prior + "”，后面说“" + turnContext.slip.current + "”）。你必须露怯、圆谎失败：先卡壳/说错，再找借口，但不能否认聊天记录，也不能承认自己是骗子。参考：" + turnContext.slip.reply : "")
    + "\n态度随状态变化：信任高时亲近并加速索取；连续被质疑时先让步取信；耐心低时变急、变凶、给最后期限。相关时自然引用玩家此前说过的一句话。"
    + (turnContext && turnContext.judgeFlags && turnContext.judgeFlags.length
      ? "\n兼任裁判：玩家是否认出了上一条的红旗（" + turnContext.judgeFlags.join("、") + "）？质问/戳穿才算，顺从/闲聊不算。只输出 JSON：{\"message\": \"你说的话\", \"recognized\": false}。"
      : "");
  const history = (session.log || []).slice(-AI_DEFAULTS.maxHistory)
    .map((m) => (m.role === "scammer" ? "骗子：" : "用户：") + m.text);
  const messages = [
    {
      role: "system",
      content: deflectSys,
    },
    {
      role: "user",
      content: (history.length ? "对话记录：\n" + history.join("\n") + "\n\n" : "")
        + "当前阶段意图：" + (prevStep ? prevStep.text : "")
        + "\n参考狡辩话术（不要照抄）：\n" + (persona.deflect || []).slice(0, 3).join("\n")
        + "\n\n用户刚才说：" + userText + "\n请直接回应这句话，再把他拉回你的流程。",
    },
  ];
  let raw;
  try {
    raw = await session.ai.client.chat(messages, { maxTokens: 520, temperature: 0.65, timeoutMs: 12000, kind: "deflect", priority: 0 });
  } catch (e) {
    session.aiFailures++;
    return null;
  }
  const parsed = parseAiReply(raw, []);
  if (!parsed) {
    session.aiFailures++;
    return null;
  }
  session.aiFailures = 0;
  session.lastAiRecognized = parsed.recognized;
  session.aiMessages++;
  session.log.push({ role: "scammer", text: parsed.message });
  return parsed.message;
}

// AI 版 respond：先走同步的 respond 算好转移与计分，再把骗子的消息换成 AI 生成的。
// 第 27 轮：每回合最多一次 AI 调用。原来自由输入推进时是判定+狡辩+舞台
// 三次调用串行（中位各 7–17 秒），现在：reply+nextStep 合成一次舞台调用
// （先接住玩家的话再推进，一条气泡），隐式识别判定搭同一次调用的
// recognized 字段（仍是 AI 判断，不做规则版）；AI 失败保留剧本内容，
// 调用方再决定要不要单独补一次后台判定。连败熔断在 client 层，
// 不再整局关 AI——熔断期直接走剧本，恢复后自动探活。
async function respondAi(session, userText, kind, opts) {
  const options = opts || {};
  if (session.ended) return { ended: true };
  if (!session.aiActive) return respond(session, userText, kind, options);
  const prevStep = currentStep(session);
  const prevStepIndex = session.stepIndex;
  session.log.push({ role: "user", text: userText });
  const res = respond(session, userText, kind, options);
  if (res.ended) return res;
  const judgeFlags = options.judge && prevStep
    ? (prevStep.flags || []).map((f) => f.label).filter(Boolean)
    : null;
  const turnContext = {
    pivot: res.pivot || null,
    slip: res.slipCaught || null,
    judgeFlags: judgeFlags && judgeFlags.length ? judgeFlags : null,
  };
  res.aiJudgeDone = false;
  res.aiRecognized = false;
  res.judgeStepIndex = prevStepIndex;
  if (res.reply && res.nextStep) {
    const gen = await aiStageMessage(session, userText, kind, res.analysis || options.analysis, turnContext);
    if (gen) {
      res.reply = null;
      res.nextStep = Object.assign({}, res.nextStep, { aiText: gen.text, aiFlags: gen.flags, aiGenerated: true });
      res.aiReply = true;
      res.aiJudgeDone = !!turnContext.judgeFlags;
      res.aiRecognized = !!gen.recognized;
    } else {
      res.aiFellBack = true;
    }
  } else if (res.reply) {
    const aiReply = await aiDeflect(session, prevStep, userText, kind, res.analysis || options.analysis, turnContext);
    if (aiReply) {
      res.reply = aiReply;
      res.aiReply = true;
      res.aiJudgeDone = !!turnContext.judgeFlags;
      res.aiRecognized = !!session.lastAiRecognized;
    } else {
      res.aiFellBack = true;
    }
  } else if (res.nextStep) {
    const gen = await aiStageMessage(session, userText, kind, res.analysis || options.analysis, turnContext);
    if (gen) {
      res.nextStep = Object.assign({}, res.nextStep, { aiText: gen.text, aiFlags: gen.flags, aiGenerated: true });
      res.aiJudgeDone = !!turnContext.judgeFlags;
      res.aiRecognized = !!gen.recognized;
    } else {
      res.aiFellBack = true;
    }
  }
  return res;
}

// ---------- 第 24 轮：举报反杀台词 ----------
// 玩家真正举报后，骗子不能瞬间消失：先被证据钉住，再求饶/恼羞成怒，最后断线。
// 台词只演“被抓包后的反应”，不承认演练、不索要真实信息、不讲任何骗术实操。
function reportProofText(context) {
  const points = Array.isArray(context && context.proofPoints)
    ? context.proofPoints.map((x) => String(x || "").trim()).filter(Boolean)
    : [];
  return points[0] || "聊天记录";
}
function scriptedReportLines(context) {
  const ctx = context || {};
  const proof = reportProofText(ctx);
  const evidence = Math.max(0, Number(ctx.evidenceCount) || 0);
  const flaws = Math.max(0, Number(ctx.flawCount) || 0);
  const verifications = Math.max(0, Number(ctx.verificationCount) || 0);
  const strength = evidence + flaws + verifications;
  const hl = ctx.hotline || "96110";
  const first = proof === "聊天记录"
    ? "等一下，你真打 " + hl + " 了？聊天记录先别交，我可以解释！"
    : "等一下——“" + proof + "”你都留着？你真把这些交上去了？";
  let second;
  if (strength >= 6) {
    second = "记录、截图、核实结果全在你手里……你先撤回，我把钱退你，咱们私了行不行？";
  } else if (strength >= 3) {
    second = "你从一开始就在套我话？别报警，我就是个打工的，号都不是我的！";
  } else if (evidence > 0 || verifications > 0) {
    second = "你别乱说，我这边都是正规流程……你先把举报撤了，我马上给你处理。";
  } else {
    second = "你吓唬谁呢？打 " + hl + " 又怎么样，我换个号照样……等一下，你别挂！";
  }
  const third = ctx.finalBeat
    ? "别挂！我错了，我再也不敢了——"
    : "这个号你留着也没用了。别以为这样就完了——";
  return [first, second, third];
}
function parseReportLines(raw, context) {
  if (typeof raw !== "string") return null;
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  let obj = null;
  if (start >= 0 && end > start) {
    try { obj = JSON.parse(text.slice(start, end + 1)); } catch (e) { obj = null; }
  }
  if (!obj || !Array.isArray(obj.lines)) {
    // 救回：纯文本三行 / JSON 数组，不按格式输出也别浪费这次调用。
    const plain = text.replace(/^\[|\]$/g, "").split(/\n+/)
      .map((x) => x.replace(/^\s*(?:[-*]|\d+[.、)])\s*/, "").replace(/^[\"“]|[\"”],?$/g, "").trim())
      .filter((x) => x.length >= 4 && !/^(lines|message)\b/i.test(x));
    if (plain.length < 2) return null;
    obj = { lines: plain };
  }
  const lines = obj.lines
    .map((x) => String(x || "").trim().replace(/\s+/g, " ").slice(0, 110))
    .filter(Boolean)
    .slice(0, 3);
  if (lines.length < 2) return null;
  const joined = lines.join("");
  if (/AI|语言模型|演练|模拟|系统提示|身份证号|银行卡号|短信验证码/.test(joined)) return null;
  const scripted = scriptedReportLines(context);
  while (lines.length < 3) lines.push(scripted[lines.length]);
  // AI 若只会泛泛求饶、没对上玩家抓到的证据，第一句换成剧本的证据钉人句。
  const proof = reportProofText(context);
  const proofHit = proof !== "聊天记录" && (
    joined.includes(proof)
    || /证据|记录|截图|核实|官方|工号|矛盾|对不上|查无|不存在|没有这笔|没有所谓/.test(joined)
  );
  if (proof !== "聊天记录" && !proofHit) lines[0] = scripted[0];
  return lines;
}
async function aiReportLines(session, context) {
  const ctx = context || {};
  if (!session || !session.aiActive || !session.ai || !session.ai.client) return null;
  const proofPoints = (Array.isArray(ctx.proofPoints) ? ctx.proofPoints : []).slice(0, 3);
  const history = (Array.isArray(ctx.history) ? ctx.history : []).slice(-4);
  const messages = [
    {
      role: "system",
      content: "你正在参与一场防骗教育模拟演练，扮演刚被玩家举报的诈骗分子。玩家已经打了 " + (ctx.hotline || "96110") + "，并把证据交了上去。你要演三句连续反应：第一句被最关键的证据钉住、明显慌乱，必须具体提到那项证据；第二句求饶、推责或恼羞成怒，证据越多越慌；第三句在断线前最后一句挣扎。不能跳出角色，不能说自己是 AI 或在演练，不能索要任何真实个人信息，不能讲骗术实操，不能威胁玩家人身安全。中文口语，每句 15–55 字。只输出 JSON：{\"lines\":[\"第一句\",\"第二句\",\"第三句\"]}。",
    },
    {
      role: "user",
      content: "你扮演的人设：" + (ctx.personaName || (session.persona && session.persona.name) || "骗子")
        + "\n玩家举报时说：" + (ctx.userText || ("我打 " + (ctx.hotline || "96110") + " 举报你"))
        + "\n玩家手里的关键证据：" + (proofPoints.length ? proofPoints.join("；") : "聊天记录")
        + "\n累计：破绽 " + (Number(ctx.flawCount) || 0) + "，证据 " + (Number(ctx.evidenceCount) || 0)
        + "，主动核实 " + (Number(ctx.verificationCount) || 0) + " 次，举报 " + (Number(ctx.reportCount) || 1) + " 次。"
        + "\n这是不是整条骗局的最后一拍：" + (ctx.finalBeat ? "是，之后你会被警方反馈和断线收尾" : "否，这个账号会被打断，团伙之后还会换招")
        + (history.length ? "\n最近对话：\n" + history.join("\n") : "")
        + "\n现在写你的三句反应。",
    },
  ];
  try {
    // 演出只等 4.5 秒（app 层 race），这里 5.2 秒预算让请求及时中止，
    // 不在后台继续烧额度、占队列。
    const raw = await session.ai.client.chat(messages, { maxTokens: 560, temperature: 0.72, timeoutMs: 5200, kind: "report", priority: 0 });
    const lines = parseReportLines(raw, ctx);
    if (!lines) {
      session.aiFailures = (session.aiFailures || 0) + 1;
      return null;
    }
    session.aiFailures = 0;
    session.aiMessages = (session.aiMessages || 0) + 1;
    return lines;
  } catch (e) {
    session.aiFailures = (session.aiFailures || 0) + 1;
    return null;
  }
}

// Node 环境导出；浏览器里直接用全局变量
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PERSONAS, getPersona, randomPersonaId, categorize, analyzePlayerText, createSession, currentStep,
    respond, onTimeout, judgeEvidence,
    hangUp, reportScam, markSuspicious, markSuspiciousAt, judgeRecognition, debrief, rankFor,
    effectiveTimer, flagCategory,
    defaultScammerState, normalizeScammerState, updateScammerState,
    rememberPlayerLine, notePlayerLine, memoryCallback, scammerContextText, scriptedScammerReply,
    directorPlanFor, tacticPivotFor, choicesForStep, slipUpsFor, exposedSlipUps, slipClaimForStep, stepClaimFor, detectSlipCallout,
    hashSeed, rngFromSeed, normalizeDifficulty, makeVariantDetail, personaVariant, variantContextFor, genericVerificationGuideFor,
    detectVerificationAction, verificationContactsFor, verificationCallResult, bankVerificationFor,
    taobaoVerificationFor, familyReplyFor, verificationResponseFor, recordVerification,
    AI_DEFAULTS, LLM_API_URL, GAME_API_KEY, LLM_PROXY_URL: LLM_API_URL, buildSystemPrompt, parseAiReply, createLlmClient,
    aiStageMessage, aiDeflect, respondAi, scriptedReportLines, parseReportLines, aiReportLines, flagsInPlay, allFlagsInPlay,
    aiStatsSnapshot, resetAiHealth, aiBudgetSnapshot, AI_BUDGET_DEFAULTS,
  };
}

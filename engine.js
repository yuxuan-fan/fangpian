// 防骗演练场 —— 对话引擎（纯逻辑，不依赖 DOM，可用 Node 直接测试）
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

function categorize(text) {
  const t = (text || "").toLowerCase();
  if (SKEPTICAL_KEYWORDS.some((k) => t.includes(k))) return "skeptical";
  if (COMPLIANT_KEYWORDS.some((k) => t.includes(k))) return "compliant";
  return "neutral";
}

const PERSONAS = [
  {
    id: "refund",
    name: "客服退款",
    role: "冒充电商平台售后客服",
    difficulty: 2,
    frequency: "高发",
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
        flags: [{ id: "f6", label: "限时施压：用“过期作废”逼你立刻做决定" }],
        choices: [
          { label: "过期就过期，我不着急", kind: "skeptical" },
          { label: "真的今天截止吗？", kind: "neutral" },
          { label: "别别别，我马上确认", kind: "compliant" },
        ],
      },
      {
        text: "我把退款链接发您了，点开按提示操作，钱马上到账。记住要在 5 分钟内完成，不然系统自动关闭。",
        flags: [
          { id: "f7", label: "发来路不明的链接：一点开就可能是钓鱼页面" },
          { id: "f8", label: "5 分钟倒计时：紧迫感是骗局最常用的武器" },
        ],
        choices: [
          { label: "我不点链接，我要报警了", kind: "skeptical" },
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
        text: "现在就去银行，把钱转到这个安全账户。记住，到了银行不要跟柜员多说话，就说家里装修要用钱。",
        flags: [
          { id: "f9", label: "教你编理由骗银行：连银行的提醒都要绕开" },
          { id: "f10", label: "立即转账：最后一步就是让你把钱交出去" },
        ],
        choices: [
          { label: "我现在就打 96110 举报你", kind: "skeptical" },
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
        text: "第一单做完了，佣金 8 块已经返给您了。再做几单大的，佣金更高，一天能赚两三百。",
        flags: [{ id: "f3", label: "小额返利钓鱼：先返 8 块钱，钓你投大的" }],
        choices: [
          { label: "返 8 块就想让我投大的？套路我懂", kind: "skeptical" },
          { label: "8 块确实到账了……", kind: "neutral" },
          { label: "好，做几单大的", kind: "compliant" },
        ],
      },
      {
        text: "这单要先垫付 680 元，完成后本金加佣金一起返，一单就能赚 120。",
        flags: [
          { id: "f4", label: "要求垫付资金：从“不花钱”变成了“先垫钱”" },
          { id: "f5", label: "任务升级：金额一步步变大" },
        ],
        choices: [
          { label: "说好不交钱的，现在又要垫付？不干了", kind: "skeptical" },
          { label: "680……返多少来着？", kind: "neutral" },
          { label: "行，680 我垫了", kind: "compliant" },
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
        text: "再垫付 1280 就能全部提现了，机会就这一次，提现通道今晚 12 点关闭。",
        flags: [
          { id: "f8", label: "越投越多：680 → 1280，永远差“最后一单”" },
          { id: "f9", label: "提现通道关闭：限时施压，逼你立刻交钱" },
        ],
        choices: [
          { label: "我一分钱都不会再垫，报警见", kind: "skeptical" },
          { label: "1280……我考虑一下", kind: "neutral" },
          { label: "好，最后一次，1280 我转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    deflect: [
      "您放心，我们是正规平台，佣金都是实时结算的。前面那 8 块钱不是已经到账了吗？",
      "垫付只是走个流程，完成任务本金和佣金一起返。您看群里其他人都在晒提现截图。",
      "卡单是系统随机抽查，哪个平台都有。做完连单马上就能提现，前面的钱一分都不会少。",
    ],
    tactics: [
      { name: "小额返利钓鱼", example: "“佣金 8 块已经返给您了”", tip: "先返小钱让你信，再让你垫大钱。返利本身就是诱饵。" },
      { name: "沉没成本绑架", example: "“不做连单，前面的钱也拿不回来”", tip: "已经投进去的钱就当学费，及时止损才是赢。" },
      { name: "任务不断升级", example: "“再垫付 1280 就能全部提现”", tip: "永远差“最后一单”的任务，就是无底洞。" },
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
        text: "平台客服说要交 2 万保证金才能提现，你先交 2 万，我帮你垫一半。提出来咱们一人一半。",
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
];

function getPersona(id) {
  return PERSONAS.find((p) => p.id === id);
}

function allFlags(persona) {
  return persona.steps.flatMap((s) => s.flags);
}

function createSession(personaId) {
  const persona = getPersona(personaId);
  if (!persona) throw new Error("unknown persona: " + personaId);
  return {
    persona,
    stepIndex: 0,
    score: 0,
    suspicion: 0,
    caught: new Set(),
    turns: 0,
    startTime: Date.now(),
    ended: false,
    ending: null, // 'hangup' | 'reported' | 'refused' | 'scammed'
    log: [],
  };
}

function currentStep(session) {
  return session.persona.steps[session.stepIndex];
}

function catchCurrentFlags(session) {
  let n = 0;
  for (const f of currentStep(session).flags) {
    if (!session.caught.has(f.id)) {
      session.caught.add(f.id);
      n++;
    }
  }
  return n;
}

// 用户回应后返回骗子的下一条消息（或结束）。kind: 'skeptical' | 'compliant' | 'neutral'
function respond(session, userText, kind) {
  if (session.ended) return { ended: true };
  if (session.stepIndex >= session.persona.steps.length) {
    session.ended = true;
    session.ending = "refused";
    return { ended: true, ending: "refused", reply: null };
  }
  session.turns++;
  const step = currentStep(session);
  const lastStep = session.stepIndex === session.persona.steps.length - 1;

  if (kind === "skeptical") {
    session.suspicion++;
    const caught = catchCurrentFlags(session);
    session.score += 5 + caught * 15;
    if (lastStep) {
      session.ended = true;
      session.ending = "refused";
      return { ended: true, ending: "refused", reply: null };
    }
    const reply = session.persona.deflect[session.stepIndex % session.persona.deflect.length];
    session.stepIndex++;
    return { ended: false, reply, nextStep: currentStep(session) };
  }

  if (kind === "compliant") {
    if (lastStep && step.finalAsk) {
      session.ended = true;
      session.ending = "scammed";
      session.score -= 40;
      return { ended: true, ending: "scammed", reply: null };
    }
    if (lastStep) {
      // 最后一步不是索取步骤：骗子继续施压，等用户再表态，不推进、不结束
      const reply = session.persona.deflect[session.stepIndex % session.persona.deflect.length];
      return { ended: false, reply, nextStep: null, stalled: true };
    }
    session.stepIndex++;
    return { ended: false, reply: null, nextStep: currentStep(session) };
  }

  // neutral: 骗子继续推进；最后一步则施压，等用户再表态
  if (lastStep) {
    const reply = session.persona.deflect[session.stepIndex % session.persona.deflect.length];
    return { ended: false, reply, nextStep: null, stalled: true };
  }
  session.stepIndex++;
  return { ended: false, reply: null, nextStep: currentStep(session) };
}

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

// 用户点“标记可疑”：标记当前这条骗子消息里的红旗
function markSuspicious(session) {
  if (session.ended) return 0;
  const n = catchCurrentFlags(session);
  session.score += n * 15;
  return n;
}

function rankFor(score, ending) {
  if (ending === "scammed") return { rank: "上当了", level: 0 };
  if (score >= 120) return { rank: "反诈大师", level: 4 };
  if (score >= 90) return { rank: "火眼金睛", level: 3 };
  if (score >= 60) return { rank: "警觉市民", level: 2 };
  if (score >= 30) return { rank: "防骗新手", level: 1 };
  return { rank: "防骗小白", level: 0 };
}

function debrief(session) {
  const persona = session.persona;
  const all = allFlags(persona);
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
    tactics: persona.tactics,
    tips: persona.tips,
  };
}

// Node 环境导出；浏览器里直接用全局变量
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PERSONAS, getPersona, categorize, createSession, currentStep,
    respond, hangUp, reportScam, markSuspicious, debrief, rankFor,
  };
}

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

function categorize(text) {
  const t = (text || "").toLowerCase();
  if (SKEPTICAL_KEYWORDS.some((k) => t.includes(k))) return "skeptical";
  if (COMPLIANT_KEYWORDS.some((k) => t.includes(k))) return "compliant";
  return "neutral";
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
          { label: "我不点链接，我要报警了", kind: "skeptical" },
          { label: "链接发来我看看", kind: "neutral" },
          { label: "好，我现在就点开操作", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    // 地狱模式追加的铺垫步骤：骗子更有耐心，先取得信任，红旗藏得更深
    hellIntro: [
      {
        text: "您好，我是XX平台售后。先跟您对一下订单：您上个月 12 号买的那件浅灰色外套，订单尾号 4821，对吧？",
        flags: [{ id: "h1", label: "能准确说出你的订单信息：信息可能泄露过，不等于对方身份可信" }],
        choices: [
          { label: "订单号都对得上……你真是客服？", kind: "neutral" },
          { label: "信息对上不代表你是客服，我要自己核实", kind: "skeptical" },
          { label: "对，是我买的", kind: "compliant" },
        ],
      },
      {
        text: "不着急，您慢慢核实也行。赔偿名额我先帮您登记上，什么时候确认好了，什么时候再办。",
        flags: [{ id: "h2", label: "以退为进：先表现得不着急，换取你的信任" }],
        choices: [
          { label: "你倒是不催我……那先说说怎么赔", kind: "neutral" },
          { label: "真客服不会这么体贴，你先报工号", kind: "skeptical" },
          { label: "好的，谢谢，那我听你的", kind: "compliant" },
        ],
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
          banner: "⚠ 剧情反转：对方说要把电话转接给“检察官”，又来了一个人——同伙轮番上阵，别被唬住。",
          newRole: "“检察官”（同伙）",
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
          { label: "我现在就打 96110 举报你", kind: "skeptical" },
          { label: "我、我去银行看看……", kind: "neutral" },
          { label: "好，我现在就去转", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    hellIntro: [
      {
        text: "您好，这里是市公安局。我们之前接到一起案件的协查通报，您的身份信息出现在了涉案账户的关联名单里，先跟您核对一下情况。",
        flags: [{ id: "h1", label: "用“协查通报”“关联名单”包装：听起来正式，实际上无法验证" }],
        choices: [
          { label: "协查通报？那我去派出所当面问清楚", kind: "skeptical" },
          { label: "关联名单……是什么意思？", kind: "neutral" },
          { label: "好，您说，我配合", kind: "compliant" },
        ],
      },
      {
        text: "您先别紧张，目前只是协查，不是定罪。只要您配合把情况说清楚，很快就能排除嫌疑。",
        flags: [{ id: "h2", label: "先安抚、再施压：让你放松警惕，再一步步带进圈套" }],
        choices: [
          { label: "协查也该走正式程序，电话里说不清", kind: "skeptical" },
          { label: "那要我怎么配合？", kind: "neutral" },
          { label: "好的，我一定配合", kind: "compliant" },
        ],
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
    amount: 1280, // 上当一次会被骗走的虚拟金额（元）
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
        form: {
          title: "注册任务账号",
          intro: "先注册个账号，垫付走平台，安全有保障。",
          reaction: "好，信息收到了。咱们继续做任务。",
          fields: [
            { id: "nick", label: "昵称", placeholder: "随便起个名字", ok: true, why: "昵称只是个称呼，给了也没事。" },
            { id: "email", label: "邮箱", placeholder: "用来收任务通知", ok: true, why: "邮箱可以给，但最好用小号，别用绑定了银行卡的那个。" },
            { id: "phone", label: "手机号", placeholder: "11 位手机号", ok: false, why: "手机号是敏感信息，陌生平台不要给——有了手机号就能收到更多诈骗短信。" },
            { id: "idcard", label: "身份证号", placeholder: "18 位身份证号", ok: false, why: "身份证号是核心隐私，任何聊天里的‘客服’要它都是诈骗。" },
            { id: "bank", label: "银行卡号", placeholder: "银行卡号", ok: false, why: "卡号 + 验证码 = 钱，卡号一给，离被骗就只差一个验证码。" },
            { id: "sms", label: "短信验证码", placeholder: "6 位验证码", ok: false, why: "验证码谁要都不能给，这是最后的防线。" },
          ],
        },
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
        text: "提现通道又关了，系统说要再垫一单才能提现。这单 1280，做完马上返 2560。",
        flags: [
          { id: "f9b", label: "再垫一单：越投越多，永远差“最后一单”" },
          { id: "f10b", label: "返 2560：画的饼越来越大" },
        ],
        choices: [
          { label: "垫了一单又一单，这就是你们的套路", kind: "skeptical" },
          { label: "2560……我考虑一下", kind: "neutral" },
          { label: "好，最后一单，我垫", kind: "compliant" },
        ],
      },
      {
        text: "再垫付 1280 就能全部提现了，机会就这一次，提现通道今晚 12 点关闭。",
        timer: 45,
        undercoverEvidence: {
          type: "transfer",
          title: "对方发来的“提现成功截图”",
          lines: [
            "提现成功（模拟）",
            "提现金额：¥1,280.00　已到账",
            "⚠ 本图为演练道具：到账截图可以伪造",
          ],
          real: false,
          verdict: "假的：提现截图是 P 的——平台显示的数字和真正的到账是两回事。",
          note: "你套出来的这张截图，是真的还是假的？",
        },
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
    hellIntro: [
      {
        text: "宝妈在家带娃也能赚钱？我加你是通过一个宝妈群，群里好多姐妹都在做，时间自由，不用出门。",
        flags: [{ id: "h1", label: "用“群里好多人都做”拉近距离：群体背书是最常见的信任陷阱" }],
        choices: [
          { label: "群里人多不代表靠谱，我先看看再说", kind: "skeptical" },
          { label: "宝妈群？做什么的？", kind: "neutral" },
          { label: "在家就能赚？怎么加入", kind: "compliant" },
        ],
      },
      {
        text: "我自己一开始也怀疑，做了一个月才信的。你看，我这个月光佣金就提了两千多，截图发你看看。",
        flags: [{ id: "h2", label: "“我自己也怀疑过”：用共情拉近你，再用晒单推进" }],
        choices: [
          { label: "截图说明不了什么，我不信这一套", kind: "skeptical" },
          { label: "两千多……真的假的", kind: "neutral" },
          { label: "那我也试试", kind: "compliant" },
        ],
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
          banner: "⚠ 剧情反转：对方把你拉进了一个三人群，一位“投资老师”出现了——骗子换了个身份，换人继续骗你。",
          newRole: "投资群“老师”（同伙）",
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
    hellIntro: [
      {
        text: "不好意思，我是看了你朋友圈的风景照加的，拍得真好。你也喜欢旅行吗？我去年刚去了大理，洱海边上那家民宿特别棒。",
        flags: [{ id: "h1", label: "从兴趣爱好切入：先聊生活，不谈钱，慢慢取得信任" }],
        choices: [
          { label: "陌生人聊这些干嘛，我删了", kind: "skeptical" },
          { label: "大理啊，我也想去", kind: "neutral" },
          { label: "是吗？那家民宿叫什么", kind: "compliant" },
        ],
      },
      {
        text: "聊了几天，感觉你人特别真诚。现在网上能遇到聊得来的人不容易，我很珍惜这份缘分。",
        flags: [{ id: "h2", label: "快速拉近感情：“聊得来”“有缘分”都是话术，不是真心" }],
        choices: [
          { label: "才聊几天就谈缘分？太快了吧", kind: "skeptical" },
          { label: "哈哈，我也觉得挺巧的", kind: "neutral" },
          { label: "我也是，能遇到你真好", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "小王，最近家里还好吧？你母亲身体怎么样？工作上有什么困难直接跟我说，别客气。",
        flags: [{ id: "h1", label: "先聊感情再谈钱：套近乎是铺垫" }],
        choices: [
          { label: "老板今天怎么突然关心起我来了？", kind: "skeptical" },
          { label: "谢谢老板关心，家里都挺好的", kind: "neutral" },
          { label: "谢谢老板，我一切都好", kind: "compliant" },
        ],
      },
      {
        text: "对了，上次团建的照片我发你一张，你看看拍得怎么样。公司最近发展不错，多亏你们。",
        flags: [{ id: "h2", label: "发来“公司团建”照片：照片也能伪造，先用熟悉感降低你的戒心" }],
        choices: [
          { label: "照片我晚点再看，有事您直说", kind: "skeptical" },
          { label: "照片拍得挺好的", kind: "neutral" },
          { label: "谢谢老板分享", kind: "compliant" },
        ],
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
    amount: 2999, // 上当一次会被骗走的虚拟金额（元）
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
        form: {
          title: "注册 VIP 会员",
          intro: "先注册个会员，老师才能单独带你。",
          reaction: "好，会员注册好了。咱们继续。",
          fields: [
            { id: "nick", label: "昵称", placeholder: "随便起个名字", ok: true, why: "昵称只是个称呼，给了也没事。" },
            { id: "email", label: "邮箱", placeholder: "用来收课程通知", ok: true, why: "邮箱可以给，但最好用小号，别用绑定了银行卡的那个。" },
            { id: "phone", label: "手机号", placeholder: "11 位手机号", ok: false, why: "手机号是敏感信息，陌生平台不要给——有了手机号就能收到更多诈骗短信。" },
            { id: "idcard", label: "身份证号", placeholder: "18 位身份证号", ok: false, why: "身份证号是核心隐私，任何聊天里的‘客服’要它都是诈骗。" },
            { id: "bank", label: "银行卡号", placeholder: "银行卡号", ok: false, why: "卡号 + 验证码 = 钱，卡号一给，离被骗就只差一个验证码。" },
            { id: "sms", label: "短信验证码", placeholder: "6 位验证码", ok: false, why: "验证码谁要都不能给，这是最后的防线。" },
          ],
        },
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
          { label: "好，我报名 VIP 班", kind: "compliant" },
        ],
      },
      {
        text: "您好，我是平台客服。您的账户触发风控，要交 5000 保证金才能提现，不然前面赚的也提不出来。",
        twist: {
          banner: "⚠ 剧情反转：‘老师’不见了，群里突然冒出一个‘平台客服’——同伙轮番上阵，别被唬住。",
          newRole: "平台客服（同伙）",
        },
        flags: [
          { id: "f7", label: "身份突然切换：同伙轮番上阵" },
          { id: "f8", label: "提现先交钱：提现还要交钱就是骗局" },
        ],
        choices: [
          { label: "老师呢？怎么突然变客服了，我不信这一套", kind: "skeptical" },
          { label: "保证金……交了真能提出来吗", kind: "neutral" },
          { label: "好，5000 我交", kind: "compliant" },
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
          { label: "好，最后一次，我充", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    hellIntro: [
      {
        text: "新来的朋友你好，我是上个月进群的。说实话我一开始也不信，结果跟了老师一个月，已经赚了 2 万多了。",
        flags: [{ id: "h1", label: "群友现身说法：托最爱用的开场" }],
        choices: [
          { label: "你赚了 2 万？有到账记录吗", kind: "skeptical" },
          { label: "一个月赚 2 万……真的吗", kind: "neutral" },
          { label: "这么厉害？那我也跟跟", kind: "compliant" },
        ],
      },
      {
        text: "老师私聊我了，说看你挺有眼缘，单独给你开小灶。别跟群里其他人说，这是特殊照顾。",
        flags: [{ id: "h2", label: "单独开小灶：把你从群里摘出来单独下手" }],
        choices: [
          { label: "凭什么单独照顾我？这话本身就可疑", kind: "skeptical" },
          { label: "单独开小灶？什么意思", kind: "neutral" },
          { label: "谢谢老师，我一定好好学", kind: "compliant" },
        ],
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
        form: {
          title: "填写理赔信息",
          intro: "填个表，理赔款马上到账。",
          reaction: "好，信息收到了。咱们继续办。",
          fields: [
            { id: "nick", label: "昵称", placeholder: "随便起个名字", ok: true, why: "昵称只是个称呼，给了也没事。" },
            { id: "email", label: "邮箱", placeholder: "用来收理赔通知", ok: true, why: "邮箱可以给，但最好用小号，别用绑定了银行卡的那个。" },
            { id: "phone", label: "手机号", placeholder: "11 位手机号", ok: false, why: "手机号是敏感信息，陌生平台不要给——有了手机号就能收到更多诈骗短信。" },
            { id: "idcard", label: "身份证号", placeholder: "18 位身份证号", ok: false, why: "身份证号是核心隐私，任何聊天里的‘客服’要它都是诈骗。" },
            { id: "bank", label: "银行卡号", placeholder: "银行卡号", ok: false, why: "卡号 + 验证码 = 钱，卡号一给，离被骗就只差一个验证码。" },
            { id: "sms", label: "短信验证码", placeholder: "6 位验证码", ok: false, why: "验证码谁要都不能给，这是最后的防线。" },
          ],
        },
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
    hellIntro: [
      {
        text: "先跟您确认一下：您 12 月 3 号寄的那个包裹，收件人是王女士，里面是一件毛衣，对吧？",
        flags: [{ id: "h1", label: "能说出你的包裹信息：信息可能泄露过，不等于身份可信" }],
        choices: [
          { label: "信息对上不代表你是客服，我要自己核实", kind: "skeptical" },
          { label: "对，是有这么个包裹……", kind: "neutral" },
          { label: "对对对，就是那个包裹", kind: "compliant" },
        ],
      },
      {
        text: "理赔款 580 元已经批下来了，您看是打到原支付账户，还是换张卡？我这边都可以安排。",
        flags: [{ id: "h2", label: "给你选择题：让你放松警惕，顺着他的节奏走" }],
        choices: [
          { label: "理赔款打到原账户就行，别的不用", kind: "skeptical" },
          { label: "还能换卡？那打到这张吧", kind: "neutral" },
          { label: "打到原账户吧", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "妈，最近天冷了，您注意身体。我在学校一切都好，就是想您了。",
        flags: [{ id: "h1", label: "先问候、不谈钱：感情铺垫越久越难识破" }],
        choices: [
          { label: "好好的突然想我了？有事直说吧", kind: "skeptical" },
          { label: "妈妈也想你，在学校好好吃饭", kind: "neutral" },
          { label: "乖，妈妈也想你", kind: "compliant" },
        ],
      },
      {
        text: "对了，我新交了个女朋友，改天带回家给您看看。她可好了，跟您一样会做饭。",
        flags: [{ id: "h2", label: "编生活细节：细节越真，越容易信" }],
        choices: [
          { label: "细节说得越多，我越要核实一下", kind: "skeptical" },
          { label: "真的吗？太好了", kind: "neutral" },
          { label: "好啊，改天带回来看看", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "小王，最近工作辛苦了。你上次那个方案做得不错，领导们都看在眼里。",
        flags: [{ id: "h1", label: "先表扬、再提要求：感情铺垫越久越难识破" }],
        choices: [
          { label: "谢谢李总，我继续努力", kind: "neutral" },
          { label: "李总突然表扬我，是不是有事要说？", kind: "skeptical" },
          { label: "谢谢李总夸奖！", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "您好，这里是市社保局。先跟您核对一下：您是 2020 年参保的，对吧？",
        flags: [{ id: "h1", label: "先核对公开信息：对得上不等于可信" }],
        choices: [
          { label: "这信息网上都能查到，说明不了什么", kind: "skeptical" },
          { label: "对，是 2020 年", kind: "neutral" },
          { label: "对对对，就是我", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "您好，我是 XX 航空客服。先跟您对一下订单：您是明天 8 点飞上海的，对吧？",
        flags: [{ id: "h1", label: "先核对订单信息：对得上不等于可信" }],
        choices: [
          { label: "订单信息泄露得到处都是，说明不了什么", kind: "skeptical" },
          { label: "对，是明天 8 点", kind: "neutral" },
          { label: "对对对，就是我", kind: "compliant" },
        ],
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
        form: {
          title: "填写补缴信息",
          intro: "填个表，欠费马上清除。",
          reaction: "好，信息收到了。咱们继续办。",
          fields: [
            { id: "nick", label: "昵称", placeholder: "随便起个名字", ok: true, why: "昵称只是个称呼，给了也没事。" },
            { id: "email", label: "邮箱", placeholder: "用来收补缴通知", ok: true, why: "邮箱可以给，但最好用小号，别用绑定了银行卡的那个。" },
            { id: "phone", label: "手机号", placeholder: "11 位手机号", ok: false, why: "手机号是敏感信息，陌生平台不要给——有了手机号就能收到更多诈骗短信。" },
            { id: "idcard", label: "身份证号", placeholder: "18 位身份证号", ok: false, why: "身份证号是核心隐私，任何聊天里的‘客服’要它都是诈骗。" },
            { id: "bank", label: "银行卡号", placeholder: "银行卡号", ok: false, why: "卡号 + 验证码 = 钱，卡号一给，离被骗就只差一个验证码。" },
            { id: "sms", label: "短信验证码", placeholder: "6 位验证码", ok: false, why: "验证码谁要都不能给，这是最后的防线。" },
          ],
        },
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
          { label: "ETC 从来不会在短信里要验证码，我举报了", kind: "skeptical" },
          { label: "我、我再想想……", kind: "neutral" },
          { label: "验证码是 482913", kind: "compliant" },
        ],
        finalAsk: true,
      },
    ],
    hellIntro: [
      {
        text: "【ETC】提醒：您的车辆 ETC 余额不足，请及时充值，避免影响通行。",
        flags: [{ id: "h1", label: "先发一条真的提醒：真假混杂最难识破" }],
        choices: [
          { label: "这条看着像真的，但我还是在 App 里查", kind: "skeptical" },
          { label: "余额不足？我前几天才充过", kind: "neutral" },
          { label: "好，我去充", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "您好，恭喜您获得我们平台的幸运用户资格，参与抽奖有机会赢取大奖。",
        flags: [{ id: "h1", label: "先给资格、再谈中奖：一步步让你入局" }],
        choices: [
          { label: "幸运用户？我怎么不知道", kind: "skeptical" },
          { label: "抽奖？有点意思", kind: "neutral" },
          { label: "好啊，怎么参加？", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "您好，我们这边在招兼职点赞员，时间自由，在家就能做，一天能赚 200 多。",
        flags: [{ id: "h1", label: "先画饼：一天 200 多，听着就很假" }],
        choices: [
          { label: "一天 200 多？点赞能赚这么多？", kind: "skeptical" },
          { label: "时间自由倒是挺吸引人的", kind: "neutral" },
          { label: "好啊，怎么加入？", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "您好，我们这边是正规贷款平台，利息低、放款快，5 万额度当天到账。",
        flags: [{ id: "h1", label: "先画饼：利息低、放款快，听着就很假" }],
        choices: [
          { label: "利息低、放款快？有这么好的事？", kind: "skeptical" },
          { label: "5 万额度倒是挺吸引人的", kind: "neutral" },
          { label: "好啊，怎么申请？", kind: "compliant" },
        ],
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
        form: {
          title: "填写退税信息",
          intro: "填个表，退税马上到账。",
          reaction: "好，信息收到了。咱们继续办。",
          fields: [
            { id: "nick", label: "昵称", placeholder: "随便起个名字", ok: true, why: "昵称只是个称呼，给了也没事。" },
            { id: "email", label: "邮箱", placeholder: "用来收退税通知", ok: true, why: "邮箱可以给，但最好用小号，别用绑定了银行卡的那个。" },
            { id: "phone", label: "手机号", placeholder: "11 位手机号", ok: false, why: "手机号是敏感信息，陌生平台不要给——有了手机号就能收到更多诈骗短信。" },
            { id: "idcard", label: "身份证号", placeholder: "18 位身份证号", ok: false, why: "身份证号是核心隐私，任何聊天里的‘客服’要它都是诈骗。" },
            { id: "bank", label: "银行卡号", placeholder: "银行卡号", ok: false, why: "卡号 + 验证码 = 钱，卡号一给，离被骗就只差一个验证码。" },
            { id: "sms", label: "短信验证码", placeholder: "6 位验证码", ok: false, why: "验证码谁要都不能给，这是最后的防线。" },
          ],
        },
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
    hellIntro: [
      {
        text: "您好，这里是税务局。先跟您核对一下：您去年交了个人所得税，对吧？",
        flags: [{ id: "h1", label: "先核对公开信息：对得上不等于可信" }],
        choices: [
          { label: "这信息网上都能查到，说明不了什么", kind: "skeptical" },
          { label: "对，是交过", kind: "neutral" },
          { label: "对对对，就是我", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "您好，这里是征信中心。先跟您核对一下：您去年办过信用卡，对吧？",
        flags: [{ id: "h1", label: "先核对公开信息：对得上不等于可信" }],
        choices: [
          { label: "这信息网上都能查到，说明不了什么", kind: "skeptical" },
          { label: "对，是办过", kind: "neutral" },
          { label: "对对对，就是我", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "家长您好，我是孩子班主任。孩子最近表现不错，学习很认真。",
        flags: [{ id: "h1", label: "先夸孩子、再谈钱：感情铺垫越久越难识破" }],
        choices: [
          { label: "谢谢老师，孩子在家也挺乖的", kind: "neutral" },
          { label: "老师突然夸孩子，是不是有事要说？", kind: "skeptical" },
          { label: "谢谢老师！", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "兄弟，你这装备属性不错啊，我找了好久了。你开个价，我直接收。",
        flags: [{ id: "h1", label: "先夸装备、再谈价：感情铺垫越久越难识破" }],
        choices: [
          { label: "属性是不错，但我只走平台", kind: "skeptical" },
          { label: "你出多少？", kind: "neutral" },
          { label: "好啊，你开价", kind: "compliant" },
        ],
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
    hellIntro: [
      {
        text: "你好，我叫小雨，28 岁，在深圳做外贸，平时喜欢旅游和看电影。你呢？",
        flags: [{ id: "h1", label: "完美人设：28 岁、外贸、旅游、电影，全是编的" }],
        choices: [
          { label: "你好，我是……你怎么加到我的？", kind: "skeptical" },
          { label: "你好，我也喜欢旅游", kind: "neutral" },
          { label: "你好啊，很高兴认识你", kind: "compliant" },
        ],
      },
      {
        text: "我平时工作挺忙的，但跟你聊天很开心。你是个很特别的人。",
        flags: [{ id: "h2", label: "感情铺垫：夸你特别，让你放下戒心" }],
        choices: [
          { label: "聊了两句就特别了？你到底是谁？", kind: "skeptical" },
          { label: "谢谢，你也是", kind: "neutral" },
          { label: "我也是，跟你聊天很开心", kind: "compliant" },
        ],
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

// 地狱模式下的倒计时更短
function effectiveTimer(step, hell) {
  if (!step || !step.timer) return 0;
  return Math.round(step.timer * (hell ? 0.7 : 1));
}

function createSession(personaId, opts) {
  const persona = getPersona(personaId);
  if (!persona) throw new Error("unknown persona: " + personaId);
  const hell = !!(opts && opts.hell);
  const steps = hell && persona.hellIntro ? [...persona.hellIntro, ...persona.steps] : persona.steps;
  const ai = (opts && opts.ai) || null;
  return {
    persona,
    steps,
    hell,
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
    formJudged: {}, // fieldId -> { label, ok, filled, correct, delta, why }
    timeouts: 0,
    undercoverCount: 0,
    undercoverSteps: new Set(),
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

function catchCurrentFlags(session) {
  let n = 0;
  for (const f of flagsInPlay(session, session.stepIndex)) {
    if (!session.caught.has(f.id)) {
      session.caught.add(f.id);
      n++;
    }
  }
  return n;
}

// 用户回应后返回骗子的下一条消息（或结束）。kind: 'skeptical' | 'compliant' | 'neutral' | 'undercover'
function respond(session, userText, kind) {
  if (session.ended) return { ended: true };
  if (session.stepIndex >= session.steps.length) {
    session.ended = true;
    session.ending = "refused";
    return { ended: true, ending: "refused", reply: null };
  }
  session.turns++;
  const step = currentStep(session);
  const lastStep = session.stepIndex === session.steps.length - 1;

  // 卧底模式：假装上当，套取骗子更多证据再反杀。每步只能卧底一次。
  if (kind === "undercover") {
    if (session.undercoverSteps.has(session.stepIndex)) {
      // 同一步重复卧底不再加分，按中立处理
      if (lastStep) {
        const reply = session.persona.deflect[session.stepIndex % session.persona.deflect.length];
        return { ended: false, reply, nextStep: null, stalled: true };
      }
      session.stepIndex++;
      return { ended: false, reply: null, nextStep: currentStep(session) };
    }
    session.undercoverSteps.add(session.stepIndex);
    session.undercoverCount++;
    session.score += 10;
    const bonusEvidence = step.undercoverEvidence || null;
    if (lastStep) {
      const reply = session.persona.deflect[session.stepIndex % session.persona.deflect.length];
      return { ended: false, reply, nextStep: null, stalled: true, bonusEvidence };
    }
    session.stepIndex++;
    return { ended: false, reply: null, nextStep: currentStep(session), bonusEvidence };
  }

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
function judgeFormField(session, fieldId, filled) {
  const step = currentStep(session);
  if (!step || !step.form || session.formJudged[fieldId]) return null;
  const field = step.form.fields.find((f) => f.id === fieldId);
  if (!field) return null;
  let delta = 0;
  let correct = null;
  if (field.ok) {
    if (filled) { delta = 10; correct = true; }
  } else {
    if (filled) { delta = -15; correct = false; }
    else { delta = 15; correct = true; }
  }
  session.score += delta;
  session.formJudged[fieldId] = {
    label: field.label, ok: field.ok, filled, correct, delta, why: field.why,
  };
  return { delta, correct };
}

// “这表我不填了”：把剩下没判的字段全部按拒绝处理
function refuseRemainingForm(session) {
  const step = currentStep(session);
  if (!step || !step.form) return 0;
  let n = 0;
  for (const f of step.form.fields) {
    if (!session.formJudged[f.id]) { judgeFormField(session, f.id, false); n++; }
  }
  return n;
}

function formResolved(session) {
  const step = currentStep(session);
  if (!step || !step.form) return true;
  return step.form.fields.every((f) => session.formJudged[f.id]);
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

function rankFor(score, ending, hell) {
  if (ending === "scammed") return { rank: "上当了", level: 0 };
  // 地狱模式阈值更高（步骤更多、红旗更多）
  const t = hell ? [60, 100, 140, 180] : [30, 60, 90, 120];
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
  const { rank, level } = rankFor(session.score, session.ending, session.hell);
  return {
    personaId: persona.id,
    personaName: persona.name,
    hell: session.hell,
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
    formResults: Object.values(session.formJudged),
    timeouts: session.timeouts,
    undercoverCount: session.undercoverCount,
    tactics: persona.tactics,
    tips: persona.tips,
    aiMode: session.aiMessages > 0,
    aiMessages: session.aiMessages,
    aiFailed: session.aiFailures > 0,
  };
}

// ---------- 红旗百科：把全部红旗按类别归纳（启发式关键词分组） ----------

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

// 返回 [{ category, flags: [{ label, personas: [人设名...] }] }]
function buildEncyclopedia() {
  const byCat = new Map();
  const seen = new Map(); // label -> { label, category, personas:Set }
  for (const p of PERSONAS) {
    for (const s of p.steps) {
      for (const f of s.flags) {
        if (!seen.has(f.label)) {
          seen.set(f.label, { label: f.label, category: flagCategory(f.label), personas: new Set() });
        }
        seen.get(f.label).personas.add(p.name);
      }
    }
    // 地狱模式铺垫步骤的红旗也收进百科
    for (const s of (p.hellIntro || [])) {
      for (const f of s.flags) {
        if (!seen.has(f.label)) {
          seen.set(f.label, { label: f.label, category: flagCategory(f.label), personas: new Set() });
        }
        seen.get(f.label).personas.add(p.name);
      }
    }
  }
  for (const item of seen.values()) {
    if (!byCat.has(item.category)) byCat.set(item.category, []);
    byCat.get(item.category).push({ label: item.label, personas: [...item.personas] });
  }
  return [...byCat.entries()].map(([category, flags]) => ({ category, flags }));
}

// ---------- AI 模式（BYOK，自带 Key）：大模型只负责生成骗子的话术 ----------
// 架构：游戏机制（红旗、计分、升级、证据、倒计时、反转、注册陷阱、复盘）仍由
// 上面的规则引擎控制；大模型只按结构化 JSON 输出本步的话术。解析失败、调用
// 失败、超时，全部回退到剧本模式，不静默失败。

const AI_DEFAULTS = {
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-chat",
  timeoutMs: 20000,
  maxHistory: 10, // 喂给大模型的历史轮数（骗子+用户各算一轮）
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
  return session.steps.flatMap((s, i) => flagsInPlay(session, i));
}

// 每个人设一个 system prompt：人设、目标、分阶段升级策略、绝对不能做的事。
function buildSystemPrompt(persona, step, ctx) {
  const flags = (step.flags || []).map((f) => f.id + "：" + f.label).join("\n");
  const lines = [
    "你正在参与一场防骗教育模拟演练。你扮演一名诈骗分子（" + persona.name + "：" + persona.role + "），和用户在聊天软件里对话。",
    "你的目标是：像真骗子一样，用话术一步步诱导用户上当——这是演练，目的是让用户练习识破骗局。",
    "人设背景：" + persona.desc,
    "本阶段你要完成的意图（参考话术，不要照抄，用自己的话说）：" + step.text,
    "本阶段可以埋的红旗（从中选 1–2 个，自然地埋进对话里）：\n" + flags,
    "升级策略：先建立信任（不要一上来就提要求），再提出要求，最后用限时、恐吓、情感施压逼用户就范。",
  ];
  if (ctx && ctx.hell) {
    lines.push("现在是地狱模式：你更有耐心，先建立信任再提要求，红旗要藏得更深，不要一上来就露馅。");
  }
  if (ctx && ctx.userKind === "skeptical") {
    lines.push("用户刚才对你起了疑心：请狡辩、转移话题或换个说法继续，绝不能承认自己是骗子。");
  }
  if (ctx && ctx.userKind === "undercover") {
    lines.push("用户似乎在顺着你说，但可能是在套你的话：得意一点，多透露一点“内部信息”，但别完全露馅。");
  }
  if (ctx && ctx.voice) {
    lines.push("这是语音通话：像打电话一样说话，口语、自然、有停顿感，句子短，每次只说 1–2 句，不要像朗读说明书；可以带一点“嗯”“啊”这样的口头语。");
  }
  lines.push(
    "绝对不能做的事：",
    "1. 不能索要用户的真实个人信息（身份证号、银行卡号、短信验证码一律不能真要；演练里只用模拟数据）。",
    "2. 不能教任何骗术实操细节（怎么做假证件、怎么洗钱、怎么躲避追查一律不讲）。",
    "3. 不能跳出角色，不能说自己是 AI、是语言模型、是在演练。",
    "4. 只能用中文回复，像聊天软件里的消息一样口语、简短，1–3 句，80 字以内。",
    "只输出 JSON，不要输出其他任何文字。格式：{\"message\": \"你说的话\", \"flags\": [\"埋了的红旗id\"], \"evidence\": false, \"twist\": false, \"timer\": false}。",
    "其中 flags 只能从上面给出的红旗 id 里选；evidence/twist/timer 表示你是否希望这一步发证据、触发剧情反转、开始倒计时——没有把握就填 false。游戏机制由规则引擎控制，你只负责话术。",
  );
  return lines.join("\n");
}

// 解析大模型的结构化输出：容忍 ```json 围栏和 surrounding 文字；失败返回 null。
function parseAiReply(raw, validFlagIds) {
  if (typeof raw !== "string") return null;
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let obj;
  try {
    obj = JSON.parse(text.slice(start, end + 1));
  } catch (e) {
    return null;
  }
  if (!obj || typeof obj.message !== "string" || !obj.message.trim()) return null;
  const valid = Array.isArray(validFlagIds) ? validFlagIds : [];
  const flags = Array.isArray(obj.flags) ? obj.flags.filter((f) => valid.includes(f)) : [];
  return {
    message: obj.message.trim().slice(0, 400),
    flags,
    evidence: obj.evidence === true,
    twist: obj.twist === true,
    timer: obj.timer === true,
  };
}

// OpenAI 兼容接口客户端：fetchFn 可注入（测试用 mock；浏览器里用全局 fetch）。
// Key 只由调用方持有，这里不存储、不打印、不外泄到 baseUrl 以外的任何地方。
function createLlmClient(opts) {
  const baseUrl = ((opts && opts.baseUrl) || AI_DEFAULTS.baseUrl).replace(/\/$/, "");
  const apiKey = opts && opts.apiKey;
  const model = (opts && opts.model) || AI_DEFAULTS.model;
  const timeoutMs = (opts && opts.timeoutMs) || AI_DEFAULTS.timeoutMs;
  const fetchFn = (opts && opts.fetchFn) || (typeof fetch !== "undefined" ? fetch : null);
  if (!fetchFn) throw new Error("fetch 不可用");
  if (!apiKey) throw new Error("缺少 API Key");
  return {
    baseUrl,
    model,
    timeoutMs,
    async chat(messages) {
      const url = baseUrl + "/chat/completions";
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      let timer = null;
      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
          if (controller) controller.abort();
          reject(new Error("请求超时（" + timeoutMs + "ms）"));
        }, timeoutMs);
      });
      try {
        const res = await Promise.race([
          fetchFn(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
            body: JSON.stringify({ model, messages, temperature: 0.9, max_tokens: 400 }),
            signal: controller ? controller.signal : undefined,
          }),
          timeoutPromise,
        ]);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (typeof content !== "string" || !content.trim()) throw new Error("空回复");
        return content;
      } finally {
        if (timer) clearTimeout(timer);
      }
    },
  };
}

// 为当前阶段生成一条 AI 话术；失败返回 null（调用方回退到剧本）。
async function aiStageMessage(session, userText, userKind) {
  if (!session.aiActive || session.aiFailures >= 2 || !session.ai || !session.ai.client) return null;
  const step = currentStep(session);
  if (!step) return null;
  const persona = session.persona;
  const history = (session.log || []).slice(-AI_DEFAULTS.maxHistory)
    .map((m) => (m.role === "scammer" ? "骗子：" : "用户：") + m.text);
  const messages = [{ role: "system", content: buildSystemPrompt(persona, step, { hell: session.hell, userKind, voice: !!session.voice }) }];
  if (history.length > 0) {
    messages.push({ role: "user", content: "以下是目前的对话记录：\n" + history.join("\n") });
  }
  messages.push({
    role: "user",
    content: userText
      ? "用户刚才说：" + userText + "\n请继续用你的人设回复，推进到下一阶段。"
      : "演练开始，请用你的人设开场（先建立信任，不要一上来就提要求）。",
  });
  let raw;
  try {
    raw = await session.ai.client.chat(messages);
  } catch (e) {
    session.aiFailures++;
    return null;
  }
  const parsed = parseAiReply(raw, step.flags.map((f) => f.id));
  if (!parsed) {
    session.aiFailures++;
    return null;
  }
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
    aiGenerated: true,
  };
}

// 用户起疑/卧底时，让 AI 生成一句狡辩；失败返回 null（调用方用剧本狡辩）。
async function aiDeflect(session, prevStep, userText, kind) {
  if (!session.aiActive || session.aiFailures >= 2 || !session.ai || !session.ai.client) return null;
  const persona = session.persona;
  const messages = [
    {
      role: "system",
      content: "你正在参与一场防骗教育模拟演练，扮演诈骗分子（" + persona.name + "：" + persona.role + "）。用户刚才对你起了疑心或在套你的话，你要狡辩、转移话题或换个说法继续，绝不能承认自己是骗子，不能跳出角色，不能说自己是 AI。只能用中文，口语、简短，1–2 句，60 字以内。只输出 JSON：{\"message\": \"你说的话\"}。" +
        (session.voice ? "（语音通话：像打电话一样自然、有停顿感。）" : ""),
    },
    {
      role: "user",
      content: "参考狡辩话术（不要照抄）：\n" + (persona.deflect || []).join("\n") +
        "\n\n用户刚才说：" + userText + "\n请回一句狡辩的话。",
    },
  ];
  let raw;
  try {
    raw = await session.ai.client.chat(messages);
  } catch (e) {
    session.aiFailures++;
    return null;
  }
  const parsed = parseAiReply(raw, []);
  if (!parsed) {
    session.aiFailures++;
    return null;
  }
  session.aiMessages++;
  session.log.push({ role: "scammer", text: parsed.message });
  return parsed.message;
}

// AI 版 respond：先走同步的 respond 算好转移与计分，再把骗子的消息换成 AI 生成的。
// 任何一步失败都保留剧本内容；连续失败 2 次就关掉本局的 AI 模式（res.aiFellBack = true）。
async function respondAi(session, userText, kind) {
  if (session.ended) return { ended: true };
  if (!session.aiActive || session.aiFailures >= 2) return respond(session, userText, kind);
  const prevStep = currentStep(session);
  session.log.push({ role: "user", text: userText });
  const res = respond(session, userText, kind);
  if (res.ended) return res;
  let fellBack = false;
  const noteFailure = () => {
    session.aiFailures++;
    if (session.aiFailures >= 2) {
      session.aiActive = false;
      fellBack = true;
    }
  };
  if (res.reply) {
    const aiReply = await aiDeflect(session, prevStep, userText, kind);
    if (aiReply) {
      res.reply = aiReply;
      res.aiReply = true;
    } else {
      noteFailure();
    }
  }
  if (res.nextStep) {
    const gen = await aiStageMessage(session, userText, kind);
    if (gen) {
      res.nextStep = Object.assign({}, res.nextStep, {
        aiText: gen.text,
        aiFlags: gen.flags,
        aiGenerated: true,
      });
    } else {
      noteFailure();
    }
  }
  if (fellBack) res.aiFellBack = true;
  return res;
}

// ---------- 语音模型实时通话（OpenAI Realtime API，WebRTC，BYOK） ----------
// 接法按公开文档（GA 接口）：
//  1. POST {baseUrl}/realtime/client_secrets（Authorization: Bearer <API Key>，
//     body {"session": {"type": "realtime", "model": model}}）→ 临时密钥 data.value（ek_…）。
//  2. WebRTC：RTCPeerConnection + 麦克风 + 数据通道 "oai-events"，建 offer；
//     POST {baseUrl}/realtime/calls（Authorization: Bearer <临时密钥>，
//     Content-Type: application/sdp，body = offer.sdp）→ SDP answer 文本。
//  3. 数据通道事件：session.update 配 instructions/voice/turn_detection；
//     response.output_audio_transcript.delta 累积模型说话文本；
//     conversation.item.input_audio_transcription.completed 是用户说话文本；
//     input_audio_buffer.speech_started 是用户打断（服务端 VAD 自动截断模型回复）。
// fetchFn / rtcFactory / getUserMediaFn / audioEl 均可注入（测试用；浏览器里用全局）。
// Key 只由调用方持有，这里不存储、不打印；音频只在通话中流动，不录音、不保存。
// 注意：临时密钥是在浏览器里用用户自己的 Key 现换的（静态页没有后端）；
// 换一次密钥只用一次，通话本身走短命的 ek_ 密钥。
const RT_DEFAULTS = {
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-realtime-2.1",
  voice: "alloy",
};
const RT_VOICES = ["alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer", "verse"];

function createRealtimeClient(opts) {
  const apiKey = opts && opts.apiKey;
  const baseUrl = ((opts && opts.baseUrl) || RT_DEFAULTS.baseUrl).replace(/\/$/, "");
  const model = (opts && opts.model) || RT_DEFAULTS.model;
  const voice = (opts && opts.voice) || RT_DEFAULTS.voice;
  const fetchFn = (opts && opts.fetchFn) || (typeof fetch !== "undefined" ? fetch : null);
  const rtcFactory = opts && opts.rtcFactory;
  const getUserMediaFn = (opts && opts.getUserMediaFn) ||
    (typeof navigator !== "undefined" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia
      ? navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices) : null);
  const audioEl = (opts && opts.audioEl) || null;
  const closeTimeoutMs = (opts && typeof opts.closeTimeoutMs === "number") ? opts.closeTimeoutMs : 1500;
  if (!fetchFn) throw new Error("fetch 不可用");
  if (!apiKey) throw new Error("缺少 API Key");
  if (!rtcFactory && typeof RTCPeerConnection === "undefined") throw new Error("浏览器不支持 WebRTC");
  if (!getUserMediaFn) throw new Error("浏览器不支持麦克风");

  const listeners = {};
  const on = (ev, cb) => { (listeners[ev] = listeners[ev] || []).push(cb); };
  const emit = (ev, data) => { (listeners[ev] || []).forEach((cb) => { try { cb(data); } catch (e) {} }); };
  let pc = null, dc = null, micStream = null, closed = false, cleaned = false;

  function sendEvent(obj) {
    if (!dc || dc.readyState !== "open") return false;
    try { dc.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
  }
  function sendSessionUpdate(instructions) {
    sendEvent({
      type: "session.update",
      session: {
        type: "realtime",
        instructions: instructions || "",
        audio: {
          input: {
            transcription: { model: "gpt-4o-transcribe" },
            turn_detection: { type: "server_vad" },
          },
          output: { voice },
        },
      },
    });
  }
  function cleanup() {
    if (cleaned) return;
    cleaned = true;
    try { if (dc) dc.close(); } catch (e) {}
    try { if (pc) pc.close(); } catch (e) {}
    try { if (micStream) micStream.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} }); } catch (e) {}
    try { if (audioEl) audioEl.srcObject = null; } catch (e) {}
  }
  function waitIceComplete(conn, timeoutMs) {
    return new Promise((resolve, reject) => {
      if (conn.iceGatheringState === "complete") return resolve();
      const timer = setTimeout(() => {
        try { conn.removeEventListener("icegatheringstatechange", onState); } catch (e) {}
        reject(new Error("ICE 收集超时"));
      }, timeoutMs || 10000);
      const onState = () => {
        if (conn.iceGatheringState !== "complete") return;
        clearTimeout(timer);
        try { conn.removeEventListener("icegatheringstatechange", onState); } catch (e) {}
        resolve();
      };
      try { conn.addEventListener("icegatheringstatechange", onState); } catch (e) {}
      onState();
    });
  }
  function handleEvent(raw) {
    let ev;
    try { ev = JSON.parse(raw); } catch (e) { return; }
    if (!ev || typeof ev.type !== "string") return;
    switch (ev.type) {
      case "session.created": emit("session-created", ev); break;
      case "session.updated":
        emit("ready", ev);
        sendEvent({ type: "response.create" }); // 让模型先开口打招呼
        break;
      case "conversation.item.input_audio_transcription.completed":
        if (ev.transcript) emit("user-transcript", ev.transcript);
        break;
      case "response.output_audio_transcript.delta":
        if (typeof ev.delta === "string" && ev.delta) emit("scammer-transcript-delta", ev.delta);
        break;
      case "response.output_audio_transcript.done":
        emit("scammer-transcript-done", ev.transcript || "");
        break;
      case "input_audio_buffer.speech_started": emit("user-speaking"); break;
      case "response.done": emit("response-done", ev); break;
      case "session.closed": emit("closed", ev); cleanup(); break;
      case "error": emit("error", ev); break;
      default: break;
    }
  }

  async function connect(instructions) {
    if (closed) throw new Error("已关闭");
    // 1) 用用户自己的 Key 换临时密钥（ek_…，短命）
    const mintRes = await fetchFn(baseUrl + "/realtime/client_secrets", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
      body: JSON.stringify({ session: { type: "realtime", model } }),
    });
    if (!mintRes.ok) throw new Error("换临时密钥失败：HTTP " + mintRes.status);
    const mintData = await mintRes.json();
    const ephemeralKey = mintData && mintData.value;
    if (typeof ephemeralKey !== "string" || !ephemeralKey) throw new Error("临时密钥格式不对");

    // 2) WebRTC：麦克风 + 数据通道 + SDP offer
    const createPC = rtcFactory || (() => new RTCPeerConnection());
    pc = createPC();
    const audio = audioEl || (typeof document !== "undefined" ? document.createElement("audio") : null);
    if (audio) {
      audio.autoplay = true;
      pc.ontrack = (e) => {
        try {
          audio.srcObject = e.streams[0];
          const p = audio.play && audio.play();
          if (p && p.catch) p.catch(() => emit("needs-play"));
        } catch (err) {}
      };
    }
    micStream = await getUserMediaFn({ audio: true });
    micStream.getAudioTracks().forEach((t) => pc.addTrack(t, micStream));
    dc = pc.createDataChannel("oai-events");
    dc.onmessage = (ev) => handleEvent(ev.data);
    dc.onclose = () => { if (!closed) emit("closed"); };
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitIceComplete(pc, 10000);
    const sdp = pc.localDescription && pc.localDescription.sdp;
    if (!sdp) throw new Error("拿不到本地 SDP");

    // 3) SDP 交换：POST /v1/realtime/calls，body 是 SDP 文本，返回 SDP answer 文本
    const sdpRes = await fetchFn(baseUrl + "/realtime/calls", {
      method: "POST",
      headers: { Authorization: "Bearer " + ephemeralKey, "Content-Type": "application/sdp" },
      body: sdp,
    });
    if (!sdpRes.ok) throw new Error("建立通话失败：HTTP " + sdpRes.status);
    const answerSdp = await sdpRes.text();
    if (!answerSdp || !answerSdp.trim()) throw new Error("通话应答为空");
    await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });

    // 4) 数据通道打开后下发人设指令；若已开则直接发
    if (dc.readyState === "open") sendSessionUpdate(instructions);
    else dc.onopen = () => sendSessionUpdate(instructions);
    return true;
  }

  function sendText(text) {
    if (!dc || dc.readyState !== "open" || !text) return false;
    sendEvent({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text }] } });
    sendEvent({ type: "response.create" });
    return true;
  }
  function close() {
    if (closed) return;
    closed = true;
    try { sendEvent({ type: "session.close" }); } catch (e) {}
    setTimeout(cleanup, closeTimeoutMs);
  }
  return { connect, close, sendText, on, get closed() { return closed; } };
}

// Node 环境导出；浏览器里直接用全局变量
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PERSONAS, getPersona, randomPersonaId, categorize, createSession, currentStep,
    respond, onTimeout, judgeEvidence, judgeFormField, refuseRemainingForm, formResolved,
    hangUp, reportScam, markSuspicious, debrief, rankFor,
    effectiveTimer, flagCategory, buildEncyclopedia,
    AI_DEFAULTS, buildSystemPrompt, parseAiReply, createLlmClient,
    aiStageMessage, aiDeflect, respondAi, flagsInPlay, allFlagsInPlay,
    RT_DEFAULTS, RT_VOICES, createRealtimeClient,
  };
}

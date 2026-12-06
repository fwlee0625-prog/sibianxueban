export type LessonId = 1 | 2 | 3 | 4 | 5;
export type LessonField = { key: string; label: string; placeholder: string };
export type LessonDefinition = {
  id: LessonId;
  title: string;
  shortTitle: string;
  subtitle: string;
  dimension: string;
  outcome: string;
  overview: string;
  task: string;
  fields: LessonField[];
  starter: string;
  deliverables: string[];
  concepts: string[];
  steps: [string, string, string];
};

export const lessons: LessonDefinition[] = [
  {
    id: 1,
    title: "信息检索的模型",
    shortTitle: "明确需求",
    subtitle: "先想清楚，再开始搜索",
    dimension: "问题解决",
    outcome: "信息需求分析卡",
    overview: "围绕“理性辨别网络信息”校园海报，把一个大任务拆成可以检索的小问题。",
    task: "学校准备开展网络文明宣传活动。请先明确海报想帮助七年级同学解决什么问题，再列出至少两个需要查找的小问题，并为每个小问题拟定检索词。",
    concepts: ["信息检索从需求开始：先确定要解决的问题，再寻找资料。","检索可以经历明确需求、选择工具、组织检索、评价结果和调整策略的过程。","关键词应表达需要查找的核心概念；问题越清楚，越容易判断结果是否有用。"],
    deliverables: ["一个面向同学的核心问题","至少两个可检索的子问题","每个子问题的初步检索词","修改后的需求分析及理由"],
    steps: ["独立写下海报要解决的问题","和学伴一起检查问题与检索词","完善需求分析卡并记录修改理由"],
    starter: "先不搜索：你希望同学看完这张海报后，能够解决什么具体问题？请写下你的初步想法。",
    fields: [
      { key: "initial", label: "我的初步想法", placeholder: "海报想帮助同学解决什么问题？先写下自己的想法。" },
      { key: "revised", label: "完善后的信息需求", placeholder: "写出核心问题、至少两个子问题及各自的检索词。" },
      { key: "reason", label: "我的修改依据", placeholder: "我调整了哪些问题或检索词？为什么这样调整？" },
      { key: "reflection", label: "本课反思", placeholder: "下次遇到一个大的检索任务，我会先做什么？" },
    ],
  },
  {
    id: 2,
    title: "搜索引擎与在线数据库",
    shortTitle: "选择工具",
    subtitle: "让信息需求决定工具选择",
    dimension: "决策",
    outcome: "检索工具选择表",
    overview: "用自己定的标准比较两种工具，再用一次实际检索检验选择。",
    task: "为上一课的小问题找资料。先写一条选工具的标准，用它比较搜索引擎和课堂能打开的专题库。选一种试搜，看看结果是否支持你的选择。",
    concepts: ["搜索引擎便于广泛查找网页，专题库按主题组织资料。","能否找到原始出处、内容是否合适、在教室能否打开，都可以成为选择标准。","每一条结果还需要核查来源。"],
    deliverables: ["与信息需求有关的选择标准","按同一标准比较两种工具的结果","自己的选择和一次真实试搜的证据"],
    steps: ["说清要找什么，定一条判断标准","按标准比较两种工具并作出选择","试搜一次，用具体结果说明是否调整"],
    starter: "想一想你要找的资料。对这次任务来说，选工具时你最看重什么？",
    fields: [
      { key: "initial", label: "我的需求与标准", placeholder: "我想查……。选工具时，我最看重……。" },
      { key: "revised", label: "比较与选择", placeholder: "按同一条标准比较搜索引擎和专题库，再写出自己的选择。" },
      { key: "reason", label: "试搜证据", placeholder: "记下一条实际找到的结果或遇到的困难。它怎样支持或改变你的选择？" },
      { key: "reflection", label: "本课反思", placeholder: "下次遇到类似任务，你会沿用或调整哪条标准？" },
    ],
  },
  {
    id: 3,
    title: "信息检索的方法",
    shortTitle: "优化检索",
    subtitle: "用搜索结果检验自己的方法",
    dimension: "问题解决 · 决策",
    outcome: "检索策略优化记录",
    overview: "从第一次检索发现问题，调整关键词或检索范围，再用结果比较判断改进是否有效。",
    task: "使用初步检索词完成一次搜索，记录结果的相关性与存在的问题。提出一种调整方案，再次检索，对比前后结果，并解释改进是否有效。",
    concepts: ["关键词过宽、表达含糊或缺少必要限定，都可能使结果偏离任务。","可尝试增加限定词、替换关键词、调整检索范围或更换工具；具体语法以工具实际支持为准。","评价改进要看结果是否更相关、依据是否更清楚，不能只看结果数量。"],
    deliverables: ["原始检索词与首次结果记录","检索问题及可能原因","调整后的检索词或策略","前后结果比较与判断依据"],
    steps: ["独立检索并记录首次结果","分析原因，选择一种改进策略","再次检索并比较改进效果"],
    starter: "请贴出你的原始检索词，并描述一条实际搜索结果：它哪里符合或不符合你的任务？",
    fields: [
      { key: "initial", label: "首次检索记录", placeholder: "原始检索词是什么？记下一条真实结果的标题、来源及发现的问题。" },
      { key: "revised", label: "优化后的检索记录", placeholder: "调整后的检索词或方法是什么？再次搜索后出现了什么变化？" },
      { key: "reason", label: "策略与效果依据", placeholder: "为什么采用这个调整？用前后结果说明它是否有效。" },
      { key: "reflection", label: "本课反思", placeholder: "这次检索让我发现，遇到……情况时可以尝试……。" },
    ],
  },
  {
    id: 4,
    title: "利用检索素材制作海报",
    shortTitle: "判断与创作",
    subtitle: "让可靠的资料变成清楚的表达",
    dimension: "批判性思维 · 创造性思维",
    outcome: "资料评价表与海报初稿",
    overview: "让结论有证据支撑，再为同一批读者比较两种表达办法。",
    task: "从两份可追溯的材料中挑出证据，写一句站得住的海报结论。为同学想两种表达办法，自己选一种做初稿。",
    concepts: ["资料要记录标题、发布者、日期和可追溯出处。","同一材料的转载不算独立证据。证据支持的对象、人数和时间会限定结论范围。","比较表达方式时，要说清同一批读者看完后应理解什么。"],
    deliverables: ["两份材料的出处及与观点相关的证据","核对后自己写出的海报结论","两种不同构想及选择理由","自行制作的海报初稿"],
    steps: ["对照观点和证据，自己写出结论","提出两种表达办法并比较","选择一种做初稿，记下选择或修改的理由"],
    starter: "先写一句你准备放上海报的说法。手头哪条材料最能支持它？",
    fields: [
      { key: "initial", label: "我的说法与依据", placeholder: "我想告诉同学……。支持这句话的材料是……。" },
      { key: "revised", label: "核对后的结论与证据", placeholder: "记下两份材料的出处和关键证据，用自己的话写出海报结论。" },
      { key: "ideaOne", label: "海报构想一", placeholder: "第一种表达办法是什么？读者会先看到什么？" },
      { key: "ideaTwo", label: "海报构想二", placeholder: "换一种表达办法，怎样让同学看懂同一件事？" },
      { key: "reason", label: "我的选择与理由", placeholder: "比较两种办法，写明选哪一种、为什么更适合读者，以及初稿的文件名或位置。" },
      { key: "reflection", label: "修改依据", placeholder: "你改了哪句话，哪条证据促使你这样改？如果保留原判断，也写明依据。" },
    ],
  },
  {
    id: 5,
    title: "单元综合实践",
    shortTitle: "评价与改进",
    subtitle: "说清楚为什么修改，改进了什么",
    dimension: "四维综合应用",
    outcome: "海报终稿与修改反思",
    overview: "依据共同标准评价初稿，决定修改顺序，完成作品并回顾自己的思考变化。",
    task: "从信息准确、证据与来源、读者理解和表达创意四方面独立检查初稿，选择最值得优先修改的两处。结合实际反馈完成修改，提交终稿及修改前后对照。",
    concepts: ["评价作品需要明确标准，并用作品中的具体内容支持判断。","修改先处理最影响准确性与理解的问题，再完善表达与呈现。","反思要说清原来的想法、出现的新证据、作出的调整，以及可以迁移的方法。"],
    deliverables: ["初稿自评与同伴反馈摘要","两处优先修改及选择理由","海报终稿与修改前后对照","个人学习反思"],
    steps: ["独立检查初稿并标出问题","决定修改重点并完成海报","对照前后变化，提交个人反思"],
    starter: "请先独立检查海报：你认为最值得优先修改的一处是什么？用作品中的具体内容说明。",
    fields: [
      { key: "initial", label: "初稿评价与修改想法", placeholder: "按准确、证据、理解和创意检查初稿，写出问题及自己的初步修改想法。" },
      { key: "revised", label: "终稿与修改前后对照", placeholder: "记录两处主要修改：原来怎样、现在怎样，以及终稿保存位置或文件名。" },
      { key: "reason", label: "修改决策与依据", placeholder: "为什么优先改这两处？使用了哪些资料证据、评价标准或实际反馈？" },
      { key: "reflection", label: "单元学习反思", placeholder: "我改变过的一个想法是……，原因是……。下次我会运用……方法。" },
    ],
  },
];

/** 把 URL 中的课时号解析成固定五课之一，非法值返回 null，由路由层退回首页。 */
export const parseLessonId = (raw: string | undefined): LessonId | null => {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > lessons.length) return null;
  return value as LessonId;
};

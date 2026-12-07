import type { ActiveLessonId, LessonId } from "../../../../packages/api-contracts/index.js";
export type LessonField = { key: string; label: string; placeholder: string };
export type LessonDefinition = {
  id: ActiveLessonId;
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
    shortTitle: "想清楚要查什么",
    subtitle: "先想清楚要查什么，再动手搜",
    dimension: "问题解决",
    outcome: "我要查什么",
    overview: "这四节课，你会做一张海报，帮助同学判断网上的消息能不能信。",
    task: "想一想：同学看到网上的消息时，常在哪件事上拿不准？写下你想用海报帮他们解决的一个问题。把它拆成至少两个能查到资料的小问题，再给每个小问题写一组关键词。",
    concepts: [
      "信息检索就是有目的地查资料。先想清楚要找什么，再选工具、试着搜，看看结果有没有用。找不到想要的，就换个搜法。",
      "大问题可以拆开来查。比如想知道“明天适合户外活动吗”，可以分开查“明天气温多少”和“明天会不会下雨”。",
      "关键词是你输入搜索框的词。比如想知道本市明天会不会下雨，可以输入城市名和“明天”“下雨”。",
    ],
    deliverables: ["海报想帮同学解决的一个问题", "至少两个能查到资料的小问题", "每个小问题的一组关键词", "改过的查找计划和修改理由"],
    steps: ["自己写下海报想解决的问题", "和学伴聊聊小问题和关键词", "写好查找计划，说说为什么这样改"],
    starter: "先想想你身边的同学。他们看完海报后，应该能解决哪个和网上消息有关的问题？",
    fields: [
      { key: "initial", label: "我的初步想法", placeholder: "我想用海报帮同学解决这个问题：……" },
      { key: "revised", label: "我要查什么", placeholder: "写下海报要解决的问题。再列出至少两个小问题，每个小问题后面写一组关键词。" },
      { key: "reason", label: "我为什么这样改", placeholder: "我改了哪个小问题或哪组关键词？这样改有什么好处？" },
      { key: "reflection", label: "下次我会怎么做", placeholder: "下次碰到一个很大的问题，我可以先……" },
    ],
  },
  {
    id: 2,
    title: "搜索引擎与在线数据库",
    shortTitle: "挑个合适的工具",
    subtitle: "先想要找什么，再挑工具试一试",
    dimension: "决策",
    outcome: "我选的查找工具",
    overview: "上一课列了要查的小问题。这一课选一个来查，看看哪个工具更合适。",
    task: "选上一课的一个小问题。先想清楚你挑工具时最看重什么，再按同一个要求比较搜索引擎和老师提供的在线数据库（按主题整理的网上资料库）。选一个实际搜一次，用搜到的结果或遇到的困难说明你会不会换工具。",
    concepts: [
      "搜索引擎能帮你从许多网站找网页。在线数据库把一类资料集中起来，方便查找。比如，图书馆的网上书目可以用来查某本书。",
      "挑工具时，可以看它能不能找到最早发布资料的人或机构、内容是否对题，或者课堂上能不能打开。",
      "用哪个工具搜都要看资料是谁发的。搜索结果排在前面，也要点开看看出处。",
    ],
    deliverables: ["我想找什么、挑工具时最看重什么", "用同一个要求比较两种工具", "我选的工具、实际试搜的结果或困难"],
    steps: ["写下要找什么，挑工具时看什么", "用同一个要求比较两种工具", "用选好的工具试搜，说说要不要换"],
    starter: "从上一课的小问题里选一个。为了找到你要的资料，你挑工具时最看重什么？",
    fields: [
      { key: "initial", label: "我想找什么，挑工具时看什么", placeholder: "我想查……。对我来说，挑工具时最重要的是……。" },
      { key: "revised", label: "我怎么比，选哪个", placeholder: "按你最看重的要求，分别说说两种工具合不合适。你会选哪个？" },
      { key: "reason", label: "试搜后我怎么想", placeholder: "写一条搜到的结果，或者写清遇到的困难。你还会选这个工具吗？为什么？" },
      { key: "reflection", label: "下次我会怎么选", placeholder: "下次查类似资料，你还会用同一个要求挑工具吗？为什么？" },
    ],
  },
  {
    id: 3,
    title: "信息检索的方法",
    shortTitle: "换个搜法",
    subtitle: "用两次结果看看哪种搜法更合适",
    dimension: "问题解决 · 决策",
    outcome: "两次搜索的对比",
    overview: "搜到的内容不对题时，先看看问题出在哪儿，再换个搜法试一次。",
    task: "先用原来的关键词搜一次，记下一条结果，看看它有没有回答你的问题。想一想哪里可以改，换个搜法再搜一次。比比两次结果，说明改法有没有帮到你。",
    concepts: [
      "关键词太宽时，常会搜出一堆用不上的内容。比如要查自行车轮胎怎么补，只搜“自行车”，可能会看到卖车的网页。",
      "可以加上更具体的词，换个说法，或只查某段时间的结果。不同工具提供的选项可能不同。",
      "比较两次结果时，看看哪一次更能回答你的问题，哪一条更容易查到是谁发布的。",
    ],
    deliverables: ["第一次用的关键词和一条实际结果", "第一次哪里不理想，可能是为什么", "第二次用的关键词或搜法，以及一条实际结果", "两次结果的区别，以及哪次更有用"],
    steps: ["先自己搜一次，记下一条结果", "找一找原因，选一种新搜法", "再搜一次，比较两次结果"],
    starter: "你第一次在搜索框里输入了什么？挑一条搜到的结果，说说它能不能帮你回答小问题。",
    fields: [
      { key: "initial", label: "我第一次怎么搜", placeholder: "写下第一次用的关键词，再记一条结果的标题、出处，以及它哪里有用或用不上。" },
      { key: "revised", label: "我第二次怎么搜", placeholder: "你换了哪些词，或换了什么搜法？再记下一条实际搜到的结果。" },
      { key: "reason", label: "这样搜有没有更好", placeholder: "为什么要换搜法？用这两条结果说明，哪个更能回答你的问题。" },
      { key: "reflection", label: "下次搜不到时我会怎么做", placeholder: "下次遇到……时，我会试着……" },
    ],
  },
  {
    id: 4,
    title: "制作和改进校园海报",
    shortTitle: "做海报，改海报",
    subtitle: "用资料把话说清楚，再根据同学的意见改一改",
    dimension: "批判性思维 · 创造性思维",
    outcome: "海报初稿、终稿和修改记录",
    overview: "用前三课找到的资料做海报。先核对你想说的话，再选一种讲法做初稿，最后修改两处最重要的问题。",
    task: "从两份能查到出处的资料里找证据，用自己的话写一句海报上的结论。想两种讲法，选一种做初稿。先自己检查，再听一条同学的意见，选出最该先改的两处。交终稿时，写清改了什么、为什么。",
    concepts: [
      "出处就是资料从哪里来。记下标题、谁发布的、什么时候发布的，以及能找到原文的链接或位置。",
      "证据是资料里能支持你说法的那一部分。一份只问了一个班的调查，可以用来说明这个班的情况。两个网页转发同一份调查，仍然只有一份调查作证。",
      "两种讲法可以用不同的方式告诉同学同一件事。比如，一种让同学按图一步步操作，另一种用小故事让同学看到做错会怎样。",
      "检查初稿时，看内容说得对不对、证据和出处找不找得到、同学看不看得懂、讲法有没有新意。先改最容易让人误解的地方。",
    ],
    deliverables: [
      "两份资料的出处和能支持你说法的内容",
      "两种讲法、选择理由和海报初稿",
      "自查时发现的问题和同学给的意见",
      "海报终稿、两处修改前后的对比和本单元学到的办法",
    ],
    steps: ["自己写下海报想告诉同学的话", "核对资料，比较两种讲法", "做初稿，听意见，改好后提交"],
    starter: "你最想在海报上告诉同学什么？先写一句话，再找出手头一条能支持它的资料。",
    fields: [
      { key: "initial", label: "我想告诉同学什么", placeholder: "我想告诉同学……。我手头能支持这句话的一条资料是……。" },
      { key: "revised", label: "资料能说明什么", placeholder: "记下两份资料的出处和有用的内容。再用自己的话写一句放在海报上的结论。" },
      { key: "reflection", label: "资料怎样影响了我的说法", placeholder: "哪部分资料让你改了哪句话？如果保留原来的说法，也写清资料怎样支持它。" },
      { key: "ideaOne", label: "海报做法一", placeholder: "你会怎么讲这件事？同学第一眼会看到什么？" },
      { key: "ideaTwo", label: "海报做法二", placeholder: "换一种讲法，让同学看懂同一件事。你会怎么做？" },
      { key: "reason", label: "我选哪种做法", placeholder: "哪种讲法更容易让同学看懂？为什么？写下初稿的文件名、保存位置或作品链接。" },
      { key: "feedback", label: "初稿里有哪些地方要改", placeholder: "检查内容、证据和出处、同学能不能看懂、讲法有没有新意。记下你发现的问题和同学给的一条意见。" },
      { key: "improvements", label: "我先改了哪两处", placeholder: "写清两处改前和改后的样子。参考资料和同学的意见，说说为什么先改这两处。" },
      { key: "finalPoster", label: "我的海报终稿", placeholder: "写下改好后的文件名、保存位置或作品链接。" },
      { key: "unitReflection", label: "我学到的办法", placeholder: "我原来以为……，后来因为……改变了想法。下次我还可以用……这个办法。" },
    ],
  },
];

export const archivedLesson = {
  id: 5,
  title: "单元综合实践（旧版第 5 课）",
  fields: [
    { key: "initial", label: "我检查初稿时发现了什么" },
    { key: "revised", label: "海报改前和改后" },
    { key: "reason", label: "为什么先改这两处" },
    { key: "reflection", label: "我学到的办法" },
  ],
} as const;

export const getLessonTitle = (id: LessonId) => id === archivedLesson.id ? archivedLesson.title : lessons[id - 1].title;

/** 历史课时只在学习记录中回看。 */
export const parseLessonId = (raw: string | undefined): ActiveLessonId | null => {
  const value = Number(raw);
  return lessons.find(lesson => lesson.id === value)?.id ?? null;
};

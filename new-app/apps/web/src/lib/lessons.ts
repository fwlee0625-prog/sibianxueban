export type LessonField = { key: string; label: string; placeholder: string };
export type LessonDefinition = {
  id: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  dimension: string;
  outcome: string;
  overview: string;
  task: string;
  fields: LessonField[];
};

const field = (key: string, label: string, placeholder: string): LessonField => ({ key, label, placeholder });

export const lessons: LessonDefinition[] = [
  { id: 1, title: "信息检索的模型", subtitle: "让模糊的问题变成可检索的需求", dimension: "问题解决", outcome: "信息需求分析卡", overview: "从真实问题出发，拆解信息需求并形成检索词。", task: "围绕校园科普海报，明确要帮助同学解决的问题，拆成可检索的小问题。", fields: [field("initial","我的初步想法","我想帮助同学了解……"),field("revised","完善后的信息需求","核心问题、子问题和检索词……"),field("reason","我的修改依据","我为什么调整问题或检索词……"),field("reflection","本课反思","下次我会怎样分析信息需求……")] },
  { id: 2, title: "搜索引擎与在线数据库", subtitle: "让信息需求决定工具选择", dimension: "决策", outcome: "检索工具选择表", overview: "用自己制定的标准比较两种工具，再通过实际检索验证选择。", task: "比较搜索引擎与专题数据库，并使用真实检索结果验证选择。", fields: [field("initial","我的需求与标准","我想查……，最看重……"),field("revised","比较与选择","按同一标准比较两种工具……"),field("reason","试搜证据","记录实际结果及其如何支持或改变选择……"),field("reflection","本课反思","下次遇到类似任务，我会……")] },
  { id: 3, title: "信息检索的方法", subtitle: "用证据验证并优化检索策略", dimension: "问题解决 · 决策", outcome: "检索策略优化记录", overview: "比较首次检索与调整后的结果，找到策略改进依据。", task: "完成首次检索，分析偏离原因，调整关键词或检索范围并再次检索。", fields: [field("initial","首次检索记录","首次检索词与结果……"),field("revised","优化后的检索记录","调整后的检索词与结果……"),field("reason","策略与效果依据","为什么调整，结果发生什么变化……"),field("reflection","本课反思","我学会了哪些检索方法……")] },
  { id: 4, title: "利用检索素材制作海报", subtitle: "让可靠资料变成清楚的表达", dimension: "批判性思维 · 创造性思维", outcome: "资料评价表与海报初稿", overview: "核查资料证据，形成结论，比较两种表达构想。", task: "使用两份可追溯材料支持结论，提出两种不同海报构想并制作初稿。", fields: [field("initial","我的说法与依据","我想告诉同学……，依据是……"),field("revised","核对后的结论与证据","两份材料出处、关键证据和结论……"),field("ideaOne","海报构想一","第一种表达办法……"),field("ideaTwo","海报构想二","第二种不同表达办法……"),field("reason","我的选择与理由","选择哪一种，为什么适合读者，初稿位置……"),field("reflection","修改依据","哪条证据促使我修改或保留判断……")] },
  { id: 5, title: "单元综合实践", subtitle: "评价与改进，完成最终作品", dimension: "综合应用", outcome: "海报终稿与修改反思", overview: "评价初稿，确定优先修改项，完成终稿并总结学习。", task: "检查海报初稿，确定两处优先修改内容，完成终稿并反思。", fields: [field("initial","初稿评价与修改想法","我认为初稿……，最需要修改……"),field("revised","终稿与修改前后对照","两处主要修改和终稿位置……"),field("reason","修改决策与依据","修改顺序和理由……"),field("reflection","单元学习反思","五课学习中我最大的收获……")] },
];

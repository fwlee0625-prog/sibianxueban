const field = (key, label, placeholder) => ({ key, label, placeholder, multiline: true });

export const decisionLesson = {
  id: 2, title: '搜索引擎与在线数据库', shortTitle: '选择工具', subtitle: '让信息需求决定工具选择',
  dimension: '决策', outcome: '检索工具选择表',
  overview: '用自己定的标准比较两种工具，再用一次实际检索检验选择。',
  task: '为上一课的小问题找资料。先写一条选工具的标准，用它比较搜索引擎和课堂能打开的专题库。选一种试搜，看看结果是否支持你的选择。',
  concepts: ['搜索引擎便于广泛查找网页，专题库按主题组织资料。', '能否找到原始出处、内容是否合适、在教室能否打开，都可以成为选择标准。', '每一条结果还需要核查来源。'],
  deliverables: ['与信息需求有关的选择标准', '按同一标准比较两种工具的结果', '自己的选择和一次真实试搜的证据'],
  steps: ['说清要找什么，定一条判断标准', '按标准比较两种工具并作出选择', '试搜一次，用具体结果说明是否调整'],
  starter: '想一想你要找的资料。对这次任务来说，选工具时你最看重什么？',
  questions: ['什么样的结果才对你这次查找有用？', '按你定的标准，两种工具各表现怎样？', '比较过后，你想先试哪一种？', '哪条实际搜索结果让你保留或改变了选择？'],
  fields: [
    field('initial', '我的需求与标准', '我想查……。选工具时，我最看重……。'),
    field('revised', '比较与选择', '按同一条标准比较搜索引擎和专题库，再写出自己的选择。'),
    field('reason', '试搜证据', '记下一条实际找到的结果或遇到的困难。它怎样支持或改变你的选择？'),
    field('reflection', '本课反思', '下次遇到类似任务，你会沿用或调整哪条标准？')
  ]
};

export const posterLesson = {
  id: 4, title: '利用检索素材制作海报', shortTitle: '判断与创作', subtitle: '让可靠的资料变成清楚的表达',
  dimension: '批判性思维 · 创造性思维', outcome: '资料评价表与海报初稿',
  overview: '让结论有证据支撑，再为同一批读者比较两种表达办法。',
  task: '从两份可追溯的材料中挑出证据，写一句站得住的海报结论。为同学想两种表达办法，自己选一种做初稿。',
  concepts: ['资料要记录标题、发布者、日期和可追溯出处。', '同一材料的转载不算独立证据。证据支持的对象、人数和时间会限定结论范围。', '比较表达方式时，要说清同一批读者看完后应理解什么。'],
  deliverables: ['两份材料的出处及与观点相关的证据', '核对后自己写出的海报结论', '两种不同构想及选择理由', '自行制作的海报初稿'],
  steps: ['对照观点和证据，自己写出结论', '提出两种表达办法并比较', '选择一种做初稿，记下选择或修改的理由'],
  starter: '先写一句你准备放上海报的说法。手头哪条材料最能支持它？',
  questions: ['你用哪条具体证据支持这个判断？', '这份证据能说明哪些人或哪些情况？', '用另一种办法，你还能怎样让同学看懂同一件事？', '两种办法各适合让人看懂什么，你准备怎么选？'],
  fields: [
    field('initial', '我的说法与依据', '我想告诉同学……。支持这句话的材料是……。'),
    field('revised', '核对后的结论与证据', '记下两份材料的出处和关键证据，用自己的话写出海报结论。'),
    field('ideaOne', '海报构想一', '第一种表达办法是什么？读者会先看到什么？'),
    field('ideaTwo', '海报构想二', '换一种表达办法，怎样让同学看懂同一件事？'),
    field('reason', '我的选择与理由', '比较两种办法，写明选哪一种、为什么更适合读者，以及初稿的文件名或位置。'),
    field('reflection', '修改依据', '你改了哪句话，哪条证据促使你这样改？如果保留原判断，也写明依据。')
  ]
};

export function missingPosterIdea(fields) {
  const first = (fields.ideaOne || '').trim();
  const second = (fields.ideaTwo || '').trim();
  if (!first) return { key: 'ideaOne', message: '先在“海报构想一”写下自己的第一种表达办法。' };
  if (!second) return { key: 'ideaTwo', message: '已经有第一种构想了。再想一种不同的表达办法，填在“海报构想二”。' };
  const normalize = text => text.normalize('NFKC').replace(/\s+/gu, '').toLowerCase();
  if (normalize(first) === normalize(second)) return { key: 'ideaTwo', message: '两栏写的是同一句话。换一种表达办法，或写清第二种办法和第一种的区别。' };
  return null;
}

export function posterIdeaSummary(record) {
  if (record.lessonId !== 4) return [];
  return ['ideaOne', 'ideaTwo'].flatMap((key, index) => {
    const idea = record.fields[key]?.trim();
    return idea ? ['构想' + (index + 1) + '：' + idea.slice(0, 160)] : [];
  });
}

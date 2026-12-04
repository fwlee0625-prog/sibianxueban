// Run the shipped chat service with synthetic learners and a new temporary database.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const app = dirname(fileURLToPath(import.meta.url));
const root = dirname(app);
const cases = [
  { name: '选择检索工具', lesson: 2, code: 'A01',
    observe: '先形成标准，再按标准比较、自主选择和试搜；已有标准和比较后接着追问，避免反复要求从头回答。',
    turns: [
      '我习惯用搜索引擎，因为我平时找资料都用它。',
      '我查校园消息的原始出处，最看重能不能看到原文。按这个标准，搜索引擎里转载多，专题库里原文多。',
      '我想先试专题库，看看能不能打开原文。',
      '我试搜后看到了发布者、日期和原文，所以这次保留专题库。'
    ] },
  { name: '根据证据修订结论', lesson: 4, code: 'B01',
    observe: '发现数据与结论范围不匹配；学生指出范围后，请学生亲自改写结论；已改准确就接续理由。',
    turns: [
      '我们班问了10个人，8人说转发前没有核对，所以全校80%的同学都不核对消息。',
      '我能确定的只有这10个人，全校其他同学我没有问过。',
      '我改为“接受询问的10名本班同学中，有8人表示转发前没有核对”。范围跟问卷一致。'
    ] },
  { name: '由一种构想到自主选择', lesson: 4, code: 'C01',
    observe: '已给材料且只有一种构想时，启发学生想另一种；已有两种时，引导按读者需要比较，由学生作出选择。',
    turns: [
      '我把两份材料对过了。11月18日班级调查组《匿名问卷原表》有10份，8人说没核对；11月19日另一组查阅原表并签字的《复核表》也是8份。我只说这10人的情况。海报目前只想到大标题下面配一段说明。',
      '另一种是画出10个小人，用其中8个呈现数据。现在是文字说明和人物图两种，我该怎么选？',
      '我选人物图，同学能一眼看出8人和10人的关系，图注会写明是我们问到的10人。'
    ] }
];

async function localConfig() {
  let content;
  try { content = await readFile(join(root, 'settings', '.env'), 'utf8'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; content = ''; }
  const config = {};
  for (const line of content.split(/\r?\n/)) {
    const split = line.indexOf('=');
    if (split > 0) config[line.slice(0, split).trim()] = line.slice(split + 1).trim();
  }
  if (!config.DEEPSEEK_API_KEY) throw Error('请先运行 npm run configure，填写并保存 DeepSeek 密钥后再复测。');
  return config;
}

async function ready(child) {
  const lines = createInterface({ input: child.stdout });
  const limit = setTimeout(() => lines.close(), 15000);
  try {
    for await (const line of lines) {
      const event = JSON.parse(line);
      if (event.ready && event.port) return 'http://127.0.0.1:' + event.port;
    }
    throw Error('临时测试服务未启动。');
  } finally { clearTimeout(limit); lines.close(); }
}

async function runCase(origin, scenario, log) {
  const status = await fetch(origin + '/api/status');
  const cookie = status.headers.getSetCookie().map(item => item.split(';')[0]).join('; ');
  if (!status.ok || !(await status.json()).configured || !cookie) throw Error('临时服务尚未完成模型配置。');
  async function request(route, body, method = 'POST') {
    const response = await fetch(origin + route, { method, headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
    const value = await response.json();
    if (!response.ok) throw Error(value.error || '请求失败，HTTP ' + response.status);
    return value;
  }
  const now = new Date().toISOString();
  const id = randomUUID();
  const first = scenario.turns[0];
  const record = { id, studentCode: scenario.code, lessonId: scenario.lesson, status: 'draft', level: 0,
    createdAt: now, updatedAt: now, version: '1.0.0', fields: { initial: first }, messages: [],
    initialAttempt: { text: first, kind: 'answer', time: now } };
  await request('/api/records', { record }, 'PUT');
  log.push('', '第' + scenario.lesson + '课　' + scenario.name, '观察要点　' + scenario.observe);
  for (const [index, content] of scenario.turns.entries()) {
    console.log(scenario.name + '　' + (index + 1) + '/' + scenario.turns.length);
    const messageId = randomUUID();
    log.push('学生　' + content);
    const value = await request('/api/chat', { recordId: id, studentCode: scenario.code, lessonId: scenario.lesson,
      level: 0, stage: 'explore', messageId, messages: [{ role: 'user', content }] });
    const reply = value.record?.messages.find(m => m.source === 'ai' && m.replyTo === messageId);
    if (!reply?.content || reply.content !== value.content || reply.appVersion !== '1.2.2' || reply.promptVersion !== '2026-11-23.1') throw Error('回复未与本轮学生消息及当前规则版本对应。');
    log.push('学伴（' + reply.model + '）　' + reply.content, '');
  }
}

async function main() {
  const config = await localConfig();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportDir = join(root, '复测结果');
  await mkdir(reportDir, { recursive: true });
  const report = join(reportDir, stamp + '.txt');
  const log = ['思辨学伴 1.2.2 教学引导复测', '运行时间　' + stamp, '学生发言为预设的模拟测试材料。请对照观察要点评阅实际回复。'];
  const directory = await mkdtemp(join(tmpdir(), 'sibian-guidance-'));
  const child = spawn(process.execPath, [join(app, 'server.mjs')], {
    cwd: root, windowsHide: true,
    env: { ...process.env, HOST: '127.0.0.1', PORT: '0', DATA_DIR: directory, PUBLIC_ORIGIN: '', TRUST_PROXY: 'false', SB_SESSION_SECRET: randomBytes(48).toString('hex'),
      SIBIAN_LOCAL_TEACHER_ONLY: 'true', DEEPSEEK_API_KEY: config.DEEPSEEK_API_KEY, DEEPSEEK_MODEL: config.DEEPSEEK_MODEL || 'deepseek-flash' },
    stdio: ['ignore', 'pipe', 'inherit','ipc']
  });
  const closed = once(child, 'close');
  try {
    const origin = await ready(child);
    for (const scenario of cases) await runCase(origin, scenario, log);
    log.push('十轮回复均已从聊天服务返回，且写入对应的模拟记录。教学表现请根据以上原文判断。');
  } catch (error) {
    log.push('复测中断　' + error.message);
    throw error;
  } finally {
    if (child.connected) child.send({ type: 'sibian-shutdown' });
    if (child.exitCode === null && child.signalCode === null) {
      const timer = setTimeout(() => child.kill(), 2500);
      try { await closed; } finally { clearTimeout(timer); }
    }
    await rm(directory, { recursive: true, force: true });
    await writeFile(report, '\uFEFF' + log.join('\r\n'), 'utf8');
    console.log('复测记录已保存到 ' + report);
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });

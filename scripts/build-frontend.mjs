import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = join(root, 'app/frontend');
const publicDir = join(root, 'app/public');
const outputDir = process.argv[2] ? resolve(process.argv[2]) : publicDir;
const outputAssets = join(outputDir, 'assets');
const sharedGuidance = 'lesson-guidance-1.2.2.mjs';
const builtModules = new Map();
const contentHash = (code) => createHash('sha256').update(code).digest('hex').slice(0, 10);

async function buildModule(relativePath, ancestors = []) {
  if (ancestors.includes(relativePath)) {
    throw new Error('Frontend import cycle: ' + [...ancestors, relativePath].join(' → '));
  }
  if (builtModules.has(relativePath)) return builtModules.get(relativePath);

  const source = (await readFile(join(sourceDir, relativePath), 'utf8')).replaceAll('\r\n', '\n');
  let code = '';
  let offset = 0;
  const imports = /^(import(?:\s+[\w{},\s]+\s+from)?\s+)(['"])(\.\/[\w./-]+\.mjs)\2;$/gm;
  const declarations = [...source.matchAll(imports)];
  if (declarations.length !== [...source.matchAll(/^import\b/gm)].length) {
    throw new Error('Expected static relative ESM imports in ' + relativePath);
  }
  for (const match of declarations) {
    const dependency = join(dirname(relativePath), match[3]);
    const asset = dependency === sharedGuidance
      ? sharedGuidance
      : await buildModule(dependency, [...ancestors, relativePath]);
    code += source.slice(offset, match.index) + match[1] + '"' + './' + asset + '";';
    offset = match.index + match[0].length;
  }
  code += source.slice(offset);

  const stem = relativePath === 'main.mjs' ? 'index' : basename(relativePath, '.mjs');
  const hash = contentHash(code);
  const filename = stem + '-' + hash + (stem === 'index' ? '.js' : '.mjs');
  await writeFile(join(outputAssets, filename), code);
  builtModules.set(relativePath, filename);
  return filename;
}

const html = await readFile(join(sourceDir, 'index.html'), 'utf8');
for (const marker of ['{{entry}}', '{{stylesheet}}']) {
  if (html.split(marker).length !== 2) throw new Error('Expected one HTML template placeholder: ' + marker);
}

await mkdir(outputAssets, { recursive: true });
const entry = await buildModule('main.mjs');
const stylesheet = await readFile(join(sourceDir, 'styles.css'), 'utf8');
const stylesheetName = 'site-' + contentHash(stylesheet) + '.css';
await writeFile(join(outputAssets, stylesheetName), stylesheet);
if (outputDir !== publicDir) {
  const unchangedAssets = ['favicon.svg', 'assets/' + sharedGuidance];
  await Promise.all(unchangedAssets.map(async (path) => {
    await writeFile(join(outputDir, path), await readFile(join(publicDir, path)));
  }));
}
await writeFile(
  join(outputDir, 'index.html'),
  html.replace('{{entry}}', entry).replace('{{stylesheet}}', stylesheetName),
);
console.log(entry);

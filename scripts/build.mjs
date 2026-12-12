import { mkdir, readFile, writeFile } from 'node:fs/promises';

const source = new URL('../src/', import.meta.url);
const dist = new URL('../dist/', import.meta.url);
const name = 'better-mobile-table';
const check = process.argv.includes('--check');
const script = await readFile(new URL(name + '.js', source), 'utf8');
const exportsBlock = 'export default BetterMobileTable;\nexport { BetterMobileTable };';
const moduleText = script.replaceAll('\r\n', '\n').trimEnd();
if (!moduleText.endsWith(exportsBlock)) {
  throw new Error('Review the bundle entry point before changing public exports.');
}
const body = moduleText.slice(0, -exportsBlock.length);
const iife = `(function (global) {
'use strict';
${body}global.BetterMobileTable = BetterMobileTable;
})(globalThis);
`;

const outputs = {
  'esm.js': script,
  'iife.js': iife,
  'css': await readFile(new URL(name + '.css', source), 'utf8'),
  'esm.d.ts': await readFile(new URL(name + '.d.ts', source), 'utf8'),
};

if (!check) await mkdir(dist, { recursive: true });
for (const [suffix, content] of Object.entries(outputs)) {
  const file = name + '.' + suffix;
  const path = new URL(file, dist);
  if (check) {
    const current = await readFile(path, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (current !== content) throw new Error(`dist/${file} is missing or outdated. Run npm run build.`);
  } else {
    await writeFile(path, content);
  }
}
console.log(`${check ? 'Verified' : 'Built'} the ES module, browser script, stylesheet and types in dist/`);

// Kiểm tra quy tắc phụ thuộc: pages → services → domain / gateways / store.
// Tầng giao diện (pages, components, context) không được import thẳng
// gateways, store, domain hoặc data – phải đi qua services.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('../src/', import.meta.url).pathname;
const uiDirs = ['pages', 'components', 'context'];
const forbidden = /from\s+['"](?:\.\.?\/)+(?:\.\.\/)*(gateways|store|domain|data)\//;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const violations = [];
for (const d of uiDirs) {
  for (const file of walk(join(root, d))) {
    if (!/\.(jsx?|mjs)$/.test(file)) continue;
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        const m = line.match(forbidden);
        if (m) violations.push(`${relative(root, file)}:${i + 1} → import tầng "${m[1]}"`);
      });
  }
}

if (violations.length) {
  console.error('Vi phạm quy tắc phụ thuộc:\n' + violations.join('\n'));
  process.exit(1);
}
console.log('Quy tắc phụ thuộc: OK (pages/components/context chỉ gọi services).');

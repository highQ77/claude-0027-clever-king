// 打包成單一 index.html（離線可直接雙擊開啟）：npm run build
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const opt = { bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', logLevel: 'warning' };
const worker = { name: 'worker', setup(b) {
  b.onResolve({ filter: /^worker:/ }, (a) => ({ path: new URL('./src/' + a.path.slice(9), import.meta.url).pathname, namespace: 'worker' }));
  b.onLoad({ filter: /.*/, namespace: 'worker' }, async (a) => ({ contents: (await build({ ...opt, entryPoints: [decodeURIComponent(a.path)] })).outputFiles[0].text, loader: 'text' }));
} };
const js = (await build({ ...opt, entryPoints: ['src/main.js'], plugins: [worker] })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const font = readFileSync('assets/lubri-subset.woff2').toString('base64');
const css = `@font-face{font-family:Lubri;src:url(data:font/woff2;base64,${font}) format("woff2");font-display:block}\n` + readFileSync('src/style.css', 'utf8');
const html = readFileSync('src/template.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
writeFileSync('index.html', html); console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');

// 사용법: node build.js  →  dist/snowfight.exe 생성
const fs = require('fs'), { execSync } = require('child_process');
const esbuild = require('esbuild');
fs.mkdirSync('dist', { recursive: true });
const html = fs.readFileSync('public/index.html', 'utf8');
esbuild.buildSync({
  entryPoints: ['server.js'], bundle: true, platform: 'node', format: 'cjs',
  outfile: 'dist/bundle.js', define: { EMBED_HTML: JSON.stringify(html) },
});
fs.writeFileSync('dist/sea-config.json', JSON.stringify({ main: 'dist/bundle.js', output: process.env.OUT || 'dist/snowfight.exe', disableExperimentalSEAWarning: true }));
execSync('node --build-sea dist/sea-config.json', { stdio: 'inherit' });
console.log('완료:', process.env.OUT || 'dist/snowfight.exe');

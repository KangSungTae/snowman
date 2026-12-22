// 사용법: node build-web.js  →  docs/index.html (GitHub Pages용 혼자 하기 단일 파일)
const fs = require('fs');
const html = require('./inline-html')({ soloOnly: true });
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/index.html', html);
console.log('완료: docs/index.html', (html.length / 1024).toFixed(1) + 'KB');

// public/index.html의 <script src="game-*.js">를 내용으로 바꿔 끼운 HTML 한 덩어리를 만든다 (exe·웹 배포 공용)
const fs = require('fs'), path = require('path');
module.exports = function inlineHtml({ soloOnly = false } = {}) {
  let html = fs.readFileSync(path.join(__dirname, 'public/index.html'), 'utf8');
  for (const f of ['game-data.js', 'game-core.js']) {
    const tag = `<script src="${f}"></script>`;
    if (!html.includes(tag)) throw new Error('index.html에 ' + tag + ' 가 없음');
    const code = fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/<\/script/gi, '<\\/script');
    html = html.replace(tag, () => `<script>\n${code}\n</script>`);
  }
  if (soloOnly) html = html.replace('<script>', '<script>window.SOLO_ONLY = true;</script>\n<script>');
  return html;
};

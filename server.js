// 같이 하기(LAN) 서버. 규칙은 game-core.js에 있고, 여기서는 연결·전송만 맡는다.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');
const { WEAPONS, STAGES } = require('./game-data');
const { createGame } = require('./game-core');

const PORT = process.env.PORT || 3000;

// ---- 정적 파일 서버 ----
const EMBED = typeof EMBED_HTML !== 'undefined' ? EMBED_HTML : null; // exe 빌드 시 index.html(스크립트 포함)이 들어감
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const SHARED = { '/game-core.js': 'game-core.js', '/game-data.js': 'game-data.js' }; // 브라우저 혼자 하기에도 쓰는 파일
const server = http.createServer((req, res) => {
  let p = req.url.split('?')[0];
  if (p === '/') p = '/index.html';
  if (EMBED) { if (p !== '/index.html') { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME['.html'] }); return res.end(EMBED); }
  const file = SHARED[p] ? path.join(__dirname, SHARED[p]) : path.join(__dirname, 'public', path.normalize(p));
  if (!SHARED[p] && !file.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

// ---- 게임 ----
const wss = new WebSocketServer({ server });
const sockets = new Map(); // id -> ws
const game = createGame({
  WEAPONS, STAGES,
  send: (id, obj) => { const ws = sockets.get(id); if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); },
  broadcast: obj => { const s = JSON.stringify(obj); for (const c of wss.clients) if (c.readyState === 1) c.send(s); },
});

wss.on('connection', ws => {
  const id = game.allocId();
  let joined = false;
  sockets.set(id, ws);
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join' && !joined) { joined = true; game.join(id, m.name); }
    else if (joined) game.handle(id, m);
  });
  ws.on('close', () => { sockets.delete(id); game.leave(id); });
});

let last = Date.now(), tick = 0;
setInterval(() => {
  const now = Date.now(), dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.step(dt);
  if (++tick % 2) return; // 30Hz 전송
  const snap = JSON.stringify(game.snapshot());
  for (const c of wss.clients) if (c.readyState === 1) c.send(snap);
}, 1000 / 60);

server.on('error', e => { console.error('서버 오류:', e.message); setTimeout(() => process.exit(1), 15000); });
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n⛄ 눈싸움 서버 시작!  (포트 ${PORT})`);
  console.log(`  이 PC:      http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces()))
    for (const i of list) if (i.family === 'IPv4' && !i.internal) console.log(`  같은 네트워크: http://${i.address}:${PORT}`);
  console.log('');
});

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');
const { WEAPONS, STAGES } = require('./game-data');

const PORT = process.env.PORT || 3000;
const W = 1200, H = 700;
const PR = 16;            // 플레이어 반지름
const SPEED = 200;        // 이동 속도
const BLOCK_SPEED = 80;   // 막는 중 이동 속도
const MAX_HP = 30;         // 체력 (무기 데미지는 game-data.js)
const BLOCK_TIME = 0.1;   // 막기 지속 시간(초) - 우클릭할 때마다 0.1초
const BLOCK_CD = 0.2;     // 막기 재사용 대기(초) - 연타로 상시 방어 방지
const ROUND_END_DELAY = 4000;
const BLOCK_ARC = Math.PI * 0.45; // 정면 ±81도
const TEAM_COLORS = ['#e74c3c', '#3498db'];
const TEAM_NAMES = ['빨강팀', '파랑팀'];

let stageIdx = 0;
let OBSTACLES = STAGES[0].obs;
const stageMsg = () => ({ t: 'stage', idx: stageIdx, name: STAGES[stageIdx].name, bg: STAGES[stageIdx].bg,
  grid: STAGES[stageIdx].grid, ice: !!STAGES[stageIdx].ice, obstacles: OBSTACLES });
function broadcast(obj) { const s = JSON.stringify(obj); for (const c of wss.clients) if (c.readyState === 1) c.send(s); }

// 점 (x,y)에서 장애물 표면까지의 거리 (안쪽이면 음수/0)
function obsDist(o, x, y) {
  if (o.r) return Math.hypot(x - o.x, y - o.y) - o.r;
  const cx = Math.max(o.x, Math.min(x, o.x + o.w)), cy = Math.max(o.y, Math.min(y, o.y + o.h));
  return Math.hypot(x - cx, y - cy);
}
function pushOut(p) {
  for (const o of OBSTACLES) {
    if (o.r) {
      const d = Math.hypot(p.x - o.x, p.y - o.y), min = o.r + PR;
      if (d < min && d > 0) { p.x = o.x + (p.x - o.x) / d * min; p.y = o.y + (p.y - o.y) / d * min; }
    } else {
      const cx = Math.max(o.x, Math.min(p.x, o.x + o.w)), cy = Math.max(o.y, Math.min(p.y, o.y + o.h));
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d >= PR) continue;
      if (d > 0) { p.x = cx + (p.x - cx) / d * PR; p.y = cy + (p.y - cy) / d * PR; }
      else { // 중심이 사각형 안: 가까운 변 바깥으로
        const l = p.x - o.x, rr = o.x + o.w - p.x, t = p.y - o.y, b = o.y + o.h - p.y, m = Math.min(l, rr, t, b);
        if (m === l) p.x = o.x - PR; else if (m === rr) p.x = o.x + o.w + PR; else if (m === t) p.y = o.y - PR; else p.y = o.y + o.h + PR;
      }
    }
  }
}
function ballHitsObstacle(b) {
  return OBSTACLES.some(o => o.r ? Math.hypot(b.x - o.x, b.y - o.y) < o.r
    : b.x > o.x && b.x < o.x + o.w && b.y > o.y && b.y < o.y + o.h);
}

// ---- 정적 파일 서버 ----
const EMBED = typeof EMBED_HTML !== 'undefined' ? EMBED_HTML : null; // exe 빌드 시 index.html이 들어감
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  let p = req.url.split('?')[0];
  if (p === '/') p = '/index.html';
  if (EMBED) { if (p !== '/index.html') { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME['.html'] }); return res.end(EMBED); }
  const file = path.join(__dirname, 'public', path.normalize(p));
  if (!file.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

// ---- 게임 상태 ----
const wss = new WebSocketServer({ server });
const players = new Map();
let balls = [];
let events = [];
let nextId = 1;

// 라운드 상태: waiting(양 팀 대기) → playing → over(승리 표시) → playing ...
let phase = 'waiting', winner = -1, overAt = 0;
const teamWins = [0, 0];

const MAX_DUMMIES = 10;
function hostId() { let h = Infinity; for (const p of players.values()) if (!p.dummy && p.id < h) h = p.id; return h; }
function removeDummies() { for (const [i, p] of players) if (p.dummy) players.delete(i); }
function teamCount(t) { let n = 0; for (const p of players.values()) if (p.team === t) n++; return n; }
function alive(t) { let n = 0; for (const p of players.values()) if (p.team === t && !p.dead) n++; return n; }

function spawnPoint(team) {
  for (let i = 0; i < 30; i++) {
    const x = team === 0 ? 60 + Math.random() * 160 : W - 220 + Math.random() * 160;
    const y = 60 + Math.random() * (H - 120);
    if (OBSTACLES.every(o => obsDist(o, x, y) > PR + 20)) return { x, y };
  }
  return { x: 60, y: 60 };
}

wss.on('connection', ws => {
  const id = nextId++;
  let me = null;
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join' && !me) {
      const team = teamCount(0) <= teamCount(1) ? 0 : 1;
      const sp = spawnPoint(team);
      me = {
        id, name: String(m.name || '눈사람').slice(0, 10), team, color: TEAM_COLORS[team],
        x: sp.x, y: sp.y, angle: 0, blockUntil: 0, blockCd: 0, hp: MAX_HP, weapon: 0, vx: 0, vy: 0, score: 0,
        cd: 0, dead: phase === 'playing', // 진행 중인 라운드에 들어오면 다음 라운드까지 관전
        keys: { u: 0, d: 0, l: 0, r: 0 },
      };
      players.set(id, me);
      ws.send(JSON.stringify({ t: 'welcome', id, W, H, PR, MAX_HP, teamNames: TEAM_NAMES, weapons: WEAPONS }));
      ws.send(JSON.stringify(stageMsg()));
    } else if (me && m.t === 'in') {
      const k = m.k || {};
      me.keys = { u: +!!k.u, d: +!!k.d, l: +!!k.l, r: +!!k.r };
      if (typeof m.a === 'number' && isFinite(m.a)) me.angle = m.a;
    } else if (me && m.t === 'dummy') { // 방장 전용 테스트 도구
      if (me.id !== hostId()) return;
      if (m.op === 'clear') return removeDummies();
      if ([...players.values()].filter(p => p.dummy).length >= MAX_DUMMIES) return;
      const d = { id: nextId++, dummy: true, name: '허수아비', team: 2, color: '#95a5a6',
        x: Math.max(PR, Math.min(W - PR, +m.x || W / 2)), y: Math.max(PR, Math.min(H - PR, +m.y || H / 2)),
        angle: Math.PI, blockUntil: 0, blockCd: 0, hp: MAX_HP, weapon: 0, vx: 0, vy: 0, score: 0, cd: 0,
        dead: false, keys: { u: 0, d: 0, l: 0, r: 0 } };
      pushOut(d); players.set(d.id, d);
    } else if (me && m.t === 'weapon') {
      if (Number.isInteger(m.w) && m.w >= 0 && m.w < WEAPONS.length) me.weapon = m.w;
    } else if (me && m.t === 'block') {
      if (me.dead || me.blockCd > 0) return;
      me.blockUntil = Date.now() + BLOCK_TIME * 1000;
      me.blockCd = BLOCK_CD;
    } else if (me && m.t === 'throw') {
      if (me.dead || Date.now() < me.blockUntil || me.cd > 0) return;
      if (typeof m.a === 'number' && isFinite(m.a)) me.angle = m.a;
      const w = WEAPONS[me.weapon];
      me.cd = w.cd;
      for (let i = 0; i < w.n; i++) {
        const off = w.n > 1 ? (i / (w.n - 1) - 0.5) * w.spread : (Math.random() - 0.5) * w.spread;
        const a = me.angle + off, dx = Math.cos(a), dy = Math.sin(a);
        balls.push({ x: me.x + dx * (PR + 4), y: me.y + dy * (PR + 4), vx: dx * w.speed, vy: dy * w.speed,
          owner: id, life: w.life, dmg: w.dmg, r: w.r });
      }
    }
  });
  ws.on('close', () => { const wasHost = id === hostId(); players.delete(id); if (wasHost) removeDummies(); });
  ws.me = () => me;
});

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d);
}

function step(dt) {
  const now = Date.now();
  for (const p of players.values()) {
    if (p.cd > 0) p.cd -= dt;
    if (p.blockCd > 0) p.blockCd -= dt;
    if (p.dead) continue;
    let dx = p.keys.r - p.keys.l, dy = p.keys.d - p.keys.u;
    const len = Math.hypot(dx, dy);
    const tx = len ? dx / len * SPEED : 0, ty = len ? dy / len * SPEED : 0;
    if (STAGES[stageIdx].slide) { // 얼음: 천천히 가속/감속
      const k = Math.min(1, dt * 2.2);
      p.vx += (tx - p.vx) * k; p.vy += (ty - p.vy) * k;
    } else { p.vx = tx; p.vy = ty; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.x = Math.max(PR, Math.min(W - PR, p.x));
    p.y = Math.max(PR, Math.min(H - PR, p.y));
    pushOut(p);
  }

  balls = balls.filter(b => {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0 || b.x < 0 || b.x > W || b.y < 0 || b.y > H) return false;
    if (ballHitsObstacle(b)) {
      events.push({ k: 'splat', x: b.x, y: b.y }); return false;
    }
    for (const p of players.values()) {
      const owner = players.get(b.owner);
      if (p.id === b.owner || p.dead || (owner && owner.team === p.team)) continue; // 아군 통과
      if (Math.hypot(b.x - p.x, b.y - p.y) < PR + b.r) {
        const fromAngle = Math.atan2(-b.vy, -b.vx); // 눈덩이가 날아온 방향
        if (now < p.blockUntil && angDiff(fromAngle, p.angle) < BLOCK_ARC) {
          events.push({ k: 'block', x: b.x, y: b.y });
        } else {
          p.hp -= b.dmg;
          events.push({ k: 'hit', x: b.x, y: b.y }, { k: 'dmg', x: p.x, y: p.y, v: b.dmg });
          if (p.dummy) { if (p.hp <= 0) p.hp = MAX_HP; } // 허수아비는 죽지 않고 체력 회복
          else if (p.hp <= 0) {
            p.dead = true; p.blockUntil = 0;
            if (owner) owner.score++;
            events.push({ k: 'kill', x: p.x, y: p.y, by: owner ? owner.name : '', who: p.name });
          }
        }
        return false;
      }
    }
    return true;
  });

  // ---- 라운드 진행 ----
  if (phase === 'waiting') {
    if (teamCount(0) > 0 && teamCount(1) > 0) startRound();
  } else if (phase === 'playing') {
    const a0 = alive(0), a1 = alive(1);
    if (a0 === 0 || a1 === 0) {
      winner = a0 === 0 && a1 === 0 ? -1 : a0 === 0 ? 1 : 0; // -1: 무승부
      if (winner >= 0) teamWins[winner]++;
      phase = 'over'; overAt = now + ROUND_END_DELAY;
    }
  } else if (phase === 'over' && now >= overAt) {
    if (teamCount(0) > 0 && teamCount(1) > 0) startRound(); else phase = 'waiting';
  }
}

function startRound() {
  phase = 'playing'; winner = -1; balls = [];
  if (STAGES.length > 1) { let n; do { n = Math.floor(Math.random() * STAGES.length); } while (n === stageIdx); stageIdx = n; }
  OBSTACLES = STAGES[stageIdx].obs;
  broadcast(stageMsg());
  for (const p of players.values()) {
    if (p.dummy) { p.hp = MAX_HP; continue; }
    const sp = spawnPoint(p.team);
    Object.assign(p, { x: sp.x, y: sp.y, hp: MAX_HP, dead: false, blockUntil: 0, cd: 0, vx: 0, vy: 0 });
  }
}

let last = Date.now(), tick = 0;
setInterval(() => {
  const now = Date.now(), dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  if (++tick % 2) return; // 30Hz 전송
  const snap = JSON.stringify({
    t: 's',
    p: [...players.values()].map(p => ({
      id: p.id, n: p.name, c: p.color, tm: p.team, x: Math.round(p.x), y: Math.round(p.y),
      a: +p.angle.toFixed(2), b: Date.now() < p.blockUntil ? 1 : 0, hp: p.hp, w: p.weapon, s: p.score,
      dead: p.dead ? 1 : 0,
    })),
    ho: hostId(), ph: phase, win: winner, tw: teamWins, al: [alive(0), alive(1)],
    b: balls.map(b => [Math.round(b.x), Math.round(b.y), b.r]),
    e: events,
  });
  events = [];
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

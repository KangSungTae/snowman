// 게임 규칙 엔진. 서버(server.js, 같이 하기)와 브라우저(혼자 하기)가 같은 코드를 씁니다.
// 네트워크를 모르고, 바깥에서 send/broadcast 콜백만 받습니다.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const W = 1200, H = 700;
  const PR = 16;            // 플레이어 반지름
  const SPEED = 200;        // 이동 속도
  const MAX_HP = 30;        // 체력 (무기 데미지는 game-data.js)
  const BLOCK_TIME = 0.1;   // 막기 지속 시간(초) - 우클릭할 때마다 0.1초
  const BLOCK_CD = 0.2;     // 막기 재사용 대기(초) - 연타로 상시 방어 방지
  const ROUND_END_DELAY = 4000;
  const BLOCK_ARC = Math.PI * 0.45; // 정면 ±81도
  const TEAM_COLORS = ['#e74c3c', '#3498db'];
  const TEAM_NAMES = ['빨강팀', '파랑팀'];
  const MAX_DUMMIES = 10;

  // 봇 난이도: react 판단 주기(초) · aimErr 조준 오차(rad) · block 막기 시도 확률 · lead 예측 사격 정도
  const LEVELS = {
    easy:   { react: 0.45, aimErr: 0.30, block: 0.10, lead: 0.2, hesitate: 0.35 },
    normal: { react: 0.28, aimErr: 0.14, block: 0.40, lead: 0.7, hesitate: 0.15 },
    hard:   { react: 0.15, aimErr: 0.05, block: 0.75, lead: 1.0, hesitate: 0.04 },
  };
  const IDEAL_DIST = [300, 260, 420, 130]; // 무기별 선호 거리

  function angDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d);
  }

  function createGame({ WEAPONS, STAGES, send = () => {}, broadcast = () => {} }) {
    let stageIdx = 0;
    let OBSTACLES = STAGES[0].obs;
    const players = new Map();
    let balls = [];
    let events = [];
    let nextId = 1;
    // 라운드 상태: waiting(양 팀 대기) → playing → over(승리 표시) → playing ...
    let phase = 'waiting', winner = -1, overAt = 0;
    const teamWins = [0, 0];

    const stageMsg = () => ({ t: 'stage', idx: stageIdx, name: STAGES[stageIdx].name, bg: STAGES[stageIdx].bg,
      grid: STAGES[stageIdx].grid, ice: !!STAGES[stageIdx].ice, obstacles: OBSTACLES });

    // 점 (x,y)에서 장애물 표면까지의 거리 (안쪽이면 0)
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
    // 두 점 사이에 장애물이 없으면 true (봇 시야)
    function lineOfSight(x1, y1, x2, y2) {
      const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 12);
      for (let i = 1; i < n; i++) {
        const t = i / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
        if (OBSTACLES.some(o => obsDist(o, x, y) < 5)) return false;
      }
      return true;
    }

    function hostId() { let h = Infinity; for (const p of players.values()) if (!p.dummy && !p.bot && p.id < h) h = p.id; return h; }
    function removeDummies() { for (const [i, p] of players) if (p.dummy) players.delete(i); }
    function teamCount(t) { let n = 0; for (const p of players.values()) if (p.team === t) n++; return n; }
    function alive(t) { let n = 0; for (const p of players.values()) if (p.team === t && !p.dead) n++; return n; }

    function spawnPoint(team) {
      for (let i = 0; i < 30; i++) {
        const x = team === 0 ? 60 + Math.random() * 160 : W - 220 + Math.random() * 160;
        const y = 60 + Math.random() * (H - 120);
        if (OBSTACLES.every(o => obsDist(o, x, y) > PR + 20)) return { x, y };
      }
      return { x: team === 0 ? 60 : W - 60, y: 60 };
    }

    function makePlayer(id, name, team) {
      const sp = spawnPoint(team);
      return {
        id, name: String(name || '눈사람').slice(0, 10), team, color: TEAM_COLORS[team],
        x: sp.x, y: sp.y, angle: team === 0 ? 0 : Math.PI, blockUntil: 0, blockCd: 0, hp: MAX_HP, weapon: 0,
        vx: 0, vy: 0, score: 0, cd: 0,
        dead: phase === 'playing', // 진행 중인 라운드에 들어오면 다음 라운드까지 관전
        keys: { u: 0, d: 0, l: 0, r: 0 },
      };
    }

    function allocId() { return nextId++; }

    // 사람 입장. team을 주지 않으면 인원이 적은 팀으로
    function join(id, name, team) {
      if (team !== 0 && team !== 1) team = teamCount(0) <= teamCount(1) ? 0 : 1;
      const me = makePlayer(id, name, team);
      players.set(id, me);
      send(id, { t: 'welcome', id, W, H, PR, MAX_HP, teamNames: TEAM_NAMES, weapons: WEAPONS });
      send(id, stageMsg());
      return me;
    }

    function addBot(team, name, level = 'normal') {
      const p = makePlayer(nextId++, name, team);
      p.bot = { level: LEVELS[level] ? level : 'normal', think: 0, target: null, mx: 0, my: 0,
        strafeDir: 1, strafeT: 0, stuckT: 0, escX: 0, escY: 0, lx: p.x, ly: p.y, err: 0, hold: 0,
        blockPlan: new WeakMap() };
      players.set(p.id, p);
      return p;
    }

    function doThrow(p, a) {
      if (p.dead || Date.now() < p.blockUntil || p.cd > 0) return;
      if (typeof a === 'number' && isFinite(a)) p.angle = a;
      const w = WEAPONS[p.weapon];
      p.cd = w.cd;
      for (let i = 0; i < w.n; i++) {
        const off = w.n > 1 ? (i / (w.n - 1) - 0.5) * w.spread : (Math.random() - 0.5) * w.spread;
        const an = p.angle + off, dx = Math.cos(an), dy = Math.sin(an);
        balls.push({ x: p.x + dx * (PR + 4), y: p.y + dy * (PR + 4), vx: dx * w.speed, vy: dy * w.speed,
          owner: p.id, life: w.life, dmg: w.dmg, r: w.r });
      }
    }
    function doBlock(p) {
      if (p.dead || p.blockCd > 0) return;
      p.blockUntil = Date.now() + BLOCK_TIME * 1000;
      p.blockCd = BLOCK_CD;
    }

    // 사람 플레이어의 입력 메시지 처리 (join 제외)
    function handle(id, m) {
      const me = players.get(id);
      if (!me || !m) return;
      if (m.t === 'in') {
        const k = m.k || {};
        me.keys = { u: +!!k.u, d: +!!k.d, l: +!!k.l, r: +!!k.r };
        if (typeof m.a === 'number' && isFinite(m.a)) me.angle = m.a;
      } else if (m.t === 'dummy') { // 방장 전용 테스트 도구
        if (me.id !== hostId()) return;
        if (m.op === 'clear') return removeDummies();
        if ([...players.values()].filter(p => p.dummy).length >= MAX_DUMMIES) return;
        const d = { id: nextId++, dummy: true, name: '허수아비', team: 2, color: '#95a5a6',
          x: Math.max(PR, Math.min(W - PR, +m.x || W / 2)), y: Math.max(PR, Math.min(H - PR, +m.y || H / 2)),
          angle: Math.PI, blockUntil: 0, blockCd: 0, hp: MAX_HP, weapon: 0, vx: 0, vy: 0, score: 0, cd: 0,
          dead: false, keys: { u: 0, d: 0, l: 0, r: 0 } };
        pushOut(d); players.set(d.id, d);
      } else if (m.t === 'weapon') {
        if (Number.isInteger(m.w) && m.w >= 0 && m.w < WEAPONS.length) me.weapon = m.w;
      } else if (m.t === 'block') {
        doBlock(me);
      } else if (m.t === 'throw') {
        doThrow(me, m.a);
      }
    }

    function leave(id) {
      const wasHost = id === hostId();
      players.delete(id);
      if (wasHost) removeDummies();
    }

    // ---- 봇 AI ----
    function updateBot(p, dt, now) {
      const b = p.bot, L = LEVELS[b.level];
      if (p.dead) { p.keys = { u: 0, d: 0, l: 0, r: 0 }; return; }
      b.think -= dt; b.strafeT -= dt; b.stuckT -= dt;

      // 1) 날아오는 눈덩이 막기: 공마다 한 번 막을지 정하고, 맞기 직전에 그쪽을 보고 막는다
      if (p.blockCd <= 0 && now >= p.blockUntil) {
        for (const ball of balls) {
          const owner = players.get(ball.owner);
          if (!owner || owner.team === p.team) continue;
          const dx = p.x - ball.x, dy = p.y - ball.y, dist = Math.hypot(dx, dy);
          if (dist > 220) continue;
          const sp = Math.hypot(ball.vx, ball.vy);
          if ((ball.vx * dx + ball.vy * dy) / (dist * sp) < 0.97) continue; // 나를 향하지 않음
          if (!b.blockPlan.has(ball)) b.blockPlan.set(ball, Math.random() < L.block);
          if (b.blockPlan.get(ball) && (dist - PR - ball.r) / sp < 0.07) {
            p.angle = Math.atan2(-ball.vy, -ball.vx);
            doBlock(p);
            break;
          }
        }
      }

      // 2) 판단: 목표·무기·이동 방향
      if (b.think <= 0) {
        b.think = L.react * (0.7 + Math.random() * 0.6);
        let best = null, bestScore = Infinity;
        for (const q of players.values()) {
          if (q.dead || q.team === p.team || q.team === 2) continue;
          const d = Math.hypot(q.x - p.x, q.y - p.y);
          const s = d * (lineOfSight(p.x, p.y, q.x, q.y) ? 1 : 1.6);
          if (s < bestScore) { bestScore = s; best = q; }
        }
        b.target = best ? best.id : null;
        if (best) {
          const d = Math.max(1, Math.hypot(best.x - p.x, best.y - p.y));
          const vis = lineOfSight(p.x, p.y, best.x, best.y);
          let w = d < 170 ? 3 : d > 480 ? (Math.random() < 0.5 ? 2 : 0) : (Math.random() < 0.35 ? 1 : 0);
          if (Math.random() < 0.12) w = Math.floor(Math.random() * WEAPONS.length);
          p.weapon = Math.min(w, WEAPONS.length - 1);
          const ideal = IDEAL_DIST[p.weapon] || 280;
          const ux = (best.x - p.x) / d, uy = (best.y - p.y) / d;
          let mx = 0, my = 0;
          if (!vis || d > ideal + 60) { mx = ux; my = uy; }
          else if (d < ideal - 60) { mx = -ux; my = -uy; }
          if (b.strafeT <= 0) { b.strafeDir = Math.random() < 0.5 ? -1 : 1; b.strafeT = 0.8 + Math.random() * 1.5; }
          mx += -uy * b.strafeDir * 0.8; my += ux * b.strafeDir * 0.8;
          b.mx = mx; b.my = my;
        } else { b.mx = 0; b.my = 0; }
      }

      // 3) 끼임 탈출: 움직이려는데 거의 안 움직였으면 잠깐 아무 방향으로
      const moved = Math.hypot(p.x - b.lx, p.y - b.ly);
      b.lx = p.x; b.ly = p.y;
      if (b.stuckT > 0) { b.mx = b.escX; b.my = b.escY; }
      else if ((b.mx || b.my) && moved < SPEED * dt * 0.25) {
        const a = Math.random() * Math.PI * 2;
        b.escX = Math.cos(a); b.escY = Math.sin(a); b.stuckT = 0.5;
        b.mx = b.escX; b.my = b.escY;
      }
      const len = Math.hypot(b.mx, b.my) || 1, nx = b.mx / len, ny = b.my / len;
      p.keys = { u: +(ny < -0.38), d: +(ny > 0.38), l: +(nx < -0.38), r: +(nx > 0.38) };

      // 4) 조준·사격 (움직이는 상대는 앞을 보고 던진다)
      const t = b.target != null ? players.get(b.target) : null;
      if (t && !t.dead && now >= p.blockUntil) {
        const w = WEAPONS[p.weapon];
        const d = Math.hypot(t.x - p.x, t.y - p.y);
        const tt = d / w.speed * L.lead;
        b.err = Math.max(-1, Math.min(1, b.err + (Math.random() - 0.5) * dt * 6));
        p.angle = Math.atan2(t.y + t.vy * tt - p.y, t.x + t.vx * tt - p.x) + b.err * L.aimErr;
        if (p.cd <= 0 && d < w.speed * w.life * 0.95 && lineOfSight(p.x, p.y, t.x, t.y)) {
          b.hold -= dt;
          if (b.hold <= 0) { doThrow(p, p.angle); b.hold = L.hesitate * Math.random(); }
        }
      }
    }

    function step(dt) {
      const now = Date.now();
      for (const p of players.values()) if (p.bot) updateBot(p, dt, now);
      for (const p of players.values()) {
        if (p.cd > 0) p.cd -= dt;
        if (p.blockCd > 0) p.blockCd -= dt;
        if (p.dead) continue;
        const dx = p.keys.r - p.keys.l, dy = p.keys.d - p.keys.u;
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
        if (ballHitsObstacle(b)) { events.push({ k: 'splat', x: b.x, y: b.y }); return false; }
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
        if (p.bot) Object.assign(p.bot, { think: 0.3 + Math.random() * 0.5, lx: sp.x, ly: sp.y, stuckT: 0 });
      }
    }

    // 클라이언트로 보낼 상태. 호출할 때마다 쌓인 이벤트를 비운다
    function snapshot() {
      const now = Date.now();
      const snap = {
        t: 's',
        p: [...players.values()].map(p => ({
          id: p.id, n: p.name, c: p.color, tm: p.team, x: Math.round(p.x), y: Math.round(p.y),
          a: +p.angle.toFixed(2), b: now < p.blockUntil ? 1 : 0, hp: p.hp, w: p.weapon, s: p.score,
          dead: p.dead ? 1 : 0,
        })),
        ho: hostId(), ph: phase, win: winner, tw: teamWins.slice(), al: [alive(0), alive(1)],
        b: balls.map(b => [Math.round(b.x), Math.round(b.y), b.r]),
        e: events,
      };
      events = [];
      return snap;
    }

    return { W, H, allocId, join, addBot, handle, leave, step, snapshot,
      get phase() { return phase; }, get teamWins() { return teamWins.slice(); }, players };
  }

  return { createGame, LEVELS };
});

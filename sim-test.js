// 봇끼리 3대3을 빠르게 돌려 라운드가 정상적으로 끝나는지 확인합니다.  사용법: node sim-test.js
const { WEAPONS, STAGES } = require('./game-data');
const { createGame } = require('./game-core');

let fakeNow = Date.now();
Date.now = () => fakeNow; // 실제 시간 대신 가짜 시계로 빨리 감기

const SIM_SEC = 300;
for (const level of ['easy', 'normal', 'hard']) {
  const g = createGame({ WEAPONS, STAGES });
  for (let i = 0; i < 3; i++) { g.addBot(0, 'R' + i, level); g.addBot(1, 'B' + i, level); }
  let blocks = 0, kills = 0, hits = 0;
  for (let t = 0; t < SIM_SEC * 60; t++) {
    fakeNow += 1000 / 60;
    g.step(1 / 60);
    if (t % 2 === 0) for (const e of g.snapshot().e) {
      if (e.k === 'block') blocks++; else if (e.k === 'kill') kills++; else if (e.k === 'hit') hits++;
    }
  }
  const tw = g.teamWins, rounds = tw[0] + tw[1];
  console.log(`${level.padEnd(6)} ${SIM_SEC / 60}분: 라운드 ${rounds} (빨강 ${tw[0]} : 파랑 ${tw[1]}), 명중 ${hits}, 막기 ${blocks}, 킬 ${kills}`);
  if (rounds < 3) { console.error('FAIL: 라운드가 거의 끝나지 않음'); process.exit(1); }
}
console.log('OK');

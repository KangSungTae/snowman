// 무기와 스테이지 정의. 여기만 고치면 새 무기/스테이지를 추가할 수 있습니다.
// 체력은 game-core.js의 MAX_HP(30). 기본 눈덩이 dmg 2 = 15대 사망.

const WEAPONS = [
  { name: '눈덩이',      desc: '균형형',                 cd: 0.45, speed: 560, life: 2.2, dmg: 2, r: 6,  n: 1, spread: 0 },
  { name: '속사 눈뭉치', desc: '꾹 누르면 연사 · 약함',  cd: 0.16, speed: 620, life: 1.4, dmg: 1, r: 4,  n: 1, spread: 0.07, auto: true },
  { name: '대형 눈덩이', desc: '느리지만 매우 강력',      cd: 1.1,  speed: 360, life: 3.2, dmg: 10, r: 12, n: 1, spread: 0 },
  { name: '산탄 눈가루', desc: '근거리 5발 · 사거리 짧음', cd: 0.9,  speed: 520, life: 0.5, dmg: 1, r: 4,  n: 5, spread: 0.5 },
];

// 장애물: 원 {x,y,r} 또는 사각형 {x,y,w,h}(왼쪽 위 기준). 양 팀 시작 구역(x<230, x>970)은 비워둘 것.
const STAGES = [
  { name: '눈밭', bg: '#eaf4fb', grid: '#d3e5f2', slide: false, obs: [
    { x: 300, y: 200, r: 40 }, { x: 900, y: 500, r: 40 }, { x: 600, y: 350, r: 50 },
    { x: 250, y: 520, r: 30 }, { x: 950, y: 180, r: 30 } ] },
  { name: '눈 벽 미로', bg: '#e6f0f7', grid: '#d0e0ec', slide: false, obs: [
    { x: 350, y: 100, w: 30, h: 220 }, { x: 350, y: 460, w: 30, h: 140 },
    { x: 820, y: 380, w: 30, h: 220 }, { x: 820, y: 100, w: 30, h: 140 },
    { x: 520, y: 240, w: 160, h: 30 }, { x: 520, y: 430, w: 160, h: 30 } ] },
  { name: '얼음 호수 (미끄러움)', bg: '#cfeeff', grid: '#b5e0f5', slide: true, ice: true, obs: [
    { x: 400, y: 350, r: 45 }, { x: 800, y: 350, r: 45 },
    { x: 600, y: 150, r: 30 }, { x: 600, y: 550, r: 30 } ] },
  { name: '눈 요새', bg: '#eef3f7', grid: '#d6e1ea', slide: false, obs: [
    { x: 280, y: 150, w: 30, h: 130 }, { x: 280, y: 420, w: 30, h: 130 },
    { x: 890, y: 150, w: 30, h: 130 }, { x: 890, y: 420, w: 30, h: 130 },
    { x: 600, y: 350, r: 60 },
    { x: 540, y: 100, w: 120, h: 25 }, { x: 540, y: 575, w: 120, h: 25 } ] },
  { name: '눈사람 숲', bg: '#e8f1f6', grid: '#d2e2ec', slide: false, obs: [
    { x: 300, y: 120, r: 26 }, { x: 300, y: 580, r: 26 }, { x: 430, y: 350, r: 26 },
    { x: 520, y: 200, r: 26 }, { x: 520, y: 500, r: 26 }, { x: 680, y: 200, r: 26 },
    { x: 680, y: 500, r: 26 }, { x: 770, y: 350, r: 26 }, { x: 900, y: 120, r: 26 },
    { x: 900, y: 580, r: 26 } ] },
];

if (typeof module === 'object' && module.exports) module.exports = { WEAPONS, STAGES }; // 서버(Node)
else self.SnowData = { WEAPONS, STAGES };                                            // 브라우저(혼자 하기)

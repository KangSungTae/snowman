<div align="center">

# ⛄ snowman — 팀 눈싸움

**같은 네트워크의 사람들끼리 브라우저로 즐기는 실시간 팀 눈싸움.**
한 명이 `exe`를 실행하면, 나머지는 주소만 입력해서 바로 접속합니다.

![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Canvas](https://img.shields.io/badge/Canvas-2D-E34F26?style=flat-square&logo=html5&logoColor=white)
![Realtime](https://img.shields.io/badge/multiplayer-LAN%20realtime-blue?style=flat-square)
![Server authoritative](https://img.shields.io/badge/netcode-server%20authoritative-informational?style=flat-square)
![Built with Claude](https://img.shields.io/badge/Built%20with-Claude%20Code-D97757?style=flat-square&logo=anthropic&logoColor=white)

<br/>

[![⬇ snowfight.exe 다운로드](https://img.shields.io/badge/%E2%AC%87%20snowfight.exe%20%EB%8B%A4%EC%9A%B4%EB%A1%9C%EB%93%9C-Windows%20%C2%B7%2095MB-1E88E5?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/KangSungTae/snowman/releases/download/v1.0.0/snowfight.exe)

<sub>한 명이 실행하면, 같은 Wi-Fi의 친구들은 화면에 뜬 주소로 브라우저 접속 · Node.js 설치 불필요</sub>

</div>

| 접속 화면 | 전투 화면 |
|---|---|
| ![join](docs/01-join.png) | ![game](docs/02-game.png) |

![dummy](docs/03-dummy.png)
*방장이 허수아비를 세우고 무기별 데미지를 확인하는 모습*

## 빠르게 시작하기 (exe)

1. [Releases](../../releases)에서 `snowfight.exe`를 받아 실행합니다. (Node.js 설치 불필요)
2. 콘솔에 표시된 주소(예: `http://192.168.0.10:3000`)를 같은 네트워크의 사람들이 브라우저에 입력합니다.
3. 이름을 입력하고 입장합니다. 양 팀에 한 명 이상 있으면 라운드가 시작됩니다.

> 첫 실행 시 Windows 방화벽 알림이 뜨면 **허용**해야 다른 PC에서 접속할 수 있습니다.

## 조작

| 입력 | 동작 |
|---|---|
| 방향키 | 이동 |
| 마우스 | 조준 |
| 좌클릭 | 눈덩이 던지기 (속사 무기는 꾹 누르기) |
| 우클릭 | **0.1초간** 눈 막기 (정면만 막음, 연타해도 0.2초 간격) |
| 1 ~ 4 | 무기 교체 |
| V / C | (방장 전용) 허수아비 추가 / 모두 제거 |

## 규칙

- 빨강팀 vs 파랑팀. 체력은 **30**이며 아군 눈덩이는 통과합니다.
- 한 팀이 전멸하면 상대 팀이 승리하고, 4초 뒤 다음 라운드가 **다른 스테이지**에서 시작됩니다.
- 라운드 도중 입장한 사람은 다음 라운드까지 관전합니다.
- 눈덩이는 무제한, 눈 모으기는 없습니다.

### 무기

| 키 | 무기 | 데미지 | 특징 |
|---|---|---|---|
| 1 | 눈덩이 | 2 | 균형형 |
| 2 | 속사 눈뭉치 | 1 | 꾹 누르면 연사, 약간 흩어짐 |
| 3 | 대형 눈덩이 | 10 | 느리고 크지만 3발이면 사망 |
| 4 | 산탄 눈가루 | 1 × 5발 | 근거리 부채꼴, 사거리 짧음 |

### 스테이지

눈밭 · 눈 벽 미로 · 얼음 호수(미끄러움) · 눈 요새 · 눈사람 숲

## 소스에서 실행 / exe 빌드

```bash
npm install
node server.js      # http://localhost:3000 (PORT 환경변수로 포트 변경)
node build.js       # dist/snowfight.exe 생성 (Node 단일 실행 파일)
```

- `server.js` — 서버(이동·충돌·판정·라운드 진행). 체력 등 규칙은 상단 상수에서 조절
- `game-data.js` — 무기와 스테이지 정의. 항목을 추가하면 새 무기/스테이지가 생깁니다
- `public/index.html` — 클라이언트(캔버스 렌더링, 입력)

서버가 모든 판정을 처리(서버 권위)하므로 클라이언트 조작으로 치팅하기 어렵습니다.

## 만들면서 알게 된 것

- **실시간 게임은 결국 '누가 진실을 갖고 있느냐'의 문제입니다.** 이동, 충돌, 판정을 모두 서버가 결정하게 하자 동기화 문제와 치팅 문제가 함께 풀렸습니다.
- **규칙 하나가 게임의 성격을 바꿉니다.** 0.1초 막기, 체력 30, 아군 통과 같은 숫자를 조금씩 바꾸는 것만으로 공격적인 게임과 신중한 게임 사이를 오갔습니다.
- **사람을 모으는 비용이 재미보다 먼저입니다.** 설치 없이 주소 하나로 들어오게 만든 게 가장 효과적인 기능이었습니다.

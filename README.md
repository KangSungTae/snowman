<div align="center">

# ⛄ snowman — 팀 눈싸움

**출장지 대기 시간에 동료들과 하려고 1시간 안에 기획해서 만든 실시간 팀 눈싸움.**
같은 Wi-Fi에서 `exe` 하나로 다 같이, 혼자서는 브라우저에서 봇과.

![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Canvas](https://img.shields.io/badge/Canvas-2D-E34F26?style=flat-square&logo=html5&logoColor=white)
![Realtime](https://img.shields.io/badge/multiplayer-LAN%20realtime-blue?style=flat-square)
![Bots](https://img.shields.io/badge/solo-bot%20AI%203%20levels-27AE60?style=flat-square)
![Server authoritative](https://img.shields.io/badge/netcode-server%20authoritative-informational?style=flat-square)
![Built with Claude](https://img.shields.io/badge/Built%20with-Claude%20Code-D97757?style=flat-square&logo=anthropic&logoColor=white)

<br/>

[![▶ 브라우저에서 혼자 하기](https://img.shields.io/badge/%E2%96%B6%20%EB%B8%8C%EB%9D%BC%EC%9A%B0%EC%A0%80%EC%97%90%EC%84%9C%20%ED%98%BC%EC%9E%90%20%ED%95%98%EA%B8%B0-%EB%B4%87%EA%B3%BC%20%EB%8C%80%EC%A0%84-27AE60?style=for-the-badge)](https://kangsungtae.github.io/snowman/)
&nbsp;
[![⬇ snowfight.exe 다운로드](https://img.shields.io/badge/%E2%AC%87%20snowfight.exe%20%EB%8B%A4%EC%9A%B4%EB%A1%9C%EB%93%9C-Windows%20%C2%B7%2095MB-1E88E5?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/KangSungTae/snowman/releases/latest/download/snowfight.exe)

<sub>혼자 하기: 링크만 누르면 끝 (1대1~3대3, 쉬움·보통·어려움) · 같이 하기: 한 명이 exe 실행 → 같은 Wi-Fi 친구들은 주소로 접속</sub>

</div>

| 접속 화면 | 전투 화면 |
|---|---|
| ![join](docs/01-join.png) | ![game](docs/02-game.png) |

![dummy](docs/03-dummy.png)
*방장이 허수아비를 세우고 무기별 데미지를 확인하는 모습*

## 왜 만들었나

fps3d와 같은 질문에서 시작했다. AI 팀과 같이 만들면 게임 개발을 모르는 내가 어디까지 할 수 있을까.

다른 점은 하나, **쓸 사람이 바로 옆에 있었다.**

신규 물류센터 건축 때문에 지방에 출장 나와 있다. 새 물류장비와 인터페이스 연동 테스트를 하려면 장비 쪽 준비를 기다려야 하는 시간이 길다. 며칠 지나니 다들 얼굴에 지루함과 피곤함이 보였다.

그래서 분위기를 좀 바꿔 보려고 **1시간 안에 기획하고 바로 같이 할 수 있는 게임**을 만들었다. 조건은 이랬다.

- 설치 없이 각자 노트북 브라우저로 들어온다. 한 명이 `exe`만 켜면 된다.
- 규칙은 한 줄로 설명된다. 던지고, 막고, 상대 팀을 다 쓰러뜨리면 이긴다.
- 한 판이 짧다. 장비 쪽에서 부르면 바로 접고 일하러 간다.

지금은 대기 시간마다 한 판씩 하고, 가끔은 커피 내기도 한다. ☕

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

## 혼자 하기 (봇 대전)

- 인원(1대1 · 2대2 · 3대3)과 난이도(쉬움 · 보통 · 어려움)를 고르면 바로 시작합니다. 나는 항상 빨강팀입니다.
- 봇은 가장 가까운 적을 노리고, 거리에 따라 무기를 바꾸고, 움직이는 상대는 앞을 보고 던지며, 날아오는 눈덩이를 막습니다.
- 난이도는 판단 속도, 조준 오차, 막기 확률, 예측 사격 정도로 나뉩니다.
- `ESC`를 누르면 메뉴로 돌아갑니다.

## 소스에서 실행 / 빌드

```bash
npm install
npm start           # node server.js → http://localhost:3000 (PORT 환경변수로 포트 변경)
npm test            # 봇끼리 3대3을 난이도별로 5분씩 빨리 돌려 라운드가 정상적으로 끝나는지 확인
npm run build       # dist/snowfight.exe 생성 (Node 단일 실행 파일)
npm run build:web   # docs/index.html 생성 (GitHub Pages용 혼자 하기 단일 파일)
```

- `game-core.js` — **규칙 엔진**(이동·충돌·판정·라운드·봇 AI). 서버와 브라우저가 같은 코드를 씁니다
- `server.js` — 같이 하기 서버. 연결과 전송만 맡고 판정은 엔진에 맡깁니다
- `game-data.js` — 무기와 스테이지 정의. 항목을 추가하면 새 무기/스테이지가 생깁니다
- `public/index.html` — 클라이언트(캔버스 렌더링, 입력, 모드 선택)

같이 하기에서는 서버가 모든 판정을 처리(서버 권위)하므로 클라이언트 조작으로 치팅하기 어렵습니다.
혼자 하기는 같은 엔진을 브라우저 안에서 돌리므로 서버가 필요 없습니다.

## 만들면서 알게 된 것

- 1시간 안에 만들려면 욕심을 버려야 했다. 그래픽은 원과 선만 쓰고, 그 시간을 조작감과 규칙에 썼다.
- 사람 모으는 게 생각보다 번거롭다. 설치 없이 주소만 치고 들어오게 한 게 제일 잘한 결정이었다.
- 커피가 걸리면 판정 시비가 붙는다. 판정을 처음부터 서버 한 곳에서만 하게 해 둔 덕분에 "내 화면에선 맞았는데"로 다툴 일이 없었다.
- 막기 0.1초, 체력 30, 아군 통과. 이런 숫자 몇 개만 바꿔도 게임이 공격적으로 갔다가 신중하게 갔다가 한다.
- 나중에 판정 코드를 서버에서 떼어 `game-core.js`로 옮겼다. 그랬더니 같은 코드가 브라우저 안에서도 돌아서, 봇만 붙이면 혼자 하기가 됐다.

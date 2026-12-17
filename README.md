# ⛄ snowman (눈싸움)

같은 네트워크의 사람들끼리 브라우저로 즐기는 팀 눈싸움 게임.

## 실행
```
npm install
node server.js        # http://localhost:3000, 콘솔에 LAN 주소 표시
node build.js         # dist/snowfight.exe (단일 실행 파일) 생성
```

## 조작
방향키 이동 · 마우스 조준 · 좌클릭 던지기 · 우클릭 0.1초 막기 · 1~4 무기 교체
방장(첫 접속자): V 허수아비 추가, C 제거

무기/스테이지는 `game-data.js`, 체력 등 규칙은 `server.js` 상단에서 조절.

# v1.2.3-r1 검수

WebKitGTK에서 v1.2.3의 환율 입력기로 1엔당 9.5025원을 저장한 뒤 정정본을 열어 100엔당 950.3원 표시와 950.2500원 편집값을 확인했습니다. 210엔의 합계는 1,996원입니다. 무편집 저장·백업 복원·서비스 워커 갱신을 확인했습니다. 전체 JavaScript 문법 검사와 Node 단위 테스트를 실행했습니다. 공식 배포 및 실기기 검수는 미실행입니다.

```text
PASS direct v1.2.3 cache and database update, 1 JPY to bank quotation display, original precision, old backup and home order
PASS legacy database and JSON backup
PASS real IndexedDB upgrade: IDs, folders, photos, trash, relations, legacy total
PASS 3 OFF/ON cycles retain budget, price, quantity and total
PASS ordinary-mode edit retains hidden price and currency
PASS decimal quote preview and commit
PASS project link, child search, recent and home card
PASS new list defaults, create with calculation ON, non-KRW cross rates
PASS quantity and unit price entered and edited together, totals survive reload, aligned actions
PASS three live languages
PASS simplified widget settings, popup selection, trash fallback and restored link
PASS unified fonts and full-width project card
PASS dark mode, events and memo screen loads
PASS restore file control and premium confirmation
PASS original backup, repeated restore, new JSON round trip, collision rollback
PASS failed version change leaves both original object stores and DB version intact
PASS same-name folder UI, management sheet and mobile navigation widths
PASS service worker cache replacement and offline navigation with legacy route
```

# v1.2.3 검수 · 2026-12-09

Node.js v24.22.3에서 전체 앱 모듈, 서비스 워커와 JS 테스트 문법을 검사했습니다. 일정·폴더 검증과 정밀 연산·환율·중복 이전 검증을 실행했습니다. 아래 브라우저 결과는 격리한 로컬 서버에서 Linux WebKitGTK로 실제 IndexedDB와 서비스 워커를 사용해 얻었습니다.

| 확인 범위 | 결과 |
|---|---|
| v1.2.2 직접 업데이트 | 100 JPY당 950.25원이 1 JPY당 9.5원으로 보이고, 편집 시 9.5025원이 표시됨. 그대로 저장한 원본 값 950.25와 환산 합계 1,996원 유지. v1.2.2 백업 복원 및 캐시 교체 성공 |
| v1.1.2 이전과 백업 | 동명 폴더·사진·프로젝트 연결·휴지통·금액 유지. 반복 복원, 신규 JSON 재복원 및 ID 충돌 시 원본 보전 확인 |
| 리스트 입력과 편집 | 수량 3 × 단가 2.35의 입력 중 합계 7.05 USD. 수정한 4 × 2.55의 합계 10.20 USD가 재실행 후 유지. 단일 항목 삭제 및 실행 취소, 순서 편집 중 변경 방지 확인 |
| 홈과 탐색 | 카드 표시를 껐다 켜도 순서 유지. 연결 자료 선택, 검색어 복귀, 프로젝트 연결 자료 복귀, 한·영·일 메뉴, 다크 모드, 오프라인 실행 확인 |
| 화면 폭 | 360×800 및 390×844에서 가로 넘침 없이 첫 항목이 하단 메뉴 위에 표시됨. 1280×800에서 입력·항목과 요약이 두 열에 배치됨 |

**미실행** Apple Safari·iPhone 홈 화면 설치, Android 실기기 및 소프트 키보드, Windows 브라우저, 공식 주소 업로드 후 검수. 큰 글자와 보조공학 도구를 사용하는 경우의 실기기 확인은 DEVICE_CHECKLIST.md에 남겼습니다.

## 이번 실행 로그

```text
PASS legacy database and JSON backup
PASS real IndexedDB upgrade: IDs, folders, photos, trash, relations, legacy total
PASS 3 OFF/ON cycles retain budget, price, quantity and total
PASS ordinary-mode edit retains hidden price and currency
PASS decimal quote preview and commit
PASS project link, child search, recent and home card
PASS new list defaults, create with calculation ON, non-KRW cross rates
PASS quantity and unit price entered and edited together, totals survive reload, aligned actions
PASS three live languages
PASS simplified widget settings, popup selection, trash fallback and restored link
PASS unified fonts and full-width project card
PASS dark mode, events and memo screen loads
PASS restore file control and premium confirmation
PASS original backup, repeated restore, new JSON round trip, collision rollback
PASS failed version change leaves both original object stores and DB version intact
LAYOUT 360x800 first item y=691 quick entry y=493
LAYOUT 390x844 first item y=693 quick entry y=495
LAYOUT 1280x800 first item y=367 quick entry y=162
PASS same-name folder UI, management sheet and mobile navigation widths
PASS service worker cache replacement and offline navigation with legacy route
PASS direct v1.2.2 cache and database update, 100 JPY to 1 JPY display, original precision, old backup and home order
```

# v1.2.2 검수 · 2026-12-09

Linux WebKitGTK에서 실제 앱과 IndexedDB로 검수했습니다. 빠른 입력에서 3 × 2.35 USD가 7.05 USD로 저장되고, 상세 편집에서 4 × 2.55 USD로 바꾼 값이 새로 고침 후 10.20 USD로 유지됐습니다. 잘못된 단가의 입력 오류, 환율 950.25의 한 자리 표시, 미설정 항목 제외 건수, 편집 버튼과 환율 버튼의 같은 행 배치를 확인했습니다.

홈 카드 순서 편집, 팝업의 폴더명 표시와 리스트 연결, 휴지통 이동 중 전체 목록 연결, 복원 후 바로가기 회복을 확인했습니다. 3개 언어 메뉴, 프로젝트 카드 폭, 기존 백업 복원 및 오프라인 재실행을 검수했습니다. PC Windows 및 iPhone·Android 실기기 검수와 공식 주소 배포는 미실행입니다. 이전 버전의 검수 기록은 아래에 있습니다.

# v1.2.1 패치 검수

Node 문법 및 계산 검증과 Linux WebKitGTK 브라우저 시나리오를 실행했습니다. 6개 메뉴 글꼴, 홈 프로젝트 카드와 그리드의 실제 너비, 기존 환율의 무편집 저장, 100 JPY당 950.25원 입력·미리보기, USD 기준 교차 환산, 백업 복원과 오프라인 재실행을 검증했습니다. 모바일 하드웨어와 공식 주소 배포는 미검증입니다. 아래 표는 v1.2.0의 이전 실행 기록입니다.

# DAYBOX v1.2.0 테스트 결과

2026-12-08 · 첨부된 v1.1.2 전체 ZIP과 v1.2.0 소스를 비교했습니다. Linux 환경의 Node.js v24.22.3과 WebKitGTK MiniBrowser 2.54.3을 사용했습니다. 브라우저에서는 격리된 localhost 주소, 실제 IndexedDB, Service Worker, Cache Storage를 사용했습니다.

| 결과 | 시험 범위 | 확인한 내용 |
|---|---|---|
| 통과 | 전체 JavaScript 문법·모듈 로딩 | js 아래 12개 모듈, 서비스 워커, Node 테스트 파일 2개를 문법 검사. 브라우저에서 앱 및 브라우저 시험 모듈 실행 |
| 통과 | 기존 일정·폴더 로직 | 반복 발생, 취소·이동 예외, 주간 배치, ICS 종료일, 반복 분리, 폴더 순서 이동 |
| 통과 | 현장 데이터 형태 재현 | 원본 v1.1.2 코드로 테스트 DB와 백업 파일 생성. 두 폴더의 이름을 같게 설정하고, 완료된 계산 항목·사진 바이트·링크·예산·휴지통·프로젝트와 홈 설정 포함 |
| 통과 | 자동 데이터 이전 | 같은 주소에서 v1 DB를 v2로 열어 기존 ID·부모 참조·동명 폴더·사진 데이터·휴지통·관계 유형·기존 금액 확인 |
| 통과 | 오류 시 원본 보존 | ID 충돌로 버전 변경 트랜잭션 중단. 이전 DB 버전으로 다시 열어 양쪽 원본 레코드 확인. 백업 복원 충돌도 기존 데이터 보존 |
| 통과 | 계산 ON/OFF | 기존 계산에서 3회 왕복. 예산과 항목 전체 비교. OFF에서 메모를 수정하고 ON으로 전환해 단가·통화와 합계 확인 |
| 통과 | 신규 리스트 및 결제 | 새 리스트 기본 OFF 확인. 생성 시 ON·USD 선택, 2.35 USD 입력 후 체크해 미완료 금액 0.00 USD 및 저장 상태 확인 |
| 통과 | 환율 및 정밀도 | 105.125 JPY 입력 후 100,000원 미리보기 10512.500 JPY, 적용 후 210 JPY의 표시 합계 1,998 KRW. USD 기준에서 105 JPY와 1,000 KRW를 합산해 1.40 USD |
| 통과 | 계산 회귀 | 완료·미완료·전체 금액, 예산 차감, 수량 OFF, 미설정 환율, 음수 및 소수 반올림, 안전 정수 범위 초과 금액, 역수 반복 합산, 원화 연결 환율이 없는 옛 자료 확인 |
| 통과 | 탐색·폴더 | 프로젝트 링크, 항목명 검색, 최근 자료, 지정 홈 카드에서 같은 자료 열기. 두 동명 폴더와 더보기의 이름 변경 메뉴 표시. 폴더 순서 병합 로직 검증 |
| 통과 | 백업 왕복 | 실제 복원 파일 컨트롤 및 공통 확인 팝업 사용. 원본 백업을 2회 복원해 결과 비교. 새 JSON을 직렬화·파싱한 뒤 재복원해 15개 저장소 데이터 비교 |
| 통과 | 다국어·화면 | 설정에서 한국어·영어·일본어 전환 및 메뉴 표기 확인. 다크 모드 적용, 일정·메모 화면 로드, 360·390 CSS px에서 하단 메뉴 너비 확인 |
| 통과 | 오프라인 업데이트 | 원본 서비스 워커 활성화 → v1.2.0 워커 갱신 → 구 캐시 제거 확인. 서버가 앱 요청에 응답하지 않는 상태에서 문서를 다시 로드하고 예전 계산 링크로 2,000 KRW 표시 확인 |
| 별도 실기기 검수 | PC Chrome·Edge, iPhone Safari, Android Chrome | 해당 하드웨어·브라우저 조합의 설치, 터치, 사진 촬영, 다운로드, 키보드, 비행기 모드 완전 종료 후 재실행 미실행 |
| 미실행 | 실제 운영 배포·사용자 개인 DB | GitHub Pages에 게시하거나 사용자 운영 데이터를 사용하지 않음. v1.1.2 이외 과거 배포판 각각의 실물 백업, 대용량 사진 모음, 모든 메모·일정 편집 조합 미검증 |

사진 왕복은 합성 바이트의 동일성 검증입니다. 360·390px는 브라우저 뷰포트 시험입니다. 실기기 확인 결과는 DEVICE_CHECKLIST.md에 기록할 수 있습니다.

## 재실행

배포 루트에서 다음 두 명령으로 로직 검사를 실행합니다.

```sh
node tests/logic.mjs
node tests/unified.mjs
```

PC에 Python 3와 브라우저가 있으면 다음 명령으로 브라우저 시나리오를 실행할 수 있습니다. 인수에는 첨부 v1.1.2 ZIP을 푼 폴더를 지정하세요. 실행기는 임시 localhost 포트를 열고 출력한 주소에서 테스트 데이터를 생성합니다. 결과는 터미널과 테스트 페이지에 표시됩니다.

```sh
python tests/browser_test.py "/path/to/unpacked-v1.1.2"
```

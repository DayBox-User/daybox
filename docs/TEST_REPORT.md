# DAYBOX v1.3.0 테스트 결과
2026-12-10 · Linux WebKitGTK MiniBrowser / Node.js v24.22.3

## 검증 결과

| 검증 | 결과 및 범위 |
|---|---|
| JavaScript | 앱 모듈·서비스 워커·자동화 스크립트 총 19개 문법 검사 통과. 일정 10건, 반복 분리 5건, 정렬 4건 및 정밀 연산·이전 검증 통과 |
| R1 직접 갱신 | 기존 코드를 사용해 100 JPY당 950.2500원으로 저장 후 1.3.0에서 조회 950.3원, 편집 950.2500원, 210엔 합계 1,996원과 이전 카드 순서 확인 |
| 입력 및 결제 | 항목명·수량 3·단가 500·JPY를 입력하고 정렬·수량·환율 화면 왕복 후 보존 확인. 14,200원으로 확정하고 100엔당 1,000원으로 환율 변경 후 확정액 유지, 다른 항목 포함 16,300원 확인 |
| 일괄 작업 | 3줄 입력·그룹 표시·리스트 템플릿 저장 및 재생성·선택 복사·이동·휴지통 처리 확인 |
| 홈·일정 | 홈에서 4개 작성 경로, 마감일 연동과 원본 완료, 일정 복제 확인 |
| 메모·검색 | 메모 2줄을 리스트로 변환하고 상호 링크 확인. 같은 검색어의 복수 결과와 개별 행 이동, 돌아가기 및 미완료 필터 확인 |
| 프로젝트 | 여행 템플릿의 자료 3개 연결, 진행률 0/3에서 1/3 반영, 지출 보기 진입 확인 |
| 통계 및 백업 | 월별 확정액 확인. 사전 검사 중 기존 자료 수 유지. 결제 금액이 잘못된 파일 거부. 새 JSON에서 확정액·템플릿·관계 건수 재확인 |
| v1.1.2 | 기존 DB 이전, 같은 이름 폴더, 사진·관계·ID 보존, 반복 복원과 ID 충돌 시 취소, 계산 3회 전환 및 숨은 금액 유지 확인 |
| 화면 | 3개 언어 × 360·390·1280px × 홈·메모·리스트·계산 상세·프로젝트·일정·설정 7개 경로에서 문서 폭 초과 없음. 다크 모드 전환 확인. 390px에서 홈·계산 상세·메모·리스트·프로젝트·설정 화면을 캡처해 점검 |
| 캐시 | 서비스 워커 갱신과 구버전 캐시 제거, 정적 경로 27개 확인. 서버 응답 차단 후 구 계산 URL을 다시 열어 합계 확인 |

## 검증 범위의 한계

- 실제 iPhone·Android 설치, 가상 키보드·사진 촬영 및 파일 공유, Windows·macOS 브라우저와 공식 GitHub Pages 배포는 미실행입니다.
- 63개 화면 조합은 문서 폭 검사입니다. 모든 글자와 버튼의 시각적 상태를 전수 판정한 결과는 아닙니다.
- 업무·행사 템플릿의 개별 실사용, 장기 사용, 수천 장의 사진이 포함된 대용량 복원, 다중 기기 동시 수정, 모든 형태의 반복 일정은 별도 실기기 점검이 필요합니다.

## 재실행

- 프로젝트 루트에서 node tests/logic.mjs 및 node tests/unified.mjs 실행
- Python 3과 WebKitGTK 등 브라우저가 준비된 로컬 환경에서 python tests/browser_test.py <v1.1.2 압축 해제 경로> 실행
- R1 검증은 python tests/browser_test.py <v1.2.3 R1 압축 해제 경로> --previous 실행
- 테스트 서버는 로컬 임시 포트에서 시험용 IndexedDB를 만듭니다. 격리된 브라우저 프로필 사용을 권장합니다.

## 실제 브라우저 실행 로그

```text
PASS direct v1.2.3-r1 cache and database update, 100 JPY bank quotation, original precision, old backup and home order
PASS drafts, quantity impact, currency input, payment lock, monthly spending
PASS multiple lines, groups, saved template reuse, multi-copy, move, soft delete
PASS item search and return, dashboard deadlines, quick event, calendar completion and duplication
PASS quick memo, two-way note conversion, project template, summary, project spending
PASS payment, template and relation backup restore
PASS invalid payment rejected, both home list shortcuts
PASS viewport en 360/390/1280 · 7 routes
PASS viewport ja 360/390/1280 · 7 routes
PASS viewport ko 360/390/1280 · 7 routes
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
LAYOUT 360x800 first item y=699 quick entry y=501
LAYOUT 390x844 first item y=703 quick entry y=503
LAYOUT 1280x800 first item y=367 quick entry y=162
PASS same-name folder UI, management sheet and mobile navigation widths
PASS service worker cache replacement and offline navigation with legacy route
```

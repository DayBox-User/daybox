# DAYBOX v1.3.1 테스트 결과

2026-12-11 · Linux WebKitGTK MiniBrowser 및 Node.js v24.24.0 · 격리된 시험 데이터

## 실행 결과

- JavaScript 모듈, 서비스 워커, 테스트 스크립트 등 19개 문법 검사와 두 로직 테스트 통과. JSON 파싱, 캐시 대상 27개 경로와 버전별 모듈 참조 확인.
- v1.3.0에서 직접 갱신 후 환율 원본 정밀도, 결제 및 백업 복원, 프로젝트 연결 확인. v1.1.2에서 별도 이전 후 ID·사진·폴더 보존, 반복 복원, 오류 시 원본 유지, 오프라인 실행 확인.
- 수량과 계산 네 조합의 여러 줄 입력, 소수 수량, 쉼표 단가, 탭 구분 붙여넣기, 오류 행이 있을 때 부분 저장 차단 확인.
- 수량 표시와 완료 체크 후 총액 3,300원 유지, 상세 입력의 기한 높이 46px, 링크 예시·그룹 설명·우선순위 제거·세 버튼 밑줄 확인.
- 프로젝트 → 리스트 탭 → 개별 리스트 및 폴더 안에서 개별 리스트를 연 뒤 history.back()으로 직전 화면 복귀 확인. 일정 편집·달력·리스트 작성·상세 입력의 뒤로 버튼과 프로젝트 템플릿 제목 초점 확인.
- 한국어·영어·일본어로 360·390·1280px에서 7개 경로의 문서 가로 넘침 검사. 63개 조합 통과.

## 미실행 범위

iPhone Safari 및 설치형 PWA의 실제 쓸기 제스처, iOS 날짜 선택기, Android·Windows 실기기, 운영 사이트 배포 및 사용자 실자료 검수는 실행하지 않았습니다. 브라우저 기록 이동과 실제 터치 제스처는 별도 검증 대상입니다.

## 재현 방법

압축을 푼 루트에서 Node.js와 Python 3, 로컬 브라우저를 준비하고 격리 프로필에서 실행합니다.

```sh
node tests/logic.mjs
node tests/unified.mjs
python tests/browser_test.py /path/to/v130 --previous
python tests/browser_test.py /path/to/v112
```

## 브라우저 로그

```text
PASS direct v1.3.0 cache and database update, 100 JPY bank quotation, original precision, old backup and home order
PASS drafts, quantity impact, currency input, payment lock, monthly spending
PASS multiple lines, groups, saved template reuse, multi-copy, move, soft delete
PASS item search and return, dashboard deadlines, quick event, calendar completion and duplication
PASS quick memo, two-way note conversion, project template, summary, project spending
PASS payment, template and relation backup restore
PASS invalid payment rejected, both home list shortcuts
PASS viewport en 360/390/1280 · 7 routes
PASS viewport ja 360/390/1280 · 7 routes
PASS viewport ko 360/390/1280 · 7 routes
PASS batch all four modes, decimal quantities, grouped unit prices and 360px dialog
PASS quantity shown, totals stable on completion, 3 underlines, date size, hint, URL, priority removed and item return
PASS folder history, tab-separated amounts, invalid line prevents partial save, calendar tab return
PASS project to library to list history back, new list back, schedule editor and calendar back, template heading focus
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

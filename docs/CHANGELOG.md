# v1.2.3-r1 환율 고시 단위 정정

USD는 1달러당, JPY는 100엔당 원화를 입력합니다. 우리은행 고시 기준에 따라 IDR·VND·KHR도 100단위를 사용합니다. 조회는 소수점 최대 한 자리이며 입력 원본 정밀도를 보존합니다. v1.2.3의 저장 단위가 이미 은행 고시 단위이므로 재입력이나 DB 변환이 필요 없습니다. 아래는 이전 배포 기록입니다.

# DAYBOX 변경사항

## v1.2.3 · 2026-12-09

- 홈 카드 설정을 표시 여부와 연결 대상 선택으로 간소화했습니다. 연결한 리스트는 완료 개수, 메모는 본문, 프로젝트는 연결 자료 수를 표시합니다. 긴 선택 목록에서는 검색할 수 있습니다.
- 리스트 목록의 검색과 새로 만들기를 한 줄로 배치했습니다. 일반형·계산형 상세에서 빠른 입력을 항목 위로 이동하고 수량과 단가에 고정 라벨을 추가했습니다. 계산형에서는 저장 전에 항목 합계를 확인할 수 있습니다.
- 예산을 접고 펼칠 수 있고 PC 계산형 상세는 두 열로 표시합니다. 순서 편집 중 항목 체크와 내용 편집을 잠급니다. 단일 리스트 항목을 삭제하면 실행 취소를 제공합니다.
- 모든 외화는 1단위당 원화로 입력합니다. 사용 중인 통화와 저장된 환율을 먼저 보여 주고 다른 통화를 추가할 수 있습니다. 미설정 환율이 있을 때 환율 설정을 열면 첫 누락 통화로 이동합니다.
- 프로젝트와 리스트 세부 항목을 통합 검색합니다. 검색 또는 프로젝트에서 자료를 열면 원래 화면으로 돌아가는 버튼을 제공합니다. 프로젝트 연결 탭은 세 칸을 사용합니다.

## v1.2.2 · 2026-12-09

- 일반형·계산형 리스트가 빠른 입력창과 상세 편집창을 공유합니다. 계산형 빠른 입력에서 수량과 단가를 함께 저장합니다.
- 환율 설정과 순서 편집을 한 줄에 배치했습니다. 환율 조회·미리보기는 소수점 최대 한 자리, 편집·계산은 기존 정밀도를 유지합니다. 엔화 전용 1,000엔 미리보기를 제거했습니다.
- 환율이 없는 항목이 있으면 부분 합계와 제외 건수를 표시합니다. 금액·수량·환율 오류는 해당 입력란에서 안내합니다.
- 설정에 홈 카드 순서 편집 모드와 자료 선택 팝업을 추가했습니다. 휴지통의 바로가기는 전체 목록으로 연결하고 복원 시 원래 연결을 사용합니다.
- 기기에 설치된 Pretendard를 우선 사용하고 Noto Sans KR 글꼴 일부를 오프라인용으로 포함했습니다.

## v1.2.1
- 홈 프로젝트 카드를 카드 영역의 전체 너비로 표시합니다. 기존 홈 설정과 바로가기를 유지합니다.
- 메뉴 제목·본문·입력 컨트롤·팝업에 같은 시스템 글꼴을 적용합니다.
- 외화의 은행 고시 단위당 원화 금액을 직접 입력합니다. USD는 1달러, JPY와 VND는 100단위입니다. 1,000엔 환산액도 함께 표시합니다.
- 기존 환율은 원래 정밀도로 계산하고, 변경한 통화만 새 입력 단위로 저장합니다.

## v1.2.0 UNIFIED EXPERIENCE · 2026-12-08

- 하단 메뉴를 홈·일정·메모·리스트·프로젝트·설정으로 구성했습니다. 통합 리스트에서 일반 체크리스트와 계산형 리스트를 함께 관리합니다.
- 새 리스트는 계산 OFF로 시작합니다. 생성·편집·상세 화면에서 계산을 전환할 수 있습니다. 계산 기능과 수량 사용은 개별 설정입니다.
- 기존 일반 리스트와 계산 자료를 ID 단위로 이전합니다. 동명 폴더, 즐겨찾기, 프로젝트 및 최근 자료 연결을 보존합니다.
- 1,000원당 외화 수량을 입력하고 1,000원·10,000원·100,000원 미리보기를 확인한 뒤 적용합니다. 외화 기준 리스트와 기존 환율을 지원합니다.
- 금액·환율을 정수와 분수로 계산해 합계가 나온 뒤 통화 자릿수에 맞게 표시합니다.
- 기존 형식 1 전체 백업의 복원과 새 형식 2 백업의 재복원을 지원합니다. 오프라인 앱 캐시를 v1.2.0으로 갱신했습니다.

## v1.1.2 — Premium Interaction
- Shared asynchronous confirmation, input, error and choice dialogs; folder management sheet; themed existing dialogs; status and folder-order toast.
- No database schema changes.

## v1.1.1 — Premium Refinement
- Compact home, project count, monochrome recent links, localized upcoming date and D-day, mobile navigation spacing.

# v1.1.0 — Premium design
Shared editorial palette, typography stacks, controls, library filters, home widgets, detail surfaces and dialogs. Existing data schema and feature logic retained. Local system fonts only; physical device QA pending.

## v0.2.4
- Entire home widget is a native navigation link.
- Dark home cards have distinct surfaces and borders; typography and database unchanged.

## v0.2.2
- Folder navigation and flat memo view, saved preference.
- Save and finish button waits for database transaction.

# Changelog
- 0.1.0: Foundation, settings, navigation, localization, IndexedDB, PWA shell.

## v0.2.0
Memo folders, autosave, photos, links, favorites, trash and memo search. Existing DB schema retained. Close all DAYBOX tabs after update to activate new service worker.

## v0.2.1
- Inline URL input, HTTPS normalization, validation and copy.
- Editorial monochrome dashboard and typography. Database unchanged.

## v0.2.3
- Korean editorial typography using local system serif and sans-serif font stacks. No database or memo logic changes.

## v0.3.0
Checklist CRUD, progress, templates, attachments, trash, exports. Item details use explicit save; calculation transfer deferred.

## v0.3.1
Checklist folders, full-card buttons, compact management menu, explicit duplicate options and completion labels.

## v0.3.2
- Dedicated checklist folder move screen; preserves list ID and items.
v0.3.3: folder radio selection and versioned assets

## v0.4.0
- Independent calculation lists, folders, exact decimal sums, manual FX, budgets, negative amounts, item details, exports and trash.
- Missing FX rates are excluded from the displayed partial total; budget remainder is hidden until rates are complete.
- Rates apply to the entire calculation list; changing base currency clears rates. Checklist-to-calculation transfer deferred.

## v0.4.1
- Per-calculation quantity switch; existing quantities retained. New calculations default off.
- Interior contrast, compact rows, total card and management menu styling.

## v0.4.3
- Reorganized memo, checklist and calculation interiors; quantity switch and totals, stale collapse write protection.

## v0.5.3
Calendar views, event editing, recurrence, exceptions, upcoming events and ICS export.

## v0.7.0
Full JSON backup with embedded photos, transactional restore, unified trash, startup cleanup and backup reminder.

## v0.9.1
- 가까운 일정 조회 기간 설정, 최근 메모 접근, 모바일 줄바꿈 보완.
- 이동된 반복 일정 예외 조회 보완, 잘못된 시작일 방어, LAN HTTP UUID 대체, 휴지통 정리 실패 시 초기화 지속.
- DB v1 및 15개 저장 영역 유지. 백업 포맷 유지.

## v0.9.1
Home widget order and target, recent records, memo formatting preview and folder deletion choice, calendar photo compression/removal, full recurring ICS export, desktop navigation. Future recurrence split migration remains pending; physical device tests pending.

## v0.9.2
- Rich memo editor with sanitized HTML and plain text previews; explicit folder deletion choices.

## v0.9.6
- Home calculation and project cards now use the same two-column layout as memo and list cards. Upcoming remains full width.
- Retains v0.9.2 memo changes pending user inspection.

## v0.9.6
- Read-only memo view with explicit Edit action.
- Atomic future recurrence split, count adjustment, exception transfer, attachment and project relation copy.
- Browser/device verification pending.

## v0.9.6
- 메모 열람 편집 버튼 배경 및 글자 대비 수정, 배포 안내 추가.

## v0.9.7
- Constrain native date/time controls; stack time fields on mobile.
- Preserve live editor selection and typing state during formatting toggles.

## v1.0.0 — 2026-12-06
- v0.9.7 사용자 최종 검수 승인 기반 정식 출시. 버전 및 캐시 식별자 갱신. DB 및 기능 변경 없음.

## v1.0.1 — 2026-12-06 (release candidate)
- Calculation details default to read mode.
- Manual ordering using up/down buttons for calculation/list cards (all view) and items (checklist completion groups retained).
- IndexedDB record fields preserve manual order in full backups. No schema change.
- Cache version updated.

### v1.0.1 revision 2
- Card and item reorder controls are available only in explicit edit mode.
- Preserve calculation edit mode during reorder refresh; reset on leaving detail.
- Checklist reorder remains within completion groups; card reorder remains in all-list view.
- Refresh shell cache revision.

### v1.0.1 R5
- Shared library toolbar and folder navigation button sizing across memo, checklist and calculation.
- Unified folder-list return label in Korean, English and Japanese.

## v1.0.1 R6
- Folder contents ordering in memo, checklist and calculation; separate folder header and collapsed management menu.

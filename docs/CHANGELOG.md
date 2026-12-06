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

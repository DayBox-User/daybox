# DAYBOX v1.3.0 · PC에서 GitHub Pages 업데이트

1. 평소 쓰던 앱이나 브라우저에서 전체 백업 JSON을 내려받고 파일을 확인합니다. 다른 기기의 자료도 따로 백업해 두세요. 기존 배포 커밋을 기록합니다.
2. DAYBOX_v1.3.0_PC_Full.zip의 압축을 풉니다. R1을 먼저 배포할 필요가 없습니다.
3. 공식 주소 https://daybox-user.github.io/daybox/ 에 연결된 저장소의 Settings → Pages에서 현재 배포 브랜치와 경로를 확인합니다.
4. 기존 index.html이 있는 경로에 index.html, manifest.json, service-worker.js 및 assets, css, js, locales 폴더의 내용을 덮어씁니다. 특히 js/workspace.js, js/list-tools.js, css/integration.css가 함께 올라가야 합니다. docs와 tests는 개발·검수용입니다. 저장소 설정과 CNAME 등은 유지합니다.
5. GitHub Desktop의 Changes 또는 웹의 Add file → Upload files에서 파일을 확인해 한 번에 커밋하고 올립니다. ZIP과 개인 백업 JSON은 게시 대상에서 제외합니다.

권장 커밋 문구

    DAYBOX v1.3.0 홈·프로젝트 개편과 마감일 연동, 결제 확정 및 월별 지출 추가

6. Pages 배포가 성공하면 기존 앱과 브라우저 탭을 모두 닫고 같은 주소를 온라인으로 다시 엽니다. 이전 버전이 남아 있으면 다시 모든 창을 닫고 앱을 엽니다. 설정 → 앱 정보에서 v1.3.0을 확인합니다.
7. 저장했던 사진·환율·예산·프로젝트·폴더를 확인합니다. 빠른 작성과 월별 지출을 시험하고, 설정 → 백업 및 복원에서 새 백업 파일을 검증합니다. 이후 비행기 모드에서 재실행합니다.
8. 빈 화면이면 배포 폴더 깊이와 누락된 모듈, Pages 빌드 결과를 확인합니다. 사이트 데이터 삭제는 로컬 자료를 지울 수 있습니다. 이전 버전으로 복구할 때는 MIGRATION.md를 참조하세요.

# PC에서 GitHub Pages 업데이트하기

1. **현재 데이터와 배포본을 보관하세요.** 평소 쓰는 각 기기에서 DAYBOX 설정 → 전체 백업 다운로드를 누르고 JSON 파일이 저장됐는지 확인하세요. GitHub의 현재 배포 커밋도 기록하세요.
2. PC에서 배포 ZIP의 압축을 풉니다. index.html이 있는 위치가 배포 루트입니다. ZIP 파일 자체를 업로드하면 앱이 갱신되지 않습니다.
3. 공식 주소 daybox-user.github.io/daybox/를 서비스하는 저장소를 열고 **Settings → Pages**에서 현재 배포 브랜치와 경로를 확인하세요. 기존에 사용하던 브랜치·경로 또는 Actions 배포 구성을 그대로 사용하세요.
4. **권장 방법은 GitHub Desktop으로 한 번에 반영하는 것입니다.** 해당 저장소를 열고 배포 브랜치로 전환한 다음, 압축을 푼 index.html, manifest.json, service-worker.js, assets, css, js, locales를 기존 배포 루트의 같은 위치에 복사합니다. docs와 tests는 자료 및 개발 검수용입니다. 예전 js/calculation.js는 이번 버전에서 js/checklist.js와 js/money.js로 통합되어 제거 대상입니다. 기존 저장소의 .github, CNAME 등 배포 설정은 그대로 두세요.
5. Changes에서 index.html, service-worker.js, 변경한 CSS와 JS가 함께 포함됐는지 확인합니다. 파일 목록을 검토하고 한 커밋으로 저장한 뒤 Push origin을 실행하세요. 웹 업로드 시에도 같은 배포 루트에서 Add file → Upload files로 파일과 폴더를 함께 올리세요. 이전 calculation.js 파일이 남아 있어도 v1.2.3-r1에서는 참조하지 않습니다.
6. 기존 Pages 배포 작업이 성공하면 온라인에서 DAYBOX를 엽니다. 열려 있던 앱과 탭을 모두 닫고 다시 열어 설정에 **v1.2.3-r1**, 홈 메뉴에 **홈·일정·메모·리스트·프로젝트·설정**이 보이는지 확인하세요.
7. 기존 계산 자료 하나를 열어 합계와 예산을 백업 전 기록과 대조하고, 계산을 끄고 다시 켜 보세요. 오프라인 준비 표시 후 네트워크를 끊고 재실행하세요. 각 휴대폰에서도 같은 순서로 확인하세요.

빈 화면이면 먼저 배포 루트에 index.html이 있는지, js와 locales 파일이 같은 커밋에 올라갔는지 확인하세요. 코드만 이전 버전으로 되돌려도 이미 이전된 기기의 데이터베이스 버전은 돌아가지 않습니다. 데이터 복구 절차는 MIGRATION.md를 참고하세요.

# 보안 정책 · Security Policy

## 신고 · Reporting

취약점은 공개 이슈 대신 GitHub의 **Security → Report a vulnerability**(비공개)로 알려 주세요.
Please report vulnerabilities privately via **Security → Report a vulnerability**, not in a public issue.

## 지원 버전 · Supported versions

각 배포처(VS Code Marketplace · Open VSX · Chrome 웹스토어 · Claude Code 플러그인)의 최신 버전만 수정
Only the latest published version of each distribution receives fixes.

## 동작 범위 · What keydocs does

| 항목 | 내용 |
|---|---|
| 네트워크 | 확장 · CLI · 훅은 요청 없음 No network requests |
| 파일 읽기 | 검사 대상, `node_modules`의 버전 · 타입, `keydocs.json`, JSP `include`가 가리키는 파일 |
| 코드 실행 | 검사 대상 코드는 실행하지 않음. CLI `--changed` · `--base`만 `git` 실행 |
| 파일 쓰기 | 사용자가 실행한 명령만: `--fix`, `upgrade --write`, `config --write`, `init`, 에디터의 고치기와 규칙 끄기. 훅은 임시 폴더에 버전 정보 저장 |

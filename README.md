# RAG-library (`connect-ai-rag` & 제이 도서관 목록)

`connect-ai-rag` (비주얼 바이브코딩 10강 · RAG 검색 AI 에이전트) 설치판과 제이 도서관 48개 묶음 메타데이터([packs.json](./packs.json))를 보관하는 저장소입니다.

> **참고**: 전체 48개 `.zip` 파일(약 62.95 GB)은 GitHub 파일 크기 제한(100 MiB)으로 인해 이 저장소에 포함하지 않고 제외(`.gitignore`)했습니다.

## 포함된 파일

- [`connect-ai-rag/`](./connect-ai-rag): `connect-ai-rag` v0.2.0 로컬 설치판 및 1~9강·도서관 검색 색인
- [`packs.json`](./packs.json): 제이 도서관 48개 묶음 목록, 크기, `sha256` 해시, Google Drive ID 목록

## 설치 및 도서관 등록 방법

### 1. 스킬 & 런타임 설치
```bash
npx ./connect-ai-rag install-skill
```

### 2. 제이 도서관 묶음 등록
- **온라인 다운로드(구글 드라이브)**:
  ```bash
  npx connect-ai-rag pull all --yes
  ```
- **이미 내려받은 `.zip` 파일이 있는 폴더에서 등록**:
  ```bash
  npx connect-ai-rag add-pack <zip-파일-또는-폴더>
  ```

### 3. 상태 확인 및 검색
```bash
npx connect-ai-rag doctor
npx connect-ai-rag packs
npx connect-ai-rag find "금색 로고 오프닝"
```

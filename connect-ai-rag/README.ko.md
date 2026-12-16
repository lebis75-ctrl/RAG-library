# connect-ai-rag · RAG 검색 AI 에이전트

**CONNECT AI LAB 이 만든 오픈소스 · 비주얼 바이브코딩 10강**

모으고, 받고, RAG 로 찾고, 가져와서 쓰고, 스킬로. 1강부터 9강까지 만든 것 전부와 **제이 도서관**(3D 모델, 재질, HDRI, 코드로 만든 예제 영상과 프롬프트, 모션 키트 코드)을 한 번에 찾아요. 찾은 것마다 그림, 말할 문장, 라이선스, 시작 명령이 같이 나오고, `use` 가 진짜 파일을 내 프로젝트로 출처와 함께 복사해요.

## 시작

```bash
npx connect-ai-rag install-skill
```

강의 자료실의 설치판 zip(`00_connect-ai-rag-설치판-0.2.0.zip`, 6 MB)을 받았다면: 풀고 `npx ./connect-ai-rag install-skill`

그다음 AI 에이전트(Claude Code, Codex, Cursor, Gemini CLI, Antigravity)에게:
- 「10강 RAG 로 금색 로고 오프닝 찾아서 우리 빵집 이름으로 만들어 줘」
- 「10강 RAG 로 비 오는 가게 블렌더로 만들어 줘」
- 「나무 바닥 재질이랑 노을 HDRI 찾아서 써 줘」
- 「지도로 보여줘」

## 제이 도서관 묶음 (자료실)

킷은 작아요 (검색, 스킬, 지도, 목록만). 검색은 설치하자마자 14,934개 전부에서 돼요. 진짜 파일은 종류별 zip 묶음 48개로 강의 자료실(구글 드라이브)에 있어요.

1. 먼저 전부 받아 두기: `npx connect-ai-rag pull all --yes` (약 63 GB, 그만큼 빈 공간 필요. 끊기면 같은 명령으로 이어 받기, sha256 확인)
2. 또는 드라이브 폴더를 통째로 받아 풀고: `npx connect-ai-rag add-pack <그 폴더>` (안의 묶음 zip 전부. zip 이나 폴더 여러 개도 돼요)
3. `npx connect-ai-rag find "로우폴리 나무" --lib` → `npx connect-ai-rag map "로우폴리 나무"` (지도에 불이 켜짐) → `npx connect-ai-rag use <id> 내프로젝트 --open` (복사한 폴더가 열려요)

`npx connect-ai-rag packs` 로 목록과 크기. 하나만: `npx connect-ai-rag pull <묶음>`.

## 명령

```bash
npx connect-ai-rag find "금색 로고 오프닝"                          # 강의 + 도서관, 미리보기와 시작 명령
npx connect-ai-rag find "녹슨 금속" --lib --kind material           # 도서관 재질만
npx connect-ai-rag adapt L7:example/02-night-shop my-shop --say "비 오는 밤, 우리 빵집 간판"
npx connect-ai-rag use lib:polyhaven:hdri/belfast_sunset my-shop     # HDRI 파일 + from.json + CREDITS.md
npx connect-ai-rag map "네온"                                       # 3D 별자리 지도, 찾는 말에 불이 켜짐
npx connect-ai-rag open "분해되는 커피 머신"                          # 강의 예제를 그림으로 고르기
npx connect-ai-rag meaning on                                     # 뜻 검색 켜기 (로컬 모델, 한 번 ~290 MB)
npx connect-ai-rag doctor                                         # 강의 도구, 묶음, 에이전트 상태
```

## 찾는 방법

- 단어: BM25. 한국어는 두 글자씩, 한영 단어장 790개로 영어 이름도 찾아요. 설치, 다운로드 없이 바로.
- 뜻(선택): multilingual-e5-base 를 transformers.js 로 내 컴퓨터에서. 강의 벡터는 킷에, 도서관 벡터는 각 묶음에 들어 있어서 모델로 다시 계산하지 않아요. 단어 순위와 뜻 순위를 합쳐요(RRF).
- 정확도: `node tests/eval.mjs` (강의 30), `--holdout` (처음 보는 15), `--library` (도서관 16).

## 라이선스

CC0 은 자유. CC BY 묶음(Poly Pizza CC BY, Scenario, Google Scanned Objects 등)은 쓰면 `CREDITS.md` 의 한 줄을 영상 설명이나 페이지 아래에 꼭 넣어 주세요. `use` 가 프로젝트에 CREDITS.md 를 써 줘요. CMU 모션 캡처는 다시 나눠 줄 수 없어서 목록(출처 링크)만 있어요.

내 컴퓨터 밖으로 나가는 것 없음. 계정, API 키 필요 없음.

---
name: connect-ai-rag
description: RAG search AI agent of CONNECT AI LAB (비주얼 바이브코딩 10강, "10강 RAG"). One local search over everything the course made in lessons 1-9 (examples, catalog items, practice prompts with real results, textbook prompts, homework, 347 credited community works, the 9강 Chase AI Blender → three.js steps) plus 제이 도서관, Jay's shareable library (about 14,000 3D models, materials, HDRI environments, code-made example videos with their prompts, Remotion motion kit code) that comes as downloadable packs. It finds the best start, shows it with its preview, copies the real files into the project with credit, adapts them to the user's brand, product or story, and builds with the right lesson tool. Use when the user says "10강", "10강 RAG", "내 RAG에 추가해 줘", "내 도서관에 넣어 줘", "RAG로 찾아서", "RAG 로 찾아 줘", "예제 찾아 줘", "이런 거 전에 강의에 있었나", "비슷한 예제로 내 것 만들어 줘", "도서관에서 찾아 줘", "3D 모델 찾아 줘", "재질", "HDRI", "지도로 보여줘", "다 보여줘", "find me an example like", "which lesson had", "start from a course example", "find a 3D model / material / HDRI", or describes a video, page, card or 3D thing they want and does not know which tool, example or asset fits. Example asks: 「10강 RAG로 금색 로고 오프닝 찾아서 우리 빵집 걸로 만들어 줘」, 「10강 RAG로 비 오는 가게 블렌더로 만들어 줘」, 「나무 바닥 재질이랑 노을 HDRI 찾아서 써 줘」.
---

# RAG 검색 AI 에이전트 (connect-ai-rag)

The kit is at `<kit>`. Run it as `node "<kit>/bin/cli.mjs"` (below: `RAG`). Everything runs on this computer. The index already knows all 14,934 items (lessons 1-9 + 제이 도서관), so search works right after install; word search needs nothing, meaning search uses a local model after `RAG meaning on`. The real library files live in `~/.connect-ai/rag/library/` once downloaded (students download everything first with `RAG pull all --yes`, about 63 GB).

## The loop: find → open → get → use → adapt → build → credit

1. **Find first, never guess.** `RAG find "<the user's own words>" --k 8` (Korean is fine, keep their words). It searches lessons 1-9 and 제이 도서관 together.
   - Lesson examples only: `--lesson 5,7` or `--type example,recipe,practice`.
   - Assets only (3D model, material, HDRI, example video, code): `--lib`, narrow with `--kind model|material|hdri|example|code`.
   - `--json` gives the same hits as data (fields `pack`, `pulled`, `license`, `start`).
   - Nothing fits? Search again with other words or in English before saying there is nothing.
2. **Open what you found, right away.** After every find that has hits, run `RAG map "<the same words>"`: the 3D map opens with the hits lit, each star with its preview, licence and credit. Then in chat show the best 3 to 5: title, where (lesson or 제이 도서관 pack), the sentence to say, licence and credit. One search can mix: a gold logo might be a three.js wordmark (5강), a Blender logo film (7강) or a deck opening (8강); offer the best two and say why in one line each. (`RAG find ... --page` also writes an HTML sheet with pictures.)
3. **The user wants the file: `RAG use <id> <project folder> --open`.** It copies the asset into `<project>/assets/<id>/`, writes the credit to `<project>/from.json` and `<project>/CREDITS.md`, and opens the copied folder in Finder (Mac) or Explorer (Windows). With no project yet, use `./10강-rag-files`. For a lesson item, `RAG adapt <id> <folder> --say "<the user's sentence>"` makes a start folder with that lesson's tool (or starting JSON + PROMPT.md + ADAPT.md when the tool is missing), then open that folder the same way (`open <folder>` on Mac, `explorer <folder>` on Windows).
4. **Pack not downloaded yet** (a hit says `묶음: <pack> (아직 안 받음)`, or `use` says so):
   - Everything at once (what the course asks): `RAG pull all --yes` (about 63 GB, needs that much free disk; resumes and skips what is already there, checks sha256).
   - Only this pack: `RAG pull <pack>`; over 500 MB tell the user the size and ask first, then add `--yes`.
   - Downloaded the Drive folder in the browser instead: `RAG add-pack <that folder>` adds every pack zip inside it (also takes several zips or folders).
5. **Adapt, do not copy.** Change words, colours, numbers, product and brand to the user's; keep the structure that made the example good.
6. **Build with the lesson tool** (commands in `ADAPT.md`), using the copied asset (e.g. load the GLB in three.js or import it in Blender, use the HDRI as the world light, apply the material maps). Look at the result yourself, fix what looks wrong, then show the user the file and where it is.
7. **Credit.** CC BY items: put the credit line from `CREDITS.md` in the video description or page footer. Community items: keep the credit; code is reused only when the licence says MIT, Apache, BSD or CC0, "idea" items are rebuilt in our own code.

## See everything
- 「지도로 보여줘」, 「다 보여줘」, "show me everything", "browse": `RAG map` opens a 3D star map of every item (lessons and 제이 도서관 as their own region; packs not downloaded yet are dim). `RAG map "<words>"` opens it with those matches lit. Click a star for its preview and start command.
- `RAG open "<words>"` opens the picture grid of lesson items. `RAG stats` counts by lesson, type and pack.

## If something is missing
- Lesson tool missing: `RAG doctor` shows the one-line install for each lesson. Ask before installing.
- 9강 (Blender → three.js) uses Chase AI's skills blender-by-parts and blender-to-web (MIT, credit 「방법과 스킬: Chase AI (MIT)」); `RAG show L9:skill/blender-by-parts` has the install line.
- 「이 모델 내 RAG에 추가해 줘」, 「이 폴더 내 도서관에 넣어 줘」, "add my models": `RAG add <file or folder>` (one item per model, HDRI or texture file, title from the file name, preview made with headless Blender when it is installed; files stay where they are, `--copy` puts a copy under `~/.connect-ai/rag/mine/`). Then confirm with `RAG find "<file name or words>" --type mine` and show it on the map with `RAG map "<words>"` (내 자료 cluster). `RAG use <id> <folder> --open` copies it into a project like any library item.
- A finished project folder as one item: `RAG add <folder> --one --title "<name>"`. `RAG mine` lists 내 자료, `RAG mine rm <id>` removes one.

## Rules
- Real paths only: every hit carries its preview and start command; say "I did not find it" rather than invent an example or asset.
- Never upload the user's files anywhere. No API keys needed. Never download a pack over 500 MB without the user's yes.

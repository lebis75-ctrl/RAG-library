# connect-ai-rag · RAG search AI agent

**CONNECT AI LAB open source · 비주얼 바이브코딩 lesson 10**

Collect, download, search with RAG, bring it in, as a skill. One search over everything the course made in lessons 1 to 9 and **Jay's library** (3D models, materials, HDRI environments, code-made example videos with their prompts, motion kit code). Each hit gives the picture, the sentence to say, the licence and the start command; `use` copies the real files into your project with their credit.

## Start

```bash
npx connect-ai-rag install-skill
```

From the course library installer zip (`00_connect-ai-rag-설치판-0.2.0.zip`, 6 MB): unzip, then `npx ./connect-ai-rag install-skill`.

Then tell your AI agent (Claude Code, Codex, Cursor, Gemini CLI, Antigravity): *"10강 RAG 로 금색 로고 오프닝 찾아서 우리 빵집 이름으로 만들어 줘"*, *"find a wood floor material and a sunset HDRI and use them"*, *"show me everything on the map"*.

## Library packs

The kit stays small (search, skill, map, catalog). Search covers all 14,934 items right after install. The real files come as 48 per-category zip packs from the course library (Google Drive):

1. Download everything first: `npx connect-ai-rag pull all --yes` (about 63 GB, needs that much free disk; run it again to resume; checks sha256)
2. Or download the whole Drive folder, unzip it, then `npx connect-ai-rag add-pack <that folder>` (adds every pack zip inside; several zips or folders also work)
3. `npx connect-ai-rag find "low poly tree" --lib`, `npx connect-ai-rag map "low poly tree"` (map opens with the hits lit), then `npx connect-ai-rag use <id> my-project --open` (opens the copied folder)

`npx connect-ai-rag packs` lists packs and sizes. One pack only: `npx connect-ai-rag pull <pack>`.

## Commands

```bash
npx connect-ai-rag find "gold logo opening on a black mirror"      # lessons + library, previews and start commands
npx connect-ai-rag find "rusty metal" --lib --kind material          # library materials only
npx connect-ai-rag adapt L7:example/02-night-shop my-shop --say "rainy night, my bakery sign"
npx connect-ai-rag use <library id> my-project                       # the file + from.json + CREDITS.md
npx connect-ai-rag map "neon"                                        # 3D star map of everything, matches lit
npx connect-ai-rag meaning on                                        # meaning search (local model, ~290 MB once)
npx connect-ai-rag doctor                                            # lesson tools, packs, agents
```

## How it searches

- Words: BM25 over titles, sentences, tags and descriptions; Korean split into two-letter pieces; a 790-word Korean to English list. No install, no download.
- Meaning (optional): multilingual-e5-base through transformers.js on your computer. Lesson vectors ship in the kit, library vectors ship inside each pack, so nothing is re-embedded. Word and meaning ranks are fused (RRF).
- Accuracy: `node tests/eval.mjs` (30 lesson questions), `--holdout` (15 unseen), `--library` (16 library questions).

## Licences

CC0 is free. CC BY packs (Poly Pizza CC BY, Scenario, Google Scanned Objects and others): put the credit line from `CREDITS.md` in your video description or page footer; `use` writes CREDITS.md into your project. CMU motion capture cannot be redistributed, so it is listed with its source link only.

Nothing leaves your computer. No account, no API key.

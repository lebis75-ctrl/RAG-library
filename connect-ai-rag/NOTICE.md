# NOTICE

connect-ai-rag (MIT, CONNECT AI LAB) ships no third-party code. What it uses or points to:

| What | Licence | How |
|---|---|---|
| transformers.js (`@huggingface/transformers` 4.3.2) | Apache-2.0 | Not bundled. `connect-ai-rag meaning on` installs it into `~/.connect-ai/rag/engine` |
| multilingual-e5-base (intfloat), ONNX conversion `Xenova/multilingual-e5-base` | MIT | Not bundled. Downloaded once from Hugging Face on first meaning search; `data/vectors.i8` holds our own document vectors made with it |
| ONNX Runtime (via transformers.js) | MIT | Installed with transformers.js |
| Index text and previews | MIT (CONNECT AI LAB) | Titles, descriptions and preview stills of our own lesson tools (connect-ai-video-motion, connect-ai-motion, connect-ai-three, connect-ai-blender, connect-ai-slides-web, connect-ai-parts) |
| Community items (lesson 5, 7, 8 libraries) | Each item's own (shown per hit) | Only name, a one-line description, author, link and licence, as already credited in those lesson tools. No code from them is in this kit. Items marked "idea" are rebuilt in our own code, never copied |
| 9강 steps and skills | MIT (Chase AI, github.com/cth9191/blender-to-web) | Only step names, our practice prompts and the install line, credited 「방법과 스킬: Chase AI (MIT)」. The skills are installed from their repo, not bundled |
| 제이 도서관 catalog (`data/catalog.json`, `data/map.js`) | Each item's own (CC0, CC BY 3.0/4.0, PD-NASA, MIT own work) | Names, tags, licence, credit and source link only. The files come in separate packs with `CREDITS.md` per pack; CC BY items must be credited when used. CMU mocap is listed with its link, never redistributed. Jay's own and OPCT files are not included |
| Korean word list additions | MIT (CONNECT AI LAB) | Copied from the CONNECT AI 도서관 lexicon (same authors) |

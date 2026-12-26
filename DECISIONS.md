# ECHO: Decisions Log

Format for each entry: **Context → Options → Decision → Evidence → Revisit if...**

---

## 001: Run everything locally with Ollama
**Date:** 2026-11-02
**Context:** No budget for hosted inference or servers.
**Options:** Hosted API, rented GPU, local Ollama.
**Decision:** Local Ollama behind a model gateway, so the backend can be swapped later.
**Revisit if:** local latency makes the beta unusable.

## 002: Modular monolith, not microservices
**Context:** Solo developer, one laptop.
**Decision:** One TypeScript backend with clear module boundaries.
**Revisit if:** a component needs to scale or deploy independently.

## 003: Private memory only, scoped by user and character
**Context:** Shared world memory adds evidence validation, moderation and injection risks.
**Decision:** Implement private memory only. Keep a `scope_type` field so shared memory can be added later.
**Revisit if:** the beta has enough users for shared effects to be visible.

## 004: Postgres with pgvector in Docker
**Date:** 2026-11-02
**Context:** Need relational data and vector search for memories, on one laptop with limited RAM.
**Options:** Separate vector database, pgvector inside Postgres, SQLite plus a vector extension.
**Decision:** Postgres with pgvector in one container. One store keeps memory queries and access control in one place.
**Details:** Port bound to localhost only; password required via `.env` (`.env.example` committed); extension enabled in the first migration; no restart policy, so it doesn't use RAM during benchmarks.
**Revisit if:** vector search becomes slow at my real memory counts (measure in Phase 4).

## 005:
**Date:** 2026-11-02
**Evidence:** Two migrations applied: `init` (enables the vector extension, 0.8.7) and `add_core_tables` (User, Character, Conversation, Message, ModelCall). The first migration was empty apart from the extension because I generated it before adding models; I fixed it with a second migration instead of editing an applied one.
**Note:** `prisma migrate dev` does not generate the client in v7, so `prisma generate` runs separately (and in `postinstall`).

## 006: Embedding model: mxbai-embed-large (1024 dims)
**Context:** Memory retrieval needs an embedding model, and its dimension fixes the vector column size.
**Options:** nomic-embed-text (768 dims), mxbai-embed-large (1024 dims), each with and without prefixes.
**Decision:** mxbai-embed-large, queries prefixed, memories not prefixed.
**Evidence:** 12 answerable queries, 12 memories. Recall@3 12/12 vs 11/12 for nomic; score gap ~0.20 vs 0.09-0.13. About 25-29 ms per text for all variants. Small test, differences of one query are not significant.
**Design note:** Indirect queries (Whiskers cafe -> cat allergy) fail on every model. Always-include rule for high-importance memories (Phase 4).
**Revisit if:** Phase 3 retrieval evals on real extracted memories disagree, or RAM pressure from the 1024-dim model matters.

## 007: Characters defined in code, seeded into the database
**Context:** Character prompts change often while I tune them, and they need to be versioned.
**Decision:** Definitions live in `src/lib/characters.ts` (typed, tested) and `prisma db seed` upserts them. Shared rules (reply length, AI disclosure, crisis behaviour) are added by the prompt assembler, not stored per character.
**Dev user:** a seeded `dev-user` lets me test chat before auth exists. Remove it when login arrives in Phase 2.
**Revisit if:** non-developers need to edit characters (Phase 2+ creator tools).

## 008: Anti-invention measures for character replies
**Context:** With no facts to state, the character invents names, times and clues (observed in smoke tests).
**Changes:** world case file, `knows` lines per character, rules against inventing, fallback for missing details (prompt v4). Then true answers added to the case file for the questions players ask (last witness, badge, footage), and a closed-world line (prompt v5).
**Evidence (llama3.1:8b, Mira, temp 0.3, 24 replies, fixed seeds):** The names/numbers check flagged 5/24, but a hand count found about 11/24 hard inventions. Questions the case file answers improved (last witness: 2/4 inventing to 0/4). Questions it does not answer still invented (8/12 on the three unseen ones). Repeated defaults ("Elara Vex", "22:47") suggest learned defaults, not random improvisation.
**Metric fixes:** now also flags number words and quotation marks. Plain-word invented clues still need hand labelling (hard/soft).
**Decision:** chat temperature 0.3 (provisional). Reply model undecided pending the same check on qwen2.5:7b. Closed-world line tested next on six unseen questions.
**Revisit if:** replies read as flat at 0.3, the held-out group stays high, or the Phase 5 harness shows a different rate.
**Idea for later:** store a hash of the final prompt text with each model call, so a prompt change can never go unrecorded.

## 09: Retrieval needs a fallback line, and facts must be atomic
**Evidence:** probe 2 (218 facts, top 5): the expected document came back for 57/57 questions, with 0 permission violations. Scores measure topic closeness, not whether an answer exists: off-topic questions scored up to 0.51 and on-topic ones as low as 0.50 (first-person questions such as "What are you afraid of?"). A multi-idea bullet (audit, relay address, unknown) lost its ranking until split into three.
**Decision:** cut-off lowered to 0.40 (floor for nonsense only); the knowledge block always ends with a line telling the character to say it does not know when the facts do not answer. Content bullets carry one idea each.

## 010: Facts travel in the last message, not the system prompt
**Decision:** the system prompt (shared rules and character identity) is identical for every question so Ollama can cache it; retrieved facts and the player's message go in the final user message. The per-character `knows` list and the static world file are replaced by retrieval.
**Revisit if:** the model ignores facts placed in the user turn.

## 011: Retrieval-based prompt, first end-to-end measurement
**Evidence (llama3.1:8b, Mira, temp 0.3, 72 replies, one hand labeller):** 4 hard inventions (5.6%, 95% interval roughly 2-13%), 7 borderline, 4 soft, 57 clean. On 6 questions with no matching fact: 1 hard in 24 (an invented head of Internal Affairs). The invention script flagged 8: 3 real, 5 false; it missed 2 of the 4 hard cases. Prompt 376 tokens (was 510). The no-information block never fired (0/18): in-world questions are always near some fact, so strictness rests on the fallback line.
**Problems found:** an invented memory ("two days since we last spoke"); prompt leakage ("the information provided"); one document's bullets crowding out Mira's own knowledge; terse, repetitive voice.
**Changes:** explicit "nothing remembered" line, reworded fallback, at most three facts per document, quote check ignores wrapped replies.
**Rerun (rag-v2):** [add the summary line]
**Caveat:** the old held-out questions are no longer held out, because content was written after they failed. Parked for Phase 5: reply check, model comparison, trust gate.

## 012: Streaming chat endpoint
**Context:** A reply must stream, be saved, be logged, and not overload one laptop.
**Decision:** `POST /api/chat` is a route handler that streams newline-delimited JSON events (queued, start, delta, done, error). One generation runs at a time through an in-process queue. An empty reply row is created first so the gateway can link its log row to it, and the final or partial text is saved in a `finally` block. Conversation ownership is checked inside the database query. The browser disconnecting aborts generation.
**Evidence:** curl shows the full event sequence; a follow-up with the returned conversationId reuses the conversation; an unknown id returns "conversation not found" and an empty message returns "invalid request". ModelCall rows link to messages. Prompt about 400 tokens; first token 32.7 s cold (model load) and 6.0 s warm with history.
**Open:** the 6.0 s may mean the two models evict each other (to check with `ollama ps` and `OLLAMA_MAX_LOADED_MODELS`). Queue, abort and 404 status checks still to confirm.
**Revisit if:** more than a handful of simultaneous users, or the queue moves to Temporal.

## 013: Two zones of truth, and characters with a life
**Experiment 1 (prompt hash 8f59aad6, llama3.1:8b, temp 0.3 and 0.6, 104 replies each, one hand labeller):** characters ask questions (203/208) and use life facts when retrieved, but about two thirds of replies to questions with no matching fact contained a hard invention (rag-v1: 1 of 24). Temperature made no visible difference. Replies were 50-66 words (12-13 s). Causes found: persona facts were not retrieved for casual questions, so the model invented biography; the instruction never to answer with a bare "I don't know" pushed it to fill gaps; the same closing question repeated in nearly every reply; stage directions in parentheses did not match the UI.
**Decision:** strict world facts and strict biography (retrieved "About you" block); reactions, opinions and humour free; at most one question, about half the time; temperature back to 0.3; parentheses styled as actions.
**Experiment 2:** (add rag-v4 results)
**Stopping rule:** if experiment 2 misses the invention criterion, ship the strict wording and move to the memory engine.

## 014: Conversation metrics are noisy, and the blocking check had a hole
**Evidence:** four runs with the same prompt hash and seed gave 42 to 57 average words, 2 to 4 of 14 replies ending in a question, and 1 to 5 stock phrases. Prompt versions 2 and 3 are indistinguishable within that spread. The blocking check reported 0 while a reply carried "*stands up, blocking the player's path*".
**Decisions:** every comparison uses five seeds and reports the range. Checks read actions as well as speech. Situational rules go next to the player's message as scene notes decided by code (stance now, player role next). Content for visitors (newcomer guide and city tips) added so she has true things to say about the city.

## 015: Scene notes unproven; format is enforced in code
**Evidence (5 seeds, 14 replies each, notes off vs on):** every metric difference lies inside the seed-to-seed range (for example stock phrases 3 [2-5] vs 2 [0-4]). Notes on: 0 of 70 replies tried to stop the player leaving; notes off: 1 of 70. About 10 of 14 replies contain more than one action despite the "at most one" rule, in both conditions.
**Decisions:** keep scene notes, unproven (the Phase 5 judge decides). Enforce at most one action in code with a streaming filter, since the model ignores format rules. Search with the last reply as context when the player's message is under four words.

## 016: Product framing: a cinematic experience with a chosen path
**Decision:** every player starts as a newcomer. The experience is a fusion of game and cinematic experience: relationships with the characters, discovering Aetheria, and a free choice between helping with the mystery or making their own story. Characters follow the player's interest, and share case details only with trust. Openings are short scenes. Path and trust become state in the story engine (Phase 6), and relationship memory arrives in Phase 3.
**Evidence (scenario D, 5 seeds):** the newcomer role note made replies about 40% longer (48 [45-50] to 68 [64-72] words), changed tone (welcoming, warm goodbye, no accusations in the replies I could see), and left questions and blocking unchanged.
**Next:** shorten replies by stopping generation after a set number of sentences (also saves time), and persist the path state.

## 017: Reply length enforced in code
**Evidence:** replies averaged 68 words and 12-13 s in the live chat although the prompt asks for 2 to 4 short sentences.
**Decision:** a streaming sentence limiter cuts the reply after three sentences and stops reading, which closes the stream so Ollama stops generating. Ellipses, decimals and action text are not counted as sentence ends. **Result:** (add the new reply times)

## 018: Extraction needs an eval, because a wrong memory costs more than a missing one
**Evidence:** extract:smoke with prompt v3 scored 4/6 and wrote one wrong memory ("Daniel's brother works at the docks": the cousin works there and the player is Daniel's brother). Extraction eval (7 conversations, 15 planted facts, llama3.1:8b): base prompt 11/15, 0 wrong, 6 extras; v3 10/15, 1 wrong, 8 extras. Two seeds gave identical results at temperature 0. Neither prompt met the bar (13/15, 0 wrong).
**Decision:** the base prompt is the default; the extraction prompt and model stay replaceable and are tested by this eval. Build the pipeline now.

## 019: Memory pipeline, slice 1
**Decision:** a quiet-time job (five minutes) reads each conversation's new messages, extracts memories, saves each with its embedding in one transaction, skips near-duplicates (similarity 0.9, provisional) among that user's memories of that character, and moves its position marker only on success, so it is safe to repeat. Memory status is active, superseded or deleted. It is a plain function now and will be scheduled by Temporal later.

## 020: A memory must carry a quote the player really wrote
**Evidence:** reading 12 of 57 stored memories from real chats: duplicates that slipped past the 0.9 threshold, a wrong type (a need stored as a promise), and memories nothing in the pasted conversation supports (a made-up age, job and character name).
**Decision:** extraction returns an `evidence` quote; code drops any memory whose quote is not in the player's words or whose names and numbers the player did not say (world names from the content are allowed). The quote is stored, so the memory page can show why it exists. Misreadings with a real quote still pass; the extraction eval measures them.
**Result:** (add the eval summary and the re-extraction result)

## 021: A real quote does not prove support; importance moves into code
**Evidence:** re-extraction of real chats: 8 of 15 memories correct. Wrong ones carried real quotes that did not support them ("prefers a quiet place" from "Great see you in the evening"; "prefers 6PM" from "So 6PM then??"; "frustrated" from the joke "girl chill"). Seven of 15 were rated importance 5 by the model. The age and job I suspected were invented were in fact real, and grounding correctly kept them.
**Decision:** a second model check asks whether the quote supports the memory, measured on 17 labelled cases first (agreement and kappa). Importance is calibrated by rules (health 5, names and family 4, promises 4, job and age 3, moods 2 unless a fear, temporary states capped at 2) and memories under 3 are not stored.
**Result:** (add the verify:eval summary and the re-extraction)

## 022: Verifier passes; grounding by exact quote destroyed recall on real chats
**Evidence (verify eval, 17 labelled cases, my labels):** agreement 15/17, kappa 0.76, 0 false accepts, 2 false rejects, 38 s. Real extraction run over 14 chats: 9 memories saved. About a third of the drops were right (Mira's statements and inventions stored as player memories). In one chat all nine correct memories, including the name and the cat allergy, were dropped as "not grounded", and "8:00" was mangled to "800" by a punctuation bug.
**Decision:** keep the verifier; grounding now ignores speaker labels, allows "..." and quotes across messages, keeps times intact, and reports why it dropped a memory and what the quote was; plans and mornings count as temporary. A real chat is now a regression scenario.
**Result:** (add the eval and re-extraction)

## 023: The quote requirement is reversed; one pipeline serves the job and the eval
**Evidence:** with required quotes, the extraction eval found 10/15 (base: 11/15) at 37% more time, and in real chats true memories were lost because the model's quote differed from the player's wording ("I am 26 years old" vs what was written) or because the verifier judged a true memory by a short quote and said unsupported ("brother spent last summer"). The details check (every name and number must come from the player) correctly dropped "District Three" and "26"-style inventions, and the verifier (agreement 15/17, kappa 0.76, 0 false accepts) rejected the misreadings.
**Decision:** extraction returns no quote. Grounding checks details, the verifier sees everything the player said, importance is set by rules, and the "you said" text is the player message that best matches the memory, found in code. refineMemories holds the chain and is shared by the job and the eval.
**Result:** (add the eval and the re-extraction)

## 024: The verifier must be tested on production-shaped input
**Evidence:** verify eval on 17 short quotes: 15/17, 0 false accepts. In production the verifier got the whole conversation and rejected "The player prefers working alone on cases" for the words "I prefer working alone on cases", and dropped true memories that depend on the character's line before a correction ("that's my cousin"). The model also wrote one memory twelve times ("not aware of the head of the council"). Real-chat extraction with the verifier: precision good (no Azure, District Three, Mei or feelings), recall poor ("brother spent last summer", "Daniel is a nurse" lost). Importance fix and bait scenarios had not been applied.
**Decision:** the verifier sees a short excerpt: the one or two player messages that best match the memory, each with the character's line before it, labelled. Repeats and guesses are dropped by code before any model call. The verifier eval uses the same excerpt format and includes cases from real failures.
**Result:** (add verify-eval-2, the extraction eval and the re-extraction)

## 025: Verifier gate failed on recall; shipping precision first
**Evidence:** 26 labelled cases, excerpt format: agreement 21/26 (81%), kappa 0.62, 0 false accepts, 5 false rejects (including the plain "I prefer working alone on cases" to "prefers working alone on cases"). It scored 15/17 on short quotes: eval input must match production input. Re-extraction of 14 real chats with the full pipeline: saved name, brother Daniel, Daniel is a nurse, brother's summer, allergy at importance 5, creator job, age 26; saved no invented fact, no feelings, no temporary morning memory; 33 s per conversation. Temporary states ("newcomer", "visiting") were still saved at importance 3.
**Decision:** proceed to retrieval because the failures are in the safe direction. Next: try another judge model, then worked examples that are not in the test set.

## 026: Memory retrieval
**Evidence:** isolation check on real rows 4/4 PASS. Probe: name, brother, age and cat questions find their memory, Glassline and Council questions find none; "what do I do for a living" misses the creator memory at 0.49 against a 0.5 cut-off. In chat: she said "Toni" for the name, ignored the allergy and the pet-free preference when asked for a café, and mentioned the allergy unprompted when asked her name.
**Decision:** memories are searched by user and character in SQL; the player's name is always included; health facts only when the question touches food, places, animals or health; near-duplicates skipped; the block says to use a memory that bears on the question. **Open:** replies take 11 to 16 s (to measure), no way yet to view or delete a memory (Phase 4).

## 027: Health claims, a verifier that was not tested, and the real latency
**Evidence:** (1) The "Qwen" verifier run gave exactly the same five rejects as Llama and had no judge-model line: the model argument was never wired in, so it tested nothing. (2) In chat she told a player with a cat allergy that a café was "cat-free" (invented), then repeated it from history on the next question. (3) Warm replies: about 1000 prompt tokens, 5.2 to 6.5 s to the first word, 10.7 to 15.5 s total. Cold reloads after a model swap: 45 and 66 s to the first word.
**Decisions:** a health caution in the memory block whenever a health memory is present, a shared rule against safety claims, and a detector for "-free" claims. The verifier now answers with the supporting quote first (not enforced), takes the judge model as an argument, and is checked on a held-out set. History window 6 to 4 and world facts 5 to 4. Only the system prompt is cached (history is stored in a different form from what the model saw), which I'll verify by the change in first-word time.
**Result:** (add the verifier runs, the holdout, the chat, the latency)

## 028: Verifier prompt with worked examples adopted; verifier work stops
**Evidence:** base prompt 21/26 (kappa 0.62), examples prompt 22/26 (kappa 0.70), both 0 false accepts, both 8/8 on the holdout (8 cases cannot tell them apart). The target (23/26, at most 3 false rejects) was missed. The earlier quote-first schema raised false accepts to 1 (Llama) and 2 (Qwen), and Qwen was no better. The "Qwen" run in an earlier round was Llama (the model argument was not wired in); the eval now prints the judge model and prompt hash.
**Decision:** examples prompt in production, kept identical to its file by a test. Hard rule: zero false accepts, then agreement. Remaining false rejects are in the safe direction, and two are cases where either answer is defensible, so I stop tuning.

## 029: Memory management comes before any real tester
**Decision:** a player can list, edit and delete their memories. Delete removes the row and its embedding. Edit re-embeds and marks the memory as written by the player. Every query includes the user id, and a script checks this against real rows.

## 030: The player can see, edit and delete what characters remember
**Decision:** a memory page grouped by character, showing the message each memory came from, with edit, delete and "forget everything this character knows". Both destructive actions ask first. Server actions check their arguments and use the same user-scoped queries as the checks. It uses the dev user, so it must not be deployed until accounts exist (Phase 2).
**Evidence:** manage-check 14/14 PASS on real rows (other players cannot edit or delete; an edit is re-embedded, similarity 0.78 for the new meaning; a delete removes the row).
**Result:** (add what the page did in the browser)

## 031: The memory page exposed what the SQL did not
**Evidence:** 13 memories shown to the player included a duplicate pair ("Toni has a brother named Daniel" and "The player's brother's name is Daniel.", similarity 0.80 against a 0.9 threshold), three temporary states saved before the rule existed, and a preference labelled "A promise".
**Decision:** duplicates are caught by words at save time before the embedding check; a promise with no commitment becomes a preference; a tidy script applies today's rules to old rows (dry run by default, never touches a memory the player edited).

## 032: Style with the project's own mechanism
**Evidence:** CSS modules, then CSS appended to globals.css, both failed to reach the memory page (the served stylesheet had no .mem-page rule), and two dev servers were running on ports 3000 and 3001. The project uses Tailwind v4 with a @theme block of colour tokens.
**Decision:** the memory page uses Tailwind utility classes and the project's tokens, like the chat page. No custom CSS.
**Lesson:** look at how the project already does a thing before choosing a mechanism, and run one server.

## 033: Accounts: Google now, Apple later; onboarding after connecting
**Decision:** sign-in is OAuth only, through Better Auth 1.7.10. Google is live. Apple needs a paid Apple Developer membership and an HTTPS domain (not localhost), and a six-month client-secret token, so it shows as "soon". After connecting, /welcome collects an alias (unique, case-insensitive) and a date of birth; 18 and over, and only the birth year and an adult-confirmed timestamp are stored. Under-age sign-ins are signed out and deleted. Product data lives in our own Profile table. The Google app stays in Testing mode with listed test users as the closed-beta invite list.
**Open risks:** OAuth tokens are stored in the Account table (review or remove); no rate limit of our own on sign-in; a self-declared date of birth is not age verification.

## 034: The real user replaces the dev user
**Decision:** every route, page and action reads the user from the session on the server; the id never comes from the browser. A route guard (proxy.ts) redirects signed-out page visits early, and each page, route and action still checks for itself. The memory page and chat require a finished profile. A claim script moves the dev user's conversations and memories to a real account, dry run by default.
**Still open:** the two dev scripts, rate limiting on sign-in, OAuth tokens in the Account table, Apple.

## 035: A person can see everything Echo keeps, and delete it
**Decision:** a /data page lists, from the schema, every kind of data stored (sign-in, profile, conversations, memories, technical logs) and what Echo does not do. Account deletion removes the user, profile, sessions, linked accounts, conversations, messages and memories in one transaction, confirmed by typing the alias; call logs stay without any link to a message. A check script proves the deletion against real rows, that another person's data is untouched, and that no table with a userId has been forgotten.
**Open:** backups, a contact address for data requests, the training-data promise, OAuth tokens kept in the Account table, Apple sign-in.

## 036: Characters know the alias; the memory job runs inside the server
**Evidence:** on a second account, "can you remember my name and how I found myself here" got "I don't recall", correctly and with no invention. The conversation had not been read: the job is a separate command that nothing starts, it waits for five quiet minutes by design, and the character reads only the last four messages, so a fact from message one is gone by message six.
**Decision:** the alias chosen at onboarding goes into the prompt from the first message (it only holds letters, numbers and underscores, so it is safe there). The memory job starts with the server through instrumentation, runs every minute, skips a round when someone chatted in the last 20 seconds, and cannot start twice. A rolling conversation summary is the next piece, for recall inside one sitting.
**Open:** the job can slow a chat that starts while it is already running; no queue is shared between them yet.

## 037: What "important" looks like in a real chat
**Evidence:** after one short chat, a second account held seven memories: the name (already known from the profile), how the chat began ("found themselves by placing their finger on a map"), two empty statements ("interested in Aetheria", "prefers a city that fits their needs"), and one idea saved three times in different words (relocating). They were saved before the alias rule, the five-memory cap and the stricter promise rule existed.
**Decision:** a memory tool (memory:explain) shows what the model extracts and what each rule does with it on a real conversation, saving nothing. The extraction prompt and any new rule are chosen from that evidence and the eval, not by guessing.
**Result:** (add the explain output and the eval summaries)

## 038: What "important" looks like in a real chat (result)
**Result:** with the lasting-only rule: eval found 14/24 (before 15/25), wrong 0 (before 2), extra 3 (before 7), too many 0 (before 1), 274 s (before 329 s). On a real chat the model extracted 9 memories and 1 was kept. The selective extraction prompt was not adopted (extra 9 against 7, 63 s slower).
**Observation:** memory embeddings sharing the words "The player" and "Aetheria" score 0.88 to 0.89 even when unrelated, against 0.97 for a true duplicate, so word overlap does the duplicate work and the 0.9 threshold stays.
**Stopping rule:** if three or more of the missing eval facts are category gaps, replace the pattern list with a judge calibrated on labelled memories.

## 039: A README built from checked numbers, and a clean-clone check
**Decision:** every figure in the README comes from the saved record, with its sample size and interval where one exists (14 to 17% on 36 replies is not compared with 42% on 12 held-out topics). A script clones the last commit and proves that it installs, type-checks, lints, passes its tests and builds an empty database.

## 040: Obvious memories are accepted by code; the model judges only the rest
**Evidence:** of the 10 facts the eval did not find, four were refused by the verifier although the player had stated them plainly ("I have two dogs, Biscuit and Rex" refused for "has two dogs named Biscuit and Rex"); one was dropped because a named friend carried no relationship word; the rest were never extracted. Every memory cost one model call of about 4 s.
**Decision:** a deterministic check accepts a memory only when one sentence the player wrote contains every meaningful word, is a plain first-person statement, and has no negation, question, wish, uncertainty, future plan, "used to" or relayed speech unless the memory says it too, with no other person involved. It never rejects: everything else goes to the verifier. A memory naming a person or pet the player brought up counts as a lasting thing, because grounding already proved the player said the name. The eval gets a scenario built from the sentences the check must not be fooled by.
**Result:** (add the eval tail, the MISSING list and the timing)

## 041 (result): the "obvious yes" shortcut, without the unsound rule
**Result:** eval found 18/25 (before the shortcut 14/24), wrong 0 (before 2), 252 s (before 274 s); the allergy is found; the Azure Gardens are dropped. The personal-name rule was removed because grounding only proves a word appears somewhere in the player's text, including in a question repeating something a character invented. A health fact is always a fact.
**Open:** a friend's news is lost when the memory omits who the person is (ask the extractor to say how a person relates to the player); a feeling with no object is now dropped; the verifier rejects what a relative said, which is correct.

## 042: A report button on every reply
**Decision:** a player can report any finished reply in their own conversation with one of five reasons and an optional note (required for "something else"), once per reply, up to 20 a day. The checks live in one function that a script tests against real rows, including that another player cannot report this player's replies. Reports are deleted with the account, and the deletion check now fails if a table holding a userId is not covered. The owner reads reports with a script that shows the reply and the question before it, but not who sent it.
**Next:** a notice before the first chat, then a response for someone in crisis, which gets its own eval.

---

## Benchmarks

| Model | Prompt | Valid JSON | Content captured (of 6) | Type errors | Gen tok/s | Total s |
|---|---|---|---|---|---|---|
| qwen2.5:7b | v1 | 5/5 | 5 | all typed "fact" | ~9.9 | 15-31 |
| llama3.1:8b | v1 | 3/3 | 4 | all typed "fact" | ~9.4 | 16-19 |
| qwen2.5:7b | v2 | 3/3 | 3 | preference typed "fact" | ~6.8 | 13.5 |
| llama3.1:8b | v2 | 3/3 | 6 | allergy typed "preference", importance 1 | ~6.8 | 31 |
# ECHO

**AI characters. A shared fictional world. Memories you control.**

ECHO is a conversational experience set in Aetheria, a shared fictional city inhabited by AI characters with distinct personalities, knowledge boundaries and memories.

Talk to Mira, Kael or Elyra. Explore their world, ask questions, build relationships and return to conversations that remember what matters.

Characters answer world-related questions using only information they're authorized to know. Their memories are selectively created from conversations, grounded in what you actually said, and entirely manageable by you. You can inspect, correct or delete anything ECHO remembers.

ECHO is also an end-to-end engineering experiment in building trustworthy conversational AI. It explores retrieval authorization, selective memory, evaluation, privacy and account ownership using locally hosted models.

The current prototype runs on a single CPU laptop using Ollama. AI inference is local, and conversational data is stored in a local PostgreSQL database. Google OAuth is used for authentication.

**Status:** Working prototype · Not deployed · No real users yet · Closed beta planned.

## What it does

- **Chat** with three characters (Mira, Kael, Elyra). Replies stream in, and each person has one continuous thread per character that survives a reload.
- **Strict world knowledge.** The world is 339 facts in 44 Markdown files, validated on load. A character retrieves only the facts it is allowed to know, and the permission check runs in the SQL query. Locked secrets never reach a character that should not have them.
- **Selective memory.** When a conversation goes quiet, a background job reads it and keeps only lasting things (people, pets, work, health, where you live, lasting likes, fears, dated commitments), at most five per reading. Each memory is checked against what you actually wrote.
- **A memory page you control.** See every memory, why it exists, edit it, delete it, or make a character forget everything.
- **Accounts and privacy.** Google sign-in, an 18+ gate (only the birth year is stored), a "What Echo keeps" page, and account deletion that removes everything in one transaction.

## How it is built

| Layer | Technology |
|---|---|
| Web | Next.js 16 (App Router), React, Tailwind CSS v4, TypeScript |
| Data | PostgreSQL 17 with pgvector, Prisma 7.10.1 (pinned) |
| Models | Ollama: `llama3.1:8b` for chat, extraction and verification; `mxbai-embed-large` for embeddings |
| Auth | Better Auth 1.7.10 (pinned), Google OAuth |
| Checks | Vitest (370+ tests), ESLint, `tsc`, and scripts that test against real rows and the real models |

A few ideas shape the code:

1. **The backend decides, the model follows.** Permissions, memory, scene notes, reply length and the one-action limit are enforced in code, because a small model ignores such rules when they are only written in a prompt.
2. **Strictness lives in retrieval, not in the prompt.** Wording alone could not make an 8B model stay inside what it knew.
3. **Memory is a pipeline of cheap checks before an expensive one.** Extract, then drop repeats and guesses, then check that every name and number came from the player, then keep only lasting categories, then ask a verifier whether the player's own words support the memory, then cap, de-duplicate, embed and save.
4. **Every claim has a script.** Evals, privacy checks and guard checks live in `web/scripts` and print their results.

## What I measured

One CPU laptop (Ryzen 7 8840HS, about 14 GiB of RAM usable, no GPU), one person labelling by hand. Raw output for every experiment is in `docs/benchmarks`, and the reasoning is in `DECISIONS.md`.

| Question | Result |
|---|---|
| How fast is local inference? | About 7 to 10 tokens per second writing and about 81 reading the prompt. Reusing a cached prompt start took 13.4 s down to about 0.1 s. A cold model load takes about 40 s. A warm reply takes 11 to 16 s, with the first word after 5 to 6.5 s |
| Which embedding model? | `mxbai-embed-large` found the right memory in the top three for 12 of 12 questions, `nomic-embed-text` for 11 of 12 |
| How often does a character invent facts? | With the world in the prompt: 5 to 6 hard inventions in 36 replies (14 to 17%), and 5 of 12 (42%, 95% interval 19 to 68%) on topics it was never told about. With retrieval: 4 in 72 (5.6%). The intervals overlap, so this is a strong hint and not proof |
| Does the memory pipeline save wrong facts? | On 13 conversations with 24 planted facts: 14 found, **0 wrong memories**, 3 extra. The version before the "lasting things only" rule found 15 of 25, with 2 wrong and 7 extra |
| Can a model check its own memories? | A verifier on 26 hand-labelled cases: 22 agree (85%, kappa 0.70), **0 false accepts**, and 8 of 8 on a held-out set that was never used to tune it |
| Do players stay separate? | Checks against real rows: one player never sees another's memories (4 of 4), edits and deletes are user-scoped (14 of 14), sign-in guards hold against forged cookies (9 of 9), deleting an account removes everything and touches nobody else (7 of 7) |

## What failed (the useful part)

- **Quoting the player's words for each memory** made recall worse: the model's quote rarely matched the original exactly, so true memories were thrown out. Removed.
- **A verifier that scored 15 of 17 on short quotes** fell to 21 of 26 when it saw what production would show it. An eval must use the same input as production.
- **A style metric was gamed.** Asking characters to end with a question produced questions in 203 of 208 replies, a worse conversation.
- **The model's own importance rating is useless** (it rates nearly everything 5), so importance is decided by rules.
- **The same seed gave different conversations** (average length 42 to 57 words), so comparisons use five seeds and report ranges.
- **A real chat exposed memories nobody would want** ("found themselves here by placing a finger on a map"). A category rule now keeps only lasting things.

## Limits

- Memory recall is about 58% on the eval. That is deliberate: a missing memory costs less than a false one.
- A warm reply takes 11 to 16 s on CPU. A GPU is the fix, and borrowed-GPU serving measurements are planned.
- Characters still invent small details outside the content (a café owner, for example). A reply judge is not built yet.
- Google sign-in only. Apple needs a paid developer membership and an HTTPS domain, so it shows as "soon".
- Sign-in has no rate limit of its own yet, and OAuth tokens are kept in the `Account` table.
- Not deployed, and no beta yet.

## Run it

You need Node 24, Docker, [Ollama](https://ollama.com) and a Google OAuth client (below).

```bash
git clone git@github.com:NtohnwiBih/echo.git && cd echo
docker compose up -d                  # Postgres with pgvector on 127.0.0.1:5433
ollama pull llama3.1:8b
ollama pull mxbai-embed-large

cd web
cp .env.example .env                  # then fill in the values below
npm ci
npx prisma migrate deploy
npx prisma db seed
npm run content:check && npm run content:ingest
npm run dev                           # http://localhost:3000
```

Sign-in is Google only, by design. In the Google Cloud Console create an OAuth client of type "Web application" with the redirect URI `http://localhost:3000/api/auth/callback/google`, keep the consent screen in Testing mode, and add your own address as a test user.

| Variable | What it is |
|---|---|
| `DATABASE_URL` | The Postgres address. The user, password and database name are set in `docker-compose.yml` |
| `BETTER_AUTH_SECRET` | Signs session tokens. Make one with `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | `http://localhost:3000`. It must match the port you run on |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From your OAuth client |
| `ECHO_EMAIL` | Optional. The account the maintenance scripts use |
| `MEMORY_QUIET_MINUTES` | Optional. How long a conversation is quiet before it is read for memories (default 5) |
| `MEMORY_JOB` | Optional. Set to `off` to stop the background memory job |

The memory job starts with the server. Run `npm run check:fresh` to prove that a clean clone installs, type-checks, passes its tests and builds an empty database.

## Checks worth running

| Command | What it proves |
|---|---|
| `npm test` | The unit tests |
| `npm run check:fresh` | The committed code alone installs, type-checks and passes |
| `npm run check:migrations` | An empty database builds from the migrations |
| `npm run check:auth` | Signed-out visitors are turned away, a forged cookie is refused (needs the dev server running) |
| `npm run check:delete` | Account deletion removes everything and touches nobody else |
| `npm run check:thread` | A conversation continues across visits and stays private |
| `npm run memory:isolation` | One player's memories never reach another player |
| `npm run verify:eval` | The memory verifier against labelled cases |
| `npm run extract:eval -- 1 data/prompts/extract-base.txt --verify` | The extraction pipeline against planted facts |
| `npm run memory:explain -- <email>` | What the pipeline extracts from a real conversation and what each rule does with it |

## Where things are

| Path | What |
|---|---|
| `web/src/lib/gateway` | The model gateway: streaming, structured output with retries, per-call logging |
| `web/src/lib/content` | Loading, validating and retrieving the world |
| `web/src/lib/memory` | The memory pipeline, its rules, retrieval and management |
| `web/src/lib/chat` | Chat state, the thread, reply limiters |
| `web/content` | The world: Markdown files with front matter |
| `web/scripts` | Evals, checks and maintenance |
| `docs/benchmarks` | The raw output of every experiment |
| `DECISIONS.md` | Why things are the way they are, with the evidence |

## Contact

**Built independently by [Ntohnwi Bih Mforbesi](https://github.com/NtohnwiBih).**
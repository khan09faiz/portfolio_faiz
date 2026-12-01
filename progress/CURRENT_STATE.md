# Current State

Last updated: 2026-08-03
Repository: https://github.com/khan09faiz/portfolio_faiz
Production: main -> Vercel (portfolio-faiz-nu.vercel.app). Only `main` deploys.
main @ ea463c0 — everything below is merged and deployed.

Working copies (both in sync at ea463c0):
- ./portfolio_faiz                        — fully configured, DATABASE_URL set
- C:\Users\hp\OneDrive\Desktop\git\Me-myself-I — code complete, DATABASE_URL BLANK
  so it runs on the JSON fallback. Every git command there takes minutes because
  OneDrive syncs node_modules; excluding it would help.

## Source documents

Three overlapping zips exist. `Portfolio_Claude_Docs.zip` is the only one with
actionable detail — UI_DESIGN.md drove the theme, ADMIN_CMS/DATABASE/SECURITY/
AI_SYSTEM define the remaining work. The other two are placeholder scaffolding.

## Phases (IMPLEMENTATION_PLAN.md)

| # | Phase | State |
|---|-------|-------|
| 1 | Repository Audit | done |
| 2 | Authentication | done — Auth.js + GitHub, single-account allow-list |
| 3 | CMS Backend | PARTIAL — schema and reads only, no writes |
| 4 | Admin Dashboard | PARTIAL — read-only list views |
| 5 | Portfolio Integration | done — provider reads Postgres, verified end to end |
| 6 | AI Assistant | not started |
| 7 | Resume Studio | not started |
| 8 | LinkedIn Parser | not started |
| 9 | Samurai Redesign | done, live |
| 10 | Testing | NOT STARTED — no framework of any kind |
| 11 | Deployment | done |

## Completed

- Samurai theme: washi paper / sumi ink / vermillion, sumi-e motifs in every
  section, samurai + rising sun, brush cursor, ink ripple, brush-band headers.
- Production correctness: canonical URL unified (was three different dead
  domains), OG image 2.3MB -> 345KB, timezone bug in date formatting, 15 lint
  errors -> 0.
- Performance: backdrop-filter 29 -> 0 elements, style+layout+paint 71.4ms ->
  0.2ms, initial JS 559.8KB -> 326.7KB (three.js deferred behind an observer).
- Content layer: lib/content/ is the single read path, async, fetched in a
  server component. Content is absent from every client chunk.
- Database: Neon Postgres + Drizzle. 3 tables seeded with 21 rows. VERIFIED the
  app reads Postgres, not the JSON fallback, by renaming a row and confirming
  the marker appeared in the prerendered HTML.
- Admin: Auth.js GitHub sign-in, allow-list gate that fails closed, proxy.ts +
  layout double-gating, protected /admin with overview and read-only lists.

## Deviations from the spec — deliberate or noted

1. ADMIN_CMS.md says "hidden admin via easter egg". /admin is a plain route.
   Protected, noindex and robots-disallowed, but guessable. NOT implemented.
2. DATABASE.md lists 12 tables; 3 exist. certificates + experience are merged
   into timeline_items to match the existing JSON shape, and the `visibility`
   table is replaced by published/position columns. No `users` table — GitHub
   OAuth leaves nothing to store. Missing: profile, resumes, uploads, settings,
   chats, ai_history.
3. ADMIN_CMS.md lists 12 editable areas; the schema covers 3. Profile, About,
   Resume, Social Links, Images and Theme Settings are still hardcoded in
   lib/constants.ts.
4. SECURITY.md: rate limiting and audit logging are NOT implemented. Password
   hashing is not applicable — OAuth means no passwords exist.

## Next, in dependency order

1. CMS WRITES. The admin reads but cannot edit — the largest gap between what
   exists and what was asked for. Server actions + Zod validation + revalidatePath,
   because `/` is statically prerendered and edits will otherwise never reach the
   live site.
2. profile/settings tables, so lib/constants.ts becomes editable content.
3. A test framework, before any AI work. RAG on an untested CMS is how silent
   data corruption happens.
4. Then AI assistant, Resume Studio, LinkedIn parser.

## Known issues

Security:
- Neon password was pasted into a chat transcript on 2026-08-03 and MUST be
  rotated (Neon -> Connect -> Reset password). Data survives a rotation; update
  both .env.local files and Vercel afterwards.
- No rate limiting on /api/github or the contact form.
- No audit logging of admin actions.

Configuration:
- Vercel does NOT yet have DATABASE_URL or the AUTH_* variables, so production
  still serves the JSON fallback and /admin is inert. This is why nothing broke.
- The GitHub OAuth round trip has never been exercised — no credentials exist
  yet, so the sign-in page renders its "not configured" notice. That is the
  fail-safe path working, not proof the real flow succeeds.

Product:
- Editing content will not appear on the live site until revalidatePath is
  wired, because `/` is statically prerendered.
- CertificatesSection is still built but never rendered (absent from page.tsx
  and NAV_ITEMS).
- Dead code from the original audit remains: react-query installed with no
  provider, recharts and zustand unused, lib/utils/validation.ts dead and
  diverged from the inline schema in ContactSection.
- One documented eslint suppression in InteractiveCat (window.innerHeight is
  unavailable during SSR; the idiomatic fix restarts its rAF loop every render).
- 25 lint warnings, all no-unused-vars. Zero errors.

## 2026-11-30 — owner-only resume editor (branch feature/resume-editor)

- /admin/resume: upload a new PDF, see version history (last 5 kept), restore
  any version, or clear back to the bundled public/resume.pdf.
- Stored in Postgres (`resumes`, bytea) because Vercel's filesystem is read-only
  at runtime. Migration drizzle/0001 applied to Neon.
- GET /resume serves the newest upload, or 307s to /resume.pdf when there is
  none / no DB / DB down. The hero "Download Resume" button now points at it.
- Every mutation calls lib/auth/requireAdmin.ts, which re-checks the GitHub
  login against ADMIN_GITHUB_LOGIN. Server actions are plain POSTs that bypass
  proxy.ts, so the page-level gate alone does not protect them.
- Uploads are validated by magic bytes (%PDF-), not MIME type or extension.
- Verified: stranger GET and POST both 307 to sign-in with zero rows written;
  DB-served PDF is sha256-identical to the original; fallback works.
- NOT verified: the signed-in upload form itself — production has no
  AUTH_GITHUB_* yet, so nobody (including the owner) can sign in. That is the
  gate failing closed, as intended, until OAuth is configured.

## 2026-11-30 — portfolio refresh + walkthrough (branch feature/portfolio-refresh)

Production now has AUTH_GITHUB_ID/SECRET, AUTH_SECRET and DATABASE_URL (Neon
password reset; old one revoked). Sign-in reaches GitHub's consent screen.

- **Fading bug fixed.** Every Framer `whileInView` used `once: false`, so cards
  faded out whenever they left the viewport (the "washed-out Career" bug).
  All are `once: true` now.
- **Crash fixed.** AnimatedBackground called drawImage on a 0×0 sprite when the
  window reported 0 size (hidden tab), taking the page down with "Application
  error". Size is clamped to ≥1 and paint skips a 0-sized frame.
- **Content rewritten from the 30 Nov resume + LinkedIn** (src/data/*.json):
  Accenture S&C internship, published patent 202611004448 A, 7 projects
  (added NimbusPay LoRA, Hybrid RAG, MetalScout, Clara), CGPA 8.0, LinkedIn's
  certification list. Removed claims the resume no longer makes (Raspberry Pi,
  15 users tested, 127 ideas/sec, 15.6% returns, NPTEL top 5%, "Stanford").
  public/resume.pdf replaced with the latest resume.
- **Walkthrough:** IntroGate (CSS-only shoji/enso opening, once per session,
  skippable, reduced-motion off), six kanji chapters with a ChapterRail, chapter
  kanji behind each title, SiteFooter.
- **3D:** SkillsGlobe replaced by SkillsConstellation — category hubs, skills as
  stars, threads ONLY between skills co-used in a real project/role
  (lib/skills-graph.ts), signals along threads, hover/pin/fly-to-cluster, paused
  off-screen, full text list beside it. Hero diorama and project cards use
  useTilt (pointer 3D tilt, off for touch + reduced motion).
- **Hidden admin door:** type `dojo` anywhere, or triple-click the footer 印.
  Convenience only — auth is still the gate.

### Must do when merging
- `npm run db:seed` — production reads Neon, which still holds the OLD content.
  The seed upserts but never deletes: remove obsolete skill categories
  (frontend-development, backend-development, database-storage, cloud-devops,
  data-science-analytics, ai-ml-development) and timeline rows
  (cert-aiml-nptel, cert-computer-vision, cert-dsa-nptel, cert-rdbms-oracle).

### Known
- Local GITHUB_TOKEN in .env.local is revoked (401) — GitHub section shows the
  fallback locally. Production's token is fine.
- Gotchas found: a nameless `animation` shorthand + separate `animation-name`
  is minified to `animation: none`; SVG presentation attributes don't resolve
  CSS variables; exporting a constant from a 'use client' module hands server
  components a client reference, not the value.

## 2026-11-30 (later) — English pass + interactive walkthrough layer

- **All visible text is English.** Kanji chapter markers/seals replaced: seals
  show "FK" or the chapter number, chapters are "01 · Prologue" … "06 · Connect",
  and the faint background glyph is the chapter number.
- **Lenis smooth scrolling** (components/walkthrough/SmoothScroll.tsx) — off for
  reduced motion; scroll areas that must scroll themselves carry
  `data-lenis-prevent`. All programmatic scrolling goes through lib/scroll.ts.
- **Pinned horizontal Path** (timeline/PathJourney.tsx): desktop pins the section
  and slides milestones sideways with an ink progress bar and filling dots;
  mobile/reduced motion gets a vertical timeline. Requires overflow-x-clip (not
  overflow-hidden) on every ancestor — app/page.tsx.
- **Velocity marquee**, **InkDivider** (scroll-linked brush strokes),
  **SectionHeader entrance** (band paints, words rise; fail-safe like InkReveal),
  **hero letter reveal** timed to the intro, **magnetic CTAs**, **hero parallax**.
- **Command palette** (Ctrl/⌘K or "/"): chapters, open any project (window
  event `open-project`), download resume, copy email, profiles.
- Gotchas: framer `style` transforms override Tailwind translate/rotate classes
  on the same element; SVG pathLength on a non-uniformly scaled stroke draws as
  dashes; in PowerShell `R` is an alias (Invoke-History) and `@(@(a,b))`
  flattens — use `,@(a,b)`.

## 2026-11-30 (night) — out-of-the-box layer: Ask, Dojo, Lantern, Seals

Chapters are now eight: 01 Prologue · 02 Works · 03 Skills · 04 The Path ·
05 Code · 06 Ask · 07 Dojo · 08 Connect (CHAPTERS in ChapterRail drives the
rail, palette and passport). Header nav: Projects, Skills, Career, Ask, Dojo,
Contact.

- **06 Ask My Résumé** (features/ask, lib/retrieval.ts): BM25 retrieval over 25
  chunks built from the CMS content, query expansion, kind weighting (projects
  and roles beat the bare skills list), extractive answers, sources + scores +
  timing shown. Sub-millisecond, fully client-side. Refuses off-topic questions.
- **07 Dojo / Bug Slayer** (features/dojo): canvas katana game, 45 s, 5 lives,
  combos, PROD DB scroll = instant loss, best score in localStorage. Chunk is
  lazy-loaded near the section; loop runs only while playing.
- **Lantern mode** (walkthrough/LanternMode.tsx): fixed radial-gradient veil
  following the pointer; toggle with the lamp button, "L" or the palette.
- **Seal passport** (walkthrough/SealPassport.tsx): stamps a toast per chapter
  first reached (sessionStorage); all 8 → petal burst + resume CTA.
- Fixed: section descriptions lost their spaces (trailing space inside an
  inline-block collapses) — the space now sits between word spans.

## 2026-11-30 (late) — hero chat, CGPA removed, readable constellation, MERGED

- CGPA removed everywhere (hero highlight → "8M+ records vectorized",
  timeline, retrieval vocabulary, the unused CertificatesSection). Note:
  public/resume.pdf itself still states CGPA — replace the PDF via
  /admin/resume if that should go too.
- "Ask my résumé" moved from its own chapter into the hero: a chat bar under
  the samurai stage (features/hero/HeroChat.tsx). Focus/typing morphs the
  samurai into an ink-spark avatar and the stage becomes the conversation.
  Chapters are back to seven (Dojo 06, Connect 07).
- Skill constellation: clusters laid out as outward-facing phyllotaxis discs,
  solid label pills, discipline names below each disc, a guided tour that
  flies cluster to cluster until the visitor interacts.
- Lenis switched to lerp smoothing. Hero parallax is now relative to the stage
  (absolute scrollY faded it out on phones before it was reached).
- Merged feature/portfolio-refresh into main; production DB re-seeded from the
  JSON, obsolete rows unpublished (published=false), not deleted.

## 2026-11-30 (late night) — editable admin + role-based resumes (branch feature/admin-cms-roles)

- **Admin is now a real CMS** (plain forms, no JSON): Projects, Experience &
  education, Skills each have add / edit / show-hide / reorder / delete.
  Lists are "one per line", tags comma-separated. Writes validate with the
  same Zod schemas as `validate:content`, then revalidatePath('/') so the
  static home page rebuilds on the next request. lib/admin/content.ts reads
  ALL rows (the public provider only returns published ones).
- **Resumes per role**: migration drizzle/0002 (applied to Neon) adds
  resumes.role and resume_roles (seeded: ai-ml, software, data-science,
  consulting, founders-office). Admin: per-role upload / history / restore /
  remove, plus add / rename / describe / reorder / hide / delete roles. Public:
  /resume/<role> (inline, ?download=1 to save; unknown/hidden → /resume), and
  "Download resume" opens ResumePicker — desktop shows the PDF inline, phones
  get View/Download per role. Roles appear only when shown AND they have a PDF.
- Dashboard: quick actions, live/hidden counts, per-role resume status.
- Public chrome (header, petals, brush cursor) no longer renders on /admin.
- `suppressHydrationWarning` on <html> — the intro script sets data-intro
  before hydration by design.
- Tested locally against the real DB with a TEMPORARY auth bypass (never
  committed, removed afterwards; only throwaway rows were written and then
  deleted). Strangers still get 307 → sign-in on every /admin route and POST.

## 2026-12-01 — Dojo leaderboard, harder game, constellation reset view (branch feature/dojo-leaderboard)

- Constellation always opens in the reset (overview) view; the guided tour
  runs only on "Play tour".
- Bug Slayer: endless, level up every 10 points (faster arcs, more bugs at
  once, smaller targets, more PROD DB decoys); power-ups ☕ +1 life (max 7),
  golden bug +5, ⚡ hotfix slow-mo; combos ×2/×3; badges at 25/60/120.
- Leaderboard: dojo_scores (migration 0003, applied). Public GET /api/dojo
  returns name/score/level/date only; role is private (admin → Dojo). LinkedIn
  is NOT collected — a "Connect with Faiz on LinkedIn" button opens the
  profile (LinkedIn has no API for sending a request on a visitor's behalf).
- Names moderated server-side: charset/length, no links/emails, `obscenity`
  on the raw AND squashed form (catches "F u c k", "f.u.c.k", "fuuuck",
  leetspeak) plus a Hinglish blocklist; short codes (bc/mc/…) only as whole
  words so "Marc"/"Abc Corp" pass.
- Anti-cheat: HMAC-signed one-time ticket per run (key derived from
  AUTH_SECRET), min 4 s / max 30 min, score ≤ 4/s + 15, 8 submissions/hour per
  hashed IP, unique nonce stops replays.
- FIXED a real staleness bug: Next cached Neon's HTTP responses in its Data
  Cache during static builds and reused them across builds (local build showed
  old skills). DB fetches now carry next.revalidate=300 (tag 'db') and "/" has
  revalidate=300 — admin edits are still instant via revalidatePath.

## 2026-12-01 (later) — Dojo as an endless runner + retention (same branch)

- No levels: speed ramps continuously (x1.0 → x3.2) with time and score —
  denser spawns, multi-spawns, smaller bugs, more PROD DB decoys; speed meter
  and edge speed-lines in the HUD. dojo_scores.level now stores peak speed ×10.
- Retention: FEVER (8-chain → ×2 for 5 s), 3 random missions per run (+10),
  persistent unlockable blades (25/60/120/200) that each reveal a project fact,
  personal-best alert, Today + All-time boards (today resets at UTC midnight),
  near-miss line, "Challenge a friend" share link (?beat=N → banner + chip).
- PlayLauncher: floating chip after the first screen; one tap scrolls to
  #dojo-game and starts a run (window.__dojoPending covers the lazy chunk).
- End screen = portfolio funnel: project highlight (opens the project),
  Connect on LinkedIn, Resume picker, Say hi.
- API: GET returns { top, today }; submit returns rank + todayRank;
  plausibility widened to 10 pts/s + 60 for fever/missions. Routes that must
  be live (api/dojo, resume, admin) set fetchCache = 'force-no-store'.
- Verified: launcher lands with the whole canvas in view and starts a run;
  challenge banner + chip label; missions/blades render; phone layout (start
  button moved under the title so it is never below the fold); no x-overflow.
  NOT verified by eye: fever and high-speed play (needs a human player).

## 2026-12-01 — Dojo as its own page, full-screen play, wearable blades (branch feat/dojo-page-blades)

- **/dojo route** (`app/dojo/page.tsx`, `DojoArena`): the game and leaderboards
  moved off the home page. Chapter 06 on the home page is now `DojoTeaser`
  (today's top 3, your best + blade, "Play now" / "Enter the Dojo").
  `?play=1` starts a run on arrival; `?beat=N` challenge links now point at /dojo.
- **Full screen**: pressing play takes the stage full screen (Fullscreen API,
  falling back to a fixed full-viewport stage, e.g. iPhone). Esc / minimise exits.
- **Blade bar** always on the stage: switch blades mid-run, locked blades show
  their unlock score, "Equip" / "Use as site cursor" on every unlock card.
- **Blade as cursor**: `lib/blades.ts` stores the choice (localStorage,
  `faiz-cursor-blade`); `BrushCursor` draws that katana in the blade's colour.
  Only for fine pointers without reduced motion, like the brush.
- **Portal transition** (`PortalTransition`, `lib/portal.ts`): page changes are
  an ink disc spreading from the click with the destination's kanji, then
  draining away. `scrollToId` is now route-aware ('/dojo', or a home section
  while on another page, goes through the portal). Nav "Dojo" → /dojo.
- Gotcha found: a finished CSS animation with `fill-mode: both` keeps a stacking
  context and trapped the full-screen stage under the header — use `backwards`.
- Next (proposed): per-chapter "dimension" transitions on the home page.

### 2026-12-01 (later) — Dojo arcade, domain-expansion entrance, chapter scenes (same branch)

- **/dojo is now an arcade hall** (`DojoHub`, games registry `lib/games.ts`):
  Bug Slayer moved to **/dojo/bug-slayer**; two sealed "coming soon" trials.
  Adding a game = a page under `app/dojo/<slug>/` + one entry in `GAMES`.
- **ShrineIntro**: original ~3.5 s "domain expansion" entrance on /dojo (red
  seam → blood sky + moon → shrine rises → torii → 道場 stamp → zoom through).
  Skippable (click / Esc / Skip). Server-rendered so a direct visit never flashes
  the hall. No third-party footage or art is used.
- **SakuraScene** backdrop on /dojo and the game: samurai under a sakura tree,
  red sun, falling petals (canvas; off under reduced motion).
- **Game**: no auto-start any more; Play → full screen; **Exit** on the blade bar
  (quits a run) and on the end screen next to **Play again**.
- **ChapterScene** replaces the InkDividers on the home page: each chapter
  (02–07) opens with a pinned, scroll-driven full-screen title card — kanji in an
  ensō, chapter name, then a colour flood and a zoom through the kanji.
- Gotcha: `useReducedMotion` is `true` on the server, so a component that
  returns early for reduced motion and then calls `useScroll({ target })` binds
  to a null ref and silently tracks the whole page. Mount the motion version as
  its own component (see `ChapterScene` → `SceneInMotion`).

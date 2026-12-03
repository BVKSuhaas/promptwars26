# Direct entry and plain black background

- [x] Opening CareerOS goes directly to its existing setup stages without a login screen. Guests cannot access previous users’ private data.
- [x] Remove Gold Dust, default to plain black, and keep the remaining selectable live backgrounds in Settings.

# Nox connection and interactive backgrounds

- [x] Nox uses the server-side Gemini credential for real chat replies, without changing the Nox name or icon. Report any upstream configuration or quota failure honestly; no secrets in frontend or repository.
- [x] Gold Dust is the default when there is no explicit saved choice. It trails the cursor anywhere over the page without intercepting interaction; settings can select Water, Snowfall and existing presets. Preserve explicit selections and respect pause, reduced motion, mobile, and tab visibility.

# Published-site sign-in repair

- [x] A legitimate sign-in or account creation from this project’s published HTTPS address reaches the existing account service even when the hosting proxy rewrites Host. Preserve the Preview flow, session security, and rejection of unrelated origins. Do not replace the database or alter accounts.

# Previous update — sign-in, live details and original background presets

- [x] Existing users can sign in with their CareerOS email/password, reach their workspace, and remain signed in after refreshing. Sign in is distinct from Create account; invalid credentials and temporary service failures have distinct feedback.
- [x] Live details load when available; an unavailable panel explains the problem and offers retry without blocking the rest of the workspace.
- [x] Gentle snowfall on black is the default without obscuring or intercepting content. Background settings offer Snowfall, Starfield, Aurora and Still black, persist across refresh, and respect reduced motion.

# CareerOS — Expanded Build Brief ToDo

## Vision and design system

- [x] Build CareerOS as a student's personal AI career companion that guides someone from “I don't know what to do” to choosing a path, building skills, joining real opportunities, and preparing for a first job or internship. It is not a job portal, resume builder, or plain chatbot; it is a connected Career Operating System that remembers the student and suggests their next best step. The test student has just finished Class 10 and is confused about career, subjects, skills, projects, hackathons, internships, and first jobs. Support Class 11–12 and college students of any year or branch.
- [x] Follow the principles “Clarity first: one main task per screen; anyone knows what to do within 5 seconds,” “Plain, warm language: a friendly senior mentoring a junior; each card answers what it is, why it matters, and what to do next,” and “Fluent and alive: smooth transitions, instant feedback, zero frozen screens.”
- [x] Use a deep dark navy/charcoal background around #0A0E1A, large soft glowing gradient orbs, glass panels, vivid gradient borders and buttons, rounded corners, and gentle floating motion. Keep colors bright, saturated, cheerful, and high-contrast, never dull or pastel-gray.
- [x] Use nine consistent semantic colors on cards, map nodes, badges, progress bars, and a small legend: Sunset Coral #FF6B4A for career paths and main goals; Emerald #19E68C for completed steps and strengths; Sunny Amber #FFC83D for gaps, upcoming steps, and cautions; Electric Violet #9B5CFF for projects and things built; Cyan #20D9F0 for opportunities; Hot Pink #FF4FA3 for professional identity; Lime #B6F23A for learning and daily practice; Sky Blue #4DA3FF for roadmap milestones and goal timeline; Magenta Glow #E040FB for AI Buddy and Future Self.
- [x] Keep one primary action per screen with one glowing main button, readable text of 16px or larger, short sentences, generous spacing, progressive disclosure with details behind “See more,” and no more than 3–4 cards visible at once. Keep the top bar minimal: logo, 3-step tracker, progress ring, sound toggle, and menu. Put settings, legend, reset, and saved items in a slide-out menu. Include a friendly empty state and one-line hint on every screen.
- [x] Use animated step transitions, skeleton loaders, hover lifts, color-matched glows, instant optimistic updates, animated progress counters, confetti on wins, and a reduced-motion option. The landing page uses a rainbow-gradient headline, the promise “Your career, mapped in 3 easy steps,” a live map preview in the background, a prominent Try Sample Student action that instantly loads a rich judge-ready demo, Start Fresh, and small Reset Data with confirmation.
- [ ] Make the app responsive on desktop and mobile, including a bottom navigation on mobile; keyboard accessible; strong contrast; and no-login. The full sample journey must be understandable and completable in under 60 seconds. Every screen has one obvious next action and does not feel crowded.

## Step 1: Discover and Career Matches

- [x] Present one onboarding question per screen as large tappable cards with progress dots and Back. Collect: (1) name and stage: Class 10, Class 11–12 plus stream, 1st–4th Year plus branch, or Recent Graduate; (2) up to three interests from apps & AI, websites & design, data & numbers, content & media, teaching & helping people, business & money, science & research, building hardware/robots, law & public service, arts & performance, or Not sure; (3) favorite subjects and strengths as quick chips; (4) weekly time 4/8/12+ hours; (5) multi-select confusions: which stream/branch, skills, projects, hackathons/internships, first job, or staying consistent. Offer an optional 10-question, short, fun, scenario-based Deeper Quiz to sharpen the match.
- [x] Show the top three best-fit Career Match cards in coral. Every card has a plain “Why this fits you,” “Watch out for” trade-off, fit meter, quick facts (time to start, difficulty, growth outlook), Pick This Path, and Explore Details actions. “Explore more paths” opens the Career Library. Include emerging careers such as AI agents, climate tech, cybersecurity, and creator economy. For Class 10/12 students include stream, course, and degree guidance such as MPC/BiPC/Commerce/Arts, diplomas, and entrance exams.

## Step 2: Live map, roadmap, learning, portfolio, opportunities

- [x] Provide a real interactive SVG/Canvas map. Drag to pan, zoom using mouse wheel or pinch, and provide +, −, Reset View, and Center on me controls. The student sits in the center, linked to the path with branches for skills (lime/amber), projects (violet), opportunities (cyan), identity items (pink), and milestones (sky blue). Completed nodes turn emerald. Every node is draggable, links remain attached, and positions persist.
- [x] Default Simple View shows only the next 6–8 key nodes; a Full View toggle reveals all nodes. Provide a Roadmap strip along the bottom with this month → 3 months → 1 year → career goal milestones and alternative Plan B routes.
- [x] Show the Node Inspector as a side panel on desktop or bottom sheet on mobile. Explain what a node is, why it helps this path, and how long it takes. Offer Mark Done (emerald, readiness, chime), Create a Mini-Project (goal, 4–6 beginner-friendly steps, time estimate, and what to show off), Add to My Week, and Ask Buddy about this.
- [x] Add a Learn and Upskill panel with a skill-gap meter for the chosen goal, a daily 20-minute learning plan, curated resource types and free communities without fake links, and quick practice challenges.
- [x] Add a Build and Showcase panel with skill/interest-matched project ideas, a Portfolio Shelf for finished projects, and an auto-generated project README/description the student can copy for GitHub.
- [x] Add an Opportunity Radar with glowing animated cyan blips for hackathons, ideathons, internships, scholarships, workshops, and competitions. Each opportunity explains what it is, who it is for, and a deadline countdown, and offers Add reminder and Add to My Week. Clearly label the built-in content as sample dataset. Include AI-suggested opportunity types only. Never invent specific real events, deadlines/dates, or links; tell students to verify details on the official page.

## Step 3: Plan, Buddy, professional identity, applications

- [x] Make Step 3 consist of This Week’s Plan and Buddy Chat (tabs on mobile, side-by-side on desktop).
- [x] Give weekly tasks a duration of 15–90 minutes; planned items should fit within the student's weekly hours and use a bar reading “X of Y hours planned.” Color task types: learn, build, apply, and identity. Checking a task updates progress instantly, plays a chime, and gives an encouraging note. Offer a gentle Rebalance suggestion when work is skipped or finished early. Allow adding, editing, reordering, and deleting tasks. A Weekly Wrap-Up celebrates wins and suggests next week's focus. Show a flame streak for consecutive active weeks.
- [x] Provide a pink Professional Identity Studio with friendly tools for a simple resume outline, a LinkedIn headline and About draft, a portfolio checklist, and mock interviews where Buddy asks questions and gives kind, specific feedback after the student answers.
- [x] Provide an Internship & Job Tracker board with Interested → Applied → Interview → Result stages and deadline reminders. Show “Am I ready?” Readiness Score with role-based skill and eligibility breakdowns plus short company/industry insight notes. The student controls each application and every decision.

## AI Career Buddy and Future Self

- [x] Buddy can discuss careers, studies, skills, projects, hackathons, internships, jobs, and student life and handle casual chat gracefully. Its voice is friendly, encouraging, honest, never preachy, uses short plain paragraphs and light emojis, and ends with a clear next step. When a student is emotional, show empathy before practical advice. Do not promise outcomes. Encourage checking major decisions with teachers, parents, or official sources.
- [x] Pass memory on each model call: name, stage/branch, interests, strengths, chosen path, weekly hours, completed nodes, current tasks, saved ideas, recent chat, last viewed node, and streak. Support weekly planning, simple explanations/analogies, project coaching, 30/60/90-day roadmaps, honest pros/cons decisions, resource guidance, hackathon/interview preparation, motivation, resume/profile tips, and map-control suggestions only with student agreement.
- [x] Provide typing-style replies, Markdown rendering, context-aware quick prompts (“What should I do first?”, “I'm stuck on basics, plan my week,” “Give me a cool project idea,” “Compare my top 2 paths,” “I feel unmotivated”), a Surprise Me prompt, follow-ups, copy/regenerate/clear controls. Suggestions expose Add to My Week, Add to Map, and Save Idea actions.
- [x] Add the signature magenta Meet Your Future Self feature on map and Buddy. Let the student choose 1, 3, or 5 years. Show an animated vertical timeline based on real map progress and habits (skills, projects, events, internship/first job, day-in-life). Support chatting with a kindly honest, first-person future version; show what-if-skip side-by-side with a higher-effort future without guilt. Generate a personal letter with three Start Today actions and buttons to add each to My Week. Include a screenshot-friendly Career Passport with name, path, readiness, strengths, and streak. Make clear the future is a possibility, not prediction; never promise results or salary.

## Persistence, reliability, security, sound

- [x] Persist profile, chosen path, map positions and states, weekly tasks, chat, saved ideas, application tracker, streak, and sound in localStorage.
- [x] Use @google/genai / GoogleGenAI with Gemini 2.5 Flash. Read API key only from process.env.GEMINI_API_KEY; never hardcode it; include .env.example and ensure no secrets are committed. Use validated structured JSON for paths, nodes, projects, tasks, timelines, and opportunity suggestions, and plain text for chat. Buddy and Future Self have a clear system prompt and full context each call.
- [x] Include friendly skeleton/typing/loading and error states; local fallback generators for matches, nodes, projects, tasks, timelines, and Buddy; timeouts, one retry, and click debouncing so API failure never crashes/freezes or leaves a blank screen.
- [x] Use only Web Audio API, with no sound files: soft pop for choosing path and clicking/dragging a node; bright two-note chime for completing a task or skill; cheerful chord and confetti when the week is complete; gentle shimmer when Future Self opens. Start audio only after user interaction, honor Sound On/Muted, and save the preference.

## Delivery evidence

## PromptWars Participant Guide & UX Upgrades

- [x] Add all CareerOS stages from the PromptWars Participant Guide cleanly into the 6-step top journey bar and permanent Left Sidebar (Discover, Career Map, Learn & Upskill, Build & Showcase, Opportunities, Pro Identity, Internships & Jobs).
- [x] Keep separate easy-to-access options on the left sidebar: Home, My Career, My Tasks (with pending badge), My Buddy (AI Chat), Day-in-the-Life Sim, Future Self, plus all numbered PDF stages.
- [x] Fix Stage 2 navigation friction: add brief explanations for every onboarding option (stage, stream, pace, confusion), remove duplicate options, add a Step 2 quick guide and sticky Continue footer, and add prominent Next/Previous Stage buttons across stages (especially Stage 2 → Stage 3).
- [x] Simplify the career mind map: clean left-to-right 6-node Simple Map with directional arrowheads and wrapped readable titles, plus Easy Step List and Full Map toggles.
- [x] Generate 6 tailored starter tasks after choosing any career (fitting within weekly hours) plus a one-click "More career tasks" button in My Tasks.
- [x] Build a live Task Reminder Notification system: topbar notification bell with pending badge, automatic in-app reminder pop-up with Mark Done / My Tasks / Snooze, configurable reminder intervals, Test Reminder Now, and optional Browser Notification API alerts.
- [x] Add a standout unique feature: interactive 60-second **Day-in-the-Life Career Simulator** tailored to any career domain, with 3 real workplace scenes, mentor feedback, live Work-Style Meters, and one-click tailored follow-up tasks.

- [ ] Validate the core demo journey in under 60 seconds; visually keep each screen uncluttered and keyboard-accessible; verify map interaction and persistence; verify personalized context in Gemini replies when available and local behavior when offline. Preserve saved student data during feature changes.

### Evidence and remaining limitations — 3 December 2026

The connected implementation was checked through TypeScript, production build, source review, HTTP checks, and reusable non-browser smoke tests. Smoke tests cover 240 combinations of stage, legacy/new interest, and weekly budget; 56 careers in six categories; centered, connected, non-overlapping 11-node maps; Simple View; 15–90-minute task budgets; five-step mini-projects; all ten rendered views; immediate Future Self local content; weekly streaks; malformed-data recovery; linked-task reconciliation; per-student stable radar storage; and offline/malformed response fallbacks. The required read-only integration reviewer traced feature connections and identified linked completion, reminder identity/scope, comparison focus, and small SVG labels; these were corrected and affected checks rerun.

Health, root HTML, and the JSON page-route manifest answer successfully. All nine valid AI actions answered HTTP 200; fresh observed responses were `source: local`, not Gemini. Six malformed API requests returned 400. Local `ws` and actual HTTPS Preview `wss` handshakes pass, preserving the earlier reported websocket fix. The final production build is split into cacheable React/Markdown/application chunks and no longer reports a greater-than-500-KB chunk warning. No hardcoded credential pattern was found in project source; the provider key is read only in server configuration.

A timed human run and visual/browser acceptance pass were not performed, so the final delivery-evidence item remains open. The sample is instant and has 105 minutes planned against four available hours, leaving room for the three letter actions. The implementation of no-login, responsive layouts, keyboard controls, semantic palette and motion preferences is present; the under-60-second understanding criterion still needs a human judge.

Gemini is configured but fresh calls fell back locally; live Gemini generation is not proven. Opportunity content is generic sample/types-only, not live listings. Students enter both the real opportunity name and a verified date; countdowns are on-screen only, not notifications. Applications remain student-controlled. Progress remains in this browser and is not cross-device synced. No publication was requested or performed.

## My Buddy — previous Claude checkpoint (superseded by Gemini)

- [x] Greet the student on opening My Buddy, including on return, without repeating stored greetings. Refresh the responsive chat workspace and offer writing, learning and career starters.
- [x] Route Buddy messages to the official Anthropic Claude API using a server-only secret. Answer general questions and produce the requested writing. Use career context when relevant; preserve history and distinguish service notices from model responses.
- Live Claude setup was superseded by the Gemini request below; earlier conversation attribution is preserved.

## Gemini Buddy and workspace design refresh

- [x] Run general-purpose Buddy chat on Google Gemini using the server-side project secret. Preserve greetings, conversation history and accurate offline and provider labels.
- [x] Refresh Buddy and the entire CareerOS workspace with a cohesive, professional visual system and fluid motion across navigation, cards, progress, chat, tasks, overlays and controls. Honor reduced motion without hiding content or blocking interaction.
- [x] Verify app functionality, including response attribution, working navigation, rendered stages, and HMR. Record live provider availability separately from tests.

Preview verification: A live request through `/api/agent` returned a Gemini-generated two-line poem. A second request correctly recalled the requested umbrella color from the conversation. Smoke tests cover 11 views, 240 student combinations and 56 careers; mocked transport tests cover provider failure, bounded history, safety blocks and rate limiting. Local and HTTPS Preview HMR handshakes passed.

## Four-color visual theme
- [x] Apply the requested background #17191D, surface #25282D, accent #B9A88C, and text #EAE6DE across the entire application, including graphics, overlays, and My Buddy. Preserve existing interactions and readable state indicators.

## Black glass workspace, accounts and Nox
- [x] Use Background #0B0B0C, Surface #171719, Gold #C6A76B and Text #F5F1E8. Give small tabs, left navigation, setup tabs, overlays and nested overlays a glossy, translucent finish with accessible open and close motion.
- [x] Register with username, email and password, choose an optional avatar, sign back in, and use a separate Profile tab for login details and sign out. Keep account data isolated.
- [x] Present career stages during initial setup, not as a persistent stages menu. Return to a mixed dashboard and left-side tools; revisit stage choices in Career Profile without discarding unrelated progress.
- [x] Rename the assistant Nox and remove visible Gemini names and logos while retaining its general writing, conversations, and honest offline notices.
- [x] Validate the integrated account, setup, navigation and persistence paths and save a project checkpoint.

Validated: production build, 13 workspace views, account and session HTTP tests with an isolated repository, optimistic save conflicts, one-time setup routing, both profile tabs, palette/contrast checks, public Preview session gating, and HTTPS hot reload. The shared database migration was applied without seeding any user accounts.

## Sign-up and live connection repair
- [x] Make valid registration lead to an authenticated workspace and provide actionable errors.
- [x] Diagnose the reported live-updates disconnect and verify actual Preview connection and recovery.

An isolated HTTPS Chromium registration reached Career Setup, persisted after reload, and signed out and back in. The repaired request guard accepts the exact published origin when the gateway rewrites the internal host; other origins are still rejected. On the public Preview a tab-only WebSocket interruption automatically reloaded, reconnected, and rendered the form. The reported “Live updates disconnected — data may be stale.” text was not reproduced or found in CareerOS; its source is not confirmed. Workspace saving uses authenticated HTTP independently of Preview hot reload.

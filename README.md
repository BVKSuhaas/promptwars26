# CareerOS

CareerOS opens directly to a five-stage career profile. No login, email, or password is required. Once you choose a career direction and finish setup, this browser can reopen your workspace.

## Design and navigation

The canvas is **#0B0B0C**, surfaces **#171719**, gold **#C6A76B** and text **#F5F1E8**. Glossy tabs, the left rail and nested sheets use highlights and translucent layers mixed from these colors. Keyboard focus, readable fallbacks and reduced-motion preferences are supported. The setup sequence is separate from everyday navigation. Workspace tools are available directly on the left.

The dashboard draws on the user’s tasks, roadmap and next opportunities. The library contains 56 careers. Map nodes, weekly plans, skill practice, projects, professional identity, application tracking, the career simulator and Future Self continue to work together. Opportunity examples are not live job listings; users verify actual opportunities and enter their own dates.

### Backgrounds

Plain black is the default. Open **Background** during setup or **Menu → Workspace preferences → Background** in the workspace to choose Water, Snowfall, Starfield, Aurora, or return to black. An existing Gold Dust choice falls back to black. The other choices persist. Animation respects reduced motion, pause, and tab visibility.

## Progress on this browser

New visitors use a dedicated browser-local workspace. Clearing site data removes that local progress; a different browser or device does not inherit it. The public flow does not load an existing account or import its private data. Legacy account and workspace API routes remain protected.

## Nox and privacy

Nox can help with career planning, study, writing and general questions. It greets locally and sends a request only when needed. The server forwards the prompt and bounded, relevant context to the configured model service, retaining the provider credential exclusively server-side. Live, offline and service-notice replies are distinguished without provider branding. Other career tools do not receive the chat transcript. Future Self is a possibility, not a promise of admission, employment or income.

## Development

Use Node 22 and the pinned pnpm version. Install with `pnpm install --frozen-lockfile`. Provide a managed MySQL `DATABASE_URL` at runtime. `pnpm dev` and `pnpm start` run the versioned, additive account schema preparation before serving traffic. An existing matching migration is checked, not replayed; it does not replace accounts or workspaces. `pnpm db:prepare` can also be run independently. In Manus, use the registered development command rather than starting a second listener. Production builds via `pnpm build` and serves through `pnpm start`.

### Publish this project

The verified public origin of this project is `https://careeros-fyzqdtou.manus.space`. Its account middleware checks exact HTTPS origins, including when the hosting proxy replaces the browser-facing Host. The URL from the imported source belongs to a different deployment and is not trusted here. On a domain change, verify the new address, update `server/deployment-origins.ts` or configure `CAREEROS_PUBLIC_ORIGINS` on the server, then republish. Do not use wildcard origins.

Publishing a checkpoint of the same project preserves the managed database. The public experience keeps its progress on the current browser and origin; Preview and the published website do not share browser storage.

Nox chat uses `GEMINI_API_KEY` from protected server settings; no key is shipped to the browser. Other career generators keep their built-in fallback unless a separate `CAREEROS_TOOLS_GEMINI_API_KEY` is configured. Rotate an exposed key with the provider and replace it in protected settings; do not put it in source or chat. Republish the same project to load updated settings on the live site. The connection panel distinguishes configuration from an actual model response; a missing key does not prevent starting the stages or using the workspace. If the original problem persists after updating, record the exact displayed error, the page or panel, and whether it happens before or after the workspace opens. Never include a password, session cookie, or API key in a report.

`pnpm check` runs TypeScript and the production build. `pnpm test` checks generators, UI rendering, auth, private storage, theme and model transport with mocks. `pnpm test:hmr` checks the actual local websocket; passing an HTTPS Preview origin also checks its wss connection. Account tests use an isolated test fixture and do not create student records in the managed database.

The Express application and account routes are in `server/`; client account and sync code is in `src/account/`. `src/App.tsx` connects the feature modules under `src/components/` to safe fallbacks and career data in `shared/`. Typography is self-hosted; see `ASSETS.md` for sources.

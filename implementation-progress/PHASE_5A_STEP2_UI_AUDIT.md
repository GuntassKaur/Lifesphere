# LifeSphere Phase 5A — Step 2: Core Archive & Dashboard UI Audit

**Date:** 2026-11-28  
**Scope:** Audit ONLY (no source code, API, backend, database, or Step 1 foundation edits).  
**Target Modules:**
1. Dashboard (`frontend/app/dashboard/page.tsx`)
2. Documents Vault (`frontend/app/documents/page.tsx`, `frontend/components/documents/DocumentsVault.tsx`, `DocumentViewer.tsx`, `DocumentCard.tsx`)
3. Photos Vault (`frontend/app/photos/page.tsx`, `frontend/components/photos/PhotosVault.tsx`, `PhotoViewer.tsx`, `PhotoCard.tsx`)
4. Timeline / LifeStream (`frontend/app/timeline/page.tsx`, `frontend/components/timeline/LifeStream.tsx`, `globals.css` `.lg-timeline-spine`)

**Reference Aesthetic:** Phase 5A Step 1 Warm Editorial Archive Design System (`frontend/app/globals.css`) inspired by the Memory Book:
- **Canvas & Paper:** `#F5EFE2` (warm ivory), `#FBF7ED` (paper), `#FFFDF8` (elevated paper), `#EFE6D4` (parchment)
- **Walnut & Ink:** `#18100B` (deep walnut), `#241912` (walnut), `#2A1E16` (surface elevated), `#20160F` (ink primary), `#4A3A2A` (ink secondary), `#7A6652` (ink muted)
- **Accents:** `#9C7A47` / `#C4A068` (antique brass), `#2F5D46` (sage), `#9A6324` (ochre), `#963B2D` (terracotta)
- **Typography:** `--font-display` / `--font-serif` (`Cormorant Garamond`), `--font-prose` (`Lora`), `--font-sans` (`Manrope`), `--font-mono` (`IBM Plex Mono`)

---

## 1. Reusable Global Classes & Components Available (Step 1 Foundation)

From `frontend/app/globals.css` and shared UI components:
- **Surfaces & Cards:**
  - `.lg-card` — Dark walnut gradient (`#2A1E16 -> #1C130E`), antique brass border (`rgba(196, 160, 104, 0.26)`), `#F5EAD6` ivory text, `--shadow-md`/`--shadow-lg`.
  - `.lg-card-light` — Warm paper (`#FBF7ED`), subtle warm border (`rgba(110, 82, 52, 0.20)`), `#20160F` ink text, `--shadow-sm`.
- **Typography Helpers:**
  - `.ls-serif-title` / `.lg-display-title` — `Cormorant Garamond`, bold, `#F5EAD6`.
  - `.lg-editorial-serif` — `Cormorant Garamond`, semibold, tight editorial leading.
  - `.lg-body-copy` — `Lora`, `15.5px`, `1.7` line-height.
  - `.lg-meta-label` — `IBM Plex Mono`, `11px`, uppercase, `0.11em` tracking, `#B5A38C`.
- **Buttons & Inputs:**
  - `.ls-btn-primary` — Walnut fill (`#241912`), ivory text (`#F5EAD6`), brass border (`rgba(196, 160, 104, 0.35)`), `--radius-sm` (`4px`).
  - `.ls-btn-secondary` — Paper fill (`#FBF7ED`), ink text (`#20160F`), warm border (`--border`).
  - `.ls-input` — Elevated paper (`#FFFDF8`), warm border, antique brass `:focus`.
- **Responsive Layout Grids (`globals.css`):**
  - `.lg-hero-split-grid`, `.lg-glance-bento` (`.lg-bento-span-5`, `.lg-bento-span-7`), `.lg-twin-workspace-grid`
  - `.lg-timeline-container`, `.lg-timeline-spine`, `.lg-timeline-row`, `.lg-timeline-node-col`, `.lg-timeline-opposite-meta`
- **Shared Components:**
  - `LSModal` (`frontend/components/common/LSModal.tsx`) — Portal modal with backdrop blur and ESC handling.
  - `AnimatedNumber` & `ProvenanceBadge` (`frontend/components/ui/LifeGridPrimitives.tsx`) — Note: `designTokens.ts` / `HudElements.tsx` still contain legacy Forest/Indigo colors and should not be relied upon for Step 2 colors without inline/token overrides.

---

## 2. Page-by-Page Audit

### A. Dashboard (`frontend/app/dashboard/page.tsx`)

#### Current State
- Uses a **Deep Forest & Neon Lime** ("LifeGrid / Life Atlas") visual language inherited from `designTokens.ts`, sitting inside the new Step 1 warm ivory AppShell/Sidebar/TopBar.
- Structured into 5 sections: Editorial Split Hero, Section A (Living Overview Bento), Section B (Your Digital Home 3D/2D Twin), Section C (Connected Intelligence Systems 3-card grid), Section D (Intelligent Insights strip), and Section E (Your Life in Motion 3-card photo grid).

#### Specific Inconsistencies vs. Memory Book / Step 1 Aesthetic
1. **Colors:**
   - Forest ink (`#152720`), deep forest (`#1C3028`), and neon lime (`#D6F36A`) clash sharply with the walnut (`#241912` / `#18100B`), parchment (`#EFE6D4`), and antique brass (`#9C7A47` / `#C4A068`) shell.
   - Pure white cards (`#FFFFFF`) in Sections A, C, and E feel stark and clinical next to warm ivory (`#F5EFE2`) and paper (`#FBF7ED`).
   - Legacy accent colors: `#56B7A0` (neon mint), `#5B4B9E` / `#8878CA` (bright violet), `#2B4C9B` / `#6C8FF2` (electric blue), `#EAE7DC` (Section D).
2. **Cards & Borders:**
   - Uses `borderRadius: 18`–`24` and `rgba(21, 39, 32, 0.09)` borders instead of Step 1's sharper editorial `--radius-lg` (`8px`) / `--radius-md` (`6px`) and warm sepia borders (`rgba(110, 82, 52, 0.20)`).
   - Section B (`#digital-home-section`) and `House3DCanvas` loading fallback use `#152720` + `rgba(214, 243, 106, 0.22)` instead of deep walnut `.lg-card` (`#2A1E16 -> #1C130E`) + antique brass (`#C4A068`).
3. **Buttons & Interactive Pills:**
   - Primary CTA `"Explore Your Home"` uses `#152720` with `#D6F36A` neon text instead of `.ls-btn-primary` (walnut + ivory + brass).
   - `"Open Twin"` and 3D/2D toggle pills use `#D6F36A` neon lime backgrounds.
4. **Typography:**
   - Hero subtitle and card descriptions use default `--font-sans` instead of `Lora` (`--font-prose`) for editorial warmth on descriptive copy, and `fontWeight: 800` on `Cormorant Garamond` headings (which looks heavy compared to `600`/`700` editorial serif in the Memory Book).
5. **Loading & Error States:**
   - `House3DCanvas` dynamic fallback (`lines 29-46`) renders forest-green `#152720` + lime border.
   - `dashboardLoading` / `dashboardError` only show plain text inside the Upcoming card (`lines 548-551`).
6. **Desktop & Mobile Responsiveness:**
   - `.lg-hero-split-grid`, `.lg-glance-bento`, and `.lg-twin-workspace-grid` stack cleanly on mobile (`< 768px` switches 3D Twin to 2D room grid). Card padding (`20px 22px`) and `minmax(260px, 1fr)` grids are mobile-safe, though `borderRadius: 24` on Section B feels bulky on 390px viewports.

#### Proposed Visual Improvements
- Replace `#152720` / `#1C3028` / `#D6F36A` with **walnut (`#241912`, `#18100B`)** and **antique brass (`#C4A068`, `#9C7A47`)**; replace `#FFFFFF` cards with `.lg-card-light` (`#FBF7ED`, warm sepia border, `8px` radius).
- Map Section C semantic top-accent strips to the Step 1 palette: **Sage (`#2F5D46`)** for Energy, **Antique Brass (`#9C7A47`)** for Finances, **Walnut/Ochre (`#6E4E2E` / `#9A6324`)** for Personal & Space Vault.
- Restyle Section B (`#digital-home-section`) as a rich **walnut folio showcase** (`linear-gradient(155deg, #241912 0%, #18100B 100%)`, brass active toggles `#C4A068` on `#18100B`, sage `#3E7358` room metrics).
- Restyle Section D (`Intelligent Insights`) on `#EFE6D4` (parchment) with warm sepia border and `Lora` insight copy.
- Use `.ls-btn-primary` and `.ls-btn-secondary` for hero CTAs.

---

### B. Documents Vault (`frontend/app/documents/page.tsx`, `DocumentsVault.tsx`, `DocumentViewer.tsx`, `DocumentCard.tsx`)

#### Current State
- `documents/page.tsx` wraps `DocumentsVault` in `AppShell` with `LoadingIndicator` (legacy `#5B5CE2` indigo spinner from `HudElements.tsx`).
- `DocumentsVault.tsx` renders a **Midnight Navy & Neon Cyan** interface (`#1A2637`, `#141E2D`, `#080D16`, `#36C8F4`, `#21D6B0`) on top of the warm ivory canvas.
- Because `DocumentsVault.tsx` uses `.lg-card` on its Proactive Intelligence and Document Grid cards (`lines 458, 720, 904, 911, 918`), Step 1's `.lg-card` override turned those cards **walnut**, creating a jarring clash with the **midnight navy** header (`#1A2637`), **neon cyan** accents (`#36C8F4`), **purple** Remind button (`#7775FF`), and **JetBrains Mono** labels.
- `DocumentViewer.tsx` opens a `#080D16` navy full-screen modal containing `.lg-card` walnut columns paired with `#141E2D` navy badges and `#36C8F4` cyan borders.
- `DocumentCard.tsx` is currently unused by `DocumentsVault.tsx` and uses legacy `#1C2430` / `#5B5CE2` / `bg-white`.

#### Specific Inconsistencies
1. **Color Clash:** Midnight navy header + neon cyan (`#36C8F4`) + neon teal (`#21D6B0`) + bright indigo (`#7775FF`) + rose (`#FB7185`) vs. Step 1 `.lg-card` walnut (`#2A1E16`) and ivory canvas (`#F5EFE2`).
2. **Typography:** Hardcoded `fontFamily: 'JetBrains Mono, monospace'` (`lines 297, 487, 494, 779, 796, 827, 849`) instead of `var(--font-mono)` (`IBM Plex Mono`).
3. **Buttons & Inputs:**
   - Upload CTA uses neon cyan-to-teal gradient (`linear-gradient(135deg, #21D6B0 0%, #36C8F4 100%)`) with `#080D16` text.
   - Search box uses `#080D16` dark fill with `rgba(54, 200, 244, 0.35)` border instead of `.ls-input` (`#FFFDF8`).
   - Filter pills use `#0D1421` and cyan gradients instead of warm parchment/walnut active states.
   - Category badges (`CAT_COLORS`) use neon hexes (`#FFBA70`, `#36C8F4`, `#7775FF`, `#21D6B0`, `#F43F5E`).
4. **Loading & Empty States:**
   - Page-level `LoadingIndicator` uses `#5B5CE2` indigo spinner.
   - Vault loading/error/empty states use `#36C8F4` / `#FFBA70` icons inside `.lg-card` walnut boxes with `#F5F7FC` cool-white text.
5. **Responsive Layout:**
   - Search bar has `minWidth: 245` which is safe on 390px, and grid uses `repeat(auto-fit, minmax(290px, 1fr))` (cards fit mobile, though header padding `28px 30px` and `DocumentViewer` `padding: 24px 32px` can feel tight on `< 480px`).

#### Proposed Visual Improvements
- **Header Banner:** Convert to a warm **walnut archival header** (`linear-gradient(180deg, #241912 0%, #18100B 100%)` with subtle brass radial glow, `rgba(196, 160, 104, 0.26)` border, `#F5EAD6` serif title, `Lora` subtitle) or clean parchment editorial header. Walnut header + `.lg-card-light` document cards (or `.lg-card` walnut cards) creates a cohesive Memory Book archive feel; **recommended:** Walnut archival header + `.lg-card-light` (`#FBF7ED` paper) document cards with sepia borders so each document reads like an archival folio sheet on the ivory desk!
- **Upload CTA & Search:** Use antique brass primary CTA (`#C4A068` / `#9C7A47` or `.ls-btn-primary`) and `.ls-input` warm paper search input.
- **Category Palette (`CAT_COLORS`):** Remap to muted archival inks: Government (`#9A6324` ochre), Financial (`#2F5D46` sage), Travel (`#6E4E2E` umber), Warranty (`#9C7A47` antique brass), Medical (`#963B2D` terracotta).
- **DocumentViewer Modal:** Align backdrop (`rgba(24, 16, 11, 0.92)`), header, `.lg-card` / `.lg-card-light` inspection columns, and buttons with walnut, parchment, and antique brass; replace `#36C8F4` with `#C4A068` / `#9C7A47`.
- **Loading Fallback (`documents/page.tsx`):** Replace `LoadingIndicator` indigo spinner with an antique brass / walnut archival spinner.

---

### C. Photos Vault (`frontend/app/photos/page.tsx`, `PhotosVault.tsx`, `PhotoViewer.tsx`, `PhotoCard.tsx`)

#### Current State
- `photos/page.tsx` renders a custom loading fallback with `#5B5CE2` indigo spinner.
- `PhotosVault.tsx` shares the exact same **Midnight Navy & Neon Teal/Cyan** header, search bar, filter pills, and loading/empty states as `DocumentsVault.tsx`.
- Photo masonry grid (`columns: 290px`) uses `#141E2D` cards with `#36C8F4` hover border and `rgba(8, 13, 22, 0.9)` overlay.
- **Critical Modal Mismatch:** Clicking any photo opens `PhotoViewer.tsx`, which is still in the **legacy Cool Off-White & Indigo** theme (`#F7F6F2`, `#5B5CE2`, `#E8E7FF`, `#E5E3DC`, `#17181C`).
- `PhotoCard.tsx` is unused by `PhotosVault.tsx` and also uses `#5B5CE2` / `#E5E3DC`.

#### Specific Inconsistencies
1. **Theme Split Across Page vs. Modal:** Dark navy/neon-teal gallery (`PhotosVault.tsx`) opens a cool-white/indigo lightbox (`PhotoViewer.tsx`), neither matching the Step 1 warm walnut/ivory/brass system.
2. **Colors & Typography:** `#1A2637`, `#21D6B0`, `#36C8F4`, `JetBrains Mono` in `PhotosVault.tsx`; `#5B5CE2`, `#E8E7FF`, `#17181C` in `PhotoViewer.tsx` and `photos/page.tsx`.
3. **Photo Cards:** `#141E2D` background and `#36C8F4` hover border instead of warm walnut/ivory gallery frames with antique brass hover border and warm sepia vignette (`rgba(24, 16, 11, 0.88)`).
4. **Empty State:** Currently inside the masonry `columns: 290px` container (`line 478`), which can constrain the empty-state card to a single column instead of spanning full width when `filtered.length === 0`!
5. **Responsive Layout:** `columns: 290px` adapts cleanly from 1 column on mobile (390px) to 3–4 columns on desktop. `PhotoViewer` stacks `grid-cols-1 lg:grid-cols-12`, though on mobile `h-full` inside `overflow-hidden` (`line 96`) can clip the metadata inspector below the image if not scrollable.

#### Proposed Visual Improvements
- **Header, Search, Filters & Upload CTA:** Align with the same warm walnut/parchment/brass system as Documents Vault (walnut header banner, `.ls-input` search, parchment/walnut filter chips, antique brass upload button, `var(--font-mono)`).
- **Gallery Cards:** Frame photos in warm walnut/sepia borders (`rgba(110, 82, 52, 0.25)`), antique brass hover (`#C4A068`), warm espresso gradient overlay (`rgba(24, 16, 11, 0.88)`), and sage (`#3E7358` / `#2F5D46`) `"Linked to Timeline Chapter →"` badge.
- **Empty State:** Render empty state outside the CSS `columns` wrapper so it spans full width cleanly using `.lg-card-light`.
- **PhotoViewer Lightbox:** Redesign surface colors to match Memory Book / Step 1: warm walnut backdrop or warm ivory `#F5EFE2` canvas with `#FBF7ED` paper inspector panel, `#20160F` ink, `#9C7A47` antique brass icons/accents, and mobile-safe vertical scrolling.
- **Loading Fallback (`photos/page.tsx`):** Replace `#5B5CE2` spinner with antique brass `#9C7A47`.

---

### D. Timeline / LifeStream (`frontend/app/timeline/page.tsx`, `frontend/components/timeline/LifeStream.tsx`, `globals.css`)

#### Current State
- Recently fixed functionally (Journal entries are first-class `'journal'` items, `?highlight=` works, `#memories` anchor works, empty state works).
- Visually, `LifeStream.tsx` has a **3-way theme collision**:
  1. **Header & Filter Bar (`lines 250-540`):** Light-mode **Electric Blue (`#1D4ED8`) + Slate (`#111827`) + Pure White (`#FFFFFF`)** pills + `JetBrains Mono` + `#36C8F4` cyan counter.
  2. **Timeline Spine (`globals.css:546`):** Legacy **Cyan → Teal → Purple** gradient (`#25B8DF -> #17B997 -> rgba(119, 117, 239, 0.35)`).
  3. **Timeline Cards & Chapter Modal (`lines 625-1561`):** Dark **Midnight Navy (`#172435 -> #101A27`, `#0D1421`)** with `#25B8DF` cyan hover, `#17B997` teal badges, and `#DDAA66` dates.
- `timeline/page.tsx` loading text uses `#6B6D73` and has an unused `LoadingIndicator` import.

#### Specific Inconsistencies
1. **Header & Filter Chips:** `#1D4ED8` blue badge/button/search icon and `#111827` slate active filter pills clash with the warm ivory/walnut/brass AppShell.
2. **Inline Create Form (`lines 377-449`):** Uses `#FFFFFF` inputs and `#1D4ED8` `"Save Memory"` button instead of `.ls-input` and `.ls-btn-primary`.
3. **Timeline Cards & Nodes:** Navy `#172435` cards with `#25B8DF` cyan borders/links (`"Inspect Chapter"`, opposite-side date labels) instead of `.lg-card-light` (warm paper `#FBF7ED` archival chapter cards) or `.lg-card` (walnut) with antique brass (`#9C7A47` / `#C4A068`) and sage (`#2F5D46`) accents.
4. **Central Spine (`.lg-timeline-spine`):** Cyan/teal/purple gradient in `globals.css:546` clashes with warm parchment/brass. (Note: modifying `.lg-timeline-spine` in `globals.css` should be done carefully or scoped via a Timeline class if Step 1 `globals.css` is frozen; see Section 3.)
5. **Chapter Inspection Modal (`lines 1040-1561`):** Uses `#0D1421` dark navy + `#36C8F4` cyan borders/buttons instead of walnut `#18100B`/`#241912` or warm parchment `#FBF7ED` + antique brass.
6. **Empty State:** Currently styled with `#FFFFFF` / dark navy depending on state; should use `.lg-card-light` (`#FBF7ED`) with warm sepia border and `Cormorant Garamond` heading + `Lora` body.

#### Proposed Visual Improvements
- **Header & Controls:** Use warm parchment/paper header container (`.lg-card-light` or subtle bottom rule on `#F5EFE2`), antique brass badge (`rgba(156, 122, 71, 0.12)` + `#9C7A47`), `Cormorant Garamond` heading (`#20160F`), `Lora` subtitle (`#4A3A2A`), `.ls-input` search, `.ls-btn-primary` `"New Memory"` button, and warm walnut/parchment filter chips (`#241912` active with `#F5EAD6` text; `#FBF7ED` inactive with `#4A3A2A` text).
- **Timeline Cards & Spine:**
  - Use `.lg-card-light` (`#FBF7ED` paper cards with warm sepia border and antique brass hover) so the alternating timeline reads like an illuminated archive chronicle on the `#F5EFE2` ivory page, with `#9C7A47` antique brass `"Inspect Chapter"` link and `#2F5D46` sage expense/category pills.
  - Replace cyan/teal/purple spine gradient with an antique brass-to-sepia gradient (`linear-gradient(180deg, #9C7A47 0%, #C4A068 55%, rgba(110, 82, 52, 0.25) 100%)`), either in a dedicated timeline class or scoped override so Step 1 tokens remain intact.
- **Chapter Inspection Modal:** Convert `#0D1421` / `#36C8F4` modal to warm walnut header (`#241912`) + warm ivory/paper body (`#F5EFE2` / `#FBF7ED`) or rich walnut modal with `#C4A068` antique brass accents and `Lora` narrative summary.

---

## 3. Exact Files Requiring Modification (Upon Approval)

1. `frontend/app/dashboard/page.tsx` — Palette, cards, Section B walnut showcase, Section C semantic accents, Section D parchment strip, CTAs.
2. `frontend/app/documents/page.tsx` — Warm archival loading fallback (replacing indigo `LoadingIndicator`).
3. `frontend/components/documents/DocumentsVault.tsx` — Walnut archival header, `.ls-input` search, parchment/walnut filter pills, antique brass upload CTA, `.lg-card-light` document cards, archival `CAT_COLORS`.
4. `frontend/components/documents/DocumentViewer.tsx` — Walnut/parchment/brass 3-column modal replacing `#080D16` / `#36C8F4`.
5. `frontend/app/photos/page.tsx` — Warm archival loading fallback (replacing `#5B5CE2` spinner).
6. `frontend/components/photos/PhotosVault.tsx` — Walnut archival header, `.ls-input` search, parchment/walnut filter pills, antique brass upload CTA, warm sepia photo frames, full-width `.lg-card-light` empty state.
7. `frontend/components/photos/PhotoViewer.tsx` — Warm ivory/walnut/brass lightbox replacing `#F7F6F2` / `#5B5CE2` indigo theme, plus mobile scroll fix.
8. `frontend/app/timeline/page.tsx` — Warm archival loading text & remove unused `LoadingIndicator` import.
9. `frontend/components/timeline/LifeStream.tsx` — Warm editorial header, `.ls-btn-primary` `"New Memory"`, `.ls-input` create form, walnut/parchment filter chips, `.lg-card-light` chapter cards, antique brass spine/node accents, warm walnut/paper chapter modal.
   *(Optional/Cleanest for spine: add a scoped `.ls-timeline-spine-warm` style or inline gradient on the spine element in `LifeStream.tsx` so `globals.css` from Step 1 does not need to be touched.)*

*(Note: `DocumentCard.tsx` and `PhotoCard.tsx` are currently unused by `DocumentsVault.tsx` and `PhotosVault.tsx`; either leave untouched or align if desired — not required for the 4 active routes.)*

---

## 4. Recommended Implementation Order

1. **Documents Vault (`documents/page.tsx`, `DocumentsVault.tsx`, `DocumentViewer.tsx`)** — High impact because `.lg-card` walnut cards are already colliding with the navy/cyan shell.
2. **Photos Vault (`photos/page.tsx`, `PhotosVault.tsx`, `PhotoViewer.tsx`)** — Shares the same header/filter pattern as Documents Vault and fixes the dark-gallery → cool-indigo-modal clash and empty-state column bug.
3. **Timeline / LifeStream (`timeline/page.tsx`, `LifeStream.tsx`)** — Unifies the 3-way blue/navy/cyan collision while preserving all recent Timeline bugfixes (`'journal'` type, `?highlight=`, `#memories`, empty state).
4. **Dashboard (`dashboard/page.tsx`)** — Largest file (`1116` lines); converts the 5-section LifeGrid Forest/Lime layout cleanly to Warm Ivory/Walnut/Brass/Sage while keeping `House3DCanvas` 3D scene and all live API bindings intact.

---

## 5. Functional Regression Risks & Verification Plan

### Risks to Guard Against
- **Timeline Regressions:** Removing or altering `'journal'` `itemType`, `Journal` filter chip, `?highlight=` auto-open, `id="memories"`, or the empty-state condition (`memories.length === 0`).
- **Documents/Photos Pipelines:** Breaking hidden `<input type="file">` refs, multi-stage upload progress (`uploadDocument -> processDocument -> analyzeDocument -> embedDocument`), `handleDelete`, `handleReminder`, or `?highlight=` deep-linking.
- **Dashboard Integrations:** Breaking `fetchLifeGridOverview`, `getSafeToSaveIntelligence`, `fetchDashboardSummary`, `House3DCanvas` room/appliance selection, or `Orbit AI` prompt triggers.
- **Mobile Overflow:** Ensuring 390px viewports have zero horizontal overflow (`scrollWidth <= innerWidth`), especially in `PhotoViewer`, `DocumentViewer`, and `LifeStream` modals.

### Post-Implementation Verification Plan (After Approval)
1. **Static Checks:** `tsc --noEmit` (`0` errors) and `npm --prefix frontend run build` (`exit 0`).
2. **Automated Suites:**
   - `python backend/tests/test_phase4a_core_integration.py` (verifies upload, OCR, timeline deep-link, cross-user isolation, sign-out).
   - `python backend/tests/test_phase4b_memory_book.py` (verifies Memory Book remains untouched and passing).
   - `repro_timeline_interactions.py` (verifies `/timeline` empty/populated states, `Journal` filter, modal open, 0 console/page errors, 0 mobile overflow).
3. **Visual Playwright Audit (Desktop `1440x900` & Mobile `390x844`):**
   - Capture authenticated screenshots of `/dashboard`, `/documents` (+ `DocumentViewer`), `/photos` (+ `PhotoViewer`), and `/timeline` (+ Chapter Modal) to confirm zero neon-lime/cyan/indigo remnants, readable contrast, and zero horizontal overflow.

# LifeSphere — Global Design Transformation: Audit & Design System Proposal

**Date:** 2026-11-27  
**Reference:** `/journal` Full-Screen Memory Book Aesthetic  
**Status:** Audit & Proposal Only (Awaiting Approval — Zero Code Changes Applied)

---

## 1. Visual Identity Direction

Using the redesigned **Memory Book** (`/journal`) as our North Star, LifeSphere will evolve from a mixed dark-tech/SaaS-card aesthetic into a **warm, timeless Personal Life Archive & Intelligent Editorial Workspace**:

- **Surfaces:** Warm ivory & parchment (`#FBF7ED`, `#F4ECDC`, `#EAE0CC`) paired with deep walnut & espresso (`#241912`, `#18100B`, `#0D0906`) for navigation, framing, and high-contrast focal panels.
- **Accents:** Antique brass & muted gold (`#C4A068`, `#9C7A47`, `#7A5C38`), warm sage/forest (`#3E6B56`) for positive/calibrated states, and muted terracotta (`#A64B38`) for alerts/destructive actions — replacing neon cyan (`#38BDF8`, `#25B8DF`), electric lime (`#D6F36A`), and bright violet (`#7775EF`).
- **Typography:**
  - **Editorial Serif Headings:** `Cormorant Garamond` (`--font-serif-display`) for page titles, section headers, and prominent KPI/year numerals.
  - **Long-Form & Editorial Prose:** `Lora` (`--font-serif-body`) for journal entries, AI narrative explanations, and summaries.
  - **Clean UI & Tabular Numbers:** `Manrope` (`--font-sans`) for controls/labels/tables and `IBM Plex Mono` (`--font-mono`) with `tabular-nums` for financial figures, kWh metrics, dates, and folios.
- **Craftsmanship:** Crisp `4px–8px` archival corners (replacing `20px–28px` pill/bubble cards), fine `1px` antique rules, subtle paper grain, and calm, generous whitespace — **without turning every page into a literal book**.

---

## 2. Existing Global Baseline (`globals.css`, `ThemeProvider.tsx`, `layout.tsx`)

Inspecting `frontend/app/globals.css` and `frontend/providers/ThemeProvider.tsx` reveals three competing visual layers:
1. `globals.css` header comments define `#090E17` / `#25B8DF` / `#17B997` (dark cyber control-center).
2. `:root` defines `#F3F1E8` / `#1C3028` / `#D6F36A` / `#6C8FF2` (Life Atlas forest & lime), while `--font-serif` is mis-aliased to `Sora` (line 84) and `--radius-lg`/`xl` default to `20px`/`28px`.
3. Individual pages hardcode inline hex colors (`#090E17`, `#38BDF8`, `#14B8A6`, `#7775EF`), bypassing CSS variables.

---

## 3. Module-by-Module Assessment (All 17 Modules)

| # | Module | Current Colors & Typography | Current Layout & Components | Conflicts with Memory Book Aesthetic | Reuse vs. Redesign | Accessibility & Responsive Notes |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Global Layout & `AppShell`** | `#F3F1E8` canvas, `AnimatedBackground`, `CustomCursor`, `Sora`/`Manrope` | Fixed `Sidebar` + `TopBar` + `.ls-main-viewport` | `AnimatedBackground` & `CustomCursor` add tech-demo flair; `--font-serif` points to `Sora` | **Reuse** shell structure; **Redesign** `globals.css` tokens & remove/mute decorative cursor/orb glow | Ensure `prefers-reduced-motion` disables ambient animations; preserve skip-to-content & focus rings |
| 2 | **Sidebar & TopBar** | Dark slate/forest (`#090E17`/`#1C3028`), cyan/teal/lime group dots | Grouped nav (`ECOSYSTEM`, `PERSONAL`, `GRIDMIND`, `SAFE_TO_SAVE`, `SPACE`, `CONNECT`), Search button, `+ Capture`, Sign Out | Neon group dots (`#25B8DF`, `#D6F36A`, `#7775EF`) & glassmorphic TopBar clash with walnut/brass | **Reuse** nav hierarchy & mobile drawer; **Redesign** to deep walnut (`#1B130E`) + antique brass active indicator (`#C4A068`) | Maintain `44px` touch targets on mobile drawer; high-contrast ivory text (`#F5EAD6` on `#1B130E` > 12:1) |
| 3 | **Dashboard** (`/dashboard`) | Mixed dark `lg-card` hero + light `lg-card-light` summary strips, cyan/teal badges | Overview KPIs, Recent Docs/Photos, Timeline Preview, Twin & Safe-to-Save summary cards | Looks like a split dark/light SaaS telemetry board rather than a personal archive | **Reuse** data hooks & card slots; **Redesign** as warm parchment archive grid with walnut focal header & serif greeting | Avoid cramped multi-badge rows on `<640px`; keep numeric KPIs in `tabular-nums` |
| 4 | **Documents Vault** (`/documents`) | `DocumentsVault.tsx` dark/slate cards, rounded pills, cyan upload progress | Filter tabs, search bar, document grid, `DocumentViewer` modal | Bright cyan/amber pills and heavy dark cards clash with archival paper | **Reuse** `DocumentViewer`, OCR/RAG pipeline; **Redesign** into archival ledger cards with crisp `6px` corners & sepia metadata | Ensure PDF/scan viewer modal has keyboard `Escape` & readable light/dark contrast |
| 5 | **Photos Vault** (`/photos`) | `PhotosVault.tsx` dark gallery cards, cyan upload pills | Category filter, photo grid, `PhotoViewer` modal | Dark neon-accented frame around warm personal memories | **Reuse** EXIF/caption pipeline & `PhotoViewer`; **Redesign** as ivory/linen archival photo mats (`4px` border) | Add `alt` text fallbacks; ensure responsive 1–4 column grid without overflow |
| 6 | **Timeline / LifeStream** (`/timeline`) | `LifeStream.tsx` mixed dark cards & bright category badges | Year/month filters, chronological stream (`MemoryEvent`, `Document`, `Photo`, `JournalEntry`), story modal | Bright category badges & rounded SaaS timeline cards | **Reuse** chronological grouping & story modal; **Redesign** as editorial chronicle with serif date headers & fine vertical sepia rule | Keep filter controls wrapping cleanly on mobile |
| 7 | **Memory Graph** (`/graph`) | Dark `#090E17` canvas, neon node colors, `MemoryInsightPanel` | Interactive force/node graph + side insight drawer | Neon node palette feels sci-fi rather than an archival mind-map | **Reuse** graph engine & `MemoryInsightPanel`; **Redesign** canvas to deep espresso (`#140E0A`) with parchment/brass/sage/umber node palette | Provide keyboard-accessible node list/zoom controls & clear contrast labels |
| 8 | **Orbit AI** (`/chat`) | Dark `lg-card` composer, `#38BDF8` -> `#14B8A6` gradient icon & Send button, monospace thinking banner | Full-page chat thread, suggested prompts, clickable citations, grounding badges | Bright cyan-teal gradient buttons & terminal-style monospace status feel robotic | **Reuse** `useOrbitStore`, grounded RAG, citations & Twin cards; **Redesign** as a calm personal research desk (parchment/espresso thread, `Lora` prose for AI answers, brass citations) | Preserve clear distinction between *Retrieved Vault Facts* and *AI-Generated Explanation* |
| 9 | **Reminders** (`/upcoming`) | Dark/light cards, rose/amber urgency pills | Filter tabs (`Pending`, `Completed`), create form, obligation cards | High-saturation rose/cyan badges & `16px–20px` rounded cards | **Reuse** CRUD & auto-generated document alerts; **Redesign** as an understated desk agenda with warm terracotta due indicators | Keep checkbox/complete actions keyboard focusable (`min-h-[40px]`) |
| 10 | **Subscriptions** (`/subscriptions`) | Dark KPI header, indigo/cyan badges, `Recharts`/cards | Monthly normalized spend, active/cancelled plans, CRUD form | Bright indigo (`#7775EF`) & cyan accents | **Reuse** Decimal normalization & CRUD; **Redesign** into a crisp financial ledger with `tabular-nums` & muted brass/sage status tags | Ensure tables/cards stack cleanly on `<768px` |
| 11 | **Circles & Connect** (`/circles`, `/connect`) | Mixed `lg-section-light` hero + dark `lg-card` chat stream, `#25B8DF`/`#17B997` buttons | Circle list, invite form, thread messages, Save-to-Timeline | Bright blue/emerald accents and dark SaaS chat bubbles | **Reuse** Circle membership, invites & `save-memory`; **Redesign** as private correspondence cards on warm ivory/walnut | Keep error/loading banners high-contrast and readable |
| 12 | **Space Intelligence** (`/space`) | `lg-section-light` + dark belongings grid, `#DDAA66` amber & `#FCD34D` buttons | Room filter, belongings grid, QR boxes, retrieval reminder button | Alternating dark/light blocks with bright yellow/amber pills | **Reuse** `SpaceItem` CRUD, `Room` sync & retrieval reminders; **Redesign** as a clean household inventory catalog | Ensure room filter & add-item form wrap cleanly on tablet/mobile |
| 13 | **ReHome** (`/rehome`) | Dark/light mixed cards, bright teal/indigo action pills | Discovery feed, category filter, create listing, owner-only status/delete | Generic marketplace SaaS pills | **Reuse** `RehomeListing` lifecycle & ownership guards; **Redesign** as curated archival exchange cards on parchment | Keep owner-only controls visually distinct & accessible |
| 14 | **Analytics** (`/analytics`) | `lg-card` & `lg-card-light`, bright cyan/teal/violet chart strokes | Monthly expense trends, category breakdown, utility & subscription metrics | Neon chart colors & heavy glassmorphic shadows | **Reuse** `AnalyticsDashboard` API & charts; **Redesign** chart palette to antique brass (`#B08948`), deep forest (`#2E5A44`), slate-umber (`#5B6470`), terracotta (`#B35C44`) | Maintain clear axis contrast & non-color legend labels for color-blind accessibility |
| 15 | **Safe-to-Save** (`/safe-to-save`) | `lg-card` dark financial panels + indigo/violet (`#7775EF`) accents + provenance badges | Income/essentials inputs, Safe-to-Save gauge, 6-month forecast, Savings Goals | Violet/neon badges & dark glass cards | **Reuse** Decimal math, `CALIBRATED`/`DOCUMENT_EXTRACTED`/`SIMULATED` provenance; **Redesign** as a refined private wealth ledger on warm ivory & espresso | Keep `tabular-nums` alignment and clear provenance distinction |
| 16 | **Adaptive Household Twin** (`/twin`) | Alternating `lg-card` & `lg-card-light`, bright cyan/teal sliders, `UtilityRecord` grid | Preset/household controls, 2D/3D room layout, appliance sliders, calibration, utility upload | Neon telemetry accents & mixed dark/light sections | **Reuse** Twin engine, Recharts, 2D/3D room canvas, & `Upload Bill`; **Redesign** controls & chart palette to walnut/ivory/sage/brass | Keep interactive sliders keyboard-accessible & prevent horizontal scroll on mobile |
| 17 | **Memory Book** (`/journal`) | Warm ivory/parchment, dark walnut binding, `Cormorant Garamond` + `Lora`, antique brass | Archival index, On This Day keepsakes, Full-Screen two-page spread, scan lightbox | **Reference Standard** — already aligned! | **Keep** as visual anchor; extract shared tokens into `globals.css` | Already verified at `1440x900` and `390x844` with 0 overflow |

---

## 4. Proposed Global Design System

### A. Color Tokens (`:root` in `globals.css`)
- **Canvas & Paper Surfaces:**
  - `--bg-canvas`: `#F5EFE2` (Primary workspace background — warm aged ivory)
  - `--bg-paper`: `#FBF7ED` (Primary card / archival sheet surface)
  - `--bg-paper-elevated`: `#FFFDF8` (Focused inputs, modals, active panels)
  - `--bg-parchment`: `#EFE6D4` (Subtle inset panels, table headers, read-only OCR blocks)
- **Walnut & Espresso Surfaces (Navigation & Focal Anchors):**
  - `--bg-walnut-deep`: `#18100B` (Sidebar & full-screen backdrop)
  - `--bg-walnut`: `#241912` (Primary dark buttons, active tabs, focal hero cards)
  - `--bg-walnut-soft`: `#32241B` (Hover states on dark surfaces)
- **Ink & Text Hierarchy:**
  - `--ink-primary`: `#20160F` (Headings & primary text on light — contrast > 14:1 on `#FBF7ED`)
  - `--ink-secondary`: `#4A3A2A` (Body prose & descriptions)
  - `--ink-muted`: `#7A6652` (Metadata, dates, folios, captions)
  - `--ink-on-dark`: `#F5EAD6` (Primary text on walnut)
  - `--ink-on-dark-muted`: `#C8B79F` (Secondary text on walnut)
- **Antique Accents & Semantic States:**
  - `--accent-brass`: `#9C7A47` / `#C4A068` (Focus rings, active borders, editorial rules, highlights)
  - `--semantic-sage`: `#2F5D46` (Success, verified, calibrated, positive savings)
  - `--semantic-ochre`: `#9A6324` (Warnings, pending, AI quota/fallback notices)
  - `--semantic-terracotta`: `#963B2D` (Errors, overdue obligations, delete actions)
- **Chart Palette (Analytics, Twin, Safe-to-Save):**
  - Series 1: `#9C7A47` (Antique Brass)
  - Series 2: `#2F5D46` (Deep Sage)
  - Series 3: `#4A607A` (Archival Slate)
  - Series 4: `#A6523E` (Terracotta)

### B. Typography Scale
- **Display / Page Titles (`Cormorant Garamond`, `--font-serif-display`):** `clamp(1.75rem, 2.8vw, 2.5rem)`, `font-weight: 700`, `letter-spacing: -0.01em`, `line-height: 1.15`.
- **Section Headings (`Cormorant Garamond`):** `1.35rem–1.6rem`, `font-weight: 700`.
- **Editorial Prose / Orbit AI Answers (`Lora`, `--font-serif-body`):** `0.95rem–1.05rem`, `line-height: 1.72`, `max-width: 65ch`.
- **UI Labels, Controls & Dense Tables (`Manrope`, `--font-sans`):** `0.8125rem–0.875rem` (`13px–14px`).
- **Numeric KPIs, Dates, Folios & Codes (`IBM Plex Mono`, `--font-mono`):** `font-variant-numeric: tabular-nums`.

### C. Borders, Radius & Shadows
- **Radii:** `--radius-sm: 4px`, `--radius-md: 6px`, `--radius-lg: 8px` (eliminating `20px–28px` pill-box bloat).
- **Borders:** `1px solid rgba(110, 82, 52, 0.22)` on light paper; `1px solid rgba(196, 160, 104, 0.28)` on walnut.
- **Shadows:** Subtle archival elevation (`0 8px 24px rgba(24, 16, 8, 0.06)`) and walnut modal depth (`0 24px 60px rgba(10, 7, 5, 0.45)`), zero neon glow shadows.

### D. Core Component Standards
- **Buttons:** Primary (`#241912` walnut fill, `#FBF7ED` text, `4px` radius), Secondary (`#FBF7ED` fill, `1px solid rgba(110,82,52,0.35)`), Accent (`#6E4E2E` umber/brass), Destructive (`transparent` + `#963B2D` border/text).
- **Inputs & Forms:** `#FCF9F2` background, `1px solid rgba(110, 82, 52, 0.3)` border, `#9C7A47` focus ring.
- **Cards & Tables:** `.ls-paper-card` (warm `#FBF7ED` with crisp hairline border and subtle top/left editorial rule) and `.ls-ledger-table` (tabular numbers, hairline `#E5D8C0` row dividers, zero zebra neon).
- **Modals & Drawers:** `#FBF7ED` archival sheet over `rgba(14, 10, 7, 0.78)` study backdrop.
- **Empty, Loading & Error States:** Warm parchment containers with `Lora` italic empty copy, subtle shimmer/skeleton in `#EAE0CC`, and terracotta-bordered error banners with explicit retry actions.
- **Responsive Rules:** Desktop (`>=1024px`) persistent walnut sidebar + multi-column archival grid; Tablet (`768px–1023px`) collapsible sidebar + 2-column grid; Mobile (`<768px`) single-column stack, drawer nav, `>=44px` touch targets, zero horizontal overflow.

---

## 5. Component Strategy

1. **Standardize Shared Primitives (`frontend/components/ui/ArchivalPrimitives.tsx`):**
   - `ArchivalHeader`, `PaperCard`, `WalnutCard`, `LedgerStat`, `ProvenanceChip`, `ArchivalEmptyState`, `ArchivalErrorBanner` — gradually replacing ad-hoc inline `style={{ ... }}` objects across pages.
2. **Preserve Existing Business Components:**
   - Keep all Zustand stores (`useAuthStore`, `useOrbitStore`, `useDocumentStore`, `usePhotoStore`), `apiService.ts`, React Query hooks, and chart/3D components (`Recharts`, `LifeGridPrimitives`, `FloorPlan2D`) intact, swapping only their color/typography props to consume the new CSS tokens.

---

## 6. Phased Implementation Order & Risk Analysis

| Phase | Scope | Risk & Mitigation |
| :--- | :--- | :--- |
| **Step 1: Global Tokens & Shell** | Update `globals.css` tokens (`--font-serif` -> `Cormorant Garamond`), `Sidebar.tsx`, `TopBar.tsx`, `SearchOverlay.tsx`, `AddActionSheet.tsx`, `login/page.tsx`. | **Low-Medium:** Inline hex overrides in pages will still show until Step 2–4; test `AppShell` navigation & Sign Out immediately. |
| **Step 2: Core Archive & Dashboard** | `dashboard/page.tsx`, `DocumentsVault.tsx`, `PhotosVault.tsx`, `LifeStream.tsx`, `upcoming/page.tsx`, `graph/page.tsx`. | **Medium:** Preserve all `?highlight=` deep-links, `DocumentViewer`, `PhotoViewer`, and Playwright selectors. |
| **Step 3: Orbit AI & Social** | `chat/page.tsx`, `Spotlight.tsx`, `circles/page.tsx`, `connect/page.tsx`, `space/page.tsx`, `rehome/page.tsx`. | **Low:** Keep `useOrbitStore` grounding/citation rendering and Connect/ReHome forms untouched functionally. |
| **Step 4: Financial & Energy Intelligence** | `analytics/page.tsx`, `safe-to-save/page.tsx`, `subscriptions/page.tsx`, `twin/page.tsx`, `LifeGridPrimitives.tsx`. | **Medium:** Financial/utility charts and `tabular-nums` legibility must remain crisp; verify all Phase 3C-2/3C-3/4A Playwright assertions pass. |

**Key Risks:**
- **Playwright Selector Breakage:** Do not rename `aria-label`, `placeholder`, or semantic button labels tested across Phase 1–4B suites during styling updates.
- **Readability on Charts/Tables:** Avoid overly low-contrast sepia on parchment for dense numbers; enforce `#20160F` espresso ink (`>14:1` contrast) for all financial/energy figures.

---

Awaiting your approval before beginning Step 1 of the Global Design Transformation.

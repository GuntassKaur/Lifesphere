# LifeSphere — Frontend Baseline Inventory (Pre-Transformation)

**Date:** 2026-11-28  
**Purpose:** Complete baseline record of all existing routes, components, Zustand stores, API integrations, auth flows, forms, modals, and current visual states before applying the `LifeSphere — The Film.html` editorial design system.

---

## 1. Core Stores, Providers & Services (Preserve Unchanged)

| Layer | File | Responsibility |
| :--- | :--- | :--- |
| **API Client** | `frontend/services/apiService.ts` | Authenticated REST client (`Bearer` token from `useAuthStore`, FormData uploads, SSE/JSON, all module endpoints). |
| **Auth Store & Provider** | `frontend/store/useAuthStore.ts`, `frontend/providers/AuthProvider.tsx` | `login`, `register`, `logout`, `user`, `isAuthenticated`, token hydration & session persistence. |
| **Orbit AI Store** | `frontend/store/useOrbitStore.ts` | `messages`, `isThinking`, `isOpen`, `sendMessage`, `loadHistory`, `startNewConversation`, RAG citations. |
| **Vault & Data Stores** | `useDocumentStore.ts`, `usePhotoStore.ts`, `useTimelineStore.ts`, `useGraphStore.ts`, `useLifeDataStore.ts`, `useSearchStore.ts`, `useNotificationStore.ts`, `useSystemStore.ts` | Client state for opened viewers, search overlay (`Cmd/Ctrl+K`), notifications, and orb animation state. |

---

## 2. Complete Route & Component Inventory (22 Routes)

1. **`/` (`frontend/app/page.tsx`)**
   - Renders `DashboardPage` and replaces URL with `/dashboard`.
2. **`/login` (`frontend/app/login/page.tsx`)**
   - **Interactions:** Sign In / Create Account mode toggle, email/password/fullName form, Demo Login (`test@lifesphere.ai`), error alert, redirect to `/dashboard`.
   - **Current Visual State:** Legacy cool off-white `#F7F6F2` + white card + cyan/teal/purple icon gradient (`#25B8DF`, `#17B997`, `#7775EF`).
3. **`/dashboard` (`frontend/app/dashboard/page.tsx`)**
   - **APIs:** `fetchLifeGridOverview`, `getSafeToSaveIntelligence`, `fetchDashboardSummary`, `OrbitAI` prompt.
   - **Interactions:** 3D/2D `House3DCanvas` toggle, room & appliance inspector, navigation to `/about`, `/safe-to-save`, `/upcoming`, `/twin`, `/analytics`, `/documents`, `/timeline`, `/connect`, `/rehome`.
   - **Current Visual State:** Legacy LifeGrid Forest (`#152720`, `#1C3028`) & Neon Lime (`#D6F36A`) + `#FFFFFF` cards + violet/blue accents.
4. **`/documents` (`frontend/app/documents/page.tsx`, `DocumentsVault.tsx`, `DocumentViewer.tsx`)**
   - **APIs:** `fetchDocuments`, `uploadDocument`, `processDocument`, `analyzeDocument`, `embedDocument`, `deleteDocument`, `createReminder`.
   - **Interactions:** Hidden file upload pipeline with multi-stage status, search OCR/tags, category pills, proactive renewal/utility cards, `?highlight=` deep-link, 3-column `DocumentViewer` modal + Orbit AI query.
   - **Current Visual State:** Midnight navy (`#1A2637`, `#080D16`) + neon cyan/teal (`#36C8F4`, `#21D6B0`) clashing with Step 1 `.lg-card` walnut cards.
5. **`/photos` (`frontend/app/photos/page.tsx`, `PhotosVault.tsx`, `PhotoViewer.tsx`)**
   - **APIs:** `fetchPhotos`, `uploadPhoto`, `analyzePhoto`, `deletePhoto`.
   - **Interactions:** Photo upload + EXIF/AI captioning, search, category pills, `?highlight=` deep-link, delete button, `PhotoViewer` zoomable lightbox + Orbit AI query.
   - **Current Visual State:** Dark navy/neon-teal gallery (`#1A2637`, `#21D6B0`) opening a cool-white/indigo `PhotoViewer` (`#F7F6F2`, `#5B5CE2`).
6. **`/timeline` (`frontend/app/timeline/page.tsx`, `LifeStream.tsx`, `MemoryCapsule.tsx`)**
   - **APIs:** `fetchTimeline`, `createMemoryEvent`, `deleteMemoryEvent`, `fetchDocuments`, `fetchPhotos`.
   - **Interactions:** Filter chips (`All Chapters`, `Memory Events`, `Journal`, `Documents`, `Photos`), search, inline `New Memory` form, `?highlight=` & `#memories`, Chapter inspection modal + delete + open linked doc/photo + Orbit AI.
   - **Current Visual State:** 3-way clash: `#1D4ED8` blue header, cyan/teal/purple `.lg-timeline-spine`, `#172435` dark navy cards & modal.
7. **`/journal` (`frontend/app/journal/page.tsx`, `memory-book.css`)**
   - **APIs:** `listJournalEntries`, `getOnThisDay`, `createJournalEntry`, `updateJournalEntry`, `uploadJournalPage`, `reprocessJournalEntry`, `deleteJournalEntry`.
   - **Status:** **REFERENCE DESIGN** — Preserve existing physical-book experience intact; ensure shell harmony.
8. **`/chat` (`frontend/app/chat/page.tsx`, `OrbitCore.tsx`)**
   - **APIs:** `useOrbitStore` (`sendMessage`, `loadHistory`, `startNewConversation`) backed by `/ai/chat`, `/ai/history`.
   - **Interactions:** Persistent conversation, prompt chips, clickable RAG citations (`?highlight=` routing), new conversation button.
9. **`/graph` (`frontend/app/graph/page.tsx`, `MemoryGraph.tsx`, `MemoryNode.tsx`, `MemoryEdge.tsx`, `MemoryInsightPanel.tsx`)**
   - **APIs:** `fetchMemoryGraph`.
   - **Interactions:** Interactive knowledge graph nodes/edges (documents, photos, memories, reminders, locations), insight panel, node click navigation.
10. **`/upcoming` (`frontend/app/upcoming/page.tsx`)**
    - **APIs:** `getReminders`, `createReminder`, `updateReminder`, `deleteReminder`.
    - **Interactions:** Reminder CRUD, complete/snooze/delete, status filters.
11. **`/subscriptions` (`frontend/app/subscriptions/page.tsx`)**
    - **APIs:** `getSubscriptions`, `createSubscription`, `updateSubscription`, `deleteSubscription`.
    - **Interactions:** Subscription CRUD, cancel/active toggle, monthly/annual spend totals.
12. **`/circles` (`frontend/app/circles/page.tsx`, `CirclesView.tsx`)**
    - **APIs:** Circles APIs (`getCircles`, `createCircle`, `inviteMember`, `acceptInvite`, etc.).
13. **`/connect` (`frontend/app/connect/page.tsx`)**
    - **APIs:** `getConnectState`, `sendConnectMessage`, `saveConnectMessageToTimeline`, `inviteCircleMember`.
    - **Interactions:** Thread switching, messaging, save message to timeline, invite member.
14. **`/space` (`frontend/app/space/page.tsx`)**
    - **APIs:** `getSpaceInventory`, `createSpaceItem`, `updateSpaceItem`, `deleteSpaceItem`, `createReminder`.
    - **Interactions:** Inventory CRUD, verification status, reminder creation.
15. **`/rehome` (`frontend/app/rehome/page.tsx`)**
    - **APIs:** `getRehomeListings`, `createRehomeListing`, `updateRehomeListingStatus`.
    - **Interactions:** Swap/Sell/Give Away/Request listing creation & lifecycle status updates.
16. **`/safe-to-save` (`frontend/app/safe-to-save/page.tsx`)**
    - **APIs:** `getSafeToSaveIntelligence`, `updateFinancialProfile`, `createSavingsGoal`, `deleteSavingsGoal`.
    - **Interactions:** Income/buffer profile editing, savings goal CRUD, Safe-to-Save breakdown & forecasts.
17. **`/twin` (`frontend/app/twin/page.tsx`, `House3DCanvas.tsx`, `LivingWorldHero.tsx`)**
    - **APIs:** `fetchLifeGridOverview`, `getUtilityRecords`, `uploadUtilityBill` (PDF/image), `createUtilityRecord`, `deleteUtilityRecord`, `createLifeGridAppliance`, `deleteLifeGridAppliance`, `simulateLifeGridWhatIf`, `optimizeLifeGridSchedule`, `calibrateLifeGridTwin`, `explainLifeGridSimulation`.
    - **Interactions:** 3D/2D twin, room/appliance CRUD, what-if/optimize/calibrate/explain simulations, Utility Bill PDF/image upload & manual record CRUD.
18. **`/analytics` (`frontend/app/analytics/page.tsx`)**
    - **APIs:** `fetchLifeGridOverview`, `fetchAnalyticsDashboard`.
    - **Interactions:** Slab tariff breakdown, energy & household analytics charts/cards.
19. **`/about` (`frontend/app/about/page.tsx`)**
    - **Interactions:** Module showcase links to `/timeline`, `/analytics`, `/safe-to-save`, `/space`, `/connect`, `/rehome`.
20. **Global Shell & Overlays (`AppShell.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `BottomDock.tsx`, `SearchOverlay.tsx`, `AddActionSheet.tsx`, `NotificationCenter.tsx`)**
    - **APIs:** `SearchOverlay` calls unified search API (`apiService.search` / `/search`) with `Cmd+K`/`Ctrl+K` shortcut and entity navigation (`?highlight=`).
    - **Current Visual State:** `Sidebar`, `TopBar`, `AppShell` already updated in Step 1; `SearchOverlay`, `BottomDock`, `NotificationCenter`, `HudElements`, `LSModal`, `OrbitCore` need alignment with `#18100B` / `#0C0705` / `#C4A068` / `#F5EFE2` / `#FBF7ED` / `#D8CBB2`.

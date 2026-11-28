# LifeSphere — Final Implementation Roadmap (All 9 Modules)

## Priority 0 — Immediate Stabilisation & Design System Foundation (Current Pass)
- [x] Recover localhost (`AddActionSheet.tsx` syntax fix, persistent backend & frontend servers).
- [x] Fix `/chat` hydration mismatch (`useOrbitStore.ts`), `/analytics` unauthenticated 401 guard (`useApiQueries.ts`), and backend `LifeSphere Recommended Scenario` label.
- [x] Fix `404` video paths in `LifeGridPrimitives.tsx` using verified local architectural imagery + Framer Motion Ken Burns showcase.
- [x] Introduce Warm Ivory Editorial headers on `/connect`, `/rehome`, and `/timeline`, and fix mobile (`390px`) `/dashboard` KPI cramping and pill clipping.
- [ ] Fix `/twin` mobile (`390px`) hero text/badge clipping (`twin_mobile.png`) and legacy `3. LIFEGRID RECOMMENDED` label in `twin/page.tsx`.
- [ ] Extend Warm Ivory Editorial cards to `/documents`, `/photos`, `/circles`, `/subscriptions`, `/upcoming`, and lower sections of `/connect` & `/timeline`.

## Priority 1 — Safe-to-Save Persistence (Module 3)
- **Backend/DB:** Add `household_budgets` and `savings_goals` SQLAlchemy models + Alembic migration + `POST/PATCH/DELETE /lifegrid/safe-to-save/goals`.
- **Security:** Enforce `current_user.id` ownership; preserve advisory governance disclaimer.
- **Acceptance:** Custom income, emergency buffer target, and goals persist across reloads.

## Priority 2 — Space Intelligence Persistence & QR Workflow (Module 4)
- **Backend/DB:** Add `space_boxes` and `space_items` tables linked to `rooms`; `POST /lifegrid/space-inventory/items`, `PATCH /verify`.
- **Acceptance:** Photo uploads & QR box assignments persist in PostgreSQL + Supabase Storage.

## Priority 3 — LifeSphere Connect & Zero-Copy ACLs (Module 5)
- **Backend/DB:** Add `connect_circles`, `circle_members` (`@ls-id`), `connect_messages`, `shared_asset_refs` with strict participant ACL checks.
- **Acceptance:** Messages & zero-copy album shares persist in DB; non-members receive `403`.

## Priority 4 — FaceMatch Consent & Embedding Pipeline (Module 6)
- **Backend/ML:** Add `face_profiles` (explicit opt-in flag, guardian lock for minors, hard-delete endpoint) + face embedding worker (e.g. InsightFace/ArcFace) with confidence threshold filtering.
- **Acceptance:** Only opted-in profiles are matched; profile deletion purges embeddings immediately.

## Priority 5 — ReHome Marketplace CRUD & Moderation (Module 7)
- **Backend/DB:** Add `rehome_listings`, `rehome_reservations`, `rehome_reports` with safe-category validation and `AVAILABLE -> RESERVED -> COMPLETED/CANCELLED` state machine.
- **Acceptance:** Listings, reservations, and moderation reports persist across sessions.

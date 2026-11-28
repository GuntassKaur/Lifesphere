# LifeSphere — Intelligent Living & Household Management Platform

> **“Your life. Your home. Your resources. One intelligent ecosystem.”**

**LifeSphere** is a unified intelligent living and household management platform that connects **8 specialized intelligence modules** through a shared central innovation engine: the **Adaptive Household Twin**.

---

## 1. Platform Architecture (8 Unified Modules)

### Module 1: Personal Intelligence *(Visual Accent: Cool Blue `#25B8DF`)*
- **Document Intelligence Vault** (`/documents`): PDF and image uploads, Supabase Private Storage (`documents` bucket with Row-Level Security), OCR extraction, expiry/renewal detection, and `pgvector` semantic search.
- **LifeStream & Memories** (`/timeline`, `/timeline#memories`): Chronological personal memory timeline and life chapters.
- **Photo Archive** (`/photos`): Location- and chapter-linked photo archive with EXIF metadata.
- **Memory Graph** (`/graph`): Interactive node-and-edge constellation of people, places, documents, and memories.
- **Expenses, Subscriptions, Reminders & Life Circles** (`/subscriptions`, `/upcoming`, `/circles`).
- **Global Search** (`⌘K` Spotlight across all modules).

### Module 2: GRIDMIND — Energy Intelligence *(Visual Accent: Teal & Green `#17B997`)*
- **Energy Dashboard & Predictions** (`/analytics`): Daily and monthly load analytics, 30-day cumulative curves, and room/appliance disaggregation.
- **Household Appliance Management** (`/twin#appliances`): Room-by-room appliance power ratings, duty cycles, and operating windows.
- **Progressive Multi-Slab Tariff Engine**: Deterministic Python billing engine supporting BESCOM, MSEDCL/Adani ToD, Tata Power/BSES, and custom multi-slab tariffs in `₹ INR`.
- **Historical Electricity Bill Calibration & Optional ESP32 Telemetry** (`/twin`).

### Module 3: Safe-to-Save — Financial Intelligence *(Visual Accent: Indigo & Violet `#7775EF`)*
- **Household Budget & Cash-Flow Management** (`/safe-to-save`): Tracks monthly household income, fixed essentials, recurring subscriptions, and Space Intelligence storage fees.
- **GRIDMIND Electricity Expense Integration**: Automatically incorporates calibrated or optimised electricity bill savings into the monthly budget.
- **Emergency Buffer Configuration & Savings Goals**: Configurable 1–6 month emergency reserve target, 6% volatility guard, and deterministic **Safe-to-Save** monthly surplus calculation.
- **What-If Financial Simulator, 6-Month Cash-Flow Forecast & Virtual Round-Up Savings Planner** (`/safe-to-save#roundups`).
- *Advisory Governance: Safe-to-Save provides deterministic planning recommendations and never claims or initiates automatic bank transfers unless connected to an authorised regulated banking integration.*

### Module 4: Space Intelligence *(Visual Accent: Warm Amber `#DDAA66`)*
- **Photo-Based Belongings Inventory** (`/space`): AI item recognition confidence paired with one-click manual verification (`VERIFIED` / `NEEDS_VERIFICATION`).
- **QR-Labelled Storage Boxes** (`/space#boxes`): Tracks `LS-QR-*` storage boxes, item counts, and status (`ACTIVE`, `SEALED`, `OFFSITE`).
- **Room, Wardrobe, Shelf & Box Mapping** (`/space#rooms`): Maps every belonging directly to the rooms of the Adaptive Household Twin.
- **External Storage Records & Retrieval Reminders** (`/space#external`): Tracks recurring offsite storage costs (synced with Safe-to-Save) and schedules retrieval alerts in Personal Intelligence Reminders.
- **Unused Item Identification**: Flags unused belongings as candidates for the **ReHome Marketplace**.

### Module 5: LifeSphere Connect — Private Communication & Memory-First Sharing *(Visual Accent: Cool Blue & Indigo)*
- **Private 1:1, Family Group & Trip-Specific Chats** (`/connect`): Uses verified `@ls-id` handles and invite codes so personal phone numbers remain hidden by default.
- **Zero-Copy Shared Memory References**: Media shared inside Connect creates authorised asset references rather than duplicate file uploads, with one-click actions: `Save to My Memories`, `Add to Shared Album`, `Share with Family Circle`, and `Add to Trip Timeline`.

### Module 6: Smart Memory Sharing / FaceMatch Memories *(Visual Accent: Violet & Cool Blue)*
- **Opt-In Face Profile Enrollment & Privacy Controls** (`/connect#facematch`): Face recognition operates strictly on enrolled Circle members who have granted explicit opt-in consent, with guardian-controlled child photo restrictions and instant profile deletion / access revocation.
- **4 Sharing Modes**: `Matched-Only`, `Complete Album`, `Manual Selection`, and `Pre-Authorised Family Auto-Share`.
- **Confidence Threshold & Manual Review Queue**: Interactive similarity threshold slider, side-by-side manual review queue for uncertain matches, and recipient-specific galleries.

### Module 7: ReHome — Year-Round Community Reuse Marketplace *(Visual Accent: Warm Amber & Emerald)*
- **Year-Round Occasions & Everyday Reuse** (`/rehome`): Supports `Diwali`, `Eid`, `Christmas`, `Raksha Bandhan`, `Birthdays`, `Weddings`, `Corporate Gifting`, `Housewarming`, `House Shifting`, `Seasonal Decluttering`, and `Everyday Reuse`.
- **4 Marketplace Activities**: `Swap`, `Sell`, `Give Away`, and `Request`.
- **Safe Initial Categories & Lifecycle States**: Restricted to safe household categories (`Books`, `Home Decor`, `Eligible Accessories`, `Unopened Non-Food Gifts`, `Eligible Household Products`), with explicit lifecycle transitions (`AVAILABLE` → `RESERVED` → `COMPLETED` / `CANCELLED`) and private LifeSphere Connect chat integration.

### Central Innovation: Adaptive Household Twin (`/twin`) & Module 8: Orbit AI (`/chat`)
- **Adaptive Household Twin** (`/twin`): Connects authorised household context across Personal Intelligence, GRIDMIND, Safe-to-Save, Space Intelligence, Connect, and ReHome with interactive 3D/2D architectural room modelling, provenance badges (`MEASURED`, `CALIBRATED`, `DOCUMENT_EXTRACTED`, `USER_ESTIMATE`, `SIMULATED`), and counterfactual What-If simulations.
- **Orbit AI Assistant** (`/chat` & `⌘K` Spotlight): Unified cross-module co-pilot grounded in deterministic Python backend services and cited household records.

---

## 2. Running the Platform Locally

### Backend (FastAPI + PostgreSQL / Supabase + Deterministic Python Twin Engine)
```bash
python -m uvicorn main:app --app-dir backend --host 0.0.0.0 --port 8000
```

### Frontend (Next.js App Router + React Three Fiber + Tailwind CSS)
```bash
npm --prefix frontend run dev
```

Open `http://localhost:3000/dashboard` in your browser.

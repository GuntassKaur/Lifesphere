# LifeSphere — Complete 18-Route Inventory (Playwright Verified Across 3 Viewports)

**Inspection Tool:** Playwright + Headless Chrome (`1440×900` Desktop, `768×1024` Tablet, `390×844` Mobile)  
**Target:** `http://localhost:3000` (54 rendered checks total)  
**Screenshots Directory:** `C:\Users\Guntass Kaur\.gemini\antigravity\brain\7446f3e8-fe5c-408a-a73a-31d627ff8406\scratch\audit_screenshots\`

| Route | Auth Required? | HTTP (D/T/M) | Console / Page Errors | Failed Reqs | Overflow (D/T/M) | Broken Media | Visual Surface & Notes | Screenshot Paths (`desktop` / `tablet` / `mobile`) |
|---|---|---|---|---|---|---|---|---|
| `/` | Optional | `200` | `0` / `0` | `0` | `No` | `0` | Redirects/renders Dashboard overview cleanly | `home_desktop.png`, `home_tablet.png`, `home_mobile.png` |
| `/login` | Public | `200` | `0` / `0` | `0` | `No` | `0` | Clean auth form | `login_desktop.png`, `login_tablet.png`, `login_mobile.png` |
| `/dashboard` | Optional (demo fallback) | `200` | `0` / `0` | `0` | `No` | `0` | Dual-surface (dark Twin hero + Warm Ivory editorial strip); mobile eyebrow & KPIs stack cleanly | `dashboard_desktop.png`, `dashboard_tablet.png`, `dashboard_mobile.png` |
| `/twin` | Optional (demo presets) / Yes for writes | `200` | `0` / `0` | `0` | `No` | `0` | Dark architectural Twin; **Defect:** mobile hero text & badge clip inside `overflow: hidden` card at `390px` | `twin_desktop.png`, `twin_tablet.png`, `twin_mobile.png` |
| `/analytics` | Optional (Energy) / Yes (Sentiment) | `200` | `0` / `0` | `0` | `No` | `0` | Dark GRIDMIND telemetry & slab charts; `401` noise resolved | `analytics_desktop.png`, `analytics_tablet.png`, `analytics_mobile.png` |
| `/safe-to-save` | Optional (demo) | `200` | `0` / `0` | `0` | `No` | `0` | Dark UI; live deterministic calc + sliders | `safe-to-save_desktop.png`, `safe-to-save_tablet.png`, `safe-to-save_mobile.png` |
| `/space` | Optional (demo) | `200` | `0` / `0` | `0` | `No` | `0` | Dark UI; interactive local filters & QR box registry | `space_desktop.png`, `space_tablet.png`, `space_mobile.png` |
| `/connect` | Optional (demo) | `200` | `0` / `0` | `0` | `No` | `0` | **Warm Ivory Editorial** hero + dark lower chat/FaceMatch cards | `connect_desktop.png`, `connect_tablet.png`, `connect_mobile.png` |
| `/rehome` | Optional (demo) | `200` | `0` / `0` | `0` | `No` | `0` | **Warm Ivory Editorial** hero & white listing cards + dark publish bar | `rehome_desktop.png`, `rehome_tablet.png`, `rehome_mobile.png` |
| `/timeline` | Yes for live DB / fallback data | `200` | `0` / `0` | `0` | `No` | `0` | **Warm Ivory Editorial** header + high-contrast dark filters & timeline cards | `timeline_desktop.png`, `timeline_tablet.png`, `timeline_mobile.png` |
| `/documents` | Yes for live DB / fallback data | `200` | `0` / `0` | `0` | `No` | `0` | Dark UI (`DocumentsVault`); needs Warm Ivory editorial pass | `documents_desktop.png`, `documents_tablet.png`, `documents_mobile.png` |
| `/photos` | Yes for live DB / fallback data | `200` | `0` / `0` | `0` | `No` | `0` | Dark UI (`PhotosVault`); clean photo grid | `photos_desktop.png`, `photos_tablet.png`, `photos_mobile.png` |
| `/graph` | Yes for live DB / fallback data | `200` | `0` / `0` | `0` | `No` | `0` | Dark ReactFlow constellation; nodes & edges crisp | `graph_desktop.png`, `graph_tablet.png`, `graph_mobile.png` |
| `/chat` | Optional (Twin) / Yes (RAG) | `200` | `0` / `0` | `0` | `No` | `0` | Hydration mismatch fixed; clean chat shell | `chat_desktop.png`, `chat_tablet.png`, `chat_mobile.png` |
| `/circles` | Yes for live DB / fallback data | `200` | `0` / `0` | `0` | `No` | `0` | Dark UI; renders cleanly | `circles_desktop.png`, `circles_tablet.png`, `circles_mobile.png` |
| `/subscriptions` | Yes for live DB / fallback data | `200` | `0` / `0` | `0` | `No` | `0` | Dark UI; renders cleanly | `subscriptions_desktop.png`, `subscriptions_tablet.png`, `subscriptions_mobile.png` |
| `/upcoming` | Yes for live DB / fallback data | `200` | `0` / `0` | `0` | `No` | `0` | Dark UI; renders cleanly | `upcoming_desktop.png`, `upcoming_tablet.png`, `upcoming_mobile.png` |
| `/about` | Public | `200` | `0` / `0` | `0` | `No` | `0` | Platform overview; renders cleanly | `about_desktop.png`, `about_tablet.png`, `about_mobile.png` |

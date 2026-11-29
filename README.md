# PURGATORY // ЧИСТИЛИЩЕ

Daily bilingual (`EN` / `RU`) reverse-popularity word trial between **7th Heaven** and **Inferno**.
Outthink the mortal crowd across 7 daily rounds: rare valid answers lift your soul toward 7th Heaven; obvious crowd traps and invalid answers add Sin and drag you toward Inferno.

## Features
- **30 Daily Cases (210 rounds, 6,793+ canonical answers)** with isolated `EN` and `RU` crowd pools.
- **Reverse-Popularity Scoring & Bayesian Smoothing (`ALPHA = 150`)** + **Wings (`×1.35`)** + **Faith `×2`** + **Divine Sight (Top-3 masked traps)** + optional **30s Blitz Timer**.
- **Top-5 Crowd Histogram & Live Pool Size (`POOL: N` / `БАЗА: N`):** Visual distribution bars after each round highlighting your own rare pick (`★`) alongside live reply counts.
- **Anti-Cheat & Fuzzy Protection:** Zero-leakage `/api/daily`, single-use `/api/intercept`, max 2 fuzzy confirmations per round, short-word (`<= 4` chars) exact priority, and anti-replay guards.
- **Duel Challenges:** Shareable `/?case=<N>&duel=<score>&lang=<en|ru>` links with live target & outcome banners.
- **Dynamic Localized OG Cards:** `1200×630` PNG verdict cards at `/api/og` (`EN` & `RU`).
- **Operations & Telemetry:** `npm run curate` for unmatched input curation, `npm run stats` for funnel analytics, and `/api/health` + `/api/stats`.

## Commands
```bash
npm install
npm run seed      # Seed/sync 30 daily cases into SQLite (data/redacted.db)
npm run dev       # Start Next.js dev server
npm run build     # Production build
npm run start     # Start production server
npm test          # Run engine + API integration tests
npm run curate    # Inspect unmatched player inputs & add synonyms
npm run stats     # Print session funnel, round burn rates, and duel telemetry
```

## Docker Deployment
```bash
cp .env.example .env
docker compose up -d --build
```

The container persists `data/redacted.db` in the `purgatory_data` volume and exposes `/api/health` on port `3000`.

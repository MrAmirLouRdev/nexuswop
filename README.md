# NexusWOP — Strategy War Game Telegram Bot & Web Admin Console

Full-stack TypeScript strategy game engine for Telegram groups/channels paired with an interactive React + Express administration dashboard, Argon2id-secured Owner authentication, automated schedulers, and an interactive Telegram Simulator.

## Architecture & Stack

- **Backend & Bot Engine (`server.ts`, `src/bot/`):**
  - **Node.js + Express** HTTP API, scheduled workers (trade transit, military campaign simulation, daily rankings, automated status reports, midnight backups), and Telegram Bot API long-polling runner (`src/bot/telegram.ts`).
  - **Game Simulation & State (`src/bot/engine.ts`, `campaign.ts`, `defense.ts`, `market.ts`, `trade.ts`, `bases.ts`, `borders.ts`):** Turn-free real-time strategy engine covering 31 national profiles, resource markets, upgrades & tech progression, missile interception & defense layers, 120-second automated military campaigns with terrain/border transit rules, foreign military bases, colonization, and leaderboards.
  - **Persistence & Auth (`src/bot/store.ts`, `seed.ts`, `webAuth.ts`):** Atomic JSON persistence with mirror recovery, schema versioning/migrations, and Argon2id + HttpOnly session + CSRF web authentication.
- **Frontend Console (`src/App.tsx`, `src/components/`):**
  - **React 19 + TypeScript + Tailwind CSS + Vite** admin dashboard for country management, economy/weapon configuration, security/device management, backup export/import, and a built-in Telegram Bot Simulator (`TelegramSimulator.tsx`).

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your own values:
   - `TELEGRAM_BOT_TOKEN`: Your Telegram bot token from `@BotFather` (optional for Web Simulator mode)
   - `OWNER_IDS`: Comma-separated numeric Telegram User IDs for bot owners
   - `MAIN_CHANNEL_ID`: Mandatory public channel username/ID (e.g. `@your_main_channel`)
   - `SESSION_SECRET`: Random 32+ character secret for web sessions
   - `OWNER_USERNAME` & `OWNER_INITIAL_PASSWORD` (or `OWNER_PASSWORD_HASH`)

3. **Run in development:**
   ```bash
   npm run dev
   ```

4. **Type-check and build for production:**
   ```bash
   npm run lint
   npm run build
   npm start
   ```

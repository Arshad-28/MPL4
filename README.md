# MPL SEASON 4 KODLIPETE – MUSLIM PREMIER LEAGUE

Official Cricket Player Registration & Auction Management Website for **MPL Season 4 – Kodlipete (Muslim Premier League)**.

## Features

- **Public Homepage (`/`)**: Stadium-themed dark navy & gold UI with live registered player count, Open/Closed portal status, and mobile-friendly player instructions.
- **Mobile-First Player Registration (`/register`)**:
  - No account or login required for players.
  - Captures Personal & Cricket details (Full Name, Mobile Number, Age, Playing Role, Batting Style, Bowling Style).
  - Supports **Mobile Gallery** and **Mobile Camera** photo capture (`JPG`, `JPEG`, `PNG`) with preview and automatic client-side compression.
  - Prevents duplicate mobile numbers at both pre-check and PostgreSQL unique constraint levels.
  - Generates unique sequential Registration IDs (`MPL4-0001`, `MPL4-0002`, ...) only after confirmed database + cloud storage save.
- **Secure Organizer Admin Dashboard (`/admin`)**:
  - Supabase Auth login (no service-role keys or hardcoded credentials in frontend code).
  - Live auto-updating statistics (Total, Batsmen, Bowlers, All-Rounders, Wicketkeepers, Approved, Pending).
  - Search by Name / Registration ID / Mobile, filter by Playing Role and Approval Status.
  - View player profile, Edit details, Replace photograph, Approve / Reject, Delete with confirmation, Export CSV.
  - Open / Close / Reopen registration portal toggle.
- **Player Auction PDF Generator**:
  - Separate PDF downloads for **Batsmen**, **Bowlers**, **All-Rounders**, **Wicketkeepers**, and **Complete Players List** (strictly separated by category, never mixed).
  - Embeds actual uploaded player photographs with consistent aspect ratios, alphabetical sorting, tournament header branding, and `Page X of Y` footers.
  - Toggle between **Approved Players Only** (default) and **All Registered Players**.

---

## 5-Minute Cloud Setup (Supabase)

1. **Create a Supabase Project** at [supabase.com](https://supabase.com).
2. **Run the Database & Storage Schema**:
   - Open **SQL Editor** in your Supabase Dashboard.
   - Copy and run the entire contents of [`supabase/schema.sql`](supabase/schema.sql).
   - This creates `players`, `tournament_settings`, the `player-photos` bucket, secure RLS policies, and the `register_player` / `get_public_tournament_info` RPCs.
3. **Create the Organizer Admin Account**:
   - Go to **Authentication -> Users -> Add User** and create your organizer email & password.
   - Go to **Authentication -> Providers -> Email** (or Auth Settings) and **disable "Allow new users to sign up"** so only the organizer account you created can access the Admin Panel.
4. **Configure Environment Variables**:
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from **Project Settings -> API** (use only the `anon` public key — never the `service_role` key).
5. **Run Locally or Deploy**:
   ```bash
   npm install
   npm run dev
   ```
   For production hosting (Vercel / Netlify / Cloudflare Pages), deploy this repo and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the hosting environment variables.

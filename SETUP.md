# AgentForge — Manual Setup Guide

Follow these numbered steps to connect your real credentials and launch AgentForge locally or on Vercel.

---

### 1. Install dependencies & create `.env.local`
1. Open a terminal inside `D:\KALVIUM\KALVIUM_PROJECT_ACCESSORS\AgentForge`.
2. Run `npm install` (already done if you built with the agent).
3. Copy `.env.example` to `.env.local`.

---

### 2. Create a Firebase Project (Authentication)
1. Go to [https://console.firebase.google.com](https://console.firebase.google.com) and click **Add project**.
2. Go to **Build → Authentication → Get started**.
3. Under **Sign-in method**, enable:
   - **Email/Password**
   - **Google**
4. Go to **Project settings → General → Your apps → Web app (`</>`)**, register an app, and copy these values into `.env.local`:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
5. Go to **Project settings → Service accounts → Generate new private key**.
6. Either:
   - Paste the entire JSON file on **one single line** into `FIREBASE_SERVICE_ACCOUNT_JSON`, **OR**
   - Fill `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` (keep `\n` escaped inside quotes).

---

### 3. Create a Supabase Project (Postgres + pgvector + Storage)
1. Go to [https://supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**.
2. Open the **SQL Editor** and run these two migration files in order:
   1. `supabase/migrations/0001_init.sql` (creates all 14 tables, pgvector extension, HNSW index, and RLS lock-down)
   2. `supabase/migrations/0002_rpc_and_storage.sql` (creates `match_chunks` RPC, `updated_at` triggers, and Storage buckets `knowledge-files` and `avatars`)
3. Go to **Project Settings → API** and copy into `.env.local`:
   - `SUPABASE_URL` (Project URL)
   - `SUPABASE_SERVICE_ROLE_KEY` (**service_role** secret key — never expose this to the client!)

---

### 4. Get a Google Gemini API Key
1. Go to [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey) and create an API key.
2. Add it to `.env.local`:
   - `GEMINI_API_KEY=your_key_here`
   - Optional overrides:
     - `GEMINI_CHAT_MODEL=gemini-3.8-flash`
     - `GEMINI_EMBEDDING_MODEL=gemini-embedding-001`

---

### 5. Set the Encryption Secret (for Telegram Bot Tokens)
Generate any random string of at least 32 characters (e.g. `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`) and add it to `.env.local`:
- `ENCRYPTION_SECRET=your_random_secret_here`

---

### 6. Optional: Configure Email Notifications (Human Handoff & Team Invites)
Choose **one** option (if left blank, handoffs still save cleanly to `/dashboard/handoffs`):
- **Resend**: Set `RESEND_API_KEY` and `EMAIL_FROM`
- **SMTP (Nodemailer)**: Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`

---

### 7. Set App URL & Run Locally
1. Set `NEXT_PUBLIC_APP_URL=http://localhost:3000` in `.env.local`.
2. Start the dev server:
   ```bash
   npm run dev
   ```
3. Visit [http://localhost:3000](http://localhost:3000), sign up, and create your first agent!

---

### 8. Deploy to Vercel
1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import it in [https://vercel.com/new](https://vercel.com/new).
3. Add **all** environment variables from `.env.local` under **Project Settings → Environment Variables**.
4. Set `NEXT_PUBLIC_APP_URL` to your production Vercel URL (e.g. `https://your-app.vercel.app`).
5. Add your Vercel domain to **Firebase Console → Authentication → Settings → Authorized domains**.
6. Deploy!

---

### 9. Connect a Telegram Bot (Optional)
1. In Telegram, message **@BotFather** and run `/newbot`.
2. Copy the bot token.
3. Open your agent in AgentForge → **Theme & Embed → Telegram Bot Integration**.
4. Paste the token and click **Connect & Register Webhook** (requires HTTPS production URL like Vercel for live incoming messages).

---

### Production Scaling Note
- Rate limiting uses an in-memory sliding-window store out of the box (ideal for single-instance/demo deployments). For multi-region high-traffic Vercel production, swap `src/lib/rate-limit.ts` with Upstash Redis.

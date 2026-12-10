# Vercel Deployment Guide for OmniDesk

## Prerequisites

1. **GitHub account** (for repo hosting)
2. **Vercel account** (free tier: https://vercel.com/signup)
3. **Turso account** (free tier: https://turso.tech)

---

## Step 1: Push to GitHub

```bash
cd /home/blue/Desktop/OmniDesk
git init
git add .
git commit -m "Initial commit: OmniDesk paper trading platform"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/omnidesk.git
git push -u origin main
```

---

## Step 2: Create Turso Database

```bash
# Option A: Automated (run the setup script)
chmod +x setup-turso.sh
./setup-turso.sh

# Option B: Manual
# 1. Go to https://turso.tech/dashboard
# 2. Click "Create Database" → Name: "omnidesk"
# 3. Copy the URL and generate an auth token (no expiration)
# 4. Run schema: turso db shell omnidesk < schema.sql
```

---

## Step 3: Deploy to Vercel

### Option A: Vercel Dashboard (Recommended)

1. Go to https://vercel.com/new
2. Import your GitHub repository
3. **Framework Preset**: Vite
4. **Build Command**: `npm run build`
5. **Output Directory**: `dist`
6. Add Environment Variables:
   - `TURSO_URL` = `libsql://omnidesk-yourorg.turso.io`
   - `TURSO_AUTH_TOKEN` = `your-token-from-turso`
   - `SESSION_SECRET` = `your-32-byte-base64-secret` (generate with `openssl rand -base64 32`)
   - `NEXT_PUBLIC_APP_URL` = `https://your-app.vercel.app`
7. Click **Deploy**

### Option B: Vercel CLI

```bash
npm i -g vercel
cd /home/blue/Desktop/OmniDesk
vercel login
vercel --prod
# Follow prompts, add env vars when prompted
```

---

## Step 4: Configure Environment Variables in Vercel

Go to: Vercel Dashboard → Your Project → Settings → Environment Variables

| Variable | Value | Environment |
|----------|-------|-------------|
| `TURSO_URL` | `libsql://omnidesk-yourorg.turso.io` | Production, Preview, Development |
| `TURSO_AUTH_TOKEN` | `eyJhbGciOiJIUzI1NiIs...` | Production, Preview, Development |
| `SESSION_SECRET` | `your-32-byte-base64-secret` | Production, Preview, Development |
| `NEXT_PUBLIC_APP_URL` | `https://your-app.vercel.app` | Production, Preview, Development |

**Generate SESSION_SECRET:**
```bash
openssl rand -base64 32
```

---

## Step 5: Verify Deployment

1. Visit your Vercel URL (e.g., `https://omnidesk.vercel.app`)
2. You should see the **Login/Signup page**
3. Create an account → Should redirect to Overview
3. Check browser DevTools → Application → Cookies → `session` cookie should be HttpOnly, Secure

---

## Step 6: Test Core Features

| Feature | Test |
|---------|------|
| **Auth** | Register → Login → Logout → Persistent session |
| **Overview** | Shows portfolio, market data |
| **Scanner** | Runs SMC analysis across symbols |
| **Strategy Builder** | Drag-drop blocks, generate code |
| **Backtest Lab** | Run backtest, walk-forward, Monte Carlo |
| **Autopilot** | Arm/disarm, review queue, execute paper trades |
| **Desk** | Create accounts, place paper orders |
| **Settings** | Export/import backup, reset |

---

## Troubleshooting

### "Invalid hook call" / React errors
- Clear browser cache and cookies
- Check for multiple React versions: `npm ls react`

### API 401 Unauthorized
- Check `SESSION_SECRET` is set in Vercel
- Verify cookie is being sent (DevTools → Application → Cookies)

### Turso Connection Failed
- Verify `TURSO_URL` and `TURSO_AUTH_TOKEN` in Vercel env vars
- Check Turso dashboard → Database → Connections

### Build Fails
- Node version: Use Node 20+ (Vercel default)
- Clear cache: `vercel --prod --force`

---

## Production Checklist

- [ ] Turso database created and schema applied
- [ ] Vercel project linked to GitHub repo
- [ ] All 4 environment variables set in Vercel
- [ ] `SESSION_SECRET` is 32+ random bytes
- [ ] `NEXT_PUBLIC_APP_URL` matches your Vercel domain
- [ ] HTTPS works (Vercel auto-provisions SSL)
- [ ] Cookies are Secure, HttpOnly, SameSite=Lax
- [ ] CSP headers present (check `vercel.json` headers)

---

## Costs (Free Tier Limits)

| Service | Free Limit | OmniDesk Usage |
|---------|------------|----------------|
| **Vercel** | 100 GB bandwidth/mo, 100 GB-hours compute | ~10 MB build, minimal compute |
| **Turso** | 500 MB storage, 1B row reads/mo | ~10 MB for 1000 users |
| **GitHub** | Unlimited public repos | Free |

**Estimated monthly cost: $0** (well within free tiers)

---

## Security Notes

✅ **No secrets in client bundle** — All secrets in Vercel Environment Variables  
✅ **Turso token never in client** — Proxied via Vercel Edge Functions  
✅ **HttpOnly cookies** — Session token not accessible to JavaScript  
✅ **Secure cookies** — Only sent over HTTPS  
✅ **SameSite=Lax** — CSRF protection  
✅ **CSP headers** — Configured in `vercel.json`

---

## Support

- **Vercel Docs**: https://vercel.com/docs
- **Turso Docs**: https://docs.turso.tech
- **OmniDesk Issues**: GitHub Issues tab
# Stripe One-Time Payment

Accept one-time payments with Stripe Checkout and track orders in Turso database.

## Features

- **Stripe Checkout** - Redirect to Stripe-hosted payment page (PCI compliant)
- **Turso Database** - Persist order history with SQLite
- **Netlify Functions** - Serverless backend (no Express server)
- **No npm dependencies in functions** - Uses native `fetch` API

## Quick Start

1. **Set environment variables**

   Copy `.env.production.example` to `.env.production` and fill in your keys:

   ```env
   STRIPE_SECRET_KEY=sk_test_xxx
   STRIPE_PUBLISHABLE_KEY=pk_test_xxx
   TURSO_URL=https://your-database.turso.io
   TURSO_TOKEN=your-auth-token
   ```

2. **Deploy to Netlify**

   The site deploys automatically with `client/html` as the publish directory.

## Architecture

```
client/html/           # Static frontend (HTML/CSS/JS)
├── index.html         # Product page with quantity selector
├── index.js           # Checkout flow
├── success.html       # Order confirmation
├── success.js         # Verify session & display order
├── canceled.html      # Payment canceled
└── css/               # Styles

netlify/functions/     # Serverless API
└── api.js             # All endpoints (getConfig, createCheckout, verifySession, getOrders)
```

## API Endpoints

All requests POST to `/.netlify/functions/api` with `{ action, ...params }`:

| Action | Description |
|--------|-------------|
| `getConfig` | Get product info and Stripe public key |
| `createCheckout` | Create Stripe checkout session, returns redirect URL |
| `verifySession` | Verify payment and save order to database |
| `getOrders` | List orders (for admin/demo) |
| `seed` | Initialize database schema |

## Database Schema

```sql
CREATE TABLE orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT UNIQUE NOT NULL,
  payment_intent TEXT,
  customer_email TEXT,
  amount_total INTEGER NOT NULL,
  currency TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  payment_status TEXT NOT NULL,
  product_name TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
```

## Test Cards

- **Success:** `4242 4242 4242 4242`
- **Decline:** `4000 0000 0000 0002`
- **Requires auth:** `4000 0025 0000 3155`

Any future expiry date and 3-digit CVC will work.

## Skills

This template works with:
- `turso-database` - Creates and configures Turso database
- `ui-ux-pro-max` - UI customization and styling

## License

MIT

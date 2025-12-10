# Stripe One-Time Payment

Accept one-time payments with Stripe Checkout. No webhook configuration required.

## Features

- Simple Stripe Checkout integration
- No webhook setup needed
- Payment verification via Session status
- Mobile-responsive UI
- Test mode support

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and fill in your Stripe credentials:

```bash
cp .env.example .env
```

Required variables:
- `STRIPE_SECRET_KEY` - Your Stripe secret key (sk_test_xxx or sk_live_xxx)
- `STRIPE_PUBLISHABLE_KEY` - Your Stripe publishable key (pk_test_xxx or pk_live_xxx)
- `PRICE` - Price ID from Stripe Dashboard (price_xxx)

### 3. Create a Product in Stripe

1. Go to [Stripe Dashboard > Products](https://dashboard.stripe.com/products)
2. Click "Add product"
3. Set name, description, and price
4. Copy the Price ID and add it to your `.env` file

### 4. Run the Server

```bash
npm start
```

Open http://localhost:4242 in your browser.

## Testing

Use Stripe's test card numbers:
- **Success**: 4242 4242 4242 4242
- **Decline**: 4000 0000 0000 0002
- **Requires auth**: 4000 0025 0000 3155

Any future expiry date and any 3-digit CVC will work.

## Payment Flow

1. Customer selects quantity and clicks "Buy"
2. Redirected to Stripe-hosted checkout page
3. Customer enters payment details
4. On success, redirected back to success page
5. Success page verifies payment via Checkout Session API

## Going Live

1. Get live API keys from [Stripe Dashboard](https://dashboard.stripe.com/apikeys)
2. Create products in Live mode
3. Complete Stripe account verification (KYC)
4. Update `.env` with live keys

## Project Structure

```
stripe-one-time-payment/
├── server/
│   ├── server.js        # Express server with Stripe integration
│   └── package.json     # Server dependencies
├── client/
│   └── html/
│       ├── index.html   # Product page with buy button
│       ├── index.js     # Quantity selector logic
│       ├── success.html # Payment success page
│       ├── success.js   # Session verification
│       ├── canceled.html # Payment canceled page
│       └── css/         # Styles
├── .env.example         # Environment variables template
├── package.json         # Root package.json
└── README.md
```

## Deployment

### Vercel

```bash
vercel pull --yes -t $VERCEL_TOKEN
vercel build --prod -t $VERCEL_TOKEN
vercel deploy --prebuilt --prod --yes -t $VERCEL_TOKEN
```

### Netlify

```bash
netlify deploy --prod --dir=client/html
```

Note: For serverless deployment, you'll need to convert the Express server to serverless functions.

## License

MIT

## Credits

Based on [Stripe Samples](https://github.com/stripe-samples/checkout-one-time-payments)

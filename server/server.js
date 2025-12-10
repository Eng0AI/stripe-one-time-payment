const express = require('express');
const app = express();
const { resolve } = require('path');
const fs = require('fs');
require('dotenv').config({ path: './.env' });

// Validate environment variables
function checkEnv() {
  const requiredVars = ['STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY'];
  const missing = requiredVars.filter(v => !process.env[v]);
  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    console.error('Please check your .env file. See .env.example for reference.');
    process.exit(1);
  }
}

checkEnv();

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2024-11-20.acacia',
  appInfo: {
    name: "eng0/stripe-one-time-payment",
    version: "1.0.0",
    url: "https://github.com/Eng0AI/stripe-one-time-payment"
  }
});

// Store the price ID (either from env or auto-created)
let PRICE_ID = process.env.PRICE;

// Auto-create product and price if not configured
async function ensureProductAndPrice() {
  if (PRICE_ID) {
    console.log(`Using configured PRICE: ${PRICE_ID}`);
    return;
  }

  console.log('No PRICE configured. Creating default product and price via Stripe API...');

  try {
    // Check if we already created a product with this metadata
    const existingProducts = await stripe.products.list({
      limit: 10,
    });

    let product = existingProducts.data.find(p =>
      p.metadata?.created_by === 'eng0-stripe-one-time-payment'
    );

    if (!product) {
      // Create a new product
      product = await stripe.products.create({
        name: 'Sample Product',
        description: 'A sample product for one-time payment demo',
        metadata: {
          created_by: 'eng0-stripe-one-time-payment'
        }
      });
      console.log(`Created product: ${product.id}`);
    } else {
      console.log(`Found existing product: ${product.id}`);
    }

    // Check for existing price
    const existingPrices = await stripe.prices.list({
      product: product.id,
      active: true,
      limit: 1,
    });

    let price;
    if (existingPrices.data.length > 0) {
      price = existingPrices.data[0];
      console.log(`Found existing price: ${price.id}`);
    } else {
      // Create a price for the product
      price = await stripe.prices.create({
        product: product.id,
        unit_amount: 2000, // $20.00
        currency: 'usd',
      });
      console.log(`Created price: ${price.id}`);
    }

    PRICE_ID = price.id;

    // Optionally save to .env file for persistence
    const envPath = resolve(__dirname, '../.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      if (!envContent.includes('PRICE=')) {
        fs.appendFileSync(envPath, `\n# Auto-generated price ID\nPRICE=${PRICE_ID}\n`);
        console.log(`Saved PRICE to .env file`);
      }
    }

    console.log(`\n✓ Product and price ready!`);
    console.log(`  Product: ${product.name}`);
    console.log(`  Price: $${price.unit_amount / 100} ${price.currency.toUpperCase()}`);
    console.log(`  Price ID: ${PRICE_ID}\n`);

  } catch (error) {
    console.error('Failed to create product/price:', error.message);
    console.error('Please create a product manually in Stripe Dashboard and set PRICE in .env');
    process.exit(1);
  }
}

// Serve static files from client directory
app.use(express.static(resolve(__dirname, '../client/html')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Serve index page
app.get('/', (req, res) => {
  const path = resolve(__dirname, '../client/html/index.html');
  res.sendFile(path);
});

// Get config for frontend
app.get('/config', async (req, res) => {
  try {
    const price = await stripe.prices.retrieve(PRICE_ID);
    res.send({
      publicKey: process.env.STRIPE_PUBLISHABLE_KEY,
      unitAmount: price.unit_amount,
      currency: price.currency,
    });
  } catch (error) {
    console.error('Error fetching price:', error.message);
    res.status(500).send({ error: 'Failed to fetch price configuration' });
  }
});

// Get checkout session details (for success page)
app.get('/checkout-session', async (req, res) => {
  try {
    const { sessionId } = req.query;
    if (!sessionId) {
      return res.status(400).send({ error: 'Missing session_id parameter' });
    }
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    res.send(session);
  } catch (error) {
    console.error('Error retrieving session:', error.message);
    res.status(500).send({ error: 'Failed to retrieve checkout session' });
  }
});

// Create checkout session
app.post('/create-checkout-session', async (req, res) => {
  try {
    const domainURL = process.env.DOMAIN || `http://localhost:${process.env.PORT || 4242}`;
    const { quantity } = req.body;

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          price: PRICE_ID,
          quantity: parseInt(quantity) || 1
        },
      ],
      success_url: `${domainURL}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${domainURL}/canceled.html`,
    });

    return res.redirect(303, session.url);
  } catch (error) {
    console.error('Error creating checkout session:', error.message);
    res.status(500).send({ error: 'Failed to create checkout session' });
  }
});

// Start server with initialization
async function startServer() {
  await ensureProductAndPrice();

  const PORT = process.env.PORT || 4242;
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Using Stripe API in ${process.env.STRIPE_SECRET_KEY?.startsWith('sk_live') ? 'LIVE' : 'TEST'} mode`);
  });
}

startServer();

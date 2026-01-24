/**
 * Stripe One-Time Payment API - Netlify Function
 *
 * Handles Stripe checkout sessions with Turso database for order tracking.
 * Uses native fetch API for both Stripe and Turso (no npm dependencies in function).
 *
 * Environment variables:
 * - STRIPE_SECRET_KEY: Stripe secret API key
 * - STRIPE_PUBLISHABLE_KEY: Stripe publishable key
 * - TURSO_URL: Database URL (https:// format)
 * - TURSO_TOKEN: Database authentication token
 * - DOMAIN: Public domain for redirect URLs (optional, defaults to request origin)
 */

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const STRIPE_PUBLISHABLE_KEY = process.env.STRIPE_PUBLISHABLE_KEY;
const TURSO_URL = (process.env.TURSO_URL || '').replace('libsql://', 'https://');
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN || process.env.TURSO_TOKEN;

// Default product configuration (used when creating checkout)
const DEFAULT_PRODUCT = {
  name: 'Sample Product',
  description: 'A sample product for one-time payment',
  price: 2000, // $20.00 in cents
  currency: 'usd',
  image: 'https://picsum.photos/280/320?random=1',
};

/**
 * Execute SQL query via Turso HTTP API
 */
async function query(sql, args = []) {
  if (!TURSO_URL || !TURSO_TOKEN) {
    throw new Error('Database not configured. Set TURSO_URL and TURSO_TOKEN.');
  }

  const response = await fetch(`${TURSO_URL}/v2/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TURSO_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          type: 'execute',
          stmt: {
            sql,
            args: args.map((a) => ({
              type: a === null ? 'null' : typeof a === 'number' ? 'integer' : 'text',
              value: a === null ? null : String(a),
            })),
          },
        },
        { type: 'close' },
      ],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Database query failed: ${error}`);
  }

  const result = await response.json();
  const execResult = result.results[0];

  if (execResult.type === 'error') {
    throw new Error(`SQL error: ${execResult.error.message}`);
  }

  const cols = execResult.response.result.cols.map((c) => c.name);
  const rows = execResult.response.result.rows.map((r) =>
    Object.fromEntries(cols.map((col, i) => [col, r[i]?.value ?? null]))
  );

  return { columns: cols, rows, rowsAffected: execResult.response.result.affected_row_count };
}

/**
 * Call Stripe API
 */
async function stripeRequest(endpoint, method = 'GET', body = null) {
  if (!STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY not configured');
  }

  const options = {
    method,
    headers: {
      Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  };

  if (body) {
    options.body = new URLSearchParams(body).toString();
  }

  const response = await fetch(`https://api.stripe.com/v1${endpoint}`, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || 'Stripe API error');
  }

  return data;
}

/**
 * Initialize database schema
 */
async function initDatabase() {
  await query(`
    CREATE TABLE IF NOT EXISTS orders (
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
    )
  `);
}

// API handlers
const handlers = {
  /**
   * Get configuration for frontend
   */
  async getConfig() {
    if (!STRIPE_PUBLISHABLE_KEY) {
      throw new Error('STRIPE_PUBLISHABLE_KEY not configured');
    }

    return {
      publicKey: STRIPE_PUBLISHABLE_KEY,
      unitAmount: DEFAULT_PRODUCT.price,
      currency: DEFAULT_PRODUCT.currency,
      productName: DEFAULT_PRODUCT.name,
      productDescription: DEFAULT_PRODUCT.description,
      productImage: DEFAULT_PRODUCT.image,
    };
  },

  /**
   * Create Stripe checkout session
   */
  async createCheckout({ quantity, domain }) {
    const qty = parseInt(quantity) || 1;
    const baseUrl = domain || 'http://localhost:8888';

    // Create checkout session with inline price data (no pre-created price needed)
    const session = await stripeRequest('/checkout/sessions', 'POST', {
      mode: 'payment',
      'line_items[0][price_data][currency]': DEFAULT_PRODUCT.currency,
      'line_items[0][price_data][unit_amount]': DEFAULT_PRODUCT.price,
      'line_items[0][price_data][product_data][name]': DEFAULT_PRODUCT.name,
      'line_items[0][price_data][product_data][description]': DEFAULT_PRODUCT.description,
      'line_items[0][price_data][product_data][images][0]': DEFAULT_PRODUCT.image,
      'line_items[0][quantity]': qty,
      success_url: `${baseUrl}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/canceled.html`,
    });

    return { url: session.url, sessionId: session.id };
  },

  /**
   * Verify checkout session and save order to database
   */
  async verifySession({ sessionId }) {
    if (!sessionId) {
      throw new Error('Missing sessionId parameter');
    }

    // Retrieve session from Stripe
    const session = await stripeRequest(`/checkout/sessions/${sessionId}?expand[]=line_items`);

    // Check if order already exists
    const { rows: existing } = await query('SELECT * FROM orders WHERE session_id = ?', [sessionId]);

    if (existing.length === 0) {
      // Save order to database
      const lineItem = session.line_items?.data?.[0];
      await query(
        `INSERT INTO orders (session_id, payment_intent, customer_email, amount_total, currency, quantity, payment_status, product_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          session.id,
          session.payment_intent || null,
          session.customer_details?.email || null,
          session.amount_total,
          session.currency,
          lineItem?.quantity || 1,
          session.payment_status,
          lineItem?.description || DEFAULT_PRODUCT.name,
        ]
      );
    }

    // Return order details
    const { rows } = await query('SELECT * FROM orders WHERE session_id = ?', [sessionId]);
    const order = rows[0];

    return {
      order: {
        id: order.id,
        sessionId: order.session_id,
        email: order.customer_email,
        amount: order.amount_total,
        currency: order.currency,
        quantity: order.quantity,
        status: order.payment_status,
        productName: order.product_name,
        createdAt: order.created_at,
      },
      stripeSession: {
        id: session.id,
        paymentStatus: session.payment_status,
        customerEmail: session.customer_details?.email,
        amountTotal: session.amount_total,
        currency: session.currency,
      },
    };
  },

  /**
   * Get all orders (for admin/demo purposes)
   */
  async getOrders({ limit = 20 }) {
    const { rows } = await query(
      'SELECT * FROM orders ORDER BY created_at DESC LIMIT ?',
      [parseInt(limit)]
    );

    return {
      orders: rows.map((o) => ({
        id: o.id,
        sessionId: o.session_id,
        email: o.customer_email,
        amount: o.amount_total,
        currency: o.currency,
        quantity: o.quantity,
        status: o.payment_status,
        productName: o.product_name,
        createdAt: o.created_at,
      })),
    };
  },

  /**
   * Initialize/seed database
   */
  async seed() {
    await initDatabase();
    return { success: true, message: 'Database initialized' };
  },
};

/**
 * Main Netlify Function Handler
 */
exports.handler = async function (event) {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  };

  // Handle CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  try {
    // Initialize database on first request
    await initDatabase();

    // Parse request body
    const body = JSON.parse(event.body || '{}');
    const { action, ...params } = body;

    // Add domain from headers if not provided
    if (action === 'createCheckout' && !params.domain) {
      const origin = event.headers.origin || event.headers.referer;
      if (origin) {
        params.domain = new URL(origin).origin;
      }
    }

    // Validate action
    if (!action || !handlers[action]) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: `Unknown action: ${action}` }),
      };
    }

    // Execute handler
    const result = await handlers[action](params);
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(result),
    };
  } catch (error) {
    console.error('API Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: error.message }),
    };
  }
};

// API endpoint
const API_URL = '/.netlify/functions/api';

/**
 * Call API with action and params
 */
async function apiCall(action, params = {}) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...params }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'API request failed');
  }

  return data;
}

/**
 * Format price for display
 */
function formatPrice(amount, currency) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amount / 100);
}

/**
 * Show error state
 */
function showError(message) {
  document.getElementById('status-message').textContent = 'Something went wrong';
  document.getElementById('error-message').textContent = message;
  document.getElementById('error-section').style.display = 'block';
}

/**
 * Show order details
 */
function showOrder(order) {
  document.getElementById('status-message').textContent = 'Thank you for your purchase!';
  document.getElementById('order-id').textContent = `#${order.id}`;
  document.getElementById('order-product').textContent = order.productName || 'Sample Product';
  document.getElementById('order-quantity').textContent = order.quantity;
  document.getElementById('order-total').textContent = formatPrice(order.amount, order.currency);
  document.getElementById('order-email').textContent = order.email || 'Not provided';

  const statusEl = document.getElementById('order-status');
  statusEl.textContent = order.status === 'paid' ? 'Paid' : order.status;
  statusEl.classList.add(order.status === 'paid' ? 'status-paid' : 'status-pending');

  document.getElementById('order-details').style.display = 'block';
}

/**
 * Verify session and load order
 */
async function verifySession() {
  const urlParams = new URLSearchParams(window.location.search);
  const sessionId = urlParams.get('session_id');

  if (!sessionId) {
    showError('No session ID provided. Please return to the store.');
    return;
  }

  try {
    const result = await apiCall('verifySession', { sessionId });

    if (result.order) {
      showOrder(result.order);
    } else {
      showError('Order not found');
    }
  } catch (error) {
    console.error('Verification error:', error);
    showError(error.message || 'Failed to verify payment');
  }
}

// Initialize on page load
verifySession();

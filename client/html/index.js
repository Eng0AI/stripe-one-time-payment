// API endpoint
const API_URL = '/.netlify/functions/api';

// Quantity controls
const MIN_QTY = 1;
const MAX_QTY = 10;

// DOM elements
const quantityInput = document.getElementById('quantity');
const subtractBtn = document.getElementById('subtract');
const addBtn = document.getElementById('add');
const checkoutBtn = document.getElementById('checkout-btn');
const errorMessage = document.getElementById('error-message');
const productName = document.getElementById('product-name');
const productDescription = document.getElementById('product-description');
const productPrice = document.getElementById('product-price');
const productImage = document.getElementById('product-image');

// Store config
let config = null;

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
 * Load product configuration
 */
async function loadConfig() {
  try {
    config = await apiCall('getConfig');

    // Update product display
    if (config.productName) {
      productName.textContent = config.productName;
    }
    if (config.productDescription) {
      productDescription.textContent = config.productDescription;
    }
    if (config.productImage) {
      productImage.src = config.productImage;
    }
    if (config.unitAmount && config.currency) {
      productPrice.textContent = formatPrice(config.unitAmount, config.currency);
    }

    // Enable checkout button
    checkoutBtn.disabled = false;
    checkoutBtn.textContent = 'Buy Now';
  } catch (error) {
    console.error('Failed to load config:', error);
    showError('Failed to load product configuration. Please refresh the page.');
  }
}

/**
 * Show error message
 */
function showError(message) {
  errorMessage.textContent = message;
  errorMessage.style.display = 'block';
}

/**
 * Clear error message
 */
function clearError() {
  errorMessage.textContent = '';
  errorMessage.style.display = 'none';
}

/**
 * Update quantity and button states
 */
function updateQuantity(delta) {
  const currentValue = parseInt(quantityInput.value);
  const newValue = Math.max(MIN_QTY, Math.min(MAX_QTY, currentValue + delta));

  quantityInput.value = newValue;
  updateButtonStates(newValue);
}

/**
 * Update increment/decrement button states
 */
function updateButtonStates(value) {
  subtractBtn.disabled = value <= MIN_QTY;
  addBtn.disabled = value >= MAX_QTY;
}

/**
 * Handle checkout button click
 */
async function handleCheckout() {
  clearError();
  checkoutBtn.disabled = true;
  checkoutBtn.textContent = 'Processing...';

  try {
    const quantity = parseInt(quantityInput.value);
    const result = await apiCall('createCheckout', { quantity });

    if (result.url) {
      // Redirect to Stripe Checkout
      window.location.href = result.url;
    } else {
      throw new Error('No checkout URL returned');
    }
  } catch (error) {
    console.error('Checkout error:', error);
    showError(error.message || 'Failed to create checkout session');
    checkoutBtn.disabled = false;
    checkoutBtn.textContent = 'Buy Now';
  }
}

// Event listeners
quantityInput.addEventListener('change', function () {
  let value = parseInt(this.value);

  // Clamp value to valid range
  if (isNaN(value) || value < MIN_QTY) value = MIN_QTY;
  if (value > MAX_QTY) value = MAX_QTY;

  this.value = value;
  updateButtonStates(value);
});

subtractBtn.addEventListener('click', () => updateQuantity(-1));
addBtn.addEventListener('click', () => updateQuantity(1));
checkoutBtn.addEventListener('click', handleCheckout);

// Initialize on page load
loadConfig();

// Quantity controls
const MIN_PHOTOS = 1;
const MAX_PHOTOS = 10;

const quantityInput = document.getElementById('quantity');
const subtractBtn = document.getElementById('subtract');
const addBtn = document.getElementById('add');

function updateQuantity(delta) {
  const currentValue = parseInt(quantityInput.value);
  const newValue = currentValue + delta;

  quantityInput.value = newValue;

  // Update button states
  subtractBtn.disabled = newValue <= MIN_PHOTOS;
  addBtn.disabled = newValue >= MAX_PHOTOS;
}

// Handle quantity input changes
quantityInput.addEventListener('change', function() {
  let value = parseInt(this.value);

  // Clamp value to valid range
  if (value < MIN_PHOTOS) value = MIN_PHOTOS;
  if (value > MAX_PHOTOS) value = MAX_PHOTOS;

  this.value = value;

  // Update button states
  subtractBtn.disabled = value <= MIN_PHOTOS;
  addBtn.disabled = value >= MAX_PHOTOS;
});

// Handle button clicks
subtractBtn.addEventListener('click', () => updateQuantity(-1));
addBtn.addEventListener('click', () => updateQuantity(1));

const checkoutForm = document.querySelector('#checkout-form');
const checkoutConfirmation = document.querySelector('#checkout-confirmation');
const checkoutSteps = [...document.querySelectorAll('.checkout-steps li')];
const grandTotal = document.querySelector('#checkout-grand-total');
const paymentButton = document.querySelector('#checkout-pay');
const paymentStatus = document.querySelector('#checkout-payment-status');
const fixedDeliveryRate = 300;

function updateDeliveryTotal(subtotal) {
  grandTotal.textContent = formatRand(subtotal + fixedDeliveryRate);
}

function showCheckoutStep(reviewing, moveFocus = true) {
  checkoutForm.hidden = reviewing;
  checkoutConfirmation.hidden = !reviewing;
  checkoutSteps.forEach((step, index) => {
    if (index === Number(reviewing)) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  });
  if (moveFocus) (reviewing ? checkoutConfirmation : checkoutForm).querySelector('h2').focus();
}

checkoutForm.addEventListener('input', (event) => {
  event.target.setCustomValidity?.('');
});

checkoutForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!cart.length) return;

  const invalidField = [...checkoutForm.querySelectorAll('input[required], textarea[required]')]
    .find((field) => !field.value.trim());
  if (invalidField) {
    invalidField.setCustomValidity('Please complete this field.');
    invalidField.reportValidity();
    return;
  }

  const details = new FormData(checkoutForm);
  const value = (field) => details.get(field).trim();
  const contact = [value('name'), value('email'), value('phone')].join('\n');
  const address = ['street', 'suburb', 'city', 'province', 'postal'].map(value).filter(Boolean);
  address.push('South Africa');
  checkoutConfirmation.querySelector('[data-checkout-detail="contact"]').textContent = contact;
  checkoutConfirmation.querySelector('[data-checkout-detail="address"]').textContent = address.join('\n');
  checkoutConfirmation.querySelector('[data-checkout-detail="vehicle"]').textContent = value('vehicle');
  showCheckoutStep(true);
});

document.querySelector('#checkout-edit').addEventListener('click', () => showCheckoutStep(false));
checkoutPage.addEventListener('carttotalchange', (event) => {
  updateDeliveryTotal(event.detail);
  if (!cart.length) showCheckoutStep(false, false);
});
updateDeliveryTotal(cartSubtotal(cart));
checkoutForm.closest('.checkout-flow').hidden = false;

async function loadPaymentAvailability() {
  try {
    const response = await fetch('/api/checkout/config');
    if (!response.ok) throw new Error();
    const { mode } = await response.json();
    if (!mode) throw new Error();
    document.querySelector('#checkout-sandbox-note').hidden = mode !== 'sandbox';
    paymentStatus.textContent = mode === 'sandbox'
      ? 'Payfast sandbox. Use test details. No money will be charged.'
      : 'Payfast securely handles your payment.';
    paymentButton.hidden = false;
  } catch {
    paymentStatus.textContent = 'Online payment is currently unavailable.';
  }
}

paymentButton.addEventListener('click', async () => {
  paymentButton.disabled = true;
  paymentStatus.textContent = 'Opening Payfast…';
  try {
    const details = Object.fromEntries(new FormData(checkoutForm));
    const response = await fetch('/api/checkout/payfast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: cart, details, editorial: document.documentElement.dataset.design === 'editorial' }),
    });
    const payment = await response.json();
    if (!response.ok) throw new Error(payment.error);
    const form = document.createElement('form');
    form.method = 'post';
    form.action = payment.url;
    for (const [name, value] of Object.entries(payment.fields)) {
      const field = document.createElement('input');
      field.type = 'hidden';
      field.name = name;
      field.value = value;
      form.append(field);
    }
    document.body.append(form);
    form.submit();
  } catch (error) {
    paymentStatus.textContent = error instanceof SyntaxError ? 'Payment is temporarily unavailable.' : error.message || 'Could not open Payfast. Please try again.';
    paymentButton.disabled = false;
  }
});

window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    paymentButton.disabled = false;
    loadPaymentAvailability();
  }
});

async function showPaymentResult() {
  const params = new URLSearchParams(location.search);
  const outcome = params.get('payment');
  const order = params.get('order');
  if (!['return', 'cancel'].includes(outcome) || !/^[a-f0-9]{32}$/.test(order ?? '')) return;
  const result = document.querySelector('#checkout-payment-result');
  result.hidden = false;
  result.textContent = outcome === 'cancel' ? 'You left Payfast. Your cart is still here.' : 'Waiting for Payfast to confirm payment.';
  try {
    const response = await fetch('/api/checkout/orders/' + order);
    if (!response.ok) throw new Error();
    const status = await response.json();
    if (status.paid) {
      result.textContent = status.mode === 'sandbox' ? 'Sandbox payment confirmed.' : 'Payment confirmed.';
    } else if (outcome === 'return') {
      result.textContent = 'Payfast confirmation is pending. Reload this page to check again before trying another payment.';
    }
    if (outcome === 'return' || status.paid) document.querySelector('#checkout-order').hidden = true;
  } catch {
    result.textContent = 'Payment status is currently unavailable. Please check again before paying.';
    document.querySelector('#checkout-order').hidden = true;
  }
  result.append(' ', 'Order reference ', order, '.');
}

loadPaymentAvailability();
showPaymentResult();

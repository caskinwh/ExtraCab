const catalogModels = [
  { make: 'Ford', model: 'Ranger', cab: 'SuperCab' },
  { make: 'Isuzu', model: 'D-Max', cab: 'Extended Cab' },
  { make: 'Toyota', model: 'Hilux', cab: 'Xtra Cab' },
];

const benchFitments = {
  'ranger-supercab-2016': { model: 'Ranger', label: 'Ford Ranger SuperCab (2016 onwards)', optionLabel: 'Ranger SuperCab · 2016 onwards' },
};

const benchVariants = {
  standard: { name: 'Standard black rear bench', optionLabel: 'Standard black', price: 3500, priceNote: 'Includes VAT' },
  luxury: { name: 'Luxury leather brown rear bench', optionLabel: 'Luxury leather brown', price: 5000, priceNote: '' },
};

function formatRand(price) {
  return 'R' + price.toLocaleString('en-GB');
}

const searchPages = [
  { title: 'ExtraCab rear bench', summary: 'Product overview', href: '/rear-bench/', terms: 'seat upholstery padded extended cab bakkie' },
  { title: 'Ford Ranger SuperCab Rear Seat Kits', summary: 'Product features, fitment and nationwide delivery', href: '/rear-bench/ford-ranger-supercab/', terms: 'velcro cushions backrest next-generation safety' },
  { title: 'Vehicle fitment', summary: 'Choose your bakkie', href: '/rear-bench/#choose-bakkie', terms: 'compatibility year model' },
  ...catalogModels.map(({ make, model, cab }) => ({
    title: `${make} ${model}`,
    summary: cab,
    href: `/rear-bench/?vehicle=${model.toLowerCase()}`,
    terms: 'rear bench fitment bakkie extended cab',
  })),
  { title: 'Rear bench photos', summary: 'See the installed bench', href: '/rear-bench/photos/', terms: 'upholstery gallery stitching black photo' },
  { title: 'Why the Rear Bench?', summary: 'Road trips, friends, dogs and golf gear', href: '/rear-bench/#bench-uses', terms: 'benefits luggage passengers animals pets clubs' },
  { title: 'About ExtraCab', summary: 'Why we make accessories for extended-cab bakkies', href: '/about/', terms: 'company information' },
];

document.body.insertAdjacentHTML('beforeend', `
  <dialog id="site-search" aria-labelledby="site-search-title">
    <button class="close" type="button" aria-label="Close search">×</button>
    <h2 id="site-search-title">Search</h2>
    <label>Search ExtraCab<input id="search-query" type="search" placeholder="Try Hilux, photos or fitment" autocomplete="off"></label>
    <p id="search-status" role="status"></p>
    <ul class="shop-results"></ul>
  </dialog>
  <dialog id="site-cart" aria-labelledby="site-cart-title">
    <button class="close" type="button" aria-label="Close cart">×</button>
    <h2 id="site-cart-title">Cart</h2>
    <p class="dialog-intro" id="cart-note"></p>
    <ul class="cart-list"></ul>
    <p class="order-total" id="cart-total" hidden></p>
    <div class="cart-actions">
      <a class="button button-secondary" href="/rear-bench/#choose-bakkie">Browse fitment options</a>
      <a class="button button-primary" id="cart-checkout" href="/checkout/" hidden>Checkout</a>
    </div>
  </dialog>
`);

const searchDialog = document.querySelector('#site-search');
const searchInput = document.querySelector('#search-query');
const searchResults = searchDialog.querySelector('.shop-results');
const searchStatus = document.querySelector('#search-status');

function updateSearch() {
  const terms = searchInput.value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const matches = searchPages.filter(({ title, summary, terms: keywords }) => {
    const text = `${title} ${summary} ${keywords}`.toLowerCase();
    return terms.every((term) => text.includes(term));
  });

  searchStatus.textContent = !terms.length
    ? 'Browse ExtraCab'
    : matches.length ? `${matches.length} ${matches.length === 1 ? 'result' : 'results'}` : 'No results found.';
  searchResults.replaceChildren(...matches.map(({ title, summary, href }) => {
    const row = document.createElement('li');
    const link = document.createElement('a');
    const detail = document.createElement('span');
    link.href = href;
    link.textContent = title;
    detail.textContent = summary;
    link.append(detail);
    row.append(link);
    return row;
  }));
}

searchInput.addEventListener('input', updateSearch);
searchDialog.querySelector('.close').addEventListener('click', () => searchDialog.close());
searchResults.addEventListener('click', (event) => {
  if (event.target.closest('a')) searchDialog.close();
});

document.querySelector('[data-search]').addEventListener('click', () => {
  updateSearch();
  searchDialog.showModal();
  searchInput.focus();
  searchInput.select();
});

const cartDialog = document.querySelector('#site-cart');
const cartList = cartDialog.querySelector('.cart-list');
const cartNote = document.querySelector('#cart-note');
const cartTotal = document.querySelector('#cart-total');
const checkoutLink = document.querySelector('#cart-checkout');
const cartButton = document.querySelector('[data-cart]');
const cartCount = cartButton.querySelector('.cart-count');
const checkoutPage = document.querySelector('#checkout-review');
const cartStorageKey = 'extracab-purchase-cart';
let storageAvailable = true;

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(cartStorageKey) ?? '[]');
    return Array.isArray(saved) ? saved.filter((item) =>
      item && Object.hasOwn(benchFitments, item.fitment) && Object.hasOwn(benchVariants, item.variant)
      && Number.isSafeInteger(item.quantity) && item.quantity > 0) : [];
  } catch {
    return [];
  }
}

let cart = readCart();

function orderLine(item, editable) {
  const variant = benchVariants[item.variant];
  const row = document.createElement('li');
  row.className = 'cart-item';

  const label = document.createElement('div');
  const name = document.createElement('strong');
  const fitment = document.createElement('small');
  const pricing = document.createElement('small');
  name.textContent = variant.name;
  fitment.textContent = benchFitments[item.fitment].label;
  pricing.textContent = `${item.quantity} × ${formatRand(variant.price)}`;
  if (variant.priceNote) pricing.textContent += ` · ${variant.priceNote}`;
  label.append(name, fitment, pricing);

  const actions = document.createElement('div');
  actions.className = 'cart-line-end';
  const amount = document.createElement('strong');
  amount.textContent = formatRand(variant.price * item.quantity);
  actions.append(amount);

  if (editable) {
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${variant.name}`);
    remove.addEventListener('click', () => {
      const current = storageAvailable ? readCart() : cart;
      saveCart(current.filter(({ fitment, variant }) => fitment !== item.fitment || variant !== item.variant));
      cartDialog.querySelector('.close').focus();
    });
    actions.append(remove);
  }

  row.append(label, actions);
  return row;
}

function updateCart() {
  const itemCount = cart.reduce((count, item) => count + item.quantity, 0);
  const amount = cart.reduce((sum, item) => sum + benchVariants[item.variant].price * item.quantity, 0);
  const subtotal = `Subtotal ${formatRand(amount)}`;

  cartCount.hidden = !itemCount;
  cartCount.textContent = itemCount;
  cartNote.textContent = !itemCount ? 'Your cart is empty.' : storageAvailable ? '' : 'Enable browser storage to continue to checkout.';
  cartList.replaceChildren(...cart.map((item) => orderLine(item, true)));
  cartTotal.hidden = !itemCount;
  cartTotal.textContent = subtotal;
  checkoutLink.hidden = !itemCount || !storageAvailable || Boolean(checkoutPage);

  if (checkoutPage) {
    checkoutPage.querySelector('#checkout-empty').hidden = Boolean(itemCount);
    checkoutPage.querySelector('#checkout-order').hidden = !itemCount;
    checkoutPage.querySelector('.cart-list').replaceChildren(...cart.map((item) => orderLine(item, false)));
    checkoutPage.querySelector('.order-total').textContent = subtotal;
  }
}

function saveCart(items) {
  cart = items;
  try {
    localStorage.setItem(cartStorageKey, JSON.stringify(cart));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
  updateCart();
}

function openCart() {
  if (storageAvailable) cart = readCart();
  updateCart();
  cartDialog.showModal();
}

function addBenchToCart(fitment, variant) {
  if (!Object.hasOwn(benchFitments, fitment) || !Object.hasOwn(benchVariants, variant)) return false;
  const items = storageAvailable ? readCart() : cart;
  const matching = items.find((item) => item.fitment === fitment && item.variant === variant);
  if (matching) {
    saveCart(items.map((item) => item === matching ? { ...item, quantity: item.quantity + 1 } : item));
  } else {
    saveCart([...items, { fitment, variant, quantity: 1 }]);
  }
  return true;
}

cartDialog.querySelector('.close').addEventListener('click', () => cartDialog.close());
document.querySelectorAll('[data-cart]').forEach((button) => button.addEventListener('click', openCart));
window.addEventListener('storage', (event) => {
  if (event.key === cartStorageKey || event.key === null) {
    cart = readCart();
    updateCart();
  }
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted && storageAvailable) {
    cart = readCart();
    updateCart();
  }
});

updateCart();

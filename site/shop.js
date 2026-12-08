const benchFitments = {
  'ranger-supercab-2016': { label: 'Ford Ranger SuperCab (2016 onwards)', optionLabel: 'Ranger SuperCab · 2016 onwards' },
};

const benchVariants = {
  standard: { name: 'Standard black rear bench', optionLabel: 'Standard black', price: 3500, priceNote: 'Includes VAT' },
  luxury: { name: 'Luxury leather brown rear bench', optionLabel: 'Luxury leather brown', price: 5000, priceNote: 'Includes VAT' },
};

function formatRand(price) {
  return 'R' + price.toLocaleString('en-GB');
}

const searchPages = [
  { title: 'Shop by bakkie', summary: 'Browse rear seat kits by vehicle', href: '/shop/', terms: 'ford ranger toyota hilux isuzu d-max accessories' },
  { title: 'ExtraCab rear bench', summary: 'Product overview', href: '/rear-bench/', terms: 'seat upholstery padded extended cab bakkie' },
  { title: 'Ford Ranger SuperCab Rear Seat Kits', summary: 'Product features, fitment and nationwide delivery', href: '/rear-bench/ford-ranger-supercab/', terms: 'velcro cushions backrest next-generation safety' },
  { title: 'Ford Ranger fitment', summary: 'Preview rear bench upholstery for the SuperCab', href: '/rear-bench/?vehicle=ranger', terms: 'compatibility year model rear bench fitment bakkie' },
  { title: 'Toyota Hilux Xtra Cab Rear Seat Kits', summary: 'Product details, photos and fitment', href: '/rear-bench/toyota-hilux-xtra-cab/', terms: 'configurator upholstery velcro cushions backrest safety' },
  { title: 'Isuzu D-MAX Extended Cab Rear Seat Kits', summary: 'Product details, photos and fitment', href: '/rear-bench/isuzu-d-max-extended-cab/', terms: 'configurator upholstery velcro cushions backrest safety' },
  { title: 'About ExtraCab', summary: 'The Extra Cab story', href: '/about/', terms: 'company information' },
];

document.body.insertAdjacentHTML('beforeend', `
  <dialog id="site-search" aria-labelledby="site-search-title">
    <button class="close" type="button" aria-label="Close search">×</button>
    <h2 id="site-search-title">Search</h2>
    <label>Search ExtraCab<input id="search-query" type="search" placeholder="Try Ranger, photos or fitment" autocomplete="off"></label>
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
      <a class="button button-secondary" href="/shop/">Browse fitment options</a>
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

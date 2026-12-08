const requestedVehicle = new URLSearchParams(location.search).get('vehicle')?.toLowerCase();
const vehicleKey = Object.hasOwn(kitVehicles, requestedVehicle) ? requestedVehicle : 'ranger';
const vehicle = kitVehicles[vehicleKey];
const vehicleName = `${vehicle.name} ${vehicle.cab}`;
const orderable = vehicleKey === 'ranger';
const vehicleCard = document.querySelector('.vehicle-card');
const vehicleDialog = document.querySelector('#vehicle-detail');
const upholsterySelect = document.querySelector('#bench-upholstery');
const upholsteryPreviewNote = document.querySelector('#upholstery-preview-note');
const purchaseForm = document.querySelector('#vehicle-purchase');
const fitmentSelect = purchaseForm.elements.fitment;
const variantSelect = purchaseForm.elements.variant;
const purchasePrice = purchaseForm.querySelector('.purchase-price');
const gallery = createBenchGallery(document.querySelector('#vehicle-gallery'), vehicle, 'vehicle-views');

if (!orderable) {
  document.title = `${vehicleName} Rear Seat Kit Fitment | Extra Cab`;
  document.querySelector('meta[name="description"]').content = `Preview the Extra Cab rear seat kit for your ${vehicleName} and enquire about model-year fitment.`;
  document.querySelector('#vehicle-heading').textContent = `${vehicleName} rear seat kit fitment`;
  document.querySelector('.kit-details-link').href = vehicle.product;
  vehicleCard.setAttribute('aria-label', `Configure ${vehicleName} rear seat kit`);
  vehicleCard.dataset.vehicle = vehicleKey;
  Object.assign(vehicleCard.querySelector('img'), {
    src: vehicle.exterior, width: vehicle.width, height: vehicle.height,
  });
}

vehicleDialog.querySelector('#vehicle-detail-title').textContent = vehicle.name;
vehicleDialog.querySelector('.vehicle-cab-label').textContent = vehicle.cab;
const [productLink, safetyLink] = purchaseForm.querySelectorAll('.purchase-links a');
productLink.href = vehicle.product;
safetyLink.href = `${vehicle.product}#safety-and-fitment`;

const kitPrice = document.querySelector('#kit-price');
kitPrice.textContent = `From ${formatRand(benchVariants.standard.price)} incl. VAT`;
vehicleCard.setAttribute('aria-describedby', 'kit-price');

if (!orderable) {
  fitmentSelect.disabled = true;
  fitmentSelect.closest('label').hidden = true;
  document.querySelector('#purchase-reminder').textContent = 'Share your model and year to check fitment.';
  purchaseForm.querySelector('[type="submit"]').textContent = 'Enquire about fitment';
}

fitmentSelect.replaceChildren(
  new Option('Select your fitment', '', true, true),
  ...Object.entries(benchFitments).map(([id, fitment]) => new Option(fitment.optionLabel, id)),
);

variantSelect.replaceChildren(...Object.entries(benchVariants).map(([id, variant]) =>
  new Option(`${variant.optionLabel} · ${formatRand(variant.price)}`, id),
));

upholsterySelect.replaceChildren(...Object.entries(benchVariants).map(([id, variant]) =>
  new Option(variant.optionLabel, id),
));

function updatePurchasePrice() {
  const variant = benchVariants[variantSelect.value];
  purchasePrice.querySelector('strong').textContent = formatRand(variant.price);
  purchasePrice.querySelector('span').textContent = variant.priceNote;
}

function openKitConfigurator() {
  upholsterySelect.value = 'standard';
  upholsteryPreviewNote.hidden = true;
  fitmentSelect.value = '';
  variantSelect.value = 'standard';
  updatePurchasePrice();
  vehicleDialog.showModal();
  gallery.reset();
}

function selectBenchVariant(variant) {
  variantSelect.value = variant;
  upholsterySelect.value = variant;
  upholsteryPreviewNote.hidden = variant !== 'luxury';
  updatePurchasePrice();
  gallery.setVariant(variant);
}

document.querySelectorAll('.vehicle-card, [data-configure-kit]').forEach((button) => {
  button.addEventListener('click', openKitConfigurator);
});
vehicleDialog.querySelector('.close').addEventListener('click', () => vehicleDialog.close());
upholsterySelect.addEventListener('change', () => selectBenchVariant(upholsterySelect.value));
variantSelect.addEventListener('change', () => selectBenchVariant(variantSelect.value));

purchaseForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!orderable) {
    vehicleDialog.close();
    openEnquiry(vehicle);
    return;
  }
  if (!addBenchToCart(fitmentSelect.value, variantSelect.value)) return;
  vehicleDialog.close();
  openCart();
});

if (requestedVehicle === vehicleKey) openKitConfigurator();

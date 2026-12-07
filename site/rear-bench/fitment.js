const vehicleDialog = document.querySelector('#vehicle-detail');
const vehicleTitle = document.querySelector('#vehicle-detail-title');
const vehicleCab = vehicleDialog.querySelector('.detail-cab');
const paintName = vehicleDialog.querySelector('.paint-name');
const paintSwatch = vehicleDialog.querySelector('.paint-swatch');
const fixedColours = vehicleDialog.querySelector('.vehicle-colours');
const colourOptions = vehicleDialog.querySelector('.vehicle-colour-options');
const paintSelect = document.querySelector('#vehicle-paint');
const upholsterySelect = document.querySelector('#bench-upholstery');
const upholsteryPreviewNote = document.querySelector('#upholstery-preview-note');
const purchaseForm = document.querySelector('#vehicle-purchase');
const fitmentSelect = purchaseForm.elements.fitment;
const variantSelect = purchaseForm.elements.variant;
const purchasePrice = purchaseForm.querySelector('.purchase-price');
const purchasePending = document.querySelector('#vehicle-purchase-pending');
const viewer = document.querySelector('#vehicle-views');
const paintLayer = viewer.querySelector('.vehicle-paint-layer');
const renderLabel = viewer.querySelector('.vehicle-render-label');
const viewStatus = document.querySelector('#vehicle-view-status');
const viewPosition = vehicleDialog.querySelector('.vehicle-view-position');
const viewCaption = viewPosition.querySelector('strong');
const viewCount = viewPosition.querySelector('span');
// The paint outlines use percentages of the full source photo, before the viewer crop.
const benchPhotos = [
  {
    file: 'bench', caption: 'Installed bench', alt: 'Stitched ExtraCab bench with a padded backrest', focus: 57,
    bodywork: '0 56%, 3% 62%, 6% 68%, 9% 74%, 12% 80%, 15% 86%, 19% 93%, 25% 100%, 0 100%',
  },
  {
    file: 'bench-doorway', caption: 'View from the doorway', alt: 'The bench through the open cab door with the front seat and footwell visible', focus: 54,
    bodywork: '0 0, 17% 0, 13% 12%, 13% 22%, 15.5% 31%, 20.8% 42%, 24.8% 53%, 28% 63%, 31.5% 73%, 38.5% 77%, 43% 80%, 59% 84%, 79.5% 89%, 100% 95%, 100% 100%, 78% 100%, 42% 91%, 15% 84%, 8% 90%, 4% 83%, 0 69%',
  },
  {
    file: 'bench-stitching', caption: 'Upholstery and stitching', alt: 'Front view showing contrast stitching and the panel join', focus: 70,
    bodywork: '50% 19.5%, 55% 20%, 65% 23%, 78% 26%, 85% 29%, 68% 29%, 59% 24%',
  },
  {
    file: 'bench-cushion-detail', caption: 'Cushion edge', alt: 'Close-up of the cushion corner and edge stitching above the cab floor', focus: 57,
    bodywork: '0 36%, 1.5% 39%, 3.5% 48%, 5% 56%, 7.5% 64%, 10% 73%, 13.5% 81%, 17.5% 89%, 21.5% 95%, 25% 100%, 0 100%',
  },
  {
    file: 'bench-backrest-detail', caption: 'Padded backrest', alt: 'Close-up of the stitched channels and panel join on the backrest', focus: 50,
  },
];
const totalViews = benchPhotos.length + 1;
let selectedVehicle;
let viewImage = viewer.querySelector('img');
let activeView = 0;
let viewRevision = 0;
let swipeStart;
let paintFocus = 50;

function vehicleFrame(index) {
  const { make, model, openImage, configurable } = selectedVehicle;
  const paint = paintSelect.value;
  const upholstery = upholsterySelect.value;
  const brown = configurable && upholstery === 'luxury';

  if (index !== 0) {
    const photo = benchPhotos[index - 1];
    const bodywork = configurable && paint !== 'white' ? photo.bodywork : undefined;
    return {
      src: `/assets/${photo.file}${brown ? '-luxury' : ''}.webp`,
      caption: photo.caption,
      alt: brown ? `Luxury leather brown preview. ${photo.alt}` : photo.alt,
      focus: photo.focus,
      paint,
      bodywork,
      label: brown || bodywork ? 'Colour preview' : 'Product photo · Example installation',
    };
  }

  const src = !configurable || (paint === 'blue' && upholstery === 'standard')
    ? openImage
    : `/assets/ford-ranger-${paint}-${upholstery}.webp`;
  const details = configurable
    ? `${paint} ${make} ${model} with ${benchVariants[upholstery].optionLabel.toLowerCase()} upholstery`
    : `${make} ${model} with the ExtraCab rear bench`;
  return {
    src,
    caption: 'Doors open',
    alt: `Cab-side illustration of the ${details}, viewed through its open doors`,
    focus: 70,
    label: brown ? 'Colour preview' : 'Fitment illustration',
  };
}

function alignPaintLayer() {
  if (paintLayer.hidden) return;
  const width = viewer.clientWidth;
  const height = viewer.clientHeight;
  // Match the base image's cover crop when the viewer changes size.
  const scale = Math.max(width / viewImage.naturalWidth, height / viewImage.naturalHeight);
  const imageWidth = viewImage.naturalWidth * scale;
  const imageHeight = viewImage.naturalHeight * scale;
  Object.assign(paintLayer.style, {
    width: `${imageWidth}px`,
    height: `${imageHeight}px`,
    left: `${(width - imageWidth) / 2}px`,
    top: `${(height - imageHeight) * paintFocus / 100}px`,
  });
}

new ResizeObserver(alignPaintLayer).observe(viewer);

async function showVehicleView(index, animate = true) {
  const revision = ++viewRevision;
  activeView = index;
  const frame = vehicleFrame(index);
  const incomingImage = new Image();
  incomingImage.className = 'vehicle-view-image';
  incomingImage.alt = frame.alt;
  incomingImage.style.objectPosition = `center ${frame.focus}%`;
  incomingImage.src = frame.src;

  viewStatus.textContent = viewImage.hidden ? 'Loading view…' : '';

  try {
    await incomingImage.decode();
  } catch {
    if (revision === viewRevision && vehicleDialog.open) {
      viewStatus.textContent = 'This view couldn’t load. Try another photo.';
    }
    return;
  }

  if (revision !== viewRevision || !vehicleDialog.open) return;
  viewer.dataset.view = index === 0 ? 'cab' : 'product';
  viewer.dataset.zoom = animate ? 'play' : 'still';
  viewImage.replaceWith(incomingImage);
  viewImage = incomingImage;
  paintLayer.hidden = !frame.bodywork;
  if (frame.bodywork) {
    paintLayer.dataset.paint = frame.paint;
    paintLayer.style.backgroundImage = `url("${frame.src}")`;
    paintLayer.style.clipPath = `polygon(${frame.bodywork})`;
    paintFocus = frame.focus;
    alignPaintLayer();
  }
  renderLabel.textContent = frame.label;
  viewCaption.textContent = frame.caption;
  viewCount.textContent = `${index + 1} of ${totalViews}`;
  viewStatus.textContent = '';

  const nextImage = new Image();
  nextImage.src = vehicleFrame((index + 1) % totalViews).src;
}

function moveVehicleView(step) {
  showVehicleView((activeView + step + totalViews) % totalViews);
}

function openVehicle(card) {
  const { make, model, cab, openImage, paint, swatch, focusX, focusY } = card.dataset;
  const configurable = make === 'Ford' && model === 'Ranger';
  selectedVehicle = { make, model, cab, openImage, configurable };
  vehicleTitle.textContent = `${make} ${model}`;
  vehicleCab.textContent = cab;
  paintName.textContent = paint;
  paintSwatch.style.backgroundColor = swatch;
  fixedColours.hidden = configurable;
  colourOptions.hidden = !configurable;
  paintSelect.value = 'blue';
  upholsterySelect.value = 'standard';
  upholsteryPreviewNote.hidden = true;

  const fitmentOptions = Object.entries(benchFitments).filter(([, fitment]) => fitment.model === model);
  purchaseForm.hidden = !fitmentOptions.length;
  purchasePending.hidden = Boolean(fitmentOptions.length);
  if (fitmentOptions.length) {
    fitmentSelect.replaceChildren(
      new Option('Select your fitment', '', true, true),
      ...fitmentOptions.map(([id, fitment]) => new Option(fitment.optionLabel, id)),
    );
    variantSelect.value = 'standard';
    updatePurchasePrice();
  }
  viewer.style.setProperty('--cab-x', focusX);
  viewer.style.setProperty('--cab-y', focusY);
  viewImage.hidden = true;
  paintLayer.hidden = true;
  renderLabel.textContent = 'Fitment illustration';
  viewCaption.textContent = 'Doors open';
  viewCount.textContent = `1 of ${totalViews}`;
  vehicleDialog.showModal();
  showVehicleView(0);
}

document.querySelectorAll('.vehicle-card').forEach((card) => {
  card.addEventListener('click', () => openVehicle(card));
});

vehicleDialog.querySelectorAll('[data-step]').forEach((button) => {
  button.addEventListener('click', () => moveVehicleView(Number(button.dataset.step)));
});

vehicleDialog.addEventListener('keydown', (event) => {
  if (event.target.closest('select') || event.altKey || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return;
  event.preventDefault();
  moveVehicleView(event.key === 'ArrowRight' ? 1 : -1);
});

viewer.addEventListener('pointerdown', (event) => {
  if (event.isPrimary && event.pointerType === 'touch') {
    swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }
});

viewer.addEventListener('pointerup', (event) => {
  if (swipeStart?.id !== event.pointerId) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = undefined;
  if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4)) moveVehicleView(dx < 0 ? 1 : -1);
});

viewer.addEventListener('pointercancel', () => { swipeStart = undefined; });

vehicleDialog.querySelector('.close').addEventListener('click', () => vehicleDialog.close());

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

function selectBenchVariant(variant) {
  variantSelect.value = variant;
  upholsterySelect.value = variant;
  upholsteryPreviewNote.hidden = variant !== 'luxury';
  updatePurchasePrice();
  showVehicleView(activeView, false);
}

paintSelect.addEventListener('change', () => showVehicleView(activeView, false));
upholsterySelect.addEventListener('change', () => selectBenchVariant(upholsterySelect.value));
variantSelect.addEventListener('change', () => selectBenchVariant(variantSelect.value));
purchaseForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!addBenchToCart(fitmentSelect.value, variantSelect.value)) return;
  vehicleDialog.close();
  openCart();
});

document.querySelector('#ford-price').textContent =
  `From ${formatRand(benchVariants.standard.price)} incl. VAT`;

const requestedModel = new URLSearchParams(location.search).get('vehicle');
if (requestedModel) {
  const card = [...document.querySelectorAll('.vehicle-card')]
    .find((option) => option.dataset.model.toLowerCase() === requestedModel.toLowerCase());
  if (card) openVehicle(card);
}

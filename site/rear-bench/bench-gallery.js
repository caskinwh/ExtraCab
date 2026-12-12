const kitVehicles = {
  ranger: {
    name: 'Ford Ranger', cab: 'SuperCab', product: '/rear-bench/ford-ranger-supercab/',
    exterior: '/assets/ford-supercab/white.webp', width: 1920, height: 1064,
    doors: 'ford-current-doors', focus: 51, make: 'Ford', model: 'Ranger',
  },
  hilux: {
    name: 'Toyota Hilux', cab: 'Xtra Cab', product: '/rear-bench/toyota-hilux-xtra-cab/',
    exterior: '/assets/lineup/hilux-white-clean.webp', width: 1440, height: 780,
    doors: 'hilux-current-doors', focus: 51, make: 'Toyota', model: 'Hilux',
  },
  'd-max': {
    name: 'Isuzu D-MAX', cab: 'Extended Cab', product: '/rear-bench/isuzu-d-max-extended-cab/',
    exterior: '/assets/lineup/dmax-white.webp', width: 1440, height: 780,
    doors: 'dmax-current-doors', focus: 51, make: 'Isuzu', model: 'D-MAX',
  },
};

const benchDetails = [
  {
    file: 'ford-current-bench', caption: 'Rear bench close-up', focus: 58, illustration: true,
    alt: 'The stitched Extra Cab rear bench cushion and padded backrest behind the front seat',
  },
  { file: 'bench-stitching', caption: 'Upholstery and stitching', alt: 'Front view showing contrast stitching and the panel join', focus: 70 },
  { file: 'bench-cushion-detail', caption: 'Cushion edge', alt: 'Close-up of the cushion corner and edge stitching above the cab floor', focus: 57 },
  { file: 'bench-backrest-detail', caption: 'Padded backrest', alt: 'Close-up of the stitched channels and panel join on the backrest', focus: 50 },
];

function createBenchGallery(container, vehicle, id) {
  const initialImage = container.querySelector('img') || new Image();
  container.replaceChildren();
  container.insertAdjacentHTML('afterbegin', `
    <div class="vehicle-detail-media" id="${id}">
      <span class="vehicle-render-label"></span>
      <p class="vehicle-view-status" role="status"></p>
    </div>
    <div class="vehicle-view-controls" role="group" aria-label="Bench views">
      <button type="button" class="vehicle-view-step" data-step="-1" aria-controls="${id}" aria-label="Previous view"><span aria-hidden="true"></span></button>
      <p class="vehicle-view-position" role="status" aria-atomic="true"><strong></strong><span></span></p>
      <button type="button" class="vehicle-view-step" data-step="1" aria-controls="${id}" aria-label="Next view"><span aria-hidden="true"></span></button>
    </div>
  `);

  const media = container.querySelector('.vehicle-detail-media');
  const label = media.querySelector('.vehicle-render-label');
  const status = media.querySelector('.vehicle-view-status');
  const caption = container.querySelector('.vehicle-view-position strong');
  const count = container.querySelector('.vehicle-view-position span');
  const dialog = container.closest('dialog');
  let image = initialImage;
  let activeView = 0;
  let revision = 0;
  let variant = 'standard';

  const frames = vehicle ? [{
    file: vehicle.doors, caption: 'Doors open', focus: vehicle.focus, illustration: true,
    alt: `White ${vehicle.name} ${vehicle.cab} with its cab open and the stitched Extra Cab bench fitted`,
  }, ...benchDetails] : [{
    file: 'bench', caption: 'Rear bench overview', focus: 50, illustration: true,
    alt: 'Example of the Extra Cab rear bench cushion and padded backrest',
  }, ...benchDetails.slice(1)];

  image.className = 'vehicle-view-image';
  media.prepend(image);

  function frameSource(frame) {
    return `/assets/${frame.file}${variant === 'luxury' ? '-luxury' : ''}.webp`;
  }

  async function showView(index) {
    const currentRevision = ++revision;
    activeView = index;
    const frame = frames[index];
    const brown = variant === 'luxury';
    const incoming = new Image();
    incoming.className = 'vehicle-view-image';
    incoming.alt = brown ? `Luxury leather brown preview. ${frame.alt}` : frame.alt;
    incoming.style.objectPosition = `center ${frame.focus}%`;
    incoming.src = frameSource(frame);
    status.textContent = image.hidden ? 'Loading view…' : '';

    try {
      await incoming.decode();
    } catch {
      if (currentRevision === revision) status.textContent = 'This view couldn’t load. Try another image.';
      return;
    }

    if (currentRevision !== revision || (dialog && !dialog.open)) return;

    image.replaceWith(incoming);
    image = incoming;
    const sourceLabel = frame.illustration ? 'Fitment illustration' : 'Example installation';
    label.textContent = brown ? `${sourceLabel} · Colour preview` : sourceLabel;
    status.textContent = '';
    caption.textContent = frame.caption;
    count.textContent = `${index + 1} of ${frames.length}`;

    const next = new Image();
    next.src = frameSource(frames[(index + 1) % frames.length]);
  }

  function moveView(step) {
    showView((activeView + step + frames.length) % frames.length);
  }

  container.querySelectorAll('[data-step]').forEach((button) => {
    button.addEventListener('click', () => moveView(Number(button.dataset.step)));
  });

  return {
    reset() {
      variant = 'standard';
      image.hidden = true;
      label.textContent = 'Fitment illustration';
      caption.textContent = frames[0].caption;
      count.textContent = `1 of ${frames.length}`;
      showView(0);
    },
    setVariant(nextVariant) {
      variant = nextVariant;
      showView(activeView);
    },
    show: () => showView(0),
  };
}

document.querySelectorAll('[data-product-gallery]').forEach((gallery) => {
  const vehicle = kitVehicles[gallery.dataset.productGallery];
  createBenchGallery(gallery, vehicle, 'product-bench-views').show();
});

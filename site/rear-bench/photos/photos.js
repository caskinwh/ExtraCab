const strip = document.querySelector('#photo-strip');
const photos = [...strip.querySelectorAll('.photo-slide')];
const controls = document.querySelector('.photo-controls');
const position = controls.querySelector('.photo-position');
const caption = position.querySelector('strong');
const counter = position.querySelector('span');
const carousel = strip.closest('.photo-carousel');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const photoCount = photos.length;
let activePhoto = 0;
let width = strip.getBoundingClientRect().width;
let moving = false;
let queuedStep = 0;
let scrollTimer;
let lastWheelStep = -Infinity;

function wrapSlide(photo) {
  const copy = photo.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  return copy;
}

strip.prepend(wrapSlide(photos[photoCount - 1]));
strip.append(wrapSlide(photos[0]));

function updateCaption() {
  caption.textContent = photos[activePhoto].dataset.caption;
  counter.textContent = `${activePhoto + 1} of ${photoCount}`;
  photos.forEach((photo, index) => photo.setAttribute('aria-hidden', index !== activePhoto));
}

function currentSlot() {
  return Math.round(strip.scrollLeft / width);
}

function scrollToSlot(slot, animate = false) {
  strip.scrollTo({ left: slot * width, behavior: animate && !reducedMotion.matches ? 'smooth' : 'instant' });
}

function move(step) {
  if (moving) {
    queuedStep = step;
    return;
  }

  const slot = currentSlot();
  // Wrap slides share their image with the corresponding slide inside the strip.
  const realSlot = slot === 0 ? photoCount : slot === photoCount + 1 ? 1 : slot;
  if (realSlot !== slot) scrollToSlot(realSlot);
  moving = true;
  scrollToSlot(realSlot + step, true);
}

function settle() {
  const slot = currentSlot();
  const next = (slot + photoCount - 1) % photoCount;
  if (slot === 0 || slot === photoCount + 1) scrollToSlot(next + 1);
  if (next !== activePhoto) {
    activePhoto = next;
    updateCaption();
  }

  moving = false;
  if (queuedStep) {
    const step = queuedStep;
    queuedStep = 0;
    move(step);
  }
}

strip.addEventListener('scroll', () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(settle, 120);
}, { passive: true });

controls.querySelectorAll('[data-step]').forEach((button) => {
  button.addEventListener('click', () => move(Number(button.dataset.step)));
});

carousel.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  move(event.key === 'ArrowLeft' ? -1 : 1);
});

strip.addEventListener('wheel', (event) => {
  // A focused gallery accepts a mouse wheel; ordinary page scrolling still works.
  if (document.activeElement !== strip || event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
  event.preventDefault();
  if (event.timeStamp - lastWheelStep < 420) return;
  lastWheelStep = event.timeStamp;
  move(Math.sign(event.deltaY));
}, { passive: false });

new ResizeObserver(() => {
  const nextWidth = strip.getBoundingClientRect().width;
  if (!nextWidth || nextWidth === width) return;
  width = nextWidth;
  queuedStep = 0;
  moving = false;
  scrollToSlot(activePhoto + 1);
}).observe(strip);

scrollToSlot(1);
updateCaption();
controls.hidden = false;

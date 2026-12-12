function redirectOldShopLink() {
  if (location.hash === '#shop') location.replace('/shop/' + location.search);
}

redirectOldShopLink();
window.addEventListener('hashchange', redirectOldShopLink);

const hero = document.querySelector('.hero');
const stage = hero.querySelector('.hero-stage');
const slides = [...stage.querySelectorAll('.hero-slide')];
const status = hero.querySelector('#hero-status');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const rotationDelay = 4000;
let activeSlide = 0;
let swipeStart;
let rotationTimer;
let hovering = false;

function moveSlide(step, announce = false) {
  const restoreFocus = slides[activeSlide].contains(document.activeElement);
  slides[activeSlide].hidden = true;
  slides[activeSlide].inert = true;
  activeSlide = (activeSlide + step + slides.length) % slides.length;
  slides[activeSlide].hidden = false;
  slides[activeSlide].inert = false;
  if (restoreFocus) slides[activeSlide].querySelector('a').focus({ preventScroll: true });
  if (announce) status.textContent = slides[activeSlide].getAttribute('aria-label');
}

function scheduleRotation() {
  clearTimeout(rotationTimer);
  if (reducedMotion.matches || hovering || swipeStart || document.hidden || stage.contains(document.activeElement)) return;

  rotationTimer = setTimeout(() => {
    if (!document.querySelector('dialog[open]')) moveSlide(1);
    scheduleRotation();
  }, rotationDelay);
}

reducedMotion.addEventListener('change', scheduleRotation);
document.addEventListener('visibilitychange', scheduleRotation);

stage.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'touch') return;
  hovering = true;
  scheduleRotation();
});
stage.addEventListener('pointerleave', () => {
  hovering = false;
  scheduleRotation();
});
stage.addEventListener('focusin', scheduleRotation);
stage.addEventListener('focusout', () => queueMicrotask(scheduleRotation));

hero.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey ||
      !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const direction = event.key === 'ArrowRight' ? 1 : -1;
  moveSlide(direction, true);
  scheduleRotation();
});

stage.addEventListener('pointerdown', (event) => {
  if (event.isPrimary && event.pointerType === 'touch') {
    swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY, canSwipe: !event.target.closest('a, button') };
    scheduleRotation();
  }
});

window.addEventListener('pointerup', (event) => {
  if (swipeStart?.id !== event.pointerId) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  const canSwipe = swipeStart.canSwipe;
  swipeStart = undefined;
  if (canSwipe && Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) moveSlide(dx < 0 ? 1 : -1, true);
  scheduleRotation();
});

window.addEventListener('pointercancel', (event) => {
  if (swipeStart?.id !== event.pointerId) return;
  swipeStart = undefined;
  scheduleRotation();
});
scheduleRotation();

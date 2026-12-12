function redirectOldShopLink() {
  if (location.hash === '#shop') location.replace('/shop/' + location.search);
}

redirectOldShopLink();
window.addEventListener('hashchange', redirectOldShopLink);

const stage = document.querySelector('.hero-stage');
const slides = [...stage.querySelectorAll('.hero-slide')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const touchInput = matchMedia('(hover: none) and (pointer: coarse)');
const hoverInput = matchMedia('(hover: hover) and (pointer: fine)');
const rotationDelay = 4000;
let activeSlide = 0;
let rotationTimer;
let hovering = false;

function showNextSlide() {
  slides[activeSlide].hidden = true;
  slides[activeSlide].inert = true;
  activeSlide = (activeSlide + 1) % slides.length;
  slides[activeSlide].hidden = false;
  slides[activeSlide].inert = false;
}

function scheduleRotation() {
  clearTimeout(rotationTimer);
  // On touch-first devices, slides swap instantly even with Reduce Motion enabled.
  if ((reducedMotion.matches && !touchInput.matches) || hovering || document.hidden || stage.querySelector(':focus-visible')) return;

  rotationTimer = setTimeout(() => {
    if (!document.querySelector('dialog[open]')) showNextSlide();
    scheduleRotation();
  }, rotationDelay);
}

reducedMotion.addEventListener('change', scheduleRotation);
touchInput.addEventListener('change', scheduleRotation);

function resetInteraction() {
  hovering = hoverInput.matches && stage.matches(':hover');
  scheduleRotation();
}

hoverInput.addEventListener('change', resetInteraction);
document.addEventListener('visibilitychange', resetInteraction);
window.addEventListener('pageshow', resetInteraction);

stage.addEventListener('pointerenter', (event) => {
  if (!hoverInput.matches || event.pointerType === 'touch') return;
  hovering = true;
  scheduleRotation();
});
stage.addEventListener('pointerleave', () => {
  if (!hovering) return;
  hovering = false;
  scheduleRotation();
});
stage.addEventListener('focusin', () => queueMicrotask(scheduleRotation));
stage.addEventListener('focusout', () => queueMicrotask(scheduleRotation));
scheduleRotation();

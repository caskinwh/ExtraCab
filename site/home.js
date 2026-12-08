function redirectOldShopLink() {
  if (location.hash === '#shop') location.replace('/shop/' + location.search);
}

redirectOldShopLink();
window.addEventListener('hashchange', redirectOldShopLink);

const hero = document.querySelector('.hero');
const stage = hero.querySelector('.hero-stage');
const slides = [...stage.querySelectorAll('.hero-slide')];
const controls = hero.querySelector('.hero-controls');
const status = hero.querySelector('#hero-status');
let activeSlide = 0;
let swipeStart;

function moveSlide(step) {
  slides[activeSlide].hidden = true;
  slides[activeSlide].inert = true;
  activeSlide = (activeSlide + step + slides.length) % slides.length;
  slides[activeSlide].hidden = false;
  slides[activeSlide].inert = false;
  status.textContent = slides[activeSlide].querySelector('h2').innerText.replace(/\n/g, ' ');
}

controls.querySelectorAll('button').forEach((button) => {
  button.addEventListener('click', () => moveSlide(Number(button.dataset.heroStep)));
});

hero.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey ||
      !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const direction = event.key === 'ArrowRight' ? 1 : -1;
  if (stage.contains(event.target)) {
    controls.querySelector(`[data-hero-step="${direction}"]`).focus();
  }
  moveSlide(direction);
});

stage.addEventListener('pointerdown', (event) => {
  if (event.isPrimary && event.pointerType === 'touch' && !event.target.closest('a, button')) {
    swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }
});

stage.addEventListener('pointerup', (event) => {
  if (swipeStart?.id !== event.pointerId) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = undefined;
  if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) moveSlide(dx < 0 ? 1 : -1);
});

stage.addEventListener('pointercancel', () => { swipeStart = undefined; });
controls.hidden = false;

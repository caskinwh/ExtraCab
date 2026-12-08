import { offerNewsletter } from './newsletter.js';

const settingsButtons = document.querySelectorAll('[data-cookie-settings]');
const storageKey = 'extracab-cookie-preference-v1';

document.body.insertAdjacentHTML('beforeend', `
  <dialog class="cookie-dialog" id="cookie-settings" aria-labelledby="cookie-title" aria-describedby="cookie-description">
    <h2 id="cookie-title" tabindex="-1">Your cookie choice</h2>
    <p id="cookie-description">Extra Cab saves your cart and cookie preference in this browser. We currently use no analytics or advertising cookies. You can change your choice in the footer. See our <a href="/privacy/#cookies">Privacy Policy</a>.</p>
    <p id="cookie-storage-notice" hidden><strong>Browser storage is unavailable.</strong> To keep your cart and continue to checkout, allow this site to save website data in your browser settings, then reload.</p>
    <p class="cookie-status" role="status"></p>
    <div class="cookie-actions">
      <button class="button button-secondary" type="button" value="declined">Decline</button>
      <button class="button button-primary" type="button" value="accepted">Accept</button>
    </div>
  </dialog>
`);

const cookieDialog = document.querySelector('#cookie-settings');
const choiceStatus = cookieDialog.querySelector('.cookie-status');
let preference = null;
let saved = false;
let opener = null;
try {
  const probe = 'extracab-storage-check';
  localStorage.setItem(probe, '1');
  localStorage.removeItem(probe);
  const stored = localStorage.getItem(storageKey);
  if (stored === 'accepted' || stored === 'declined') {
    preference = stored;
    saved = true;
  }
} catch {
  document.querySelector('#cookie-storage-notice').hidden = false;
  cookieDialog.open = true;
}

function showChoiceStatus() {
  choiceStatus.textContent = preference
    ? `Optional cookies ${preference}${saved ? ' on this browser' : ' for this visit'}.`
    : '';
}

for (const button of settingsButtons) {
  button.hidden = false;
  button.addEventListener('click', () => {
    opener = button;
    showChoiceStatus();
    if (!cookieDialog.open) cookieDialog.show();
    cookieDialog.querySelector('h2').focus();
  });
}

for (const button of cookieDialog.querySelectorAll('.cookie-actions button')) {
  button.addEventListener('click', () => {
    preference = button.value;
    try {
      localStorage.setItem(storageKey, preference);
      saved = true;
    } catch {
      saved = false;
    }
    cookieDialog.close();
  });
}

cookieDialog.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') cookieDialog.close();
});

cookieDialog.addEventListener('close', () => {
  opener?.focus();
  opener = null;
});

cookieDialog.querySelector('a').addEventListener('click', () => {
  if (location.pathname !== '/privacy/') return;
  opener = null;
  cookieDialog.close();
});

window.addEventListener('storage', (event) => {
  if (event.storageArea !== localStorage || (event.key !== storageKey && event.key !== null)) return;
  preference = event.newValue === 'accepted' || event.newValue === 'declined' ? event.newValue : null;
  saved = preference !== null;
  showChoiceStatus();
});

offerNewsletter();

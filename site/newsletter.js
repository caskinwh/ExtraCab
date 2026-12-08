const visitKey = 'extracab-newsletter-visit';
const subscriberKey = 'extracab-newsletter-subscribed';

export function offerNewsletter() {
  if (location.pathname !== '/' && location.pathname !== '/index.html') return;

  function signedUp() {
    try {
      if (localStorage.getItem(subscriberKey) === '1') return true;
    } catch {
      // Session storage can still prevent repeat prompts in this visit.
    }
    return sessionStorage.getItem(subscriberKey) === '1';
  }

  function showOffer() {
    try {
      if (signedUp() || JSON.parse(sessionStorage.getItem(visitKey))?.shown) return;
    } catch {
      return;
    }

    const openDialog = document.querySelector('dialog[open]');
    if (openDialog) {
      openDialog.addEventListener('close', showOffer, { once: true });
      return;
    }

    try {
      sessionStorage.setItem(visitKey, JSON.stringify({ shown: true }));
    } catch {
      return;
    }

    document.body.insertAdjacentHTML('beforeend', `
      <dialog class="newsletter-dialog" aria-labelledby="newsletter-title" aria-describedby="newsletter-description">
        <button class="close" type="button" aria-label="Close newsletter offer" autofocus>×</button>
        <h2 id="newsletter-title">10%&nbsp;off your first order</h2>
        <p id="newsletter-description">Sign up for Extra Cab product updates and offers. We’ll email your first-order discount code.</p>
        <form class="newsletter-form" method="post" action="/api/newsletter/subscribe">
          <label>Email address<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
          <p class="newsletter-consent">By signing up, you agree to receive Extra Cab marketing emails. You can unsubscribe at any time. <a href="/privacy/">Privacy Policy</a>.</p>
          <button class="button button-primary" type="submit">Sign me up</button>
        </form>
        <p class="newsletter-status" role="status" tabindex="-1"></p>
      </dialog>
    `);

    const dialog = document.querySelector('.newsletter-dialog');
    const form = dialog.querySelector('form');
    const submit = form.querySelector('[type="submit"]');
    const status = dialog.querySelector('.newsletter-status');
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      status.textContent = 'Saving your signup…';
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.elements.email.value, consent: true }),
        });
        if (!response.ok || !(await response.json()).subscribed) throw new Error();
        try {
          sessionStorage.setItem(subscriberKey, '1');
        } catch {
          // A saved signup is successful even when browser storage is unavailable.
        }
        try {
          localStorage.setItem(subscriberKey, '1');
        } catch {
          // Keep the session marker when persistent storage is unavailable.
        }
        form.hidden = true;
        status.textContent = 'You’re on the list. Thanks for signing up.';
        if (dialog.open) status.focus();
      } catch {
        status.textContent = 'We couldn’t save your signup. Please try again.';
        submit.disabled = false;
      }
    });

    dialog.showModal();
    window.addEventListener('pagehide', () => dialog.close(), { once: true });
  }

  window.setTimeout(showOffer, 1000);
}

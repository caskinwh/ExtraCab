if (new URLSearchParams(location.search).get('design') === 'editorial') {
  document.documentElement.dataset.design = 'editorial';

  const preserveDesign = (link) => {
    if (!link || link.origin !== location.origin || link.hasAttribute('download') ||
        link.getAttribute('href').startsWith('#')) return;

    const destination = new URL(link.href);
    if (destination.searchParams.has('design')) return;
    destination.searchParams.set('design', 'editorial');
    link.href = destination.href;
  };

  document.querySelectorAll('a[href]').forEach(preserveDesign);
  // The shop builds search results and checkout links after this script runs.
  for (const eventType of ['click', 'auxclick']) {
    document.addEventListener(eventType, (event) => preserveDesign(event.target.closest?.('a[href]')), true);
  }
}

document.body.insertAdjacentHTML('beforeend', `
<dialog id="enquiry" aria-labelledby="enquiry-title">
    <form id="enquiry-form">
      <button class="close" type="button" aria-label="Close enquiry">×</button>
      <h2 id="enquiry-title">Prepare an enquiry.</h2>
      <p class="dialog-intro">Add your bakkie’s details, then email the enquiry to Extra Cab.</p>
      <div class="field-row">
        <label>Make<input name="make" placeholder="e.g. Mitsubishi" required maxlength="60"></label>
        <label>Model<input name="model" placeholder="e.g. Triton" required maxlength="60"></label>
      </div>
      <div class="field-row">
        <label>Model year<input name="year" placeholder="e.g. 2022" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required title="Enter a four-digit model year"></label>
        <label>Cab type or trim <span>(optional)</span><input name="cab" placeholder="e.g. Club Cab" maxlength="90"></label>
      </div>
      <label>Rear cab details <span>(optional)</span><textarea name="notes" rows="2" maxlength="600" placeholder="Existing seats, storage or modifications"></textarea></label>
      <button class="button button-primary form-submit" type="submit">Create enquiry <span aria-hidden="true">→</span></button>
      <div id="enquiry-result" hidden>
        <label>Enquiry draft<textarea id="enquiry-draft" readonly rows="6"></textarea></label>
        <div class="enquiry-actions">
          <a class="button button-primary" id="email-enquiry">Email enquiry</a>
          <button class="button button-secondary" id="copy-enquiry" type="button">Copy enquiry</button>
        </div>
      </div>
      <p id="copy-status" role="status"></p>
    </form>
  </dialog>
`);

const dialog = document.querySelector('#enquiry');
const form = document.querySelector('#enquiry-form');
const result = document.querySelector('#enquiry-result');
const draft = document.querySelector('#enquiry-draft');
const emailEnquiry = document.querySelector('#email-enquiry');
const status = document.querySelector('#copy-status');

document.querySelectorAll('[data-enquiry]').forEach((button) => {
  button.addEventListener('click', () => openEnquiry());
});

const header = document.querySelector('.header-inner');
const headerNav = header?.querySelector('nav');
const headerTools = header?.querySelector('.header-tools');

if (headerNav && headerTools && typeof dialog.showModal === 'function') {
  const phoneLayout = matchMedia('(max-width: 620px)');
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'mobile-menu-trigger';
  trigger.setAttribute('aria-label', 'Open menu');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', 'mobile-navigation');
  trigger.setAttribute('aria-expanded', 'false');

  const menu = document.createElement('dialog');
  menu.id = 'mobile-navigation';
  menu.className = 'mobile-menu';
  menu.setAttribute('aria-label', 'Menu');
  menu.innerHTML = '<div class="mobile-menu-panel"><button type="button" class="mobile-menu-close" aria-label="Close menu" autofocus>×</button></div>';

  const links = headerNav.cloneNode(true);
  const enquire = document.createElement('button');
  enquire.type = 'button';
  enquire.textContent = 'Enquire';
  links.append(enquire);
  menu.firstElementChild.append(links);
  document.body.append(menu);

  function placeMenuTrigger() {
    const target = phoneLayout.matches ? header : headerTools;
    target.prepend(trigger);
  }

  placeMenuTrigger();
  header.classList.add('has-mobile-menu');

  trigger.addEventListener('click', () => {
    if (menu.open) return;
    menu.showModal();
    trigger.setAttribute('aria-expanded', 'true');
  });
  menu.querySelector('.mobile-menu-close').addEventListener('click', () => menu.close());
  menu.addEventListener('click', (event) => {
    if (event.target === menu) menu.close();
  });
  menu.addEventListener('close', () => trigger.setAttribute('aria-expanded', 'false'));
  links.addEventListener('click', (event) => {
    if (event.target.closest('a')) menu.close();
  });
  phoneLayout.addEventListener('change', placeMenuTrigger);
  enquire.addEventListener('click', () => {
    menu.close();
    openEnquiry();
  });
}

function openEnquiry(vehicle) {
  if (vehicle) {
    const { make, model, cab } = vehicle;
    const fields = form.elements;
    if (fields.make.value !== make || fields.model.value !== model || fields.cab.value !== cab) {
      form.reset();
      requiredTextFields.forEach((field) => field.setCustomValidity(''));
      result.hidden = true;
      status.textContent = '';
      fields.make.value = make;
      fields.model.value = model;
      fields.cab.value = cab;
    }
  }

  dialog.showModal();
  if (vehicle && result.hidden) form.elements.year.focus();
}

dialog.querySelector('.close').addEventListener('click', () => dialog.close());

const requiredTextFields = ['make', 'model'].map((name) => form.elements.namedItem(name));

requiredTextFields.forEach((field) => {
  field.addEventListener('input', () => field.setCustomValidity(''));
});

form.addEventListener('input', (event) => {
  if (event.target === draft) return;
  result.hidden = true;
  status.textContent = '';
});

form.addEventListener('submit', (event) => {
  event.preventDefault();

  for (const field of requiredTextFields) {
    if (!field.value.trim()) {
      field.setCustomValidity('Please enter your bakkie’s ' + field.name + '.');
      field.reportValidity();
      return;
    }
  }

  const details = new FormData(form);
  const value = (name) => details.get(name).trim();
  const lines = [
    'Hi ExtraCab,',
    '',
    'Could you let me know if you have a rear seat kit that fits my extended-cab bakkie?',
    '',
    `Vehicle: ${value('year')} ${value('make')} ${value('model')}`,
  ];

  if (value('cab')) lines.push(`Cab type or trim: ${value('cab')}`);
  if (value('notes')) lines.push(`Rear cab details: ${value('notes')}`);

  draft.value = lines.join('\n');
  const subject = encodeURIComponent('Rear seat kit fitment enquiry');
  const body = encodeURIComponent(lines.join('\r\n'));
  emailEnquiry.href = `mailto:alex@extracab.co.za?subject=${subject}&body=${body}`;
  result.hidden = false;
  status.textContent = '';
  draft.focus();
});

document.querySelector('#copy-enquiry').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    status.textContent = 'Enquiry copied.';
  } catch {
    draft.focus();
    draft.select();
    status.textContent = 'Draft selected. Use your device’s copy command.';
  }
});

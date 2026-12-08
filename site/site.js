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
      <p class="dialog-intro">Add your bakkie’s details to create a message you can copy and share.</p>
      <div class="field-row">
        <label>Make<input name="make" placeholder="e.g. Ford" required maxlength="60"></label>
        <label>Model<input name="model" placeholder="e.g. Ranger" required maxlength="60"></label>
      </div>
      <div class="field-row">
        <label>Model year<input name="year" placeholder="e.g. 2022" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required title="Enter a four-digit model year"></label>
        <label>Cab or trim <span>(optional)</span><input name="cab" placeholder="e.g. SuperCab" maxlength="90"></label>
      </div>
      <label>Rear cab details <span>(optional)</span><textarea name="notes" rows="2" maxlength="600" placeholder="Existing seats, storage or modifications"></textarea></label>
      <button class="button button-primary form-submit" type="submit">Create enquiry <span aria-hidden="true">→</span></button>
      <div id="enquiry-result" hidden>
        <label>Enquiry draft<textarea id="enquiry-draft" readonly rows="6"></textarea></label>
        <button class="button button-secondary" id="copy-enquiry" type="button">Copy enquiry</button>
      </div>
      <p id="copy-status" role="status"></p>
    </form>
  </dialog>
`);

const dialog = document.querySelector('#enquiry');
const form = document.querySelector('#enquiry-form');
const result = document.querySelector('#enquiry-result');
const draft = document.querySelector('#enquiry-draft');
const status = document.querySelector('#copy-status');

document.querySelectorAll('[data-enquiry]').forEach((button) => {
  button.addEventListener('click', () => openEnquiry());
});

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
    'I’d like to enquire about rear bench fitment for my extended-cab bakkie.',
    '',
    `Vehicle: ${value('year')} ${value('make')} ${value('model')}`,
  ];

  if (value('cab')) lines.push(`Cab or trim: ${value('cab')}`);
  if (value('notes')) lines.push(`Rear cab details: ${value('notes')}`);

  draft.value = lines.join('\n');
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

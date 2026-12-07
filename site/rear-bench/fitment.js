const vehicleDialog = document.querySelector('#vehicle-detail');
const vehicleTitle = document.querySelector('#vehicle-detail-title');
const vehiclePhoto = vehicleDialog.querySelector('img');
const vehicleCab = vehicleDialog.querySelector('.detail-cab');
let selectedVehicle;

document.querySelectorAll('.vehicle-card').forEach((card) => {
  card.addEventListener('click', () => {
    const { make, model, cab } = card.dataset;
    selectedVehicle = { make, model, cab };
    vehicleTitle.textContent = `${make} ${model}`;
    vehicleCab.textContent = cab;
    vehiclePhoto.src = card.querySelector('img').src;
    vehiclePhoto.alt = `Concept render of the ${make} ${model} ${cab}`;
    vehicleDialog.showModal();
  });
});

vehicleDialog.querySelector('.close').addEventListener('click', () => vehicleDialog.close());

document.querySelector('#vehicle-enquiry').addEventListener('click', () => {
  vehicleDialog.close();
  openEnquiry(selectedVehicle);
});

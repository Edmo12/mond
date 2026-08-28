const domains = [
  'Architecture et design', 'Arts, communication et médias', 'Commerce et management',
  'Droit et sciences politiques', 'Économie et finance', 'Éducation et pédagogie',
  'Hôtellerie et tourisme', 'Ingénierie et technologies', 'Langues et lettres',
  'Médecine et sciences de la santé', 'Sciences agricoles et environnement',
  'Sciences humaines et sociales', 'Sciences naturelles', 'Informatique et data science'
];

const countriesApiUrl = 'https://countriesnow.space/api/v0.1/countries/positions';
const universitiesApiUrl = 'https://api.openalex.org/institutions?filter=country_code:';
const googleSheetsApiUrl = '';
let countries = [];

const form = document.querySelector('#application-form');
const steps = [...document.querySelectorAll('.form-step')];
const indicators = [...document.querySelectorAll('.step')];
const progressBar = document.querySelector('#progress-bar');
const stepLabel = document.querySelector('#step-label');
const progressPercent = document.querySelector('#progress-percent');
const errorMessage = document.querySelector('#form-error');
const destination = form.elements.destination;
const university = form.elements.university;
const applicationsList = document.querySelector('#applications-list');
const applicationsCount = document.querySelector('#applications-count');
const storageKey = 'darleneApplications';
let currentStep = 1;

function populateSelect(select, values) {
  values.forEach((value) => select.add(new Option(value.label || value, value.value || value)));
}

populateSelect(form.elements.domain, domains);

async function loadCountries() {
  const response = await fetch(countriesApiUrl);
  if (!response.ok) throw new Error('Impossible de charger les pays.');
  const data = await response.json();
  countries = data.data.filter((country) => country.name && country.iso2).map((country) => ({
    value: country.name,
    label: country.name,
    code: country.iso2
  })).sort((first, second) => first.label.localeCompare(second.label, 'fr'));
  populateSelect(form.elements.nationality, countries);
  populateSelect(destination, countries);
}

function setSelectMessage(select, message, disabled = false) {
  select.replaceChildren(new Option(message, ''));
  select.disabled = disabled;
}

async function loadUniversities(country) {
  setSelectMessage(university, 'Chargement des universités...', true);
  try {
    const response = await fetch(`${universitiesApiUrl}${country.code.toLowerCase()}&per-page=200`);
    if (!response.ok) throw new Error('Erreur API');
    const data = await response.json();
    const universities = [...new Map(data.results.filter((item) => item.display_name)
      .map((item) => [item.display_name, item])).values()]
      .sort((first, second) => first.display_name.localeCompare(second.display_name));
    if (!universities.length) {
      setSelectMessage(university, 'Aucune université trouvée', true);
      return;
    }
    setSelectMessage(university, 'Sélectionnez une université');
    populateSelect(university, universities.map((item) => ({ value: item.display_name, label: item.display_name })));
  } catch (error) {
    setSelectMessage(university, 'Universités indisponibles', true);
    errorMessage.textContent = 'Les universités ne sont pas disponibles pour ce pays actuellement.';
  }
}

loadCountries().catch(() => {
  setSelectMessage(form.elements.nationality, 'Pays indisponibles', true);
  setSelectMessage(destination, 'Pays indisponibles', true);
  errorMessage.textContent = 'Impossible de charger les pays. Vérifiez votre connexion internet.';
});

function getApplications() {
  return JSON.parse(localStorage.getItem(storageKey) || '[]');
}

async function saveApplication() {
  const data = Object.fromEntries(new FormData(form).entries());
  const country = countries.find((item) => item.value === data.destination);
  const application = {
    ...data,
    reference: `DAR-${Date.now().toString().slice(-6)}`,
    submittedAt: new Date().toLocaleDateString('fr-FR'),
    nationality: form.elements.nationality.selectedOptions[0]?.textContent || data.nationality,
    destination: country?.label || data.destination
  };
  const applications = [application, ...getApplications()];
  localStorage.setItem(storageKey, JSON.stringify(applications));
  if (googleSheetsApiUrl) {
    await fetch(googleSheetsApiUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(application)
    });
  }
  return application;
}

function renderApplications() {
  const applications = getApplications();
  applicationsCount.textContent = `${applications.length} ${applications.length > 1 ? 'dossiers' : 'dossier'}`;
  if (!applications.length) {
    applicationsList.innerHTML = '<p class="empty-applications">Aucune candidature enregistrée pour le moment.</p>';
    return;
  }
  applicationsList.innerHTML = applications.map((application) => `
    <article class="application-row">
      <div class="application-person"><strong>${application.firstName} ${application.lastName}</strong><small>${application.email}</small></div>
      <div><span class="application-label">Projet</span><strong>${application.domain}</strong><small>${application.level} · ${application.intake}</small></div>
      <div><span class="application-label">Destination</span><strong>${application.destination}</strong><small>${application.university}</small></div>
      <div class="application-meta"><span>${application.reference}</span><small>${application.submittedAt}</small><button class="remove-application" type="button" data-reference="${application.reference}" aria-label="Supprimer la candidature ${application.reference}">Supprimer</button></div>
    </article>`).join('');
  applicationsList.querySelectorAll('.remove-application').forEach((button) => button.addEventListener('click', () => {
    const remaining = getApplications().filter((application) => application.reference !== button.dataset.reference);
    localStorage.setItem(storageKey, JSON.stringify(remaining));
    renderApplications();
  }));
}

renderApplications();

destination.addEventListener('change', () => {
  const country = countries.find((item) => item.value === destination.value);
  if (country) loadUniversities(country);
  else setSelectMessage(university, "Choisissez d'abord un pays", true);
});

function validateStep(stepNumber) {
  const fields = [...steps[stepNumber - 1].querySelectorAll('input, select, textarea')];
  const invalid = fields.find((field) => !field.checkValidity());
  if (invalid) {
    invalid.focus();
    errorMessage.textContent = 'Veuillez compléter les champs requis avant de continuer.';
    return false;
  }
  errorMessage.textContent = '';
  return true;
}

function showStep(stepNumber) {
  currentStep = stepNumber;
  steps.forEach((step, index) => step.classList.toggle('active', index + 1 === stepNumber));
  indicators.forEach((indicator, index) => {
    indicator.classList.toggle('active', index + 1 === stepNumber);
    indicator.classList.toggle('complete', index + 1 < stepNumber);
  });
  const percent = `${Math.round((stepNumber / steps.length) * 100)}%`;
  progressBar.style.width = percent;
  progressPercent.textContent = percent;
  stepLabel.textContent = `Étape ${stepNumber} sur ${steps.length}`;
  errorMessage.textContent = '';
}

document.querySelectorAll('[data-next]').forEach((button) => button.addEventListener('click', () => {
  if (validateStep(currentStep)) showStep(currentStep + 1);
}));
document.querySelectorAll('[data-back]').forEach((button) => button.addEventListener('click', () => showStep(currentStep - 1)));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!validateStep(3)) return;
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  let application;
  try {
    application = await saveApplication();
  } catch (error) {
    submitButton.disabled = false;
    errorMessage.textContent = 'La candidature est enregistrée localement, mais l’envoi vers Google Sheets a échoué.';
    return;
  }
  submitButton.disabled = false;
  const firstName = form.elements.firstName.value.trim();
  document.querySelector('#applicant-name').textContent = firstName;
  document.querySelector('#application-reference').textContent = application.reference;
  renderApplications();
  document.querySelector('#success-panel').hidden = false;
  document.body.classList.add('modal-open');
});

function closeSuccess() {
  document.querySelector('#success-panel').hidden = true;
  document.body.classList.remove('modal-open');
}
document.querySelector('#close-success').addEventListener('click', closeSuccess);
document.querySelector('#new-application').addEventListener('click', () => { form.reset(); setSelectMessage(university, "Choisissez d'abord un pays", true); closeSuccess(); showStep(1); });

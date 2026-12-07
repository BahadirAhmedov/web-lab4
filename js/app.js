import { fetchForecast } from './api.js';
import { loadState, saveState } from './storage.js';
import { createCityForm } from './city-form.js';
import { describeWeather } from './weather-codes.js';
import {
  renderForecast, renderSkeleton, renderError, renderLocating, renderSetup, renderTabs,
} from './render.js';

const CURRENT_LOCATION_ID = 'current';
const CURRENT_LOCATION_NAME = 'Текущее местоположение';
const MAX_CITIES = 10;

const elements = {
  view: document.getElementById('view'),
  tabs: document.getElementById('tabs'),
  refreshButton: document.getElementById('refresh-btn'),
  updatedAt: document.getElementById('updated-at'),
  dialog: document.getElementById('add-dialog'),
  dialogClose: document.getElementById('add-dialog-close'),
  dialogFormSlot: document.getElementById('add-dialog-form'),
};

const state = loadState() ?? { primary: null, cities: [], selectedId: null };

const entries = new Map();

let mode = state.primary ? 'ready' : 'locating';
let setupReason = '';
let lastUpdated = null;
let requestCounter = 0;

function getPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Ваш браузер не поддерживает геолокацию'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lon: position.coords.longitude }),
      (error) => {
        const messages = {
          [error.PERMISSION_DENIED]: 'Доступ к геопозиции запрещён',
          [error.POSITION_UNAVAILABLE]: 'Не удалось определить местоположение',
          [error.TIMEOUT]: 'Истекло время ожидания геопозиции',
        };
        reject(new Error(messages[error.code] ?? 'Не удалось определить местоположение'));
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000, ...options },
    );
  });
}

function makeCurrentLocation({ lat, lon }) {
  return { id: CURRENT_LOCATION_ID, kind: 'geo', name: CURRENT_LOCATION_NAME, lat, lon };
}

async function locateUser() {
  mode = 'locating';
  render();
  try {
    const coords = await getPosition();
    setPrimary(makeCurrentLocation(coords));
  } catch (error) {
    setupReason = error.message;
    mode = 'setup';
    render();
  }
}

async function refreshCurrentCoords() {
  if (state.primary?.kind !== 'geo') return;
  try {
    const coords = await getPosition({ timeout: 8000, maximumAge: 0 });
    state.primary = makeCurrentLocation(coords);
    saveState(state);
  } catch {}
}

function allLocations() {
  if (!state.primary) return [];
  return [state.primary, ...state.cities.map((city) => ({ ...city, removable: true }))];
}

function findLocation(id) {
  return allLocations().find((location) => location.id === id);
}

function setPrimary(location) {
  state.primary = location;
  state.selectedId = location.id;
  state.cities = state.cities.filter((city) => city.id !== location.id);
  saveState(state);
  mode = 'ready';
  render();
  loadWeather(location);
}

function addCity(city) {
  if (allLocations().some((location) => location.id === city.id)) {
    return 'Этот город уже есть в списке';
  }
  if (state.cities.length >= MAX_CITIES) {
    return `Можно добавить не более ${MAX_CITIES} городов`;
  }
  state.cities.push(city);
  state.selectedId = city.id;
  saveState(state);
  elements.dialog.close();
  render();
  loadWeather(city);
  return null;
}

function removeCity(id) {
  state.cities = state.cities.filter((city) => city.id !== id);
  entries.delete(id);
  if (state.selectedId === id) state.selectedId = state.primary.id;
  saveState(state);
  render();
}

function selectLocation(id) {
  if (!findLocation(id) || state.selectedId === id) return;
  state.selectedId = id;
  saveState(state);
  render();
}

async function loadWeather(location) {
  const requestId = ++requestCounter;
  const previous = entries.get(location.id);
  entries.set(location.id, { status: 'loading', data: previous?.data ?? null, error: null, requestId });
  render();

  try {
    const data = await fetchForecast(location);
    if (entries.get(location.id)?.requestId !== requestId) return;
    entries.set(location.id, { status: 'success', data, error: null, requestId });
    lastUpdated = new Date();
  } catch (error) {
    if (entries.get(location.id)?.requestId !== requestId) return;
    entries.set(location.id, { status: 'error', data: null, error: error.message, requestId });
  }
  render();
}

async function refreshAll() {
  if (mode !== 'ready' || isAnyLoading()) return;
  if (state.primary.kind === 'geo') {
    const entry = entries.get(CURRENT_LOCATION_ID);
    entries.set(CURRENT_LOCATION_ID, {
      status: 'loading', data: entry?.data ?? null, error: null, requestId: ++requestCounter,
    });
    render();
  }
  await refreshCurrentCoords();
  await Promise.all(allLocations().map((location) => loadWeather(location)));
}

function isAnyLoading() {
  return [...entries.values()].some((entry) => entry.status === 'loading');
}

const setupForm = createCityForm({
  submitLabel: 'Показать погоду',
  onSubmit: (city) => setPrimary(city),
});

const addForm = createCityForm({
  submitLabel: 'Добавить',
  onSubmit: (city) => addCity(city),
});
elements.dialogFormSlot.append(addForm.element);

function renderView() {
  const { view } = elements;

  if (mode === 'locating') {
    view.innerHTML = renderLocating();
    return;
  }
  if (mode === 'setup') {
    if (!view.querySelector('#setup-form')) {
      view.innerHTML = renderSetup(setupReason);
      view.querySelector('#setup-form').append(setupForm.element);
      setupForm.focus();
    }
    return;
  }

  const location = findLocation(state.selectedId) ?? state.primary;
  const entry = entries.get(location.id);

  if (!entry || (entry.status === 'loading' && !entry.data)) {
    view.innerHTML = renderSkeleton(location);
  } else if (entry.status === 'error') {
    view.innerHTML = renderError(location, entry.error);
  } else {
    view.innerHTML = renderForecast(location, entry.data, { refreshing: entry.status === 'loading' });
  }
}

function renderSky() {
  const entry = entries.get(state.selectedId);
  const current = mode === 'ready' ? entry?.data?.current : null;
  document.body.dataset.sky = current ? describeWeather(current.code, current.isDay).sky : 'default';
}

function renderHeader() {
  const loading = isAnyLoading();
  elements.refreshButton.disabled = mode !== 'ready' || loading;
  elements.refreshButton.classList.toggle('is-loading', loading);
  elements.updatedAt.textContent = lastUpdated
    ? `Обновлено в ${lastUpdated.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
    : '';
}

function render() {
  if (mode === 'ready') {
    elements.tabs.hidden = false;
    elements.tabs.innerHTML = renderTabs(allLocations(), state.selectedId, entries);
  } else {
    elements.tabs.hidden = true;
  }
  renderView();
  renderHeader();
  renderSky();
}

elements.refreshButton.addEventListener('click', refreshAll);

elements.tabs.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const { action, id } = target.dataset;
  if (action === 'select') selectLocation(id);
  if (action === 'remove') removeCity(id);
  if (action === 'add') {
    elements.dialog.showModal();
    addForm.focus();
  }
});

elements.view.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  if (target.dataset.action === 'retry') {
    const location = findLocation(state.selectedId);
    if (location) loadWeather(location);
  }
  if (target.dataset.action === 'locate') locateUser();
});

elements.dialogClose.addEventListener('click', () => elements.dialog.close());
elements.dialog.addEventListener('close', () => addForm.reset());
elements.dialog.addEventListener('click', (event) => {
  if (event.target === elements.dialog) elements.dialog.close();
});

if (state.primary) {
  if (!findLocation(state.selectedId)) state.selectedId = state.primary.id;
  render();
  allLocations().forEach((location) => loadWeather(location));
} else {
  locateUser();
}

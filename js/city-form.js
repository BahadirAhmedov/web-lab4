import { searchCities } from './api.js';
import { escapeHtml } from './utils.js';

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;
let formCounter = 0;

export function cityLabel(city) {
  return [city.name, city.region, city.country].filter(Boolean).join(', ');
}

function normalize(text) {
  return text.trim().toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ');
}

export function createCityForm({ submitLabel = 'Добавить', onSubmit }) {
  const template = document.getElementById('city-form-template');
  const form = template.content.firstElementChild.cloneNode(true);
  const label = form.querySelector('.city-form__label');
  const input = form.querySelector('.combobox__input');
  const list = form.querySelector('.combobox__list');
  const error = form.querySelector('.city-form__error');
  const submit = form.querySelector('.city-form__submit');

  const uid = `city-form-${++formCounter}`;
  input.id = `${uid}-input`;
  list.id = `${uid}-list`;
  error.id = `${uid}-error`;
  label.htmlFor = input.id;
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-describedby', error.id);
  submit.textContent = submitLabel;

  let suggestions = [];
  let activeIndex = -1;
  let selected = null;
  let debounceTimer = null;
  let searchController = null;

  function showError(message) {
    error.textContent = message;
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
  }

  function clearError() {
    error.textContent = '';
    input.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
  }

  function openList() {
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  function closeList() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    activeIndex = -1;
  }

  function renderMessage(text, modifier = '') {
    suggestions = [];
    list.innerHTML = `<li class="combobox__message ${modifier}" role="presentation">${escapeHtml(text)}</li>`;
    openList();
  }

  function renderSuggestions() {
    if (suggestions.length === 0) {
      renderMessage('Город не найден');
      return;
    }
    list.innerHTML = suggestions.map((city, i) => `
      <li class="combobox__option" role="option" id="${uid}-opt-${i}" data-index="${i}" aria-selected="false">
        <span class="combobox__name">${escapeHtml(city.name)}</span>
        <span class="combobox__meta">${escapeHtml([city.region, city.country].filter(Boolean).join(', '))}</span>
      </li>`).join('');
    activeIndex = -1;
    openList();
  }

  function setActive(index) {
    const options = list.querySelectorAll('.combobox__option');
    if (options.length === 0) return;
    activeIndex = (index + options.length) % options.length;
    options.forEach((option, i) => {
      const isActive = i === activeIndex;
      option.classList.toggle('is-active', isActive);
      option.setAttribute('aria-selected', String(isActive));
    });
    const active = options[activeIndex];
    input.setAttribute('aria-activedescendant', active.id);
    active.scrollIntoView({ block: 'nearest' });
  }

  function choose(index) {
    selected = suggestions[index];
    if (!selected) return;
    input.value = cityLabel(selected);
    clearError();
    closeList();
  }

  async function loadSuggestions(query) {
    searchController?.abort();
    searchController = new AbortController();
    const { signal } = searchController;

    renderMessage('Поиск…', 'is-loading');
    try {
      const results = await searchCities(query, { signal });
      if (signal.aborted) return;
      suggestions = results;
      renderSuggestions();
    } catch (err) {
      if (signal.aborted) return;
      renderMessage(err.message, 'is-error');
    }
  }

  async function resolveCity(query) {
    if (selected && cityLabel(selected) === query) return selected;

    const wanted = normalize(query);
    const byLabel = suggestions.find((city) => normalize(cityLabel(city)) === wanted);
    if (byLabel) return byLabel;

    const nameOnly = query.split(',')[0];
    const results = await searchCities(nameOnly);
    const wantedName = normalize(nameOnly);
    return results.find((city) => normalize(cityLabel(city)) === wanted)
      ?? results.find((city) => normalize(city.name) === wantedName)
      ?? null;
  }

  input.addEventListener('input', () => {
    selected = null;
    clearError();
    clearTimeout(debounceTimer);
    searchController?.abort();

    const query = input.value.trim();
    if (query.length < MIN_QUERY_LENGTH) {
      closeList();
      return;
    }
    debounceTimer = setTimeout(() => loadSuggestions(query), DEBOUNCE_MS);
  });

  input.addEventListener('keydown', (event) => {
    const hasOptions = !list.hidden && suggestions.length > 0;
    switch (event.key) {
      case 'ArrowDown':
        if (!hasOptions) return;
        event.preventDefault();
        setActive(activeIndex + 1);
        break;
      case 'ArrowUp':
        if (!hasOptions) return;
        event.preventDefault();
        setActive(activeIndex - 1);
        break;
      case 'Enter':
        if (hasOptions && activeIndex >= 0) {
          event.preventDefault();
          choose(activeIndex);
        }
        break;
      case 'Escape':
        if (!list.hidden) {
          event.preventDefault();
          event.stopPropagation();
          closeList();
        }
        break;
      default:
    }
  });

  input.addEventListener('focus', () => {
    if (!selected && suggestions.length > 0 && input.value.trim().length >= MIN_QUERY_LENGTH) {
      renderSuggestions();
    }
  });
  input.addEventListener('blur', closeList);

  list.addEventListener('pointerdown', (event) => event.preventDefault());
  list.addEventListener('click', (event) => {
    const option = event.target.closest('.combobox__option');
    if (option) choose(Number(option.dataset.index));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearTimeout(debounceTimer);
    closeList();

    const query = input.value.trim();
    if (!query) {
      showError('Введите название города');
      input.focus();
      return;
    }

    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    try {
      const city = await resolveCity(query);
      if (!city) {
        showError(`Город «${query}» не найден. Выберите вариант из выпадающего списка`);
        input.focus();
        return;
      }
      const result = await onSubmit(city);
      if (typeof result === 'string') {
        showError(result);
        input.focus();
        return;
      }
      reset();
    } catch (err) {
      showError(err.message || 'Не удалось проверить город. Попробуйте ещё раз');
    } finally {
      submit.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });

  function reset() {
    clearTimeout(debounceTimer);
    searchController?.abort();
    form.reset();
    suggestions = [];
    selected = null;
    list.innerHTML = '';
    closeList();
    clearError();
  }

  return {
    element: form,
    reset,
    focus: () => input.focus(),
  };
}

import { describeWeather } from './weather-codes.js';
import { uiIcon } from './icons.js';
import { escapeHtml, formatTemp, timeOf, dateOf } from './utils.js';

const fullDate = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' });

function dayLabel(date, index) {
  if (index === 0) return 'Сегодня';
  if (index === 1) return 'Завтра';
  const name = weekday.format(date);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function placeTitle(location) {
  const meta = [location.region, location.country].filter(Boolean).join(', ');
  return `
    <h2 class="current__place">${location.kind === 'geo' ? uiIcon('pin') : ''}${escapeHtml(location.name)}</h2>
    ${meta ? `<p class="current__meta">${escapeHtml(meta)}</p>` : ''}`;
}

function renderCurrent(location, { current, daily }) {
  const today = daily[0];
  const weather = describeWeather(current.code, current.isDay);
  const dateText = fullDate.format(dateOf(current.time));

  return `
    <section class="card current" aria-label="Погода сейчас">
      <div class="current__head">
        ${placeTitle(location)}
        <p class="current__date">${escapeHtml(dateText)}, ${timeOf(current.time)}</p>
      </div>
      <div class="current__main">
        <span class="current__icon" aria-hidden="true">${weather.icon}</span>
        <span class="current__temp">${formatTemp(current.temp)}</span>
      </div>
      <p class="current__desc">${weather.text}</p>
      <p class="current__range">
        Ощущается как ${formatTemp(current.feelsLike)} · Макс. ${formatTemp(today.max)} · Мин. ${formatTemp(today.min)}
      </p>
      <dl class="details">
        <div class="details__item"><dt>Влажность</dt><dd>${current.humidity}%</dd></div>
        <div class="details__item"><dt>Ветер</dt><dd>${current.wind.toFixed(1)} м/с</dd></div>
        <div class="details__item"><dt>Давление</dt><dd>${current.pressure} мм рт. ст.</dd></div>
        <div class="details__item"><dt>Осадки</dt><dd>${today.precipitation ?? 0}%</dd></div>
        <div class="details__item"><dt>Восход</dt><dd>${timeOf(today.sunrise)}</dd></div>
        <div class="details__item"><dt>Закат</dt><dd>${timeOf(today.sunset)}</dd></div>
      </dl>
    </section>`;
}

function renderHourly({ hourly }) {
  const items = hourly.map((hour, i) => {
    const weather = describeWeather(hour.code, hour.isDay);
    return `
      <li class="hourly__item">
        <span class="hourly__time">${i === 0 ? 'Сейчас' : timeOf(hour.time)}</span>
        <span class="hourly__icon" role="img" aria-label="${weather.text}">${weather.icon}</span>
        <span class="hourly__temp">${formatTemp(hour.temp)}</span>
      </li>`;
  }).join('');

  return `
    <section class="card hourly" aria-labelledby="hourly-title">
      <h3 class="card__title" id="hourly-title">Ближайшие 24 часа</h3>
      <ul class="hourly__list" tabindex="0" aria-label="Почасовой прогноз">${items}</ul>
    </section>`;
}

function renderDaily({ daily }) {
  const weekMin = Math.min(...daily.map((day) => day.min));
  const weekMax = Math.max(...daily.map((day) => day.max));
  const span = Math.max(weekMax - weekMin, 1);

  const rows = daily.map((day, i) => {
    const date = dateOf(day.date);
    const weather = describeWeather(day.code, true);
    const left = ((day.min - weekMin) / span) * 100;
    const width = Math.max(((day.max - day.min) / span) * 100, 4);
    return `
      <li class="daily__row">
        <div class="daily__day">
          <span class="daily__name">${dayLabel(date, i)}</span>
          <span class="daily__date">${shortDate.format(date)}</span>
        </div>
        <span class="daily__icon" role="img" aria-label="${weather.text}" title="${weather.text}">${weather.icon}</span>
        <span class="daily__precip" title="Вероятность осадков">${day.precipitation ? `${uiIcon('drop')}${day.precipitation}%` : ''}</span>
        <span class="daily__min">${formatTemp(day.min)}</span>
        <span class="daily__bar" aria-hidden="true">
          <span class="daily__bar-fill" style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%"></span>
        </span>
        <span class="daily__max">${formatTemp(day.max)}</span>
      </li>`;
  }).join('');

  return `
    <section class="card daily" aria-labelledby="daily-title">
      <h3 class="card__title" id="daily-title">Прогноз на ${daily.length} дней</h3>
      <ul class="daily__list">${rows}</ul>
    </section>`;
}

export function renderForecast(location, data, { refreshing = false } = {}) {
  return `
    ${refreshing ? '<div class="banner" role="status"><span class="spinner spinner--small"></span>Обновляем данные…</div>' : ''}
    <div class="forecast${refreshing ? ' is-refreshing' : ''}">
      ${renderCurrent(location, data)}
      ${renderHourly(data)}
      ${renderDaily(data)}
    </div>`;
}

export function renderSkeleton(location) {
  return `
    <div class="forecast" role="status" aria-label="Загрузка прогноза для ${escapeHtml(location.name)}">
      <section class="card current">
        <div class="current__head">${placeTitle(location)}</div>
        <div class="loading-row"><span class="spinner"></span>Загружаем прогноз погоды…</div>
        <div class="skeleton skeleton--temp"></div>
        <div class="skeleton skeleton--line"></div>
        <div class="skeleton skeleton--line skeleton--short"></div>
      </section>
      <section class="card hourly">
        <div class="skeleton skeleton--title"></div>
        <div class="skeleton skeleton--block"></div>
      </section>
      <section class="card daily">
        <div class="skeleton skeleton--title"></div>
        ${'<div class="skeleton skeleton--line"></div>'.repeat(7)}
      </section>
    </div>`;
}

export function renderError(location, message) {
  return `
    <section class="card state state--error" role="alert">
      <span class="state__icon">${uiIcon('alert')}</span>
      <h2 class="state__title">Не удалось загрузить прогноз</h2>
      <p class="state__text">${escapeHtml(location.name)}: ${escapeHtml(message)}</p>
      <button type="button" class="btn btn--primary" data-action="retry">Повторить попытку</button>
    </section>`;
}

export function renderLocating() {
  return `
    <section class="card state" role="status">
      <span class="spinner spinner--large"></span>
      <h2 class="state__title">Определяем ваше местоположение…</h2>
      <p class="state__text">Разрешите доступ к геопозиции в запросе браузера, чтобы увидеть прогноз для текущего местоположения.</p>
    </section>`;
}

export function renderSetup(reason) {
  return `
    <section class="card state state--setup">
      <span class="state__icon">${uiIcon('map')}</span>
      <h2 class="state__title">Укажите свой город</h2>
      <p class="state__text">${escapeHtml(reason)}. Введите город вручную, чтобы получить прогноз погоды.</p>
      <div class="state__form" id="setup-form"></div>
      <button type="button" class="btn btn--link" data-action="locate">${uiIcon('pin')} Попробовать определить местоположение снова</button>
    </section>`;
}

export function renderTabs(locations, selectedId, entries) {
  const tabs = locations.map((location) => {
    const entry = entries.get(location.id);
    const selected = location.id === selectedId;
    let status = '';
    if (entry?.status === 'loading') {
      status = '<span class="spinner spinner--tiny" aria-label="загрузка"></span>';
    } else if (entry?.status === 'error') {
      status = '<span class="tab__error" aria-label="ошибка">!</span>';
    } else if (entry?.data) {
      const { icon } = describeWeather(entry.data.current.code, entry.data.current.isDay);
      status = `<span class="tab__temp">${icon} ${formatTemp(entry.data.current.temp)}</span>`;
    }
    const pin = location.kind === 'geo' ? uiIcon('pin') : '';
    const remove = location.removable
      ? `<button type="button" class="tab__remove" data-action="remove" data-id="${escapeHtml(location.id)}"
           aria-label="Удалить город ${escapeHtml(location.name)}" title="Удалить">${uiIcon('close')}</button>`
      : '';

    return `
      <div class="tab${selected ? ' is-selected' : ''}">
        <button type="button" class="tab__main" role="tab" aria-selected="${selected}"
                data-action="select" data-id="${escapeHtml(location.id)}">
          ${pin}<span class="tab__name">${escapeHtml(location.name)}</span>
          ${status}
        </button>
        ${remove}
      </div>`;
  }).join('');

  return `
    <div class="tabs__list" role="tablist">${tabs}</div>
    <button type="button" class="tab-add" data-action="add">
      ${uiIcon('plus')} Добавить город
    </button>`;
}

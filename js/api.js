const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const REQUEST_TIMEOUT = 10000;
const HPA_TO_MMHG = 0.750062;

export class ApiError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ApiError';
  }
}

async function getJson(url, { signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      let reason = '';
      try {
        reason = (await response.json()).reason ?? '';
      } catch {}
      throw new ApiError(`Сервер вернул ошибку ${response.status}${reason ? `: ${reason}` : ''}`);
    }
    return await response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) throw new ApiError('Сервер не ответил вовремя. Попробуйте ещё раз');
    throw new ApiError('Не удалось подключиться к серверу. Проверьте интернет-соединение');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function fetchForecast({ lat, lon }) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,pressure_msl',
    hourly: 'temperature_2m,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset',
    timezone: 'auto',
    forecast_days: 7,
    wind_speed_unit: 'ms',
  });
  const data = await getJson(`${FORECAST_URL}?${params}`);

  const { current, hourly, daily } = data;
  if (!current || !hourly || !daily?.time?.length) {
    throw new ApiError('Сервер вернул неполные данные о погоде');
  }

  const currentHour = `${current.time.slice(0, 13)}:00`;
  const start = Math.max(0, hourly.time.findIndex((time) => time >= currentHour));
  const hours = hourly.time.slice(start, start + 24).map((time, i) => ({
    time,
    temp: hourly.temperature_2m[start + i],
    code: hourly.weather_code[start + i],
    isDay: hourly.is_day[start + i] === 1,
  }));

  return {
    timezone: data.timezone,
    current: {
      time: current.time,
      temp: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      wind: current.wind_speed_10m,
      pressure: Math.round(current.pressure_msl * HPA_TO_MMHG),
      code: current.weather_code,
      isDay: current.is_day === 1,
    },
    hourly: hours,
    daily: daily.time.map((date, i) => ({
      date,
      code: daily.weather_code[i],
      max: daily.temperature_2m_max[i],
      min: daily.temperature_2m_min[i],
      precipitation: daily.precipitation_probability_max[i],
      wind: daily.wind_speed_10m_max[i],
      sunrise: daily.sunrise[i],
      sunset: daily.sunset[i],
    })),
  };
}

export async function searchCities(query, { signal } = {}) {
  const params = new URLSearchParams({
    name: query,
    count: 10,
    language: 'ru',
    format: 'json',
  });
  const data = await getJson(`${GEOCODING_URL}?${params}`, { signal });

  return (data.results ?? [])
    .filter((place) => !place.feature_code || place.feature_code.startsWith('PPL'))
    .map((place) => ({
      id: `city-${place.id}`,
      kind: 'city',
      name: place.name,
      region: place.admin1 && place.admin1 !== place.name ? place.admin1 : '',
      country: place.country ?? '',
      lat: place.latitude,
      lon: place.longitude,
    }));
}

import { weatherIcon } from './icons.js';

const CODES = {
  0: { text: 'Ясно', icon: 'clear', sky: 'clear' },
  1: { text: 'Преимущественно ясно', icon: 'clear', sky: 'clear' },
  2: { text: 'Переменная облачность', icon: 'partly', sky: 'cloudy' },
  3: { text: 'Пасмурно', icon: 'cloudy', sky: 'cloudy' },
  45: { text: 'Туман', icon: 'fog', sky: 'fog' },
  48: { text: 'Изморозь и туман', icon: 'fog', sky: 'fog' },
  51: { text: 'Слабая морось', icon: 'drizzle', sky: 'rain' },
  53: { text: 'Морось', icon: 'drizzle', sky: 'rain' },
  55: { text: 'Сильная морось', icon: 'drizzle', sky: 'rain' },
  56: { text: 'Ледяная морось', icon: 'drizzle', sky: 'rain' },
  57: { text: 'Сильная ледяная морось', icon: 'drizzle', sky: 'rain' },
  61: { text: 'Небольшой дождь', icon: 'rain', sky: 'rain' },
  63: { text: 'Дождь', icon: 'rain', sky: 'rain' },
  65: { text: 'Сильный дождь', icon: 'rain', sky: 'rain' },
  66: { text: 'Ледяной дождь', icon: 'rain', sky: 'rain' },
  67: { text: 'Сильный ледяной дождь', icon: 'rain', sky: 'rain' },
  71: { text: 'Небольшой снег', icon: 'snow', sky: 'snow' },
  73: { text: 'Снег', icon: 'snow', sky: 'snow' },
  75: { text: 'Сильный снегопад', icon: 'snow', sky: 'snow' },
  77: { text: 'Снежная крупа', icon: 'snow', sky: 'snow' },
  80: { text: 'Небольшой ливень', icon: 'rain', sky: 'rain' },
  81: { text: 'Ливень', icon: 'rain', sky: 'rain' },
  82: { text: 'Сильный ливень', icon: 'rain', sky: 'rain' },
  85: { text: 'Снегопад', icon: 'snow', sky: 'snow' },
  86: { text: 'Сильный снегопад', icon: 'snow', sky: 'snow' },
  95: { text: 'Гроза', icon: 'storm', sky: 'storm' },
  96: { text: 'Гроза с градом', icon: 'storm', sky: 'storm' },
  99: { text: 'Гроза с сильным градом', icon: 'storm', sky: 'storm' },
};

const UNKNOWN = { text: 'Нет данных', icon: 'cloudy', sky: 'cloudy' };

const NIGHT_ICONS = {
  clear: 'clear-night',
  partly: 'partly-night',
};

export function describeWeather(code, isDay = true) {
  const info = CODES[code] ?? UNKNOWN;
  const iconName = isDay ? info.icon : (NIGHT_ICONS[info.icon] ?? info.icon);
  return {
    text: info.text,
    icon: weatherIcon(iconName),
    sky: isDay ? info.sky : 'night',
  };
}

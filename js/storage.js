const STORAGE_KEY = 'weather-app:v1';

function isLocation(value) {
  return Boolean(value)
    && typeof value.id === 'string'
    && typeof value.name === 'string'
    && Number.isFinite(value.lat)
    && Number.isFinite(value.lon);
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!isLocation(parsed.primary)) return null;

    return {
      primary: parsed.primary,
      cities: Array.isArray(parsed.cities) ? parsed.cities.filter(isLocation) : [],
      selectedId: typeof parsed.selectedId === 'string' ? parsed.selectedId : parsed.primary.id,
    };
  } catch {
    return null;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      primary: state.primary,
      cities: state.cities,
      selectedId: state.selectedId,
    }));
  } catch {}
}

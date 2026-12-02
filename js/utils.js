const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

export function formatTemp(value) {
  const rounded = Math.round(value);
  return `${rounded === 0 ? 0 : rounded}°`;
}

export function timeOf(isoLocal) {
  return isoLocal.slice(11, 16);
}

export function dateOf(isoLocal) {
  const [year, month, day] = isoLocal.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

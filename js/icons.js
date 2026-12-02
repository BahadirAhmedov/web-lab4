export function weatherIcon(name) {
  return `<img class="weather-icon" src="images/weather/${name}.svg" alt="" width="64" height="64">`;
}

export function uiIcon(name) {
  return `<span class="ui-icon ui-icon--${name}" aria-hidden="true"></span>`;
}

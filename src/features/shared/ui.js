export const $ = (id) => document.getElementById(id);

export const TYPE_LABELS = { pg: 'Pilihan ganda', isian: 'Isian' };

const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  upload: '<path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  download: '<path d="M12 4v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  more: '<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="2.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
};

export function createIcon(name, className = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', className);
  svg.innerHTML = ICONS[name] ?? '';
  return svg;
}

function hydrateIcons() {
  for (const el of document.querySelectorAll('[data-icon]')) {
    const name = el.dataset.icon;
    if (!ICONS[name] || el.querySelector(':scope > svg.icon')) continue;
    el.prepend(createIcon(name));
  }
}

hydrateIcons();

export const unique = (values) => [...new Set(values)].sort((a, b) => String(a).localeCompare(String(b), 'id'));

/** Rebuild a select from values, keeping the previous choice when it still exists. */
export function fillSelect(select, values, emptyLabel, label = String) {
  fillOptions(select, values, emptyLabel, (value) => value, (value) => label(value));
}

/** Same, for items that are objects (mapel, bab): valueOf/labelOf pick the id and the text. */
export function fillOptions(select, items, emptyLabel, valueOf, labelOf) {
  const previous = select.value;
  select.replaceChildren();

  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = emptyLabel;
  select.append(empty);

  for (const item of items) {
    const option = document.createElement('option');
    option.value = String(valueOf(item));
    option.textContent = labelOf(item);
    select.append(option);
  }

  if ([...select.options].some((option) => option.value === previous)) select.value = previous;
}

const parseDate = (iso) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const shortDate = (iso) => {
  const date = parseDate(iso);
  return date ? date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '';
};

export const longDate = (iso) => {
  const date = parseDate(iso);
  return date ? date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};

export function setStatus(message, tone = 'info', retry = null) {
  const status = $('status');
  status.replaceChildren();
  status.textContent = message;
  status.dataset.tone = tone;
  status.hidden = !message;
  if (!retry) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = 'Coba lagi';
  button.addEventListener('click', retry);
  status.append(button);
}

let toastTimer = 0;

export function showToast(message, action = null, tone = 'info') {
  const toast = $('toast');
  toast.replaceChildren();
  toast.dataset.tone = tone;

  const text = document.createElement('span');
  text.textContent = message;
  toast.append(text);

  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'link';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      toast.hidden = true;
      action.run();
    });
    toast.append(button);
  }

  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, action ? 6000 : 3500);
}

export function downloadText(fileName, text, mime = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;

  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

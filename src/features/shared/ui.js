export const TYPE_LABELS = { pg: 'Pilihan ganda', isian: 'Isian' };

export const unique = (values) => [...new Set(values)].sort((a, b) => String(a).localeCompare(String(b), 'id'));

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

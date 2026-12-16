export const feedback = $state({
  status: null,
  toast: null,
});

let toastTimer = 0;

export function setStatus(message, tone = 'info', retry = null) {
  feedback.status = message ? { message, tone, retry } : null;
}

export function showToast(message, action = null, tone = 'info') {
  clearTimeout(toastTimer);
  feedback.toast = { message, tone, action };
  toastTimer = setTimeout(
    () => {
      feedback.toast = null;
    },
    action ? 6000 : 3500
  );
}

export function hideToast() {
  clearTimeout(toastTimer);
  feedback.toast = null;
}

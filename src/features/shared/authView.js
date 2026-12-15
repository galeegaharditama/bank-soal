import { $, setStatus } from './ui.js';

const dialog = () => $('editor-dialog');

function setLoginError(message = '') {
  const box = $('login-error');
  if (!box) return;
  box.textContent = message;
  box.hidden = !message;
}

function loginButton() {
  return $('login-form')?.querySelector('button[type="submit"]');
}

export function showLoginView() {
  if (dialog()?.open) dialog().close();
  $('login-view').hidden = false;
  $('app-view').hidden = true;
  $('topbar-nav').hidden = true;
  $('sign-out').hidden = true;
  setLoginError();
  const submit = loginButton();
  if (submit) {
    submit.disabled = false;
    submit.textContent = 'Masuk';
  }
}

export function showAppView() {
  $('login-view').hidden = true;
  $('app-view').hidden = false;
  $('topbar-nav').hidden = false;
  $('sign-out').hidden = false;
}

/**
 * Wire the login form and sign-out once. Pages decide what "signed in" means
 * through onSignedIn; onSignedOut clears their own state.
 */
export function mountAuth({ auth, onSignedIn, onSignedOut }) {
  $('login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = loginButton();
    setLoginError();
    submit.disabled = true;
    submit.textContent = 'Masuk...';
    setStatus('');

    try {
      await auth.signIn($('login-email').value.trim(), $('login-password').value);
      await onSignedIn();
    } catch (error) {
      setLoginError(error.message);
    } finally {
      submit.disabled = false;
      submit.textContent = 'Masuk';
    }
  });

  $('sign-out').addEventListener('click', async () => {
    await auth.signOut();
    onSignedOut();
    showLoginView();
  });
}

(function () {
  'use strict';

  const byId = id => document.getElementById(id);
  const gate = byId('doctor-auth-gate');
  const login = byId('doctor-login-form');
  const register = byId('doctor-register-form');
  const switchView = byId('portal-switch');
  const resend = byId('doctor-resend');
  const logout = byId('doctor-logout');
  const remember = byId('remember-email');
  const emailKey = 'jointsense_doctor_email';

  async function request(path, body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(path, {
        credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
        ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body) })
      });
      const data = await response.json();
      if (!response.ok) {
        const error = new Error(data.error || 'Something went wrong. Please try again.');
        error.status = response.status;
        throw error;
      }
      return data;
    } catch (error) {
      if (error.status) throw error;
      throw new Error('Could not reach JointSense. Check your connection and try again.');
    } finally {
      clearTimeout(timeout);
    }
  }

  window.doctorSession = (async () => {
    try {
      if ((await request('/api/auth/me')).authenticated !== true) return false;
      gate.hidden = true;
      document.body.classList.remove('portal-locked');
      logout.hidden = false;
      return true;
    } catch {
      return false;
    }
  })();

  function message(target, text = '', kind = 'error') {
    target.dataset.kind = kind;
    target.textContent = text;
    if (text) target.scrollIntoView({ block: 'nearest' });
  }

  function busy(button, text) {
    const label = button.querySelector('span') || button;
    const original = label.textContent;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    label.textContent = text;
    return () => {
      label.textContent = original;
      button.removeAttribute('aria-busy');
      button.disabled = false;
    };
  }

  const status = byId('doctor-auth-message');
  function changeView(creating) {
    login.hidden = creating;
    register.hidden = !creating;
    gate.dataset.view = creating ? 'register' : 'login';
    byId('portal-heading').textContent = creating ? 'Create account' : 'Welcome back';
    byId('portal-description').textContent = creating ?
      'Register with your professional email.' : 'Sign in to your JointSense workspace.';
    byId('portal-switch-copy').textContent = creating ? 'Already have an account?' : 'New to JointSense?';
    switchView.textContent = creating ? 'Sign in' : 'Create an account';
    gate.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
    gate.querySelectorAll('.portal-eye').forEach(button => setVisible(button, false));
    message(status);
    byId('portal-heading').focus();
  }

  switchView.addEventListener('click', () => {
    if (register.hidden && !register.elements.email.value) {
      register.elements.email.value = login.elements.email.value;
    }
    changeView(register.hidden);
  });

  function setVisible(button, show) {
    const input = byId(button.getAttribute('aria-controls'));
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    button.querySelector('use').setAttribute('href', show ? '#p-eye-off' : '#p-eye');
  }
  gate.querySelectorAll('.portal-eye').forEach(button => {
    button.addEventListener('click', () => {
      setVisible(button, byId(button.getAttribute('aria-controls')).type === 'password');
    });
  });

  // Only remember the email, and only after a successful sign-in on this device.
  try {
    const email = localStorage.getItem(emailKey);
    if (email) {
      login.elements.email.value = email;
      remember.checked = true;
    }
  } catch { /* Storage may be disabled. */ }
  remember.addEventListener('change', () => {
    if (!remember.checked) {
      try { localStorage.removeItem(emailKey); } catch { /* Storage may be disabled. */ }
    }
  });

  let cooldownUntil = 0;
  let cooldownTimer;
  let submitting = false;
  function updateResend() {
    const seconds = Math.ceil((cooldownUntil - Date.now()) / 1000);
    if (!submitting) {
      resend.disabled = seconds > 0;
      resend.textContent = seconds > 0 ? 'Resend in ' + seconds + 's' : 'Resend verification';
    }
    if (seconds <= 0) clearInterval(cooldownTimer);
  }

  function validate(form, action) {
    for (const input of form.querySelectorAll('[required]')) {
      let error = '';
      if (input.name === 'email' && (!input.validity.valid || !input.value.split('@')[1]?.includes('.'))) {
        error = 'Enter a valid email address.';
      } else if (input.name === 'full_name' && !input.value.trim()) {
        error = 'Enter your full name.';
      } else if (input.name === 'password') {
        if (!input.value) error = action === 'resend' ?
          'Enter your registration password to resend the verification email.' : 'Enter your password.';
        else if (action !== 'login' && input.value.length < 12) error = 'Use at least 12 characters for your password.';
      }
      if (error) {
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        message(status, error);
        return false;
      }
    }
    return true;
  }

  async function submit(form, action) {
    if (submitting || !validate(form, action)) return;
    const details = Object.fromEntries(new FormData(form));
    const button = action === 'resend' ? resend : form.querySelector('[type="submit"]');
    const pending = { login: 'Signing in…', register: 'Creating account…', resend: 'Sending…' };
    submitting = true;
    message(status);
    const restore = busy(button, pending[action]);
    const controls = [...form.elements, switchView, byId('feedback-open')];
    controls.forEach(control => { control.disabled = true; });
    try {
      const data = await request('/api/auth/' + action, details);
      if (action === 'login') {
        try {
          if (remember.checked) localStorage.setItem(emailKey, details.email);
        } catch { /* Sign-in also works without local storage. */ }
        message(status, 'Signed in. Opening your workspace…', 'success');
        location.reload();
        return;
      }
      if (action === 'register') {
        form.reset();
        login.elements.email.value = details.email;
        login.elements.password.value = '';
        changeView(false);
      }
      cooldownUntil = Date.now() + 60000;
      message(status, data.message, 'success');
    } catch (error) {
      if (action === 'resend' && error.status === 429) cooldownUntil = Date.now() + 60000;
      message(status, error.message);
    } finally {
      submitting = false;
      controls.forEach(control => { control.disabled = false; });
      restore();
      clearInterval(cooldownTimer);
      if (cooldownUntil > Date.now()) cooldownTimer = setInterval(updateResend, 1000);
      updateResend();
    }
  }

  for (const form of [login, register]) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      submit(form, form === login ? 'login' : 'register');
    });
    form.addEventListener('input', event => {
      event.target.removeAttribute('aria-invalid');
      if (status.dataset.kind === 'error') message(status);
    });
  }
  resend.addEventListener('click', () => submit(login, 'resend'));

  window.doctorLogout = async function () {
    const restore = busy(logout, 'Signing out…');
    try {
      await request('/api/auth/logout', {});
      location.reload();
    } catch {
      restore();
      logout.textContent = 'Sign out failed. Retry';
    }
  };
  logout.addEventListener('click', window.doctorLogout);

  const dialog = byId('feedback-dialog');
  const ratingForm = byId('portal-rating');
  const send = ratingForm.querySelector('[type="submit"]');
  const feedbackStatus = byId('feedback-message');
  const done = byId('feedback-done');
  const close = byId('feedback-close');
  let nextRating = 0;
  byId('feedback-open').addEventListener('click', () => {
    if (ratingForm.hidden && Date.now() >= nextRating) {
      ratingForm.reset();
      ratingForm.hidden = false;
      done.hidden = true;
      send.disabled = true;
      message(feedbackStatus);
    }
    dialog.showModal();
  });
  for (const button of [close, done]) button.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog || close.disabled) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('cancel', event => {
    if (close.disabled) event.preventDefault();
  });
  ratingForm.addEventListener('change', () => {
    send.disabled = !ratingForm.elements.rating.value || !ratingForm.elements.topic.value;
    message(feedbackStatus);
  });
  ratingForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    const { rating, topic } = ratingForm.elements;
    const details = { rating: Number(rating.value), topic: topic.value };
    const restore = busy(send, 'Sending…');
    close.disabled = true;
    for (const fieldset of ratingForm.querySelectorAll('fieldset')) fieldset.disabled = true;
    message(feedbackStatus);
    try {
      await request('/api/portal-feedback', details);
      nextRating = Date.now() + 60000;
      ratingForm.hidden = true;
      done.hidden = false;
      message(feedbackStatus, 'Thanks for helping us improve JointSense.', 'success');
      done.focus();
    } catch (error) {
      message(feedbackStatus, error.message);
    } finally {
      for (const fieldset of ratingForm.querySelectorAll('fieldset')) fieldset.disabled = false;
      close.disabled = false;
      restore();
    }
  });

  const summary = byId('portal-summary');
  summary.addEventListener('toggle', async () => {
    const content = byId('portal-summary-content');
    content.textContent = '';
    if (!summary.open) return;
    content.textContent = 'Loading ratings…';
    try {
      const { ratings } = await request('/api/admin/portal-feedback');
      if (!summary.open) return;
      content.textContent = ratings.map(({ topic, average, total }) => {
        const name = ratingForm.querySelector('input[value="' + topic + '"] + span').textContent;
        return name + ' · ' + average + '/5 (' + total + ')';
      }).join('\n') || 'No ratings yet.';
    } catch (error) {
      if (summary.open) content.textContent = error.message;
    }
  });
})();

(function () {
  'use strict';

  const field = id => document.getElementById(id);
  const message = text => { field('doctor-auth-message').textContent = text; };

  window.doctorAuthTab = function (tab) {
    field('doctor-login-form').style.display = tab === 'login' ? 'grid' : 'none';
    field('doctor-register-form').style.display = tab === 'register' ? 'grid' : 'none';
    message('');
  };

  async function submit(form, action, details) {
    const buttons = form.querySelectorAll('button');
    buttons.forEach(button => { button.disabled = true; });
    message(action === 'login' ? 'Signing in…' : 'Requesting verification email…');
    try {
      const result = await fetch('/api/auth/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(details)
      });
      const data = await result.json();
      if (!result.ok) throw new Error(data.error || 'Please try again.');
      if (action === 'login') {
        location.reload();
        return;
      }
      if (action === 'register') {
        form.reset();
        field('doctor-email').value = details.email;
        field('doctor-password').value = '';
        window.doctorAuthTab('login');
      }
      message(data.message);
    } catch (error) {
      message(error.message || 'Please try again.');
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
  }

  window.doctorLogin = function (event) {
    event.preventDefault();
    const action = event.submitter?.id === 'doctor-resend' ? 'resend' : 'login';
    return submit(event.currentTarget, action, {
      email: field('doctor-email').value,
      password: field('doctor-password').value
    });
  };

  window.doctorRegister = function (event) {
    event.preventDefault();
    return submit(event.currentTarget, 'register', {
      full_name: field('doctor-name').value,
      email: field('doctor-new-email').value,
      password: field('doctor-new-password').value,
      clinic: field('doctor-clinic').value,
      registration_number: field('doctor-reg-number').value
    });
  };

  window.doctorLogout = async function () {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    location.reload();
  };

  document.addEventListener('DOMContentLoaded', async () => {
    let authenticated = false;
    try {
      const response = await fetch('/api/auth/me', { credentials: 'same-origin' });
      authenticated = response.ok && (await response.json()).authenticated === true;
    } catch {
      // Leave the sign-in form visible when the service is unavailable.
    }
    field('doctor-auth-gate').style.display = authenticated ? 'none' : 'flex';
    field('doctor-logout').style.display = authenticated ? 'block' : 'none';
  });
})();

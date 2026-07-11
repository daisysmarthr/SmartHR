// Form submission: client validation, fetch POST, inline status. Server re-validates everything.
for (const form of document.querySelectorAll('form.form')) {
  form.querySelector('[name=startedAt]').value = Date.now();
  const status = form.querySelector('.form__status');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    form.querySelectorAll('.field--error').forEach((f) => f.classList.remove('field--error'));

    if (!form.checkValidity()) {
      for (const el of form.querySelectorAll(':invalid')) el.closest('.field')?.classList.add('field--error');
      form.querySelector(':invalid')?.focus();
      return;
    }
    const file = form.querySelector('input[type=file]')?.files[0];
    if (file) {
      const okExt = /\.(pdf|doc|docx)$/i.test(file.name);
      const okSize = file.size <= 5 * 1024 * 1024;
      if (!okExt || !okSize) {
        const input = form.querySelector('input[type=file]');
        status.textContent = okExt ? input.dataset.errSize : input.dataset.errType;
        input.closest('.field').classList.add('field--error');
        return;
      }
    }

    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = form.dataset.sending;
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form) });
      const json = await res.json();
      if (json.ok) {
        form.replaceWith(Object.assign(document.createElement('p'), { className: 'form__done', textContent: form.dataset.success }));
      } else {
        status.textContent = form.dataset.failure;
      }
    } catch {
      status.textContent = form.dataset.failure;
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  });
}

// Forms: clear-buttons, validation, dropzone with progress + retry. Server re-validates everything.
const CLEAR_LABEL = document.documentElement.lang && {
  ko: '입력 내용 지우기', ja: '入力内容をクリア', it: 'Cancella campo',
}[document.documentElement.lang] || 'Clear field';

const fmtSize = (b) => (b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`);

for (const form of document.querySelectorAll('form.form')) {
  form.querySelector('[name=startedAt]').value = Date.now();
  const status = form.querySelector('.form__status');
  const fileInput = form.querySelector('input[type=file]');
  const dropzone = form.querySelector('.dropzone');

  // "X" clear button on every text-like input and textarea
  for (const el of form.querySelectorAll('input:not([type=file]):not([type=checkbox]):not([type=hidden]):not(.hp), textarea')) {
    const wrap = document.createElement('div');
    wrap.className = 'clearable';
    el.before(wrap);
    wrap.append(el);
    const btn = Object.assign(document.createElement('button'), {
      type: 'button', className: 'clearable__btn', ariaLabel: CLEAR_LABEL, innerHTML: '&#10005;',
    });
    wrap.append(btn);
    const sync = () => { wrap.classList.toggle('has-value', el.value !== ''); };
    el.addEventListener('input', sync);
    btn.addEventListener('click', () => { el.value = ''; sync(); el.focus(); });
    sync();
  }

  // Dropzone: drag feedback (border + glow + copy shift), file chip with type/size, remove
  if (dropzone && fileInput) {
    const chip = dropzone.querySelector('.dropzone__file');
    const showFile = () => {
      const f = fileInput.files[0];
      dropzone.classList.toggle('has-file', !!f);
      chip.hidden = !f;
      if (f) {
        chip.innerHTML = `<span class="dropzone__ext">${(f.name.split('.').pop() || '').toUpperCase()}</span>
          <span class="dropzone__name">${f.name.replace(/[<>&]/g, '')}</span>
          <span class="dropzone__size">${fmtSize(f.size)}</span>
          <button type="button" class="dropzone__remove" aria-label="${fileInput.dataset.remove}">&#10005;</button>`;
        chip.querySelector('.dropzone__remove').addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          fileInput.value = '';
          dropzone.querySelector('.dropzone__preview')?.remove();
          showFile();
        });
      }
    };
    const preview = async () => {
      const f = fileInput.files[0];
      if (!f || !/\.pdf$/i.test(f.name) || f.size > 5 * 1024 * 1024) return;
      try {
        const pdfjs = await import('/js/vendor/pdf.min.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = '/js/vendor/pdf.worker.min.mjs';
        const doc = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
        const page = await doc.getPage(1);
        const vp = page.getViewport({ scale: 1 });
        const scale = 220 / vp.width;
        const v2 = page.getViewport({ scale: scale * (devicePixelRatio || 1) });
        const cv = document.createElement('canvas');
        cv.width = v2.width; cv.height = v2.height;
        cv.className = 'dropzone__preview';
        cv.style.width = '220px';
        await page.render({ canvasContext: cv.getContext('2d'), viewport: v2 }).promise;
        if (fileInput.files[0] === f) { dropzone.querySelector('.dropzone__preview')?.remove(); chip.after(cv); }
        doc.destroy();
      } catch { /* preview is best-effort; the chip already confirms the file */ }
    };
    const clearPreview = () => dropzone.querySelector('.dropzone__preview')?.remove();
    fileInput.addEventListener('change', () => { clearPreview(); showFile(); preview(); });
    for (const ev of ['dragenter', 'dragover']) dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('is-drag'); });
    for (const ev of ['dragleave', 'drop']) dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove('is-drag'); });
    dropzone.addEventListener('drop', (e) => {
      if (e.dataTransfer.files.length) { fileInput.files = e.dataTransfer.files; fileInput.dispatchEvent(new Event('change')); }
    });
  }

  // Upload with real progress; XHR because fetch has no upload progress
  const send = () => new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', form.action);
    let bar = null;
    if (fileInput?.files[0] && dropzone) {
      dropzone.classList.add('is-uploading');
      bar = Object.assign(document.createElement('div'), { className: 'dropzone__progress' });
      bar.innerHTML = `<div class="dropzone__progress-fill"></div><span class="dropzone__progress-pct">0%</span>`;
      dropzone.append(bar);
      xhr.upload.addEventListener('progress', (e) => {
        if (!e.lengthComputable) return;
        const pct = Math.round((e.loaded / e.total) * 100);
        bar.querySelector('.dropzone__progress-fill').style.width = pct + '%';
        bar.querySelector('.dropzone__progress-pct').textContent = pct + '%';
      });
    }
    const done = (ok) => { dropzone?.classList.remove('is-uploading'); bar?.remove(); resolve(ok); };
    xhr.addEventListener('load', () => {
      try { done(JSON.parse(xhr.responseText).ok === true); } catch { done(false); }
    });
    xhr.addEventListener('error', () => done(false));
    xhr.send(new FormData(form));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    form.querySelectorAll('.field--error').forEach((f) => f.classList.remove('field--error'));

    if (!form.checkValidity()) {
      for (const el of form.querySelectorAll(':invalid')) el.closest('.field')?.classList.add('field--error');
      const consent = form.querySelector('[name=consent]:invalid');
      if (consent) status.textContent = consent.dataset.err;
      form.querySelector(':invalid')?.focus();
      return;
    }
    const file = fileInput?.files[0];
    if (file) {
      const okExt = /\.(pdf|doc|docx)$/i.test(file.name);
      const okSize = file.size <= 5 * 1024 * 1024;
      if (!okExt || !okSize) {
        status.textContent = okExt ? fileInput.dataset.errSize : fileInput.dataset.errType;
        fileInput.closest('.field').classList.add('field--error');
        return;
      }
    }

    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = fileInput?.files[0] ? (fileInput.dataset.uploading || form.dataset.sending) : form.dataset.sending;

    const ok = await send();
    btn.disabled = false;
    btn.textContent = label;
    if (ok) {
      form.replaceWith(Object.assign(document.createElement('p'), { className: 'form__done', textContent: form.dataset.success }));
    } else if (fileInput?.files[0]) {
      // inline retry: file stays attached, one tap resubmits
      status.innerHTML = '';
      status.append(
        (fileInput.dataset.failed || form.dataset.failure) + ' ',
        Object.assign(document.createElement('button'), {
          type: 'button', className: 'link-btn', textContent: fileInput.dataset.retry || 'Retry',
          onclick: () => form.requestSubmit(),
        })
      );
    } else {
      status.textContent = form.dataset.failure;
    }
  });
}

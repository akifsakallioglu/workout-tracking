// Ayarlar: yedek alma, tarih aralığını dışa aktarma, yedeği geri yükleme ve kalıcı depolama.
import {
  activeSession,
  backupFileName,
  buildBackup,
  buildRangeExport,
  dateRangeError,
  formatDateTime,
  parseBackup,
  rangeFileName,
} from '../logic.js';
import {
  isStoragePersisted,
  loadProgram,
  loadSessions,
  loadSettings,
  requestPersistentStorage,
  restoreBackup,
  saveSettings,
} from '../store.js';
import { appHeader, errorReason, escapeHtml, icon } from '../ui.js';

export async function renderSettings(container) {
  const state = {
    settings: await loadSettings(),
    sessionCount: (await loadSessions()).length,
    persisted: await isStoragePersisted(),
    backupMessage: '',
    range: { from: '', to: '', field: null, message: '', failed: false }, // tarih aralığı formu
    pending: null, // denetlenmiş, onay bekleyen yedek
    restoreMessage: '',
    restoreFailed: false,
    storageMessage: '',
    busy: false,
  };
  const canShare = typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [new File(['{}'], 'yedek.json', { type: 'application/json' })] });

  function render() {
    const { lastBackupAt } = state.settings;
    container.innerHTML = `
      ${appHeader('#/ayarlar')}
      <header class="page-head">
        <h1>Ayarlar</h1>
      </header>

      <section class="card settings-section" aria-labelledby="backup-title">
        <h2 id="backup-title" class="card-title">${icon('download')}Yedek</h2>
        <p id="last-backup">Son yedek: ${lastBackupAt ? formatDateTime(lastBackupAt) : 'henüz yedek alınmadı'}</p>
        <p class="muted">Verileriniz yalnızca bu cihazda duruyor. Yedek dosyasını telefonunuzda ya da Drive gibi başka bir yerde saklayın; telefon değişirse ya da tarayıcı verileri silinirse buradan geri yüklersiniz.</p>
        <div class="actions">
          <button type="button" class="button primary" data-action="download"${state.busy ? ' disabled' : ''}>Yedeği indir</button>
          ${canShare ? `<button type="button" class="button secondary" data-action="share"${state.busy ? ' disabled' : ''}>Paylaş…</button>` : ''}
        </div>
        <p id="backup-message" class="status-message" role="status">${escapeHtml(state.backupMessage)}</p>
      </section>

      <section class="card settings-section" aria-labelledby="range-title">
        <h2 id="range-title" class="card-title">${icon('calendar')}Tarih aralığını dışa aktar</h2>
        <p class="muted">Seçtiğiniz iki tarih arasındaki (o günler dahil) bitmiş antrenmanlar JSON dosyası olarak iner. Bu dosya yedeğin yerine geçmez ve geri yüklenemez.</p>
        <div class="date-fields">
          ${dateField('from', 'Başlangıç tarihi')}
          ${dateField('to', 'Bitiş tarihi')}
        </div>
        <div class="actions">
          <button type="button" class="button secondary" data-action="range-download"${state.busy ? ' disabled' : ''}>Aralığı indir</button>
          ${canShare ? `<button type="button" class="button secondary" data-action="range-share" aria-label="Tarih aralığını paylaş"${state.busy ? ' disabled' : ''}>Paylaş…</button>` : ''}
        </div>
        <p id="range-message" class="${state.range.failed ? 'message' : 'status-message'}" role="${state.range.failed ? 'alert' : 'status'}">${escapeHtml(state.range.message)}</p>
      </section>

      <section class="card settings-section" aria-labelledby="restore-title">
        <h2 id="restore-title" class="card-title">${icon('restore')}Yedeği geri yükle</h2>
        <p class="muted">Yedek dosyası seçin. Dosya önce denetlenir; onaylarsanız bu cihazdaki program ve antrenmanlar yedektekilerle değiştirilir.</p>
        <label class="file-field">
          <span>Yedek dosyası</span>
          <input id="restore-file" type="file" accept=".json,application/json"${state.busy ? ' disabled' : ''}>
        </label>
        ${state.pending ? restoreSummaryHtml() : ''}
        <p id="restore-message" class="${state.restoreFailed ? 'message' : 'status-message'}" role="${state.restoreFailed ? 'alert' : 'status'}">${escapeHtml(state.restoreMessage)}</p>
      </section>

      <section class="card settings-section" aria-labelledby="storage-title">
        <h2 id="storage-title" class="card-title">${icon('database')}Kalıcı depolama</h2>
        <p id="storage-status">${storageText()}</p>
        ${state.persisted === false ? `<div class="actions"><button type="button" class="button secondary" data-action="persist">Kalıcı depolama iste</button></div>` : ''}
        <p id="storage-message" class="status-message" role="status">${escapeHtml(state.storageMessage)}</p>
      </section>`;
  }

  // max: yıl dört haneli kalır (tarihler metin olarak karşılaştırılır). Tarih ileride olabilir.
  function dateField(name, label) {
    return `
      <div class="field">
        <label for="range-${name}">${label}</label>
        <input id="range-${name}" name="${name}" type="date" max="9999-12-31" value="${escapeHtml(state.range[name])}"${state.range.field === name ? ' aria-invalid="true"' : ''}${state.busy ? ' disabled' : ''}>
      </div>`;
  }

  function restoreSummaryHtml() {
    const { backup } = state.pending;
    const active = activeSession(backup.sessions);
    return `
      <div id="restore-summary" class="restore-summary">
        <p>Yedek tarihi: ${formatDateTime(backup.exportedAt)} · ${backup.sessions.length} antrenman${active ? ` (devam eden: ${escapeHtml(active.dayName)})` : ''}.</p>
        <p>Bu cihazdaki ${state.sessionCount} antrenman ve program, yedektekilerle değiştirilecek. Bu işlem geri alınamaz.</p>
        <div class="actions">
          <button type="button" class="button danger" data-action="restore"${state.busy ? ' disabled' : ''}>Geri yükle</button>
          <button type="button" class="button secondary" data-action="cancel-restore"${state.busy ? ' disabled' : ''}>Vazgeç</button>
        </div>
      </div>`;
  }

  function storageText() {
    if (state.persisted === null) return 'Bu tarayıcı kalıcı depolamayı desteklemiyor.';
    return state.persisted
      ? 'Kalıcı depolama: açık. Tarayıcı, yer açmak için verilerinizi kendiliğinden silmez.'
      : 'Kalıcı depolama: kapalı. Tarayıcı, cihazda yer azalırsa verileri silebilir.';
  }

  // Tarayıcı indirmenin ya da paylaşılan dosyanın gerçekten kaydedildiğini bildirmez: mesaj bunu
  // denetlemeyi söyler. Son yedek tarihi indirme ya da paylaşım başlayınca yazılır; ekranda ancak
  // yazıldıktan sonra görünür.
  async function exportBackup(share) {
    state.busy = true;
    render();
    let started = '';
    try {
      const [program, sessions] = await Promise.all([loadProgram(), loadSessions()]);
      const now = new Date();
      const text = JSON.stringify(buildBackup(program, sessions, now.toISOString()), null, 2);
      const file = new File([text], backupFileName(now), { type: 'application/json' });
      const summary = `${file.name} (${sessions.length} antrenman)`;
      if (share) {
        try {
          await navigator.share({ files: [file], title: 'Antrenman yedeği' });
        } catch (error) {
          if (error.name !== 'AbortError') { // AbortError: kullanıcı paylaşmaktan vazgeçti
            console.warn('Yedek paylaşılamadı', error);
            state.backupMessage = 'Yedek paylaşılamadı. "Yedeği indir" ile deneyin.';
          }
          return;
        }
        started = `Yedek paylaşıldı: ${summary}. Dosyanın seçtiğiniz yere kaydedildiğini denetleyin.`;
      } else {
        download(file);
        started = `İndirme başlatıldı: ${summary}. Dosyanın kaydedildiğini denetleyin.`;
      }
      const settings = { ...state.settings, lastBackupAt: now.toISOString() };
      await saveSettings(settings);
      state.settings = settings;
      state.backupMessage = started;
    } catch (error) {
      console.warn('Yedek alınamadı', error);
      state.backupMessage = started
        ? `${started} Son yedek tarihi kaydedilemedi. ${errorReason(error)}`
        : `Yedek alınamadı. ${errorReason(error)}`;
    } finally {
      state.busy = false;
      render();
    }
  }

  // Seçilen tarih aralığının dosyası. Yedek değildir: son yedek tarihi ve hatırlatma değişmez.
  async function exportRange(share) {
    const { range } = state;
    const problem = dateRangeError(range.from, range.to);
    Object.assign(range, { message: problem?.error ?? '', failed: Boolean(problem), field: problem?.field ?? null });
    if (problem) {
      render();
      container.querySelector(`#range-${problem.field}`).focus();
      return;
    }
    state.busy = true;
    render();
    try {
      const data = buildRangeExport(await loadSessions(), range.from, range.to, new Date().toISOString());
      if (!data.sessions.length) {
        range.message = 'Bu tarih aralığında bitmiş antrenman yok. Dosya oluşturulmadı.';
        range.failed = true;
        return;
      }
      const name = rangeFileName(range.from, range.to);
      const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });
      const summary = `${name} (${data.sessions.length} antrenman)`;
      if (share) {
        await navigator.share({ files: [file], title: 'Antrenman verileri' });
        range.message = `Dosya paylaşıldı: ${summary}. Seçtiğiniz yere kaydedildiğini denetleyin.`;
      } else {
        download(file);
        range.message = `İndirme başlatıldı: ${summary}. Dosyanın kaydedildiğini denetleyin.`;
      }
    } catch (error) {
      if (error.name === 'AbortError') return; // kullanıcı paylaşmaktan vazgeçti
      console.warn('Tarih aralığı dışa aktarılamadı', error);
      range.message = share ? 'Dosya paylaşılamadı. "Aralığı indir" ile deneyin.' : `Dosya oluşturulamadı. ${errorReason(error)}`;
      range.failed = true;
    } finally {
      state.busy = false;
      render();
    }
  }

  async function readBackup(input) {
    const [file] = input.files;
    state.pending = null;
    state.restoreMessage = '';
    state.restoreFailed = false;
    if (!file) {
      render();
      return;
    }
    let text;
    try {
      text = await file.text();
    } catch (readError) {
      console.warn('Yedek dosyası okunamadı', readError);
      state.restoreMessage = 'Dosya okunamadı. Hiçbir şey değiştirilmedi.';
      state.restoreFailed = true;
      render();
      return;
    }
    const { backup, error } = parseBackup(text);
    if (error) {
      state.restoreMessage = `${error} Hiçbir şey değiştirilmedi.`;
      state.restoreFailed = true;
    } else {
      state.pending = { backup };
    }
    render();
  }

  async function restore() {
    const { backup } = state.pending;
    state.busy = true;
    render();
    try {
      await restoreBackup(backup.program, backup.sessions);
      state.pending = null;
      state.sessionCount = backup.sessions.length;
      state.restoreMessage = `Yedek geri yüklendi: ${backup.sessions.length} antrenman.`;
      state.restoreFailed = false;
    } catch (error) {
      console.warn('Yedek geri yüklenemedi', error);
      state.restoreMessage = `Yedek geri yüklenemedi; hiçbir şey değiştirilmedi. ${errorReason(error)}`;
      state.restoreFailed = true;
    } finally {
      state.busy = false;
      render();
    }
  }

  async function persist() {
    state.persisted = await requestPersistentStorage();
    state.storageMessage = state.persisted
      ? ''
      : 'Tarayıcı isteği şimdilik kabul etmedi. Uygulamayı ana ekrana ekleyip düzenli kullandıkça tarayıcılar genellikle kabul eder.';
    render();
  }

  container.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (!action || state.busy) return;
    if (action === 'download') exportBackup(false);
    else if (action === 'share') exportBackup(true);
    else if (action === 'range-download') exportRange(false);
    else if (action === 'range-share') exportRange(true);
    else if (action === 'restore') restore();
    else if (action === 'cancel-restore') {
      state.pending = null;
      state.restoreMessage = '';
      render();
    } else if (action === 'persist') persist();
  });

  container.addEventListener('change', (event) => {
    if (event.target.id === 'restore-file') readBackup(event.target);
  });

  // Tarih kutuları: değerler ekran yeniden çizilince durur. Kullanıcı değiştirmeye başlayınca mesaj ve
  // hata işareti kalkar; ekran çizilmez, açık tarih seçici kapanmasın.
  container.addEventListener('input', (event) => {
    const { target } = event;
    if (target.id !== 'range-from' && target.id !== 'range-to') return;
    Object.assign(state.range, { [target.name]: target.value, field: null, message: '', failed: false });
    container.querySelector('#range-message').textContent = '';
    container.querySelector('.date-fields [aria-invalid]')?.removeAttribute('aria-invalid');
  });

  render();
  return {};
}

function download(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

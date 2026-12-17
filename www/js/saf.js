/* SAF folder picker + default Documents + save + share/open hooks */
const Saf = (() => {
  let folderHistory = [];
  let activeFolder = null;
  let lastSavedPath = null;
  let lastSavedUri = null;

  try { folderHistory = JSON.parse(localStorage.getItem('pdf_saf_history')) || []; } catch (e) {}
  try { activeFolder = JSON.parse(localStorage.getItem('pdf_saf_active')) || null; } catch (e) {}

  function defaultDocumentsFolder() {
    return {
      uri: '__DEFAULT_DOCUMENTS__',
      path: '/storage/emulated/0/Documents',
      count: 0,
      lastUsed: 'Default'
    };
  }

  function ensureDefault() {
    if (!activeFolder) {
      // 首次启动：默认使用 Documents
      const hasDefault = folderHistory.find(f => f.uri === '__DEFAULT_DOCUMENTS__');
      if (!hasDefault) {
        folderHistory.unshift(defaultDocumentsFolder());
      }
      activeFolder = folderHistory.find(f => f.uri === '__DEFAULT_DOCUMENTS__') || defaultDocumentsFolder();
    }
  }

  function syncFolderUI() {
    const text = activeFolder ? activeFolder.path : 'Not selected';
    document.querySelectorAll('[data-path-display]').forEach(el => el.textContent = text);
    localStorage.setItem('pdf_saf_active', JSON.stringify(activeFolder));
    localStorage.setItem('pdf_saf_history', JSON.stringify(folderHistory));
  }

  function openModal() { renderHistory(); document.getElementById('pathModal').classList.add('show'); }
  function closeModal() { document.getElementById('pathModal').classList.remove('show'); }

  function triggerPickDir() {
    if (window.NativeSAF && window.NativeSAF.pickDirectory) window.NativeSAF.pickDirectory();
    else alert('Folder picker unavailable');
  }

  window.onNativeDirPicked = function (treeUri, readablePath) {
    const now = new Date();
    const timeStr = `${now.getMonth()+1}/${now.getDate()} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const idx = folderHistory.findIndex(i => i.uri === treeUri);
    let item;
    if (idx !== -1) {
      item = folderHistory.splice(idx, 1)[0];
      item.path = readablePath;
      item.lastUsed = `Selected: ${timeStr}`;
    } else {
      item = { uri: treeUri, path: readablePath, count: 0, lastUsed: `Authorized: ${timeStr}` };
    }
    folderHistory.unshift(item);
    activeFolder = item;
    syncFolderUI();
    renderHistory();
    closeModal();
  };

  function selectFolder(idx) { activeFolder = folderHistory[idx]; syncFolderUI(); closeModal(); }

  function deleteFolder(e, idx) {
    e.stopPropagation();
    const removed = folderHistory.splice(idx, 1)[0];
    if (activeFolder && activeFolder.uri === removed.uri) {
      activeFolder = folderHistory.find(f => f.uri === '__DEFAULT_DOCUMENTS__') || folderHistory[0] || null;
    }
    syncFolderUI();
    renderHistory();
  }

  function renderHistory() {
    const listEl = document.getElementById('pathHistoryList');
    if (!listEl) return;
    listEl.innerHTML = '';
    if (folderHistory.length === 0) {
      listEl.innerHTML = '<div class="hint-text" style="padding:16px 0;">No folders yet</div>';
      return;
    }
    folderHistory.forEach((item, idx) => {
      const selected = activeFolder && activeFolder.uri === item.uri;
      const div = document.createElement('div');
      div.className = 'history-item' + (selected ? ' selected' : '');
      div.onclick = () => selectFolder(idx);
      div.innerHTML = `
        <div class="history-item-info">
          <div class="history-item-name">📁 ${item.path}</div>
          <div class="history-item-sub">${item.lastUsed} · saved ${item.count || 0}x</div>
        </div>
        <button class="history-del" type="button">✕</button>
      `;
      div.querySelector('.history-del').addEventListener('click', (e) => deleteFolder(e, idx));
      listEl.appendChild(div);
    });
  }

  async function saveFile(fileName, mimeType, base64Data) {
    if (window.NativeSAF && window.NativeSAF.writeFileToTree) {
      const uri = activeFolder ? activeFolder.uri : '__DEFAULT_DOCUMENTS__';
      const res = window.NativeSAF.writeFileToTree(uri, fileName, mimeType, base64Data);
      if (typeof res === 'string' && res.startsWith('OK:')) {
        const savedPath = res.substring(3);
        lastSavedPath = savedPath;
        lastSavedUri = uri;
        const now = new Date();
        const timeStr = `${now.getMonth()+1}/${now.getDate()} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
        const i = folderHistory.findIndex(f => f.uri === uri);
        if (i !== -1) {
          folderHistory[i].count = (folderHistory[i].count || 0) + 1;
          folderHistory[i].lastUsed = `Saved: ${timeStr}`;
          activeFolder = folderHistory[i];
          syncFolderUI();
        }
        return { ok: true, displayPath: savedPath };
      }
      throw new Error(typeof res === 'string' ? res.substring(4) : 'Native write error');
    }
    return { ok: false, displayPath: fileName };
  }

  function getLastSaved() { return { path: lastSavedPath, uri: lastSavedUri }; }

  function init() {
    ensureDefault();
    document.querySelectorAll('.path-bar').forEach(el => el.addEventListener('click', openModal));
    const modal = document.getElementById('pathModal');
    if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    document.querySelectorAll('[data-action="pick-dir"]').forEach(el => el.addEventListener('click', triggerPickDir));
    document.querySelectorAll('[data-action="close-path-modal"]').forEach(el => el.addEventListener('click', closeModal));
    syncFolderUI();
  }

  return { init, saveFile, getLastSaved, openModal, closeModal };
})();
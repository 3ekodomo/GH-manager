(() => {
  'use strict';

  /* ============================================================
     State & Persistence
     ============================================================ */
  const STORAGE = {
    token: 'ghToken',
    repo: 'ghRepo',
    folder: 'ghFolder',
    theme: 'ghTheme',
    history: 'ghHistory',
    branch: 'ghBranch',
    pagesUrl: 'ghPagesUrl',
    profiles: 'ghProfiles',
    prefs: 'ghPrefs'
  };

  const VIEW_META = {
    upload: { title: 'Upload', subtitle: 'Stage, optimize, and commit files to GitHub' },
    manage: { title: 'Repository', subtitle: 'Browse, preview, edit, and organize repository files' },
    history: { title: 'History', subtitle: 'Search past uploads and copy shareable links' },
    settings: { title: 'Settings', subtitle: 'Connection, repository profiles, backups, and shortcuts' }
  };

  const CODE_EXT_RE = /\.(md|markdown|txt|json|yml|yaml|xml|svg|html|htm|css|scss|js|mjs|cjs|ts|tsx|jsx|py|sh|toml|ini|csv|env|gitignore|sql|go|rs)$/i;
  const IMG_EXT_RE = /\.(jpe?g|png|gif|webp|avif|svg|bmp|ico)$/i;
  const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv)$/i;
  const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|flac|aac)$/i;

  const state = {
    view: 'upload',
    token: localStorage.getItem(STORAGE.token) || '',
    repo: localStorage.getItem(STORAGE.repo) || '',
    folder: localStorage.getItem(STORAGE.folder) || '',
    branch: localStorage.getItem(STORAGE.branch) || 'main',
    pagesUrl: localStorage.getItem(STORAGE.pagesUrl) || '',
    theme: localStorage.getItem(STORAGE.theme) || 'light',
    history: safeJsonParse(localStorage.getItem(STORAGE.history), []),
    profiles: safeJsonParse(localStorage.getItem(STORAGE.profiles), []),
    prefs: {
      compressionEnabled: false,
      compressionFormat: 'image/jpeg',
      compressionQuality: 82,
      maxWidth: 0,
      conflictMode: 'overwrite',
      filenameRule: 'underscore',
      commitMessage: 'Upload {filename}',
      filenamePrefix: '',
      autoCopyLink: false,
      repoLayout: 'list',
      historyLayout: 'grid',
      ...safeJsonParse(localStorage.getItem(STORAGE.prefs), {})
    },
    branches: [],
    knownFolders: new Set(),
    queue: [],
    isUploading: false,
    repoPath: '',
    repoFiles: [],
    repoFilter: 'all',
    repoSearch: '',
    repoSort: 'name-asc',
    selectedPaths: new Set(),
    inspectorFile: null,
    inspectorTab: 'details',
    svgSourceMode: false,
    replaceTargetFile: null,
    repoTreeCache: { key: '', items: [] },
    historyFilter: 'all',
    historySearch: '',
    editorMode: null,
    deferredInstallPrompt: null
  };

  /* ============================================================
     DOM References
     ============================================================ */
  const $ = (id) => document.getElementById(id);

  const DOM = {
    themeMeta: $('theme-meta'),
    topbarTitle: $('topbar-title'),
    topbarSubtitle: $('topbar-subtitle'),
    setupBanner: $('setup-banner'),
    setupBannerBtn: $('setup-banner-btn'),
    profileSwitcher: $('profile-switcher'),
    sidebarRepoSummary: $('sidebar-repo-summary'),
    sidebarConfigureBtn: $('sidebar-configure-btn'),
    branchSelector: $('branch-selector'),
    refreshBranchesBtn: $('refresh-branches-btn'),
    installBtn: $('install-app-btn'),
    mobileThemeBtn: $('mobile-theme-btn'),
    openDataBtn: $('open-data-btn'),
    cmdPaletteBtn: $('cmd-palette-btn'),
    shortcutsBtn: $('shortcuts-btn'),
    offlineBanner: $('offline-banner'),
    toastContainer: $('toast-container'),

    // Upload
    dropzone: $('dropzone'),
    fileInput: $('file-input'),
    browseBtn: $('browse-btn'),
    pasteBtn: $('paste-btn'),
    addUrlBtn: $('add-url-btn'),
    queueList: $('queue-list'),
    queueEmpty: $('queue-empty'),
    queueSummary: $('queue-summary'),
    clearQueueBtn: $('clear-queue-btn'),
    folderInput: $('gh-folder'),
    knownFoldersList: $('known-folders-list'),
    commitMsgInput: $('commit-message'),
    conflictMode: $('conflict-mode'),
    filenameRule: $('filename-rule'),
    filenamePrefix: $('filename-prefix'),
    autoCopyLink: $('auto-copy-link'),
    compCb: $('enable-compression'),
    compOpts: $('compression-options'),
    compFormat: $('compression-format'),
    maxWidth: $('max-width'),
    compQuality: $('compression-quality'),
    qualVal: $('quality-val'),
    uploadProgressWrap: $('upload-progress-wrap'),
    uploadProgressLabel: $('upload-progress-label'),
    uploadProgressPct: $('upload-progress-pct'),
    uploadProgressFill: $('upload-progress-fill'),
    uploadBtn: $('upload-btn'),
    uploadBtnLabel: $('upload-btn-label'),

    // Repo
    repoBreadcrumbs: $('repo-breadcrumbs'),
    repoUpBtn: $('repo-up-btn'),
    newFolderBtn: $('new-folder-btn'),
    newFileBtn: $('new-file-btn'),
    refreshDirBtn: $('refresh-dir-btn'),
    repoSearch: $('repo-search'),
    repoSort: $('sort-files'),
    selectAllCb: $('select-all-cb'),
    repoCountMeta: $('repo-count-meta'),
    managerStatus: $('manager-status'),
    repoLoading: $('repo-loading'),
    repoEmpty: $('repo-empty'),
    repoFileList: $('repo-file-list'),
    repoDropOverlay: $('repo-drop-overlay'),
    repoDropTarget: $('repo-drop-target'),
    repoWorkspace: document.querySelector('.repo-workspace'),
    inspector: $('file-inspector'),
    inspectorName: $('inspector-name'),
    inspectorBody: $('inspector-body'),
    closeInspectorBtn: $('close-inspector-btn'),
    bulkBar: $('bulk-action-bar'),
    bulkCount: $('bulk-count'),
    bulkCopyLinksBtn: $('bulk-copy-links-btn'),
    bulkCopyMdBtn: $('bulk-copy-md-btn'),
    bulkMoveBtn: $('bulk-move-btn'),
    bulkDeleteBtn: $('bulk-delete-btn'),
    bulkClearBtn: $('bulk-clear-btn'),

    // History
    statTotalCount: $('stat-total-count'),
    statTotalSize: $('stat-total-size'),
    statLatest: $('stat-latest'),
    historySearch: $('history-search'),
    historyList: $('history-list'),
    historyEmpty: $('history-empty'),
    clearHistoryBtn: $('clear-history-btn'),
    exportHistoryMdBtn: $('export-history-md-btn'),
    exportHistoryCsvBtn: $('export-history-csv-btn'),
    historyGotoUploadBtn: $('history-goto-upload-btn'),

    // Settings
    tokenInput: $('gh-token'),
    toggleTokenBtn: $('toggle-token-btn'),
    repoInput: $('gh-repo'),
    pagesUrlInput: $('gh-pages-url'),
    saveSettingsBtn: $('save-settings-btn'),
    testConnBtn: $('test-connection-btn'),
    connectionResult: $('connection-result'),
    saveProfileBtn: $('save-profile-btn'),
    profilesList: $('profiles-list'),
    exportFileBtn: $('export-file-btn'),
    importFileBtn: $('import-file-btn'),
    importFileInput: $('import-file-input'),
    settingsOpenDataBtn: $('settings-open-data-btn'),

    // Modals & Command Palette
    dialogModal: $('dialog-modal'),
    dialogTitle: $('dialog-title'),
    dialogBody: $('dialog-body'),
    dialogFooter: $('dialog-footer'),
    dialogCloseBtn: $('dialog-close-btn'),
    previewModal: $('preview-modal'),
    previewModalTitle: $('preview-modal-title'),
    previewModalBody: $('preview-modal-body'),
    previewCloseBtn: $('preview-close-btn'),
    editorModal: $('editor-modal'),
    editorModalTitle: $('editor-modal-title'),
    editorPath: $('editor-path'),
    editorContent: $('editor-content'),
    editorCommitMsg: $('editor-commit-msg'),
    editorSaveBtn: $('editor-save-btn'),
    editorCancelBtn: $('editor-cancel-btn'),
    editorCloseBtn: $('editor-close-btn'),
    cmdPaletteModal: $('cmd-palette-modal'),
    cmdSearchInput: $('cmd-search-input'),
    cmdRefreshBtn: $('cmd-refresh-btn'),
    cmdCloseBtn: $('cmd-close-btn'),
    cmdStatus: $('cmd-status'),
    cmdResults: $('cmd-results'),
    replaceFileInput: $('replace-file-input'),
    dataModal: $('data-modal'),
    dataTextarea: $('data-textarea'),
    dataCloseBtn: $('data-close-btn'),
    copyDataBtn: $('copy-data-btn'),
    importDataBtn: $('import-data-btn')
  };

  /* ============================================================
     Utilities
     ============================================================ */
  function safeJsonParse(str, fallback) {
    if (!str) return fallback;
    try {
      return JSON.parse(str);
    } catch {
      return fallback;
    }
  }

  function escapeHTML(str) {
    if (str == null) return '';
    return String(str).replace(/[&<>'"]/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[ch]));
  }

  function formatBytes(bytes, decimals = 1) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(n) / Math.log(k)));
    const val = n / Math.pow(k, i);
    return `${val.toFixed(i === 0 ? 0 : Math.max(0, decimals))} ${sizes[i]}`;
  }

  function encodeRepoPath(p) {
    return (p || '')
      .replace(/^\/+|\/+$/g, '')
      .split('/')
      .filter(Boolean)
      .map(encodeURIComponent)
      .join('/');
  }

  function normalizeFolder(p) {
    return (p || '').trim().replace(/^\/+|\/+$/g, '').replace(/\/{2,}/g, '/');
  }

  function getFileKind(name, mime = '') {
    if (mime.startsWith('image/') || IMG_EXT_RE.test(name)) return 'image';
    if (mime.startsWith('video/') || VIDEO_EXT_RE.test(name)) return 'video';
    if (mime.startsWith('audio/') || AUDIO_EXT_RE.test(name)) return 'audio';
    if (mime.startsWith('text/') || CODE_EXT_RE.test(name)) return 'code';
    return 'other';
  }

  function getExtension(name) {
    const parts = (name || '').split('.');
    return parts.length > 1 ? parts.pop().toUpperCase().slice(0, 4) : 'FILE';
  }

  function getCdnUrl(rawUrl) {
    if (!rawUrl) return '';
    return rawUrl.replace(
      /raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\//,
      'cdn.jsdelivr.net/gh/$1/$2@$3/'
    );
  }

  function getRawUrlFromAny(url) {
    if (!url) return '';
    return url.replace(
      /cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^@/]+)@([^/]+)\//,
      'raw.githubusercontent.com/$1/$2/$3/'
    );
  }

  function openExternalRaw(url) {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function attachVideoRawClick(videoEl, rawUrl) {
    if (!videoEl || !rawUrl) return;
    videoEl.title = 'Click video frame to open raw URL in new tab';
    videoEl.style.cursor = 'pointer';
    videoEl.addEventListener('click', (e) => {
      const rect = videoEl.getBoundingClientRect();
      // Leave bottom ~44px free for native playback controls / scrubber
      if (rect.height > 80 && e.clientY - rect.top > rect.height - 44) return;
      e.preventDefault();
      openExternalRaw(rawUrl);
    });
  }

  function renderRawImagePreview(srcUrl, rawUrl, alt, maxHeight = '') {
    const style = maxHeight ? ` style="max-height:${maxHeight};"` : '';
    return `<a class="preview-raw-link" href="${escapeHTML(rawUrl)}" target="_blank" rel="noopener noreferrer" title="Click to open raw image in new tab"><img src="${escapeHTML(srcUrl)}" alt="${escapeHTML(alt)}"${style}></a>`;
  }

  function renderRawVideoPreview(srcUrl, rawUrl, maxHeight = '') {
    const style = maxHeight ? ` style="width:100%;max-height:${maxHeight};"` : '';
    return `
      <div class="preview-video-wrap">
        <div class="preview-stage"><video controls src="${escapeHTML(srcUrl)}"${style}></video></div>
        <div class="preview-open-bar">
          <span>Click video frame or link for raw file</span>
          <a href="${escapeHTML(rawUrl)}" target="_blank" rel="noopener noreferrer">Open raw video ↗</a>
        </div>
      </div>
    `;
  }

  function buildFileLinks(filePath, downloadUrl) {
    const cleanPath = normalizeFolder(filePath);
    const encoded = encodeRepoPath(cleanPath);
    const repo = state.repo.trim();
    const branch = state.branch || 'main';

    const rawUrl = downloadUrl || (repo ? `https://raw.githubusercontent.com/${repo}/${branch}/${encoded}` : '');
    const cdnUrl = getCdnUrl(rawUrl);
    const githubUrl = repo ? `https://github.com/${repo}/blob/${branch}/${encoded}` : '';
    const pagesBase = state.pagesUrl.trim().replace(/\/+$/, '');
    const pagesUrl = pagesBase ? `${pagesBase}/${encoded}` : '';
    const kind = getFileKind(cleanPath);
    const name = cleanPath.split('/').pop() || cleanPath;

    const primaryUrl = pagesUrl || cdnUrl || rawUrl;
    const markdown = kind === 'image' ? `![${name}](${primaryUrl})` : `[${name}](${primaryUrl})`;
    const html = kind === 'image'
      ? `<img src="${primaryUrl}" alt="${escapeHTML(name)}" />`
      : kind === 'video'
        ? `<video controls src="${primaryUrl}"></video>`
        : kind === 'audio'
          ? `<audio controls src="${primaryUrl}"></audio>`
          : `<a href="${primaryUrl}">${escapeHTML(name)}</a>`;

    return { rawUrl, cdnUrl, githubUrl, pagesUrl, markdown, html, primaryUrl };
  }

  function applyFilenameRule(name) {
    const rule = state.prefs.filenameRule;
    const prefix = (state.prefs.filenamePrefix || '').trim();
    const trimmed = (name || 'file').trim();
    let result = trimmed;
    if (rule !== 'keep') {
      const dotIdx = trimmed.lastIndexOf('.');
      const base = dotIdx > 0 ? trimmed.slice(0, dotIdx) : trimmed;
      const ext = dotIdx > 0 ? trimmed.slice(dotIdx) : '';

      if (rule === 'lower-underscore') {
        result = `${base.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9._-]/g, '_')}${ext.toLowerCase()}`;
      } else if (rule === 'timestamp') {
        const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
        result = `${ts}_${base.replace(/\s+/g, '_')}${ext}`;
      } else {
        result = `${base.replace(/\s+/g, '_')}${ext}`;
      }
    }
    return prefix && !result.startsWith(prefix) ? `${prefix}${result}` : result;
  }

  function fileToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const idx = result.indexOf(',');
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const binary = atob((b64 || '').replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function savePrefs() {
    localStorage.setItem(STORAGE.prefs, JSON.stringify(state.prefs));
  }

  function saveHistory() {
    localStorage.setItem(STORAGE.history, JSON.stringify(state.history));
  }

  function saveProfiles() {
    localStorage.setItem(STORAGE.profiles, JSON.stringify(state.profiles));
  }

  async function copyText(text, label = 'Copied') {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} to clipboard`, 'success');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        toast(`${label} to clipboard`, 'success');
      } catch {
        toast('Could not access clipboard', 'error');
      }
      ta.remove();
    }
  }

  /* ============================================================
     Toasts & In-App Dialogs (Replaces alert/confirm/prompt)
     ============================================================ */
  function toast(message, type = 'info', duration = 3200) {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    const tag = type === 'success' ? 'Done' : type === 'error' ? 'Error' : 'Info';
    el.innerHTML = `<span class="toast-tag">${tag}</span><span>${escapeHTML(message)}</span>`;
    DOM.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'opacity 160ms ease, transform 160ms ease';
      setTimeout(() => el.remove(), 180);
    }, duration);
  }

  let dialogResolver = null;

  function closeDialog(result = null) {
    DOM.dialogModal.hidden = true;
    DOM.dialogBody.innerHTML = '';
    DOM.dialogFooter.innerHTML = '';
    if (dialogResolver) {
      const res = dialogResolver;
      dialogResolver = null;
      res(result);
    }
  }

  function showConfirm({ title, message, confirmLabel = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      dialogResolver = resolve;
      DOM.dialogTitle.textContent = title;
      DOM.dialogBody.innerHTML = `<p style="margin:0;color:var(--text-secondary);">${escapeHTML(message)}</p>`;
      DOM.dialogFooter.innerHTML = `
        <button type="button" class="btn btn-secondary" data-dlg="cancel">Cancel</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-dlg="ok">${escapeHTML(confirmLabel)}</button>
      `;
      DOM.dialogFooter.querySelector('[data-dlg="cancel"]').onclick = () => closeDialog(false);
      DOM.dialogFooter.querySelector('[data-dlg="ok"]').onclick = () => closeDialog(true);
      DOM.dialogModal.hidden = false;
      DOM.dialogFooter.querySelector('[data-dlg="ok"]').focus();
    });
  }

  function showPrompt({ title, label, placeholder = '', value = '', confirmLabel = 'Save', hint = '' }) {
    return new Promise((resolve) => {
      dialogResolver = resolve;
      DOM.dialogTitle.textContent = title;
      DOM.dialogBody.innerHTML = `
        <div class="form-group" style="margin-bottom:0;">
          <label class="field-label" for="dlg-input">${escapeHTML(label)}</label>
          <input id="dlg-input" type="text" class="input mono" placeholder="${escapeHTML(placeholder)}" value="${escapeHTML(value)}">
          ${hint ? `<span class="field-hint">${escapeHTML(hint)}</span>` : ''}
        </div>
      `;
      DOM.dialogFooter.innerHTML = `
        <button type="button" class="btn btn-secondary" data-dlg="cancel">Cancel</button>
        <button type="button" class="btn btn-primary" data-dlg="ok">${escapeHTML(confirmLabel)}</button>
      `;
      const input = $('dlg-input');
      const submit = () => closeDialog(input.value.trim());
      DOM.dialogFooter.querySelector('[data-dlg="cancel"]').onclick = () => closeDialog(null);
      DOM.dialogFooter.querySelector('[data-dlg="ok"]').onclick = submit;
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submit();
        }
      });
      DOM.dialogModal.hidden = false;
      setTimeout(() => {
        input.focus();
        input.select();
      }, 20);
    });
  }

  function showInfoModal(title, htmlContent) {
    return new Promise((resolve) => {
      dialogResolver = resolve;
      DOM.dialogTitle.textContent = title;
      DOM.dialogBody.innerHTML = htmlContent;
      DOM.dialogFooter.innerHTML = `<button type="button" class="btn btn-primary" data-dlg="ok">Close</button>`;
      DOM.dialogFooter.querySelector('[data-dlg="ok"]').onclick = () => closeDialog(true);
      DOM.dialogModal.hidden = false;
    });
  }

  /* ============================================================
     GitHub API Helper
     ============================================================ */
  async function ghRequest(endpoint, options = {}) {
    if (!state.token || !state.repo) {
      throw new Error('Configure your GitHub token and repository in Settings first.');
    }
    const url = endpoint.startsWith('http')
      ? endpoint
      : `https://api.github.com${endpoint}`;

    const headers = {
      Authorization: `Bearer ${state.token}`,
      Accept: 'application/vnd.github+json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    };

    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
      let msg = `GitHub API error (${res.status})`;
      try {
        const errData = await res.json();
        if (errData && errData.message) msg = errData.message;
      } catch {
        // ignore JSON parse failure
      }
      if (res.status === 401) msg = 'Invalid or expired GitHub token (401).';
      if (res.status === 403 && msg.toLowerCase().includes('rate limit')) {
        msg = 'GitHub API rate limit reached. Try again shortly.';
      }
      if (res.status === 404) msg = `Not found (404): verify repo "${state.repo}" and path.`;
      const error = new Error(msg);
      error.status = res.status;
      throw error;
    }

    if (res.status === 204) return null;
    return res.json();
  }

  /* ============================================================
     Theme & Navigation
     ============================================================ */
  function applyTheme(theme) {
    state.theme = ['light', 'dark', 'black'].includes(theme) ? theme : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem(STORAGE.theme, state.theme);
    DOM.themeMeta.content = state.theme === 'dark' ? '#0d1117' : state.theme === 'black' ? '#000000' : '#f8fafc';
    document.querySelectorAll('.theme-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeChoice === state.theme);
    });
  }

  function switchView(view) {
    if (!VIEW_META[view]) return;
    state.view = view;
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    document.querySelectorAll('[data-view]').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === view));
    DOM.topbarTitle.textContent = VIEW_META[view].title;
    DOM.topbarSubtitle.textContent = VIEW_META[view].subtitle;

    if (view === 'manage' && state.token && state.repo && state.repoFiles.length === 0) {
      loadRepoFiles();
    }
    if (view === 'history') {
      renderHistory();
    }
    if (view === 'settings') {
      renderProfiles();
    }
    updateBulkBar();
    updateSetupBanner();
  }

  function updateSetupBanner() {
    const missing = !state.token.trim() || !state.repo.trim();
    DOM.setupBanner.hidden = !missing || state.view === 'settings';
    DOM.sidebarRepoSummary.textContent = state.repo.trim()
      ? (state.token.trim() ? state.repo.trim() : `${state.repo.trim()} · token missing`)
      : 'Not connected';
  }

  /* ============================================================
     Branches & Repository Profiles
     ============================================================ */
  async function loadBranches(silent = true) {
    if (!state.token || !state.repo) return;
    try {
      const branches = await ghRequest(`/repos/${state.repo}/branches?per_page=100`);
      if (!Array.isArray(branches) || branches.length === 0) return;
      state.branches = branches.map((b) => b.name);
      if (!state.branches.includes(state.branch)) {
        state.branch = state.branches.includes('main') ? 'main' : state.branches[0];
        localStorage.setItem(STORAGE.branch, state.branch);
      }
      renderBranchSelector();
      if (!silent) toast(`Loaded ${state.branches.length} branches`, 'success');
    } catch (err) {
      if (!silent) toast(err.message, 'error');
    }
  }

  function renderBranchSelector() {
    const list = state.branches.length > 0 ? state.branches : [state.branch || 'main'];
    if (!list.includes(state.branch)) list.unshift(state.branch);
    DOM.branchSelector.innerHTML = list
      .map((b) => `<option value="${escapeHTML(b)}" ${b === state.branch ? 'selected' : ''}>${escapeHTML(b)}</option>`)
      .join('');
  }

  function renderProfileSwitcher() {
    const opts = [`<option value="">Active: ${escapeHTML(state.repo || 'Not set')}</option>`];
    state.profiles.forEach((p, idx) => {
      const label = p.label || p.repo;
      const selected = p.repo === state.repo && (p.branch || 'main') === state.branch && (p.folder || '') === state.folder;
      opts.push(`<option value="${idx}" ${selected ? 'selected' : ''}>${escapeHTML(label)}</option>`);
    });
    DOM.profileSwitcher.innerHTML = opts.join('');
  }

  function renderProfiles() {
    renderProfileSwitcher();
    if (state.profiles.length === 0) {
      DOM.profilesList.innerHTML = '<p class="meta-line" style="margin:0;">No saved profiles yet. Configure a repo and click "Save Current".</p>';
      return;
    }
    DOM.profilesList.innerHTML = '';
    state.profiles.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'profile-item';
      row.innerHTML = `
        <div class="profile-info">
          <div class="profile-repo">${escapeHTML(p.label || p.repo)}</div>
          <div class="profile-sub">${escapeHTML(p.repo)} · ${escapeHTML(p.branch || 'main')}${p.folder ? ` · /${escapeHTML(p.folder)}` : ''}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-secondary btn-sm" data-use="${idx}">Use</button>
          <button type="button" class="btn btn-danger-ghost btn-sm" data-del="${idx}">Remove</button>
        </div>
      `;
      row.querySelector('[data-use]').onclick = () => applyProfile(idx);
      row.querySelector('[data-del]').onclick = () => {
        state.profiles.splice(idx, 1);
        saveProfiles();
        renderProfiles();
        toast('Profile removed', 'info');
      };
      DOM.profilesList.appendChild(row);
    });
  }

  function applyProfile(idx) {
    const p = state.profiles[idx];
    if (!p) return;
    state.repo = p.repo || '';
    state.branch = p.branch || 'main';
    state.folder = p.folder || '';
    state.pagesUrl = p.pagesUrl || '';
    if (p.token) state.token = p.token;

    localStorage.setItem(STORAGE.repo, state.repo);
    localStorage.setItem(STORAGE.branch, state.branch);
    localStorage.setItem(STORAGE.folder, state.folder);
    localStorage.setItem(STORAGE.pagesUrl, state.pagesUrl);
    if (p.token) localStorage.setItem(STORAGE.token, state.token);

    syncSettingsInputs();
    renderBranchSelector();
    renderProfileSwitcher();
    updateSetupBanner();
    state.repoPath = '';
    state.repoFiles = [];
    loadBranches(true);
    if (state.view === 'manage') loadRepoFiles();
    toast(`Switched to ${p.label || p.repo}`, 'success');
  }

  function syncSettingsInputs() {
    DOM.tokenInput.value = state.token;
    DOM.repoInput.value = state.repo;
    DOM.folderInput.value = state.folder;
    DOM.pagesUrlInput.value = state.pagesUrl;
    DOM.commitMsgInput.value = state.prefs.commitMessage || 'Upload {filename}';
    DOM.conflictMode.value = state.prefs.conflictMode || 'overwrite';
    DOM.filenameRule.value = state.prefs.filenameRule || 'underscore';
    DOM.filenamePrefix.value = state.prefs.filenamePrefix || '';
    DOM.autoCopyLink.checked = !!state.prefs.autoCopyLink;
    DOM.compCb.checked = !!state.prefs.compressionEnabled;
    DOM.compOpts.hidden = !state.prefs.compressionEnabled;
    DOM.compFormat.value = state.prefs.compressionFormat || 'image/jpeg';
    DOM.maxWidth.value = String(state.prefs.maxWidth || 0);
    DOM.compQuality.value = String(state.prefs.compressionQuality || 82);
    DOM.qualVal.textContent = `${DOM.compQuality.value}%`;
  }

  function updateKnownFoldersDatalist() {
    const items = Array.from(state.knownFolders).sort();
    DOM.knownFoldersList.innerHTML = items.map((f) => `<option value="${escapeHTML(f)}"></option>`).join('');
  }

  /* ============================================================
     Image Optimization & Upload Queue
     ============================================================ */
  function compressImageBlob(file, { format, quality, maxWidth }) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve(null);
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => resolve(null);
        img.onload = () => {
          const origWidth = img.naturalWidth || img.width;
          const origHeight = img.naturalHeight || img.height;
          let targetW = origWidth;
          let targetH = origHeight;
          if (maxWidth > 0 && origWidth > maxWidth) {
            targetW = maxWidth;
            targetH = Math.round((origHeight * maxWidth) / origWidth);
          }

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          const outMime = format === 'original' ? (file.type || 'image/jpeg') : format;
          if (outMime === 'image/jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, targetW, targetH);
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          canvas.toBlob(
            (blob) => {
              if (!blob) return resolve(null);
              resolve({ blob, mime: outMime, origWidth, origHeight, outWidth: targetW, outHeight: targetH });
            },
            outMime,
            quality
          );
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function swapExtensionForMime(name, mime) {
    const base = name.replace(/\.[^/.]+$/, '');
    if (mime === 'image/webp') return `${base}.webp`;
    if (mime === 'image/jpeg') return `${base}.jpg`;
    if (mime === 'image/png') return `${base}.png`;
    return name;
  }

  async function processQueueItem(item) {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    if (item.origPreviewUrl) URL.revokeObjectURL(item.origPreviewUrl);
    item.previewUrl = null;
    item.origPreviewUrl = null;
    item.compressed = false;

    const file = item.originalFile;
    const isCompressible =
      state.prefs.compressionEnabled &&
      file.type.startsWith('image/') &&
      file.type !== 'image/gif' &&
      file.type !== 'image/svg+xml';

    if (file.type.startsWith('image/')) {
      item.origPreviewUrl = URL.createObjectURL(file);
    }

    if (isCompressible) {
      const res = await compressImageBlob(file, {
        format: state.prefs.compressionFormat,
        quality: (Number(state.prefs.compressionQuality) || 82) / 100,
        maxWidth: Number(state.prefs.maxWidth) || 0
      });
      if (res && res.blob) {
        item.processedBlob = res.blob;
        item.processedMime = res.mime;
        item.origWidth = res.origWidth;
        item.origHeight = res.origHeight;
        item.outWidth = res.outWidth;
        item.outHeight = res.outHeight;
        item.compressed = true;
        item.previewUrl = URL.createObjectURL(res.blob);
        if (!item.customNamed) {
          item.name = applyFilenameRule(swapExtensionForMime(file.name, res.mime));
        }
        return;
      }
    }

    item.processedBlob = file;
    item.processedMime = file.type || 'application/octet-stream';
    item.previewUrl = item.origPreviewUrl;
    if (!item.customNamed) {
      item.name = applyFilenameRule(file.name);
    }
  }

  async function addFilesToQueue(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    for (const file of files) {
      const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        originalFile: file,
        processedBlob: file,
        processedMime: file.type || 'application/octet-stream',
        name: applyFilenameRule(file.name),
        customNamed: false,
        status: 'pending',
        error: '',
        compressed: false,
        previewUrl: null,
        origPreviewUrl: null
      };
      await processQueueItem(item);
      state.queue.push(item);
    }
    renderQueue();
    toast(`Added ${files.length} file${files.length === 1 ? '' : 's'} to queue`, 'info');
  }

  async function reprocessQueue() {
    for (const item of state.queue) {
      if (item.status === 'pending' || item.status === 'error') {
        await processQueueItem(item);
      }
    }
    renderQueue();
  }

  function renderQueue() {
    const count = state.queue.length;
    DOM.queueEmpty.hidden = count > 0;
    DOM.clearQueueBtn.hidden = count === 0;
    DOM.queueList.innerHTML = '';

    const totalOut = state.queue.reduce((sum, i) => sum + (i.processedBlob ? i.processedBlob.size : 0), 0);
    const totalOrig = state.queue.reduce((sum, i) => sum + i.originalFile.size, 0);
    const saved = totalOrig > totalOut ? totalOrig - totalOut : 0;

    if (count === 0) {
      DOM.queueSummary.textContent = 'No files staged';
      DOM.uploadBtnLabel.textContent = 'Upload Files';
    } else {
      DOM.queueSummary.textContent = saved > 0
        ? `${count} file${count === 1 ? '' : 's'} · ${formatBytes(totalOut)} (saved ${formatBytes(saved)})`
        : `${count} file${count === 1 ? '' : 's'} · ${formatBytes(totalOut)}`;
      const pendingCount = state.queue.filter((i) => i.status !== 'done').length;
      DOM.uploadBtnLabel.textContent = pendingCount > 0 ? `Upload ${pendingCount} File${pendingCount === 1 ? '' : 's'}` : 'Upload Complete';
    }

    state.queue.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'queue-item';
      const isImg = item.processedMime.startsWith('image/');
      const rawTarget = item.uploadedRawUrl || item.previewUrl;
      const thumbHtml = isImg && item.previewUrl
        ? (item.uploadedRawUrl
          ? `<a href="${escapeHTML(item.uploadedRawUrl)}" target="_blank" rel="noopener noreferrer" title="Open raw image in new tab"><img class="queue-thumb" src="${escapeHTML(item.previewUrl)}" alt="${escapeHTML(item.name)}"></a>`
          : `<img class="queue-thumb" src="${escapeHTML(item.previewUrl)}" alt="${escapeHTML(item.name)}" style="cursor:zoom-in;" data-qpreview="${item.id}" title="Click to preview">`)
        : `<div class="queue-thumb">${escapeHTML(getExtension(item.name))}</div>`;

      let metaParts = [];
      if (item.compressed) {
        const diffPct = ((1 - item.processedBlob.size / item.originalFile.size) * 100).toFixed(0);
        const dim = item.outWidth ? ` · ${item.outWidth}×${item.outHeight}` : '';
        const diffLabel = Number(diffPct) >= 0
          ? `<span class="savings-text">-${diffPct}%</span>`
          : `+${Math.abs(Number(diffPct))}%`;
        metaParts.push(`${formatBytes(item.originalFile.size)} → ${formatBytes(item.processedBlob.size)} (${diffLabel})${dim}`);
      } else {
        metaParts.push(`${formatBytes(item.processedBlob.size)} · ${item.processedMime}`);
      }

      if (item.status === 'uploading') metaParts.push('<span class="status-text-uploading">Uploading…</span>');
      if (item.status === 'done') metaParts.push('<span class="status-text-done">Uploaded</span>');
      if (item.status === 'error') metaParts.push(`<span class="status-text-error">${escapeHTML(item.error || 'Failed')}</span>`);

      row.innerHTML = `
        ${thumbHtml}
        <div class="queue-info">
          <input type="text" class="queue-name-input" value="${escapeHTML(item.name)}" data-rename="${item.id}" aria-label="File name" ${item.status === 'uploading' || item.status === 'done' ? 'readonly' : ''}>
          <div class="queue-meta">${metaParts.join(' · ')}</div>
        </div>
        <div class="queue-actions">
          ${item.compressed ? `<button type="button" class="btn btn-secondary btn-sm" data-compare="${item.id}">Compare</button>` : ''}
          ${item.status === 'done' && item.uploadedUrl ? `<button type="button" class="btn btn-secondary btn-sm" data-copy-done="${item.id}">Copy Link</button>` : ''}
          <button type="button" class="icon-btn" data-remove="${item.id}" title="Remove" aria-label="Remove from queue">
            <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      `;

      const nameInput = row.querySelector(`[data-rename="${item.id}"]`);
      nameInput.addEventListener('change', (e) => {
        item.name = e.target.value.trim() || item.name;
        item.customNamed = true;
      });

      const compareBtn = row.querySelector(`[data-compare="${item.id}"]`);
      if (compareBtn) {
        compareBtn.onclick = () => openCompareModal(item);
      }

      const copyDoneBtn = row.querySelector(`[data-copy-done="${item.id}"]`);
      if (copyDoneBtn) {
        copyDoneBtn.onclick = () => copyText(item.uploadedUrl, 'CDN link copied');
      }

      row.querySelector(`[data-remove="${item.id}"]`).onclick = () => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        if (item.origPreviewUrl && item.origPreviewUrl !== item.previewUrl) URL.revokeObjectURL(item.origPreviewUrl);
        state.queue = state.queue.filter((q) => q.id !== item.id);
        renderQueue();
      };

      const qPreview = row.querySelector(`[data-qpreview="${item.id}"]`);
      if (qPreview) {
        qPreview.onclick = () => {
          DOM.previewModalTitle.textContent = item.name;
          DOM.previewModalBody.innerHTML = `<div class="preview-stage" style="max-height:65vh;">${renderRawImagePreview(item.previewUrl, rawTarget, item.name, '62vh')}</div>`;
          DOM.previewModal.hidden = false;
        };
      }

      DOM.queueList.appendChild(row);
    });
  }

  function openCompareModal(item) {
    DOM.previewModalTitle.textContent = `Compare Optimization — ${item.name}`;
    const savings = ((1 - item.processedBlob.size / item.originalFile.size) * 100).toFixed(1);
    DOM.previewModalBody.innerHTML = `
      <div class="compare-grid">
        <div class="compare-pane">
          <div class="meta-line"><strong>Original</strong> · ${formatBytes(item.originalFile.size)} · ${item.origWidth || '?'}×${item.origHeight || '?'}</div>
          ${renderRawImagePreview(item.origPreviewUrl, item.origPreviewUrl, 'Original image', '420px')}
        </div>
        <div class="compare-pane">
          <div class="meta-line"><strong>Optimized</strong> · ${formatBytes(item.processedBlob.size)} · ${item.outWidth || '?'}×${item.outHeight || '?'} · <span class="savings-text">${Number(savings) >= 0 ? `-${savings}%` : `+${Math.abs(Number(savings))}%`}</span></div>
          ${renderRawImagePreview(item.previewUrl, item.uploadedRawUrl || item.previewUrl, 'Optimized image', '420px')}
        </div>
      </div>
    `;
    DOM.previewModal.hidden = false;
  }

  async function uploadSingleToGitHub(fileBlob, targetPath, message, { conflictMode = 'overwrite' } = {}) {
    const base64Data = await fileToBase64(fileBlob);
    let finalPath = normalizeFolder(targetPath);
    let existingSha = undefined;

    try {
      const check = await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(finalPath)}?ref=${encodeURIComponent(state.branch)}`);
      if (check && check.sha) {
        if (conflictMode === 'suffix') {
          const parts = finalPath.split('/');
          const fname = parts.pop();
          const dot = fname.lastIndexOf('.');
          const base = dot > 0 ? fname.slice(0, dot) : fname;
          const ext = dot > 0 ? fname.slice(dot) : '';
          const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
          parts.push(`${base}_${ts}${ext}`);
          finalPath = parts.join('/');
        } else {
          existingSha = check.sha;
        }
      }
    } catch (err) {
      if (err.status !== 404) throw err;
    }

    const payload = {
      message: message || `Upload ${finalPath.split('/').pop()}`,
      content: base64Data,
      branch: state.branch
    };
    if (existingSha) payload.sha = existingSha;

    const data = await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(finalPath)}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    state.repoTreeCache.key = '';

    return { data, finalPath };
  }

  async function runQueueUpload(overrideFolder = null) {
    if (state.isUploading) return;
    if (!state.token || !state.repo) {
      toast('Configure your GitHub token and repository in Settings.', 'error');
      switchView('settings');
      return;
    }
    const pending = state.queue.filter((i) => i.status !== 'done');
    if (pending.length === 0) {
      toast('No files waiting to upload.', 'info');
      return;
    }

    const folder = normalizeFolder(overrideFolder !== null ? overrideFolder : DOM.folderInput.value);
    if (overrideFolder === null) {
      state.folder = folder;
      localStorage.setItem(STORAGE.folder, folder);
    }

    const commitTemplate = DOM.commitMsgInput.value.trim() || 'Upload {filename}';
    state.isUploading = true;
    DOM.uploadBtn.disabled = true;
    DOM.uploadProgressWrap.hidden = false;
    let success = 0;

    const uploadedUrls = [];

    for (let idx = 0; idx < pending.length; idx++) {
      const item = pending[idx];
      item.status = 'uploading';
      item.error = '';
      renderQueue();

      const pct = Math.round((idx / pending.length) * 100);
      DOM.uploadProgressLabel.textContent = `Uploading ${idx + 1} of ${pending.length}…`;
      DOM.uploadProgressPct.textContent = `${pct}%`;
      DOM.uploadProgressFill.style.width = `${pct}%`;

      const targetPath = folder ? `${folder}/${item.name}` : item.name;
      const msg = commitTemplate.replace(/\{filename\}/g, item.name);

      try {
        const { data, finalPath } = await uploadSingleToGitHub(item.processedBlob, targetPath, msg, {
          conflictMode: state.prefs.conflictMode
        });
        const links = buildFileLinks(finalPath, data?.content?.download_url);
        item.status = 'done';
        item.uploadedUrl = links.primaryUrl;
        item.uploadedRawUrl = links.rawUrl;
        uploadedUrls.push(links.primaryUrl);
        success++;

        state.history.unshift({
          url: links.cdnUrl || links.rawUrl,
          rawUrl: links.rawUrl,
          type: item.processedMime || 'application/octet-stream',
          filename: finalPath.split('/').pop(),
          path: finalPath,
          repo: state.repo,
          branch: state.branch,
          size: item.processedBlob.size,
          date: new Date().toISOString()
        });
        saveHistory();
      } catch (err) {
        item.status = 'error';
        item.error = err.message || 'Upload failed';
      }
      renderQueue();
    }

    DOM.uploadProgressLabel.textContent = `Uploaded ${success} of ${pending.length} file${pending.length === 1 ? '' : 's'}`;
    DOM.uploadProgressPct.textContent = '100%';
    DOM.uploadProgressFill.style.width = '100%';
    DOM.uploadBtn.disabled = false;
    state.isUploading = false;

    if (success > 0) {
      state.repoTreeCache.key = ''; // invalidate Quick Find index
      if (state.prefs.autoCopyLink && uploadedUrls.length > 0) {
        await copyText(uploadedUrls.join('\n'), uploadedUrls.length === 1 ? 'Uploaded link' : `${uploadedUrls.length} uploaded links`);
      } else {
        toast(`Uploaded ${success} file${success === 1 ? '' : 's'} to ${state.repo}`, 'success');
      }
      if (state.view === 'manage') loadRepoFiles();
    }
    if (success < pending.length) {
      toast(`${pending.length - success} file(s) failed — check queue for details.`, 'error');
    }
    setTimeout(() => {
      if (!state.isUploading) DOM.uploadProgressWrap.hidden = true;
    }, 3000);
  }

  /* ============================================================
     Direct Drop-to-Upload inside Repo Manager
     ============================================================ */
  async function directUploadToCurrentFolder(fileList) {
    if (!state.token || !state.repo) {
      toast('Configure GitHub connection in Settings first.', 'error');
      return;
    }
    const files = Array.from(fileList || []);
    if (!files.length) return;
    let ok = 0;
    DOM.managerStatus.textContent = `Uploading 0 / ${files.length}…`;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const fname = applyFilenameRule(f.name);
      const targetPath = state.repoPath ? `${state.repoPath}/${fname}` : fname;
      try {
        const { data, finalPath } = await uploadSingleToGitHub(f, targetPath, `Upload ${fname}`, {
          conflictMode: state.prefs.conflictMode
        });
        const links = buildFileLinks(finalPath, data?.content?.download_url);
        state.history.unshift({
          url: links.cdnUrl || links.rawUrl,
          rawUrl: links.rawUrl,
          type: f.type || 'application/octet-stream',
          filename: finalPath.split('/').pop(),
          path: finalPath,
          repo: state.repo,
          branch: state.branch,
          size: f.size,
          date: new Date().toISOString()
        });
        saveHistory();
        ok++;
        DOM.managerStatus.textContent = `Uploading ${ok} / ${files.length}…`;
      } catch (err) {
        toast(`Failed ${f.name}: ${err.message}`, 'error');
      }
    }
    DOM.managerStatus.textContent = '';
    toast(`Uploaded ${ok} file${ok === 1 ? '' : 's'} into /${state.repoPath}`, ok > 0 ? 'success' : 'error');
    loadRepoFiles();
  }

  /* ============================================================
     Import from URL
     ============================================================ */
  async function handleImportFromUrl() {
    const url = await showPrompt({
      title: 'Import File from URL',
      label: 'Direct file URL',
      placeholder: 'https://example.com/photo.png',
      confirmLabel: 'Fetch & Stage',
      hint: 'Requires the remote server to allow cross-origin (CORS) requests.'
    });
    if (!url) return;
    try {
      toast('Fetching file…', 'info');
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const rawName = decodeURIComponent(url.split('?')[0].split('/').pop() || 'imported_file');
      const file = new File([blob], rawName, { type: blob.type || 'application/octet-stream' });
      await addFilesToQueue([file]);
    } catch (err) {
      toast(`Could not fetch URL: ${err.message}`, 'error');
    }
  }

  /* ============================================================
     Repository Browser & Inspector Drawer
     ============================================================ */
  function renderBreadcrumbs() {
    const segments = state.repoPath ? state.repoPath.split('/').filter(Boolean) : [];
    const parts = [];
    parts.push(`<button type="button" class="crumb-btn ${segments.length === 0 ? 'current' : ''}" data-crumb="">${escapeHTML(state.repo || 'root')}</button>`);
    let acc = '';
    segments.forEach((seg, i) => {
      acc = acc ? `${acc}/${seg}` : seg;
      const isLast = i === segments.length - 1;
      parts.push('<span class="crumb-sep">/</span>');
      parts.push(`<button type="button" class="crumb-btn ${isLast ? 'current' : ''}" data-crumb="${escapeHTML(acc)}">${escapeHTML(seg)}</button>`);
    });
    DOM.repoBreadcrumbs.innerHTML = parts.join('');
    DOM.repoBreadcrumbs.querySelectorAll('[data-crumb]').forEach((btn) => {
      btn.onclick = () => {
        state.repoPath = btn.dataset.crumb;
        loadRepoFiles();
      };
    });
    DOM.repoUpBtn.disabled = segments.length === 0;
    DOM.repoDropTarget.textContent = state.repoPath ? `/${state.repoPath}` : '/';
  }

  async function loadRepoFiles() {
    renderBreadcrumbs();
    if (!state.token || !state.repo) {
      DOM.repoFileList.innerHTML = '';
      DOM.repoEmpty.hidden = false;
      DOM.repoEmpty.innerHTML = `
        <p>Connect your GitHub repository and Personal Access Token to browse and manage files.</p>
        <button type="button" class="btn btn-primary" id="repo-empty-setup">Open Settings</button>
      `;
      const setupBtn = $('repo-empty-setup');
      if (setupBtn) setupBtn.onclick = () => switchView('settings');
      return;
    }

    state.selectedPaths.clear();
    DOM.selectAllCb.checked = false;
    updateBulkBar();

    DOM.repoEmpty.hidden = true;
    DOM.repoFileList.innerHTML = '';
    DOM.repoLoading.hidden = false;
    DOM.repoLoading.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton-row"></div>').join('');
    DOM.managerStatus.textContent = 'Loading…';

    try {
      const ep = state.repoPath
        ? `/repos/${state.repo}/contents/${encodeRepoPath(state.repoPath)}?ref=${encodeURIComponent(state.branch)}`
        : `/repos/${state.repo}/contents?ref=${encodeURIComponent(state.branch)}`;
      const data = await ghRequest(ep);
      state.repoFiles = Array.isArray(data) ? data : [data];
      state.repoFiles.forEach((f) => {
        if (f.type === 'dir') state.knownFolders.add(f.path);
      });
      updateKnownFoldersDatalist();
      DOM.managerStatus.textContent = '';
      renderRepoFiles();
    } catch (err) {
      state.repoFiles = [];
      DOM.managerStatus.textContent = '';
      DOM.repoEmpty.hidden = false;
      DOM.repoEmpty.innerHTML = `<p>${escapeHTML(err.message)}</p><button type="button" class="btn btn-secondary" id="repo-retry-btn">Try Again</button>`;
      const retry = $('repo-retry-btn');
      if (retry) retry.onclick = () => loadRepoFiles();
    } finally {
      DOM.repoLoading.hidden = true;
    }
  }

  function getFilteredRepoFiles() {
    const q = state.repoSearch.trim().toLowerCase();
    let folders = state.repoFiles.filter((f) => f.type === 'dir');
    let files = state.repoFiles.filter((f) => f.type === 'file');

    if (q) {
      folders = folders.filter((f) => f.name.toLowerCase().includes(q));
      files = files.filter((f) => f.name.toLowerCase().includes(q));
    }

    if (state.repoFilter !== 'all') {
      folders = q ? folders : [];
      files = files.filter((f) => getFileKind(f.name) === state.repoFilter);
    }

    folders.sort((a, b) => a.name.localeCompare(b.name));
    if (state.repoSort === 'name-asc') files.sort((a, b) => a.name.localeCompare(b.name));
    else if (state.repoSort === 'name-desc') files.sort((a, b) => b.name.localeCompare(a.name));
    else if (state.repoSort === 'size-asc') files.sort((a, b) => a.size - b.size);
    else if (state.repoSort === 'size-desc') files.sort((a, b) => b.size - a.size);

    return [...folders, ...files];
  }

  function renderRepoFiles() {
    const items = getFilteredRepoFiles();
    const layout = state.prefs.repoLayout || 'list';
    DOM.repoFileList.className = `repo-list layout-${layout}`;
    DOM.repoFileList.innerHTML = '';
    const folderCount = items.filter((f) => f.type === 'dir').length;
    const fileItems = items.filter((f) => f.type === 'file');
    const totalSize = fileItems.reduce((s, f) => s + (Number(f.size) || 0), 0);
    DOM.repoCountMeta.textContent = `${folderCount > 0 ? `${folderCount} folder${folderCount === 1 ? '' : 's'} · ` : ''}${fileItems.length} file${fileItems.length === 1 ? '' : 's'}${totalSize > 0 ? ` · ${formatBytes(totalSize)}` : ''}`;

    if (items.length === 0) {
      DOM.repoEmpty.hidden = false;
      DOM.repoEmpty.innerHTML = `<p>${state.repoFiles.length === 0 ? 'This folder is empty.' : 'No files match your search or filter.'}</p>`;
      return;
    }
    DOM.repoEmpty.hidden = true;

    items.forEach((file) => {
      const isFile = file.type === 'file';
      const kind = isFile ? getFileKind(file.name) : 'dir';
      const links = isFile ? buildFileLinks(file.path, file.download_url) : null;
      const isChecked = state.selectedPaths.has(file.path);
      const isActive = state.inspectorFile && state.inspectorFile.path === file.path;

      const el = document.createElement('div');
      if (layout === 'grid') {
        el.className = `repo-card ${isChecked || isActive ? 'selected' : ''}`;
        const thumb = !isFile
          ? `<div class="repo-card-thumb is-dir"><svg class="icon icon-lg" viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg></div>`
          : kind === 'image' && links.cdnUrl
            ? `<img class="repo-card-thumb" src="${escapeHTML(links.cdnUrl)}" loading="lazy" alt="${escapeHTML(file.name)}">`
            : `<div class="repo-card-thumb">${escapeHTML(getExtension(file.name))}</div>`;

        el.innerHTML = `
          ${isFile ? `<label class="repo-card-check" onclick="event.stopPropagation()"><input type="checkbox" class="checkbox" ${isChecked ? 'checked' : ''}></label>` : ''}
          ${thumb}
          <div class="repo-card-name" title="${escapeHTML(file.name)}">${escapeHTML(file.name)}</div>
          <div class="repo-card-meta">${isFile ? `${formatBytes(file.size)} · ${getExtension(file.name)}` : 'Folder'}</div>
        `;
      } else {
        el.className = `repo-row ${isChecked || isActive ? 'selected' : ''}`;
        const thumb = !isFile
          ? `<div class="repo-thumb is-dir"><svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg></div>`
          : kind === 'image' && links.cdnUrl
            ? `<img class="repo-thumb" src="${escapeHTML(links.cdnUrl)}" loading="lazy" alt="">`
            : `<div class="repo-thumb">${escapeHTML(getExtension(file.name))}</div>`;

        el.innerHTML = `
          <div>${isFile ? `<input type="checkbox" class="checkbox" ${isChecked ? 'checked' : ''} aria-label="Select ${escapeHTML(file.name)}">` : ''}</div>
          ${thumb}
          <div class="repo-name-cell">
            <span class="repo-name" title="${escapeHTML(file.name)}">${escapeHTML(file.name)}</span>
          </div>
          <span class="repo-size">${isFile ? formatBytes(file.size) : '—'}</span>
          <span class="repo-type">${isFile ? getExtension(file.name) : 'Folder'}</span>
          <div class="repo-row-actions">
            ${isFile
              ? `<button type="button" class="icon-btn" data-copy-url title="Copy CDN link" aria-label="Copy CDN link">
                  <svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                </button>`
              : `<span class="meta-line">Open</span>`}
          </div>
        `;
      }

      const cb = el.querySelector('input[type="checkbox"]');
      if (cb) {
        cb.addEventListener('click', (e) => e.stopPropagation());
        cb.addEventListener('change', (e) => {
          if (e.target.checked) state.selectedPaths.add(file.path);
          else state.selectedPaths.delete(file.path);
          el.classList.toggle('selected', e.target.checked);
          updateBulkBar();
        });
      }

      const copyBtn = el.querySelector('[data-copy-url]');
      if (copyBtn) {
        copyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          copyText(links.primaryUrl, 'Link copied');
        });
      }

      el.addEventListener('click', () => {
        if (!isFile) {
          state.repoPath = file.path;
          closeInspector();
          loadRepoFiles();
        } else {
          openInspector(file);
        }
      });

      DOM.repoFileList.appendChild(el);
    });
  }

  function updateBulkBar() {
    const count = state.selectedPaths.size;
    DOM.bulkBar.hidden = !(count > 0 && state.view === 'manage');
    DOM.bulkCount.textContent = `${count} selected`;
  }

  function closeInspector() {
    state.inspectorFile = null;
    DOM.inspector.hidden = true;
    DOM.repoWorkspace.classList.remove('with-inspector');
    DOM.repoFileList.querySelectorAll('.selected').forEach((el) => {
      const cb = el.querySelector('input[type="checkbox"]');
      if (!cb || !cb.checked) el.classList.remove('selected');
    });
  }

  function stepInspector(delta) {
    if (!state.inspectorFile) return;
    const files = getFilteredRepoFiles().filter((f) => f.type === 'file');
    if (files.length <= 1) return;
    const cur = files.findIndex((f) => f.path === state.inspectorFile.path);
    if (cur < 0) return;
    const next = files[(cur + delta + files.length) % files.length];
    openInspector(next);
  }

  async function duplicateRemoteFile(file) {
    const extIdx = file.name.lastIndexOf('.');
    const defName = extIdx > 0
      ? `${file.name.slice(0, extIdx)}_copy${file.name.slice(extIdx)}`
      : `${file.name}_copy`;
    const folder = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/')) : '';
    const suggested = folder ? `${folder}/${defName}` : defName;

    const newPathInput = await showPrompt({
      title: 'Duplicate File',
      label: 'Destination path',
      value: suggested,
      confirmLabel: 'Duplicate'
    });
    if (!newPathInput) return;
    const newPath = normalizeFolder(newPathInput);
    if (!newPath || newPath === file.path) return;

    DOM.managerStatus.textContent = 'Duplicating file…';
    try {
      const blobData = await ghRequest(`/repos/${state.repo}/git/blobs/${file.sha}`);
      await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(newPath)}`, {
        method: 'PUT',
        body: JSON.stringify({
          message: `Duplicate ${file.path} to ${newPath}`,
          content: blobData.content.replace(/\n/g, ''),
          branch: state.branch
        })
      });
      state.repoTreeCache.key = '';
      toast(`Duplicated to ${newPath}`, 'success');
      loadRepoFiles();
    } catch (err) {
      toast(`Duplicate failed: ${err.message}`, 'error');
    } finally {
      DOM.managerStatus.textContent = '';
    }
  }

  function triggerReplaceFile(file) {
    state.replaceTargetFile = file;
    DOM.replaceFileInput.value = '';
    DOM.replaceFileInput.click();
  }

  async function loadFileCommits(filePath, container) {
    container.innerHTML = '<div class="meta-line">Loading commit history…</div>';
    try {
      const commits = await ghRequest(`/repos/${state.repo}/commits?path=${encodeURIComponent(filePath)}&sha=${encodeURIComponent(state.branch)}&per_page=10`);
      if (!Array.isArray(commits) || commits.length === 0) {
        container.innerHTML = '<div class="meta-line">No commits found for this file.</div>';
        return;
      }
      container.innerHTML = `<div class="commit-list">${commits.map((c) => {
        const msg = (c.commit?.message || '').split('\n')[0];
        const author = c.commit?.author?.name || c.author?.login || 'Unknown';
        const date = formatHistoryDate(c.commit?.author?.date);
        const shaShort = (c.sha || '').slice(0, 7);
        const commitUrl = c.html_url || `https://github.com/${state.repo}/commit/${c.sha}`;
        return `
          <div class="commit-item">
            <div class="commit-msg">${escapeHTML(msg)}</div>
            <div class="commit-meta">
              <span>${escapeHTML(author)} · ${escapeHTML(date)}</span>
              <a class="commit-sha-link" href="${escapeHTML(commitUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(shaShort)}</a>
            </div>
          </div>
        `;
      }).join('')}</div>`;
    } catch (err) {
      container.innerHTML = `<div class="meta-line" style="color:var(--danger);">${escapeHTML(err.message)}</div>`;
    }
  }

  async function openInspector(file) {
    state.inspectorFile = file;
    DOM.inspector.hidden = false;
    DOM.repoWorkspace.classList.add('with-inspector');
    DOM.inspectorName.textContent = file.name;

    const kind = getFileKind(file.name);
    const isSvg = /\.svg$/i.test(file.name);
    const links = buildFileLinks(file.path, file.download_url);
    const navFiles = getFilteredRepoFiles().filter((f) => f.type === 'file');
    const navIdx = navFiles.findIndex((f) => f.path === file.path);

    let previewHtml = '';
    if (kind === 'image' && (!isSvg || !state.svgSourceMode)) {
      previewHtml = `<div class="preview-stage">${renderRawImagePreview(links.cdnUrl || links.rawUrl, links.rawUrl, file.name)}</div>`;
      if (isSvg) {
        previewHtml += `<div class="preview-open-bar"><span>SVG preview</span><button type="button" class="text-link-btn" id="toggle-svg-mode">View Source</button></div>`;
      }
    } else if (kind === 'video') {
      previewHtml = renderRawVideoPreview(links.cdnUrl || links.rawUrl, links.rawUrl);
    } else if (kind === 'audio') {
      previewHtml = `<div class="preview-stage plain"><audio controls src="${escapeHTML(links.cdnUrl || links.rawUrl)}" style="width:100%;"></audio></div>`;
    } else if (kind === 'code' || (isSvg && state.svgSourceMode)) {
      previewHtml = `<pre class="code-preview" id="inspector-code-preview">Loading file preview…</pre>`;
      if (isSvg) {
        previewHtml += `<div class="preview-open-bar"><span>SVG source</span><button type="button" class="text-link-btn" id="toggle-svg-mode">View Rendered</button></div>`;
      }
    } else {
      previewHtml = `<div class="preview-stage plain"><span class="mono" style="font-size:20px;font-weight:700;">${escapeHTML(getExtension(file.name))}</span><span class="meta-line">${formatBytes(file.size)}</span></div>`;
    }

    const linkRows = [
      { label: 'CDN URL (jsDelivr)', value: links.cdnUrl },
      ...(links.pagesUrl ? [{ label: 'Custom / Pages URL', value: links.pagesUrl }] : []),
      { label: 'Raw GitHub URL', value: links.rawUrl },
      { label: 'Markdown', value: links.markdown },
      { label: 'HTML Tag', value: links.html }
    ];

    DOM.inspectorBody.innerHTML = `
      ${navFiles.length > 1 ? `
        <div class="inspector-nav-row" style="margin:-16px -16px 0 -16px;">
          <button type="button" class="btn btn-ghost btn-sm" id="insp-prev-btn">← Prev</button>
          <span class="tabular-nums">${navIdx + 1} / ${navFiles.length}</span>
          <button type="button" class="btn btn-ghost btn-sm" id="insp-next-btn">Next →</button>
        </div>
      ` : ''}
      <div class="inspector-tabs" style="margin:0 -16px;">
        <button type="button" class="inspector-tab ${state.inspectorTab === 'details' ? 'active' : ''}" data-itab="details">Details</button>
        <button type="button" class="inspector-tab ${state.inspectorTab === 'commits' ? 'active' : ''}" data-itab="commits">History</button>
      </div>
      <div id="insp-panel-details" ${state.inspectorTab !== 'details' ? 'hidden' : ''} style="display:flex;flex-direction:column;gap:12px;">
        ${previewHtml}
        <div class="meta-table">
          <div class="meta-row"><span class="meta-key">Path</span><span class="meta-val" title="${escapeHTML(file.path)}">${escapeHTML(file.path)}</span></div>
          <div class="meta-row"><span class="meta-key">Size</span><span class="meta-val tabular-nums">${formatBytes(file.size)}</span></div>
          <div class="meta-row" id="insp-dim-row" hidden><span class="meta-key">Dimensions</span><span class="meta-val tabular-nums" id="insp-dim-val"></span></div>
          <div class="meta-row"><span class="meta-key">Branch</span><span class="meta-val">${escapeHTML(state.branch)}</span></div>
          <div class="meta-row"><span class="meta-key">SHA</span><span class="meta-val">${escapeHTML((file.sha || '').slice(0, 10))}</span></div>
        </div>
        <div class="divider" style="margin:2px 0;"></div>
        ${linkRows.map((lr, i) => `
          <div class="form-group" style="margin-bottom:6px;">
            <label class="field-label">${escapeHTML(lr.label)}</label>
            <div class="link-copy-row">
              <input type="text" class="input" readonly value="${escapeHTML(lr.value)}" data-insp-link="${i}">
              <button type="button" class="btn btn-secondary btn-sm" data-insp-copy="${i}">Copy</button>
            </div>
          </div>
        `).join('')}
        <div class="divider" style="margin:2px 0;"></div>
        <div class="inspector-actions">
          ${(kind === 'code' || isSvg) ? `<button type="button" class="btn btn-primary btn-sm" id="insp-edit-btn">Edit File</button>` : `<a class="btn btn-primary btn-sm" style="text-decoration:none;" href="${escapeHTML(links.rawUrl)}" target="_blank" rel="noopener noreferrer">Open Raw ↗</a>`}
          <button type="button" class="btn btn-secondary btn-sm" id="insp-download-btn">Download</button>
          <button type="button" class="btn btn-secondary btn-sm" id="insp-replace-btn">Replace File</button>
          <button type="button" class="btn btn-secondary btn-sm" id="insp-dup-btn">Duplicate</button>
          <button type="button" class="btn btn-secondary btn-sm" id="insp-move-btn">Move / Rename</button>
          <a class="btn btn-secondary btn-sm" style="text-decoration:none;" href="${escapeHTML(links.githubUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
          <button type="button" class="btn btn-danger-ghost btn-sm" id="insp-delete-btn" style="grid-column:span 2;">Delete File</button>
        </div>
      </div>
      <div id="insp-panel-commits" ${state.inspectorTab !== 'commits' ? 'hidden' : ''}></div>
    `;

    // Prev / Next buttons
    const prevBtn = $('insp-prev-btn');
    const nextBtn = $('insp-next-btn');
    if (prevBtn) prevBtn.onclick = () => stepInspector(-1);
    if (nextBtn) nextBtn.onclick = () => stepInspector(1);

    // Inspector tabs
    DOM.inspectorBody.querySelectorAll('[data-itab]').forEach((tab) => {
      tab.onclick = () => {
        state.inspectorTab = tab.dataset.itab;
        DOM.inspectorBody.querySelectorAll('[data-itab]').forEach((t) => t.classList.toggle('active', t === tab));
        $('insp-panel-details').hidden = state.inspectorTab !== 'details';
        $('insp-panel-commits').hidden = state.inspectorTab !== 'commits';
        if (state.inspectorTab === 'commits') {
          loadFileCommits(file.path, $('insp-panel-commits'));
        }
      };
    });
    if (state.inspectorTab === 'commits') {
      loadFileCommits(file.path, $('insp-panel-commits'));
    }

    // SVG toggle
    const svgToggle = $('toggle-svg-mode');
    if (svgToggle) {
      svgToggle.onclick = () => {
        state.svgSourceMode = !state.svgSourceMode;
        openInspector(file);
      };
    }

    // Video frame click -> raw URL in new tab
    const videoEl = DOM.inspectorBody.querySelector('video');
    if (videoEl) attachVideoRawClick(videoEl, links.rawUrl);

    // Read natural image dimensions once loaded
    const imgEl = DOM.inspectorBody.querySelector('.preview-raw-link img');
    if (imgEl) {
      const updateDims = () => {
        if (imgEl.naturalWidth && imgEl.naturalHeight) {
          const row = $('insp-dim-row');
          const val = $('insp-dim-val');
          if (row && val) {
            val.textContent = `${imgEl.naturalWidth} × ${imgEl.naturalHeight} px`;
            row.hidden = false;
          }
        }
      };
      if (imgEl.complete) updateDims();
      else imgEl.addEventListener('load', updateDims, { once: true });
    }

    linkRows.forEach((lr, i) => {
      const inp = DOM.inspectorBody.querySelector(`[data-insp-link="${i}"]`);
      const btn = DOM.inspectorBody.querySelector(`[data-insp-copy="${i}"]`);
      inp.onclick = () => {
        inp.select();
        copyText(lr.value, lr.label);
      };
      btn.onclick = () => copyText(lr.value, lr.label);
    });

    $('insp-download-btn').onclick = () => {
      const a = document.createElement('a');
      a.href = links.rawUrl;
      a.download = file.name;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    };

    const editBtn = $('insp-edit-btn');
    if (editBtn) editBtn.onclick = () => openTextEditorForFile(file);

    $('insp-replace-btn').onclick = () => triggerReplaceFile(file);
    $('insp-dup-btn').onclick = () => duplicateRemoteFile(file);
    $('insp-move-btn').onclick = () => renameRemoteFile(file.path, file.sha);
    $('insp-delete-btn').onclick = () => deleteRemoteFile(file.path, file.sha);

    if (kind === 'code' || (isSvg && state.svgSourceMode)) {
      try {
        const blob = await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(file.path)}?ref=${encodeURIComponent(state.branch)}`);
        const text = blob && blob.content ? base64ToUtf8(blob.content) : '';
        const pre = $('inspector-code-preview');
        if (pre) pre.textContent = text.slice(0, 12000) || '(Empty file)';
      } catch {
        const pre = $('inspector-code-preview');
        if (pre) pre.textContent = 'Could not load preview.';
      }
    }
    renderRepoFiles();
  }

  /* ============================================================
     Create / Edit / Rename / Delete Remote Files
     ============================================================ */
  async function openTextEditorForFile(file) {
    state.editorMode = { mode: 'edit', path: file.path, sha: file.sha };
    DOM.editorModalTitle.textContent = `Edit ${file.name}`;
    DOM.editorPath.value = file.path;
    DOM.editorPath.readOnly = true;
    DOM.editorContent.value = 'Loading…';
    DOM.editorCommitMsg.value = `Update ${file.name}`;
    DOM.editorModal.hidden = false;

    try {
      const data = await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(file.path)}?ref=${encodeURIComponent(state.branch)}`);
      DOM.editorContent.value = data && data.content ? base64ToUtf8(data.content) : '';
      state.editorMode.sha = data.sha || file.sha;
    } catch (err) {
      toast(err.message, 'error');
      DOM.editorModal.hidden = true;
    }
  }

  function openNewTextFileEditor() {
    if (!state.token || !state.repo) {
      toast('Configure GitHub connection in Settings first.', 'error');
      return;
    }
    state.editorMode = { mode: 'create', path: '', sha: null };
    DOM.editorModalTitle.textContent = 'Create New File';
    DOM.editorPath.readOnly = false;
    DOM.editorPath.value = state.repoPath ? `${state.repoPath}/notes.md` : 'notes.md';
    DOM.editorContent.value = '';
    DOM.editorCommitMsg.value = 'Create new file';
    DOM.editorModal.hidden = false;
    DOM.editorPath.focus();
  }

  async function saveEditorFile() {
    const filePath = normalizeFolder(DOM.editorPath.value);
    if (!filePath) return toast('Enter a file path.', 'error');
    const content = DOM.editorContent.value;
    const message = DOM.editorCommitMsg.value.trim() || `Save ${filePath.split('/').pop()}`;

    DOM.editorSaveBtn.disabled = true;
    try {
      const payload = {
        message,
        content: utf8ToBase64(content),
        branch: state.branch
      };
      if (state.editorMode?.mode === 'edit' && state.editorMode.sha) {
        payload.sha = state.editorMode.sha;
      }
      await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(filePath)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      DOM.editorModal.hidden = true;
      toast(`Committed ${filePath}`, 'success');
      await loadRepoFiles();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      DOM.editorSaveBtn.disabled = false;
    }
  }

  async function createNewFolder() {
    if (!state.token || !state.repo) {
      toast('Configure GitHub connection in Settings first.', 'error');
      return;
    }
    const name = await showPrompt({
      title: 'Create New Folder',
      label: 'Folder name',
      placeholder: 'assets/2026',
      confirmLabel: 'Create Folder',
      hint: 'Git tracks folders using a placeholder .gitkeep file.'
    });
    if (!name) return;
    const clean = normalizeFolder(name);
    const fullPath = state.repoPath ? `${state.repoPath}/${clean}/.gitkeep` : `${clean}/.gitkeep`;
    try {
      await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(fullPath)}`, {
        method: 'PUT',
        body: JSON.stringify({
          message: `Create folder ${clean}`,
          content: '',
          branch: state.branch
        })
      });
      toast(`Created folder ${clean}`, 'success');
      loadRepoFiles();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function deleteRemoteFile(filePath, sha) {
    const ok = await showConfirm({
      title: 'Delete File',
      message: `Permanently delete "${filePath}" from branch "${state.branch}"?`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(filePath)}`, {
        method: 'DELETE',
        body: JSON.stringify({
          message: `Delete ${filePath}`,
          sha,
          branch: state.branch
        })
      });
      state.repoTreeCache.key = '';
      toast(`Deleted ${filePath}`, 'success');
      if (state.inspectorFile?.path === filePath) closeInspector();
      loadRepoFiles();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function renameRemoteFile(oldPath, sha) {
    const newPathInput = await showPrompt({
      title: 'Move / Rename File',
      label: 'New repository path',
      value: oldPath,
      confirmLabel: 'Move File'
    });
    if (!newPathInput) return;
    const newPath = normalizeFolder(newPathInput);
    if (!newPath || newPath === oldPath) return;

    DOM.managerStatus.textContent = 'Moving file…';
    try {
      const blobData = await ghRequest(`/repos/${state.repo}/git/blobs/${sha}`);
      await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(newPath)}`, {
        method: 'PUT',
        body: JSON.stringify({
          message: `Move ${oldPath} to ${newPath}`,
          content: blobData.content.replace(/\n/g, ''),
          branch: state.branch
        })
      });
      await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(oldPath)}`, {
        method: 'DELETE',
        body: JSON.stringify({
          message: `Remove old path ${oldPath}`,
          sha,
          branch: state.branch
        })
      });
      toast(`Moved to ${newPath}`, 'success');
      closeInspector();
      loadRepoFiles();
    } catch (err) {
      toast(`Move failed: ${err.message}`, 'error');
    } finally {
      DOM.managerStatus.textContent = '';
    }
  }

  async function runBulkDelete() {
    const selected = state.repoFiles.filter((f) => state.selectedPaths.has(f.path));
    if (!selected.length) return;
    const ok = await showConfirm({
      title: `Delete ${selected.length} Files`,
      message: `Permanently delete ${selected.length} selected files from "${state.repo}" (${state.branch})?`,
      confirmLabel: 'Delete All',
      danger: true
    });
    if (!ok) return;

    let deleted = 0;
    for (const f of selected) {
      DOM.managerStatus.textContent = `Deleting ${deleted} / ${selected.length}…`;
      try {
        await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(f.path)}`, {
          method: 'DELETE',
          body: JSON.stringify({ message: `Bulk delete ${f.path}`, sha: f.sha, branch: state.branch })
        });
        deleted++;
      } catch (err) {
        toast(`Failed ${f.name}: ${err.message}`, 'error');
      }
    }
    toast(`Deleted ${deleted} of ${selected.length} files`, deleted > 0 ? 'success' : 'error');
    closeInspector();
    loadRepoFiles();
  }

  async function runBulkMove() {
    const selected = state.repoFiles.filter((f) => state.selectedPaths.has(f.path));
    if (!selected.length) return;
    const targetInput = await showPrompt({
      title: `Move ${selected.length} Files`,
      label: 'Target folder path (leave blank for root)',
      placeholder: 'assets/archive',
      confirmLabel: 'Move Files'
    });
    if (targetInput === null) return;
    const targetFolder = normalizeFolder(targetInput);

    let moved = 0;
    for (const f of selected) {
      const newPath = targetFolder ? `${targetFolder}/${f.name}` : f.name;
      if (newPath === f.path) continue;
      DOM.managerStatus.textContent = `Moving ${moved} / ${selected.length}…`;
      try {
        const blobData = await ghRequest(`/repos/${state.repo}/git/blobs/${f.sha}`);
        await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(newPath)}`, {
          method: 'PUT',
          body: JSON.stringify({
            message: `Bulk move ${f.path} to ${newPath}`,
            content: blobData.content.replace(/\n/g, ''),
            branch: state.branch
          })
        });
        await ghRequest(`/repos/${state.repo}/contents/${encodeRepoPath(f.path)}`, {
          method: 'DELETE',
          body: JSON.stringify({ message: `Cleanup ${f.path}`, sha: f.sha, branch: state.branch })
        });
        moved++;
      } catch (err) {
        toast(`Failed moving ${f.name}: ${err.message}`, 'error');
      }
    }
    toast(`Moved ${moved} of ${selected.length} files`, moved > 0 ? 'success' : 'error');
    closeInspector();
    loadRepoFiles();
  }

  /* ============================================================
     History View
     ============================================================ */
  function formatHistoryDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function renderHistory() {
    const totalCount = state.history.length;
    const totalSize = state.history.reduce((s, item) => s + (Number(item.size) || 0), 0);
    DOM.statTotalCount.textContent = totalCount.toLocaleString();
    DOM.statTotalSize.textContent = formatBytes(totalSize);
    DOM.statLatest.textContent = totalCount > 0 ? formatHistoryDate(state.history[0].date) : '—';

    const q = state.historySearch.trim().toLowerCase();
    const filtered = state.history
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        const name = (item.filename || item.url || '').toLowerCase();
        if (q && !name.includes(q) && !(item.url || '').toLowerCase().includes(q)) return false;
        const kind = getFileKind(name, item.type || '');
        if (state.historyFilter === 'image') return kind === 'image';
        if (state.historyFilter === 'media') return kind === 'video' || kind === 'audio';
        if (state.historyFilter === 'file') return kind === 'code' || kind === 'other';
        return true;
      });

    const layout = state.prefs.historyLayout || 'grid';
    DOM.historyList.className = `history-list layout-${layout}`;
    DOM.historyList.innerHTML = '';
    DOM.historyEmpty.hidden = filtered.length > 0;

    filtered.forEach(({ item, idx }) => {
      const name = item.filename || (item.url || '').split('/').pop() || 'file';
      const kind = getFileKind(name, item.type || '');
      const url = item.url || '';
      const rawUrl = item.rawUrl || getRawUrlFromAny(url);
      const md = kind === 'image' ? `![${name}](${url})` : `[${name}](${url})`;
      const html = kind === 'image' ? `<img src="${url}" alt="${escapeHTML(name)}" />` : `<a href="${url}">${escapeHTML(name)}</a>`;

      const card = document.createElement('div');
      card.className = 'history-card';
      const thumb = kind === 'image'
        ? `<img src="${escapeHTML(url)}" class="history-thumb" loading="lazy" alt="${escapeHTML(name)}">`
        : `<div class="history-thumb">${escapeHTML(getExtension(name))}</div>`;

      card.innerHTML = `
        ${thumb}
        <div class="history-card-body">
          <div class="history-info-block">
            <div class="history-filename" title="${escapeHTML(name)}">${escapeHTML(name)}</div>
            <div class="meta-line tabular-nums">${formatBytes(item.size)} · ${escapeHTML(formatHistoryDate(item.date))}${item.repo ? ` · ${escapeHTML(item.repo)}` : ''}</div>
          </div>
          <div class="history-quick-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-hcopy="cdn">CDN</button>
            <button type="button" class="btn btn-secondary btn-sm" data-hcopy="raw">Raw</button>
            <button type="button" class="btn btn-secondary btn-sm" data-hcopy="md">Markdown</button>
            <button type="button" class="btn btn-secondary btn-sm" data-hcopy="html">HTML</button>
            <button type="button" class="icon-btn" data-hdel="${idx}" title="Remove from history" aria-label="Remove from history">
              <svg class="icon icon-sm" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
            </button>
          </div>
        </div>
      `;

      card.querySelector('.history-thumb').onclick = () => {
        DOM.previewModalTitle.textContent = name;
        if (kind === 'image') {
          DOM.previewModalBody.innerHTML = `<div class="preview-stage" style="max-height:65vh;">${renderRawImagePreview(url, rawUrl, name, '62vh')}</div>`;
        } else if (kind === 'video') {
          DOM.previewModalBody.innerHTML = renderRawVideoPreview(url, rawUrl, '62vh');
          attachVideoRawClick(DOM.previewModalBody.querySelector('video'), rawUrl);
        } else if (kind === 'audio') {
          DOM.previewModalBody.innerHTML = `<div class="preview-stage plain"><audio controls src="${escapeHTML(url)}" style="width:100%;"></audio></div>`;
        } else {
          DOM.previewModalBody.innerHTML = `<div class="preview-stage plain"><span class="mono" style="word-break:break-all;">${escapeHTML(rawUrl)}</span><a class="btn btn-primary btn-sm" style="text-decoration:none;margin-top:8px;" href="${escapeHTML(rawUrl)}" target="_blank" rel="noopener noreferrer">Open Raw File ↗</a></div>`;
        }
        DOM.previewModal.hidden = false;
      };

      card.querySelector('[data-hcopy="cdn"]').onclick = () => copyText(url, 'CDN URL');
      card.querySelector('[data-hcopy="raw"]').onclick = () => copyText(rawUrl, 'Raw URL');
      card.querySelector('[data-hcopy="md"]').onclick = () => copyText(md, 'Markdown');
      card.querySelector('[data-hcopy="html"]').onclick = () => copyText(html, 'HTML tag');
      card.querySelector('[data-hdel]').onclick = () => {
        state.history.splice(idx, 1);
        saveHistory();
        renderHistory();
      };

      DOM.historyList.appendChild(card);
    });
  }

  function getFilteredHistoryItems() {
    const q = state.historySearch.trim().toLowerCase();
    return state.history.filter((item) => {
      const name = (item.filename || item.url || '').toLowerCase();
      if (q && !name.includes(q) && !(item.url || '').toLowerCase().includes(q)) return false;
      const kind = getFileKind(name, item.type || '');
      if (state.historyFilter === 'image') return kind === 'image';
      if (state.historyFilter === 'media') return kind === 'video' || kind === 'audio';
      if (state.historyFilter === 'file') return kind === 'code' || kind === 'other';
      return true;
    });
  }

  /* ============================================================
     Full-Repo Quick Find Command Palette (Ctrl+K)
     ============================================================ */
  async function openCommandPalette() {
    if (!state.token || !state.repo) {
      toast('Configure GitHub connection in Settings first.', 'error');
      return;
    }
    DOM.cmdPaletteModal.hidden = false;
    DOM.cmdSearchInput.value = '';
    DOM.cmdSearchInput.focus();
    const cacheKey = `${state.repo}@${state.branch}`;
    if (state.repoTreeCache.key !== cacheKey) {
      await loadRepoTreeIndex();
    } else {
      renderCommandResults();
    }
  }

  async function loadRepoTreeIndex() {
    const cacheKey = `${state.repo}@${state.branch}`;
    DOM.cmdStatus.textContent = `Indexing ${cacheKey}…`;
    DOM.cmdResults.innerHTML = '';
    try {
      const data = await ghRequest(`/repos/${state.repo}/git/trees/${encodeURIComponent(state.branch)}?recursive=1`);
      const items = (data?.tree || []).filter((t) => t.type === 'blob');
      state.repoTreeCache = { key: cacheKey, items };
      items.forEach((t) => {
        if (t.path.includes('/')) state.knownFolders.add(t.path.slice(0, t.path.lastIndexOf('/')));
      });
      updateKnownFoldersDatalist();
      DOM.cmdStatus.textContent = `${items.length.toLocaleString()} files indexed${data?.truncated ? ' (truncated by GitHub)' : ''}`;
      renderCommandResults();
    } catch (err) {
      DOM.cmdStatus.textContent = err.message;
    }
  }

  function renderCommandResults() {
    const q = DOM.cmdSearchInput.value.trim().toLowerCase();
    const all = state.repoTreeCache.items || [];
    const matches = (q ? all.filter((f) => f.path.toLowerCase().includes(q)) : all).slice(0, 60);
    if (matches.length === 0) {
      DOM.cmdResults.innerHTML = '<div class="empty-state compact"><p>No matching files found.</p></div>';
      return;
    }
    DOM.cmdResults.innerHTML = '';
    matches.forEach((item) => {
      const name = item.path.split('/').pop();
      const folder = item.path.includes('/') ? item.path.slice(0, item.path.lastIndexOf('/')) : '';
      const links = buildFileLinks(item.path, '');
      const row = document.createElement('div');
      row.className = 'cmd-item';
      row.innerHTML = `
        <div class="cmd-item-left">
          <span class="cmd-item-name">${escapeHTML(name)}</span>
          <span class="cmd-item-path">${escapeHTML(item.path)} · ${formatBytes(item.size || 0)}</span>
        </div>
        <div class="cmd-item-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-ccopy>Copy CDN</button>
          <a class="btn btn-ghost btn-sm" style="text-decoration:none;" href="${escapeHTML(links.rawUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">Raw ↗</a>
        </div>
      `;
      row.querySelector('[data-ccopy]').onclick = (e) => {
        e.stopPropagation();
        copyText(links.primaryUrl, 'CDN link');
      };
      row.onclick = async () => {
        DOM.cmdPaletteModal.hidden = true;
        state.repoPath = folder;
        switchView('manage');
        await loadRepoFiles();
        const found = state.repoFiles.find((f) => f.path === item.path);
        if (found) openInspector(found);
      };
      DOM.cmdResults.appendChild(row);
    });
  }

  /* ============================================================
     Settings, Test Connection & Data Import/Export
     ============================================================ */
  function buildExportPayload() {
    return {
      ghToken: state.token,
      ghRepo: state.repo,
      ghFolder: state.folder,
      ghBranch: state.branch,
      ghPagesUrl: state.pagesUrl,
      ghTheme: state.theme,
      ghHistory: state.history,
      ghProfiles: state.profiles,
      ghPrefs: state.prefs
    };
  }

  function applyImportedPayload(data) {
    if (!data || typeof data !== 'object') throw new Error('Invalid backup object.');
    if (data.ghToken !== undefined) { state.token = data.ghToken; localStorage.setItem(STORAGE.token, data.ghToken); }
    if (data.ghRepo !== undefined) { state.repo = data.ghRepo; localStorage.setItem(STORAGE.repo, data.ghRepo); }
    if (data.ghFolder !== undefined) { state.folder = data.ghFolder; localStorage.setItem(STORAGE.folder, data.ghFolder); }
    if (data.ghBranch !== undefined) { state.branch = data.ghBranch; localStorage.setItem(STORAGE.branch, data.ghBranch); }
    if (data.ghPagesUrl !== undefined) { state.pagesUrl = data.ghPagesUrl; localStorage.setItem(STORAGE.pagesUrl, data.ghPagesUrl); }
    if (data.ghTheme !== undefined) applyTheme(data.ghTheme);
    if (Array.isArray(data.ghHistory)) { state.history = data.ghHistory; saveHistory(); }
    if (Array.isArray(data.ghProfiles)) { state.profiles = data.ghProfiles; saveProfiles(); }
    if (data.ghPrefs && typeof data.ghPrefs === 'object') { state.prefs = { ...state.prefs, ...data.ghPrefs }; savePrefs(); }
    syncSettingsInputs();
    renderBranchSelector();
    renderProfiles();
    renderHistory();
    updateSetupBanner();
  }

  function openDataModal() {
    DOM.dataTextarea.value = JSON.stringify(buildExportPayload(), null, 2);
    DOM.dataModal.hidden = false;
  }

  async function testConnection() {
    const token = DOM.tokenInput.value.trim();
    const repo = DOM.repoInput.value.trim();
    if (!token || !repo) {
      DOM.connectionResult.hidden = false;
      DOM.connectionResult.className = 'connection-result err';
      DOM.connectionResult.textContent = 'Enter both a Personal Access Token and owner/repo first.';
      return;
    }

    state.token = token;
    state.repo = repo;
    localStorage.setItem(STORAGE.token, token);
    localStorage.setItem(STORAGE.repo, repo);
    DOM.testConnBtn.disabled = true;
    DOM.connectionResult.hidden = false;
    DOM.connectionResult.className = 'connection-result';
    DOM.connectionResult.textContent = 'Checking connection with GitHub…';

    try {
      const [user, repoInfo] = await Promise.all([
        ghRequest('/user'),
        ghRequest(`/repos/${repo}`)
      ]);
      DOM.connectionResult.className = 'connection-result ok';
      DOM.connectionResult.innerHTML = `
        <strong>Connected as ${escapeHTML(user.login)}</strong><br>
        ${escapeHTML(repoInfo.full_name)} · ${repoInfo.private ? 'Private' : 'Public'} · default branch <code>${escapeHTML(repoInfo.default_branch)}</code> · ${formatBytes((repoInfo.size || 0) * 1024)}
      `;
      state.branch = repoInfo.default_branch || state.branch;
      localStorage.setItem(STORAGE.branch, state.branch);
      updateSetupBanner();
      await loadBranches(true);
    } catch (err) {
      DOM.connectionResult.className = 'connection-result err';
      DOM.connectionResult.textContent = err.message;
    } finally {
      DOM.testConnBtn.disabled = false;
    }
  }

  /* ============================================================
     Web Share Target (Service Worker Handoff)
     ============================================================ */
  async function checkSharedFiles(swReady) {
    await swReady;
    if (!('caches' in window)) return;
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get('shared');
    if (!shareId) return;

    try {
      const cache = await caches.open('gh-uploader-shared');
      const metaKey = new URL(`./__gh_shared__/${shareId}/meta`, window.location.href).href;
      const metaRes = await cache.match(metaKey);
      if (!metaRes) {
        toast('Shared file could not be loaded. Try sharing again.', 'error');
        return;
      }

      const meta = await metaRes.json();
      const received = [];
      for (let i = 0; i < meta.keys.length; i++) {
        const res = await cache.match(meta.keys[i]);
        if (!res) continue;
        const blob = await res.blob();
        let name = (meta.names && meta.names[i]) || '';
        const type = (meta.types && meta.types[i]) || blob.type || 'application/octet-stream';
        if (!name || name === 'blob') {
          const ext = type.includes('/') ? type.split('/')[1].split(';')[0] : 'bin';
          name = `shared_${Date.now()}_${i}.${ext}`;
        }
        received.push(new File([blob], name, { type }));
      }

      await Promise.all(meta.keys.map((k) => cache.delete(k)));
      await cache.delete(metaKey);
      history.replaceState({}, document.title, './');

      if (received.length > 0) {
        switchView('upload');
        await addFilesToQueue(received);
      }
    } catch (err) {
      console.error('Error reading shared files:', err);
      toast('Unable to load shared file.', 'error');
    }
  }

  /* ============================================================
     PWA Install & Online Status
     ============================================================ */
  function setupPwa() {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

    if (!isStandalone && isIOS) {
      DOM.installBtn.hidden = false;
      DOM.installBtn.querySelector('span').textContent = 'Install on iOS';
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      if (!isStandalone) {
        DOM.installBtn.hidden = false;
        DOM.installBtn.querySelector('span').textContent = 'Install Desktop App';
      }
    });

    window.addEventListener('appinstalled', () => {
      state.deferredInstallPrompt = null;
      DOM.installBtn.hidden = true;
      toast('GH Uploader installed', 'success');
    });

    DOM.installBtn.addEventListener('click', async () => {
      if (state.deferredInstallPrompt) {
        state.deferredInstallPrompt.prompt();
        const { outcome } = await state.deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
          state.deferredInstallPrompt = null;
          DOM.installBtn.hidden = true;
        }
        return;
      }
      if (isIOS) {
        showInfoModal(
          'Install on iPhone or iPad',
          `<p style="margin:0;line-height:1.6;">1. Tap the <strong>Share</strong> button in Safari.<br>2. Choose <strong>Add to Home Screen</strong>.<br>3. Open GH Uploader from your home screen.</p>`
        );
      }
    });

    const syncOnline = () => {
      DOM.offlineBanner.hidden = navigator.onLine;
    };
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    syncOnline();
  }

  /* ============================================================
     Event Wiring
     ============================================================ */
  function bindEvents() {
    // Nav
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    DOM.setupBannerBtn.onclick = () => switchView('settings');
    DOM.sidebarConfigureBtn.onclick = () => switchView('settings');
    DOM.historyGotoUploadBtn.onclick = () => switchView('upload');

    // Theme
    document.querySelectorAll('.theme-btn').forEach((btn) => {
      btn.onclick = () => applyTheme(btn.dataset.themeChoice);
    });
    DOM.mobileThemeBtn.onclick = () => {
      const order = ['light', 'dark', 'black'];
      applyTheme(order[(order.indexOf(state.theme) + 1) % order.length]);
    };

    // Sidebar repo & branch
    DOM.profileSwitcher.addEventListener('change', (e) => {
      if (e.target.value !== '') applyProfile(Number(e.target.value));
    });
    DOM.branchSelector.addEventListener('change', (e) => {
      state.branch = e.target.value;
      localStorage.setItem(STORAGE.branch, state.branch);
      if (state.view === 'manage') loadRepoFiles();
      toast(`Switched branch to ${state.branch}`, 'info');
    });
    DOM.refreshBranchesBtn.onclick = () => loadBranches(false);

    // Command palette
    DOM.cmdPaletteBtn.onclick = openCommandPalette;
    DOM.cmdCloseBtn.onclick = () => { DOM.cmdPaletteModal.hidden = true; };
    DOM.cmdPaletteModal.addEventListener('click', (e) => {
      if (e.target === DOM.cmdPaletteModal) DOM.cmdPaletteModal.hidden = true;
    });
    DOM.cmdSearchInput.addEventListener('input', renderCommandResults);
    DOM.cmdRefreshBtn.onclick = loadRepoTreeIndex;

    // Replace file in-place
    DOM.replaceFileInput.addEventListener('change', async (e) => {
      const target = state.replaceTargetFile;
      const newFile = e.target.files?.[0];
      state.replaceTargetFile = null;
      if (!target || !newFile) return;
      DOM.managerStatus.textContent = `Replacing ${target.name}…`;
      try {
        await uploadSingleToGitHub(newFile, target.path, `Replace ${target.path}`, { conflictMode: 'overwrite' });
        toast(`Replaced ${target.path}`, 'success');
        await loadRepoFiles();
        const refreshed = state.repoFiles.find((f) => f.path === target.path);
        if (refreshed) openInspector(refreshed);
      } catch (err) {
        toast(`Replace failed: ${err.message}`, 'error');
      } finally {
        DOM.managerStatus.textContent = '';
      }
    });

    // Shortcuts modal
    DOM.shortcutsBtn.onclick = () => {
      showInfoModal(
        'Keyboard Shortcuts',
        `<div class="shortcut-table">
          <div class="shortcut-row"><span>Quick find any repo file</span><span><kbd>Ctrl</kbd> + <kbd>K</kbd></span></div>
          <div class="shortcut-row"><span>Switch views</span><span><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd></span></div>
          <div class="shortcut-row"><span>Previous / next file in inspector</span><span><kbd>←</kbd> <kbd>→</kbd></span></div>
          <div class="shortcut-row"><span>Upload staged queue</span><span><kbd>Ctrl</kbd> + <kbd>Enter</kbd></span></div>
          <div class="shortcut-row"><span>Paste image from clipboard</span><span><kbd>Ctrl</kbd> + <kbd>V</kbd></span></div>
          <div class="shortcut-row"><span>Focus search</span><span><kbd>/</kbd></span></div>
          <div class="shortcut-row"><span>Refresh current folder</span><span><kbd>R</kbd></span></div>
          <div class="shortcut-row"><span>Close modal or inspector</span><span><kbd>Esc</kbd></span></div>
        </div>`
      );
    };

    // Data backup modal
    DOM.openDataBtn.onclick = openDataModal;
    DOM.settingsOpenDataBtn.onclick = openDataModal;
    DOM.dataCloseBtn.onclick = () => { DOM.dataModal.hidden = true; };
    DOM.copyDataBtn.onclick = () => copyText(DOM.dataTextarea.value, 'Backup JSON');
    DOM.importDataBtn.onclick = () => {
      try {
        applyImportedPayload(JSON.parse(DOM.dataTextarea.value));
        DOM.dataModal.hidden = true;
        toast('Backup imported successfully', 'success');
      } catch (err) {
        toast(`Invalid JSON: ${err.message}`, 'error');
      }
    };

    // Dialog / Preview / Editor closes
    DOM.dialogCloseBtn.onclick = () => closeDialog(null);
    DOM.dialogModal.addEventListener('click', (e) => {
      if (e.target === DOM.dialogModal) closeDialog(null);
    });
    DOM.previewCloseBtn.onclick = () => { DOM.previewModal.hidden = true; };
    DOM.previewModal.addEventListener('click', (e) => {
      if (e.target === DOM.previewModal) DOM.previewModal.hidden = true;
    });
    DOM.editorCloseBtn.onclick = () => { DOM.editorModal.hidden = true; };
    DOM.editorCancelBtn.onclick = () => { DOM.editorModal.hidden = true; };
    DOM.editorSaveBtn.onclick = saveEditorFile;

    // Upload dropzone & file selection
    DOM.browseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      DOM.fileInput.click();
    });
    DOM.dropzone.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      DOM.fileInput.click();
    });
    DOM.dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        DOM.fileInput.click();
      }
    });
    DOM.fileInput.addEventListener('change', async () => {
      if (DOM.fileInput.files.length) {
        await addFilesToQueue(DOM.fileInput.files);
        DOM.fileInput.value = '';
      }
    });

    // Global drag & drop (Upload stages; Repo uploads directly to current folder)
    let dragDepth = 0;
    window.addEventListener('dragenter', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
      e.preventDefault();
      dragDepth++;
      if (state.view === 'manage') DOM.repoDropOverlay.hidden = false;
      else if (state.view === 'upload') DOM.dropzone.classList.add('drag-over');
    });
    window.addEventListener('dragover', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
      e.preventDefault();
    });
    window.addEventListener('dragleave', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        DOM.repoDropOverlay.hidden = true;
        DOM.dropzone.classList.remove('drag-over');
      }
    });
    window.addEventListener('drop', async (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
      e.preventDefault();
      dragDepth = 0;
      DOM.repoDropOverlay.hidden = true;
      DOM.dropzone.classList.remove('drag-over');
      if (state.view === 'manage') {
        await directUploadToCurrentFolder(e.dataTransfer.files);
      } else {
        if (state.view !== 'upload') switchView('upload');
        await addFilesToQueue(e.dataTransfer.files);
      }
    });

    // Paste image
    DOM.pasteBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        const items = await navigator.clipboard.read();
        const pasted = [];
        for (const clip of items) {
          for (const type of clip.types) {
            if (type.startsWith('image/')) {
              const blob = await clip.getType(type);
              const ext = type.split('/')[1] || 'png';
              pasted.push(new File([blob], `pasted_${Date.now()}.${ext}`, { type }));
              break;
            }
          }
        }
        if (pasted.length) await addFilesToQueue(pasted);
        else toast('No image found in clipboard.', 'info');
      } catch {
        toast('Clipboard read blocked — press Ctrl+V / Cmd+V directly.', 'info');
      }
    });

    document.addEventListener('paste', async (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.clipboardData && e.clipboardData.files.length > 0) {
        e.preventDefault();
        if (state.view !== 'upload') switchView('upload');
        await addFilesToQueue(e.clipboardData.files);
      }
    });

    DOM.addUrlBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleImportFromUrl();
    });

    DOM.clearQueueBtn.onclick = () => {
      state.queue.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        if (item.origPreviewUrl && item.origPreviewUrl !== item.previewUrl) URL.revokeObjectURL(item.origPreviewUrl);
      });
      state.queue = [];
      renderQueue();
    };

    // Upload options
    DOM.folderInput.addEventListener('change', () => {
      state.folder = normalizeFolder(DOM.folderInput.value);
      localStorage.setItem(STORAGE.folder, state.folder);
    });
    DOM.commitMsgInput.addEventListener('change', () => {
      state.prefs.commitMessage = DOM.commitMsgInput.value.trim() || 'Upload {filename}';
      savePrefs();
    });
    DOM.conflictMode.addEventListener('change', () => {
      state.prefs.conflictMode = DOM.conflictMode.value;
      savePrefs();
    });
    DOM.filenameRule.addEventListener('change', () => {
      state.prefs.filenameRule = DOM.filenameRule.value;
      savePrefs();
      reprocessQueue();
    });
    DOM.filenamePrefix.addEventListener('change', () => {
      state.prefs.filenamePrefix = DOM.filenamePrefix.value.trim();
      savePrefs();
      reprocessQueue();
    });
    DOM.autoCopyLink.addEventListener('change', () => {
      state.prefs.autoCopyLink = DOM.autoCopyLink.checked;
      savePrefs();
    });
    DOM.compCb.addEventListener('change', () => {
      state.prefs.compressionEnabled = DOM.compCb.checked;
      DOM.compOpts.hidden = !DOM.compCb.checked;
      savePrefs();
      reprocessQueue();
    });
    DOM.compFormat.addEventListener('change', () => {
      state.prefs.compressionFormat = DOM.compFormat.value;
      savePrefs();
      reprocessQueue();
    });
    DOM.maxWidth.addEventListener('change', () => {
      state.prefs.maxWidth = Number(DOM.maxWidth.value) || 0;
      savePrefs();
      reprocessQueue();
    });
    DOM.compQuality.addEventListener('input', () => {
      DOM.qualVal.textContent = `${DOM.compQuality.value}%`;
    });
    DOM.compQuality.addEventListener('change', () => {
      state.prefs.compressionQuality = Number(DOM.compQuality.value) || 82;
      savePrefs();
      reprocessQueue();
    });
    DOM.uploadBtn.onclick = () => runQueueUpload();

    // Repository controls
    DOM.repoUpBtn.onclick = () => {
      const parts = state.repoPath.split('/').filter(Boolean);
      parts.pop();
      state.repoPath = parts.join('/');
      closeInspector();
      loadRepoFiles();
    };
    DOM.newFolderBtn.onclick = createNewFolder;
    DOM.newFileBtn.onclick = openNewTextFileEditor;
    DOM.refreshDirBtn.onclick = loadRepoFiles;
    DOM.repoSearch.addEventListener('input', (e) => {
      state.repoSearch = e.target.value;
      renderRepoFiles();
    });
    DOM.repoSort.addEventListener('change', (e) => {
      state.repoSort = e.target.value;
      renderRepoFiles();
    });
    document.querySelectorAll('#repo-type-filter .seg-btn').forEach((btn) => {
      btn.onclick = () => {
        state.repoFilter = btn.dataset.filter;
        document.querySelectorAll('#repo-type-filter .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderRepoFiles();
      };
    });
    document.querySelectorAll('[data-repo-layout]').forEach((btn) => {
      btn.onclick = () => {
        state.prefs.repoLayout = btn.dataset.repoLayout;
        savePrefs();
        document.querySelectorAll('[data-repo-layout]').forEach((b) => b.classList.toggle('active', b === btn));
        renderRepoFiles();
      };
    });
    DOM.selectAllCb.addEventListener('change', (e) => {
      state.selectedPaths.clear();
      if (e.target.checked) {
        getFilteredRepoFiles().filter((f) => f.type === 'file').forEach((f) => state.selectedPaths.add(f.path));
      }
      renderRepoFiles();
      updateBulkBar();
    });
    DOM.closeInspectorBtn.onclick = closeInspector;

    // Bulk actions
    DOM.bulkClearBtn.onclick = () => {
      state.selectedPaths.clear();
      DOM.selectAllCb.checked = false;
      renderRepoFiles();
      updateBulkBar();
    };
    DOM.bulkCopyLinksBtn.onclick = () => {
      const urls = state.repoFiles
        .filter((f) => state.selectedPaths.has(f.path))
        .map((f) => buildFileLinks(f.path, f.download_url).primaryUrl);
      copyText(urls.join('\n'), `${urls.length} link(s)`);
    };
    DOM.bulkCopyMdBtn.onclick = () => {
      const mds = state.repoFiles
        .filter((f) => state.selectedPaths.has(f.path))
        .map((f) => buildFileLinks(f.path, f.download_url).markdown);
      copyText(mds.join('\n'), `${mds.length} Markdown snippet(s)`);
    };
    DOM.bulkMoveBtn.onclick = runBulkMove;
    DOM.bulkDeleteBtn.onclick = runBulkDelete;

    // History controls
    DOM.historySearch.addEventListener('input', (e) => {
      state.historySearch = e.target.value;
      renderHistory();
    });
    document.querySelectorAll('#history-type-filter .seg-btn').forEach((btn) => {
      btn.onclick = () => {
        state.historyFilter = btn.dataset.hfilter;
        document.querySelectorAll('#history-type-filter .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderHistory();
      };
    });
    document.querySelectorAll('[data-history-layout]').forEach((btn) => {
      btn.onclick = () => {
        state.prefs.historyLayout = btn.dataset.historyLayout;
        savePrefs();
        document.querySelectorAll('[data-history-layout]').forEach((b) => b.classList.toggle('active', b === btn));
        renderHistory();
      };
    });
    DOM.exportHistoryMdBtn.onclick = () => {
      const items = getFilteredHistoryItems();
      if (!items.length) return toast('No history entries to copy.', 'info');
      const lines = items.map((item) => {
        const name = item.filename || (item.url || '').split('/').pop() || 'file';
        const kind = getFileKind(name, item.type || '');
        return kind === 'image' ? `![${name}](${item.url})` : `- [${name}](${item.url})`;
      });
      copyText(lines.join('\n'), `${items.length} Markdown item(s)`);
    };
    DOM.exportHistoryCsvBtn.onclick = () => {
      const items = getFilteredHistoryItems();
      if (!items.length) return toast('No history entries to export.', 'info');
      const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const rows = [
        ['filename', 'size_bytes', 'type', 'date', 'repo', 'cdn_url', 'raw_url'].join(','),
        ...items.map((item) => [
          csvEsc(item.filename || ''),
          csvEsc(item.size || 0),
          csvEsc(item.type || ''),
          csvEsc(item.date || ''),
          csvEsc(item.repo || ''),
          csvEsc(item.url || ''),
          csvEsc(item.rawUrl || getRawUrlFromAny(item.url || ''))
        ].join(','))
      ];
      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gh-uploader-history-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Exported history CSV', 'success');
    };
    DOM.clearHistoryBtn.onclick = async () => {
      if (state.history.length === 0) return;
      const ok = await showConfirm({
        title: 'Clear Upload History',
        message: 'Remove all saved entries from your local upload history? Files in GitHub will not be deleted.',
        confirmLabel: 'Clear History',
        danger: true
      });
      if (!ok) return;
      state.history = [];
      saveHistory();
      renderHistory();
      toast('History cleared', 'info');
    };

    // Settings controls
    DOM.toggleTokenBtn.onclick = () => {
      const showing = DOM.tokenInput.type === 'text';
      DOM.tokenInput.type = showing ? 'password' : 'text';
      DOM.toggleTokenBtn.textContent = showing ? 'Show' : 'Hide';
    };
    DOM.saveSettingsBtn.onclick = () => {
      state.token = DOM.tokenInput.value.trim();
      state.repo = DOM.repoInput.value.trim();
      state.pagesUrl = DOM.pagesUrlInput.value.trim();
      localStorage.setItem(STORAGE.token, state.token);
      localStorage.setItem(STORAGE.repo, state.repo);
      localStorage.setItem(STORAGE.pagesUrl, state.pagesUrl);
      state.repoFiles = [];
      updateSetupBanner();
      renderProfileSwitcher();
      loadBranches(true);
      toast('Connection settings saved', 'success');
    };
    DOM.testConnBtn.onclick = testConnection;
    DOM.saveProfileBtn.onclick = async () => {
      const repo = DOM.repoInput.value.trim() || state.repo;
      if (!repo) return toast('Enter a repository first.', 'error');
      const label = await showPrompt({
        title: 'Save Repository Profile',
        label: 'Profile label',
        value: repo.split('/').pop() || repo,
        confirmLabel: 'Save Profile'
      });
      if (!label) return;
      state.profiles.push({
        label,
        repo,
        branch: state.branch || 'main',
        folder: state.folder || '',
        pagesUrl: DOM.pagesUrlInput.value.trim() || state.pagesUrl
      });
      saveProfiles();
      renderProfiles();
      toast(`Saved profile "${label}"`, 'success');
    };

    DOM.exportFileBtn.onclick = () => {
      const blob = new Blob([JSON.stringify(buildExportPayload(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gh-uploader-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Downloaded JSON backup', 'success');
    };
    DOM.importFileBtn.onclick = () => DOM.importFileInput.click();
    DOM.importFileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        applyImportedPayload(JSON.parse(await file.text()));
        toast('Backup restored from file', 'success');
      } catch (err) {
        toast(`Import failed: ${err.message}`, 'error');
      }
      e.target.value = '';
    });

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCommandPalette();
        return;
      }

      if (e.key === 'Escape') {
        if (!DOM.cmdPaletteModal.hidden) { DOM.cmdPaletteModal.hidden = true; return; }
        if (!DOM.dialogModal.hidden) return closeDialog(null);
        if (!DOM.previewModal.hidden) { DOM.previewModal.hidden = true; return; }
        if (!DOM.editorModal.hidden) { DOM.editorModal.hidden = true; return; }
        if (!DOM.dataModal.hidden) { DOM.dataModal.hidden = true; return; }
        if (!DOM.inspector.hidden) return closeInspector();
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && state.view === 'upload') {
        e.preventDefault();
        runQueueUpload();
        return;
      }

      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '1') switchView('upload');
      else if (e.key === '2') switchView('manage');
      else if (e.key === '3') switchView('history');
      else if (e.key === '4') switchView('settings');
      else if (e.key === 'ArrowLeft' && state.view === 'manage' && !DOM.inspector.hidden) {
        e.preventDefault();
        stepInspector(-1);
      } else if (e.key === 'ArrowRight' && state.view === 'manage' && !DOM.inspector.hidden) {
        e.preventDefault();
        stepInspector(1);
      } else if (e.key === '/') {
        if (state.view === 'manage') { e.preventDefault(); DOM.repoSearch.focus(); }
        else if (state.view === 'history') { e.preventDefault(); DOM.historySearch.focus(); }
      } else if ((e.key === 'r' || e.key === 'R') && state.view === 'manage') {
        loadRepoFiles();
      }
    });
  }

  /* ============================================================
     Bootstrap
     ============================================================ */
  function init() {
    applyTheme(state.theme);
    syncSettingsInputs();
    renderBranchSelector();
    renderProfiles();
    renderQueue();
    renderHistory();
    updateSetupBanner();

    // Sync layout toggle buttons from saved prefs
    document.querySelectorAll('[data-repo-layout]').forEach((b) => {
      b.classList.toggle('active', b.dataset.repoLayout === state.prefs.repoLayout);
    });
    document.querySelectorAll('[data-history-layout]').forEach((b) => {
      b.classList.toggle('active', b.dataset.historyLayout === state.prefs.historyLayout);
    });

    const swReady = 'serviceWorker' in navigator
      ? navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
          .then((reg) => reg.update().catch(() => {}))
          .then(() => navigator.serviceWorker.ready)
          .catch(() => null)
      : Promise.resolve(null);

    bindEvents();
    setupPwa();

    // Handle shortcut query ?view=manage|history|settings|upload
    const urlView = new URLSearchParams(window.location.search).get('view');
    if (urlView && VIEW_META[urlView]) switchView(urlView);

    if (state.token && state.repo) loadBranches(true);
    checkSharedFiles(swReady);
  }

  document.addEventListener('DOMContentLoaded', init);
})();

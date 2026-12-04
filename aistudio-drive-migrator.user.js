// ==UserScript==
// @name         Google AI Studio — 1-Click Account Migrator
// @name:ru      Google AI Studio — Мигратор аккаунтов в 1 клик
// @namespace    https://github.com/aistudio-migrator
// @version      1
// @description  1-click migration of Google AI Studio prompts, media attachments, and original Updated timestamps between Google accounts directly in Google Drive.
// @description:ru Перенос промптов Google AI Studio, вложений и оригинальных дат между аккаунтами Google в 1 клик прямо внутри Google Drive.
// @match        https://drive.google.com/*
// @noframes
// @run-at       document-start
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
  'use strict';

  if (window.top !== window.self) return;

  const FOLDER_NAME = 'Google AI Studio';
  const STORAGE_LAST_SENDER = 'aistudio_migrator_last_sender_v1';
  const STORAGE_ORIG_DATES  = 'aistudio_migrator_orig_dates_v1';
  const STORAGE_INFLIGHT    = 'aistudio_migrator_inflight_v1';
  const STORAGE_LANG        = 'aistudio_migrator_lang_v1';

  const PROFILES = {
    safe: { sendConc: 3, recvConc: 3, jitterMin: 280, jitterMax: 520 },
    fast: { sendConc: 6, recvConc: 8, jitterMin: 60,  jitterMax: 150 }
  };

  // ==================== BILINGUAL I18N (EN / RU) ====================
  const I18N = {
    en: {
      pill: '⚡ AI Studio Migrator',
      title: '⚡ AI Studio Migrator v1',
      initBadge: '⏳ Initializing Drive session...',
      probingBadge: u => `🟡 Checking Drive session (u/${u})...`,
      emailLabel: 'Other account email (send to / receive from):',
      emailPlaceholder: 'account@gmail.com',
      fastModeLabel: '⚡ Fast mode (6–8 threads; unchecked = 🐢 3 threads, prevents Google QR logout)',
      btnSend: '1. Send All →',
      btnRecv: '2. Receive + Dates ←',
      btnDates: '⏳ Restore Dates',
      btnClean: '🧹 Dedupe + Binary',
      btnDetach: '🔓 Remove Old Access',
      btnStop: 'Stop',
      readyStatus: 'Ready.',
      autoFilledSender: email => `Auto-filled sender (${email}). Click "2. Receive + Dates ←"!`,
      stoppingStatus: 'Stopping active workers...',
      errInvalidNewEmail: 'Enter a valid NEW account email!',
      errInvalidOldEmail: 'Enter a valid OLD account email!',
      errSameEmailSend: 'You entered the current account email — enter the NEW account email!',
      errSameEmailRecv: 'You are on the old account! Switch to the NEW Google Drive account.',
      errSameEmailDetach: 'You entered the current account email — enter the OLD account email to remove!',
      errFolderShare: code => `Failed to share "${FOLDER_NAME}" folder (HTTP ${code}). Check the recipient email and permissions.`,
      errNoSession: 'Drive session not found — refresh the tab (F5).',
      errAbout: code => `Failed to read /about (HTTP ${code}). Sign in or refresh the tab (F5).`,
      errNoFolder: name => `Folder "${name}" not found on this account!`,
      statusMerging: 'Merging Google AI Studio folders...',
      statusScanning: 'Scanning files...',
      statusSearchingFrom: email => `Searching shared folder & files from ${email}...`,
      logMergingDups: (n, name) => `Merging ${n} duplicate "${name}" folder(s)...`,
      logSkippedNested: (n, name) => `ℹ️ Skipped ${n} nested "${name}" folder(s) outside My Drive root (use "🧹 Dedupe + Binary" to merge them too).`,
      logMergedOk: '✓ Duplicate folders merged.',
      logModeSafe: n => `🐢 Safe (${n} threads)`,
      logModeFast: n => `⚡ Fast (${n} threads)`,
      logSendSummary: (mode, todo, pending, done) => `Mode: ${mode} | To send: ${todo} | Already pending: ${pending} | Transferred: ${done}`,
      progSend: (d, t, ok, err) => `Sending: ${d}/${t} (OK: ${ok}, err: ${err})`,
      progRecv: (d, t, acc, mv, err) => `Receiving + dates: ${d}/${t} (accepted: ${acc}, in folder: ${mv}, err: ${err})`,
      progDates: (d, t, fix) => `Restoring dates: ${d}/${t} (fixed: ${fix})`,
      progClean: (d, t) => `Cleaning Binary duplicates: ${d}/${t}`,
      progDetach: (d, t, rm) => `Removing old access: ${d}/${t} (removed: ${rm})`,
      cb401Log: '🔒 Circuit breaker (401): Google reset the session (security/QR check). All workers stopped.',
      cb401SendStatus: ok => `🔒 Google reset the session (401). Complete sign-in, refresh (F5), and run again (invited so far: ${ok}).`,
      cb401RecvStatus: mv => `🔒 Google reset the session (401 — QR/phone check). Migrated so far: ${mv}. Sign in, refresh (F5), and click again to resume!`,
      cb401Generic: fix => `🔒 Session reset (401). Processed: ${fix}. Refresh (F5) and retry.`,
      stoppedSend: (ok, err) => `⏹️ Stopped (invited: ${ok}, errors: ${err})`,
      stoppedRecv: (acc, mv, err) => `⏹️ Stopped (accepted: ${acc}, in folder+dated: ${mv}, errors: ${err})`,
      stoppedGeneric: n => `⏹️ Stopped (processed: ${n})`,
      doneSend: (ok, pend, err) => `Done! Invited: ${ok} (+${pend} pending) | Errors: ${err}. On NEW Drive check Spam -> "Not spam", then click "2. Receive + Dates ←"!`,
      doneRecv: (acc, mine, mv, skip, err) => `Done! Accepted: ${acc} | Already owned: ${mine} | In folder+dated: ${mv} | Skipped (no invite): ${skip} | Errors: ${err}`,
      doneDates: (fix, ok, err) => `Dates restored: ${fix} | Already accurate: ${ok} | Errors: ${err}`,
      doneClean: n => `Folders merged! Trashed dead Binary duplicates: ${n}`,
      doneDetach: (rm, sk) => `Old account removed from ${rm} file(s) (already clean: ${sk}, dates preserved)!`,
      logFoundCounts: (name, email, fc, inside, root, rec) => `📂 "${name}" folders from ${email}: ${fc} (files inside: ${inside}) | In Shared root: ${root} | Resumed in-flight: ${rec}`,
      logQuota: (free, need, cnt) => `💾 Free space: ${free} MB | To migrate: ~${need} MB | Candidates: ${cnt}`,
      logQuotaLow: (free, need) => `⚠️ Low Drive quota: ~${need} MB needed, only ${free} MB free — migration may fail partway!`,
      logOtherSenders: list => `💡 Found "${FOLDER_NAME}" folders from other senders: ${list}`,
      statusNothingFound: email => `No files found from ${email}! Check Drive "Spam" folder on the left -> click "Not spam", then try again.`,
      logUnmountedEmpty: '🧹 Empty old shared folder automatically removed from Shared with me.'
    },
    ru: {
      pill: '⚡ AI Studio Migrator',
      title: '⚡ AI Studio Migrator v1',
      initBadge: '⏳ Инициализация сессии Drive...',
      probingBadge: u => `🟡 Проверка сессии Drive (u/${u})...`,
      emailLabel: 'Email второго аккаунта (куда отправить / от кого принять):',
      emailPlaceholder: 'account@gmail.com',
      fastModeLabel: '⚡ Быстрый режим (6–8 потоков; без галки — 🐢 3 потока, без сброса на QR)',
      btnSend: '1. Отправить →',
      btnRecv: '2. Принять + Даты ←',
      btnDates: '⏳ Починить даты',
      btnClean: '🧹 Папки + Binary',
      btnDetach: '🔓 Отвязать старый акк',
      btnStop: 'Стоп',
      readyStatus: 'Готово к работе.',
      autoFilledSender: email => `Подставлен отправитель (${email}). Жми «2. Принять + Даты ←»!`,
      stoppingStatus: 'Остановка активных потоков...',
      errInvalidNewEmail: 'Введите корректный email НОВОГО аккаунта!',
      errInvalidOldEmail: 'Введите корректный email СТАРОГО аккаунта!',
      errSameEmailSend: 'Введён email текущего аккаунта — укажите email НОВОГО аккаунта!',
      errSameEmailRecv: 'Вы на старом аккаунте! Переключитесь на НОВЫЙ аккаунт Google Drive.',
      errSameEmailDetach: 'Введён email текущего аккаунта — укажите email СТАРОГО аккаунта для отвязки!',
      errFolderShare: code => `Не удалось расшарить папку «${FOLDER_NAME}» (HTTP ${code}). Проверьте email получателя и права доступа.`,
      errNoSession: 'Сессия Drive не найдена — обновите вкладку (F5).',
      errAbout: code => `Не удалось прочитать /about (HTTP ${code}). Войдите или обновите вкладку (F5).`,
      errNoFolder: name => `Папка «${name}» на этом аккаунте не найдена!`,
      statusMerging: 'Слияние папок Google AI Studio...',
      statusScanning: 'Сканирование файлов...',
      statusSearchingFrom: email => `Поиск расшаренной папки и файлов от ${email}...`,
      logMergingDups: (n, name) => `Слияние ${n} дубл. папок «${name}» в главную...`,
      logSkippedNested: (n, name) => `ℹ️ Пропущено вложенных папок «${name}» вне корня Диска: ${n} (для их слияния используйте «🧹 Папки + Binary»).`,
      logMergedOk: '✓ Дубли папок слиты в одну.',
      logModeSafe: n => `🐢 Щадящий (${n} потока)`,
      logModeFast: n => `⚡ Быстрый (${n} потоков)`,
      logSendSummary: (mode, todo, pending, done) => `Режим: ${mode} | К отправке: ${todo} | Уже ждут: ${pending} | Переданы: ${done}`,
      progSend: (d, t, ok, err) => `Отправка: ${d}/${t} (OK: ${ok}, ош: ${err})`,
      progRecv: (d, t, acc, mv, err) => `Принятие + даты: ${d}/${t} (принято: ${acc}, в папке: ${mv}, ош: ${err})`,
      progDates: (d, t, fix) => `Восстановление дат: ${d}/${t} (исправлено: ${fix})`,
      progClean: (d, t) => `Чистка Binary-дублей: ${d}/${t}`,
      progDetach: (d, t, rm) => `Отвязка старого акка: ${d}/${t} (снято: ${rm})`,
      cb401Log: '🔒 Стоп-кран (401): Google сбросил сессию (проверка безопасности / QR). Все потоки остановлены.',
      cb401SendStatus: ok => `🔒 Google сбросил сессию (401). Пройдите проверку, обновите F5 и запустите снова (уже приглашено: ${ok}).`,
      cb401RecvStatus: mv => `🔒 Google сбросил сессию (401 — проверка QR/телефона). Успели перенести: ${mv}. Войдите, обновите F5 и нажмите снова — продолжит с остатка!`,
      cb401Generic: fix => `🔒 Сессия сброшена (401). Обработано: ${fix}. Обновите F5 и повторите.`,
      stoppedSend: (ok, err) => `⏹️ Остановлено (приглашено: ${ok}, ошибок: ${err})`,
      stoppedRecv: (acc, mv, err) => `⏹️ Остановлено (принято: ${acc}, в папке+даты: ${mv}, ошибок: ${err})`,
      stoppedGeneric: n => `⏹️ Остановлено (обработано: ${n})`,
      doneSend: (ok, pend, err) => `Готово! Приглашено: ${ok} (+${pend} уже ждали) | Ошибок: ${err}. На НОВОМ Drive проверьте Спам -> «Не спам», затем жмите «2. Принять + Даты ←»!`,
      doneRecv: (acc, mine, mv, skip, err) => `Готово! Принято: ${acc} | Уже своих: ${mine} | В папке+даты: ${mv} | Пропущено без инвайта: ${skip} | Ошибок: ${err}`,
      doneDates: (fix, ok, err) => `Даты восстановлены: ${fix} | Уже верные: ${ok} | Ошибок: ${err}`,
      doneClean: n => `Папки слиты! Убрано в корзину мёртвых Binary-дублей: ${n}`,
      doneDetach: (rm, sk) => `Старый аккаунт отвязан от ${rm} файлов (уже чистых: ${sk}, даты сохранены)!`,
      logFoundCounts: (name, email, fc, inside, root, rec) => `📂 Папок «${name}» от ${email}: ${fc} (внутри: ${inside}) | В корне Shared: ${root} | Докачка прерванных: ${rec}`,
      logQuota: (free, need, cnt) => `💾 Свободно: ${free} МБ | К переносу: ~${need} МБ | Кандидатов: ${cnt}`,
      logQuotaLow: (free, need) => `⚠️ Не хватает места на Диске: нужно ~${need} МБ, свободно ${free} МБ — часть файлов может не перенестись!`,
      logOtherSenders: list => `💡 В Shared with me найдены папки «${FOLDER_NAME}» от других адресов: ${list}`,
      statusNothingFound: email => `Файлы от ${email} не найдены! Проверьте раздел «Спам» (Spam) слева → нажмите «Не спам» и повторите.`,
      logUnmountedEmpty: '🧹 Пустая старая папка автоматически убрана из Shared with me.'
    }
  };

  function detectInitialLang() {
    try {
      const saved = localStorage.getItem(STORAGE_LANG);
      if (saved === 'en' || saved === 'ru') return saved;
    } catch (_) {}
    return /^ru\b/i.test(navigator.language || '') ? 'ru' : 'en';
  }

  let currentLang = detectInitialLang();
  const t = () => I18N[currentLang] || I18N.en;

  // ==================== SESSION CAPTURE & COLD START ====================
  const OrigXHR = window.XMLHttpRequest;
  const origOpen = OrigXHR.prototype.open;
  const origSetHeader = OrigXHR.prototype.setRequestHeader;
  const origSend = OrigXHR.prototype.send;
  const origFetch = window.fetch.bind(window);

  const session = {
    apiBase: 'https://clients6.google.com/drive/v2internal',
    capturedApiKey: null,
    validatedApiKey: null,
    authHeader: null,
    forceComputedAuth: false,
    capturedAuthUser: null,
    pageId: null,
    myEmail: null,
    rootFolderId: null,
    ready: false,
    probing: false
  };

  let running = false;
  let abortFlag = false;
  let authExpiredTripped = false;
  let consecutive401 = 0;
  let didAutoFillSender = false;

  window.addEventListener('beforeunload', e => {
    if (!running) return;
    e.preventDefault();
    e.returnValue = '';
  });

  function getActiveProfile() {
    return (ui.fastMode && ui.fastMode.checked) ? PROFILES.fast : PROFILES.safe;
  }

  function getActiveAuthUser() {
    const m = window.location.pathname.match(/\/u\/(\d+)\b/);
    if (m) return m[1];
    return session.capturedAuthUser || '0';
  }

  function escapeDriveQ(str) {
    return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  function loadJsonStorage(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; }
    catch (_) { return fallback; }
  }

  function saveOrigDatesMap(map) {
    try {
      const keys = Object.keys(map);
      if (keys.length > 5000) {
        for (let i = 0; i < keys.length - 5000; i++) delete map[keys[i]];
      }
      localStorage.setItem(STORAGE_ORIG_DATES, JSON.stringify(map));
    } catch (_) {}
  }

  function loadInflightMap(scopeKey) {
    const all = loadJsonStorage(STORAGE_INFLIGHT, {});
    const scoped = all[scopeKey];
    return (scoped && typeof scoped === 'object' && !Array.isArray(scoped)) ? { ...scoped } : {};
  }

  function saveInflightMap(scopeKey, map) {
    try {
      const all = loadJsonStorage(STORAGE_INFLIGHT, {});
      for (const k of Object.keys(all)) {
        if (!all[k] || typeof all[k] !== 'object' || Array.isArray(all[k])) delete all[k];
      }
      if (Object.keys(map).length > 0) all[scopeKey] = map;
      else delete all[scopeKey];
      localStorage.setItem(STORAGE_INFLIGHT, JSON.stringify(all));
    } catch (_) {}
  }

  function inspectCapturedRequest(url, headersArr, bodyText) {
    if (!url || !url.includes('clients6.google.com/')) return;
    const baseMatch = url.match(/^(https:\/\/clients6\.google\.com)\/(?:batch\/)?(drive\/v2[a-z0-9]*)/i);
    if (!baseMatch) return;

    const candidateBase = `${baseMatch[1]}/${baseMatch[2]}`;
    if (!session.apiBase || candidateBase.includes('v2internal')) {
      session.apiBase = candidateBase;
    }

    let foundKey = null;
    try { foundKey = new URL(url).searchParams.get('key'); } catch (_) {}
    if (!foundKey && typeof bodyText === 'string') {
      const bm = bodyText.match(/[?&]key=(AIza[0-9A-Za-z_-]{30,})/);
      if (bm) foundKey = bm[1];
    }

    for (const [k, v] of headersArr) {
      const lk = k.toLowerCase();
      if (lk === 'authorization' && v) {
        session.authHeader = v;
        session.forceComputedAuth = false;
      } else if (lk === 'x-goog-api-key' && v) foundKey = v;
      else if (lk === 'x-goog-authuser' && v !== '') session.capturedAuthUser = String(v);
      else if (lk === 'x-goog-pageid' && v) session.pageId = String(v);
    }

    if (foundKey) {
      session.capturedApiKey = foundKey;
      session.validatedApiKey = foundKey;
    }
    if (!session.ready || !session.myEmail) probeSession();
  }

  function collectDomApiKeyCandidates() {
    const preferred = [], fallback = [], seen = new Set();
    if (session.capturedApiKey) { preferred.push(session.capturedApiKey); seen.add(session.capturedApiKey); }
    const re = /AIza[0-9A-Za-z_-]{35}/g;
    for (const s of document.querySelectorAll('script')) {
      const txt = s.textContent || '';
      if (!txt.includes('AIza')) continue;
      const isDrive = /clients6|v2internal|drive\/v2/i.test(txt);
      let m;
      while ((m = re.exec(txt)) !== null) {
        if (seen.has(m[0])) continue;
        seen.add(m[0]);
        (isDrive ? preferred : fallback).push(m[0]);
      }
    }
    return [...preferred, ...fallback];
  }

  OrigXHR.prototype.open = function (method, url, ...rest) {
    this.__dUrl = String(url || '');
    this.__dHdrs = [];
    return origOpen.call(this, method, url, ...rest);
  };
  OrigXHR.prototype.setRequestHeader = function (k, v) {
    if (this.__dHdrs) this.__dHdrs.push([String(k), String(v)]);
    return origSetHeader.call(this, k, v);
  };
  OrigXHR.prototype.send = function (body) {
    const url = this.__dUrl;
    const hdrs = this.__dHdrs || [];
    this.__dHdrs = null;
    inspectCapturedRequest(url, hdrs, typeof body === 'string' ? body : null);
    return origSend.call(this, body);
  };

  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const hdrs = [];
    const appendHeaders = h => {
      if (!h) return;
      if (h instanceof Headers) h.forEach((v, k) => hdrs.push([k, v]));
      else if (Array.isArray(h)) h.forEach(([k, v]) => hdrs.push([String(k), String(v)]));
      else Object.entries(h).forEach(([k, v]) => hdrs.push([k, String(v)]));
    };
    if (typeof Request !== 'undefined' && input instanceof Request && input.headers) {
      appendHeaders(input.headers);
    }
    if (init && init.headers) {
      appendHeaders(init.headers);
    }
    inspectCapturedRequest(url, hdrs, init && typeof init.body === 'string' ? init.body : null);
    return origFetch(input, init);
  };

  // ==================== AUTH & HTTP ENGINE (DRIVE v2internal) ====================
  function getCookie(name) {
    const parts = ('; ' + document.cookie).split('; ' + name + '=');
    return parts.length >= 2 ? parts.pop().split(';').shift() : null;
  }

  async function sha1Hex(str) {
    const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async function computeFreshSapisidHeader() {
    const origin = window.location.origin;
    const ts = Math.floor(Date.now() / 1000);
    const sapisid = getCookie('SAPISID') || getCookie('__Secure-3PAPISID');
    const p1 = getCookie('__Secure-1PAPISID');
    const p3 = getCookie('__Secure-3PAPISID');
    const tokens = [];
    if (sapisid) tokens.push(`SAPISIDHASH ${ts}_${await sha1Hex(`${ts} ${sapisid} ${origin}`)}`);
    if (p1) tokens.push(`SAPISID1PHASH ${ts}_${await sha1Hex(`${ts} ${p1} ${origin}`)}`);
    if (p3) tokens.push(`SAPISID3PHASH ${ts}_${await sha1Hex(`${ts} ${p3} ${origin}`)}`);
    return tokens.join(' ');
  }

  async function buildAuthHeader() {
    const orig = session.authHeader;
    if (orig && orig.includes('_u') && !session.forceComputedAuth) return orig;
    return (await computeFreshSapisidHeader()) || orig || '';
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const jitter = (min, max) => sleep(min + Math.floor(Math.random() * Math.max(1, max - min)));

  async function rawDriveCall(method, path, apiKey, { params = {}, body = null } = {}) {
    const qs = new URLSearchParams();
    qs.set('supportsTeamDrives', 'true');
    if (method === 'GET' && path === '/files') {
      qs.set('includeTeamDriveItems', 'true');
    }
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    }
    qs.set('key', apiKey);
    const url = `${session.apiBase}${path}?${qs.toString()}`;

    const headers = {
      'Authorization': await buildAuthHeader(),
      'X-Goog-AuthUser': getActiveAuthUser()
    };
    if (session.pageId) headers['X-Goog-PageId'] = session.pageId;
    if (body !== null) headers['Content-Type'] = 'application/json; charset=UTF-8';

    const resp = await origFetch(url, {
      method,
      credentials: 'include',
      headers,
      body: body !== null ? JSON.stringify(body) : undefined
    });
    const text = await resp.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) {}
    return { ok: resp.ok, status: resp.status, data, text };
  }

  async function probeSession() {
    if (session.probing) return;
    const hasCookieAuth = Boolean(getCookie('SAPISID') || getCookie('__Secure-3PAPISID') || getCookie('__Secure-1PAPISID'));
    if (!session.authHeader && !hasCookieAuth) return;

    const candidates = collectDomApiKeyCandidates();
    if (candidates.length === 0) return;

    session.probing = true;
    try {
      for (const candidateKey of candidates) {
        try {
          let r = await rawDriveCall('GET', '/about', candidateKey, {
            params: { fields: 'user(emailAddress),rootFolderId,quotaBytesTotal,quotaBytesUsedAggregate' }
          });
          if (r.status === 401 && !session.forceComputedAuth) {
            session.forceComputedAuth = true;
            r = await rawDriveCall('GET', '/about', candidateKey, {
              params: { fields: 'user(emailAddress),rootFolderId,quotaBytesTotal,quotaBytesUsedAggregate' }
            });
          }
          if (r.ok && r.data && r.data.user && r.data.user.emailAddress) {
            session.validatedApiKey = candidateKey;
            session.myEmail = r.data.user.emailAddress.toLowerCase();
            session.rootFolderId = r.data.rootFolderId;
            session.ready = true;
            syncUI();
            return;
          }
        } catch (_) {}
      }
    } finally {
      session.probing = false;
      syncUI();
    }
  }

  async function driveReq(method, path, { params = {}, body = null, maxRetries = 4 } = {}) {
    if (authExpiredTripped) {
      return { ok: false, status: 401, data: null, text: 'Session expired (circuit breaker)' };
    }
    if (!session.ready || !session.validatedApiKey) await probeSession();
    const activeKey = session.capturedApiKey || session.validatedApiKey;
    if (!activeKey) throw new Error(t().errNoSession);

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (authExpiredTripped) {
        return { ok: false, status: 401, data: null, text: 'Session expired (circuit breaker)' };
      }
      if (attempt > 0) {
        await sleep(Math.min(900 * Math.pow(2, attempt - 1), 8000) + Math.floor(Math.random() * 350));
      }
      let r;
      try {
        r = await rawDriveCall(method, path, session.capturedApiKey || activeKey, { params, body });
      } catch (netErr) {
        if (attempt < maxRetries) continue;
        return { ok: false, status: 0, data: null, text: netErr.message || 'Network error' };
      }

      if (r.ok) {
        consecutive401 = 0;
        return r;
      }

      if (r.status === 401) {
        if (!session.forceComputedAuth && attempt === 0) {
          session.forceComputedAuth = true;
          continue;
        }
        consecutive401++;
        if (consecutive401 >= 3 && !authExpiredTripped) {
          authExpiredTripped = true;
          abortFlag = true;
          log(t().cb401Log);
        }
        return r;
      }

      const retryable = r.status === 429 || r.status >= 500 ||
        (r.status === 403 && /rateLimit|userRateLimitExceeded/i.test(r.text));
      if (retryable && attempt < maxRetries) continue;
      return r;
    }
    return { ok: false, status: 0, data: null, text: 'Max retries exceeded' };
  }

  async function runPool(items, concurrency, jitterRange, workerFn, onProgress) {
    let idx = 0, done = 0;
    const workers = Array.from({ length: Math.min(concurrency, items.length || 1) }, async () => {
      while (idx < items.length && !abortFlag) {
        const cur = idx++;
        await workerFn(items[cur], cur);
        done++;
        if (onProgress) onProgress(done, items.length);
        if (!abortFlag && jitterRange && idx < items.length) {
          await jitter(jitterRange[0], jitterRange[1]);
        }
      }
    });
    await Promise.all(workers);
  }

  // ==================== DRIVE API v2 HELPERS ====================
  async function ensureAbout() {
    const r = await driveReq('GET', '/about', {
      params: { fields: 'user(emailAddress),rootFolderId,quotaBytesTotal,quotaBytesUsedAggregate' }
    });
    if (!r.ok || !r.data || !r.data.user) {
      throw new Error(t().errAbout(r.status));
    }
    session.myEmail = (r.data.user.emailAddress || '').toLowerCase();
    session.rootFolderId = r.data.rootFolderId;
    syncUI();
    return r.data;
  }

  async function listFilesV2(q, fields) {
    const out = [];
    let pageToken = null;
    do {
      const r = await driveReq('GET', '/files', {
        params: { q, fields: `nextPageToken,items(${fields})`, maxResults: 200, pageToken }
      });
      if (!r.ok) throw new Error(`files.list HTTP ${r.status}: ${r.text.slice(0, 140)}`);
      out.push(...(r.data.items || []));
      pageToken = r.data.nextPageToken;
    } while (pageToken && !abortFlag);
    return out;
  }

  async function collectRecursiveV2(folderIds, fields) {
    const out = [];
    const queue = folderIds.slice();
    const visited = new Set();
    const reqFields = /\bmimeType\b/.test(fields) ? fields : `${fields},mimeType`;
    while (queue.length > 0 && !abortFlag) {
      const fid = queue.shift();
      if (!fid || visited.has(fid)) continue;
      visited.add(fid);
      const children = await listFilesV2(`'${escapeDriveQ(fid)}' in parents and trashed = false`, reqFields);
      for (const f of children) {
        if (f.mimeType === 'application/vnd.google-apps.folder') {
          if (!visited.has(f.id)) queue.push(f.id);
        } else {
          out.push({ file: f, srcFolderId: fid });
        }
      }
    }
    return out;
  }

  function matchesSenderEmail(file, email) {
    const owners = (file.owners || []).map(o => (o.emailAddress || '').toLowerCase());
    const sharer = (file.sharingUser && file.sharingUser.emailAddress || '').toLowerCase();
    return owners.includes(email) || sharer === email;
  }

  function isLikelyPrompt(f) {
    if ((f.mimeType || '').includes('makersuite') || (f.mimeType || '').includes('aistudio')) return 1;
    if (!/\.[a-z0-9]{2,5}$/i.test(f.title || '')) return 1;
    return 0;
  }

  async function mergeMyFolders(createIfMissing, { rootOnly = true } = {}) {
    const esc = escapeDriveQ(FOLDER_NAME);
    const folders = await listFilesV2(
      `title = '${esc}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false and 'me' in owners`,
      'id,title,modifiedDate,parents(id,isRoot)'
    );

    const isRootFolder = f => (f.parents || []).some(p => p.isRoot || p.id === session.rootFolderId);
    const rootFolders = folders.filter(isRootFolder);

    let candidates = rootOnly ? rootFolders : folders;
    if (rootOnly && rootFolders.length === 0) {
      if (createIfMissing) {
        candidates = [];
      } else if (folders.length > 0) {
        folders.sort((a, b) => new Date(b.modifiedDate) - new Date(a.modifiedDate));
        if (folders.length > 1) log(t().logSkippedNested(folders.length - 1, FOLDER_NAME));
        return folders[0];
      }
    }

    if (candidates.length === 0) {
      if (!createIfMissing) return null;
      const cr = await driveReq('POST', '/files', {
        body: { title: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }
      });
      if (!cr.ok) throw new Error(`Cannot create ${FOLDER_NAME}: HTTP ${cr.status}`);
      return cr.data;
    }

    if (rootOnly && folders.length > rootFolders.length) {
      log(t().logSkippedNested(folders.length - rootFolders.length, FOLDER_NAME));
    }

    candidates.sort((a, b) => {
      const aRoot = isRootFolder(a) ? 1 : 0;
      const bRoot = isRootFolder(b) ? 1 : 0;
      if (aRoot !== bRoot) return bRoot - aRoot;
      return new Date(b.modifiedDate) - new Date(a.modifiedDate);
    });

    const master = candidates[0];
    const dups = candidates.slice(1);
    if (dups.length === 0) return master;

    const prof = getActiveProfile();
    log(t().logMergingDups(dups.length, FOLDER_NAME));
    for (const dup of dups) {
      if (abortFlag) break;
      if ((master.parents || []).some(p => p.id === dup.id)) {
        await driveReq('PATCH', `/files/${master.id}`, {
          params: { addParents: session.rootFolderId, removeParents: dup.id },
          body: {}
        });
      }
      const direct = (await listFilesV2(`'${escapeDriveQ(dup.id)}' in parents and trashed = false`, 'id,title,modifiedDate'))
        .filter(x => x.id !== master.id);

      await runPool(direct, prof.recvConc, [prof.jitterMin, prof.jitterMax], async item => {
        const mr = await driveReq('PATCH', `/files/${item.id}`, {
          params: { addParents: master.id, removeParents: dup.id, setModifiedDate: true },
          body: { modifiedDate: item.modifiedDate }
        });
        if (!mr.ok && !authExpiredTripped) log(`[WARN merge] ${item.title}: HTTP ${mr.status}`);
      });

      if (!abortFlag) {
        const left = await listFilesV2(`'${escapeDriveQ(dup.id)}' in parents and trashed = false`, 'id');
        if (left.length === 0) await driveReq('POST', `/files/${dup.id}/trash`);
      }
    }
    log(t().logMergedOk);
    return master;
  }

  async function resolveTrueDate(file, cachedDatesMap) {
    if (file.headRevisionId) {
      const r = await driveReq('GET', `/files/${file.id}/revisions/${encodeURIComponent(file.headRevisionId)}`, {
        params: { fields: 'modifiedDate' }
      });
      if (r.ok && r.data && r.data.modifiedDate) return r.data.modifiedDate;
    }
    if (cachedDatesMap && cachedDatesMap[file.id]) return cachedDatesMap[file.id];
    return file.createdDate || file.modifiedDate || null;
  }

  // ==================== ACTION 1: SEND FROM OLD ACCOUNT ====================
  async function actionSendAll(targetEmailRaw) {
    const targetEmail = targetEmailRaw.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      setStatus(t().errInvalidNewEmail, '#f87171');
      return;
    }

    await ensureAbout();
    if (targetEmail === session.myEmail) {
      setStatus(t().errSameEmailSend, '#f87171');
      return;
    }

    try { localStorage.setItem(STORAGE_LAST_SENDER, session.myEmail); } catch (_) {}

    const prof = getActiveProfile();
    setStatus(t().statusMerging, '#60a5fa');
    const master = await mergeMyFolders(false);
    if (authExpiredTripped) { setStatus(t().cb401SendStatus(0), '#f87171'); return; }
    if (abortFlag) { setStatus(t().stoppedSend(0, 0), '#fbbf24'); return; }
    if (!master) { setStatus(t().errNoFolder(FOLDER_NAME), '#f87171'); return; }

    const fPerms = await driveReq('GET', `/files/${master.id}/permissions`, { params: { fields: 'items(id,emailAddress,role)' } });
    if (!fPerms.ok) {
      if (authExpiredTripped) setStatus(t().cb401SendStatus(0), '#f87171');
      else {
        log(`[ERR FOLDER PERMS ${fPerms.status}] ${fPerms.text.slice(0, 140)}`);
        setStatus(t().errFolderShare(fPerms.status), '#f87171');
      }
      return;
    }
    const exFolderPerm = ((fPerms.data && fPerms.data.items) || []).find(p => (p.emailAddress || '').toLowerCase() === targetEmail);
    if (!exFolderPerm) {
      const shareRes = await driveReq('POST', `/files/${master.id}/permissions`, {
        params: { sendNotificationEmails: false },
        body: { role: 'writer', type: 'user', value: targetEmail, pendingOwner: false }
      });
      if (!shareRes.ok) {
        if (authExpiredTripped) setStatus(t().cb401SendStatus(0), '#f87171');
        else {
          log(`[ERR FOLDER SHARE ${shareRes.status}] ${shareRes.text.slice(0, 140)}`);
          setStatus(t().errFolderShare(shareRes.status), '#f87171');
        }
        return;
      }
      await sleep(1000);
    } else if (exFolderPerm.role !== 'writer' && exFolderPerm.role !== 'owner') {
      const upRes = await driveReq('PATCH', `/files/${master.id}/permissions/${exFolderPerm.id}`, { body: { role: 'writer' } });
      if (!upRes.ok) {
        if (authExpiredTripped) setStatus(t().cb401SendStatus(0), '#f87171');
        else {
          log(`[ERR FOLDER SHARE ${upRes.status}] ${upRes.text.slice(0, 140)}`);
          setStatus(t().errFolderShare(upRes.status), '#f87171');
        }
        return;
      }
    }

    setStatus(t().statusScanning, '#60a5fa');
    const entries = await collectRecursiveV2(
      [master.id],
      'id,title,mimeType,modifiedDate,headRevisionId,owners(emailAddress),permissions(id,emailAddress,role,pendingOwner)'
    );

    const origDatesMap = loadJsonStorage(STORAGE_ORIG_DATES, {});
    let datesMapDirty = false;
    const todo = [];
    let alreadyPending = 0, alreadyTransferred = 0;

    for (const { file } of entries) {
      if (file.mimeType === 'application/vnd.google-apps.shortcut') continue;
      const owners = (file.owners || []).map(o => (o.emailAddress || '').toLowerCase());
      if (owners.includes(targetEmail)) { alreadyTransferred++; continue; }
      if (!owners.includes(session.myEmail)) continue;

      const perm = (file.permissions || []).find(p => (p.emailAddress || '').toLowerCase() === targetEmail);
      if (perm && perm.pendingOwner === true) { alreadyPending++; continue; }

      if (!file.headRevisionId && file.modifiedDate && !origDatesMap[file.id]) {
        origDatesMap[file.id] = file.modifiedDate;
        datesMapDirty = true;
      }
      todo.push({ file, existingPermId: perm ? perm.id : null });
    }

    if (datesMapDirty) saveOrigDatesMap(origDatesMap);
    todo.sort((a, b) => isLikelyPrompt(b.file) - isLikelyPrompt(a.file));
    const modeLabel = prof === PROFILES.safe ? t().logModeSafe(prof.sendConc) : t().logModeFast(prof.sendConc);
    log(t().logSendSummary(modeLabel, todo.length, alreadyPending, alreadyTransferred));

    let ok = 0, err = 0;

    await runPool(todo, prof.sendConc, [prof.jitterMin, prof.jitterMax], async ({ file, existingPermId }) => {
      const cr = await driveReq('POST', `/files/${file.id}/permissions`, {
        params: { sendNotificationEmails: false, fields: 'id,pendingOwner' },
        body: { role: 'writer', type: 'user', value: targetEmail, pendingOwner: false }
      });
      if (authExpiredTripped) return;

      let permId = (cr.ok && cr.data && cr.data.id) ? cr.data.id : existingPermId;
      if (!permId) { err++; log(`[ERR POST ${cr.status}] ${file.title}`); return; }
      if (cr.ok && cr.data && cr.data.pendingOwner === true) { ok++; return; }

      await sleep(320);
      let up = await driveReq('PATCH', `/files/${file.id}/permissions/${permId}`, {
        params: { fields: 'id,pendingOwner' },
        body: { role: 'writer', pendingOwner: true }
      });
      if (authExpiredTripped) return;

      if (!up.ok || !(up.data && up.data.pendingOwner === true)) {
        await sleep(900);
        up = await driveReq('PATCH', `/files/${file.id}/permissions/${permId}`, {
          params: { fields: 'id,pendingOwner' },
          body: { role: 'writer', pendingOwner: true }
        });
      }

      if (up.ok && up.data && up.data.pendingOwner === true) ok++;
      else if (!authExpiredTripped) { err++; log(`[ERR PATCH ${up.status}] ${file.title}: ${up.text.slice(0, 90)}`); }
    }, (done, total) => {
      setProgress(done, total, t().progSend(done, total, ok, err));
    });

    if (authExpiredTripped) {
      setStatus(t().cb401SendStatus(ok), '#f87171');
    } else if (abortFlag) {
      setStatus(t().stoppedSend(ok, err), '#fbbf24');
    } else {
      setStatus(t().doneSend(ok, alreadyPending, err), '#4ade80');
    }
  }

  // ==================== ACTION 2: RECEIVE ON NEW ACCOUNT + RESTORE DATES ====================
  async function actionReceiveAll(oldEmailRaw) {
    const oldEmail = oldEmailRaw.trim().toLowerCase();
    if (!oldEmail || !oldEmail.includes('@')) {
      setStatus(t().errInvalidOldEmail, '#f87171');
      return;
    }

    const about = await ensureAbout();
    if (oldEmail === session.myEmail) {
      setStatus(t().errSameEmailRecv, '#f87171');
      return;
    }

    const prof = getActiveProfile();
    setStatus(t().statusSearchingFrom(oldEmail), '#60a5fa');
    const myMaster = await mergeMyFolders(true);
    if (authExpiredTripped) { setStatus(t().cb401RecvStatus(0), '#f87171'); return; }
    if (abortFlag) { setStatus(t().stoppedRecv(0, 0, 0), '#fbbf24'); return; }
    const cachedDatesMap = loadJsonStorage(STORAGE_ORIG_DATES, {});
    const inflightKey = `${session.myEmail}::${oldEmail}`;
    const inflightMap = loadInflightMap(inflightKey);

    const fileFields = 'id,title,mimeType,fileSize,parents(id),createdDate,modifiedDate,headRevisionId,owners(emailAddress),sharingUser(emailAddress),userPermission(id,role,pendingOwner)';
    const folderFields = 'id,title,mimeType,owners(emailAddress),sharingUser(emailAddress)';

    const folderMap = new Map();
    const otherSenders = new Set();
    const sharedFoldersRaw = await listFilesV2(
      `sharedWithMe = true and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
      folderFields
    );
    for (const f of sharedFoldersRaw) {
      if (f.title === FOLDER_NAME) {
        if (matchesSenderEmail(f, oldEmail)) {
          folderMap.set(f.id, f);
        } else {
          (f.owners || []).forEach(o => o.emailAddress && otherSenders.add(o.emailAddress.toLowerCase()));
          if (f.sharingUser && f.sharingUser.emailAddress) otherSenders.add(f.sharingUser.emailAddress.toLowerCase());
        }
      }
    }
    if (folderMap.size === 0) {
      const namedFoldersRaw = await listFilesV2(
        `title = '${escapeDriveQ(FOLDER_NAME)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false and not 'me' in owners`,
        folderFields
      );
      for (const f of namedFoldersRaw) {
        if (matchesSenderEmail(f, oldEmail)) folderMap.set(f.id, f);
      }
    }

    const sharedFolders = Array.from(folderMap.values());
    const itemMap = new Map();

    let fromFolderCount = 0;
    if (sharedFolders.length > 0) {
      const fromFolders = await collectRecursiveV2(sharedFolders.map(f => f.id), fileFields);
      for (const e of fromFolders) {
        itemMap.set(e.file.id, { file: e.file, knownParentId: e.srcFolderId, fromSharedFolder: true });
        fromFolderCount++;
      }
    }

    const sharedFilesRaw = await listFilesV2(
      `sharedWithMe = true and mimeType != 'application/vnd.google-apps.folder' and trashed = false`,
      fileFields
    );
    let fromSharedRootCount = 0;
    for (const f of sharedFilesRaw) {
      if (matchesSenderEmail(f, oldEmail) && !itemMap.has(f.id)) {
        itemMap.set(f.id, { file: f, knownParentId: null, fromSharedFolder: false });
        fromSharedRootCount++;
      }
    }

    // Докачка файлов, которые в прошлом прогоне приняли владение за мгновение до 401, но ещё не переехали в myMaster
    let recoveredInflightCount = 0;
    const inflightIds = Object.keys(inflightMap).filter(id => !itemMap.has(id));
    for (const id of inflightIds) {
      if (abortFlag) break;
      const r = await driveReq('GET', `/files/${id}`, { params: { fields: `${fileFields},labels(trashed)` } });
      if (authExpiredTripped) break;
      if (r.ok && r.data) {
        const isTrashed = Boolean(r.data.trashed || (r.data.labels && r.data.labels.trashed));
        if (isTrashed) {
          delete inflightMap[id];
        } else {
          const curParents = (r.data.parents || []).map(p => p.id);
          if (!curParents.includes(myMaster.id)) {
            itemMap.set(r.data.id, { file: r.data, knownParentId: inflightMap[id] || null, fromSharedFolder: false });
            recoveredInflightCount++;
          } else {
            delete inflightMap[id];
          }
        }
      } else if (r.status === 404 || r.status === 403) {
        delete inflightMap[id];
      }
    }

    const items = Array.from(itemMap.values()).filter(x => x.file.mimeType !== 'application/vnd.google-apps.shortcut');
    items.sort((a, b) => isLikelyPrompt(b.file) - isLikelyPrompt(a.file));

    // Записываем кандидатов в журнал in-flight перед стартом
    for (const x of items) inflightMap[x.file.id] = x.knownParentId || '';
    saveInflightMap(inflightKey, inflightMap);

    log(t().logFoundCounts(FOLDER_NAME, oldEmail, sharedFolders.length, fromFolderCount, fromSharedRootCount, recoveredInflightCount));

    const totalQuota = Number(about.quotaBytesTotal || 0);
    if (totalQuota > 0) {
      const freeBytes = totalQuota - Number(about.quotaBytesUsedAggregate || 0);
      const needBytes = items.reduce((s, x) => s + Number(x.file.fileSize || 0), 0);
      const freeMB = (freeBytes / 1048576).toFixed(0);
      const needMB = (needBytes / 1048576).toFixed(1);
      log(t().logQuota(freeMB, needMB, items.length));
      if (needBytes > freeBytes) log(t().logQuotaLow(freeMB, needMB));
    }

    if (items.length === 0) {
      if (otherSenders.size > 0) {
        log(t().logOtherSenders(Array.from(otherSenders).join(', ')));
      }
      setStatus(t().statusNothingFound(oldEmail), '#fbbf24');
      return;
    }

    let accepted = 0, alreadyMine = 0, movedDated = 0, notPending = 0, err = 0;
    let sharedFolderIssues = 0;

    try {
      await runPool(items, prof.recvConc, [prof.jitterMin, prof.jitterMax], async entry => {
        const f = entry.file;

        // Доверяем userPermission без GET /permissions ТОЛЬКО если role === 'owner' или pendingOwner === true
        let myPerm = null;
        if (f.userPermission && f.userPermission.id && (f.userPermission.role === 'owner' || f.userPermission.pendingOwner === true)) {
          myPerm = f.userPermission;
        } else {
          const pRes = await driveReq('GET', `/files/${f.id}/permissions`, {
            params: { fields: 'items(id,emailAddress,role,pendingOwner)' }
          });
          if (authExpiredTripped) return;
          if (!pRes.ok || !pRes.data) {
            err++;
            if (entry.fromSharedFolder) sharedFolderIssues++;
            log(`[ERR PERMS ${pRes.status}] ${f.title}`);
            return;
          }
          myPerm = (pRes.data.items || []).find(p => (p.emailAddress || '').toLowerCase() === session.myEmail);
        }

        let mine = false;
        if (myPerm && myPerm.role === 'owner') {
          alreadyMine++;
          mine = true;
        } else if (myPerm && myPerm.pendingOwner === true) {
          const trueDate = await resolveTrueDate(f, cachedDatesMap);
          if (authExpiredTripped) return;

          const acc = await driveReq('PATCH', `/files/${f.id}/permissions/${myPerm.id}`, {
            params: { transferOwnership: true, fields: 'id,role' },
            body: { role: 'owner' }
          });
          if (authExpiredTripped) return;
          if (!acc.ok) {
            err++;
            if (entry.fromSharedFolder) sharedFolderIssues++;
            log(`[ERR ACCEPT ${acc.status}] ${f.title}`);
            return;
          }
          accepted++;
          mine = true;
          entry.__resolvedDate = trueDate;
          await sleep(220);
        } else {
          notPending++;
          delete inflightMap[f.id];
          if (entry.fromSharedFolder) sharedFolderIssues++;
          return;
        }

        if (mine) {
          const trueDate = entry.__resolvedDate || await resolveTrueDate(f, cachedDatesMap);
          if (authExpiredTripped) return;

          const curParents = (f.parents || []).map(p => p.id);
          if (entry.knownParentId && !curParents.includes(entry.knownParentId)) {
            curParents.push(entry.knownParentId);
          }
          const alreadyInMaster = curParents.includes(myMaster.id) && curParents.length === 1;
          const params = { setModifiedDate: true, fields: 'id,modifiedDate' };
          if (!alreadyInMaster) {
            params.addParents = myMaster.id;
            const toRm = curParents.filter(pid => pid && pid !== myMaster.id);
            if (toRm.length > 0) params.removeParents = toRm.join(',');
          }

          const bodyPayload = trueDate ? { modifiedDate: trueDate } : {};
          let fin = await driveReq('PATCH', `/files/${f.id}`, { params, body: bodyPayload });
          if (authExpiredTripped) return;

          if (!fin.ok && params.removeParents) {
            delete params.removeParents;
            fin = await driveReq('PATCH', `/files/${f.id}`, { params, body: bodyPayload });
          }

          if (fin.ok) {
            movedDated++;
            delete inflightMap[f.id];
          } else if (!authExpiredTripped) {
            if (entry.fromSharedFolder) sharedFolderIssues++;
            log(`[WARN MOVE/DATE ${fin.status}] ${f.title}`);
          }
        }
      }, (done, total) => {
        setProgress(done, total, t().progRecv(done, total, accepted, movedDated, err));
      });
    } finally {
      saveInflightMap(inflightKey, inflightMap);
    }

    if (!abortFlag && sharedFolderIssues === 0 && sharedFolders.length > 0) {
      for (const sf of sharedFolders) {
        const remainingFiles = await collectRecursiveV2([sf.id], 'id');
        if (remainingFiles.length === 0) {
          const sp = await driveReq('GET', `/files/${sf.id}/permissions`, { params: { fields: 'items(id,emailAddress)' } });
          const myP = ((sp.data && sp.data.items) || []).find(p => (p.emailAddress || '').toLowerCase() === session.myEmail);
          if (myP) {
            await driveReq('DELETE', `/files/${sf.id}/permissions/${myP.id}`);
            log(t().logUnmountedEmpty);
          }
        }
      }
    }

    if (authExpiredTripped) {
      setStatus(t().cb401RecvStatus(movedDated), '#f87171');
    } else if (abortFlag) {
      setStatus(t().stoppedRecv(accepted, movedDated, err), '#fbbf24');
    } else {
      setStatus(t().doneRecv(accepted, alreadyMine, movedDated, notPending, err), '#4ade80');
    }
  }

  // ==================== ACTION 3: TIME MACHINE (RESTORE DATES ONLY) ====================
  async function actionRestoreDates() {
    await ensureAbout();
    const myMaster = await mergeMyFolders(false);
    if (authExpiredTripped) { setStatus(t().cb401Generic(0), '#f87171'); return; }
    if (abortFlag) { setStatus(t().stoppedGeneric(0), '#fbbf24'); return; }
    if (!myMaster) { setStatus(t().errNoFolder(FOLDER_NAME), '#f87171'); return; }

    const prof = getActiveProfile();
    const cachedDatesMap = loadJsonStorage(STORAGE_ORIG_DATES, {});
    const entries = await collectRecursiveV2([myMaster.id], 'id,title,mimeType,createdDate,modifiedDate,headRevisionId');
    let fixed = 0, alreadyOk = 0, err = 0;

    await runPool(entries, prof.recvConc, [prof.jitterMin, prof.jitterMax], async ({ file }) => {
      const trueDate = await resolveTrueDate(file, cachedDatesMap);
      if (authExpiredTripped || !trueDate) return;
      if (Math.abs(new Date(file.modifiedDate) - new Date(trueDate)) <= 5000) {
        alreadyOk++;
        return;
      }
      const r = await driveReq('PATCH', `/files/${file.id}`, {
        params: { setModifiedDate: true, fields: 'id,modifiedDate' },
        body: { modifiedDate: trueDate }
      });
      if (r.ok) fixed++; else if (!authExpiredTripped) err++;
    }, (done, total) => {
      setProgress(done, total, t().progDates(done, total, fixed));
    });

    if (authExpiredTripped) setStatus(t().cb401Generic(fixed), '#f87171');
    else if (abortFlag) setStatus(t().stoppedGeneric(fixed), '#fbbf24');
    else setStatus(t().doneDates(fixed, alreadyOk, err), '#4ade80');
  }

  // ==================== ACTION 4: DEDUPE FOLDERS + CLEAN DEAD BINARIES ====================
  async function actionCleanup() {
    await ensureAbout();
    const myMaster = await mergeMyFolders(false, { rootOnly: false });
    if (authExpiredTripped) { setStatus(t().cb401Generic(0), '#f87171'); return; }
    if (abortFlag) { setStatus(t().stoppedGeneric(0), '#fbbf24'); return; }
    if (!myMaster) { setStatus(t().errNoFolder(FOLDER_NAME), '#f87171'); return; }

    const prof = getActiveProfile();
    const entries = await collectRecursiveV2([myMaster.id], 'id,title,mimeType');
    const byFolderAndTitle = new Map();
    for (const e of entries) {
      const key = `${e.srcFolderId}:::${e.file.title}`;
      if (!byFolderAndTitle.has(key)) byFolderAndTitle.set(key, []);
      byFolderAndTitle.get(key).push(e.file);
    }

    const dead = [];
    for (const group of byFolderAndTitle.values()) {
      if (group.length < 2) continue;
      const hasNative = group.some(f => f.mimeType && f.mimeType !== 'application/octet-stream');
      if (!hasNative) continue;
      for (const f of group) {
        if (f.mimeType === 'application/octet-stream' && !/\.[a-z0-9]{2,5}$/i.test(f.title || '')) {
          dead.push(f);
        }
      }
    }

    let trashed = 0;
    await runPool(dead, prof.recvConc, [prof.jitterMin, prof.jitterMax], async file => {
      const r = await driveReq('POST', `/files/${file.id}/trash`);
      if (r.ok) { trashed++; log(`[TRASHED BINARY] ${file.title}`); }
    }, (done, total) => setProgress(done, total, t().progClean(done, total)));

    if (authExpiredTripped) setStatus(t().cb401Generic(trashed), '#f87171');
    else if (abortFlag) setStatus(t().stoppedGeneric(trashed), '#fbbf24');
    else setStatus(t().doneClean(trashed), '#4ade80');
  }

  // ==================== ACTION 5: DETACH OLD ACCOUNT SAFELY ====================
  async function actionDetachOld(oldEmailRaw) {
    const oldEmail = oldEmailRaw.trim().toLowerCase();
    if (!oldEmail || !oldEmail.includes('@')) { setStatus(t().errInvalidOldEmail, '#f87171'); return; }
    await ensureAbout();
    if (oldEmail === session.myEmail) { setStatus(t().errSameEmailDetach, '#f87171'); return; }
    const myMaster = await mergeMyFolders(false);
    if (authExpiredTripped) { setStatus(t().cb401Generic(0), '#f87171'); return; }
    if (abortFlag) { setStatus(t().stoppedGeneric(0), '#fbbf24'); return; }
    if (!myMaster) { setStatus(t().errNoFolder(FOLDER_NAME), '#f87171'); return; }

    const prof = getActiveProfile();
    const entries = await collectRecursiveV2([myMaster.id], 'id,title,modifiedDate,permissions(id,emailAddress,role)');
    let detached = 0, skipped = 0;

    await runPool(entries, prof.recvConc, [prof.jitterMin, prof.jitterMax], async ({ file }) => {
      let perms = file.permissions;
      if (!Array.isArray(perms)) {
        const pr = await driveReq('GET', `/files/${file.id}/permissions`, {
          params: { fields: 'items(id,emailAddress,role)' }
        });
        if (authExpiredTripped) return;
        perms = (pr.ok && pr.data && pr.data.items) || [];
      }
      const op = perms.find(p => (p.emailAddress || '').toLowerCase() === oldEmail && p.role !== 'owner');
      if (!op) { skipped++; return; }

      const d = await driveReq('DELETE', `/files/${file.id}/permissions/${op.id}`);
      if (authExpiredTripped) return;
      if (d.ok) {
        detached++;
        await driveReq('PATCH', `/files/${file.id}`, {
          params: { setModifiedDate: true, fields: 'id' },
          body: { modifiedDate: file.modifiedDate }
        });
      } else {
        log(`[WARN DETACH ${d.status}] ${file.title}`);
      }
    }, (done, total) => setProgress(done, total, t().progDetach(done, total, detached)));

    if (authExpiredTripped) setStatus(t().cb401Generic(detached), '#f87171');
    else if (abortFlag) setStatus(t().stoppedGeneric(detached), '#fbbf24');
    else setStatus(t().doneDetach(detached, skipped), '#4ade80');
  }

  // ==================== UI (PURE DOM, ZERO innerHTML FOR TRUSTED TYPES) ====================
  let ui = {};

  function setStatus(msg, color = '#e5e7eb') {
    if (!ui.status) return;
    ui.status.textContent = msg;
    ui.status.style.color = color;
  }

  function setProgress(done, total, text) {
    if (ui.barFill) ui.barFill.style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
    if (text) setStatus(text, '#60a5fa');
  }

  function log(msg) {
    if (!ui.log) return;
    ui.log.textContent = (ui.log.textContent ? ui.log.textContent + '\n' : '') + msg;
    ui.log.scrollTop = ui.log.scrollHeight;
  }

  function applyLangToUI() {
    if (!ui.root) return;
    const tr = t();
    ui.pill.textContent = tr.pill;
    ui.title.textContent = tr.title;
    ui.langBtn.textContent = currentLang.toUpperCase();
    ui.emailLbl.textContent = tr.emailLabel;
    ui.emailInput.placeholder = tr.emailPlaceholder;
    ui.modeTxt.textContent = tr.fastModeLabel;
    ui.sendBtn.textContent = tr.btnSend;
    ui.recvBtn.textContent = tr.btnRecv;
    ui.datesBtn.textContent = tr.btnDates;
    ui.cleanBtn.textContent = tr.btnClean;
    ui.detachBtn.textContent = tr.btnDetach;
    ui.stopBtn.textContent = tr.btnStop;
    if (!running) setStatus(tr.readyStatus);
    syncUI();
  }

  function syncUI() {
    if (!ui.badge) return;
    if (session.myEmail) {
      ui.badge.textContent = `🟢 ${session.myEmail} (u/${getActiveAuthUser()})`;
      ui.badge.style.color = '#4ade80';
      if (!didAutoFillSender && !running) {
        try {
          const lastSender = localStorage.getItem(STORAGE_LAST_SENDER);
          if (lastSender && lastSender !== session.myEmail && ui.emailInput && !ui.emailInput.value) {
            ui.emailInput.value = lastSender;
            didAutoFillSender = true;
            setStatus(t().autoFilledSender(lastSender), '#4ade80');
          }
        } catch (_) {}
      }
    } else if (session.probing) {
      ui.badge.textContent = t().probingBadge(getActiveAuthUser());
      ui.badge.style.color = '#fbbf24';
    } else {
      ui.badge.textContent = t().initBadge;
      ui.badge.style.color = '#9ca3af';
    }
  }

  function setActionButtonsDisabled(disabled) {
    const btns = [ui.sendBtn, ui.recvBtn, ui.datesBtn, ui.cleanBtn, ui.detachBtn];
    for (const b of btns) {
      if (!b) continue;
      b.disabled = disabled;
      b.style.opacity = disabled ? '0.5' : '1';
      b.style.cursor = disabled ? 'not-allowed' : 'pointer';
    }
  }

  function wrapAction(fn) {
    return async () => {
      if (running) return;
      running = true;
      abortFlag = false;
      authExpiredTripped = false;
      consecutive401 = 0;
      if (ui.log) ui.log.textContent = '';
      if (ui.barFill) ui.barFill.style.width = '0%';
      setActionButtonsDisabled(true);
      ui.stopBtn.disabled = false;
      ui.stopBtn.style.opacity = '1';
      try {
        await fn();
      } catch (e) {
        setStatus(`Error: ${e.message}`, '#f87171');
        log(`❌ ${e.message}`);
      } finally {
        running = false;
        setActionButtonsDisabled(false);
        ui.stopBtn.disabled = true;
        ui.stopBtn.style.opacity = '0.45';
      }
    };
  }

  function mkBtn(text, bg, fg = '#fff') {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = `background:${bg};color:${fg};border:none;border-radius:7px;padding:7px 9px;font:600 12px/1.2 system-ui,sans-serif;cursor:pointer;text-align:center`;
    return b;
  }

  function mountUI() {
    if (!document.body || document.getElementById('aistudio-drive-migrator-root')) return;

    const root = document.createElement('div');
    root.id = 'aistudio-drive-migrator-root';
    root.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2147483647;font:12px/1.4 system-ui,-apple-system,sans-serif';
    ui.root = root;

    ui.pill = document.createElement('button');
    ui.pill.style.cssText = 'background:#111827;color:#fbbf24;border:1px solid #374151;border-radius:999px;padding:9px 14px;font:700 12px system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.4)';

    const card = document.createElement('div');
    card.style.cssText = 'display:none;width:356px;background:#111827;color:#f3f4f6;border:1px solid #374151;border-radius:14px;padding:13px;box-shadow:0 16px 40px rgba(0,0,0,0.55)';

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px';
    ui.title = document.createElement('span');
    ui.title.style.cssText = 'font-weight:700;font-size:13px;color:#fbbf24';

    const topControls = document.createElement('div');
    topControls.style.cssText = 'display:flex;gap:5px;align-items:center';
    ui.langBtn = document.createElement('button');
    ui.langBtn.title = 'Switch language (EN / RU)';
    ui.langBtn.style.cssText = 'background:#1f2937;color:#cbd5e1;border:1px solid #374151;border-radius:6px;padding:2px 7px;cursor:pointer;font:700 10.5px system-ui,sans-serif';
    const minBtn = document.createElement('button');
    minBtn.textContent = '×';
    minBtn.style.cssText = 'background:#1f2937;color:#9ca3af;border:1px solid #374151;border-radius:6px;padding:1px 8px;cursor:pointer;font-size:14px';
    topControls.append(ui.langBtn, minBtn);
    top.append(ui.title, topControls);

    ui.badge = document.createElement('div');
    ui.badge.style.cssText = 'font-size:11px;color:#9ca3af;margin-bottom:6px;word-break:break-all';

    ui.emailLbl = document.createElement('div');
    ui.emailLbl.style.cssText = 'font-size:11px;color:#9ca3af;margin-bottom:4px';

    ui.emailInput = document.createElement('input');
    ui.emailInput.type = 'email';
    ui.emailInput.style.cssText = 'width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #475569;border-radius:7px;padding:7px 9px;margin-bottom:6px;font-size:12px';

    const modeRow = document.createElement('label');
    modeRow.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;color:#cbd5e1;margin-bottom:8px;cursor:pointer;user-select:none';
    ui.fastMode = document.createElement('input');
    ui.fastMode.type = 'checkbox';
    ui.fastMode.checked = false;
    ui.modeTxt = document.createElement('span');
    modeRow.append(ui.fastMode, ui.modeTxt);

    const mainRow = document.createElement('div');
    mainRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px';
    ui.sendBtn = mkBtn('', '#2563eb');
    ui.recvBtn = mkBtn('', '#059669');
    mainRow.append(ui.sendBtn, ui.recvBtn);

    const utilRow = document.createElement('div');
    utilRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px';
    ui.datesBtn = mkBtn('', '#334155', '#e2e8f0');
    ui.cleanBtn = mkBtn('', '#334155', '#e2e8f0');
    utilRow.append(ui.datesBtn, ui.cleanBtn);

    const bottomRow = document.createElement('div');
    bottomRow.style.cssText = 'display:flex;gap:6px;margin-bottom:8px';
    ui.detachBtn = mkBtn('', '#3f3f46', '#e4e4e7');
    ui.detachBtn.style.flex = '1';
    ui.stopBtn = mkBtn('', '#7f1d1d', '#fecaca');
    ui.stopBtn.disabled = true;
    ui.stopBtn.style.opacity = '0.45';
    bottomRow.append(ui.detachBtn, ui.stopBtn);

    const barWrap = document.createElement('div');
    barWrap.style.cssText = 'height:5px;background:#1f2937;border-radius:999px;overflow:hidden;margin-bottom:6px';
    ui.barFill = document.createElement('div');
    ui.barFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#3b82f6,#10b981);transition:width 0.15s';
    barWrap.appendChild(ui.barFill);

    ui.status = document.createElement('div');
    ui.status.style.cssText = 'font-size:11px;color:#e5e7eb;margin-bottom:6px;word-break:break-word';

    ui.log = document.createElement('pre');
    ui.log.style.cssText = 'margin:0;padding:6px;background:#0b1120;border:1px solid #1e293b;border-radius:6px;max-height:115px;overflow:auto;font:10.5px/1.35 ui-monospace,monospace;color:#94a3b8;white-space:pre-wrap';

    card.append(top, ui.badge, ui.emailLbl, ui.emailInput, modeRow, mainRow, utilRow, bottomRow, barWrap, ui.status, ui.log);
    root.append(ui.pill, card);
    document.body.appendChild(root);

    ui.pill.addEventListener('click', () => {
      ui.pill.style.display = 'none';
      card.style.display = 'block';
      if (!session.ready) probeSession();
      syncUI();
    });
    minBtn.addEventListener('click', () => {
      card.style.display = 'none';
      ui.pill.style.display = 'inline-block';
    });
    ui.langBtn.addEventListener('click', () => {
      currentLang = currentLang === 'en' ? 'ru' : 'en';
      try { localStorage.setItem(STORAGE_LANG, currentLang); } catch (_) {}
      applyLangToUI();
    });

    ui.stopBtn.addEventListener('click', () => {
      abortFlag = true;
      setStatus(t().stoppingStatus, '#fbbf24');
    });

    ui.sendBtn.addEventListener('click', wrapAction(() => actionSendAll(ui.emailInput.value)));
    ui.recvBtn.addEventListener('click', wrapAction(() => actionReceiveAll(ui.emailInput.value)));
    ui.datesBtn.addEventListener('click', wrapAction(() => actionRestoreDates()));
    ui.cleanBtn.addEventListener('click', wrapAction(() => actionCleanup()));
    ui.detachBtn.addEventListener('click', wrapAction(() => actionDetachOld(ui.emailInput.value)));

    applyLangToUI();
    if (!session.ready) probeSession();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUI, { once: true });
  } else {
    mountUI();
  }
  setInterval(mountUI, 2000);
})();

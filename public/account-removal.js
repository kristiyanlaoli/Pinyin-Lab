'use strict';
(() => {
  const AUTH = 'pl-cloud-auth-v1';
  const noticeKey = 'pl-removal-status';
  const dialog = $('removalDialog');
  const form = $('removalForm');
  const password = $('removalPassword');
  const consent = $('removalConfirm');
  const submit = $('confirmRemoval');
  const cancel = $('cancelRemoval');
  const status = $('removalStatus');
  const account = Identity.session;
  const settingsLink = location.hash === '#delete-account';
  let busy = false;

  function notify(message) {
    $('removalNotice').textContent = message;
    $('removalNotice').hidden = false;
  }
  if (settingsLink) Workspace.go('settings');
  try {
    const result = sessionStorage.getItem(noticeKey);
    if (result) {
      sessionStorage.removeItem(noticeKey);
      notify(result === 'deleted' ? 'Your Pinyin Lab account was deleted. You are now in guest mode.'
        : 'Account deleted. Close other Pinyin Lab tabs and clear any remaining local copies in browser settings.');
    }
  } catch {}
  if (!account) {
    if (settingsLink) notify('Sign in to the Pinyin Lab account you want to delete, then choose Delete account in Settings.');
    return;
  }
  const uid = account.user.id;
  $('accountRemoval').hidden = false;
  if (settingsLink) {
    window.addEventListener('pageshow', () => {
      requestAnimationFrame(() => $('accountRemoval').scrollIntoView({block:'center'}));
    }, {once:true});
  }

  function sameAccount() {
    const current = JSON.parse(localStorage.getItem(AUTH) || 'null');
    return current?.user?.id === uid && current.project === account.project;
  }
  function controls() {
    password.disabled = consent.disabled = cancel.disabled = busy;
    submit.disabled = busy || !consent.checked || !password.value;
    submit.textContent = busy ? 'Deleting…' : 'Delete permanently';
  }
  $('openRemoval').onclick = () => {
    form.reset();
    status.textContent = '';
    $('removalUser').textContent = account.user.email;
    controls();
    dialog.showModal();
    password.focus();
  };
  form.addEventListener('input', controls);
  cancel.onclick = () => dialog.close();
  dialog.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
  dialog.addEventListener('close', () => { form.reset(); status.textContent = ''; });

  function dropDatabase(name) {
    return new Promise(resolve => {
      const request = indexedDB.deleteDatabase(name);
      const timeout = setTimeout(() => resolve(false), 5000);
      request.onsuccess = () => { clearTimeout(timeout); resolve(true); };
      request.onerror = () => { clearTimeout(timeout); resolve(false); };
    });
  }
  async function finish() {
    let complete = false;
    try {
      if (sameAccount()) localStorage.removeItem(AUTH);
      if (!Identity.profile) throw Error('Missing account namespace');
      for (const key of Object.keys(localStorage)) {
        if (key.endsWith(':' + Identity.profile)) localStorage.removeItem(key);
      }
      const removed = await Promise.all([
        dropDatabase(Identity.dbName()), dropDatabase(Identity.key('pinyin-lab-web-decks'))
      ]);
      complete = removed.every(Boolean);
    } catch {}
    try { sessionStorage.setItem(noticeKey, complete ? 'deleted' : 'local'); } catch {}
    location.replace(location.pathname);
  }

  form.onsubmit = async e => {
    e.preventDefault();
    if (busy || submit.disabled || !consent.checked || !password.value) return;
    if (Cloud.busy() || CloudDecks.busy()) {
      status.textContent = 'A sync or deck transfer is running. Wait a moment and try again.';
      return;
    }
    if (!navigator.onLine) {
      status.textContent = 'Connect to the internet to delete your account.';
      return;
    }
    busy = true;
    controls();
    let stage = 'verify';
    let verified;
    let backupsStarted = false;
    try {
      if (!sameAccount()) throw Error();
      status.textContent = 'Checking your password…';
      verified = await Cloud.verifyRemoval(password.value);
      password.value = '';
      stage = 'prepare';
      const rpc = name => {
        if (!sameAccount()) throw Error();
        return Cloud.removalRpc(name, verified.jwt);
      };
      let previous;
      while (true) {
        status.textContent = 'Checking private backups…';
        const files = await rpc('pl_removal_files');
        if (!Array.isArray(files) || files.some(name => typeof name !== 'string' ||
            !name.startsWith(uid + '/') || name.split('/').some(p => !p || p === '.' || p === '..'))) {
          throw Error();
        }
        if (!files.length) break;
        if (files[0] === previous || !sameAccount()) throw Error();
        previous = files[0];
        stage = 'files';
        status.textContent = 'Removing private backups…';
        backupsStarted = true;
        await CloudDecks.remove(verified, files);
      }
      stage = 'delete';
      status.textContent = 'Deleting your account…';
      const result = await rpc('pl_delete_my_account');
      if (result !== true) throw Error();
    } catch {
      password.value = '';
      status.textContent = stage === 'verify'
        ? 'Could not verify this account. Check your password and connection, then try again.'
        : stage === 'delete'
          ? 'Deletion could not be confirmed. Check your connection and sign in again to check your account.'
          : stage === 'files'
            ? 'Could not finish removing backups. Check your connection and try again.'
            : 'Account deletion is unavailable. Check your connection or try again later.';
      if (backupsStarted) status.textContent += ' Some backups may already have been removed.';
      if (verified) void Cloud.releaseVerification(verified.jwt);
      busy = false;
      controls();
      password.focus();
      return;
    }
    status.textContent = 'Clearing this account from this browser…';
    await finish();
  };
})();

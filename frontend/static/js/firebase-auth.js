(() => {
  const $ = (id) => document.getElementById(id);
  const cfg = {
    apiKey: 'AIzaSyDCXw2Eeflc15fdEiM205so2zv3433Jq5Q',
    authDomain: 'cutavero.firebaseapp.com',
    projectId: 'cutavero',
    storageBucket: 'cutavero.firebasestorage.app',
    messagingSenderId: '753138429376',
    appId: '1:753138429376:web:dee78e5bee4d20af8b2c25',
  };
  let checked = false;
  let sdk,
    auth,
    initPromise,
    busy = false,
    lastSend = 0,
    adminMode = document.body.dataset.cvPage === 'admin',
    enabled = false;
  const message = (text, ok = false) => accountMessage('login-error', text, ok);
  const safeError = (e) =>
    ({
      'auth/invalid-credential': 'Incorrect email or password.',
      'auth/email-already-in-use': 'This Firebase email already exists. Log in or reset your password.',
      'auth/popup-closed-by-user': 'Google sign-in was closed.',
      'auth/popup-blocked': 'Allow popups for Cutavero and try again.',
      'auth/unauthorized-domain': 'This address is not authorized in Firebase.',
      'auth/too-many-requests': 'Too many attempts. Try again later.',
      'auth/network-request-failed': 'Cannot reach Firebase. Check your connection.',
      'auth/account-exists-with-different-credential': 'Sign in with the original Firebase sign-in method.',
      'auth/weak-password': 'Choose a stronger password.',
    })[e.code] || (e.code ? 'Authentication could not finish. Please try again.' : e.message);
  async function init() {
    if (!initPromise)
      initPromise = (async () => {
        const [app, mod] = await Promise.all([
          import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
          import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
        ]);
        sdk = mod;
        auth = mod.getAuth(app.initializeApp(cfg));
        await mod.setPersistence(auth, mod.inMemoryPersistence);
      })().catch((e) => {
        initPromise = null;
        throw e;
      });
    return initPromise;
  }
  function lock(on) {
    busy = on;
    for (const id of [
      'login-btn',
      'switch-account',
      'landing-login',
      'landing-signup',
      'cv-google',
      'cv-forgot',
      'cv-resend',
      'cv-link-check',
    ])
      $(id).disabled = on;
  }
  async function run(fn, loading = true) {
    if (busy) return;
    lock(true);
    message('');
    const end = loading ? window.cvLoading?.begin({ title: 'Checking your account…' }) : null;
    try {
      await init();
      await fn();
    } catch (e) {
      message(safeError(e));
    } finally {
      end?.();
      lock(false);
      $('access-password').value = '';
      $('account-confirm').value = '';
      $('cv-old-password').value = '';
      resetLink();
    }
  }
  const actionSettings = { url: 'https://cutavero.vercel.app/', handleCodeInApp: false };
  async function send(user) {
    if (Date.now() - lastSend < 60000) throw Error('Wait 60 seconds before requesting another email.');
    await sdk.sendEmailVerification(user, actionSettings);
    lastSend = Date.now();
  }
  async function finish(user) {
    await sdk.reload(user);
    if (!user.emailVerified) {
      message(
        'Verify your email using the link in your inbox, then log in again. Use Resend verification if needed.',
        true,
      );
      await sdk.signOut(auth);
      return;
    }
    const body = { id_token: await user.getIdToken(true) };
    if (checked || $('cv-old-email').value || $('cv-old-password').value) {
      if (!checked) throw Error('Select Link to confirm your original account first.');
      body.legacy_email = $('cv-old-email').value;
      body.legacy_password = $('cv-old-password').value;
    }
    const r = await accountRequest('auth/firebase', body, true);
    accessToken = r.token;
    await showAccount(r.user, true);
  }
  async function submit() {
    return run(async () => {
      const email = $('account-email').value.trim(),
        password = $('access-password').value;
      if (signupMode) {
        if (password !== $('account-confirm').value) throw Error('Passwords do not match.');
        if (password.length < 12) throw Error('Use at least 12 characters.');
        const result = await sdk.createUserWithEmailAndPassword(auth, email, password);
        let delivered = false;
        try {
          await sdk.updateProfile(result.user, { displayName: $('account-name').value.trim() });
          await send(result.user);
          delivered = true;
        } catch (_) {
        } finally {
          try {
            await sdk.signOut(auth);
          } catch (_) {}
        }
        showRegistrationSignIn();
        message(
          delivered
            ? 'Verification email sent. Open the link, then log in. Administrator approval is still required.'
            : 'Your account was created, but verification email could not be sent. Enter your password and select Resend verification.',
          delivered,
        );
      } else {
        await finish((await sdk.signInWithEmailAndPassword(auth, email, password)).user);
      }
    });
  }
  $('cv-google').onclick = () =>
    run(async () => {
      const provider = new sdk.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await finish((await sdk.signInWithPopup(auth, provider)).user);
    }, false);
  $('cv-forgot').onclick = () =>
    run(async () => {
      const email = $('account-email').value.trim();
      if (!email || !$('account-email').validity.valid) throw Error('Enter your email address first.');
      try {
        await sdk.sendPasswordResetEmail(auth, email, actionSettings);
      } catch (e) {
        if (e.code !== 'auth/user-not-found') throw e;
      }
      message('If an eligible account exists, check your inbox for a password reset link.', true);
    });
  $('cv-resend').onclick = () =>
    run(async () => {
      const email = $('account-email').value.trim(),
        password = $('access-password').value;
      if (!email || !password) throw Error('Enter your email and password first.');
      const result = await sdk.signInWithEmailAndPassword(auth, email, password);
      try {
        if (result.user.emailVerified) {
          message('Your email is already verified. Log in to continue.', true);
          return;
        }
        await send(result.user);
        message('Verification email sent. Check your inbox and spam folder.', true);
      } finally {
        await sdk.signOut(auth);
      }
    });
  function resetLink() {
    checked = false;
    $('cv-link-check').textContent = 'Link';
    accountMessage('cv-link-result', '');
  }
  for (const id of ['cv-old-email', 'cv-old-password']) $(id).addEventListener('input', resetLink);
  $('cv-link').addEventListener('toggle', () => {
    if (!$('cv-link').open) {
      $('cv-old-email').value = '';
      $('cv-old-password').value = '';
      resetLink();
    }
  });
  $('cv-link-check').onclick = async () => {
    if (busy || !enabled || adminMode) return;
    resetLink();
    lock(true);
    $('cv-link-check').textContent = 'Checking…';
    const email = $('cv-old-email').value.trim(),
      password = $('cv-old-password').value;
    try {
      if (!email || !$('cv-old-email').validity.valid || password.length < 12)
        throw Error('Enter your original email and password.');
      const r = await accountRequest(
        'auth/firebase/link-check',
        { legacy_email: email, legacy_password: password },
        true,
      );
      if ($('cv-old-email').value.trim() !== email || $('cv-old-password').value !== password) return;
      checked = true;
      $('cv-link-check').textContent = 'Account confirmed';
      accountMessage(
        'cv-link-result',
        '✓ ' + r.name + ' — account confirmed. Sign in above to finish linking.',
        true,
      );
    } catch (e) {
      accountMessage('cv-link-result', safeError(e));
    } finally {
      if (!checked) $('cv-link-check').textContent = 'Link';
      lock(false);
    }
  };
  if (adminMode) {
    $('cv-auth-eyebrow').textContent = 'RESTRICTED ACCESS';
    $('account-title').textContent = 'Administrator sign-in';
    $('account-intro').textContent = 'Use your existing private administrator credentials.';
    $('switch-account').hidden = true;
    $('switch-prompt').hidden = true;
    $('cv-legacy-security').hidden = true;
  }
  // Only admins still use the original password forms
  function settings() {
    const linked = !!activeUser?.firebase_linked;
    const pf = $('settings-password-form'),
      rf = $('settings-revoke-form');
    pf.hidden = linked;
    rf.hidden = linked;
    let extra = $('cv-firebase-settings');
    if (!extra) {
      extra = document.createElement('div');
      extra.id = 'cv-firebase-settings';
      extra.className = 'cv-auth-settings';
      const text = document.createElement('p');
      text.className = 'account-help';
      text.textContent =
        'Manage your password through Firebase or Google. Cutavero sessions expire after one hour.';
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'account-button';
      reset.textContent = 'Send password reset email';
      reset.onclick = async () => {
        try {
          await init();
          await sdk.sendPasswordResetEmail(auth, activeUser.email, actionSettings);
          alert('If eligible, check your email. Google-only accounts can manage their password with Google.');
        } catch (e) {
          alert(safeError(e));
        }
      };
      const revoke = document.createElement('button');
      revoke.type = 'button';
      revoke.className = 'account-button';
      revoke.textContent = 'Sign out other Cutavero sessions';
      revoke.onclick = async () => {
        try {
          await init();
          if (!auth.currentUser) throw Error('Sign out and log in again first.');
          const r = await accountRequest('auth/firebase/revoke', {
            id_token: await auth.currentUser.getIdToken(true),
          });
          alert(`${r.revoked} other Cutavero session(s) signed out.`);
          loadSessionCount();
        } catch (e) {
          alert(safeError(e));
        }
      };
      extra.append(text, reset, revoke);
      pf.after(extra);
    }
    extra.hidden = !linked;
    pf.closest('.settings-card').querySelector('p.account-help').hidden = linked;
  }
  window.cvFirebase = {
    get enabled() {
      return enabled;
    },
    get adminMode() {
      return adminMode;
    },
    submit,
    settings,
    async signOut() {
      try {
        if (auth) await sdk.signOut(auth);
      } catch (_) {}
    },
  };
  // Ask the server whether Firebase sign-in is on
  const start = async () => {
    if (adminMode || document.body.dataset.cvPage === 'home') return;
    const ready = $('cv-auth-ready');
    try {
      const r = await fetch(API_BASE_URL + '/api/auth/config', { cache: 'no-store' });
      if (!r.ok || (await r.json()).firebase_enabled !== true) throw Error('Sign-in service unavailable.');
      await init();
      enabled = true;
      $('cv-firebase-top').hidden = false;
      $('cv-firebase-actions').hidden = false;
      $('cv-legacy-security').hidden = true;
      $('login-btn').disabled = false;
      if (ready) ready.hidden = true;
    } catch (_) {
      if (ready) ready.textContent = 'Could not connect to secure sign-in. Refresh this page to try again.';
    }
  };
  start();
})();

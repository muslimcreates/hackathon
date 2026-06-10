// Syncro-Twin Dashboard Frontend

document.addEventListener('DOMContentLoaded', () => {
  const fan = document.getElementById('fan');
  const ledStatus = document.getElementById('led-status');
  const tempSpan = document.getElementById('temp');
  const modeSpan = document.getElementById('mode');
  const energySpan = document.getElementById('energy');
  const windowStatus = document.getElementById('window-status');
  const blindsStatus = document.getElementById('blinds-status');
  const windowGlass = document.getElementById('window-glass');
  const blindLayer = document.getElementById('blind-layer');

  const autoBtn = document.getElementById('auto-btn');
  const manualBtn = document.getElementById('manual-btn');
  const fanOnBtn = document.getElementById('fan-on-btn');
  const fanOffBtn = document.getElementById('fan-off-btn');
  const windowOpenBtn = document.getElementById('window-open-btn');
  const windowCloseBtn = document.getElementById('window-close-btn');
  const blindsOpenBtn = document.getElementById('blinds-open-btn');
  const blindsCloseBtn = document.getElementById('blinds-close-btn');

  let currentMode = 'auto';
  let ws;
  let windowState = 'closed';
  let blindsState = 'open';
  let manualLed = null;
  let manualFanOn = false;
  let currentUser = 'Guest';
  let isSignupMode = false;

  const authPage = document.getElementById('auth-page');
  const dashboardPage = document.getElementById('dashboard-page');
  const profilePage = document.getElementById('profile-page');
  const userDisplay = document.getElementById('current-user-display');
  const profileBtn = document.getElementById('profile-btn');
  const dashboardBtn = document.getElementById('dashboard-btn');
  const logoutBtn = document.getElementById('logout-btn');
  const authForm = document.getElementById('auth-form');
  const authUsername = document.getElementById('auth-username');
  const authPassword = document.getElementById('auth-password');
  const authSubmit = document.getElementById('auth-submit');
  const authSwitchBtn = document.getElementById('auth-switch-btn');
  const authSwitchText = document.getElementById('auth-switch-text');
  const authMessage = document.getElementById('auth-message');
  const profileUserName = document.getElementById('profile-user-name');

  // Sound detection welcome message
  let welcomeTimeout;

  function setErrorState() {
    document.body.classList.add('ws-error');
  }

  function clearErrorState() {
    document.body.classList.remove('ws-error');
  }

  function getStoredUsers() {
    return JSON.parse(localStorage.getItem('syncroUsers') || '{}');
  }

  function saveStoredUsers(users) {
    localStorage.setItem('syncroUsers', JSON.stringify(users));
  }

  function setUser(userName) {
    currentUser = userName;
    userDisplay.textContent = `Welcome, ${currentUser}`;
    profileUserName.textContent = currentUser;
    authMessage.textContent = '';
    localStorage.setItem('syncroCurrentUser', currentUser);
    sendUserToBackend(currentUser);
  }

  function sendUserToBackend(user) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'set', user }));
  }

  function showPage(page) {
    authPage.classList.toggle('hidden', page !== 'auth');
    dashboardPage.classList.toggle('hidden', page !== 'dashboard');
    profilePage.classList.toggle('hidden', page !== 'profile');
  }

  function showDashboard() {
    showPage('dashboard');
    setUser(currentUser);
  }

  function showAuth() {
    showPage('auth');
    authForm.reset();
    authMessage.textContent = '';
    authSubmit.textContent = isSignupMode ? 'Create account' : 'Sign In';
    authSwitchText.textContent = isSignupMode ? 'Already have an account?' : 'Need an account?';
    authSwitchBtn.textContent = isSignupMode ? 'Sign in' : 'Create account';
  }

  function showProfile() {
    showPage('profile');
  }

  function setModeButtonState() {
    autoBtn.classList.toggle('active', currentMode === 'auto');
    manualBtn.classList.toggle('active', currentMode === 'manual');
    document.body.classList.toggle('manual-active', currentMode === 'manual');
  }

  function updateControls() {
    const manualActive = currentMode === 'manual';
    fanOnBtn.disabled = !manualActive;
    fanOffBtn.disabled = !manualActive;
    windowOpenBtn.disabled = !manualActive;
    windowCloseBtn.disabled = !manualActive;
    blindsOpenBtn.disabled = !manualActive;
    blindsCloseBtn.disabled = !manualActive;
    setModeButtonState();
  }

  function showWelcomeMessage() {
    // Clear existing timeout if any
    if (welcomeTimeout) {
      clearTimeout(welcomeTimeout);
    }

    // Get or create welcome banner
    let welcomeBanner = document.getElementById('welcome-banner');
    if (!welcomeBanner) {
      welcomeBanner = document.createElement('div');
      welcomeBanner.id = 'welcome-banner';
      welcomeBanner.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 60px 80px;
        border-radius: 20px;
        font-size: 48px;
        font-weight: bold;
        text-align: center;
        z-index: 999;
        box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        animation: slideIn 0.5s ease-out;
      `;
      document.body.appendChild(welcomeBanner);

      // Add animation
      const style = document.createElement('style');
      style.textContent = `
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translate(-50%, -60%);
          }
          to {
            opacity: 1;
            transform: translate(-50%, -50%);
          }
        }
        @keyframes slideOut {
          from {
            opacity: 1;
            transform: translate(-50%, -50%);
          }
          to {
            opacity: 0;
            transform: translate(-50%, -40%);
          }
        }
      `;
      document.head.appendChild(style);
    }

    welcomeBanner.textContent = currentUser && currentUser !== 'Guest'
      ? `Welcome back, ${currentUser}`
      : 'Welcome to Synchro Twin';
    welcomeBanner.style.display = 'block';
    welcomeBanner.style.animation = 'slideIn 0.5s ease-out';

    // Hide after 3 seconds
    welcomeTimeout = setTimeout(() => {
      welcomeBanner.style.animation = 'slideOut 0.5s ease-out';
      setTimeout(() => {
        welcomeBanner.style.display = 'none';
      }, 500);
    }, 3000);
  }

  let audioContext;
  let alarmOscillator;
  let alarmGain;
  let fireAlertPlaying = false;

  function ensureAudioContext() {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {
        console.warn('Audio context resume blocked until user interacts with the page.');
      });
    }
  }

  function enableAudio() {
    ensureAudioContext();
    document.body.removeEventListener('pointerdown', enableAudio);
    document.body.removeEventListener('keydown', enableAudio);
  }

  function createAlarmOscillator() {
    if (fireAlertPlaying || !audioContext) return;
    alarmOscillator = audioContext.createOscillator();
    alarmGain = audioContext.createGain();
    alarmOscillator.type = 'square';
    alarmOscillator.frequency.setValueAtTime(440, audioContext.currentTime);
    alarmGain.gain.setValueAtTime(0.24, audioContext.currentTime);
    alarmOscillator.connect(alarmGain);
    alarmGain.connect(audioContext.destination);
    alarmOscillator.start();
    alarmOscillator.frequency.exponentialRampToValueAtTime(720, audioContext.currentTime + 0.35);
    fireAlertPlaying = true;
  }

  function startAlarmSound() {
    if (fireAlertPlaying) return;
    ensureAudioContext();
    if (audioContext.state === 'suspended') {
      audioContext.resume().then(() => {
        createAlarmOscillator();
      }).catch((error) => {
        console.warn('Audio alarm resume failed:', error);
      });
      return;
    }
    try {
      createAlarmOscillator();
    } catch (error) {
      console.warn('Audio alarm failed:', error);
    }
  }

  function stopAlarmSound() {
    if (!alarmOscillator || !alarmGain || !fireAlertPlaying) return;
    const now = audioContext.currentTime;
    alarmGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    alarmOscillator.stop(now + 0.25);
    alarmOscillator = null;
    alarmGain = null;
    fireAlertPlaying = false;
  }

  function showFireAlert() {
    let fireBanner = document.getElementById('fire-banner');
    if (!fireBanner) {
      fireBanner = document.createElement('div');
      fireBanner.id = 'fire-banner';
      fireBanner.style.cssText = `
        position: fixed;
        top: 10px;
        left: 50%;
        transform: translateX(-50%);
        background: #d32f2f;
        color: white;
        padding: 18px 32px;
        border-radius: 12px;
        font-size: 24px;
        font-weight: bold;
        z-index: 1000;
        box-shadow: 0 8px 20px rgba(0,0,0,0.3);
      `;
      document.body.appendChild(fireBanner);
    }
    fireBanner.textContent = 'FIRE ALERT! CHECK SYSTEM NOW';
    fireBanner.style.display = 'block';
    startAlarmSound();
  }

  function hideFireAlert() {
    const fireBanner = document.getElementById('fire-banner');
    if (fireBanner) {
      fireBanner.style.display = 'none';
    }
    stopAlarmSound();
  }

  function applyLedVisual(led, running) {
    ledStatus.className = 'led ' + (led || 'off');
    fan.classList.toggle('running', running);
    fan.classList.toggle('stopped', !running);
    fan.classList.toggle('cool', running);
    fan.classList.toggle('warm', !running && led === 'red');
  }

  function applyStatus(status) {
    tempSpan.textContent = status.temperature !== null ? status.temperature.toFixed(1) : '--';
    modeSpan.textContent = status.mode;
    energySpan.textContent = status.energySaved != null ? `${status.energySaved}s` : '--';
    if (status.userName) {
      currentUser = status.userName;
      userDisplay.textContent = `Welcome, ${currentUser}`;
      profileUserName.textContent = currentUser;
    }

    if (status.fireAlarm) {
      showFireAlert();
    } else {
      hideFireAlert();
    }

    // Handle sound detection
    if (status.soundDetected) {
      showWelcomeMessage();
    }

    if (status.mode !== currentMode) {
      currentMode = status.mode;
      if (currentMode === 'auto') {
        manualLed = null;
        manualFanOn = false;
      }
    }

    const isManual = currentMode === 'manual';
    const effectiveLed = isManual
      ? (manualLed || 'red')
      : (status.led || 'red');
    const effectiveRunning = isManual ? manualFanOn : status.fanOn;

    applyLedVisual(effectiveLed, effectiveRunning);

    if (currentMode === 'auto') {
      windowState = status.led === 'red' ? 'open' : 'closed';
    }

    windowStatus.textContent = windowState;
    blindsStatus.textContent = blindsState;
    blindLayer.classList.toggle('open', blindsState === 'open');
    blindLayer.classList.toggle('closed', blindsState !== 'open');
    document.querySelector('.window-frame')?.classList.toggle('open', windowState === 'open');

    updateControls();
  }

  function connectWebSocket() {
    ws = new WebSocket(`ws://${location.host}`);

    ws.onopen = () => {
      clearErrorState();
      if (currentUser && currentUser !== 'Guest') {
        sendUserToBackend(currentUser);
      }
    };

    ws.onerror = () => {
      setErrorState();
      alert('Dashboard cannot connect to backend. Make sure the backend is running and you are accessing the dashboard via the backend server (not file://).');
    };

    ws.onclose = () => {
      setErrorState();
    };

    ws.onmessage = (event) => {
      const status = JSON.parse(event.data);
      applyStatus(status);
    };
  }

  function sendCommand(cmd) {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      alert('Cannot send command: not connected to backend.');
      return;
    }
    ws.send(JSON.stringify(cmd));
  }

  function handleAuthSubmit(event) {
    event.preventDefault();
    const username = authUsername.value.trim();
    const password = authPassword.value.trim();
    if (!username || !password) {
      authMessage.textContent = 'Please enter both username and password.';
      return;
    }
    const users = getStoredUsers();
    if (isSignupMode) {
      if (users[username]) {
        authMessage.textContent = 'Username already exists. Choose another name.';
        return;
      }
      users[username] = password;
      saveStoredUsers(users);
      setUser(username);
      showDashboard();
      showWelcomeMessage();
      return;
    }
    if (!users[username] || users[username] !== password) {
      authMessage.textContent = 'Login failed. Check username and password.';
      return;
    }
    setUser(username);
    showDashboard();
    showWelcomeMessage();
  }

  function toggleAuthMode() {
    isSignupMode = !isSignupMode;
    showAuth();
  }

  function logout() {
    currentUser = 'Guest';
    setUser(currentUser);
    showAuth();
  }

  function setMode(mode) {
    currentMode = mode;
    if (mode === 'auto') {
      manualLed = null;
    }
    modeSpan.textContent = mode;
    updateControls();
    sendCommand({ type: 'set', mode });
  }

  autoBtn.onclick = () => setMode('auto');
  manualBtn.onclick = () => setMode('manual');
  fanOnBtn.onclick = () => {
    manualFanOn = true;
    manualLed = 'blue';
    applyLedVisual('blue', true);
    sendCommand({ type: 'set', led: 'blue' });
  };
  fanOffBtn.onclick = () => {
    manualFanOn = false;
    manualLed = 'red';
    applyLedVisual('red', false);
    sendCommand({ type: 'set', led: 'red' });
  };

  windowOpenBtn.onclick = () => {
    windowState = 'open';
    windowStatus.textContent = 'open';
    document.querySelector('.window-frame')?.classList.add('open');
  };
  windowCloseBtn.onclick = () => {
    windowState = 'closed';
    windowStatus.textContent = 'closed';
    document.querySelector('.window-frame')?.classList.remove('open');
  };
  blindsOpenBtn.onclick = () => {
    blindsState = 'open';
    blindsStatus.textContent = 'open';
    blindLayer.classList.add('open');
    blindLayer.classList.remove('closed');
  };
  blindsCloseBtn.onclick = () => {
    blindsState = 'closed';
    blindsStatus.textContent = 'closed';
    blindLayer.classList.add('closed');
    blindLayer.classList.remove('open');
  };

  authForm.addEventListener('submit', handleAuthSubmit);
  authSwitchBtn.addEventListener('click', toggleAuthMode);
  profileBtn.addEventListener('click', showProfile);
  dashboardBtn.addEventListener('click', showDashboard);
  logoutBtn.addEventListener('click', logout);
  document.body.addEventListener('pointerdown', enableAudio, { once: true });
  document.body.addEventListener('keydown', enableAudio, { once: true });

  const storedUser = localStorage.getItem('syncroCurrentUser');
  if (storedUser && storedUser !== 'Guest') {
    currentUser = storedUser;
    showDashboard();
  } else {
    showAuth();
  }

  connectWebSocket();
  updateControls();
});

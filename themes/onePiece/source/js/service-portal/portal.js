const portal = document.querySelector('[data-service-portal]');
const title = portal.querySelector('[data-portal-title]');
const status = portal.querySelector('[data-portal-status]');
const login = portal.querySelector('[data-portal-login]');
const logout = portal.querySelector('[data-portal-logout]');
const guestStatus = status.textContent;
const redirectUri = new URL(portal.dataset.returnPath, location.origin).href;
const sessionHint = `${portal.dataset.clientId}:returning`;

// This tab hint only triggers a new check with Keycloak after a page reload.
function rememberSession(remember) {
  try {
    const returning = sessionStorage.getItem(sessionHint) === '1';
    if (remember) sessionStorage.setItem(sessionHint, '1');
    else sessionStorage.removeItem(sessionHint);
    return returning;
  } catch {
    return false;
  }
}

function showGuest(message = guestStatus) {
  title.textContent = '全部服务';
  status.textContent = message;
  logout.hidden = true;
  login.hidden = false;
  login.disabled = false;
}

function showSignedIn() {
  title.textContent = '已统一登录';
  status.textContent = '各服务会根据你的账号权限开放相应功能。';
  login.hidden = true;
  logout.hidden = false;
  logout.disabled = false;
}

async function connect() {
  const { default: Keycloak } = await import('./keycloak.js');
  const { server, realm, clientId } = portal.dataset;
  const auth = new Keycloak({ url: server, realm, clientId });
  let signingOut = false;
  let sessionEnded = false;
  let channel;
  const resetSession = () => {
    sessionEnded = true;
    rememberSession(false);
    auth.clearToken();
    showGuest('已退出本门户。其他服务的会话状态请在各服务中确认。');
  };
  // Same-origin portal tabs only exchange a logout signal, never tokens.
  try {
    channel = new BroadcastChannel([server, realm, clientId].join('|'));
    channel.onmessage = ({data}) => {
      if (data === 'logout') resetSession();
    };
  } catch {
    // Some privacy settings disallow cross-tab communication.
  }

  login.addEventListener('click', async () => {
    login.disabled = true;
    status.textContent = '正在前往认证中心…';
    try {
      await auth.login({ redirectUri, locale: 'zh-CN' });
    } catch {
      showGuest('暂时无法打开认证中心，请重试。');
    }
  });

  logout.addEventListener('click', async () => {
    signingOut = true;
    logout.disabled = true;
    rememberSession(false);
    status.textContent = '正在退出统一登录…';
    try {
      await auth.logout({ redirectUri });
      resetSession();
      channel?.postMessage('logout');
    } catch {
      signingOut = false;
      rememberSession(true);
      showSignedIn();
      status.textContent = '退出统一登录失败，请重试。';
    }
  });

  const refresh = async () => {
    if (!auth.authenticated || signingOut || sessionEnded) return;
    try {
      await auth.updateToken(5);
      if (sessionEnded) auth.clearToken();
    } catch {
      if (signingOut || sessionEnded) return;
      rememberSession(false);
      auth.clearToken();
      showGuest('登录会话已结束，请重新登录。');
    }
  };

  auth.onTokenExpired = refresh;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });

  // Consume the hint before redirecting so a failed check cannot loop.
  const returning = rememberSession(false);
  try {
    const signedIn = await auth.init({
      onLoad: returning && !location.hash ? 'check-sso' : undefined,
      checkLoginIframe: false,
      pkceMethod: 'S256',
      responseMode: 'fragment',
      logoutMethod: 'POST',
      redirectUri
    });
    if (sessionEnded) {
      resetSession();
    } else if (signedIn) {
      rememberSession(true);
      showSignedIn();
    } else {
      showGuest();
    }
  } catch {
    auth.clearToken();
    showGuest('登录未完成，请重试。');
  }
}

connect().catch(() => {
  status.textContent = '统一登录加载失败，请刷新页面重试。';
});

(() => {
  const {endpoint,key:publishableKey} = window.arcadePublication;
  const accountEmail = 'belem.happycode@gmail.com';
  const $ = selector => document.querySelector(selector);
  const dialog = $('#teacher');
  const loginForm = $('#teacher-login');
  const status = $('#teacher-status');
  const sessionKey = 'arcade-publisher-access';
  let token = sessionStorage.getItem(sessionKey);

  function message(text) {
    status.textContent = text;
    status.hidden = !text;
  }

  async function request(path, body, accessToken) {
    const headers = {apikey:publishableKey, 'Content-Type':'application/json'};
    if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
    const response = await fetch(endpoint + path, {method:'POST', headers, body:JSON.stringify(body)});
    if (!response.ok) {
      const error = new Error('Falha na consulta ao Supabase.');
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  }

  function showSession(allowed, feedback = '') {
    loginForm.hidden = !!token;
    $('#teacher-tools').hidden = !allowed;
    $('#teacher-logout').hidden = !token;
    $('#teacher-menu-status').textContent = token ? 'Conta Admin do Arcade' : 'Entre com a conta Admin do Arcade.';
    $('.upload').textContent = token ? 'Abrir área do professor' : 'Entrar como Admin';
    message(feedback);
  }

  function clearSession() {
    token = null;
    sessionStorage.removeItem(sessionKey);
  }

  async function checkAccess() {
    showSession(false, token ? 'Verificando seu acesso…' : '');
    if (!token) return false;
    try {
      const allowed = await request('/rest/v1/rpc/arcade_publisher_access', {}, token);
      if (allowed !== true) clearSession();
      showSession(allowed === true, allowed === true ? '' : 'Esta conta não tem acesso à publicação.');
      return allowed === true;
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        clearSession();
        showSession(false, 'Entre novamente como Admin.');
      } else {
        showSession(false, 'Não foi possível verificar seu acesso. Feche e abra a área para tentar novamente.');
      }
      return false;
    }
  }

  window.arcadeTeacherAllowed = async () => {
    const allowed = await checkAccess();
    if (!allowed && !dialog.open) {
      $('#upload').close();
      dialog.showModal();
    }
    return allowed;
  };
  window.arcadePublishGame = (metadata,file,cover,progress) => {
    if (!token) throw Error('Entre novamente como Admin.');
    return window.arcadePublication.publish(metadata,file,cover,token,progress);
  };

  $('.upload').onclick = () => {
    $('.account').open = false;
    dialog.showModal();
    checkAccess();
  };
  $('#teacher-prepare').onclick = async () => {
    if (!await checkAccess() || !dialog.open) return;
    dialog.close();
    $('#upload').showModal();
  };
  $('#teacher-logout').onclick = async () => {
    const current = token;
    clearSession();
    showSession(false);
    $('#teacher-menu-status').textContent = 'Sessão encerrada.';
    if (current) await request('/auth/v1/logout?scope=local', {}, current).catch(()=>{});
  };

  loginForm.onsubmit = async event => {
    event.preventDefault();
    const fields = new FormData(loginForm);
    if (fields.get('username').trim().toLowerCase() !== 'admin') {
      message('Confira o usuário e a senha.');
      return;
    }
    const button = loginForm.querySelector('button');
    button.disabled = true;
    message('Entrando…');
    try {
      const result = await request('/auth/v1/token?grant_type=password', {email:accountEmail,password:fields.get('password')});
      if (!result.access_token) throw new Error();
      token = result.access_token;
      sessionStorage.setItem(sessionKey,token);
      loginForm.reset();
      await checkAccess();
    } catch (error) {
      message(error.status === 429 ? 'Muitas tentativas. Aguarde e tente novamente.' : 'Não foi possível entrar. Confira o usuário e a senha.');
    } finally {
      button.disabled = false;
    }
  };
  showSession(false);
  if (new URLSearchParams(location.search).get('area') === 'professor') $('.upload').click();
})();

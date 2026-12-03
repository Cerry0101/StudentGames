(() => {
  const endpoint = 'https://cayvwmufzacarbewwgak.supabase.co';
  const publishableKey = 'sb_publishable_i1BpVjQTZmxJ1Xu2LzMa-w_P3sDFX0j';
  const $ = selector => document.querySelector(selector);
  const dialog = $('#teacher');
  const loginForm = $('#teacher-login');
  const status = $('#teacher-status');
  const sessionKey = 'arcade-teacher-access';
  let token = sessionStorage.getItem(sessionKey);
  let role;

  async function request(path, body, accessToken) {
    const headers = {apikey: publishableKey, 'Content-Type': 'application/json'};
    if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
    const response = await fetch(endpoint + path, {method:'POST', headers, body:JSON.stringify(body)});
    const data = response.status === 204 ? null : await response.json();
    if (!response.ok) {
      const error = new Error('Falha na consulta ao Supabase.');
      error.status = response.status;
      error.code = data?.error_code ?? data?.code;
      throw error;
    }
    return data;
  }

  function rpc(name, body = {}) {
    return request('/rest/v1/rpc/arcade_' + name, body, token);
  }

  function showRole(message = '') {
    loginForm.hidden = !!token;
    $('#teacher-session').hidden = !token;
    $('#teacher-tools').hidden = role !== 'teacher' && role !== 'admin';
    $('#teacher-admin').hidden = role !== 'admin';
    if (role !== 'admin') $('#teacher-requests').replaceChildren();
    status.textContent = message;
  }

  function clearSession() {
    token = null;
    role = undefined;
    sessionStorage.removeItem(sessionKey);
  }

  async function showRequests() {
    const requests = await rpc('teacher_requests');
    const list = $('#teacher-requests');
    if (role !== 'admin') return;
    list.replaceChildren();
    if (!requests.length) {
      const empty = document.createElement('li');
      empty.textContent = 'Nenhum pedido pendente.';
      list.append(empty);
    }
    for (const item of requests) {
      const row = document.createElement('li');
      const email = document.createElement('span');
      email.textContent = item.email;
      const approve = document.createElement('button');
      approve.type = 'button';
      approve.className = 'outline';
      approve.textContent = 'Aprovar';
      approve.setAttribute('aria-label', 'Aprovar ' + item.email);
      approve.onclick = async () => {
        approve.disabled = true;
        try {
          const approved = await rpc('approve_teacher', {target_user:item.user_id});
          await showRequests();
          status.textContent = approved ? 'Acesso aprovado.' : 'Este pedido já foi resolvido.';
        } catch {
          status.textContent = 'Não foi possível concluir a aprovação.';
        } finally {
          approve.disabled = false;
        }
      };
      row.append(email,approve);
      list.append(row);
    }
  }

  async function checkAccess({listRequests = false} = {}) {
    role = undefined;
    showRole(token ? 'Verificando sua conta…' : '');
    if (!token) return false;
    try {
      role = await rpc('teacher_access');
      showRole(role === 'pending' ? 'Seu pedido está aguardando aprovação.' : role === 'admin' ? 'Conta administradora.' : 'Acesso de professor aprovado.');
      if (role === 'admin' && listRequests) {
        try { await showRequests(); }
        catch { status.textContent = 'Não foi possível carregar os pedidos de acesso.'; }
      }
      return role === 'teacher' || role === 'admin';
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        clearSession();
        showRole('Entre novamente com seu e-mail confirmado.');
      } else {
        showRole('Não foi possível verificar seu acesso. Tente novamente.');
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

  $('.upload').onclick = () => {
    $('.account').open = false;
    dialog.showModal();
    checkAccess({listRequests:true});
  };
  $('#teacher-refresh').onclick = () => checkAccess({listRequests:true});
  $('#teacher-prepare').onclick = async () => {
    if (!await checkAccess() || !dialog.open) return;
    dialog.close();
    $('#upload').showModal();
  };
  $('#teacher-logout').onclick = async () => {
    const current = token;
    clearSession();
    showRole('Sessão encerrada.');
    if (current) await request('/auth/v1/logout?scope=local', {}, current).catch(()=>{});
  };

  loginForm.onsubmit = async event => {
    event.preventDefault();
    const signup = event.submitter?.value === 'signup';
    const fields = new FormData(loginForm);
    const buttons = [...loginForm.querySelectorAll('button')];
    buttons.forEach(button => { button.disabled = true; });
    status.textContent = signup ? 'Solicitando acesso…' : 'Entrando…';
    try {
      const credentials = {email:fields.get('email').trim(), password:fields.get('password')};
      const path = signup
        ? '/auth/v1/signup?redirect_to=' + encodeURIComponent(new URL('./',location.href).href)
        : '/auth/v1/token?grant_type=password';
      const result = await request(path,credentials);
      loginForm.reset();
      if (!result.access_token) {
        showRole('Confira seu e-mail e confirme o cadastro. Depois, entre para enviar seu pedido ao administrador.');
        return;
      }
      token = result.access_token;
      sessionStorage.setItem(sessionKey,token);
      await checkAccess({listRequests:true});
    } catch (error) {
      status.textContent = error.code === 'email_not_confirmed' ? 'Confirme seu e-mail antes de entrar.'
        : error.status === 429 ? 'Muitas tentativas. Aguarde e tente novamente.'
        : signup ? 'Não foi possível cadastrar. Use uma senha de pelo menos oito caracteres ou tente entrar.'
        : 'Não foi possível entrar. Confira o e-mail e a senha.';
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
  };
  if (location.hash.startsWith('#access_token=')) {
    history.replaceState(null,'',location.pathname+location.search);
  }
})();

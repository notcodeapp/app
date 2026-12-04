(() => {
  "use strict";

  const API_BASE = "https://gentle-base-825d.notkovvik.workers.dev";
  const TOKEN_KEY = "notcode_site_session_token";

  const q = (id) => document.getElementById(id);
  const state = {
    token: localStorage.getItem(TOKEN_KEY) || "",
    user: null,
    providers: [],
    chats: [],
    activeChatId: "",
    revealedVaultIds: new Set(),
    latestSecret: "",
    latestRecoveryCodes: [],
    activeTab: "overview",
    captchaId: "",
  };

  const siteSelfUrl = () => `${location.origin}${location.pathname}`;

  function toast(message) {
    const el = q("toast");
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { el.hidden = true; }, 4200);
  }

  function showView(viewId) {
    for (const id of ["loading-view", "auth-view", "gate-view", "dashboard-view"]) {
      q(id).hidden = id !== viewId;
    }
    if (viewId === "auth-view") loadCaptcha();
  }

  async function loadCaptcha() {
    try {
      const res = await fetch(`${API_BASE}/api/auth/captcha`);
      const data = await res.json();
      state.captchaId = data.id || "";
      q("captcha-question").textContent = data.question || "—";
      q("captcha-answer").value = "";
    } catch {
      q("captcha-question").textContent = "Ошибка загрузки";
    }
  }

  function startResendCooldown(btn, seconds = 120) {
    clearInterval(btn._cooldownTimer);
    let left = seconds;
    const update = () => {
      if (left <= 0) {
        clearInterval(btn._cooldownTimer);
        btn.disabled = false;
        btn.textContent = "Отправить ещё раз";
        return;
      }
      const m = Math.floor(left / 60);
      const s = String(left % 60).padStart(2, "0");
      btn.disabled = true;
      btn.textContent = `Через ${m}:${s}`;
      left -= 1;
    };
    update();
    btn._cooldownTimer = setInterval(update, 1000);
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll(".acc-menu-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tab);
    });
    for (const id of ["overview", "chat", "vault", "security", "drive", "sessions"]) {
      q(`tab-${id}`).hidden = id !== tab;
    }
  }

  function setToken(token) {
    state.token = token;
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  async function api(path, options = {}) {
    const headers = {
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {}),
    };
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }

    if (res.status === 401) {
      setToken("");
      state.user = null;
      showView("auth-view");
      throw new Error(data.error || "Сессия истекла — войдите заново");
    }
    if (res.status === 403 && data.code === "2FA_REQUIRED") {
      showView("gate-view");
      throw new Error(data.error || "Требуется подтверждение 2FA");
    }
    if (!res.ok) {
      throw new Error(data.error || `Ошибка HTTP ${res.status}`);
    }
    return data;
  }

  function consumeUrlHash() {
    if (!location.hash) return {};
    const params = new URLSearchParams(location.hash.slice(1));
    const result = {
      token: params.get("token") || "",
      error: params.get("error") || "",
      drive: params.get("drive") || "",
      linked: params.get("linked") || "",
    };
    history.replaceState(null, "", location.pathname + location.search);
    return result;
  }

  function maskKey(key) {
    const s = String(key || "");
    if (!s) return "—";
    if (s.length <= 8) return "••••••••";
    return `${s.slice(0, 4)}••••••${s.slice(-4)}`;
  }

  function formatDate(isoOrMs) {
    if (!isoOrMs) return "—";
    const d = typeof isoOrMs === "number"
      ? new Date(isoOrMs)
      : new Date(String(isoOrMs).includes("T") || String(isoOrMs).includes("Z") ? isoOrMs : `${isoOrMs}Z`);
    return Number.isNaN(d.getTime()) ? String(isoOrMs) : d.toLocaleString("ru-RU");
  }

  function providerLabel(p) {
    if (p === "google") return "Google";
    if (p === "email") return "Почта";
    return "GitHub";
  }

  async function loadAll() {
    if (!state.token) {
      showView("auth-view");
      return;
    }
    showView("loading-view");
    try {
      const me = await api("/api/me");
      state.user = me.user;
      q("btn-gate-send-email").hidden = !me.user.email_2fa_enabled;
      if (me.user.twofa_enabled && !me.user.twofa_verified) {
        showView("gate-view");
        return;
      }
      renderProfile(me.user);
      showView("dashboard-view");
      await Promise.all([loadTwoFactor(), loadDriveStatus(), loadVault(), loadSessions()]);
    } catch (err) {
      if (!state.token) {
        q("auth-error").textContent = err.message || "Не удалось войти";
      }
    }
  }

  function renderProfile(user) {
    q("profile-avatar").src = user.avatar_url || "assets/notcode-app-icon.svg";
    q("profile-name").textContent = user.provider === "github" ? `@${user.username}` : user.username;
    q("profile-provider").textContent = `Вход: ${providerLabel(user.provider)}`;

    const badge = q("profile-twofa-badge");
    badge.className = `acc-badge ${user.twofa_enabled ? "acc-badge-ok" : "acc-badge-warn"}`;
    badge.textContent = user.twofa_enabled ? "2FA активна" : "2FA выключена";
    q("profile-expiry").textContent = `До ${formatDate(user.expires_at)}`;

    // Привязанные аккаунты
    q("link-github-status").textContent = user.github_linked
      ? `Привязан: @${user.github_login || user.username}`
      : "Не привязан";
    q("btn-link-github").textContent = user.github_linked ? "Перепривязать GitHub" : "Привязать GitHub";

    q("link-google-status").textContent = user.google_linked
      ? `Привязан: ${user.google_email || "Google"}`
      : "Не привязан";
    q("btn-link-google").textContent = user.google_linked ? "Перепривязать Google" : "Привязать Google";

    q("link-email-status").textContent = user.email
      ? `${user.email} (${user.email_verified ? "подтверждена" : "не подтверждена"})`
      : "Не привязана";
  }

  async function loadTwoFactor() {
    q("twofa-error").textContent = "";
    const status = await api("/api/2fa/status");
    const pill = q("twofa-status-pill");
    if (status.totpEnabled) {
      pill.className = "acc-badge acc-badge-ok";
      pill.textContent = "TOTP ВКЛ";
      q("twofa-disabled-box").hidden = true;
      q("twofa-enabled-box").hidden = false;
      q("twofa-recovery-count").textContent = `${status.recoveryRemaining} / 8`;
    } else {
      pill.className = "acc-badge acc-badge-warn";
      pill.textContent = status.emailTwofaEnabled ? "EMAIL 2FA" : "ВЫКЛЮЧЕНА";
      q("twofa-enabled-box").hidden = true;
      q("twofa-disabled-box").hidden = false;
      q("twofa-setup-box").hidden = true;
    }

    q("email-2fa-status").textContent = status.emailTwofaEnabled
      ? "Включено (код отправляется на привязанную почту)"
      : "Выключено";
    q("btn-toggle-email-2fa").textContent = status.emailTwofaEnabled ? "Выключить" : "Включить";
    q("btn-toggle-email-2fa").dataset.enabled = status.emailTwofaEnabled ? "1" : "0";

    if (state.user) {
      state.user.twofa_enabled = status.enabled;
      state.user.email_2fa_enabled = status.emailTwofaEnabled;
      renderProfile(state.user);
    }
  }

  async function loadDriveStatus() {
    q("drive-error").textContent = "";
    try {
      const status = await api("/api/google/status");
      const pill = q("drive-status-pill");
      if (status.connected) {
        pill.className = "acc-badge acc-badge-ok";
        pill.textContent = "ПОДКЛЮЧЁН";
        q("drive-disconnected-box").hidden = true;
        q("drive-connected-box").hidden = false;
        q("drive-email").textContent = status.email || "Google Drive";
      } else {
        pill.className = "acc-badge";
        pill.textContent = "НЕ ПРИВЯЗАН";
        q("drive-connected-box").hidden = true;
        q("drive-disconnected-box").hidden = false;
      }
    } catch (err) {
      q("drive-error").textContent = err.message;
    }
  }

  async function loadVault() {
    q("vault-error").textContent = "";
    const listEl = q("vault-list");
    try {
      const data = await api("/api/vault?since=0");
      const items = Array.isArray(data.items) ? data.items : [];
      state.providers = items.filter((it) => it.kind === "provider");
      state.chats = items.filter((it) => it.kind === "chat").sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

      q("menu-key-count").textContent = String(state.providers.length);
      q("menu-chat-count").textContent = String(state.chats.length);

      renderVaultProviders();
      renderChatSection();
    } catch (err) {
      q("vault-error").textContent = err.message;
      listEl.innerHTML = "";
    }
  }

  function renderVaultProviders() {
    const listEl = q("vault-list");
    if (!state.providers.length) {
      listEl.innerHTML = `<p class="acc-muted">Сохранённых API-ключей пока нет. Добавьте первый ключ ниже.</p>`;
      return;
    }
    listEl.replaceChildren(...state.providers.map((item) => {
      const d = item.data || {};
      const wrap = document.createElement("div");
      wrap.className = "acc-link-row";

      const info = document.createElement("div");
      const title = document.createElement("div");
      title.style.fontWeight = "700";
      title.textContent = d.name || item.id;

      const meta = document.createElement("div");
      meta.className = "acc-muted";
      const revealed = state.revealedVaultIds.has(item.id);
      const parts = [`Ключ: ${revealed ? (d.apiKey || "—") : maskKey(d.apiKey)}`];
      if (d.model) parts.push(`Модель: ${d.model}`);
      if (d.baseUrl) parts.push(`URL: ${d.baseUrl}`);
      meta.textContent = parts.join(" · ");
      info.append(title, meta);

      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "acc-btn acc-btn-sm";
      toggleBtn.textContent = revealed ? "Скрыть" : "Показать";
      toggleBtn.onclick = () => {
        if (state.revealedVaultIds.has(item.id)) state.revealedVaultIds.delete(item.id);
        else state.revealedVaultIds.add(item.id);
        renderVaultProviders();
      };

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "acc-btn acc-btn-sm";
      copyBtn.textContent = "Копировать";
      copyBtn.onclick = async () => {
        await navigator.clipboard.writeText(String(d.apiKey || ""));
        toast("API-ключ скопирован");
      };

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "acc-btn acc-btn-sm acc-btn-danger";
      delBtn.textContent = "Удалить";
      delBtn.onclick = async () => {
        if (!confirm(`Удалить ключ «${d.name || item.id}» из хранилища?`)) return;
        await api(`/api/vault/provider/${encodeURIComponent(item.id)}`, { method: "DELETE" });
        toast("Ключ удалён");
        loadVault();
      };

      actions.append(toggleBtn, copyBtn, delBtn);
      wrap.append(info, actions);
      return wrap;
    }));
  }

  function renderChatSection() {
    const select = q("chat-provider-select");
    const prev = select.value;
    if (!state.providers.length) {
      select.innerHTML = `<option value="">Нет ключей — добавьте в Vault</option>`;
    } else {
      select.replaceChildren(...state.providers.map((p) => {
        const opt = document.createElement("option");
        opt.value = p.id;
        opt.textContent = p.data?.name || p.id;
        return opt;
      }));
      if (prev && state.providers.some((p) => p.id === prev)) select.value = prev;
    }

    if (!state.activeChatId && state.chats.length) {
      state.activeChatId = state.chats[0].id;
    }

    const threadList = q("chat-thread-list");
    if (!state.chats.length) {
      threadList.innerHTML = `<p class="acc-muted" style="padding:6px">Чатов пока нет</p>`;
    } else {
      threadList.replaceChildren(...state.chats.map((c) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `chat-thread-btn ${c.id === state.activeChatId ? "active" : ""}`;
        btn.textContent = (c.data?.title || "Новый чат").slice(0, 32);
        btn.onclick = () => {
          state.activeChatId = c.id;
          renderChatSection();
        };
        return btn;
      }));
    }

    const active = state.chats.find((c) => c.id === state.activeChatId);
    const msgBox = q("chat-messages");
    const msgs = Array.isArray(active?.data?.messages) ? active.data.messages : [];
    if (!msgs.length) {
      msgBox.innerHTML = `<p class="acc-muted" style="margin:auto;text-align:center">Выберите сохранённый ключ сверху и напишите первое сообщение.</p>`;
    } else {
      msgBox.replaceChildren(...msgs.map((m) => {
        const div = document.createElement("div");
        div.className = `chat-msg ${m.role === "user" ? "chat-msg-user" : "chat-msg-assistant"}`;
        div.textContent = m.content || "";
        return div;
      }));
      msgBox.scrollTop = msgBox.scrollHeight;
    }
  }

  async function saveChatToVault(chatId, title, messages) {
    const updatedAt = Date.now();
    await api("/api/vault", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ kind: "chat", id: chatId, updatedAt, data: { title, messages } }],
      }),
    });
  }

  async function loadSessions() {
    const listEl = q("sessions-list");
    try {
      const data = await api("/api/sessions");
      const sessions = Array.isArray(data.sessions) ? data.sessions : [];
      q("menu-sess-count").textContent = String(sessions.length);

      if (!sessions.length) {
        listEl.innerHTML = `<p class="acc-muted">Активных сессий нет.</p>`;
        return;
      }
      listEl.replaceChildren(...sessions.map((s) => {
        const row = document.createElement("div");
        row.className = "acc-link-row";

        const left = document.createElement("div");
        const title = document.createElement("div");
        title.style.fontWeight = "700";
        const loc = [s.city, s.country].filter(Boolean).join(", ");
        title.textContent = `${s.device || "Устройство"}${loc ? ` · ${loc}` : ""}`;

        const meta = document.createElement("div");
        meta.className = "acc-muted";
        const metaParts = [];
        if (s.ip) metaParts.push(`IP: ${s.ip}`);
        if (s.loginProvider) metaParts.push(`Вход: ${providerLabel(s.loginProvider)}`);
        metaParts.push(`Активность: ${formatDate(s.lastSeenAt || s.createdAt)}`);
        meta.textContent = metaParts.join(" · ");
        left.append(title, meta);

        const right = document.createElement("div");
        right.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap";
        if (s.isCurrent) {
          const cur = document.createElement("span");
          cur.className = "acc-badge acc-badge-ok";
          cur.textContent = "Текущая";
          right.append(cur);
        }
        if (s.twofaVerifiedAt) {
          const tfa = document.createElement("span");
          tfa.className = "acc-badge acc-badge-blue";
          tfa.textContent = "2FA OK";
          right.append(tfa);
        }
        if (!s.isCurrent) {
          const killBtn = document.createElement("button");
          killBtn.type = "button";
          killBtn.className = "acc-btn acc-btn-sm acc-btn-danger";
          killBtn.textContent = "Завершить";
          killBtn.onclick = async () => {
            await api(`/api/sessions/${s.id}`, { method: "DELETE" });
            toast("Сессия завершена");
            loadSessions();
          };
          right.append(killBtn);
        }
        row.append(left, right);
        return row;
      }));
    } catch (err) {
      listEl.innerHTML = `<p class="acc-error">${err.message}</p>`;
    }
  }

  // ---- Navigation & Auth ----
  document.querySelectorAll(".acc-menu-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
  });

  q("btn-github-login").onclick = () => {
    location.href = `${API_BASE}/auth/github?source=site&next=${encodeURIComponent(siteSelfUrl())}`;
  };
  q("btn-google-login").onclick = () => {
    location.href = `${API_BASE}/auth/google?source=site&next=${encodeURIComponent(siteSelfUrl())}`;
  };

  async function requestEmailLoginCode(triggerBtn) {
    const email = q("email-login-input").value.trim();
    const captchaAnswer = q("captcha-answer").value.trim();
    q("auth-error").textContent = "";
    triggerBtn.disabled = true;
    try {
      await api("/api/auth/email/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, captchaId: state.captchaId, captchaAnswer }),
      });
      q("email-login-code-box").hidden = false;
      startResendCooldown(q("btn-email-resend"), 120);
      toast(`Код отправлен на ${email}. Проверьте также папку «Спам».`);
      loadCaptcha();
    } catch (err) {
      q("auth-error").textContent = err.message;
      loadCaptcha();
    } finally {
      if (triggerBtn !== q("btn-email-resend")) triggerBtn.disabled = false;
    }
  }

  q("btn-captcha-refresh").onclick = loadCaptcha;
  q("btn-email-request").onclick = () => requestEmailLoginCode(q("btn-email-request"));
  q("btn-email-resend").onclick = () => requestEmailLoginCode(q("btn-email-resend"));

  q("btn-email-verify").onclick = async () => {
    const email = q("email-login-input").value.trim();
    const code = q("email-login-code").value.trim();
    q("auth-error").textContent = "";
    try {
      const res = await api("/api/auth/email/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      setToken(res.token);
      q("email-login-code").value = "";
      await loadAll();
    } catch (err) {
      q("auth-error").textContent = err.message;
    }
  };

  // ---- Linking ----
  q("btn-link-github").onclick = () => {
    location.href = `${API_BASE}/auth/github?source=site&token=${encodeURIComponent(state.token)}&next=${encodeURIComponent(siteSelfUrl())}`;
  };
  q("btn-link-google").onclick = () => {
    location.href = `${API_BASE}/auth/google?token=${encodeURIComponent(state.token)}&next=${encodeURIComponent(siteSelfUrl())}`;
  };
  async function sendLinkEmailCode(triggerBtn) {
    q("overview-error").textContent = "";
    const email = q("link-email-input").value.trim();
    triggerBtn.disabled = true;
    try {
      await api("/api/email/link/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      q("link-email-code-box").hidden = false;
      startResendCooldown(q("btn-link-email-resend"), 120);
      toast(`Код подтверждения отправлен на ${email}`);
    } catch (err) {
      q("overview-error").textContent = err.message;
    } finally {
      if (triggerBtn !== q("btn-link-email-resend")) triggerBtn.disabled = false;
    }
  }
  q("btn-link-email-send").onclick = () => sendLinkEmailCode(q("btn-link-email-send"));
  q("btn-link-email-resend").onclick = () => sendLinkEmailCode(q("btn-link-email-resend"));
  q("btn-link-email-confirm").onclick = async () => {
    q("overview-error").textContent = "";
    const email = q("link-email-input").value.trim();
    const code = q("link-email-code").value.trim();
    try {
      await api("/api/email/link/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      q("link-email-code-box").hidden = true;
      q("link-email-code").value = "";
      toast("Почта подтверждена и привязана");
      await loadAll();
    } catch (err) {
      q("overview-error").textContent = err.message;
    }
  };

  // ---- Gate & Logout ----
  q("btn-gate-verify").onclick = async () => {
    const code = q("gate-code-input").value.trim();
    q("gate-error").textContent = "";
    try {
      await api("/api/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      q("gate-code-input").value = "";
      toast("2FA подтверждена");
      await loadAll();
    } catch (err) {
      q("gate-error").textContent = err.message;
    }
  };
  q("btn-gate-send-email").onclick = async () => {
    const btn = q("btn-gate-send-email");
    q("gate-error").textContent = "";
    btn.disabled = true;
    try {
      const res = await api("/api/2fa/email/send", { method: "POST" });
      toast(`Код 2FA отправлен на ${res.email}`);
    } catch (err) {
      q("gate-error").textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  };

  const logout = async () => {
    if (!confirm("Вы уверены, что хотите выйти из аккаунта NotCode?")) return;
    try {
      if (state.token) await api("/api/sessions?scope=current", { method: "DELETE" });
    } catch {}
    setToken("");
    state.user = null;
    showView("auth-view");
    toast("Вы вышли из аккаунта");
  };
  q("btn-logout").onclick = logout;
  q("btn-gate-logout").onclick = logout;
  q("btn-refresh-all").onclick = () => loadAll().then(() => toast("Данные обновлены"));

  // ---- 2FA ----
  q("btn-twofa-start").onclick = async () => {
    q("twofa-error").textContent = "";
    try {
      const setup = await api("/api/2fa/setup", { method: "POST" });
      state.latestSecret = setup.secret;
      q("twofa-secret-text").textContent = setup.secret;
      q("twofa-qr-container").innerHTML = window.NotCodeQR.renderQrSvg(setup.otpauthUrl, { size: 196 });
      q("twofa-setup-box").hidden = false;
    } catch (err) {
      q("twofa-error").textContent = err.message;
    }
  };
  q("btn-copy-secret").onclick = async () => {
    if (!state.latestSecret) return;
    await navigator.clipboard.writeText(state.latestSecret);
    toast("Секретный ключ скопирован");
  };
  q("btn-twofa-confirm").onclick = async () => {
    q("twofa-error").textContent = "";
    const code = q("twofa-enable-code").value.trim();
    try {
      const res = await api("/api/2fa/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      q("twofa-enable-code").value = "";
      state.latestRecoveryCodes = res.recoveryCodes || [];
      await loadTwoFactor();
      if (state.latestRecoveryCodes.length) {
        q("twofa-recovery-box").hidden = false;
        q("twofa-recovery-list").replaceChildren(
          ...state.latestRecoveryCodes.map((c) => {
            const el = document.createElement("div");
            el.className = "acc-recovery-code";
            el.textContent = c;
            return el;
          }),
        );
      }
      toast("Двухфакторная аутентификация включена");
    } catch (err) {
      q("twofa-error").textContent = err.message;
    }
  };
  q("btn-copy-recovery").onclick = async () => {
    if (!state.latestRecoveryCodes.length) return;
    await navigator.clipboard.writeText(state.latestRecoveryCodes.join("\n"));
    toast("Коды восстановления скопированы");
  };
  q("btn-download-recovery-json").onclick = () => {
    if (!state.latestRecoveryCodes.length) return;
    const payload = {
      service: "NotCode",
      account: state.user?.username || "",
      createdAt: new Date().toISOString(),
      recoveryCodes: state.latestRecoveryCodes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "notcode-2fa-recovery-codes.json";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Коды восстановления сохранены в JSON");
  };
  q("btn-twofa-disable").onclick = async () => {
    q("twofa-error").textContent = "";
    const code = q("twofa-disable-code").value.trim();
    try {
      await api("/api/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      q("twofa-disable-code").value = "";
      q("twofa-recovery-box").hidden = true;
      toast("TOTP отключена");
      await loadTwoFactor();
    } catch (err) {
      q("twofa-error").textContent = err.message;
    }
  };
  q("btn-toggle-email-2fa").onclick = async () => {
    q("twofa-error").textContent = "";
    const enable = q("btn-toggle-email-2fa").dataset.enabled !== "1";
    try {
      await api("/api/2fa/email/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: enable }),
      });
      toast(enable ? "2FA по почте включена" : "2FA по почте выключена");
      await loadTwoFactor();
    } catch (err) {
      q("twofa-error").textContent = err.message;
    }
  };

  // ---- Drive ----
  q("btn-drive-connect").onclick = () => {
    location.href = `${API_BASE}/auth/google?token=${encodeURIComponent(state.token)}&next=${encodeURIComponent(siteSelfUrl())}`;
  };
  q("btn-drive-disconnect").onclick = async () => {
    if (!confirm("Отвязать Google Drive от аккаунта NotCode?")) return;
    await api("/api/google", { method: "DELETE" });
    toast("Google Drive отключён");
    await loadDriveStatus();
  };
  document.querySelectorAll("[data-backup-name]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const name = btn.getAttribute("data-backup-name");
      const res = await api(`/api/drive/backup?name=${encodeURIComponent(name)}`);
      if (res && res.backup === null) {
        toast(`Бэкап «${name}.json» ещё не создан`);
        return;
      }
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${name}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast(`Скачан ${name}.json`);
    });
  });

  // ---- Vault ----
  q("vault-add-form").onsubmit = async (e) => {
    e.preventDefault();
    q("vault-error").textContent = "";
    const name = q("vault-name").value.trim();
    const model = q("vault-model").value.trim();
    const baseUrl = q("vault-baseurl").value.trim();
    const apiKey = q("vault-apikey").value.trim();
    if (!name || !apiKey) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "provider";
    const id = `${slug}-${Date.now().toString(36)}`.slice(0, 64);
    try {
      await api("/api/vault", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ kind: "provider", id, updatedAt: Date.now(), data: { name, model, baseUrl, apiKey } }],
        }),
      });
      q("vault-name").value = "";
      q("vault-model").value = "";
      q("vault-baseurl").value = "";
      q("vault-apikey").value = "";
      toast("Ключ зашифрован и сохранён в хранилище");
      await loadVault();
    } catch (err) {
      q("vault-error").textContent = err.message;
    }
  };

  // ---- AI Chat ----
  q("btn-new-chat").onclick = () => {
    const id = `webchat-${Date.now().toString(36)}`;
    state.chats.unshift({ id, updatedAt: Date.now(), data: { title: "Новый чат", messages: [] } });
    state.activeChatId = id;
    renderChatSection();
  };

  q("btn-delete-chat").onclick = async () => {
    if (!state.activeChatId) return;
    if (!confirm("Удалить текущий чат?")) return;
    try {
      await api(`/api/vault/chat/${encodeURIComponent(state.activeChatId)}`, { method: "DELETE" });
    } catch {}
    state.chats = state.chats.filter((c) => c.id !== state.activeChatId);
    state.activeChatId = state.chats[0]?.id || "";
    renderChatSection();
    toast("Чат удалён");
  };

  q("chat-form").onsubmit = async (e) => {
    e.preventDefault();
    q("chat-error").textContent = "";
    const providerId = q("chat-provider-select").value;
    const model = q("chat-model-input").value.trim();
    const text = q("chat-input").value.trim();
    if (!providerId) {
      q("chat-error").textContent = "Сначала добавьте API-ключ в разделе «Ключи API (Vault)».";
      return;
    }
    if (!text) return;

    if (!state.activeChatId) {
      const id = `webchat-${Date.now().toString(36)}`;
      state.chats.unshift({ id, updatedAt: Date.now(), data: { title: text.slice(0, 32), messages: [] } });
      state.activeChatId = id;
    }
    const chat = state.chats.find((c) => c.id === state.activeChatId);
    if (!chat.data) chat.data = { title: text.slice(0, 32), messages: [] };
    if (!Array.isArray(chat.data.messages)) chat.data.messages = [];
    if (chat.data.messages.length === 0) chat.data.title = text.slice(0, 36);

    chat.data.messages.push({ role: "user", content: text });
    q("chat-input").value = "";
    q("btn-chat-send").disabled = true;
    renderChatSection();

    try {
      const res = await api("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId, model, messages: chat.data.messages }),
      });
      chat.data.messages.push({ role: "assistant", content: res.reply || "(пустой ответ)" });
      chat.updatedAt = Date.now();
      await saveChatToVault(chat.id, chat.data.title, chat.data.messages);
      q("menu-chat-count").textContent = String(state.chats.length);
      renderChatSection();
    } catch (err) {
      q("chat-error").textContent = err.message;
    } finally {
      q("btn-chat-send").disabled = false;
    }
  };

  q("btn-revoke-others").onclick = async () => {
    const res = await api("/api/sessions?scope=others", { method: "DELETE" });
    toast(`Завершено сессий: ${res.revokedCount ?? 0}`);
    await loadSessions();
  };

  // Init
  const hash = consumeUrlHash();
  if (hash.token) setToken(hash.token);
  if (hash.error === "github_taken") q("overview-error").textContent = "Этот GitHub-аккаунт уже привязан к другому пользователю NotCode.";
  else if (hash.error) q("auth-error").textContent = "Ошибка авторизации OAuth. Попробуйте ещё раз.";
  if (hash.drive === "connected") toast("Google Drive успешно подключён!");
  if (hash.linked === "github") toast("GitHub успешно привязан к аккаунту!");
  loadAll();
})();

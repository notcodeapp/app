(() => {
  "use strict";

  const API_BASE = "https://gentle-base-825d.notkovvik.workers.dev";
  const TOKEN_KEY = "notcode_site_session_token";

  const q = (id) => document.getElementById(id);
  const state = {
    token: localStorage.getItem(TOKEN_KEY) || "",
    user: null,
    revealedVaultIds: new Set(),
    latestSecret: "",
    latestRecoveryCodes: [],
  };

  function siteSelfUrl() {
    return `${location.origin}${location.pathname}`;
  }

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
    const token = params.get("token") || "";
    const error = params.get("error") || "";
    const drive = params.get("drive") || "";
    history.replaceState(null, "", location.pathname + location.search);
    return { token, error, drive };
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

  async function loadAll() {
    if (!state.token) {
      showView("auth-view");
      return;
    }
    showView("loading-view");
    try {
      const me = await api("/api/me");
      state.user = me.user;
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
    q("profile-provider").textContent = user.provider === "google" ? "Google" : "GitHub";
    const badge = q("profile-twofa-badge");
    badge.className = `acc-badge ${user.twofa_enabled ? "acc-badge-ok" : "acc-badge-warn"}`;
    badge.textContent = user.twofa_enabled ? "2FA активна" : "2FA выключена";
    q("profile-expiry").textContent = `До ${formatDate(user.expires_at)}`;
  }

  async function loadTwoFactor() {
    q("twofa-error").textContent = "";
    const status = await api("/api/2fa/status");
    const pill = q("twofa-status-pill");
    if (status.enabled) {
      pill.className = "acc-badge acc-badge-ok";
      pill.textContent = "ВКЛЮЧЕНА";
      q("twofa-disabled-box").hidden = true;
      q("twofa-enabled-box").hidden = false;
      q("twofa-recovery-count").textContent = `${status.recoveryRemaining} / 8`;
    } else {
      pill.className = "acc-badge acc-badge-warn";
      pill.textContent = "ВЫКЛЮЧЕНА";
      q("twofa-enabled-box").hidden = true;
      q("twofa-disabled-box").hidden = false;
      q("twofa-setup-box").hidden = true;
    }
    if (state.user) {
      state.user.twofa_enabled = status.enabled;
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
      const providers = items.filter((it) => it.kind === "provider");
      const chats = items.filter((it) => it.kind === "chat");
      q("vault-chat-count").textContent = String(chats.length);

      if (!providers.length) {
        listEl.innerHTML = `<p class="acc-muted">Сохранённых API-ключей пока нет. Добавьте первый ключ ниже — он будет надёжно зашифрован.</p>`;
        return;
      }

      listEl.replaceChildren(...providers.map((item) => {
        const d = item.data || {};
        const wrap = document.createElement("div");
        wrap.className = "acc-vault-item";

        const info = document.createElement("div");
        const title = document.createElement("div");
        title.className = "acc-vault-title";
        title.textContent = d.name || item.id;

        const meta = document.createElement("div");
        meta.className = "acc-vault-meta";
        const revealed = state.revealedVaultIds.has(item.id);
        const keyText = revealed ? (d.apiKey || "—") : maskKey(d.apiKey);
        const parts = [`Ключ: ${keyText}`];
        if (d.model) parts.push(`Модель: ${d.model}`);
        if (d.baseUrl) parts.push(`URL: ${d.baseUrl}`);
        meta.textContent = parts.join(" · ");

        info.append(title, meta);

        const actions = document.createElement("div");
        actions.className = "acc-vault-actions";

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "acc-btn acc-btn-sm";
        toggleBtn.textContent = revealed ? "Скрыть" : "Показать";
        toggleBtn.onclick = () => {
          if (state.revealedVaultIds.has(item.id)) state.revealedVaultIds.delete(item.id);
          else state.revealedVaultIds.add(item.id);
          loadVault();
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
          try {
            await api(`/api/vault/provider/${encodeURIComponent(item.id)}`, { method: "DELETE" });
            toast("Ключ удалён");
            loadVault();
          } catch (err) {
            q("vault-error").textContent = err.message;
          }
        };

        actions.append(toggleBtn, copyBtn, delBtn);
        wrap.append(info, actions);
        return wrap;
      }));
    } catch (err) {
      q("vault-error").textContent = err.message;
      listEl.innerHTML = "";
    }
  }

  async function loadSessions() {
    const listEl = q("sessions-list");
    try {
      const data = await api("/api/sessions");
      const sessions = Array.isArray(data.sessions) ? data.sessions : [];
      if (!sessions.length) {
        listEl.innerHTML = `<p class="acc-muted">Активных сессий нет.</p>`;
        return;
      }
      listEl.replaceChildren(...sessions.map((s) => {
        const row = document.createElement("div");
        row.className = "acc-session-row";
        const left = document.createElement("div");
        left.innerHTML = `<b class="acc-input-mono">${s.id}</b> · создана ${formatDate(s.createdAt)}`;
        const right = document.createElement("div");
        right.style.display = "flex";
        right.style.gap = "8px";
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
        row.append(left, right);
        return row;
      }));
    } catch (err) {
      listEl.innerHTML = `<p class="acc-error">${err.message}</p>`;
    }
  }

  // ---- Event handlers ----

  q("btn-github-login").onclick = () => {
    location.href = `${API_BASE}/auth/github?source=site&next=${encodeURIComponent(siteSelfUrl())}`;
  };
  q("btn-google-login").onclick = () => {
    location.href = `${API_BASE}/auth/google?source=site&next=${encodeURIComponent(siteSelfUrl())}`;
  };
  q("btn-manual-login").onclick = () => {
    const tok = q("manual-token-input").value.trim();
    if (!tok) {
      q("auth-error").textContent = "Вставьте токен сессии (ncs_...)";
      return;
    }
    q("auth-error").textContent = "";
    setToken(tok);
    loadAll();
  };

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

  const logout = async () => {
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
    if (!code) {
      q("twofa-error").textContent = "Введите текущий код 2FA";
      return;
    }
    try {
      await api("/api/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      q("twofa-disable-code").value = "";
      q("twofa-recovery-box").hidden = true;
      toast("2FA отключена");
      await loadTwoFactor();
    } catch (err) {
      q("twofa-error").textContent = err.message;
    }
  };

  q("btn-drive-connect").onclick = () => {
    location.href = `${API_BASE}/auth/google?token=${encodeURIComponent(state.token)}&next=${encodeURIComponent(siteSelfUrl())}`;
  };

  q("btn-drive-disconnect").onclick = async () => {
    if (!confirm("Отвязать Google Drive от аккаунта NotCode?")) return;
    q("drive-error").textContent = "";
    try {
      await api("/api/google", { method: "DELETE" });
      toast("Google Drive отключён");
      await loadDriveStatus();
    } catch (err) {
      q("drive-error").textContent = err.message;
    }
  };

  document.querySelectorAll("[data-backup-name]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const name = btn.getAttribute("data-backup-name");
      q("drive-error").textContent = "";
      try {
        const res = await api(`/api/drive/backup?name=${encodeURIComponent(name)}`);
        if (res && res.backup === null) {
          toast(`Бэкап «${name}.json» ещё не создан в Google Drive`);
          return;
        }
        const blob = new Blob([JSON.stringify(res, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${name}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        toast(`Скачан ${name}.json`);
      } catch (err) {
        q("drive-error").textContent = err.message;
      }
    });
  });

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
          items: [
            {
              kind: "provider",
              id,
              updatedAt: Date.now(),
              data: { name, model, baseUrl, apiKey },
            },
          ],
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

  q("btn-revoke-others").onclick = async () => {
    try {
      const res = await api("/api/sessions?scope=others", { method: "DELETE" });
      toast(`Завершено сессий: ${res.revokedCount ?? 0}`);
      await loadSessions();
    } catch (err) {
      toast(err.message);
    }
  };

  // Init
  const hash = consumeUrlHash();
  if (hash.token) setToken(hash.token);
  if (hash.error) q("auth-error").textContent = "Ошибка авторизации OAuth. Попробуйте ещё раз.";
  if (hash.drive === "connected") toast("Google Drive успешно подключён!");
  loadAll();
})();

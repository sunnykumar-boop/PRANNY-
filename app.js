/* ==========================================================================
   PRANNY FILMS — Main Application Orchestrator
   ========================================================================== */

window.PrannyApp = (function () {
  let state = loadStudioState();

  function getState() {
    return state;
  }

  function persist() {
    saveStudioState(state);
  }

  function resetState() {
    state = createDefaultState();
    state.adminSignedIn = true;
    persist();
    refreshAll();
    toast("Demo studio data restored.");
  }

  function toast(msg) {
    const box = document.getElementById("toast-container");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.removeAttribute("hidden");
      document.body.style.overflow = "hidden";
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) {
      el.setAttribute("hidden", "");
      const anyOpen = document.querySelector(".modal:not([hidden]), .drawer:not([hidden])");
      if (!anyOpen) document.body.style.overflow = "";
    }
  }

  const PAGE_IDS = ["hero", "services", "portfolio", "stages", "booking", "tracker"];
  const PAGE_TITLES = {
    hero: "Pranny Films — Studio Management & Online Booking System",
    services: "Services & Packages — Pranny Films",
    portfolio: "Selected Works (2027 — 2028) — Pranny Films",
    stages: "Studio Stages & Gear Vault — Pranny Films",
    booking: "Book Online — Pranny Films",
    tracker: "Track Order — Pranny Films"
  };

  function navigateTo(pageId, pushHash = true) {
    const id = PAGE_IDS.includes(pageId) ? pageId : "hero";

    // Always ensure public shell is visible when navigating to a public page
    const adminShell = document.getElementById("admin-shell");
    if (adminShell && !adminShell.hasAttribute("hidden")) {
      showPublicSite();
    }

    PAGE_IDS.forEach((secId) => {
      const sec = document.getElementById(secId);
      if (sec) sec.classList.toggle("is-active", secId === id);
    });

    // Make sure any reveal blocks inside the active page are visible immediately
    document.querySelectorAll(`#${id} .reveal`).forEach((el) => el.classList.add("visible"));

    // Sync active highlight in top nav + mobile nav
    document.querySelectorAll(".main-nav a, .mobile-nav a").forEach((link) => {
      const href = link.getAttribute("href") || "";
      link.classList.toggle("active", href === `#${id}`);
    });

    // Keep fixed header solid on sub-pages so text stays crisp
    const hdr = document.getElementById("site-header");
    if (hdr) hdr.classList.toggle("solid", id !== "hero");

    // Close mobile menu drawer
    document.getElementById("mobile-nav")?.setAttribute("hidden", "");
    document.getElementById("mobile-menu-btn")?.setAttribute("aria-expanded", "false");

    document.title = PAGE_TITLES[id] || PAGE_TITLES.hero;
    if (pushHash && window.location.hash !== `#${id}`) {
      window.location.hash = id === "hero" ? "#hero" : `#${id}`;
    }

    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const LOCAL_ADMIN_KEY = "pranny_owner_auth_v1";
  const LOCAL_ADMIN_SESSION = "pranny_owner_unlocked_v1";

  function isLocalAdminUnlocked() {
    return sessionStorage.getItem(LOCAL_ADMIN_SESSION) === "1";
  }

  function getLocalAdminRecord() {
    try {
      const raw = localStorage.getItem(LOCAL_ADMIN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async function hashPassword(password, salt) {
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function isAnyAdminUnlocked() {
    return Boolean(window.PrannySupabase?.isAdminSignedIn()) || isLocalAdminUnlocked();
  }

  function showAdminPortal() {
    if (!isAnyAdminUnlocked()) {
      requestAdminAccess();
      return;
    }
    document.getElementById("public-shell").style.display = "none";
    document.getElementById("admin-shell").removeAttribute("hidden");
    window.scrollTo({ top: 0 });
    window.PrannyAdmin.renderCurrentView();
  }

  function showPublicSite() {
    document.getElementById("admin-shell").setAttribute("hidden", "");
    document.getElementById("public-shell").style.display = "block";
    window.PrannyPublic.refresh();
  }

  function requestAdminAccess() {
    const errEl = document.getElementById("admin-auth-error");
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = "";
    }
    if (isAnyAdminUnlocked()) {
      showAdminPortal();
      return;
    }

    const rec = getLocalAdminRecord();
    const loginForm = document.getElementById("admin-login-form");
    const setupForm = document.getElementById("admin-setup-form");
    const heading = document.getElementById("admin-auth-heading");
    const sub = document.getElementById("admin-auth-sub");

    if (!rec) {
      // First-time owner password creation right inside the modal
      if (heading) heading.textContent = "Set Admin Password";
      if (sub) sub.textContent = "First time opening Studio Portal — create your private owner password.";
      loginForm?.setAttribute("hidden", "");
      setupForm?.removeAttribute("hidden");
    } else {
      if (heading) heading.textContent = "Admin Login";
      if (sub) sub.textContent = "Enter your private admin email and password to unlock Studio Portal.";
      setupForm?.setAttribute("hidden", "");
      loginForm?.removeAttribute("hidden");
      const emailInput = document.getElementById("login-email");
      if (emailInput && !emailInput.value) emailInput.value = rec.email || "sunnykumarspns@gmail.com";
    }
    openModal("admin-login-modal");
  }

  function toggleCurrency() {
    state.currency = state.currency === "INR" ? "USD" : "INR";
    persist();
    syncCurrencyButtons();
    refreshAll();
    toast(`Display currency set to ${state.currency}.`);
  }

  function syncCurrencyButtons() {
    const label = state.currency === "USD" ? "$ USD" : "₹ INR";
    const pubBtn = document.getElementById("currency-toggle");
    const admBtn = document.getElementById("admin-currency-btn");
    if (pubBtn) pubBtn.textContent = label;
    if (admBtn) admBtn.textContent = label;
  }

  /* ------------------------------------------------------------------------
     Customer Login & Client Account Portal
     ------------------------------------------------------------------------ */
  function getCurrentCustomer() {
    if (!state.currentCustomerEmail) return null;
    return (state.customers || []).find(
      (c) => c.email.toLowerCase() === state.currentCustomerEmail.toLowerCase()
    ) || null;
  }

  function getInitials(name) {
    return (name || "CL")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  }

  function syncCustomerUI() {
    const cust = getCurrentCustomer();
    const btn = document.getElementById("open-customer-btn");
    const lbl = document.getElementById("customer-btn-label");
    const mob = document.getElementById("mobile-customer-btn");
    const foot = document.getElementById("footer-customer-btn");

    if (cust) {
      const first = cust.name.split(" ")[0];
      btn?.classList.add("signed-in");
      if (lbl) lbl.textContent = first;
      if (mob) mob.textContent = `Account (${first})`;
      if (foot) foot.textContent = `My Account (${first}) →`;
      prefillBookingForm(cust);
    } else {
      btn?.classList.remove("signed-in");
      if (lbl) lbl.textContent = "Client Login";
      if (mob) mob.textContent = "Client Login";
      if (foot) foot.textContent = "Client Login / My Bookings →";
    }
  }

  function prefillBookingForm(cust) {
    if (!cust) return;
    const setIfEmpty = (id, val) => {
      const el = document.getElementById(id);
      if (el && !el.value.trim() && val) el.value = val;
    };
    setIfEmpty("bk-name", cust.name);
    setIfEmpty("bk-company", cust.company);
    setIfEmpty("bk-email", cust.email);
    setIfEmpty("bk-phone", cust.phone);
  }

  function switchAuthTab(tab) {
    const errEl = document.getElementById("cust-auth-error");
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = "";
    }
    document.querySelectorAll("[data-auth-tab]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-auth-tab") === tab);
    });
    const loginForm = document.getElementById("customer-login-form");
    const regForm = document.getElementById("customer-register-form");
    if (tab === "register") {
      loginForm?.setAttribute("hidden", "");
      regForm?.removeAttribute("hidden");
    } else {
      regForm?.setAttribute("hidden", "");
      loginForm?.removeAttribute("hidden");
    }
  }

  function showAuthError(msg) {
    const errEl = document.getElementById("cust-auth-error");
    if (!errEl) return;
    errEl.textContent = msg;
    errEl.hidden = false;
  }

  function statusBadgeClass(status) {
    if (status === "Delivered" || status === "Paid in Full") return "st-ok";
    if (status === "Confirmed" || status === "Shoot Day" || status === "Deposit Paid") return "st-accent";
    if (status === "Editing" || status === "Review" || status === "Pre-Production") return "st-info";
    if (status === "Inquiry") return "st-warn";
    return "st-danger";
  }

  function renderCustomerPortal() {
    const cust = getCurrentCustomer();
    if (!cust) return;

    document.getElementById("cust-avatar").textContent = getInitials(cust.name);
    document.getElementById("cust-portal-name").textContent = cust.name;
    document.getElementById("cust-portal-meta").textContent = `${cust.email} · ${cust.phone}${cust.company ? " · " + cust.company : ""}`;

    const myBookings = state.bookings.filter(
      (b) => (b.clientEmail || "").toLowerCase() === cust.email.toLowerCase()
    );
    const activeCount = myBookings.filter((b) => b.status !== "Delivered" && b.status !== "Cancelled").length;
    const totalVal = myBookings.reduce((s, b) => s + Number(b.totalINR || 0), 0);
    const paidVal = myBookings.reduce((s, b) => s + Number(b.paidINR || 0), 0);
    const balanceVal = Math.max(0, totalVal - paidVal);

    const listHTML = myBookings.length
      ? myBookings
          .map((b) => {
            const bal = Math.max(0, Number(b.totalINR) - Number(b.paidINR || 0));
            return `
            <div class="cust-bk-card">
              <div>
                <div class="row-gap" style="margin-bottom:4px;">
                  <span class="mono" style="font-size:0.74rem; color:var(--accent);">${escapeHTML(b.id)}</span>
                  <span class="status-pill ${statusBadgeClass(b.status)}">${escapeHTML(b.status)}</span>
                  <span class="status-pill ${statusBadgeClass(b.paymentStatus)}">${escapeHTML(b.paymentStatus)}</span>
                </div>
                <strong>${escapeHTML(b.serviceName)}</strong>
                <div class="cust-bk-meta">${escapeHTML(b.stage)} · ${formatDisplayDate(b.date)} · ${escapeHTML(b.timeSlot)}</div>
                <div class="cust-bk-meta mono">Total: ${formatMoney(b.totalINR, state.currency)} · Balance Due: ${formatMoney(bal, state.currency)}</div>
              </div>
              <div class="row-gap">
                <button type="button" class="btn-outline-sm" data-cust-track="${escapeHTML(b.id)}">Track Live</button>
                <button type="button" class="btn-ghost-sm" data-cust-inv="${escapeHTML(b.id)}">Invoice</button>
              </div>
            </div>`;
          })
          .join("")
      : `<div class="cust-empty">
          <p style="margin:0 0 12px;">You have no studio bookings yet.</p>
          <button type="button" class="btn-primary-sm" id="cust-empty-book">Book Your First Session →</button>
        </div>`;

    const bodyEl = document.getElementById("cust-portal-body");
    bodyEl.innerHTML = `
      <div class="cust-kpi-row">
        <div class="cust-kpi"><span>Total Bookings</span><strong>${myBookings.length}</strong></div>
        <div class="cust-kpi"><span>Active Shoots</span><strong>${activeCount}</strong></div>
        <div class="cust-kpi"><span>Total Value</span><strong>${formatMoney(totalVal, state.currency)}</strong></div>
        <div class="cust-kpi"><span>Balance Due</span><strong style="color:${balanceVal > 0 ? "var(--accent-bright)" : "var(--ok)"}">${formatMoney(balanceVal, state.currency)}</strong></div>
      </div>

      <div class="panel-head" style="margin-bottom:0;">
        <h3>My Bookings &amp; Productions</h3>
        <button type="button" class="btn-primary-sm" id="cust-new-shoot-btn">+ Book New Shoot</button>
      </div>

      <div class="cust-bk-list">${listHTML}</div>
    `;

    const jumpToBook = () => {
      closeModal("customer-portal-modal");
      prefillBookingForm(cust);
      navigateTo("booking");
    };
    document.getElementById("cust-new-shoot-btn")?.addEventListener("click", jumpToBook);
    document.getElementById("cust-empty-book")?.addEventListener("click", jumpToBook);

    bodyEl.querySelectorAll("[data-cust-track]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-cust-track");
        closeModal("customer-portal-modal");
        document.getElementById("tracker-input").value = id;
        window.PrannyPublic.runTrackerLookup(id);
        navigateTo("tracker");
      });
    });

    bodyEl.querySelectorAll("[data-cust-inv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-cust-inv");
        closeModal("customer-portal-modal");
        openInvoice(id);
      });
    });
  }

  function requestCustomerAccess() {
    document.getElementById("mobile-nav")?.setAttribute("hidden", "");
    if (getCurrentCustomer()) {
      renderCustomerPortal();
      openModal("customer-portal-modal");
    } else {
      switchAuthTab("login");
      openModal("customer-auth-modal");
    }
  }

  function openInvoice(bookingId) {
    const bk = state.bookings.find((b) => b.id === bookingId);
    if (!bk) return;

    const invNum = `INV-${bk.id.split("-").pop()}`;
    const addonRows = (bk.addons || [])
      .map((id) => {
        const eq = state.equipment.find((e) => e.id === id);
        if (!eq) return "";
        return `<tr>
          <td>${escapeHTML(eq.name)}<br><small style="color:#666">${escapeHTML(eq.specs)}</small></td>
          <td>Add-on (${escapeHTML(eq.unit)})</td>
          <td style="text-align:right" class="mono">${formatMoney(eq.rateINR, state.currency)}</td>
        </tr>`;
      })
      .join("");

    const baseService = state.services.find((s) => s.id === bk.serviceId);
    const baseRate = baseService ? baseService.priceINR : bk.subtotalINR;
    const balance = Math.max(0, Number(bk.totalINR) - Number(bk.paidINR || 0));

    document.getElementById("invoice-print-area").innerHTML = `
      <div class="inv-p-head">
        <div style="display:flex; align-items:flex-start; gap:14px;">
          <img src="assets/pranny-logo.jpg" alt="Pranny Films" style="width:52px; height:52px; border-radius:8px; object-fit:cover; border:1px solid #d6d0c4; flex-shrink:0;" />
          <div>
            <h2>PRANNY FILMS</h2>
            <div style="font-size:0.78rem; color:#555;">Film Production, Soundstage &amp; Post-Production Lab</div>
            <div style="font-size:0.76rem; color:#666; margin-top:4px;">Main Road Baro Bazar - 851118, Barauni, Begusarai, Bihar, India</div>
          </div>
        </div>
        <div style="text-align:right;">
          <div class="mono" style="font-size:1.1rem; font-weight:700;">${escapeHTML(invNum)}</div>
          <div style="font-size:0.76rem; color:#555;">Booking Ref: ${escapeHTML(bk.id)}</div>
          <div style="font-size:0.76rem; color:#555;">Issued: ${formatDisplayDate(bk.createdAt)}</div>
        </div>
      </div>

      <div class="inv-p-meta">
        <div>
          <div style="font-size:0.7rem; text-transform:uppercase; letter-spacing:0.1em; color:#777;">Billed To</div>
          <strong style="font-size:1rem;">${escapeHTML(bk.clientName)}</strong>
          <div>${escapeHTML(bk.company)}</div>
          <div>${escapeHTML(bk.clientEmail)}</div>
          <div>${escapeHTML(bk.clientPhone)}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:0.7rem; text-transform:uppercase; letter-spacing:0.1em; color:#777;">Production Details</div>
          <div><strong>Stage:</strong> ${escapeHTML(bk.stage)}</div>
          <div><strong>Shoot Date:</strong> ${formatDisplayDate(bk.date)}</div>
          <div><strong>Call Time:</strong> ${escapeHTML(bk.timeSlot)}</div>
          <div><strong>Payment Method:</strong> ${escapeHTML(bk.paymentMethod || "UPI / ATM / NetBanking")}</div>
          ${bk.txnId ? `<div><strong>Txn Ref:</strong> <span class="mono">${escapeHTML(bk.txnId)}</span></div>` : ""}
          <div><strong>Status:</strong> ${escapeHTML(bk.paymentStatus)}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr><th>Description</th><th>Type</th><th style="text-align:right">Amount</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>${escapeHTML(bk.serviceName)}</strong><br><small style="color:#666">${escapeHTML(bk.brief || "Turnkey studio production")}</small></td>
            <td>Base Package</td>
            <td style="text-align:right" class="mono">${formatMoney(baseRate, state.currency)}</td>
          </tr>
          ${addonRows}
        </tbody>
      </table>

      <div class="inv-p-totals">
        <div><span>Subtotal</span><span class="mono">${formatMoney(bk.subtotalINR, state.currency)}</span></div>
        <div class="inv-p-grand"><span>Total</span><span class="mono">${formatMoney(bk.totalINR, state.currency)}</span></div>
        <div><span>Amount Paid</span><span class="mono">${formatMoney(bk.paidINR, state.currency)}</span></div>
        <div><strong>Balance Due</strong><strong class="mono">${formatMoney(balance, state.currency)}</strong></div>
      </div>

      <div class="inv-p-foot">
        <span>studio@prannyfilms.in · +91 98200 41100</span>
        <span>Thank you for creating with Pranny Films.</span>
      </div>
    `;
    openModal("invoice-modal");
  }

  function refreshAll() {
    window.PrannyPublic.refresh();
    window.PrannyAdmin.renderCurrentView();
    syncCustomerUI();
    if (!document.getElementById("customer-portal-modal")?.hasAttribute("hidden")) {
      renderCustomerPortal();
    }
  }

  function bindGlobalEvents() {
    document.getElementById("currency-toggle")?.addEventListener("click", toggleCurrency);
    document.getElementById("admin-currency-btn")?.addEventListener("click", toggleCurrency);

    // Customer portal triggers
    document.getElementById("open-customer-btn")?.addEventListener("click", requestCustomerAccess);
    document.getElementById("mobile-customer-btn")?.addEventListener("click", requestCustomerAccess);
    document.getElementById("footer-customer-btn")?.addEventListener("click", requestCustomerAccess);

    document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchAuthTab(btn.getAttribute("data-auth-tab")));
    });

    document.getElementById("customer-login-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const email = document.getElementById("cust-login-email").value.trim().toLowerCase();
      const password = document.getElementById("cust-login-password").value;
      const found = (state.customers || []).find((c) => c.email.toLowerCase() === email);
      if (!found || found.password !== password) {
        showAuthError("Invalid email or password. Please check your credentials or create an account.");
        return;
      }
      state.currentCustomerEmail = found.email;
      persist();
      syncCustomerUI();
      closeModal("customer-auth-modal");
      renderCustomerPortal();
      openModal("customer-portal-modal");
      toast(`Welcome back, ${found.name.split(" ")[0]}!`);
    });

    document.getElementById("customer-register-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("cust-reg-name").value.trim();
      const company = document.getElementById("cust-reg-company").value.trim() || "Private Client";
      const email = document.getElementById("cust-reg-email").value.trim().toLowerCase();
      const phone = document.getElementById("cust-reg-phone").value.trim();
      const password = document.getElementById("cust-reg-password").value;

      if ((state.customers || []).some((c) => c.email.toLowerCase() === email)) {
        showAuthError("An account with this email already exists. Please sign in instead.");
        return;
      }
      const newCust = {
        name,
        company,
        email,
        phone,
        password,
        joinedAt: new Date().toISOString().slice(0, 10)
      };
      state.customers.push(newCust);
      state.currentCustomerEmail = email;
      persist();
      window.PrannySupabase?.upsertCustomer(newCust);
      e.target.reset();
      syncCustomerUI();
      closeModal("customer-auth-modal");
      renderCustomerPortal();
      openModal("customer-portal-modal");
      toast(`Account created! Welcome, ${name.split(" ")[0]}.`);
    });

    document.getElementById("cust-logout-btn")?.addEventListener("click", () => {
      state.currentCustomerEmail = null;
      persist();
      syncCustomerUI();
      closeModal("customer-portal-modal");
      toast("Signed out of your client account.");
    });

    document.getElementById("open-admin-btn")?.addEventListener("click", requestAdminAccess);
    document.getElementById("mobile-admin-btn")?.addEventListener("click", requestAdminAccess);
    document.getElementById("footer-admin-btn")?.addEventListener("click", requestAdminAccess);
    document.getElementById("back-to-site-btn")?.addEventListener("click", showPublicSite);

    document.getElementById("admin-logout-btn")?.addEventListener("click", async () => {
      await window.PrannySupabase?.signOutAdmin();
      sessionStorage.removeItem(LOCAL_ADMIN_SESSION);
      state.adminSignedIn = false;
      persist();
      showPublicSite();
      toast("Studio Portal locked & signed out.");
    });

    // First-time owner password setup (SHA-256 hashed, never hardcoded)
    document.getElementById("admin-setup-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("setup-email").value.trim().toLowerCase();
      const pass = document.getElementById("setup-password").value;
      const confirmPass = document.getElementById("setup-confirm").value;
      const errEl = document.getElementById("admin-auth-error");

      if (pass !== confirmPass) {
        if (errEl) {
          errEl.textContent = "Passwords do not match. Please try again.";
          errEl.hidden = false;
        }
        return;
      }

      const salt = `pf-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const hash = await hashPassword(pass, salt);
      localStorage.setItem(LOCAL_ADMIN_KEY, JSON.stringify({ email, salt, hash }));
      sessionStorage.setItem(LOCAL_ADMIN_SESSION, "1");
      state.adminSignedIn = true;
      persist();
      e.target.reset();
      closeModal("admin-login-modal");
      showAdminPortal();
      toast("Admin password saved! Welcome, Sunny Kumar Yadav.");
    });

    document.getElementById("admin-login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("login-email").value.trim().toLowerCase();
      const password = document.getElementById("login-pin").value;
      const errEl = document.getElementById("admin-auth-error");
      const btn = document.getElementById("admin-login-submit");

      if (errEl) errEl.hidden = true;
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Verifying…";
      }

      try {
        // 1. Check local SHA-256 owner password first if configured
        const rec = getLocalAdminRecord();
        if (rec && rec.email === email) {
          const checkHash = await hashPassword(password, rec.salt);
          if (checkHash === rec.hash) {
            sessionStorage.setItem(LOCAL_ADMIN_SESSION, "1");
            state.adminSignedIn = true;
            persist();
            document.getElementById("login-pin").value = "";
            closeModal("admin-login-modal");
            showAdminPortal();
            toast("Welcome back, Sunny! Studio Portal unlocked.");
            return;
          }
        }

        // 2. Otherwise verify against real Supabase Auth (admin role)
        await window.PrannySupabase.signInAdmin(email, password);
        await window.PrannySupabase.syncAdminData(state);
        state.adminSignedIn = true;
        persist();
        document.getElementById("login-pin").value = "";
        closeModal("admin-login-modal");
        showAdminPortal();
        toast("Welcome back, Sunny! Connected to live Supabase Admin.");
      } catch (err) {
        if (errEl) {
          errEl.textContent = "Invalid admin email or password.";
          errEl.hidden = false;
        }
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Unlock Studio Portal";
        }
      }
    });

    document.getElementById("admin-sync-btn")?.addEventListener("click", async () => {
      if (!window.PrannySupabase) return;
      const ok = await window.PrannySupabase.syncFromCloud(state);
      if (ok) {
        persist();
        refreshAll();
        toast("Synced live data from Supabase!");
      } else {
        toast("Could not reach Supabase — using local data.");
      }
    });

    document.getElementById("do-print-btn")?.addEventListener("click", () => {
      window.print();
    });

    // Generic close handlers
    document.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", () => closeModal(el.getAttribute("data-close")));
    });

    // Intercept all internal page links so each opens its own dedicated page
    document.addEventListener("click", (e) => {
      const link = e.target.closest("a[href^='#']");
      if (!link) return;
      const hash = link.getAttribute("href").slice(1);
      if (PAGE_IDS.includes(hash)) {
        e.preventDefault();
        navigateTo(hash);
      }
    });

    // Browser Back / Forward support
    window.addEventListener("hashchange", () => {
      const hash = window.location.hash.replace("#", "") || "hero";
      if (PAGE_IDS.includes(hash)) navigateTo(hash, false);
    });

    // Escape closes active modal/drawer
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal:not([hidden]), .drawer:not([hidden])").forEach((m) => {
          closeModal(m.id);
        });
      }
    });
  }

  function init() {
    syncCurrencyButtons();
    syncCustomerUI();
    bindGlobalEvents();
    window.PrannyPublic.init();
    window.PrannyAdmin.init();
    const initialPage = window.location.hash.replace("#", "") || "hero";
    navigateTo(PAGE_IDS.includes(initialPage) ? initialPage : "hero", false);

    // Pull latest live data from Supabase cloud backend
    if (window.PrannySupabase) {
      window.PrannySupabase.syncFromCloud(state).then((ok) => {
        if (ok) {
          persist();
          refreshAll();
        }
      });
    }
  }

  return {
    init,
    getState,
    persist,
    resetState,
    refreshAll,
    toast,
    openModal,
    closeModal,
    openInvoice,
    navigateTo
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  window.PrannyApp.init();
});

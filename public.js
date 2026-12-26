/* ==========================================================================
   PRANNY FILMS — Public Website & Interactive Online Booking System
   ========================================================================== */

window.PrannyPublic = (function () {
  let wizStep = 1;
  let calYear = 2026;
  let calMonth = 11; // 0-indexed: 11 = December 2026
  let activePortfolioCat = "All";
  let lastCreatedBooking = null;

  const draft = {
    serviceId: "srv-commercial",
    stage: "Soundstage A",
    date: "",
    timeSlot: "Full Day (09:00 – 19:00)",
    addons: [],
    payPlan: "deposit",
    payMethod: "UPI"
  };

  function getApp() {
    return window.PrannyApp;
  }

  function getTodayISO() {
    // Anchor slightly before current date context (Dec 26, 2026) safely using system Date
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function isDateBooked(iso) {
    const state = getApp().getState();
    const inSlots = Array.isArray(state.publicBookedSlots) && state.publicBookedSlots.some(
      (s) => s.status !== "Cancelled" && s.shoot_date === iso
    );
    const inBookings = state.bookings.some(
      (b) => b.status !== "Cancelled" && b.date === iso
    );
    return inSlots || inBookings;
  }

  function getBlockedReason(iso) {
    const state = getApp().getState();
    const hit = state.blockedDates.find((d) => d.date === iso);
    return hit ? hit.reason : null;
  }

  function computeDraftTotals() {
    const state = getApp().getState();
    const srv = state.services.find((s) => s.id === draft.serviceId);
    const base = srv ? Number(srv.priceINR) : 0;
    const addonsTotal = draft.addons.reduce((sum, id) => {
      const item = state.equipment.find((e) => e.id === id);
      return sum + (item ? Number(item.rateINR) : 0);
    }, 0);
    const subtotal = base + addonsTotal;
    const tax = 0;
    const total = subtotal;
    return { srv, base, addonsTotal, subtotal, tax, total, deposit: Math.round(total * 0.5) };
  }

  function countOpenDatesNext30() {
    const now = new Date();
    let open = 0;
    for (let i = 1; i <= 30; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      if (!isDateBooked(iso) && !getBlockedReason(iso)) open++;
    }
    return open;
  }

  function renderHeroStats() {
    const el = document.getElementById("hero-open-dates");
    if (el) el.textContent = String(countOpenDatesNext30());
  }

  function renderHomeWeddingShowcase() {
    const grid = document.getElementById("home-wedding-grid");
    if (!grid) return;
    const featuredIds = ["pf-w1", "pf-w2", "pf-w3", "pf-w4", "pf-01"];
    const scenes = featuredIds
      .map((id) => PF_PORTFOLIO.find((p) => p.id === id))
      .filter(Boolean);

    grid.innerHTML = scenes
      .map(
        (item) => `
        <article class="wedding-scene-card" data-home-pf="${escapeHTML(item.id)}" tabindex="0" role="button" aria-label="View ${escapeHTML(item.title)}">
          <div class="wedding-scene-media">
            <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.title)}" loading="lazy" />
            <div class="wedding-scene-grad"></div>
            <div class="wedding-scene-caption">
              <div>
                <span class="wedding-tag">${escapeHTML(item.category)} · ${escapeHTML(item.year)}</span>
                <h3>${escapeHTML(item.title)}</h3>
                <p>${escapeHTML(item.client)} — ${escapeHTML(item.camera)}</p>
              </div>
              <span class="pf-dur mono" style="position:static;">${escapeHTML(item.duration)}</span>
            </div>
          </div>
        </article>`
      )
      .join("");

    grid.querySelectorAll("[data-home-pf]").forEach((card) => {
      const open = () => openLightbox(card.getAttribute("data-home-pf"));
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function renderServices() {
    const state = getApp().getState();
    const grid = document.getElementById("services-grid");
    if (!grid) return;
    const activeServices = state.services.filter((s) => s.active !== false);
    grid.innerHTML = activeServices
      .map((srv) => {
        const deliv = (srv.deliverables || [])
          .map((d) => `<li>${escapeHTML(d)}</li>`)
          .join("");
        return `
          <article class="service-card ${srv.featured ? "featured" : ""}">
            <div class="srv-top">
              <span class="srv-cat">${escapeHTML(srv.category)}</span>
              ${srv.featured ? `<span class="srv-badge">Popular</span>` : ""}
            </div>
            <h3>${escapeHTML(srv.name)}</h3>
            <p class="srv-tagline">${escapeHTML(srv.tagline)}</p>
            <div class="srv-price-row">
              <span class="srv-price">${formatMoney(srv.priceINR, state.currency)}</span>
              <span class="srv-meta">${escapeHTML(srv.duration)} · ${escapeHTML(srv.turnaround)}</span>
            </div>
            <ul class="srv-deliverables">${deliv}</ul>
            <button type="button" class="btn-outline-sm full" data-select-service="${escapeHTML(srv.id)}">
              Book This Package →
            </button>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-select-service]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-select-service");
        selectServiceAndJump(id);
      });
    });
  }

  function selectServiceAndJump(serviceId) {
    const state = getApp().getState();
    const srv = state.services.find((s) => s.id === serviceId);
    if (!srv) return;
    draft.serviceId = srv.id;
    draft.stage = srv.stage || "Soundstage A";
    const stageSel = document.getElementById("booking-stage-select");
    if (stageSel) stageSel.value = draft.stage;
    renderBookingPicker();
    renderSummary();
    goToStep(2);
    getApp().navigateTo("booking");
  }

  function renderPortfolio() {
    const filtersEl = document.getElementById("portfolio-filters");
    const gridEl = document.getElementById("portfolio-grid");
    if (!filtersEl || !gridEl) return;

    const cats = ["All", ...new Set(PF_PORTFOLIO.map((p) => p.category))];
    filtersEl.innerHTML = cats
      .map(
        (cat) => `
        <button type="button" class="filter-pill ${cat === activePortfolioCat ? "active" : ""}" data-cat="${escapeHTML(cat)}">
          ${escapeHTML(cat)}
        </button>`
      )
      .join("");

    filtersEl.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activePortfolioCat = btn.getAttribute("data-cat");
        renderPortfolio();
      });
    });

    const filtered =
      activePortfolioCat === "All"
        ? PF_PORTFOLIO
        : PF_PORTFOLIO.filter((p) => p.category === activePortfolioCat);

    gridEl.innerHTML = filtered
      .map(
        (item) => `
        <article class="pf-card" data-pf-id="${escapeHTML(item.id)}" tabindex="0" role="button" aria-label="Open ${escapeHTML(item.title)}">
          <div class="pf-thumb">
            <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.title)}" loading="lazy" />
            <span class="pf-dur mono">${escapeHTML(item.duration)}</span>
            <div class="pf-overlay">
              <span class="pf-play-btn" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
              </span>
            </div>
          </div>
          <div class="pf-info">
            <div>
              <span class="srv-cat">${escapeHTML(item.category)} · ${escapeHTML(item.year)}</span>
              <h3>${escapeHTML(item.title)}</h3>
            </div>
            <span class="pf-meta">${escapeHTML(item.client)}</span>
          </div>
        </article>`
      )
      .join("");

    gridEl.querySelectorAll("[data-pf-id]").forEach((card) => {
      const open = () => openLightbox(card.getAttribute("data-pf-id"));
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function openLightbox(id) {
    const item = PF_PORTFOLIO.find((p) => p.id === id);
    if (!item) return;
    document.getElementById("lb-image").src = item.image;
    document.getElementById("lb-image").alt = item.title;
    document.getElementById("lb-duration").textContent = item.duration;
    document.getElementById("lb-category").textContent = `${item.category.toUpperCase()} · ${item.year}`;
    document.getElementById("lb-title").textContent = item.title;
    document.getElementById("lb-note").textContent = item.note;
    document.getElementById("lb-client").textContent = item.client;
    document.getElementById("lb-camera").textContent = item.camera;
    document.getElementById("lb-lens").textContent = item.lens;
    document.getElementById("lb-colorist").textContent = item.colorist;

    const bookBtn = document.getElementById("lb-book-similar");
    bookBtn.onclick = () => {
      getApp().closeModal("lightbox-modal");
      const state = getApp().getState();
      const match = state.services.find((s) => s.category === item.category) || state.services[0];
      if (match) selectServiceAndJump(match.id);
    };
    getApp().openModal("lightbox-modal");
  }

  function renderStagesAndEquipment() {
    const state = getApp().getState();
    const stagesEl = document.getElementById("stages-grid");
    if (stagesEl) {
      stagesEl.innerHTML = PF_STAGES.map(
        (st) => `
        <article class="stage-card">
          <div class="stage-img-wrap">
            <img src="${escapeHTML(st.image)}" alt="${escapeHTML(st.name)}" loading="lazy" />
          </div>
          <div class="stage-body">
            <div class="stage-specs mono">
              <span>${escapeHTML(st.size)}</span>
              <span>·</span>
              <span>${escapeHTML(st.ceiling)}</span>
            </div>
            <h3>${escapeHTML(st.name)}</h3>
            <p>${escapeHTML(st.description)}</p>
            <div class="stage-foot">
              <span>Best for: ${escapeHTML(st.bestFor)}</span>
              <button type="button" class="link-btn" data-book-stage="${escapeHTML(st.name)}">Reserve →</button>
            </div>
          </div>
        </article>`
      ).join("");

      stagesEl.querySelectorAll("[data-book-stage]").forEach((btn) => {
        btn.addEventListener("click", () => {
          draft.stage = btn.getAttribute("data-book-stage");
          const stageSel = document.getElementById("booking-stage-select");
          if (stageSel) stageSel.value = draft.stage;
          renderSummary();
          goToStep(2);
          getApp().navigateTo("booking");
        });
      });
    }

    const eqEl = document.getElementById("public-equipment-list");
    if (eqEl) {
      eqEl.innerHTML = state.equipment
        .map((eq) => {
          const pillCls =
            eq.status === "Available" ? "st-ok" : eq.status === "On Shoot" ? "st-warn" : "st-danger";
          return `
          <div class="locker-item">
            <div class="locker-item-top">
              <strong>${escapeHTML(eq.name)}</strong>
              <span class="status-pill ${pillCls}">${escapeHTML(eq.status)}</span>
            </div>
            <span class="locker-specs">${escapeHTML(eq.specs)}</span>
            <span class="locker-rate mono">${formatMoney(eq.rateINR, state.currency)} / ${escapeHTML(eq.unit)}</span>
          </div>`;
        })
        .join("");
    }
  }

  function renderBookingPicker() {
    const state = getApp().getState();
    const picker = document.getElementById("booking-services-picker");
    if (!picker) return;
    picker.innerHTML = state.services
      .filter((s) => s.active !== false)
      .map(
        (srv) => `
        <button type="button" class="picker-card ${draft.serviceId === srv.id ? "selected" : ""}" data-pick-srv="${escapeHTML(srv.id)}">
          <strong>${escapeHTML(srv.name)}</strong>
          <span class="pk-meta">${escapeHTML(srv.duration)} · Turnaround ${escapeHTML(srv.turnaround)}</span>
          <span class="pk-price mono">${formatMoney(srv.priceINR, state.currency)}</span>
        </button>`
      )
      .join("");

    picker.querySelectorAll("[data-pick-srv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.serviceId = btn.getAttribute("data-pick-srv");
        const srv = state.services.find((s) => s.id === draft.serviceId);
        if (srv && srv.stage) {
          draft.stage = srv.stage;
          const stageSel = document.getElementById("booking-stage-select");
          if (stageSel) stageSel.value = draft.stage;
        }
        renderBookingPicker();
        renderSummary();
      });
    });
  }

  function renderBookingCalendar() {
    const titleEl = document.getElementById("bk-cal-title");
    const gridEl = document.getElementById("bk-cal-grid");
    if (!titleEl || !gridEl) return;

    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    titleEl.textContent = `${monthNames[calMonth]} ${calYear}`;

    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const todayISO = getTodayISO();

    let html = "";
    for (let i = 0; i < firstDay; i++) {
      html += `<div class="cal-day empty"></div>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const isPast = iso < todayISO;
      const booked = isDateBooked(iso);
      const blockedReason = getBlockedReason(iso);
      const selected = draft.date === iso;

      let cls = "cal-day";
      let label = "";
      let disabled = false;

      if (selected) {
        cls += " selected";
        label = "<small>Picked</small>";
      } else if (booked) {
        cls += " booked";
        label = "<small>Booked</small>";
        disabled = true;
      } else if (blockedReason) {
        cls += " blocked";
        label = "<small>Hold</small>";
        disabled = true;
      } else if (isPast) {
        cls += " past";
        disabled = true;
      } else {
        cls += " available";
      }

      html += `<button type="button" class="${cls}" ${disabled ? "disabled" : ""} data-date="${iso}" title="${escapeHTML(blockedReason || (booked ? "Already booked" : iso))}">
        <span class="mono">${d}</span>${label}
      </button>`;
    }

    gridEl.innerHTML = html;
    gridEl.querySelectorAll("[data-date]").forEach((btn) => {
      if (btn.disabled) return;
      btn.addEventListener("click", () => {
        draft.date = btn.getAttribute("data-date");
        renderBookingCalendar();
        renderSummary();
      });
    });
  }

  function renderBookingAddons() {
    const state = getApp().getState();
    const el = document.getElementById("booking-addons-list");
    if (!el) return;
    el.innerHTML = state.equipment
      .map((eq) => {
        const isMaint = eq.status === "Maintenance";
        const isSel = draft.addons.includes(eq.id);
        const pillCls = eq.status === "Available" ? "st-ok" : eq.status === "On Shoot" ? "st-warn" : "st-danger";
        return `
        <button type="button" class="addon-row ${isSel ? "selected" : ""} ${isMaint ? "disabled" : ""}" data-addon="${escapeHTML(eq.id)}" ${isMaint ? "disabled" : ""}>
          <div class="addon-left">
            <span class="addon-check" aria-hidden="true">${isSel ? "✓" : ""}</span>
            <div>
              <strong>${escapeHTML(eq.name)}</strong>
              <small>${escapeHTML(eq.specs)}</small>
            </div>
          </div>
          <div class="addon-right">
            <span class="addon-rate mono">+${formatMoney(eq.rateINR, state.currency)}</span>
            <span class="status-pill ${pillCls}">${escapeHTML(eq.status)}</span>
          </div>
        </button>`;
      })
      .join("");

    el.querySelectorAll("[data-addon]").forEach((btn) => {
      if (btn.disabled) return;
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-addon");
        if (draft.addons.includes(id)) {
          draft.addons = draft.addons.filter((x) => x !== id);
        } else {
          draft.addons.push(id);
        }
        renderBookingAddons();
        renderSummary();
      });
    });
  }

  function renderSummary() {
    const state = getApp().getState();
    const { srv, subtotal, tax, total, deposit } = computeDraftTotals();

    document.getElementById("sum-service-name").textContent = srv ? srv.name : "Select a package";
    document.getElementById("sum-service-price").textContent = srv ? formatMoney(srv.priceINR, state.currency) : "—";
    document.getElementById("sum-stage-name").textContent = draft.stage;
    document.getElementById("sum-date-slot").textContent = draft.date
      ? `${formatDisplayDate(draft.date)} · ${draft.timeSlot}`
      : "No date selected yet";

    const addonsUl = document.getElementById("sum-addons-list");
    if (draft.addons.length === 0) {
      addonsUl.innerHTML = `<li class="muted-li">None selected</li>`;
    } else {
      addonsUl.innerHTML = draft.addons
        .map((id) => {
          const item = state.equipment.find((e) => e.id === id);
          if (!item) return "";
          return `<li><span>${escapeHTML(item.name)}</span><span class="mono">${formatMoney(item.rateINR, state.currency)}</span></li>`;
        })
        .join("");
    }

    document.getElementById("sum-subtotal").textContent = formatMoney(subtotal, state.currency);
    const taxEl = document.getElementById("sum-tax");
    if (taxEl) taxEl.textContent = formatMoney(0, state.currency);
    document.getElementById("sum-total").textContent = formatMoney(total, state.currency);
    document.getElementById("sum-deposit").textContent = formatMoney(deposit, state.currency);

    const planDep = document.getElementById("plan-deposit-amt");
    const planFull = document.getElementById("plan-full-amt");
    if (planDep) planDep.textContent = formatMoney(deposit, state.currency);
    if (planFull) planFull.textContent = formatMoney(total, state.currency);
  }

  function goToStep(step) {
    wizStep = step;
    document.querySelectorAll(".wiz-step").forEach((btn) => {
      const s = Number(btn.getAttribute("data-step"));
      btn.classList.toggle("active", s === step);
      btn.classList.toggle("done", s < step);
    });
    document.querySelectorAll(".wiz-panel").forEach((p) => p.classList.remove("active"));
    const panel = document.getElementById(step === "success" ? "wiz-panel-success" : `wiz-panel-${step}`);
    if (panel) panel.classList.add("active");

    const footer = document.getElementById("wiz-footer");
    const backBtn = document.getElementById("wiz-back-btn");
    const nextBtn = document.getElementById("wiz-next-btn");

    if (step === "success") {
      footer.style.display = "none";
      return;
    }
    footer.style.display = "flex";
    backBtn.disabled = step === 1;
    nextBtn.textContent = step === 4 ? "Confirm & Lock Slot ✓" : "Continue →";

    if (step === 2) renderBookingCalendar();
    if (step === 3) renderBookingAddons();
  }

  function submitBooking() {
    const name = document.getElementById("bk-name").value.trim();
    const company = document.getElementById("bk-company").value.trim() || "Private Client";
    const email = document.getElementById("bk-email").value.trim();
    const phone = document.getElementById("bk-phone").value.trim();
    const brief = document.getElementById("bk-brief").value.trim();

    if (!name || !email || !phone) {
      getApp().toast("Please fill in your name, email, and phone number.");
      return;
    }
    if (!draft.date) {
      getApp().toast("Please select an available shoot date first.");
      goToStep(2);
      return;
    }

    const state = getApp().getState();
    const { srv, subtotal, tax, total, deposit } = computeDraftTotals();
    const newId = generateBookingId(state.bookings);

    // Resolve selected payment plan & method (UPI / ATM Card / NetBanking)
    let paidINR = 0;
    let paymentStatus = "Unpaid";
    let paymentMethod = "Pay at Studio";
    let txnId = "";

    if (draft.payPlan !== "studio") {
      paidINR = draft.payPlan === "full" ? total : deposit;
      paymentStatus = draft.payPlan === "full" ? "Paid in Full" : "Deposit Paid";
      paymentMethod = draft.payMethod;
      if (paymentMethod === "NetBanking") {
        const bank = document.getElementById("pay-bank-select")?.value;
        if (bank) paymentMethod = `NetBanking (${bank})`;
      } else if (paymentMethod === "ATM / Debit Card") {
        const net = document.getElementById("pay-card-network")?.value || "ATM / Card";
        const last4 = (document.getElementById("pay-card-last4")?.value || "").replace(/\D/g, "").slice(-4);
        paymentMethod = last4 ? `${net} ···· ${last4}` : net;
      } else if (paymentMethod === "UPI") {
        const vpa = (document.getElementById("pay-upi-id")?.value || "").trim();
        paymentMethod = vpa ? `UPI (${vpa})` : "UPI (prannyfilms@upi)";
      }
      txnId = `TXN-PF-${Math.floor(100000 + Math.random() * 900000)}`;
    }

    const booking = {
      id: newId,
      clientName: name,
      clientEmail: email,
      clientPhone: phone,
      company,
      serviceId: srv.id,
      serviceName: srv.name,
      stage: draft.stage,
      date: draft.date,
      endDate: draft.date,
      timeSlot: draft.timeSlot,
      addons: [...draft.addons],
      subtotalINR: subtotal,
      taxINR: tax,
      totalINR: total,
      paidINR,
      paymentStatus,
      paymentMethod,
      txnId,
      status: "Confirmed",
      crew: "Tanvi Joshi (Executive Producer)",
      brief: brief || "Standard session booking submitted online.",
      createdAt: getTodayISO()
    };

    state.bookings.unshift(booking);
    getApp().persist();
    window.PrannySupabase?.upsertBooking(booking);
    lastCreatedBooking = booking;
    renderConfirmationScreen(booking);

    goToStep("success");
    getApp().toast(`Booking ${booking.id} confirmed (${booking.paymentStatus}).`);
    getApp().refreshAll();
  }

  function renderConfirmationScreen(booking) {
    const state = getApp().getState();
    const balance = Math.max(0, Number(booking.totalINR) - Number(booking.paidINR || 0));
    document.getElementById("success-ref-id").textContent = booking.id;
    document.getElementById("success-summary").innerHTML = `
      <div><span>Package</span><strong>${escapeHTML(booking.serviceName)}</strong></div>
      <div><span>Stage</span><strong>${escapeHTML(booking.stage)}</strong></div>
      <div><span>Date</span><strong class="mono">${formatDisplayDate(booking.date)}</strong></div>
      <div><span>Call Time</span><strong>${escapeHTML(booking.timeSlot)}</strong></div>
      <div><span>Payment Method</span><strong>${escapeHTML(booking.paymentMethod || "Pay at Studio")}</strong></div>
      <div><span>Payment Status</span><strong>${escapeHTML(booking.paymentStatus)}</strong></div>
      ${booking.txnId ? `<div><span>Transaction Ref</span><strong class="mono">${escapeHTML(booking.txnId)}</strong></div>` : ""}
      <div><span>Total Amount</span><strong class="mono">${formatMoney(booking.totalINR, state.currency)}</strong></div>
      <div><span>Paid / Balance</span><strong class="mono">${formatMoney(booking.paidINR, state.currency)} / ${formatMoney(balance, state.currency)}</strong></div>
    `;

    const payBox = document.getElementById("success-pay-options");
    if (!payBox) return;
    if (balance > 0) {
      payBox.hidden = false;
      payBox.innerHTML = `
        <div style="font-size:0.78rem; color:var(--text-soft); display:flex; justify-content:space-between; gap:8px;">
          <span>Pay Balance Now (<strong class="mono">${formatMoney(balance, state.currency)}</strong>)</span>
          <span class="mono" style="color:var(--accent-bright);">Scan or Select</span>
        </div>
        <div class="confirm-qr-preview">
          <button type="button" class="confirm-qr-thumb" id="confirm-qr-zoom" title="Click to enlarge QR code" aria-label="Enlarge UPI QR code">
            <img src="assets/upi-qr.jpg" alt="Pranny Films UPI QR Code" />
          </button>
          <div style="font-size:0.78rem; color:var(--text-soft); line-height:1.45;">
            <strong style="color:var(--text); display:block;">Pranny Films · Sunny Kumar</strong>
            Scan this All-in-One QR via GPay, PhonePe, Paytm, or click a payment method below.
          </div>
        </div>
        <div class="success-pay-pills">
          <button type="button" class="btn-outline-sm full" data-quick-pay="UPI">Paid via UPI</button>
          <button type="button" class="btn-outline-sm full" data-quick-pay="ATM / Debit Card">ATM / Card</button>
          <button type="button" class="btn-outline-sm full" data-quick-pay="NetBanking">NetBanking</button>
        </div>
      `;
      document.getElementById("confirm-qr-zoom")?.addEventListener("click", () => {
        getApp().openModal("qr-modal");
      });
      payBox.querySelectorAll("[data-quick-pay]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const method = btn.getAttribute("data-quick-pay");
          booking.paidINR = booking.totalINR;
          booking.paymentStatus = "Paid in Full";
          booking.paymentMethod = method === "UPI" ? "UPI (prannyfilms@upi)" : method;
          booking.txnId = booking.txnId || `TXN-PF-${Math.floor(100000 + Math.random() * 900000)}`;
          getApp().persist();
          window.PrannySupabase?.upsertBooking(booking);
          renderConfirmationScreen(booking);
          getApp().refreshAll();
          getApp().toast(`Payment completed via ${method} (demo)!`);
        });
      });
    } else {
      payBox.hidden = true;
    }
  }

  function runTrackerLookup(query) {
    const state = getApp().getState();
    const q = (query || "").trim().toLowerCase();
    const resEl = document.getElementById("tracker-result");
    if (!q || !resEl) return;

    const match = state.bookings.find(
      (b) => b.id.toLowerCase() === q || (b.clientEmail || "").toLowerCase() === q
    );
    resEl.hidden = false;

    if (!match) {
      resEl.innerHTML = `<p style="color:var(--danger); margin:0;">No booking found matching <strong>${escapeHTML(query)}</strong>. Try <span class="mono">PF-2026-1041</span> or check your confirmation email.</p>`;
      return;
    }

    const currIdx = PF_PIPELINE_STAGES.indexOf(match.status);
    const stepsHTML = PF_PIPELINE_STAGES.map((st, idx) => {
      let cls = "trk-step";
      if (idx < currIdx) cls += " done";
      else if (idx === currIdx) cls += " current";
      return `<div class="${cls}">${escapeHTML(st)}</div>`;
    }).join("");

    const balance = Math.max(0, Number(match.totalINR) - Number(match.paidINR || 0));
    const payPill =
      match.paymentStatus === "Paid in Full"
        ? "st-ok"
        : match.paymentStatus === "Deposit Paid"
        ? "st-warn"
        : "st-danger";

    resEl.innerHTML = `
      <div class="trk-card-head">
        <div>
          <p class="eyebrow mono">${escapeHTML(match.id)} · ${escapeHTML(match.stage)}</p>
          <h3>${escapeHTML(match.serviceName)} — ${escapeHTML(match.clientName)}</h3>
        </div>
        <div class="row-gap">
          <span class="status-pill ${payPill}">${escapeHTML(match.paymentStatus)}</span>
          <button type="button" class="btn-outline-sm" id="trk-print-btn">View Invoice</button>
        </div>
      </div>
      <div class="trk-steps">${stepsHTML}</div>
      <div class="trk-meta-grid">
        <div><span>Shoot Date</span><strong class="mono">${formatDisplayDate(match.date)}</strong></div>
        <div><span>Call Time</span><strong>${escapeHTML(match.timeSlot)}</strong></div>
        <div><span>Lead Producer / Crew</span><strong>${escapeHTML(match.crew)}</strong></div>
        <div><span>Balance Due</span><strong class="mono">${formatMoney(balance, state.currency)}</strong></div>
      </div>
      ${match.brief ? `<p class="mt-16" style="font-size:0.86rem; color:var(--text-soft); margin-bottom:0;"><strong>Brief:</strong> ${escapeHTML(match.brief)}</p>` : ""}
    `;

    document.getElementById("trk-print-btn")?.addEventListener("click", () => {
      getApp().openInvoice(match.id);
    });
  }

  function bindEvents() {
    // Stage select
    document.getElementById("booking-stage-select")?.addEventListener("change", (e) => {
      draft.stage = e.target.value;
      renderSummary();
    });

    // Wizard tabs
    document.querySelectorAll(".wiz-step").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = Number(btn.getAttribute("data-step"));
        if (target <= wizStep || (target === 2) || (target > 2 && draft.date)) {
          goToStep(target);
        } else {
          getApp().toast("Please pick an available shoot date first.");
          goToStep(2);
        }
      });
    });

    // Prev / Next buttons
    document.getElementById("wiz-back-btn")?.addEventListener("click", () => {
      if (wizStep > 1) goToStep(wizStep - 1);
    });
    document.getElementById("wiz-next-btn")?.addEventListener("click", () => {
      if (wizStep === 2 && !draft.date) {
        getApp().toast("Select an available date on the calendar to continue.");
        return;
      }
      if (wizStep < 4) goToStep(wizStep + 1);
      else submitBooking();
    });

    // Calendar month nav
    document.getElementById("bk-cal-prev")?.addEventListener("click", () => {
      calMonth--;
      if (calMonth < 0) {
        calMonth = 11;
        calYear--;
      }
      renderBookingCalendar();
    });
    document.getElementById("bk-cal-next")?.addEventListener("click", () => {
      calMonth++;
      if (calMonth > 11) {
        calMonth = 0;
        calYear++;
      }
      renderBookingCalendar();
    });

    // Payment plan & method selectors (UPI / ATM Card / NetBanking)
    document.querySelectorAll("[data-pay-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.payPlan = btn.getAttribute("data-pay-plan");
        document.querySelectorAll("[data-pay-plan]").forEach((b) => b.classList.toggle("active", b === btn));
        const wrap = document.getElementById("pay-methods-wrap");
        if (wrap) wrap.style.display = draft.payPlan === "studio" ? "none" : "block";
      });
    });

    document.querySelectorAll("[data-pay-method]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.payMethod = btn.getAttribute("data-pay-method");
        document.querySelectorAll("[data-pay-method]").forEach((b) => b.classList.toggle("active", b === btn));
        document.getElementById("pay-panel-upi")?.classList.toggle("active", draft.payMethod === "UPI");
        document.getElementById("pay-panel-card")?.classList.toggle("active", draft.payMethod === "ATM / Debit Card");
        document.getElementById("pay-panel-netbanking")?.classList.toggle("active", draft.payMethod === "NetBanking");
      });
    });

    document.getElementById("open-qr-zoom")?.addEventListener("click", () => {
      getApp().openModal("qr-modal");
    });

    document.getElementById("copy-upi-btn")?.addEventListener("click", () => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText("prannyfilms@upi").catch(() => {});
      }
      getApp().toast("Copied UPI ID: prannyfilms@upi");
    });

    // Time slots
    document.querySelectorAll("#time-slot-grid .slot-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        document.querySelectorAll("#time-slot-grid .slot-pill").forEach((x) => x.classList.remove("active"));
        pill.classList.add("active");
        draft.timeSlot = pill.getAttribute("data-slot");
        renderSummary();
      });
    });

    // Success buttons
    document.getElementById("print-receipt-btn")?.addEventListener("click", () => {
      if (lastCreatedBooking) getApp().openInvoice(lastCreatedBooking.id);
    });
    document.getElementById("track-new-btn")?.addEventListener("click", () => {
      if (lastCreatedBooking) {
        document.getElementById("tracker-input").value = lastCreatedBooking.id;
        runTrackerLookup(lastCreatedBooking.id);
        getApp().navigateTo("tracker");
      }
    });
    document.getElementById("book-another-btn")?.addEventListener("click", () => {
      draft.date = "";
      draft.addons = [];
      document.getElementById("bk-brief").value = "";
      renderBookingAddons();
      renderSummary();
      goToStep(1);
    });

    // Tracker form & sample IDs
    document.getElementById("tracker-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      runTrackerLookup(document.getElementById("tracker-input").value);
    });
    document.querySelectorAll(".sample-id").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        document.getElementById("tracker-input").value = id;
        runTrackerLookup(id);
      });
    });

    // Header scroll style
    window.addEventListener("scroll", () => {
      const hdr = document.getElementById("site-header");
      if (hdr) hdr.classList.toggle("scrolled", window.scrollY > 40);
    });

    // Mobile menu
    const mmBtn = document.getElementById("mobile-menu-btn");
    const mmNav = document.getElementById("mobile-nav");
    mmBtn?.addEventListener("click", () => {
      const isHidden = mmNav.hasAttribute("hidden");
      if (isHidden) mmNav.removeAttribute("hidden");
      else mmNav.setAttribute("hidden", "");
      mmBtn.setAttribute("aria-expanded", String(isHidden));
    });
    mmNav?.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => mmNav.setAttribute("hidden", ""));
    });

    // Scroll reveal observer
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) en.target.classList.add("visible");
        });
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll(".reveal").forEach((el) => obs.observe(el));
  }

  function init() {
    bindEvents();
    refresh();
  }

  function refresh() {
    renderHeroStats();
    renderHomeWeddingShowcase();
    renderServices();
    renderPortfolio();
    renderStagesAndEquipment();
    renderBookingPicker();
    renderBookingCalendar();
    renderBookingAddons();
    renderSummary();
  }

  return { init, refresh, runTrackerLookup };
})();

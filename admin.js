/* ==========================================================================
   PRANNY FILMS — Studio Management System (Admin Portal)
   ========================================================================== */

window.PrannyAdmin = (function () {
  let activeView = "overview";
  let bookingSearch = "";
  let bookingFilter = "All";
  let calYear = 2026;
  let calMonth = 11; // Dec 2026
  let draggedBookingId = null;

  const VIEW_META = {
    overview: ["Studio Overview", "Live snapshot across bookings, stages, gear & revenue."],
    bookings: ["Bookings Manager", "Search, update statuses, assign crew, or inspect any client order."],
    calendar: ["Studio Calendar", "Monthly shoot schedule synced with online booking availability. Click Hold to block dates."],
    pipeline: ["Production Pipeline", "Advance projects from initial inquiry through final master delivery."],
    clients: ["Clients CRM", "Directory of production clients, booking count, and lifetime spend."],
    inventory: ["Gear & Packages", "Adjust pricing or equipment availability — edits update the public website live."],
    invoices: ["Invoices & Payments", "Track retainers, record balances, and generate print-ready tax invoices."]
  };

  function getApp() {
    return window.PrannyApp;
  }

  function statusClass(status) {
    if (status === "Delivered" || status === "Paid in Full") return "st-ok";
    if (status === "Confirmed" || status === "Shoot Day" || status === "Deposit Paid") return "st-accent";
    if (status === "Editing" || status === "Review" || status === "Pre-Production") return "st-info";
    if (status === "Inquiry" || status === "On Shoot") return "st-warn";
    if (status === "Cancelled" || status === "Unpaid" || status === "Maintenance") return "st-danger";
    return "st-muted";
  }

  function switchView(view) {
    activeView = view;
    document.querySelectorAll(".admin-nav-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-view") === view);
    });
    document.querySelectorAll(".admin-view").forEach((v) => v.classList.remove("active"));
    document.getElementById(`view-${view}`)?.classList.add("active");
    const [t, s] = VIEW_META[view] || ["Studio OS", ""];
    document.getElementById("admin-view-title").textContent = t;
    document.getElementById("admin-view-sub").textContent = s;
    document.getElementById("admin-sidebar")?.classList.remove("open");
    renderCurrentView();
  }

  function renderCurrentView() {
    const state = getApp().getState();
    const activeCount = state.bookings.filter((b) => b.status !== "Delivered" && b.status !== "Cancelled").length;
    const badge = document.getElementById("nav-badge-bookings");
    if (badge) badge.textContent = String(activeCount);

    if (activeView === "overview") renderOverview();
    else if (activeView === "bookings") renderBookings();
    else if (activeView === "calendar") renderCalendar();
    else if (activeView === "pipeline") renderPipeline();
    else if (activeView === "clients") renderClients();
    else if (activeView === "inventory") renderInventory();
    else if (activeView === "invoices") renderInvoices();
  }

  function buildRevenueChartSVG(currency) {
    const maxVal = Math.max(...PF_REVENUE_SERIES.map((m) => m.revenue));
    const width = 560;
    const height = 210;
    const padL = 16;
    const padB = 30;
    const padT = 22;
    const chartH = height - padB - padT;
    const slotW = (width - padL * 2) / PF_REVENUE_SERIES.length;
    const barW = 42;

    const bars = PF_REVENUE_SERIES.map((m, i) => {
      const h = Math.max(12, Math.round((m.revenue / maxVal) * chartH));
      const x = padL + i * slotW + (slotW - barW) / 2;
      const y = height - padB - h;
      const isLast = i === PF_REVENUE_SERIES.length - 1;
      const shortVal =
        currency === "USD"
          ? `$${Math.round(m.revenue / 84000)}k`
          : `₹${(m.revenue / 100000).toFixed(1)}L`;

      return `
        <g>
          <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6"
            fill="${isLast ? "#d8aa54" : "rgba(216,170,84,0.34)"}" />
          <text x="${x + barW / 2}" y="${y - 7}" text-anchor="middle"
            fill="${isLast ? "#e7c072" : "#9a968e"}" font-size="11" font-family="JetBrains Mono, monospace">${shortVal}</text>
          <text x="${x + barW / 2}" y="${height - 10}" text-anchor="middle"
            fill="#8b867d" font-size="11" font-family="Plus Jakarta Sans, sans-serif">${m.month}</text>
        </g>`;
    }).join("");

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="Monthly studio revenue chart">
      <line x1="${padL}" y1="${height - padB}" x2="${width - padL}" y2="${height - padB}" stroke="rgba(244,241,234,0.12)" />
      ${bars}
    </svg>`;
  }

  function renderOverview() {
    const state = getApp().getState();
    const el = document.getElementById("view-overview");
    if (!el) return;

    const totalBooked = state.bookings.reduce((s, b) => s + Number(b.totalINR || 0), 0);
    const totalCollected = state.bookings.reduce((s, b) => s + Number(b.paidINR || 0), 0);
    const pendingBal = Math.max(0, totalBooked - totalCollected);
    const activeProjects = state.bookings.filter((b) => b.status !== "Delivered" && b.status !== "Cancelled").length;
    const availGear = state.equipment.filter((e) => e.status === "Available").length;

    const stageBars = PF_PIPELINE_STAGES.map((st) => {
      const cnt = state.bookings.filter((b) => b.status === st).length;
      const pct = state.bookings.length ? Math.round((cnt / state.bookings.length) * 100) : 0;
      return `
        <div class="pipe-bar-row">
          <span>${escapeHTML(st)}</span>
          <div class="pipe-track"><div class="pipe-fill" style="width:${Math.max(pct, cnt ? 8 : 0)}%"></div></div>
          <span class="mono" style="text-align:right; color:var(--text-soft)">${cnt}</span>
        </div>`;
    }).join("");

    const recentRows = state.bookings
      .slice(0, 5)
      .map(
        (b) => `
        <tr>
          <td><strong class="mono">${escapeHTML(b.id)}</strong></td>
          <td>${escapeHTML(b.clientName)}<span class="td-sub">${escapeHTML(b.company)}</span></td>
          <td>${escapeHTML(b.serviceName)}<span class="td-sub">${escapeHTML(b.stage)}</span></td>
          <td class="mono">${formatDisplayDate(b.date)}</td>
          <td><span class="status-pill ${statusClass(b.status)}">${escapeHTML(b.status)}</span></td>
          <td class="mono">${formatMoney(b.totalINR, state.currency)}</td>
          <td><button type="button" class="btn-ghost-sm" data-open-drw="${escapeHTML(b.id)}">Manage →</button></td>
        </tr>`
      )
      .join("");

    el.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-lbl">Total Booked Value</div>
          <div class="kpi-val">${formatMoney(totalBooked, state.currency)}</div>
          <div class="kpi-delta">+18.4% vs last month</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-lbl">Collected Revenue</div>
          <div class="kpi-val">${formatMoney(totalCollected, state.currency)}</div>
          <div class="kpi-delta">Retainers &amp; settled invoices</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-lbl">Pending Balance Due</div>
          <div class="kpi-val" style="color:var(--accent-bright)">${formatMoney(pendingBal, state.currency)}</div>
          <div class="kpi-delta" style="color:var(--text-muted)">${activeProjects} active productions</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-lbl">Gear Vault Ready</div>
          <div class="kpi-val">${availGear} / ${state.equipment.length}</div>
          <div class="kpi-delta">${state.blockedDates.length} studio hold dates set</div>
        </div>
      </div>

      <div class="dash-grid">
        <div class="panel">
          <div class="panel-head">
            <h3>Monthly Studio Revenue (2026)</h3>
            <span class="status-pill st-ok">Live Sync</span>
          </div>
          <div class="chart-wrap">${buildRevenueChartSVG(state.currency)}</div>
        </div>
        <div class="panel">
          <div class="panel-head">
            <h3>Pipeline Distribution</h3>
            <button type="button" class="link-btn" data-jump-view="pipeline">Open Board →</button>
          </div>
          <div class="pipeline-mini-list">${stageBars}</div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3>Recent Bookings &amp; Shoots</h3>
          <button type="button" class="btn-outline-sm" data-jump-view="bookings">View All Bookings</button>
        </div>
        <div class="table-wrap" style="border:none;">
          <table>
            <thead>
              <tr>
                <th>Ref ID</th><th>Client</th><th>Package / Stage</th><th>Date</th><th>Status</th><th>Total</th><th></th>
              </tr>
            </thead>
            <tbody>${recentRows}</tbody>
          </table>
        </div>
      </div>
    `;

    el.querySelectorAll("[data-jump-view]").forEach((b) =>
      b.addEventListener("click", () => switchView(b.getAttribute("data-jump-view")))
    );
    el.querySelectorAll("[data-open-drw]").forEach((b) =>
      b.addEventListener("click", () => openBookingDrawer(b.getAttribute("data-open-drw")))
    );
  }

  function renderBookings() {
    const state = getApp().getState();
    const el = document.getElementById("view-bookings");
    if (!el) return;

    const filtered = state.bookings.filter((b) => {
      const matchStatus = bookingFilter === "All" || b.status === bookingFilter;
      const q = bookingSearch.trim().toLowerCase();
      const matchQ =
        !q ||
        b.id.toLowerCase().includes(q) ||
        b.clientName.toLowerCase().includes(q) ||
        b.serviceName.toLowerCase().includes(q) ||
        (b.company || "").toLowerCase().includes(q);
      return matchStatus && matchQ;
    });

    const rows = filtered.length
      ? filtered
          .map(
            (b) => `
          <tr>
            <td><strong class="mono">${escapeHTML(b.id)}</strong></td>
            <td>${escapeHTML(b.clientName)}<span class="td-sub">${escapeHTML(b.clientEmail)}</span></td>
            <td>${escapeHTML(b.serviceName)}<span class="td-sub">${escapeHTML(b.stage)}</span></td>
            <td class="mono">${formatDisplayDate(b.date)}<span class="td-sub">${escapeHTML(b.timeSlot.split(" ")[0])}</span></td>
            <td>
              <select class="select-inline" data-status-id="${escapeHTML(b.id)}" aria-label="Status for ${escapeHTML(b.id)}">
                ${PF_PIPELINE_STAGES.map((st) => `<option value="${st}" ${b.status === st ? "selected" : ""}>${st}</option>`).join("")}
                <option value="Cancelled" ${b.status === "Cancelled" ? "selected" : ""}>Cancelled</option>
              </select>
            </td>
            <td><span class="status-pill ${statusClass(b.paymentStatus)}">${escapeHTML(b.paymentStatus)}</span></td>
            <td class="mono">${formatMoney(b.totalINR, state.currency)}</td>
            <td class="row-gap">
              <button type="button" class="btn-ghost-sm" data-open-drw="${escapeHTML(b.id)}">Edit</button>
              <button type="button" class="btn-ghost-sm" data-inv-id="${escapeHTML(b.id)}">Invoice</button>
            </td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="8" style="text-align:center; padding:32px; color:var(--text-muted)">No bookings match your search or filter.</td></tr>`;

    el.innerHTML = `
      <div class="toolbar">
        <input type="text" id="adm-bk-search" class="input" placeholder="Search ID, client, or service..." value="${escapeHTML(bookingSearch)}" />
        <select id="adm-bk-filter" class="input" style="max-width:200px;">
          <option value="All">All Statuses</option>
          ${PF_PIPELINE_STAGES.map((st) => `<option value="${st}" ${bookingFilter === st ? "selected" : ""}>${st}</option>`).join("")}
          <option value="Cancelled" ${bookingFilter === "Cancelled" ? "selected" : ""}>Cancelled</option>
        </select>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Ref ID</th><th>Client</th><th>Service / Stage</th><th>Date</th><th>Workflow Status</th><th>Payment</th><th>Total</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

    const sInput = document.getElementById("adm-bk-search");
    sInput?.addEventListener("input", (e) => {
      bookingSearch = e.target.value;
      renderBookings();
      const nf = document.getElementById("adm-bk-search");
      nf?.focus();
      nf?.setSelectionRange(bookingSearch.length, bookingSearch.length);
    });
    document.getElementById("adm-bk-filter")?.addEventListener("change", (e) => {
      bookingFilter = e.target.value;
      renderBookings();
    });
    el.querySelectorAll("[data-status-id]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const id = sel.getAttribute("data-status-id");
        const bk = state.bookings.find((x) => x.id === id);
        if (bk) {
          bk.status = sel.value;
          getApp().persist();
          window.PrannySupabase?.upsertBooking(bk);
          getApp().toast(`${id} moved to ${sel.value}.`);
          getApp().refreshAll();
        }
      });
    });
    el.querySelectorAll("[data-open-drw]").forEach((b) =>
      b.addEventListener("click", () => openBookingDrawer(b.getAttribute("data-open-drw")))
    );
    el.querySelectorAll("[data-inv-id]").forEach((b) =>
      b.addEventListener("click", () => getApp().openInvoice(b.getAttribute("data-inv-id")))
    );
  }

  function renderCalendar() {
    const state = getApp().getState();
    const el = document.getElementById("view-calendar");
    if (!el) return;

    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    let cells = "";
    for (let i = 0; i < firstDay; i++) {
      cells += `<div class="adm-cal-cell empty"></div>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayBookings = state.bookings.filter((b) => b.status !== "Cancelled" && b.date === iso);
      const blocked = state.blockedDates.find((x) => x.date === iso);

      const evHTML = dayBookings
        .map(
          (b) => `<button type="button" class="cal-event-chip" data-open-drw="${escapeHTML(b.id)}">
            <strong>${escapeHTML(b.clientName.split(" ")[0])}</strong> · ${escapeHTML(b.stage)}
          </button>`
        )
        .join("");

      cells += `
        <div class="adm-cal-cell ${blocked ? "is-blocked" : ""}">
          <div class="adm-day-head">
            <span class="mono">${d}</span>
            <button type="button" class="block-toggle" data-toggle-block="${iso}" title="${blocked ? "Unblock date" : "Block studio date"}">
              ${blocked ? "Unblock" : "Hold"}
            </button>
          </div>
          ${blocked ? `<div class="cal-block-chip">${escapeHTML(blocked.reason)}</div>` : ""}
          ${evHTML}
        </div>`;
    }

    el.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div class="row-gap">
            <button type="button" class="icon-btn" id="adm-cal-prev">‹</button>
            <h3 style="min-width:170px; text-align:center;">${monthNames[calMonth]} ${calYear}</h3>
            <button type="button" class="icon-btn" id="adm-cal-next">›</button>
          </div>
          <span class="td-sub">Blocking a date immediately locks it on the public Online Booking Calendar.</span>
        </div>
        <div class="cal-weekdays mono" style="margin-bottom:10px;">
          <span>SUN</span><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span>
        </div>
        <div class="adm-cal-grid">${cells}</div>
      </div>
    `;

    document.getElementById("adm-cal-prev")?.addEventListener("click", () => {
      calMonth--;
      if (calMonth < 0) {
        calMonth = 11;
        calYear--;
      }
      renderCalendar();
    });
    document.getElementById("adm-cal-next")?.addEventListener("click", () => {
      calMonth++;
      if (calMonth > 11) {
        calMonth = 0;
        calYear++;
      }
      renderCalendar();
    });
    el.querySelectorAll("[data-toggle-block]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const iso = btn.getAttribute("data-toggle-block");
        const idx = state.blockedDates.findIndex((x) => x.date === iso);
        if (idx >= 0) {
          state.blockedDates.splice(idx, 1);
          window.PrannySupabase?.setBlockedDate(iso, "", false);
          getApp().toast(`Date ${iso} reopened for public booking.`);
        } else {
          state.blockedDates.push({ date: iso, reason: "Studio Hold / Maintenance" });
          window.PrannySupabase?.setBlockedDate(iso, "Studio Hold / Maintenance", true);
          getApp().toast(`Date ${iso} blocked on public calendar.`);
        }
        getApp().persist();
        getApp().refreshAll();
      });
    });
    el.querySelectorAll("[data-open-drw]").forEach((b) =>
      b.addEventListener("click", () => openBookingDrawer(b.getAttribute("data-open-drw")))
    );
  }

  function renderPipeline() {
    const state = getApp().getState();
    const el = document.getElementById("view-pipeline");
    if (!el) return;

    const cols = PF_PIPELINE_STAGES.map((stage, idx) => {
      const items = state.bookings.filter((b) => b.status === stage);
      const cards = items
        .map(
          (b) => `
          <div class="kanban-card" draggable="true" data-kb-id="${escapeHTML(b.id)}">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="mono" style="font-size:0.68rem; color:var(--accent)">${escapeHTML(b.id)}</span>
              <span class="mono" style="font-size:0.68rem; color:var(--text-muted)">${formatDisplayDate(b.date)}</span>
            </div>
            <strong>${escapeHTML(b.clientName)}</strong>
            <small>${escapeHTML(b.serviceName)} · ${escapeHTML(b.stage)}</small>
            <div class="kanban-move-row">
              <button type="button" class="kb-btn" ${idx === 0 ? "disabled" : ""} data-move-id="${escapeHTML(b.id)}" data-move-dir="-1">← Prev</button>
              <button type="button" class="kb-btn" data-open-drw="${escapeHTML(b.id)}">Open</button>
              <button type="button" class="kb-btn" ${idx === PF_PIPELINE_STAGES.length - 1 ? "disabled" : ""} data-move-id="${escapeHTML(b.id)}" data-move-dir="1">Next →</button>
            </div>
          </div>`
        )
        .join("");

      return `
        <div class="kanban-col" data-drop-stage="${escapeHTML(stage)}">
          <div class="kanban-col-head">
            <span>${escapeHTML(stage)}</span>
            <span class="nav-badge">${items.length}</span>
          </div>
          ${cards || `<p style="font-size:0.76rem; color:var(--text-muted); text-align:center; padding:18px 0;">Empty stage</p>`}
        </div>`;
    }).join("");

    el.innerHTML = `<div class="kanban-board">${cols}</div>`;

    el.querySelectorAll("[data-move-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-move-id");
        const dir = Number(btn.getAttribute("data-move-dir"));
        const bk = state.bookings.find((x) => x.id === id);
        if (!bk) return;
        const curr = PF_PIPELINE_STAGES.indexOf(bk.status);
        const next = curr + dir;
        if (next >= 0 && next < PF_PIPELINE_STAGES.length) {
          bk.status = PF_PIPELINE_STAGES[next];
          getApp().persist();
          window.PrannySupabase?.upsertBooking(bk);
          getApp().toast(`${id} → ${bk.status}`);
          getApp().refreshAll();
        }
      });
    });

    el.querySelectorAll("[data-open-drw]").forEach((b) =>
      b.addEventListener("click", () => openBookingDrawer(b.getAttribute("data-open-drw")))
    );

    // Drag & Drop support
    el.querySelectorAll(".kanban-card").forEach((card) => {
      card.addEventListener("dragstart", () => {
        draggedBookingId = card.getAttribute("data-kb-id");
      });
    });
    el.querySelectorAll(".kanban-col").forEach((col) => {
      col.addEventListener("dragover", (e) => e.preventDefault());
      col.addEventListener("drop", (e) => {
        e.preventDefault();
        const targetStage = col.getAttribute("data-drop-stage");
        if (!draggedBookingId || !targetStage) return;
        const bk = state.bookings.find((x) => x.id === draggedBookingId);
        if (bk && bk.status !== targetStage) {
          bk.status = targetStage;
          getApp().persist();
          window.PrannySupabase?.upsertBooking(bk);
          getApp().toast(`${bk.id} moved to ${targetStage}`);
          getApp().refreshAll();
        }
        draggedBookingId = null;
      });
    });
  }

  function renderClients() {
    const state = getApp().getState();
    const el = document.getElementById("view-clients");
    if (!el) return;

    const map = new Map();
    state.bookings.forEach((b) => {
      const key = (b.clientEmail || b.clientName).toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          name: b.clientName,
          email: b.clientEmail,
          phone: b.clientPhone,
          company: b.company,
          count: 0,
          spend: 0,
          lastDate: b.date
        });
      }
      const c = map.get(key);
      c.count++;
      c.spend += Number(b.totalINR || 0);
      if (b.date > c.lastDate) c.lastDate = b.date;
    });

    const rows = [...map.values()]
      .sort((a, b) => b.spend - a.spend)
      .map(
        (c) => `
        <tr>
          <td><strong>${escapeHTML(c.name)}</strong><span class="td-sub">${escapeHTML(c.company)}</span></td>
          <td class="mono">${escapeHTML(c.email)}</td>
          <td class="mono">${escapeHTML(c.phone)}</td>
          <td class="mono">${c.count}</td>
          <td class="mono">${formatDisplayDate(c.lastDate)}</td>
          <td class="mono" style="color:var(--accent-bright)">${formatMoney(c.spend, state.currency)}</td>
        </tr>`
      )
      .join("");

    el.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Client / Brand</th><th>Email</th><th>Phone</th><th>Bookings</th><th>Latest Shoot</th><th>Lifetime Value</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderInventory() {
    const state = getApp().getState();
    const el = document.getElementById("view-inventory");
    if (!el) return;

    const eqCards = state.equipment
      .map(
        (eq) => `
        <div class="inv-card">
          <div class="inv-card-top">
            <div>
              <strong>${escapeHTML(eq.name)}</strong>
              <span class="td-sub">${escapeHTML(eq.category)} · ${escapeHTML(eq.unit)}</span>
            </div>
            <span class="status-pill ${statusClass(eq.status)}">${escapeHTML(eq.status)}</span>
          </div>
          <div class="inv-controls">
            <select class="select-inline" data-eq-status="${escapeHTML(eq.id)}">
              <option value="Available" ${eq.status === "Available" ? "selected" : ""}>Available</option>
              <option value="On Shoot" ${eq.status === "On Shoot" ? "selected" : ""}>On Shoot</option>
              <option value="Maintenance" ${eq.status === "Maintenance" ? "selected" : ""}>Maintenance</option>
            </select>
            <div class="price-edit">
              <span class="td-sub mono">₹</span>
              <input type="number" class="input mono" data-eq-rate="${escapeHTML(eq.id)}" value="${eq.rateINR}" min="0" step="500" />
            </div>
          </div>
        </div>`
      )
      .join("");

    const srvCards = state.services
      .map(
        (srv) => `
        <div class="inv-card">
          <div class="inv-card-top">
            <div>
              <strong>${escapeHTML(srv.name)}</strong>
              <span class="td-sub">${escapeHTML(srv.category)} · ${escapeHTML(srv.duration)}</span>
            </div>
            <span class="status-pill st-accent">Live</span>
          </div>
          <div class="inv-controls">
            <span class="td-sub">${escapeHTML(srv.stage)}</span>
            <div class="price-edit">
              <span class="td-sub mono">₹</span>
              <input type="number" class="input mono" data-srv-price="${escapeHTML(srv.id)}" value="${srv.priceINR}" min="0" step="1000" />
            </div>
          </div>
        </div>`
      )
      .join("");

    el.innerHTML = `
      <div class="panel" style="margin-bottom:20px;">
        <div class="panel-head">
          <h3>Equipment Locker Status &amp; Rates</h3>
          <span class="td-sub">Setting Maintenance automatically disables booking add-on selection.</span>
        </div>
        <div class="inv-grid">${eqCards}</div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3>Production Packages &amp; Pricing (INR Base)</h3>
          <span class="td-sub">Price edits reflect immediately on the public booking wizard.</span>
        </div>
        <div class="inv-grid">${srvCards}</div>
      </div>
    `;

    el.querySelectorAll("[data-eq-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const eq = state.equipment.find((x) => x.id === sel.getAttribute("data-eq-status"));
        if (eq) {
          eq.status = sel.value;
          getApp().persist();
          window.PrannySupabase?.updateEquipment(eq.id, { status: eq.status });
          getApp().toast(`${eq.name} → ${eq.status}`);
          getApp().refreshAll();
        }
      });
    });
    el.querySelectorAll("[data-eq-rate]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const eq = state.equipment.find((x) => x.id === inp.getAttribute("data-eq-rate"));
        if (eq) {
          eq.rateINR = Math.max(0, Number(inp.value) || 0);
          getApp().persist();
          window.PrannySupabase?.updateEquipment(eq.id, { rateINR: eq.rateINR });
          getApp().toast(`Updated rate for ${eq.name}.`);
          getApp().refreshAll();
        }
      });
    });
    el.querySelectorAll("[data-srv-price]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const srv = state.services.find((x) => x.id === inp.getAttribute("data-srv-price"));
        if (srv) {
          srv.priceINR = Math.max(0, Number(inp.value) || 0);
          getApp().persist();
          window.PrannySupabase?.updateServicePrice(srv.id, srv.priceINR);
          getApp().toast(`Updated price for ${srv.name}.`);
          getApp().refreshAll();
        }
      });
    });
  }

  function renderInvoices() {
    const state = getApp().getState();
    const el = document.getElementById("view-invoices");
    if (!el) return;

    const rows = state.bookings
      .map((b) => {
        const bal = Math.max(0, Number(b.totalINR) - Number(b.paidINR || 0));
        return `
        <tr>
          <td class="mono"><strong>INV-${escapeHTML(b.id.split("-").pop())}</strong><span class="td-sub">${escapeHTML(b.id)}</span></td>
          <td>${escapeHTML(b.clientName)}<span class="td-sub">${escapeHTML(b.serviceName)}</span></td>
          <td class="mono">${formatMoney(b.totalINR, state.currency)}</td>
          <td class="mono" style="color:var(--ok)">${formatMoney(b.paidINR, state.currency)}</td>
          <td class="mono" style="color:${bal > 0 ? "var(--accent-bright)" : "var(--text-muted)"}">${formatMoney(bal, state.currency)}</td>
          <td><span class="status-pill ${statusClass(b.paymentStatus)}">${escapeHTML(b.paymentStatus)}</span></td>
          <td class="row-gap">
            ${bal > 0 ? `<button type="button" class="btn-outline-sm" data-mark-paid="${escapeHTML(b.id)}">Mark Paid</button>` : ""}
            <button type="button" class="btn-ghost-sm" data-inv-id="${escapeHTML(b.id)}">Print PDF</button>
          </td>
        </tr>`;
      })
      .join("");

    el.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Invoice</th><th>Client / Service</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

    el.querySelectorAll("[data-mark-paid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bk = state.bookings.find((x) => x.id === btn.getAttribute("data-mark-paid"));
        if (bk) {
          bk.paidINR = bk.totalINR;
          bk.paymentStatus = "Paid in Full";
          getApp().persist();
          window.PrannySupabase?.upsertBooking(bk);
          getApp().toast(`Invoice for ${bk.id} settled in full.`);
          getApp().refreshAll();
        }
      });
    });
    el.querySelectorAll("[data-inv-id]").forEach((btn) => {
      btn.addEventListener("click", () => getApp().openInvoice(btn.getAttribute("data-inv-id")));
    });
  }

  function openBookingDrawer(bookingId) {
    const state = getApp().getState();
    const bk = state.bookings.find((x) => x.id === bookingId);
    if (!bk) return;

    document.getElementById("drw-ref").textContent = bk.id;
    document.getElementById("drw-client").textContent = bk.clientName;

    const body = document.getElementById("drw-body");
    body.innerHTML = `
      <div class="field-group">
        <label class="field-label">Workflow Status</label>
        <select id="drw-status" class="input">
          ${PF_PIPELINE_STAGES.map((st) => `<option value="${st}" ${bk.status === st ? "selected" : ""}>${st}</option>`).join("")}
          <option value="Cancelled" ${bk.status === "Cancelled" ? "selected" : ""}>Cancelled</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label">Assigned Lead Producer / Crew</label>
        <select id="drw-crew" class="input">
          ${PF_CREW.map((c) => `<option value="${escapeHTML(c)}" ${bk.crew === c ? "selected" : ""}>${escapeHTML(c)}</option>`).join("")}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label">Payment Status</label>
        <select id="drw-pay" class="input">
          <option value="Unpaid" ${bk.paymentStatus === "Unpaid" ? "selected" : ""}>Unpaid</option>
          <option value="Deposit Paid" ${bk.paymentStatus === "Deposit Paid" ? "selected" : ""}>Deposit Paid (50%)</option>
          <option value="Paid in Full" ${bk.paymentStatus === "Paid in Full" ? "selected" : ""}>Paid in Full</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label">Studio Stage &amp; Schedule</label>
        <div class="locker-item" style="font-size:0.84rem;">
          <strong>${escapeHTML(bk.serviceName)}</strong>
          <span>${escapeHTML(bk.stage)} · ${formatDisplayDate(bk.date)}</span>
          <span class="mono" style="color:var(--accent-bright)">${escapeHTML(bk.timeSlot)}</span>
        </div>
      </div>
      <div class="field-group">
        <label class="field-label">Production Brief &amp; Notes</label>
        <textarea id="drw-brief" class="input textarea" rows="3">${escapeHTML(bk.brief)}</textarea>
      </div>
      <div class="locker-item" style="font-size:0.82rem;">
        <div><strong>Email:</strong> <span class="mono">${escapeHTML(bk.clientEmail)}</span></div>
        <div><strong>Phone:</strong> <span class="mono">${escapeHTML(bk.clientPhone)}</span></div>
        <div><strong>Total:</strong> <span class="mono">${formatMoney(bk.totalINR, state.currency)}</span></div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <button type="button" id="drw-save-btn" class="btn-primary">Save Changes</button>
        <button type="button" id="drw-inv-btn" class="btn-outline">Open Invoice</button>
      </div>
      <button type="button" id="drw-del-btn" class="btn-ghost-sm danger-txt">Delete Booking Record</button>
    `;

    document.getElementById("drw-save-btn").onclick = () => {
      bk.status = document.getElementById("drw-status").value;
      bk.crew = document.getElementById("drw-crew").value;
      bk.paymentStatus = document.getElementById("drw-pay").value;
      bk.brief = document.getElementById("drw-brief").value.trim();
      if (bk.paymentStatus === "Paid in Full") bk.paidINR = bk.totalINR;
      else if (bk.paymentStatus === "Deposit Paid") bk.paidINR = Math.round(bk.totalINR * 0.5);
      else bk.paidINR = 0;

      getApp().persist();
      window.PrannySupabase?.upsertBooking(bk);
      getApp().closeModal("booking-drawer");
      getApp().toast(`Updated ${bk.id}.`);
      getApp().refreshAll();
    };

    document.getElementById("drw-inv-btn").onclick = () => {
      getApp().closeModal("booking-drawer");
      getApp().openInvoice(bk.id);
    };

    document.getElementById("drw-del-btn").onclick = () => {
      state.bookings = state.bookings.filter((x) => x.id !== bk.id);
      getApp().persist();
      window.PrannySupabase?.deleteBooking(bk.id);
      getApp().closeModal("booking-drawer");
      getApp().toast(`Removed booking ${bk.id}.`);
      getApp().refreshAll();
    };

    getApp().openModal("booking-drawer");
  }

  function populateNewBookingSelects() {
    const state = getApp().getState();
    const srvSel = document.getElementById("nb-service");
    const stSel = document.getElementById("nb-status");
    const crSel = document.getElementById("nb-crew");
    if (srvSel) {
      srvSel.innerHTML = state.services
        .map((s) => `<option value="${escapeHTML(s.id)}">${escapeHTML(s.name)} (${formatMoney(s.priceINR, state.currency)})</option>`)
        .join("");
    }
    if (stSel) {
      stSel.innerHTML = PF_PIPELINE_STAGES.map((st) => `<option value="${st}">${st}</option>`).join("");
    }
    if (crSel) {
      crSel.innerHTML = PF_CREW.map((c) => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
    }
  }

  function bindEvents() {
    document.querySelectorAll(".admin-nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.getAttribute("data-view")));
    });

    document.getElementById("admin-mobile-toggle")?.addEventListener("click", () => {
      document.getElementById("admin-sidebar")?.classList.toggle("open");
    });

    document.getElementById("admin-new-booking-btn")?.addEventListener("click", () => {
      populateNewBookingSelects();
      document.getElementById("nb-date").value = "2027-01-10";
      getApp().openModal("new-booking-modal");
    });

    document.getElementById("admin-new-booking-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const state = getApp().getState();
      const srv = state.services.find((s) => s.id === document.getElementById("nb-service").value) || state.services[0];
      const sub = Number(srv.priceINR);
      const tax = 0;
      const newBk = {
        id: generateBookingId(state.bookings),
        clientName: document.getElementById("nb-name").value.trim(),
        company: document.getElementById("nb-company").value.trim() || "Private Client",
        clientEmail: document.getElementById("nb-email").value.trim(),
        clientPhone: document.getElementById("nb-phone").value.trim(),
        serviceId: srv.id,
        serviceName: srv.name,
        stage: document.getElementById("nb-stage").value,
        date: document.getElementById("nb-date").value,
        endDate: document.getElementById("nb-date").value,
        timeSlot: document.getElementById("nb-slot").value,
        addons: [],
        subtotalINR: sub,
        taxINR: tax,
        totalINR: sub + tax,
        paidINR: 0,
        paymentStatus: "Unpaid",
        status: document.getElementById("nb-status").value,
        crew: document.getElementById("nb-crew").value,
        brief: document.getElementById("nb-brief").value.trim(),
        createdAt: new Date().toISOString().slice(0, 10)
      };
      state.bookings.unshift(newBk);
      getApp().persist();
      window.PrannySupabase?.upsertBooking(newBk);
      e.target.reset();
      getApp().closeModal("new-booking-modal");
      getApp().toast(`Created manual booking ${newBk.id}.`);
      getApp().refreshAll();
    });

    document.getElementById("export-csv-btn")?.addEventListener("click", () => {
      const state = getApp().getState();
      const header = ["ID", "Client", "Company", "Email", "Service", "Stage", "Date", "Slot", "Status", "Payment", "Total_INR", "Paid_INR"];
      const lines = state.bookings.map((b) =>
        [b.id, b.clientName, b.company, b.clientEmail, b.serviceName, b.stage, b.date, b.timeSlot, b.status, b.paymentStatus, b.totalINR, b.paidINR]
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
          .join(",")
      );
      const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pranny-films-bookings.csv";
      a.click();
      URL.revokeObjectURL(url);
      getApp().toast("Exported pranny-films-bookings.csv");
    });

    document.getElementById("reset-demo-btn")?.addEventListener("click", () => {
      if (confirm("Reset all bookings, blocked dates, and prices back to demo defaults?")) {
        getApp().resetState();
      }
    });
  }

  function init() {
    bindEvents();
  }

  return { init, renderCurrentView, switchView };
})();

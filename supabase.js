/* ==========================================================================
   PRANNY FILMS — Supabase Cloud Backend & Admin Auth Integration
   - Public visitors (`anon` publishable key): read catalog & non-PII calendar
     slots, submit new bookings, register customer profiles.
   - Studio Admin (`authenticated` + `app_metadata.role === 'admin'`): full
     read/write access to bookings, customers, prices, gear & hold dates.
   ========================================================================== */

window.PrannySupabase = (function () {
  const SUPABASE_URL = "https://bykdhvzgytofccylxbuv.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_W-62LrVtF-bBXEZ8nhzP5g_of68l1Ty";
  const SESSION_KEY = "pranny_admin_session_v1";

  let connected = false;

  function getAdminSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const sess = JSON.parse(raw);
      if (!sess?.access_token || !sess?.user) return null;
      if (sess.expires_at && Date.now() > sess.expires_at * 1000) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      if (sess.user?.app_metadata?.role !== "admin") {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      return sess;
    } catch {
      return null;
    }
  }

  function isAdminSignedIn() {
    return Boolean(getAdminSession());
  }

  function headers(extra = {}, useAdminAuth = false) {
    const h = {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
      ...extra
    };
    if (useAdminAuth) {
      const sess = getAdminSession();
      if (sess?.access_token) {
        h.Authorization = `Bearer ${sess.access_token}`;
      }
    }
    return h;
  }

  async function rest(path, options = {}, useAdminAuth = false) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...options,
      headers: headers(options.headers || {}, useAdminAuth)
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Supabase ${res.status}: ${text || res.statusText}`);
    }
    if (res.status === 204) return null;
    const ct = res.headers.get("content-type") || "";
    return ct.includes("application/json") ? res.json() : null;
  }

  async function signInAdmin(email, password) {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.access_token || !data?.user) {
      throw new Error(data?.error_description || data?.msg || "Invalid admin email or password.");
    }

    if (data.user?.app_metadata?.role !== "admin") {
      throw new Error("Access denied. This account does not have Admin privileges.");
    }

    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: data.user
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  async function signOutAdmin() {
    const sess = getAdminSession();
    sessionStorage.removeItem(SESSION_KEY);
    if (!sess?.access_token) return;
    try {
      await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${sess.access_token}`
        }
      });
    } catch {
      // ignore network errors on sign out
    }
  }

  function mapBookingFromDB(r) {
    return {
      id: r.id,
      clientName: r.client_name,
      clientEmail: r.client_email,
      clientPhone: r.client_phone || "",
      company: r.company || "Private Client",
      serviceId: r.service_id,
      serviceName: r.service_name,
      stage: r.stage || "Soundstage A",
      date: r.shoot_date,
      endDate: r.end_date || r.shoot_date,
      timeSlot: r.time_slot || "Full Day (09:00 – 19:00)",
      addons: Array.isArray(r.addons) ? r.addons : [],
      subtotalINR: Number(r.subtotal_inr || 0),
      taxINR: Number(r.tax_inr || 0),
      totalINR: Number(r.total_inr || 0),
      paidINR: Number(r.paid_inr || 0),
      paymentStatus: r.payment_status || "Unpaid",
      paymentMethod: r.payment_method || "Pay at Studio",
      txnId: r.txn_id || "",
      status: r.status || "Confirmed",
      crew: r.crew || "Sunny Kumar Yadav (Director / DP)",
      brief: r.brief || "",
      createdAt: (r.created_at || "").slice(0, 10)
    };
  }

  function mapBookingToDB(b) {
    return {
      id: b.id,
      client_name: b.clientName,
      client_email: b.clientEmail,
      client_phone: b.clientPhone || "",
      company: b.company || "Private Client",
      service_id: b.serviceId || null,
      service_name: b.serviceName,
      stage: b.stage || "Soundstage A",
      shoot_date: b.date,
      end_date: b.endDate || b.date,
      time_slot: b.timeSlot || "Full Day (09:00 – 19:00)",
      addons: Array.isArray(b.addons) ? b.addons : [],
      subtotal_inr: Math.round(Number(b.subtotalINR || 0)),
      tax_inr: 0,
      total_inr: Math.round(Number(b.totalINR || 0)),
      paid_inr: Math.round(Number(b.paidINR || 0)),
      payment_status: b.paymentStatus || "Unpaid",
      payment_method: b.paymentMethod || "Pay at Studio",
      txn_id: b.txnId || "",
      status: b.status || "Confirmed",
      crew: b.crew || "Sunny Kumar Yadav (Director / DP)",
      brief: b.brief || ""
    };
  }

  function updateStatusBadge(isOnline, message) {
    const badge = document.getElementById("supabase-status-badge");
    if (!badge) return;
    badge.textContent = isOnline ? "Supabase Live" : (message || "Offline Mode");
    badge.classList.toggle("st-ok", isOnline);
    badge.classList.toggle("st-warn", !isOnline);
  }

  // Public safe catalog & non-PII calendar sync
  async function syncFromCloud(state) {
    try {
      const [services, equipment, blockedDates, slots] = await Promise.all([
        rest("services?select=*&order=created_at.asc"),
        rest("equipment?select=*&order=created_at.asc"),
        rest("blocked_dates?select=*&order=blocked_date.asc"),
        rest("booking_calendar_slots?select=booking_id,shoot_date,stage,status")
      ]);

      if (Array.isArray(services) && services.length) {
        state.services = services.map((s) => ({
          id: s.id,
          name: s.name,
          category: s.category,
          tagline: s.tagline,
          description: s.description,
          priceINR: Number(s.price_inr),
          duration: s.duration,
          turnaround: s.turnaround,
          deliverables: Array.isArray(s.deliverables) ? s.deliverables : [],
          stage: s.stage,
          featured: Boolean(s.featured),
          active: s.active !== false
        }));
      }

      if (Array.isArray(equipment) && equipment.length) {
        state.equipment = equipment.map((e) => ({
          id: e.id,
          name: e.name,
          category: e.category,
          rateINR: Number(e.rate_inr),
          unit: e.unit,
          status: e.status,
          qty: Number(e.qty || 1),
          specs: e.specs
        }));
      }

      if (Array.isArray(blockedDates)) {
        state.blockedDates = blockedDates.map((d) => ({
          date: d.blocked_date,
          reason: d.reason
        }));
      }

      if (Array.isArray(slots)) {
        state.publicBookedSlots = slots;
      }

      // Admin-only private tables (bookings & customers) — fetched ONLY when verified Admin session exists!
      if (isAdminSignedIn()) {
        await syncAdminData(state);
      }

      connected = true;
      updateStatusBadge(true);
      return true;
    } catch (err) {
      connected = false;
      updateStatusBadge(false, "Local Fallback");
      console.warn("[PrannySupabase] Sync skipped:", err.message);
      return false;
    }
  }

  async function syncAdminData(state) {
    if (!isAdminSignedIn()) return false;
    const [bookings, customers] = await Promise.all([
      rest("bookings?select=*&order=created_at.desc", {}, true),
      rest("customers?select=id,name,email,phone,company,joined_at&order=created_at.desc", {}, true)
    ]);

    if (Array.isArray(bookings)) {
      state.bookings = bookings.map(mapBookingFromDB);
    }

    if (Array.isArray(customers) && customers.length) {
      const localByEmail = new Map(
        (state.customers || []).map((c) => [c.email.toLowerCase(), c])
      );
      state.customers = customers.map((c) => {
        const prev = localByEmail.get(c.email.toLowerCase());
        return {
          name: c.name,
          email: c.email,
          phone: c.phone || "",
          company: c.company || "Private Client",
          joinedAt: c.joined_at || "2026-12-01",
          password: prev?.password || ""
        };
      });
    }
    return true;
  }

  // Uses INSERT for public checkout (`anon`), or PATCH for signed-in Admin updates!
  async function upsertBooking(booking) {
    try {
      const payload = mapBookingToDB(booking);
      if (isAdminSignedIn()) {
        const updated = await rest(`bookings?id=eq.${encodeURIComponent(booking.id)}`, {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(payload)
        }, true);
        if (!Array.isArray(updated) || updated.length === 0) {
          await rest("bookings", {
            method: "POST",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify(payload)
          }, true);
        }
      } else {
        await rest("bookings", {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify(payload)
        }, false);
      }
      connected = true;
      updateStatusBadge(true);
      return true;
    } catch (err) {
      console.warn("[PrannySupabase] Booking sync failed:", err.message);
      return false;
    }
  }

  async function deleteBooking(bookingId) {
    if (!isAdminSignedIn()) return false;
    try {
      await rest(`bookings?id=eq.${encodeURIComponent(bookingId)}`, {
        method: "DELETE"
      }, true);
      return true;
    } catch (err) {
      console.warn("[PrannySupabase] Delete booking failed:", err.message);
      return false;
    }
  }

  async function setBlockedDate(isoDate, reason, shouldBlock) {
    if (!isAdminSignedIn()) return false;
    try {
      if (shouldBlock) {
        await rest("blocked_dates?on_conflict=blocked_date", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ blocked_date: isoDate, reason: reason || "Studio Hold / Maintenance" })
        }, true);
      } else {
        await rest(`blocked_dates?blocked_date=eq.${encodeURIComponent(isoDate)}`, {
          method: "DELETE"
        }, true);
      }
      return true;
    } catch (err) {
      console.warn("[PrannySupabase] Blocked date sync failed:", err.message);
      return false;
    }
  }

  async function updateServicePrice(serviceId, priceINR) {
    if (!isAdminSignedIn()) return false;
    try {
      await rest(`services?id=eq.${encodeURIComponent(serviceId)}`, {
        method: "PATCH",
        body: JSON.stringify({ price_inr: Math.round(Number(priceINR || 0)) })
      }, true);
      return true;
    } catch (err) {
      console.warn("[PrannySupabase] Service price sync failed:", err.message);
      return false;
    }
  }

  async function updateEquipment(eqId, patch) {
    if (!isAdminSignedIn()) return false;
    try {
      const body = {};
      if (patch.status !== undefined) body.status = patch.status;
      if (patch.rateINR !== undefined) body.rate_inr = Math.round(Number(patch.rateINR || 0));
      await rest(`equipment?id=eq.${encodeURIComponent(eqId)}`, {
        method: "PATCH",
        body: JSON.stringify(body)
      }, true);
      return true;
    } catch (err) {
      console.warn("[PrannySupabase] Equipment sync failed:", err.message);
      return false;
    }
  }

  async function upsertCustomer(cust) {
    try {
      await rest("customers", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          name: cust.name,
          email: cust.email.toLowerCase(),
          phone: cust.phone || "",
          company: cust.company || "Private Client",
          joined_at: cust.joinedAt || new Date().toISOString().slice(0, 10)
        })
      }, false);
      return true;
    } catch (err) {
      console.warn("[PrannySupabase] Customer sync failed:", err.message);
      return false;
    }
  }

  return {
    SUPABASE_URL,
    isConnected: () => connected,
    isAdminSignedIn,
    getAdminSession,
    signInAdmin,
    signOutAdmin,
    syncFromCloud,
    syncAdminData,
    upsertBooking,
    deleteBooking,
    setBlockedDate,
    updateServicePrice,
    updateEquipment,
    upsertCustomer
  };
})();

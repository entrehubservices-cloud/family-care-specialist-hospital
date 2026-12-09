/* ════════════════════════════════════════════════════════════════
   Family Care Specialist Hospital & Maternity — Interactive Logic
   ════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const SUPABASE_FUNCTIONS_URL = 'https://yqopeihzudvmodnbeidp.supabase.co/functions/v1';

  function logWebsiteEvent(event_type, extra = {}) {
    try {
      fetch(`${SUPABASE_FUNCTIONS_URL}/log-website-event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          event_type,
          visitor_name: extra.visitor_name || null,
          visitor_phone: extra.visitor_phone || null,
          visitor_email: extra.visitor_email || null,
          metadata: extra.metadata || {},
          page_path: window.location.pathname + window.location.hash
        })
      }).catch(() => {});
    } catch (_) {}
  }

  const HOSPITAL = {
    name: 'Family Care Specialist Hospital & Maternity',
    address: 'No. 54 Bourmediene Road (King Hassan Rd), Narayi High Cost, Kaduna',
    landmark: 'Adjacent to Golden Orange Gate Hotel',
    hours: 'Open 24 Hours, 7 Days',
    phone: '+234 803 256 3124',
    phoneRaw: '+2348032563124',
    lat: 10.46469,
    lng: 7.44547,
    services: [
      'Antenatal Care (ANC) & Maternity Delivery',
      'Specialist Consultation & General Medicine',
      'General & Obstetric Surgery (C-Section)',
      '24/7 Emergency & Trauma Care',
      'Clinical Laboratory & Blood Chemistry',
      'Obstetric & Abdominal Ultrasound Scan',
      'ECG & Cardiovascular Screening',
      'Full Body Health Checkup & Medicals'
    ]
  };

  const TIME_SLOTS = ['08:30 AM', '10:00 AM', '11:30 AM', '01:30 PM', '03:00 PM', '04:30 PM'];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let calYear = today.getFullYear();
  let calMonth = today.getMonth();
  let selectedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  let selectedSlot = TIME_SLOTS[1];
  let lastBooking = null;

  function formatDateNice(date) {
    return date.toLocaleDateString('en-NG', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  // ── 0. Always Start at Top on Refresh + Breathing Brand Splash ──
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  if (window.location.hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  window.scrollTo(0, 0);
  window.addEventListener('load', () => window.scrollTo(0, 0));

  const splash = document.getElementById('brand-splash');
  if (splash) {
    const dismissSplash = () => splash.classList.add('hidden');
    setTimeout(dismissSplash, 1750);
    splash.addEventListener('click', dismissSplash);
  }

  // ── 1. Sticky Nav Scroll-Edge + Active Scroll-Spy + Metrics Count-Up ──
  const siteNav = document.getElementById('site-nav');
  const navLinks = Array.from(document.querySelectorAll('.nav-links .nav-link'));
  const navSections = ['care', 'directions', 'booking'].map(id => document.getElementById(id)).filter(Boolean);

  function handleScroll() {
    if (siteNav) siteNav.classList.toggle('scrolled', window.scrollY > 8);
    const y = window.scrollY + 140;
    let activeId = '';
    navSections.forEach(sec => {
      if (y >= sec.offsetTop) activeId = sec.id;
    });
    navLinks.forEach(link => {
      link.classList.toggle('active', link.getAttribute('href') === `#${activeId}`);
    });
  }
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  const metricsStrip = document.getElementById('metrics-strip');
  if (metricsStrip && 'IntersectionObserver' in window) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        metricsStrip.querySelectorAll('[data-count-to]').forEach(el => {
          const target = Number(el.dataset.countTo);
          const suffix = el.dataset.suffix || '';
          let cur = 0;
          const step = () => {
            cur++;
            el.textContent = `${cur}${suffix}`;
            if (cur < target) setTimeout(step, 55);
          };
          step();
        });
        obs.disconnect();
      });
    }, { threshold: 0.35 });
    obs.observe(metricsStrip);
  }

  // ── 2. Interactive Leaflet Map (Pinpoint on Narayi High Cost, Kaduna) ──
  function initMap() {
    const mapEl = document.getElementById('hospital-map');
    if (!mapEl || typeof L === 'undefined') return;

    const map = L.map('hospital-map', {
      center: [HOSPITAL.lat, HOSPITAL.lng],
      zoom: 15,
      zoomControl: true,
      scrollWheelZoom: false
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    const icon = L.divIcon({
      className: '',
      html: '<div class="apple-pin apple-pin--active">+</div>',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -16]
    });

    L.marker([HOSPITAL.lat, HOSPITAL.lng], { icon })
      .addTo(map)
      .bindPopup(
        `<div style="font-family:-apple-system,sans-serif; min-width:200px;">
          <strong style="font-size:13.5px; color:#001c8e;">${HOSPITAL.name}</strong><br>
          <span style="font-size:12px; color:#6e6e73;">${HOSPITAL.address}</span><br>
          <a href="https://www.google.com/maps/dir/?api=1&destination=${HOSPITAL.lat},${HOSPITAL.lng}" target="_blank" rel="noopener noreferrer"
             style="display:inline-block; margin-top:6px; color:#c8107e; font-weight:650; font-size:12px; text-decoration:none;">
            Open Directions
          </a>
        </div>`
      );
  }

  // ── 3. Interactive Booking Calendar + 2-Step Mobile Flow ──
  function populateServices() {
    const select = document.getElementById('book-service');
    if (!select) return;
    select.innerHTML = '<option value="">Select a service…</option>' +
      HOSPITAL.services.map(s => `<option value="${s}">${s}</option>`).join('');
  }

  function renderCalendar() {
    const monthLabel = document.getElementById('cal-month-label');
    const daysEl = document.getElementById('cal-days');
    if (!monthLabel || !daysEl) return;

    const firstDay = new Date(calYear, calMonth, 1);
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    monthLabel.textContent = firstDay.toLocaleDateString('en-NG', { month: 'long', year: 'numeric' });

    let html = '<div></div>'.repeat(firstDay.getDay());
    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(calYear, calMonth, day);
      const isPast = cellDate < today;
      const isToday = cellDate.getTime() === today.getTime();
      const isSelected = selectedDate && cellDate.getTime() === selectedDate.getTime();
      html += `<button type="button" class="cal-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" data-day="${day}" ${isPast ? 'disabled' : ''} aria-pressed="${isSelected}">${day}</button>`;
    }
    daysEl.innerHTML = html;
  }

  function renderTimeSlots() {
    const el = document.getElementById('time-slots');
    if (!el) return;
    el.innerHTML = TIME_SLOTS.map(slot => `
      <button type="button" class="slot-btn ${slot === selectedSlot ? 'active' : ''}" data-slot="${slot}">${slot}</button>
    `).join('');
  }

  document.getElementById('cal-prev')?.addEventListener('click', () => {
    const prev = new Date(calYear, calMonth - 1, 1);
    if (prev < new Date(today.getFullYear(), today.getMonth(), 1)) return;
    calYear = prev.getFullYear();
    calMonth = prev.getMonth();
    renderCalendar();
  });

  document.getElementById('cal-next')?.addEventListener('click', () => {
    const next = new Date(calYear, calMonth + 1, 1);
    calYear = next.getFullYear();
    calMonth = next.getMonth();
    renderCalendar();
  });

  document.getElementById('cal-days')?.addEventListener('click', e => {
    const btn = e.target.closest('button.cal-day:not(:disabled)');
    if (!btn) return;
    selectedDate = new Date(calYear, calMonth, Number(btn.dataset.day));
    renderCalendar();
    updateBookingSummary();
  });

  document.getElementById('time-slots')?.addEventListener('click', e => {
    const btn = e.target.closest('button.slot-btn');
    if (!btn) return;
    selectedSlot = btn.dataset.slot;
    renderTimeSlots();
    updateBookingSummary();
  });

  const serviceInput = document.getElementById('book-service');
  const nameInput = document.getElementById('book-name');
  const phoneInput = document.getElementById('book-phone');
  const errService = document.getElementById('err-service');
  const errName = document.getElementById('err-name');
  const errPhone = document.getElementById('err-phone');

  function validateService() {
    const ok = Boolean(serviceInput?.value);
    serviceInput?.classList.toggle('invalid', !ok);
    if (errService) errService.textContent = ok ? '' : 'Please select a service.';
    return ok;
  }
  function validateName() {
    const ok = (nameInput?.value || '').trim().length >= 2;
    nameInput?.classList.toggle('invalid', !ok);
    if (errName) errName.textContent = ok ? '' : 'Please enter the patient’s full name.';
    return ok;
  }
  function validatePhone() {
    const d = (phoneInput?.value || '').replace(/\D/g, '');
    const ok = d.length >= 10 && d.length <= 15;
    phoneInput?.classList.toggle('invalid', !ok);
    if (errPhone) errPhone.textContent = ok ? '' : 'Enter a valid phone number (e.g. 0803 256 3124).';
    return ok;
  }

  function updateBookingSummary() {
    const el = document.getElementById('booking-live-summary');
    const service = serviceInput?.value || '';
    if (!el) return;
    if (!confirmedSlot) { el.textContent = 'Select a date and time to review your appointment.'; return; }
    if (!service) {
      el.innerHTML = `Selected slot: <strong>${formatDateNice(confirmedSlot.date)}</strong> at <strong>${confirmedSlot.time}</strong>. Choose a service above.`;
      return;
    }
    el.innerHTML = `<strong>${service}</strong><br>${formatDateNice(confirmedSlot.date)} at <strong>${confirmedSlot.time}</strong>`;
  }

  serviceInput?.addEventListener('change', () => { validateService(); updateBookingSummary(); });
  nameInput?.addEventListener('blur', validateName);
  phoneInput?.addEventListener('blur', validatePhone);


  const bookingCalCol = document.getElementById('booking-cal-col');
  const calendarTrigger = document.getElementById('mobile-pick-date-btn');
  const bookingError = document.getElementById('booking-submit-error');
  let confirmedSlot = null;

  calendarTrigger?.addEventListener('click', () => {
    if (confirmedSlot) {
      selectedDate = new Date(confirmedSlot.date);
      selectedSlot = confirmedSlot.time;
      calYear = selectedDate.getFullYear();
      calMonth = selectedDate.getMonth();
      renderCalendar();
      renderTimeSlots();
    }
    bookingCalCol?.showModal();
    bookingCalCol?.querySelector('.cal-day.selected')?.focus();
  });
  document.getElementById('close-date-picker')?.addEventListener('click', () => bookingCalCol?.close());
  bookingCalCol?.addEventListener('close', () => calendarTrigger?.focus());
  document.getElementById('mobile-confirm-booking-btn')?.addEventListener('click', () => {
    confirmedSlot = { date: new Date(selectedDate), time: selectedSlot };
    document.getElementById('booking-submit-btn').disabled = false;
    calendarTrigger.textContent = 'Change Date & Time';
    updateBookingSummary();
    bookingCalCol?.close();
  });

  document.getElementById('booking-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!validateService() || !validateName() || !validatePhone()) return;
    if (!confirmedSlot) { bookingError.textContent = 'Select a date and time first.'; return; }
    bookingError.textContent = '';
    const chosenDate = confirmedSlot.date;
    const chosenTime = confirmedSlot.time;

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const origText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Confirming…'; }

    const service = serviceInput.value;
    const patientName = nameInput.value.trim();
    const patientPhone = phoneInput.value.trim();
    const sess = getPortalSession();
    const isoDate = `${chosenDate.getFullYear()}-${String(chosenDate.getMonth() + 1).padStart(2, '0')}-${String(chosenDate.getDate()).padStart(2, '0')}`;
    const hmoEl = document.getElementById('booking-hmo');
    const notesEl = document.getElementById('booking-notes');

    let ref;
    try {
      const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/submit-booking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_name: patientName,
          phone: patientPhone,
          email: sess?.email || null,
          service_requested: service,
          preferred_date: isoDate,
          preferred_time: chosenTime,
          hmo_provider: hmoEl?.value || 'Self-Pay',
          notes: notesEl?.value?.trim() || null
        })
      });
      if (!res.ok) throw new Error('Booking request failed');
      const payload = await res.json();
      ref = payload?.booking?.booking_ref;
      if (!ref) throw new Error('No booking reference received');
    } catch (err) {
      if (window.Sentry && typeof window.Sentry.captureException === 'function') {
        window.Sentry.captureException(err);
      }
      bookingError.textContent = 'We could not confirm the appointment. Try again or call the hospital.';
      return;
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origText; }
    }

    lastBooking = {
      ref,
      patient: patientName,
      phone: patientPhone,
      service,
      date: new Date(chosenDate),
      slot: chosenTime
    };

    document.getElementById('confirm-ref').textContent = ref;
    document.getElementById('confirm-details').innerHTML = `
      <strong id="confirm-patient-name"></strong> (<span id="confirm-patient-phone"></span>)<br>
      <strong>${HOSPITAL.name}</strong> · ${service}<br>
      <span class="tnum">${formatDateNice(lastBooking.date)} at ${lastBooking.slot}</span><br>
      Address: ${HOSPITAL.address}
    `;
    document.getElementById('confirm-patient-name').textContent = lastBooking.patient;
    document.getElementById('confirm-patient-phone').textContent = lastBooking.phone;
    document.getElementById('booking-form-container').style.display = 'none';
    document.getElementById('booking-confirm').classList.add('visible');
    savePortalAppointment(lastBooking);
  });

  document.getElementById('book-another-btn')?.addEventListener('click', () => {
    document.getElementById('booking-confirm').classList.remove('visible');
    document.getElementById('booking-form-container').style.display = '';
    confirmedSlot = null;
    calendarTrigger.textContent = 'Select Date & Time';
    document.getElementById('booking-submit-btn').disabled = true;
    updateBookingSummary();
  });

  document.getElementById('download-ics-btn')?.addEventListener('click', () => {
    if (!lastBooking) return;
    const d = lastBooking.date;
    const [timePart, ampm] = lastBooking.slot.split(' ');
    let [hh, mm] = timePart.split(':').map(Number);
    if (ampm === 'PM' && hh !== 12) hh += 12;
    if (ampm === 'AM' && hh === 12) hh = 0;

    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm);
    const end = new Date(start.getTime() + 45 * 60000);
    const fmt = dt => dt.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Family Care Specialist Hospital//Booking//EN',
      'BEGIN:VEVENT',
      `UID:${lastBooking.ref}@familycarekaduna.ng`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${lastBooking.service} — ${HOSPITAL.name}`,
      `LOCATION:${HOSPITAL.address}`,
      `DESCRIPTION:Ref ${lastBooking.ref} | Patient: ${lastBooking.patient} | Phone: ${HOSPITAL.phone}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `FamilyCare-Appointment-${lastBooking.ref}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  // ── 4. Emergency Dispatch Sheet ──
  const scrim = document.getElementById('emergency-scrim');
  const closeBtn = document.getElementById('close-emergency-btn');
  let emergencyTrigger;
  function openEmergency(event) {
    if (!scrim) return;
    emergencyTrigger = event?.currentTarget;
    scrim.inert = false;
    scrim.querySelector('.emergency-callback').open = false;
    scrim.querySelector('.sheet-body').scrollTop = 0;
    scrim.classList.add('open');
    scrim.setAttribute('aria-hidden', 'false');
    closeBtn?.focus();
    emergencyOpenId = crypto.randomUUID();
    logWebsiteEvent('emergency_desk_opened', { metadata: { emergency_open_id: emergencyOpenId } });
  }
  function closeEmergency() {
    if (!scrim) return;
    scrim.classList.remove('open');
    scrim.inert = true;
    scrim.setAttribute('aria-hidden', 'true');
    emergencyTrigger?.focus();
  }
  document.querySelectorAll('[data-open-emergency]').forEach(btn => btn.addEventListener('click', openEmergency));

  let emergencyOpenId;
  const callbackForm = document.getElementById('emergency-callback-form');
  scrim?.querySelectorAll('a[href^="tel:"]').forEach((link) => {
    link.addEventListener('click', () => logWebsiteEvent('emergency_call_clicked', {
      metadata: { emergency_open_id: emergencyOpenId },
    }));
  });

  callbackForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button');
    const status = form.querySelector('[data-callback-status]');
    const phone = form.elements.phone.value.trim().replace(/[ ()-]/g, '');
    if (!/^\+?\d{10,15}$/.test(phone) || !form.elements.consent.checked) {
      status.textContent = 'Enter a valid callback number and confirm that we may contact you.';
      return;
    }

    const requestId = form.dataset.requestId ||= crypto.randomUUID();
    button.disabled = true;
    status.textContent = 'Submitting callback request…';
    try {
      const res = await fetch('https://yqopeihzudvmodnbeidp.supabase.co/rest/v1/rpc/hms_emergency_callback', {
        method: 'POST',
        headers: { apikey: 'sb_publishable_Sre29zfGrgCn3o-hLtJQTw_zNV-zpmp', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: requestId, callback_name: null,
          callback_phone: phone, consent: true, emergency_open_id: emergencyOpenId || null,
        }),
      });
      if (!res.ok) throw new Error('Callback request failed');
      form.reset();
      delete form.dataset.requestId;
      status.textContent = 'Callback requested. If you need immediate help, call the emergency desk above.';
    } catch {
      status.textContent = 'We could not confirm the callback request. Please call the emergency desk if you need help.';
    } finally {
      button.disabled = false;
    }
  });
  callbackForm?.addEventListener('input', () => { delete callbackForm.dataset.requestId; });
  closeBtn?.addEventListener('click', closeEmergency);
  scrim?.addEventListener('click', e => { if (e.target === scrim) closeEmergency(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && scrim?.classList.contains('open')) closeEmergency(); });

  // ── 5. Privacy-First Login / Sign Up / Forgot Password ──
  const PORTAL_ACCOUNTS_KEY = 'fc_patient_portal_accounts_v3';
  const PORTAL_SESSION_KEY = 'fc_patient_portal_session_v3';
  try {
    localStorage.removeItem('fc_patient_portal_accounts_v2');
    localStorage.removeItem('fc_patient_portal_accounts_v1');
    sessionStorage.removeItem('fc_patient_portal_session_v2');
    sessionStorage.removeItem('fc_patient_portal_session_v1');
  } catch (_) {}
  const portalScrim = document.getElementById('portal-scrim');
  const portalBody = document.getElementById('portal-body');
  const openPortalBtn = document.getElementById('open-portal-btn');
  const closePortalBtn = document.getElementById('close-portal-btn');
  let portalAuthTab = 'signin';

  function loadPortalAccounts() { try { return JSON.parse(localStorage.getItem(PORTAL_ACCOUNTS_KEY) || '[]'); } catch (_) { return []; } }
  function savePortalAccounts(list) { try { localStorage.setItem(PORTAL_ACCOUNTS_KEY, JSON.stringify(list)); } catch (_) {} }
  function getPortalSession() { try { return JSON.parse(sessionStorage.getItem(PORTAL_SESSION_KEY) || 'null'); } catch (_) { return null; } }
  function setPortalSession(acc) {
    try {
      if (acc) sessionStorage.setItem(PORTAL_SESSION_KEY, JSON.stringify(acc));
      else sessionStorage.removeItem(PORTAL_SESSION_KEY);
    } catch (_) {}
    if (openPortalBtn) openPortalBtn.textContent = acc ? `My Account (${acc.name.split(' ')[0]})` : 'Login / Sign Up';
  }

  function savePortalAppointment(booking) {
    const accounts = loadPortalAccounts();
    const sess = getPortalSession();
    const cleanPhone = (booking.phone || '').replace(/\D/g, '');
    const target = accounts.find(a =>
      (sess && a.id === sess.id) || (cleanPhone && (a.phone || '').replace(/\D/g, '') === cleanPhone)
    );
    if (!target) return;
    target.appointments = target.appointments || [];
    target.appointments.unshift({
      ref: booking.ref,
      service: booking.service,
      date: formatDateNice(booking.date),
      slot: booking.slot
    });
    savePortalAccounts(accounts);
    if (sess && sess.id === target.id) setPortalSession(target);
  }

  function renderPortal() {
    if (!portalBody) return;
    const sess = getPortalSession();
    const portalTitle = document.getElementById('portal-title');

    if (sess) {
      const fresh = loadPortalAccounts().find(a => a.id === sess.id) || sess;
      const appts = fresh.appointments || [];
      if (portalTitle) portalTitle.textContent = `Welcome, ${fresh.name.split(' ')[0]}`;

      portalBody.innerHTML = `
        <div class="portal-card">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
            <div>
              <strong style="font-size:16px; color:var(--text);">${fresh.name}</strong>
              <div style="font-size:12.5px; color:var(--text-2);" class="tnum">${fresh.phone}${fresh.email ? ` · ${fresh.email}` : ''}</div>
            </div>
            <span class="tag ${fresh.finalized ? 'tag--live' : 'tag--magenta'}">${fresh.finalized ? 'Verified Patient' : 'Pending Hospital Finalization'}</span>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px; font-size:12.5px;" class="tnum">
            <span class="tag tag--accent">Ref: ${fresh.id}</span>
          </div>
          ${!fresh.finalized ? `
            <p style="font-size:12.5px; color:var(--text-2); margin-top:4px; line-height:1.5;">
              Present your pre-registration reference (<strong class="tnum">${fresh.id}</strong>) at the Front Desk on your next visit to finalize your official hospital Patient ID.
            </p>
          ` : ''}
        </div>

        <div class="portal-card">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <strong style="font-size:14px;">Upcoming Appointments</strong>
            <button type="button" class="btn btn-primary btn-sm" id="portal-book-now">Book Visit</button>
          </div>
          ${appts.length ? appts.slice(0, 4).map(a => `
            <div style="padding-top:8px; margin-top:4px; border-top:1px solid var(--hairline); display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; font-size:13px;">
              <div>
                <strong>${a.service}</strong>
                <div style="font-size:12px; color:var(--text-2);" class="tnum">${a.date} at ${a.slot} · Ref ${a.ref}</div>
              </div>
              <a href="https://www.google.com/maps/dir/?api=1&destination=${HOSPITAL.lat},${HOSPITAL.lng}" target="_blank" rel="noopener noreferrer" class="btn btn-directions btn-sm">Directions</a>
            </div>
          `).join('') : '<div style="font-size:13px; color:var(--text-3);">No upcoming appointments scheduled yet.</div>'}
        </div>

        <div class="portal-card">
          <strong style="font-size:14px;">Hospital Contact</strong>
          <div style="font-size:13px; color:var(--text-2);">${HOSPITAL.address}</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px;">
            <a href="https://www.google.com/maps/dir/?api=1&destination=${HOSPITAL.lat},${HOSPITAL.lng}" target="_blank" rel="noopener noreferrer" class="btn btn-directions btn-sm">Directions</a>
            <a href="tel:${HOSPITAL.phoneRaw}" class="btn btn-subtle btn-sm tnum">Call ${HOSPITAL.phone}</a>
            <button type="button" class="btn btn-subtle btn-sm" id="portal-signout-btn" style="margin-left:auto;">Sign Out</button>
          </div>
        </div>
      `;

      document.getElementById('portal-book-now')?.addEventListener('click', () => {
        closePortal();
        if (nameInput) nameInput.value = fresh.name;
        if (phoneInput) phoneInput.value = fresh.phone;
        document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' });
      });
      document.getElementById('portal-signout-btn')?.addEventListener('click', () => {
        setPortalSession(null);
        renderPortal();
      });
      return;
    }

    if (portalTitle) {
      portalTitle.textContent = portalAuthTab === 'register'
        ? 'Create Your Account'
        : (portalAuthTab === 'forgot' ? 'Reset Your Password' : 'Login to Your Account');
    }

    if (portalAuthTab === 'forgot') {
      portalBody.innerHTML = `
        <form id="portal-forgot-form" class="form-stack">
          <div>
            <label class="field-label" for="pf-identifier">Registered Phone Number or Email</label>
            <input id="pf-identifier" class="input" required placeholder="e.g. 0803 000 0000 or name@email.com">
          </div>
          <div>
            <label class="field-label" for="pf-new-pin">New Password / PIN (min. 4 characters)</label>
            <input id="pf-new-pin" type="password" minlength="4" class="input" required placeholder="Enter new password or PIN">
          </div>
          <div class="field-error" id="pf-err" aria-live="polite"></div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Reset Password</button>
        </form>
        <div style="text-align:center; font-size:13px; color:var(--text-2); margin-top:4px;">
          Remembered your password? <button type="button" data-ptab="signin" style="background:none; border:none; color:var(--accent-link); font-weight:650; cursor:pointer;">Back to Login</button>
        </div>
      `;
    } else if (portalAuthTab === 'register') {
      portalBody.innerHTML = `
        <form id="portal-register-form" class="form-stack">
          <div class="portal-grid-2">
            <div><label class="field-label" for="pr-name">Full Name</label><input id="pr-name" class="input" required placeholder="Full legal name"></div>
            <div><label class="field-label" for="pr-dob">Date of Birth</label><input id="pr-dob" type="date" class="input tnum" required></div>
          </div>
          <div class="portal-grid-2">
            <div><label class="field-label" for="pr-phone">Phone Number</label><input id="pr-phone" type="tel" class="input tnum" required placeholder="0803 000 0000"></div>
            <div><label class="field-label" for="pr-email">Email Address</label><input id="pr-email" type="email" class="input" required placeholder="name@email.com"></div>
          </div>
          <div><label class="field-label" for="pr-address">Residential Address</label><input id="pr-address" class="input" required placeholder="House No., Street, Area, Kaduna"></div>
          <div><label class="field-label" for="pr-pin">Create Password / PIN</label><input id="pr-pin" type="password" minlength="4" class="input" required placeholder="Min. 4 characters"></div>
          <div class="field-error" id="pr-err" aria-live="polite"></div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Create Account</button>
        </form>
        <div style="text-align:center; font-size:13px; color:var(--text-2); margin-top:4px;">
          Already have an account? <button type="button" data-ptab="signin" style="background:none; border:none; color:var(--accent-link); font-weight:650; cursor:pointer;">Login</button>
        </div>
      `;
    } else {
      portalBody.innerHTML = `
        <form id="portal-signin-form" class="form-stack">
          <div><label class="field-label" for="ps-identifier">Phone Number or Email Address</label><input id="ps-identifier" class="input" required placeholder="e.g. 0803 000 0000 or name@email.com"></div>
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <label class="field-label" for="ps-pin" style="margin-bottom:0;">Password / PIN</label>
              <button type="button" data-ptab="forgot" style="background:none; border:none; font-size:12px; font-weight:600; color:var(--accent-link); cursor:pointer;">Forgot Password?</button>
            </div>
            <input id="ps-pin" type="password" class="input" required placeholder="Enter your password or PIN">
          </div>
          <div class="field-error" id="ps-err" aria-live="polite"></div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Login</button>
        </form>
        <div style="text-align:center; font-size:13px; color:var(--text-2); margin-top:6px;">
          New patient? <button type="button" data-ptab="register" style="background:none; border:none; color:var(--accent-link); font-weight:650; cursor:pointer;">Create an account</button>
        </div>
      `;
    }

    portalBody.querySelectorAll('[data-ptab]').forEach(btn => {
      btn.addEventListener('click', () => { portalAuthTab = btn.dataset.ptab; renderPortal(); });
    });

    document.getElementById('portal-forgot-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const rawId = document.getElementById('pf-identifier').value.trim().toLowerCase();
      const cleanDigits = rawId.replace(/\D/g, '');
      const newPin = document.getElementById('pf-new-pin').value.trim();
      const accounts = loadPortalAccounts();
      const match = accounts.find(a =>
        (cleanDigits.length >= 7 && (a.phone || '').replace(/\D/g, '') === cleanDigits) ||
        (a.email && a.email.toLowerCase() === rawId)
      );
      if (!match) {
        document.getElementById('pf-err').textContent = 'No account found with that phone number or email address.';
        return;
      }
      match.pin = newPin;
      savePortalAccounts(accounts);
      portalAuthTab = 'signin';
      renderPortal();
      const errEl = document.getElementById('ps-err');
      if (errEl) { errEl.style.color = '#1b7a33'; errEl.textContent = 'Password updated successfully. You can now login.'; }
    });

    document.getElementById('portal-signin-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const rawId = document.getElementById('ps-identifier').value.trim().toLowerCase();
      const cleanDigits = rawId.replace(/\D/g, '');
      const pin = document.getElementById('ps-pin').value.trim();
      const match = loadPortalAccounts().find(a =>
        ((cleanDigits.length >= 7 && (a.phone || '').replace(/\D/g, '') === cleanDigits) ||
        (a.email && a.email.toLowerCase() === rawId)) && a.pin === pin
      );
      if (!match) {
        document.getElementById('ps-err').textContent = 'Account not found or password incorrect.';
        return;
      }
      setPortalSession(match);
      logWebsiteEvent('patient_login', {
        visitor_name: match.name,
        visitor_phone: match.phone,
        visitor_email: match.email,
        metadata: { pre_reg_id: match.id }
      });
      renderPortal();
    });

    document.getElementById('portal-register-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const name = document.getElementById('pr-name').value.trim();
      const dob = document.getElementById('pr-dob').value;
      const phone = document.getElementById('pr-phone').value.trim();
      const email = document.getElementById('pr-email').value.trim();
      const address = document.getElementById('pr-address').value.trim();
      const pin = document.getElementById('pr-pin').value.trim();
      const accounts = loadPortalAccounts();
      const cleanPhone = phone.replace(/\D/g, '');
      if (accounts.some(a => (a.phone || '').replace(/\D/g, '') === cleanPhone || (a.email && a.email.toLowerCase() === email.toLowerCase()))) {
        document.getElementById('pr-err').textContent = 'An account with this phone number or email already exists. Please login.';
        return;
      }
      const acc = {
        id: `FC-PRE-${String(1000 + Math.floor(Math.random() * 9000))}`,
        name, dob, phone, email, address, pin,
        finalized: false,
        appointments: []
      };
      accounts.unshift(acc);
      savePortalAccounts(accounts);
      setPortalSession(acc);
      logWebsiteEvent('patient_signup', {
        visitor_name: acc.name,
        visitor_phone: acc.phone,
        visitor_email: acc.email,
        metadata: { pre_reg_id: acc.id, dob: acc.dob, address: acc.address }
      });
      renderPortal();
    });
  }


  const familyRequestForm = document.getElementById('portal-family-form');
  const familyReference = document.getElementById('portal-family-reference');
  familyRequestForm.elements.request_type.addEventListener('change', () => {
    const needsId = familyRequestForm.elements.request_type.value !== 'new';
    familyReference.hidden = !needsId;
    familyRequestForm.elements.family_reference.required = needsId;
  });
  familyRequestForm.addEventListener('input', () => { delete familyRequestForm.dataset.requestId; });
  familyRequestForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fields = new FormData(familyRequestForm);
    const status = document.getElementById('portal-family-status');
    const button = familyRequestForm.querySelector('button');
    const phone = fields.get('contact_phone').trim().replace(/[ ()-]/g, '');
    const familyId = fields.get('family_reference').trim().toUpperCase();
    const type = fields.get('request_type');
    if (!/^\+?\d{10,15}$/.test(phone) || (type !== 'new' && !/^FCF-[0-9A-F]{32}$/.test(familyId))) {
      status.textContent = 'Enter a valid callback number and Family ID where required.';
      return;
    }
    button.disabled = true;
    status.textContent = 'Submitting request…';
    try {
      const response = await fetch('https://yqopeihzudvmodnbeidp.supabase.co/rest/v1/rpc/hms_family_request', {
        method: 'POST',
        headers: { apikey: 'sb_publishable_Sre29zfGrgCn3o-hLtJQTw_zNV-zpmp', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: familyRequestForm.dataset.requestId ||= crypto.randomUUID(), family_reference: familyId || null,
          contact_name: fields.get('contact_name').trim(), contact_phone: phone, request_type: type,
          consent: familyRequestForm.elements.consent.checked,
        }),
      });
      if (!response.ok) throw new Error('Family request failed');
      familyRequestForm.reset();
      delete familyRequestForm.dataset.requestId;
      familyReference.hidden = true;
      familyRequestForm.elements.family_reference.required = false;
      status.textContent = 'Request submitted. Front Desk will contact you to verify the details.';
    } catch {
      status.textContent = 'We could not confirm your request. Please try again or call Front Desk.';
    } finally { button.disabled = false; }
  });

  function openPortal() { if (!portalScrim) return; renderPortal(); portalScrim.classList.add('open'); portalScrim.setAttribute('aria-hidden', 'false'); closePortalBtn?.focus(); }
  function closePortal() { if (!portalScrim) return; portalScrim.classList.remove('open'); portalScrim.setAttribute('aria-hidden', 'true'); }
  openPortalBtn?.addEventListener('click', openPortal);
  closePortalBtn?.addEventListener('click', closePortal);
  portalScrim?.addEventListener('click', e => { if (e.target === portalScrim) closePortal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && portalScrim?.classList.contains('open')) closePortal(); });

  // ── 6. Mobile Side Drawer Navigation ──
  const drawerScrim = document.getElementById('drawer-scrim');
  const openDrawerBtn = document.getElementById('open-drawer-btn');
  const closeDrawerBtn = document.getElementById('close-drawer-btn');
  function openDrawer() { if (!drawerScrim) return; drawerScrim.classList.add('open'); drawerScrim.setAttribute('aria-hidden', 'false'); openDrawerBtn?.setAttribute('aria-expanded', 'true'); }
  function closeDrawer() { if (!drawerScrim) return; drawerScrim.classList.remove('open'); drawerScrim.setAttribute('aria-hidden', 'true'); openDrawerBtn?.setAttribute('aria-expanded', 'false'); }
  openDrawerBtn?.addEventListener('click', openDrawer);
  closeDrawerBtn?.addEventListener('click', closeDrawer);
  drawerScrim?.addEventListener('click', e => { if (e.target === drawerScrim) closeDrawer(); });
  document.querySelectorAll('.drawer-link').forEach(link => link.addEventListener('click', closeDrawer));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawerScrim?.classList.contains('open')) closeDrawer(); });

  setPortalSession(getPortalSession());

  // ── Boot ──
  populateServices();
  renderCalendar();
  renderTimeSlots();
  updateBookingSummary();
  initMap();
})();

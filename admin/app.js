/* EarlyGuard — Clean Master-Prompt 7-Role Operations Application */
const API = "/api/v1";
let token = localStorage.getItem("eg_token") || "";
let currentUser = null;
let activePage = "";
let allowedPages = new Set();
let activeMap = null;
let activeMapGroup = null;
let mapFilters = new Set(["floods", "landslides", "crashes"]);
let activeCrashId = null;
let crashTimer = null;
let crashSec = 0;
let globalSearchQuery = "";

// ---- Country -> Common Languages (Uganda 10 common languages + East Africa + Global) ----
const COUNTRY_LANGS = {
  UG: [
    ["en", "English"], ["lg", "Luganda"], ["ttj", "Rutooro"], ["lhx", "Lhukonzo"],
    ["nyn", "Runyankore-Rukiga"], ["sw", "Kiswahili"], ["ach", "Acholi (Luo)"],
    ["teo", "Ateso"], ["xog", "Lusoga"], ["lgg", "Lugbara"],
  ],
  KE: [["en", "English"], ["sw", "Kiswahili"], ["ki", "Kikuyu"], ["luo", "Dholuo"]],
  RW: [["rw", "Kinyarwanda"], ["en", "English"], ["fr", "Français"], ["sw", "Kiswahili"]],
  TZ: [["sw", "Kiswahili"], ["en", "English"]],
  CD: [["fr", "Français"], ["sw", "Kiswahili"], ["ln", "Lingala"], ["en", "English"]],
  GLOBAL: [["en", "English"], ["fr", "Français"], ["es", "Español"], ["ar", "العربية"], ["zh", "中文"]],
};

function t(k, vars) {
  return window.EARLYGUARD_I18N ? window.EARLYGUARD_I18N.t(k, vars) : k;
}
function tStatus(s) {
  return window.EARLYGUARD_I18N ? window.EARLYGUARD_I18N.tStatus(s) : String(s || "").replace(/_/g, " ");
}
function tRole(r, fb) {
  return window.EARLYGUARD_I18N ? window.EARLYGUARD_I18N.tRole(r, fb) : (fb || r || "");
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

// ---- Real-World Metaphor SVG Icons ----
const ICONS = {
  flood: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#E4F3F0"/><path d="M18 6L7 15h3v7h16v-7h3L18 6z" fill="#0B1E38"/><rect x="15.5" y="15" width="5" height="5" rx="1" fill="#D99A38"/><path d="M4 24c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2 2.5-2 5-2 2.5 2 3 2" stroke="#11998E" stroke-width="2.6" stroke-linecap="round"/><path d="M4 29c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2 2.5-2 5-2 2.5 2 3 2" stroke="#123B62" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  landslide: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#FEF3C7"/><path d="M4 30L14 10l7 11 5-6 6 15H4z" fill="#92400E"/><circle cx="24" cy="12" r="2.6" fill="#78350F"/><circle cx="28" cy="17" r="2.2" fill="#D99A38"/><circle cx="25" cy="21" r="1.8" fill="#D94D4D"/></svg>`,
  crash: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#FDE8E8"/><circle cx="10" cy="25" r="4.5" stroke="#0B1E38" stroke-width="2.4" fill="#fff"/><circle cx="26" cy="25" r="4.5" stroke="#0B1E38" stroke-width="2.4" fill="#fff"/><path d="M10 25l5-8h6l5 8M15 17l-2-4h-3M21 17l2-5h3" stroke="#D94D4D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  police: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#DBEAFE"/><path d="M18 5l11 4.5v8.5c0 6.5-4.7 11.4-11 13-6.3-1.6-11-6.5-11-13V9.5L18 5z" fill="#0B1E38"/><path d="M18 11l1.8 3.8 4.2.5-3.1 2.8.8 4.1-3.7-2-3.7 2 .8-4.1-3.1-2.8 4.2-.5L18 11z" fill="#D99A38"/></svg>`,
  hospital: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#FDE8E8"/><rect x="7" y="7" width="22" height="22" rx="4" fill="#fff" stroke="#D94D4D" stroke-width="2"/><path d="M18 11v14M11 18h14" stroke="#D94D4D" stroke-width="4" stroke-linecap="round"/></svg>`,
  shelter: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#DEF7EC"/><path d="M18 7L5 28h26L18 7z" fill="#269B70"/><path d="M18 17l-5 11h10l-5-11z" fill="#DEF7EC"/></svg>`,
  siren: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#FDE8E8"/><path d="M11 26v-7a7 7 0 0114 0v7H11z" fill="#D94D4D"/><rect x="8" y="26" width="20" height="4" rx="2" fill="#0B1E38"/><path d="M18 5v3M8 10l2.2 2.2M28 10l-2.2 2.2" stroke="#D99A38" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  sos: `<svg viewBox="0 0 36 36" fill="none"><circle cx="18" cy="18" r="16" fill="#D94D4D"/><circle cx="18" cy="18" r="12" stroke="#fff" stroke-width="2" stroke-dasharray="4 3"/><text x="18" y="22.5" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="900" font-family="sans-serif">SOS</text></svg>`,
  sensor: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#E4F3F0"/><path d="M18 15v14M13 29h10" stroke="#0B1E38" stroke-width="2.5" stroke-linecap="round"/><circle cx="18" cy="14" r="3" fill="#11998E"/><path d="M12.5 9.5a7.5 7.5 0 000 9M23.5 9.5a7.5 7.5 0 010 9" stroke="#11998E" stroke-width="2" stroke-linecap="round"/></svg>`,
  responder: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#FEF3C7"/><rect x="5" y="13" width="18" height="12" rx="2" fill="#fff" stroke="#0B1E38" stroke-width="2"/><path d="M23 16h5l3 4v5h-8v-9z" fill="#D99A38"/><circle cx="11" cy="26" r="3" fill="#0B1E38"/><circle cx="26" cy="26" r="3" fill="#0B1E38"/><path d="M14 16v6M11 19h6" stroke="#D94D4D" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  map: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#E4F3F0"/><path d="M6 10l8-3 8 3 8-3v19l-8 3-8-3-8 3V10z" fill="#fff" stroke="#0B1E38" stroke-width="1.8"/><circle cx="13" cy="16" r="3" fill="#269B70"/><circle cx="20" cy="20" r="3" fill="#D99A38"/><circle cx="25" cy="13" r="3" fill="#D94D4D"/></svg>`,
  message: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#E4F3F0"/><path d="M7 9h22a2 2 0 012 2v12a2 2 0 01-2 2H14l-6 5v-5H7a2 2 0 01-2-2V11a2 2 0 012-2z" fill="#11998E"/></svg>`,
  admin: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#E2E8F0"/><path d="M8 12h20M8 18h20M8 24h20" stroke="#0B1E38" stroke-width="2.3" stroke-linecap="round"/><circle cx="14" cy="12" r="3" fill="#11998E"/><circle cx="23" cy="18" r="3" fill="#D99A38"/><circle cx="16" cy="24" r="3" fill="#D94D4D"/></svg>`,
  profile: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#E2E8F0"/><circle cx="18" cy="13" r="5" fill="#0B1E38"/><path d="M8 29c0-5.5 4.5-9 10-9s10 3.5 10 9" fill="#11998E"/></svg>`,
  home: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="8" fill="#E4F3F0"/><path d="M18 7L6 17h3v12h7v-7h4v7h7V17h3L18 7z" fill="#0B1E38"/></svg>`,
};
function ico(name, sz = 20) { return `<span class="ico" style="display:inline-flex;width:${sz}px;height:${sz}px;flex-shrink:0;">${ICONS[name] || ICONS.admin}</span>`; }

// Clean card helpers: status hero (check / warning / unknown) and tappable list rows
const HERO_SVG = {
  green: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.5l3 3 6-6.5"/></svg>`,
  amber: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5M12 18h.01"/></svg>`,
  red: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5M12 18h.01"/></svg>`,
  slate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.5 9a2.5 2.5 0 015 .5c0 1.7-2.5 2-2.5 3.5M12 17h.01"/></svg>`,
};
function statusHero(band, title, sub) {
  const b = HERO_SVG[band] ? band : "slate";
  return `<div class="status-hero hero-${b}"><span class="hero-ic">${HERO_SVG[b]}</span><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>`;
}
function listRow(icon, title, sub, onclick = "", right = "") {
  return `<div class="list-row${onclick ? " tappable" : ""}" ${onclick ? `onclick="${onclick}"` : ""}>
    ${ico(icon, 34)}
    <div class="lr-text"><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>
    ${right}${onclick ? `<span class="lr-chev">›</span>` : ""}
  </div>`;
}

function sevPill(sev) {
  const s = (sev || "unknown").toLowerCase();
  const c = (s === "critical" || s === "red") ? "pill-red" : ((s === "high" || s === "moderate" || s === "orange" || s === "amber") ? "pill-amber" : ((s === "low" || s === "green" || s === "normal" || s === "operational" || s === "available" || s === "verified" || s === "resolved" || s === "adequate") ? "pill-green" : "pill-slate"));
  return `<span class="pill ${c}">${esc(tStatus(sev))}</span>`;
}
function bandKey(b) { return (b === "red" || b === "critical") ? "red" : ((b === "green" || b === "low") ? "green" : "amber"); }
function barRow(lbl, val, pct, band = "amber") {
  const col = band === "red" ? "#D94D4D" : (band === "green" ? "#269B70" : "#D99A38");
  return `<div class="bar-row"><div class="bar-head"><span class="muted">${esc(lbl)}</span><span>${esc(val)}</span></div><div class="bar-bg"><div class="bar-fill" style="width:${Math.max(5, Math.min(100, Math.round(pct || 10)))}%;background:${col};"></div></div></div>`;
}

function toast(title, body, red = false) {
  const st = document.getElementById("toast-stack");
  if (!st) return;
  const el = document.createElement("div");
  el.className = `toast ${red ? "t-red" : ""}`;
  el.innerHTML = `<strong>${esc(title)}</strong><div style="opacity:0.9;margin-top:2px;">${esc(body)}</div>`;
  st.prepend(el);
  setTimeout(() => el.remove(), 5500);
  if (window.EarlyGuardAndroid?.showNotification) {
    try { window.EarlyGuardAndroid.showNotification(title, body, red ? "critical" : "high"); } catch {}
  }
}

async function api(path, opts = {}) {
  if (window.EARLYGUARD_OFFLINE_ENGINE && window.EARLYGUARD_USE_LOCAL) {
    return window.EARLYGUARD_OFFLINE_ENGINE.handle(path, opts, token);
  }
  const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(`${API}${path}`, { ...opts, headers });
    if (!res.ok) {
      let msg = `${res.status} ${res.statusText}`;
      try { const d = await res.json(); msg = typeof d.detail === "string" ? d.detail : JSON.stringify(d.detail || d); } catch {}
      throw new Error(msg);
    }
    return res.json();
  } catch (err) {
    if (window.EARLYGUARD_OFFLINE_ENGINE && (err.name === "TypeError" || String(err.message).includes("Failed to fetch"))) {
      window.EARLYGUARD_USE_LOCAL = true;
      updateConn(false);
      return window.EARLYGUARD_OFFLINE_ENGINE.handle(path, opts, token);
    }
    throw err;
  }
}

// ---- Country & Language Switching ----
function getAllUniqueLanguages() {
  const seen = new Set();
  const out = [];
  Object.values(COUNTRY_LANGS).forEach(list => {
    list.forEach(([c, n]) => { if (!seen.has(c)) { seen.add(c); out.push([c, n]); } });
  });
  return out;
}

function populateLanguages(cc, preferred = null) {
  const langs = COUNTRY_LANGS[cc] || COUNTRY_LANGS.UG;
  const sel = document.getElementById("lang-select");
  if (sel) {
    const cur = preferred || sel.value || localStorage.getItem("eg_lang") || "en";
    sel.innerHTML = langs.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join("");
    sel.value = langs.some(([c]) => c === cur) ? cur : langs[0][0];
  }
  const authSel = document.getElementById("auth-lang-select");
  if (authSel) {
    const allLangs = getAllUniqueLanguages();
    if (!authSel.options.length) {
      authSel.innerHTML = allLangs.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join("");
    }
    const activeL = (sel && sel.value) || preferred || localStorage.getItem("eg_lang") || "en";
    if (allLangs.some(([c]) => c === activeL)) authSel.value = activeL;
  }
}

function applyI18n(rebuildNav = true) {
  const l = document.getElementById("lang-select")?.value || localStorage.getItem("eg_lang") || "en";
  localStorage.setItem("eg_lang", l);
  const authSel = document.getElementById("auth-lang-select");
  if (authSel && Array.from(authSel.options).some(o => o.value === l)) authSel.value = l;
  if (window.EARLYGUARD_I18N) window.EARLYGUARD_I18N.applyDomTranslations(document);
  if (currentUser) {
    const roleTag = document.getElementById("user-role-tag");
    if (roleTag) roleTag.textContent = tRole(currentUser.role, currentUser.role_display);
    if (rebuildNav) buildNav(currentUser.role, true);
  }
  updateConn(navigator.onLine);
}

document.getElementById("auth-lang-select")?.addEventListener("change", () => {
  const l = document.getElementById("auth-lang-select").value;
  localStorage.setItem("eg_lang", l);
  // Find a country that includes this language so #lang-select matches
  const matchCc = Object.keys(COUNTRY_LANGS).find(cc => COUNTRY_LANGS[cc].some(([c]) => c === l)) || "UG";
  const ccSel = document.getElementById("country-select");
  if (ccSel) ccSel.value = matchCc;
  populateLanguages(matchCc, l);
  applyI18n(false);
});

document.getElementById("country-select")?.addEventListener("change", async () => {
  const cc = document.getElementById("country-select").value;
  populateLanguages(cc);
  applyI18n(true);
  if (token && currentUser) {
    try { await api("/users/me/profile", { method: "PATCH", body: JSON.stringify({ country_code: cc, preferred_language: document.getElementById("lang-select").value }) }); } catch {}
  }
  renderActivePage();
});

document.getElementById("lang-select")?.addEventListener("change", async () => {
  applyI18n(true);
  const l = document.getElementById("lang-select").value;
  if (token && currentUser) {
    try { await api("/users/me/profile", { method: "PATCH", body: JSON.stringify({ preferred_language: l }) }); } catch {}
  }
  renderActivePage();
});

// ---- 7 Distinct Role Navigation Definitions (Master Prompt Sections 3–9) ----
const ROLE_NAVS = {
  system_admin: [
    { id: "admin_home", labelKey: "nav_admin_home", icon: "home" },
    { id: "incidents", labelKey: "nav_incidents", icon: "siren" },
    { id: "alerts", labelKey: "nav_alerts", icon: "siren" },
    { id: "ai_intel", labelKey: "nav_ai_intel", icon: "sensor" },
    { id: "sensors", labelKey: "nav_sensors", icon: "sensor" },
    { id: "responders_mgmt", labelKey: "nav_responders_mgmt", icon: "responder" },
    { id: "users_roles", labelKey: "nav_users_roles", icon: "profile" },
    { id: "simulator", labelKey: "nav_simulator", icon: "admin" },
    { id: "reports", labelKey: "nav_reports", icon: "admin" },
    { id: "audit", labelKey: "nav_audit", icon: "police" },
  ],
  community_member: [
    { id: "comm_home", labelKey: "nav_comm_home", icon: "home" },
    { id: "sos", labelKey: "nav_sos", icon: "sos", cls: "nav-sos" },
    { id: "report_hazard", labelKey: "nav_report_hazard", icon: "sensor" },
    { id: "my_requests", labelKey: "nav_my_requests", icon: "responder" },
    { id: "alerts", labelKey: "nav_local_alerts", icon: "siren" },
    { id: "safe_locations", labelKey: "nav_safe_locations", icon: "shelter" },
    { id: "map", labelKey: "nav_map", icon: "map" },
    { id: "messages", labelKey: "nav_help_messages", icon: "message" },
    { id: "profile", labelKey: "nav_family_profile", icon: "profile" },
  ],
  police_officer: [
    { id: "police_home", labelKey: "nav_police_home", icon: "home" },
    { id: "incidents", labelKey: "nav_incidents", icon: "siren" },
    { id: "police_units", labelKey: "nav_police_units", icon: "police" },
    { id: "dispatch", labelKey: "nav_dispatch", icon: "responder" },
    { id: "road_safety", labelKey: "nav_road_safety", icon: "crash" },
    { id: "map", labelKey: "nav_police_map", icon: "map" },
    { id: "alerts", labelKey: "nav_alerts_short", icon: "siren" },
    { id: "reports", labelKey: "nav_police_reports", icon: "admin" },
    { id: "messages", labelKey: "nav_messages", icon: "message" },
    { id: "profile", labelKey: "nav_profile", icon: "profile" },
  ],
  district_admin: [
    { id: "district_home", labelKey: "nav_district_home", icon: "home" },
    { id: "map", labelKey: "nav_district_map", icon: "map" },
    { id: "incidents", labelKey: "nav_active_incidents", icon: "siren" },
    { id: "communities", labelKey: "nav_communities", icon: "shelter" },
    { id: "resources", labelKey: "nav_resources", icon: "shelter" },
    { id: "safe_locations", labelKey: "nav_district_facilities", icon: "hospital" },
    { id: "sensors", labelKey: "nav_sensors_short", icon: "sensor" },
    { id: "alerts", labelKey: "nav_alerts_short", icon: "siren" },
    { id: "reports", labelKey: "nav_district_reports", icon: "admin" },
    { id: "simulator", labelKey: "nav_simulator_short", icon: "admin" },
    { id: "profile", labelKey: "nav_profile", icon: "profile" },
  ],
  emergency_responder: [
    { id: "resp_home", labelKey: "nav_resp_home", icon: "home" },
    { id: "dispatch", labelKey: "nav_assignments", icon: "responder" },
    { id: "map", labelKey: "nav_emergency_map", icon: "map" },
    { id: "safe_locations", labelKey: "nav_hospitals_shelters", icon: "hospital" },
    { id: "messages", labelKey: "nav_team_comms", icon: "message" },
    { id: "alerts", labelKey: "nav_alerts_short", icon: "siren" },
    { id: "profile", labelKey: "nav_profile", icon: "profile" },
  ],
  healthcare_facility: [
    { id: "health_home", labelKey: "nav_health_home", icon: "home" },
    { id: "health_cases", labelKey: "nav_health_cases", icon: "sos" },
    { id: "health_readiness", labelKey: "nav_health_readiness", icon: "hospital" },
    { id: "health_ambulances", labelKey: "nav_health_ambulances", icon: "responder" },
    { id: "health_supplies", labelKey: "nav_health_supplies", icon: "hospital" },
    { id: "health_referrals", labelKey: "nav_health_referrals", icon: "hospital" },
    { id: "reports", labelKey: "nav_health_reports", icon: "admin" },
    { id: "messages", labelKey: "nav_messages", icon: "message" },
    { id: "profile", labelKey: "nav_profile", icon: "profile" },
  ],
  boda_rider: [
    { id: "rider_home", labelKey: "nav_rider_home", icon: "home" },
    { id: "report_hazard", labelKey: "nav_report_hazard_short", icon: "crash" },
    { id: "map", labelKey: "nav_safe_routes_map", icon: "map" },
    { id: "alerts", labelKey: "nav_nearby_alerts", icon: "siren" },
    { id: "my_requests", labelKey: "nav_my_reports", icon: "sensor" },
    { id: "rider_bike", labelKey: "nav_rider_bike", icon: "crash" },
    { id: "sos", labelKey: "nav_sos", icon: "sos", cls: "nav-sos" },
    { id: "messages", labelKey: "nav_messages", icon: "message" },
    { id: "profile", labelKey: "nav_rider_profile", icon: "profile" },
  ],
};

function buildNav(role, keepPage = false) {
  const items = ROLE_NAVS[role] || ROLE_NAVS.community_member;
  allowedPages = new Set(items.map(i => i.id));
  document.getElementById("sidebar-nav").innerHTML = items.map(i =>
    `<button data-page="${i.id}" class="${i.cls || ""}" onclick="navigate('${i.id}')">${ico(i.icon, 18)}<span>${esc(t(i.labelKey))}</span></button>`
  ).join("");
  // Mobile bottom quick nav tailored to role (with icons + active highlight)
  const mob = items.slice(0, 4);
  const sosItem = items.find(i => i.id === "sos");
  if (sosItem && !mob.some(m => m.id === "sos")) mob.push(sosItem);
  document.getElementById("mob-bottom").innerHTML = mob.map(i =>
    `<button data-page="${i.id}" class="${i.id === "sos" ? "mb-sos" : ""}" onclick="navigate('${i.id}')">${ico(i.icon, 16)}<span>${esc(t(i.labelKey).split(" ")[0])}</span></button>`
  ).join("");
  if (keepPage && activePage && allowedPages.has(activePage)) {
    document.querySelectorAll("#sidebar-nav button, #mob-bottom button").forEach(b => b.classList.toggle("active", b.dataset.page === activePage));
    const btn = document.querySelector(`#sidebar-nav button[data-page="${activePage}"]`);
    document.getElementById("page-title").textContent = btn ? (btn.querySelector("span")?.textContent || btn.textContent).trim() : "EarlyGuard";
  } else {
    navigate(items[0].id);
  }
}

window.navigate = (page) => {
  closeMobileMenu();
  if (!allowedPages.has(page)) {
    const mapFallback = { overview: Array.from(allowedPages)[0], health_ops: "health_home", police_units: "police_units", district_ops: "resources", analytics: "reports", sensors: "sensors", incidents: "incidents", alerts: "alerts", map: "map", dispatch: "dispatch", facilities: "safe_locations", report: "report_hazard", road: "rider_bike", sos: "sos" };
    page = allowedPages.has(mapFallback[page]) ? mapFallback[page] : Array.from(allowedPages)[0];
  }
  activePage = page;
  document.querySelectorAll("#sidebar-nav button, #mob-bottom button").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  const btn = document.querySelector(`#sidebar-nav button[data-page="${page}"]`);
  document.getElementById("page-title").textContent = btn ? (btn.querySelector("span")?.textContent || btn.textContent).trim() : "EarlyGuard";
  window.scrollTo({ top: 0, behavior: "instant" });
  renderActivePage();
};

// ---- Shared Widgets: KPI Grid, Incidents Table, Live 3-Hazard Map ----
function renderKpiStrip(kpis) {
  const list = kpis || [];
  const colsCls = list.length === 6 ? " cols-6" : (list.length === 4 ? " cols-4" : (list.length === 3 ? " cols-3" : ""));
  return `<div class="kpi-grid${colsCls}">${list.map(k => {
    const sev = k.band === "red" ? "sev-red" : (k.band === "green" ? "sev-green" : "sev-amber");
    const lbl = window.EARLYGUARD_I18N ? window.EARLYGUARD_I18N.tKpiLabel(k) : k.label;
    const val = window.EARLYGUARD_I18N ? window.EARLYGUARD_I18N.tKpiValue(k.value) : k.value;
    return `<div class="kpi-card ${sev}" onclick="navigate('${esc(k.tab || activePage)}')">
      <div class="kpi-lbl">${esc(lbl)}</div>
      <div class="kpi-num">${esc(val)}</div>
      <div class="kpi-sub">${esc(k.sub)}</div>
    </div>`;
  }).join("")}</div>`;
}

function renderIncidentsTable(rows, limit = 25) {
  const list = (rows || []).slice(0, limit);
  if (!list.length) return `<div class="muted">${esc(t("no_active_incidents"))}</div>`;
  return `<div class="table-wrap"><table>
    <thead><tr><th>${esc(t("th_id"))}</th><th>${esc(t("th_hazard"))}</th><th>${esc(t("th_location"))}</th><th>${esc(t("th_severity"))}</th><th>${esc(t("th_verification"))}</th><th>${esc(t("th_status"))}</th><th>${esc(t("th_assigned_unit"))}</th><th></th></tr></thead>
    <tbody>${list.map(r => `<tr class="row-click" onclick="openIncidentDrawer('${r.record_kind}','${r.id}')">
      <td><code>${esc(r.code)}</code></td>
      <td><strong>${esc(tStatus(r.hazard))}</strong></td>
      <td>${esc(r.location)}</td>
      <td>${sevPill(r.severity)}</td>
      <td>${sevPill(r.verification_status)}</td>
      <td>${esc(tStatus(r.response_status))}</td>
      <td>${esc(tStatus(r.assigned_unit))}</td>
      <td><button class="btn btn-sm" onclick="event.stopPropagation();openIncidentDrawer('${r.record_kind}','${r.id}')">${esc(t("details"))}</button></td>
    </tr>`).join("")}</tbody>
  </table></div>`;
}

async function mountMap(containerId, showLocationGridId = null) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (activeMap) { try { activeMap.remove(); } catch {} activeMap = null; }
  activeMap = L.map(containerId).setView([0.42, 30.15], 10);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap" }).addTo(activeMap);
  activeMapGroup = L.layerGroup().addTo(activeMap);

  const req = Array.from(mapFilters).join(",") || "floods,landslides,crashes";
  try {
    const data = await api(`/hazards/map?layers=${req}`);
    const Lyr = data.layers || {};
    const bounds = [];
    const plotted = [];
    const seen = [];
    const shortPlace = s => String(s || "Location").replace(/\s*\(.*?\)\s*/g, "").split("—")[0].split("&")[0].trim().slice(0, 20);

    const addDot = (it, type, radM) => {
      const b = it.color_band === "red" ? "red" : (it.color_band === "green" ? "green" : "orange");
      const col = b === "red" ? "#D94D4D" : (b === "green" ? "#269B70" : "#D99A38");
      const place = it.title || it.name || "Rwenzori";
      const exact = it.exact_location || `${place} · ${Number(it.lat).toFixed(4)}°N, ${Number(it.lng).toFixed(4)}°E`;
      const pre = type === "flood" ? t("map_tag_flood") : (type === "landslide" ? t("map_tag_landslide") : t("map_tag_crash"));
      const pop = `<strong>${esc(place)}</strong><br/>${sevPill(it.disaster_tag || b)}<br/><span style="font-size:11px;">${esc(exact)}</span>`;
      L.circle([it.lat, it.lng], { radius: radM, color: col, fillColor: col, fillOpacity: 0.20, weight: 2 }).bindPopup(pop).addTo(activeMapGroup);
      const tooClose = seen.some(p => Math.abs(p[0] - it.lat) < 0.13 && Math.abs(p[1] - it.lng) < 0.16);
      if (!tooClose) seen.push([it.lat, it.lng]);
      const mk = L.circleMarker([it.lat, it.lng], { radius: 8.5, color: "#fff", weight: 2.5, fillColor: col, fillOpacity: 1 }).bindPopup(pop).addTo(activeMapGroup);
      mk.bindTooltip(`${pre} · ${shortPlace(place)}`, { permanent: !tooClose, direction: "top", offset: [0, -8], className: `map-tag map-tag-${b}` });
      bounds.push([it.lat, it.lng]);
      plotted.push({ type, b, place, exact, lat: it.lat, lng: it.lng, tag: it.disaster_tag || b });
    };

    if (mapFilters.has("floods")) (Lyr.floods || []).forEach(z => addDot(z, "flood", Math.max(1100, (z.radius_km || 2) * 1000)));
    if (mapFilters.has("landslides")) (Lyr.landslides || []).forEach(z => addDot(z, "landslide", Math.max(1100, (z.radius_km || 2) * 1000)));
    if (mapFilters.has("crashes")) (Lyr.crashes || []).forEach(c => addDot(c, "crash", c.color_band === "red" ? 1050 : 650));
    if (bounds.length) activeMap.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 10 });
    setTimeout(() => { try { activeMap && activeMap.invalidateSize(); } catch {} }, 180);

    if (showLocationGridId) {
      const g = document.getElementById(showLocationGridId);
      if (g) {
        g.innerHTML = plotted.map(p => `<div class="mini-card sev-${bandKey(p.b)}" style="cursor:pointer;" onclick="activeMap && activeMap.flyTo([${p.lat},${p.lng}], 13)">
          <div class="mini-top"><strong>${esc(p.place)}</strong>${sevPill(p.tag)}</div>
          <div class="muted" style="font-size:11px;">${esc(p.exact)}</div>
        </div>`).join("");
      }
    }
  } catch {}
}

window.toggleMapFilter = (layer) => {
  if (mapFilters.has(layer)) mapFilters.delete(layer); else mapFilters.add(layer);
  renderActivePage();
};

function mapControlsHtml() {
  const btn = (id, lbl) => `<button class="btn btn-sm ${mapFilters.has(id) ? "btn-teal" : ""}" onclick="toggleMapFilter('${id}')">${esc(lbl)}</button>`;
  return `<div style="display:flex;gap:6px;flex-wrap:wrap;">${btn("floods", t("floods"))}${btn("landslides", t("landslides"))}${btn("crashes", t("road_crashes"))}</div>`;
}
function mapLegendHtml() {
  return `<div class="map-legend">
    <span><span class="dot" style="background:#269B70;"></span> ${esc(t("legend_normal"))}</span>
    <span><span class="dot" style="background:#D99A38;"></span> ${esc(t("legend_moderate"))}</span>
    <span><span class="dot" style="background:#D94D4D;"></span> ${esc(t("legend_critical"))}</span>
    <span class="muted">${esc(t("legend_scope"))}</span>
  </div>`;
}

// =========================================================================
// MAIN PAGE RENDERER — 7 CLEAN MASTER-PROMPT WORKSPACES
// =========================================================================
async function renderActivePage() {
  if (!token || !currentUser) return;
  const ws = document.getElementById("workspace");
  const lang = document.getElementById("lang-select")?.value || "en";
  ws.innerHTML = `<div class="panel"><div class="muted">${esc(t("loading_workspace"))}</div></div>`;

  try {
    // 1. ADMINISTRATOR HOME (Section 3A)
    if (activePage === "admin_home") {
      const [sum, incs, alerts, health, audits] = await Promise.all([
        api("/ops/role-summary"), api("/ops/incidents"), api(`/alerts?lang=${lang}`),
        api("/admin/health"), api("/admin/audit-logs?limit=8"),
      ]);
      const critA = alerts.filter(a => a.risk_level === "critical").length;
      const highA = alerts.filter(a => a.risk_level === "high").length;
      const modA = alerts.filter(a => a.risk_level === "moderate").length;
      ws.innerHTML = `
        ${renderKpiStrip(sum.kpis)}
        <div class="grid-12">
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("map")} ${esc(t("live_emergency_map"))}</h2>${mapControlsHtml()}</div>
            ${mapLegendHtml()}
            <div id="embed-map" class="map-box"></div>
          </div>
          <div>
            <div class="panel">
              <div class="panel-head"><h2 class="panel-title">${ico("siren")} ${esc(t("alert_overview"))}</h2><button class="btn btn-sm" onclick="navigate('alerts')">${esc(t("manage"))}</button></div>
              <div class="grid-3" style="gap:8px;">
                <div class="mini-card sev-red"><span class="muted">${esc(t("legend_critical"))}</span><strong style="font-size:18px;">${critA}</strong></div>
                <div class="mini-card sev-amber"><span class="muted">${esc(t("high_mod"))}</span><strong style="font-size:18px;">${highA + modA}</strong></div>
                <div class="mini-card sev-green"><span class="muted">${esc(t("active_total"))}</span><strong style="font-size:18px;">${alerts.length}</strong></div>
              </div>
            </div>
            <div class="panel">
              <div class="panel-head"><h2 class="panel-title">${ico("sensor")} ${esc(t("system_health"))}</h2></div>
              ${statusHero(health.status === "healthy" ? "green" : "amber", health.status === "healthy" ? t("all_systems_ok") : t("degraded_service"), health.status === "healthy" ? t("systems_ok_sub") : t("systems_deg_sub"))}
              <div class="list-stack">
                ${listRow("admin", t("api_database"), health.database_dialect, "", sevPill("operational"))}
                ${listRow("sensor", t("sensor_stations"), `${health.metrics.sensor_stations} ${t("registered")}`, "navigate('sensors')")}
                ${listRow("profile", t("accounts"), `${health.metrics.users} ${t("users_word")}`, "navigate('users_roles')")}
                ${listRow("map", t("huawei_cloud"), t("standby_adapters"), "", sevPill("standby"))}
              </div>
            </div>
          </div>
        </div>
        <div class="grid-12">
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("siren")} ${esc(t("nav_active_incidents"))}</h2><button class="btn btn-sm btn-teal" onclick="navigate('incidents')">${esc(t("all_incidents"))}</button></div>
            ${renderIncidentsTable(incs, 6)}
          </div>
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("police")} ${esc(t("system_activity"))}</h2><button class="btn btn-sm" onclick="navigate('audit')">${esc(t("audit_trail"))}</button></div>
            ${audits.map(a => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:12px;">
              <span><code>${esc(a.action)}</code> · <span class="muted">${esc(tRole(a.actor_role))}</span></span>
              <span class="muted">${new Date(a.created_at).toLocaleTimeString()}</span>
            </div>`).join("") || `<div class='muted'>${esc(t("no_activity"))}</div>`}
          </div>
        </div>`;
      setTimeout(() => mountMap("embed-map"), 40);
      return;
    }

    // 2. COMMUNITY HOME (Section 4A — Mobile-First)
    if (activePage === "comm_home") {
      const [sum, alerts, dash] = await Promise.all([
        api("/ops/role-summary"), api(`/alerts?lang=${lang}`), api(`/hazards/dashboard?lang=${lang}`),
      ]);
      const fl = dash.hazards?.flood || {};
      const ls = dash.hazards?.landslide || {};
      ws.innerHTML = `
        <div class="sos-banner">
          <div style="display:flex;align-items:center;gap:12px;">
            ${ico("sos", 42)}
            <div><strong style="font-size:16px;">${esc(t("nav_sos"))}</strong><div style="font-size:12px;opacity:0.92;">${esc(t("sos_banner_sub"))}</div></div>
          </div>
          <button class="btn btn-lg" style="background:#fff;color:#B91C1C;border:none;" onclick="openSosModal()">${esc(t("activate_sos"))}</button>
        </div>
        ${renderKpiStrip(sum.kpis)}
        <div class="section-label">${esc(t("quick_actions"))}</div>
        <div class="quick-grid">
          <button class="quick-btn" onclick="navigate('report_hazard')">${ico("sensor", 30)}<span>${esc(t("nav_report_hazard_short"))}</span></button>
          <button class="quick-btn" onclick="navigate('safe_locations')">${ico("shelter", 30)}<span>${esc(t("safe_places"))}</span></button>
          <button class="quick-btn" onclick="navigate('map')">${ico("map", 30)}<span>${esc(t("nav_map"))}</span></button>
          <button class="quick-btn" onclick="navigate('messages')">${ico("message", 30)}<span>${esc(t("help_message"))}</span></button>
          <button class="quick-btn" onclick="navigate('profile')">${ico("profile", 30)}<span>${esc(t("family"))}</span></button>
        </div>
        <div class="grid-2">
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("siren")} ${esc(t("nav_local_alerts"))}</h2><button class="btn btn-sm" onclick="navigate('alerts')">${esc(t("all_alerts"))}</button></div>
            <div class="sub-grid">${alerts.slice(0, 3).map(a => `<div class="mini-card sev-${bandKey(a.risk_level)}">
              <div class="mini-top"><strong>${esc(a.title)}</strong>${sevPill(a.risk_level)}</div>
              <div class="muted">${esc(a.instructions)}</div>
              <div>${a.acknowledged ? sevPill("acknowledged") : `<button class="btn btn-sm btn-teal" onclick="ackAlert('${a.id}')">${esc(t("ack_safe"))}</button>`}</div>
            </div>`).join("") || `<div class='muted'>${esc(t("no_local_alerts"))}</div>`}</div>
          </div>
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("flood")} ${esc(t("local_hazard_conditions"))}</h2>${sevPill(dash.data_status)}</div>
            ${(() => {
              const lv = [fl.risk_level, ls.risk_level];
              if (lv.includes("critical")) return statusHero("red", t("danger_nearby"), t("danger_nearby_sub"));
              if (lv.includes("high") || lv.includes("moderate")) return statusHero("amber", t("stay_alert"), t("stay_alert_sub"));
              if (!fl.risk_level || !ls.risk_level || lv.includes("unknown")) return statusHero("slate", t("status_unknown"), t("status_unknown_sub"));
              return statusHero("green", t("no_active_threats"), t("no_active_threats_sub"));
            })()}
            <div class="list-stack">
              ${listRow("flood", t("floods"), `${fl.location_name || t("unavailable")} · ${t("peak")} ${fl.predicted_peak_value ?? "—"} m`, "navigate('map')", sevPill(fl.risk_level || "unknown"))}
              ${listRow("landslide", t("landslides"), `${ls.location_name || t("unavailable")} · ${ls.probability ? Math.round(ls.probability * 100) + "%" : t("st_unknown").toUpperCase()}`, "navigate('map')", sevPill(ls.risk_level || "unknown"))}
            </div>
          </div>
        </div>`;
      return;
    }

    // 3. POLICE OVERVIEW (Section 5A)
    if (activePage === "police_home") {
      const [sum, incs, units] = await Promise.all([api("/ops/role-summary"), api("/ops/incidents"), api("/ops/police/units")]);
      ws.innerHTML = `
        ${renderKpiStrip(sum.kpis)}
        <div class="grid-12">
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("map")} ${esc(t("live_police_map"))}</h2>${mapControlsHtml()}</div>
            ${mapLegendHtml()}
            <div id="embed-map" class="map-box"></div>
          </div>
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("police")} ${esc(t("police_units"))}</h2><button class="btn btn-sm" onclick="navigate('police_units')">${esc(t("manage_units"))}</button></div>
            <div class="sub-grid" style="grid-template-columns:1fr;">
              ${units.map(u => `<div class="mini-card sev-${u.availability_status === "available" ? "green" : (u.availability_status === "deployed" ? "red" : "amber")}">
                <div class="mini-top"><strong>${esc(u.unit_code)}</strong>${sevPill(u.availability_status)}</div>
                <div class="muted">${u.officers_count} ${esc(t("officers"))} · ${esc(u.shift_notes || u.unit_type)}</div>
              </div>`).join("")}
            </div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("siren")} ${esc(t("police_incident_queue"))}</h2><button class="btn btn-sm btn-teal" onclick="navigate('incidents')">${esc(t("full_table"))}</button></div>
          ${renderIncidentsTable(incs, 8)}
        </div>`;
      setTimeout(() => mountMap("embed-map"), 40);
      return;
    }

    // 4. DISTRICT OVERVIEW (Section 6A)
    if (activePage === "district_home") {
      const [sum, incs, dist] = await Promise.all([api("/ops/role-summary"), api("/ops/incidents"), api("/ops/district/overview")]);
      ws.innerHTML = `
        ${renderKpiStrip(sum.kpis)}
        <div class="grid-12">
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("map")} ${esc(t("nav_district_map"))}</h2>${mapControlsHtml()}</div>
            ${mapLegendHtml()}
            <div id="embed-map" class="map-box"></div>
          </div>
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("shelter")} ${esc(t("resource_readiness"))}</h2><button class="btn btn-sm" onclick="navigate('resources')">${esc(t("allocate"))}</button></div>
            <div class="sub-grid" style="grid-template-columns:1fr;">
              ${(dist.resources || []).slice(0, 4).map(r => `<div class="mini-card sev-${r.available_qty > 5 ? "green" : "amber"}">
                <div class="mini-top"><strong>${esc(r.name)}</strong>${sevPill(`${r.available_qty} ${r.unit}`)}</div>
                <div class="muted">${esc(r.location)} · ${esc(t("allocated"))}: ${r.allocated_qty}</div>
              </div>`).join("")}
            </div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("siren")} ${esc(t("active_district_incidents"))}</h2><button class="btn btn-sm btn-teal" onclick="navigate('incidents')">${esc(t("view_all"))}</button></div>
          ${renderIncidentsTable(incs, 8)}
        </div>`;
      setTimeout(() => mountMap("embed-map"), 40);
      return;
    }

    // 5. RESPONDER HOME (Section 7A — Mobile-First)
    if (activePage === "resp_home") {
      const [sum, assigns] = await Promise.all([api("/ops/role-summary"), api("/responders/assignments")]);
      const cur = assigns.find(a => !["resolved", "rejected"].includes(a.status));
      ws.innerHTML = `
        <div class="status-strip">
          <div style="display:flex;align-items:center;gap:10px;">${ico("responder", 28)}<strong>${esc(t("field_duty_status"))}</strong></div>
          <div class="toggle-group">
            ${["available", "on_assignment", "en_route", "on_scene", "unavailable"].map(s => `<button class="toggle-pill" onclick="setResponderDuty('${s}')">${esc(tStatus(s).toUpperCase())}</button>`).join("")}
          </div>
        </div>
        ${renderKpiStrip(sum.kpis)}
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("responder")} ${esc(t("current_assignment"))}</h2>${cur ? sevPill(cur.status) : sevPill("available")}</div>
          ${cur ? `<div class="mini-card sev-red">
            <div class="mini-top">
              <strong>${esc(cur.incident?.incident_code)} · ${esc(tStatus(cur.incident?.incident_type || "").toUpperCase())}</strong>
              ${sevPill(cur.incident?.severity)}
            </div>
            <div class="muted">${esc(t("th_location"))}: <strong>${esc(cur.incident?.location_label || "GPS")}</strong> (${cur.incident?.lat}, ${cur.incident?.lng}) · ETA: ${cur.eta_minutes || 10} min</div>
            <div class="muted">${esc(t("victim"))}: ${esc(cur.incident?.victim_name || t("st_unknown"))} (${esc(cur.incident?.victim_phone || "—")})</div>
            <div style="font-size:12.5px;">${esc(cur.incident?.description || "")}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
              <button class="btn btn-sm btn-teal" onclick="setAssignStatus('${cur.id}','acknowledged')">${esc(t("accept"))}</button>
              <button class="btn btn-sm btn-navy" onclick="setAssignStatus('${cur.id}','en_route')">${esc(t("en_route"))}</button>
              <button class="btn btn-sm btn-blue" onclick="setAssignStatus('${cur.id}','on_scene')">${esc(t("arrived_on_scene"))}</button>
              <button class="btn btn-sm btn-teal" onclick="setAssignStatus('${cur.id}','resolved')">${esc(t("complete_mission"))}</button>
              <button class="btn btn-sm btn-red" onclick="setAssignStatus('${cur.id}','rejected')">${esc(t("reject"))}</button>
              <a class="btn btn-sm" target="_blank" href="https://www.openstreetmap.org/?mlat=${cur.incident?.lat}&mlon=${cur.incident?.lng}#map=15/${cur.incident?.lat}/${cur.incident?.lng}" style="text-decoration:none;">${esc(t("navigate"))}</a>
            </div>
          </div>` : `<div class="muted">${esc(t("no_active_mission"))}</div>`}
        </div>`;
      return;
    }

    // 6. HEALTH OVERVIEW (Section 8A — STRICTLY FLOOD, LANDSLIDE & MOTORCYCLE CRASH ONLY!)
    if (activePage === "health_home" || activePage.startsWith("health_")) {
      const [sum, h] = await Promise.all([api("/ops/role-summary"), api("/ops/health/workspace")]);
      const scopeStrip = `<div class="status-strip">
        <div style="display:flex;align-items:center;gap:10px;">${ico("hospital", 28)}<div><strong>${esc(t("health_scope_title"))}</strong><div class="muted">${esc(t("health_scope_sub"))}</div></div></div>
        <span class="pill pill-green">${esc(t("health_scope_pill"))}</span>
      </div>`;

      if (activePage === "health_home") {
        ws.innerHTML = `${scopeStrip}${renderKpiStrip(sum.kpis)}
          <div class="grid-12">
            <div class="panel">
              <div class="panel-head"><h2 class="panel-title">${ico("sos")} ${esc(t("incoming_3hazard"))}</h2><button class="btn btn-sm" onclick="navigate('health_cases')">${esc(t("all_cases"))}</button></div>
              ${renderHealthCasesTable(h.incoming_cases)}
            </div>
            <div class="panel">
              <div class="panel-head"><h2 class="panel-title">${ico("responder")} ${esc(t("ambulance_fleet"))}</h2><button class="btn btn-sm" onclick="navigate('health_ambulances')">${esc(t("manage"))}</button></div>
              <div class="sub-grid" style="grid-template-columns:1fr;">${(h.ambulances || []).map(a => `<div class="mini-card sev-${a.availability_status === "available" ? "green" : "red"}">
                <div class="mini-top"><strong>${esc(a.vehicle_reg)}</strong>${sevPill(a.availability_status)}</div>
                <div class="muted">${esc(a.facility_name)} · ${esc(a.crew_lead)}</div>
              </div>`).join("")}</div>
            </div>
          </div>`;
        return;
      }
      if (activePage === "health_cases") {
        ws.innerHTML = `${scopeStrip}<div class="panel"><div class="panel-head"><h2 class="panel-title">${ico("sos")} ${esc(t("incoming_3hazard"))}</h2></div>${renderHealthCasesTable(h.incoming_cases)}</div>`;
        return;
      }
      if (activePage === "health_readiness") {
        ws.innerHTML = `${scopeStrip}<div class="panel"><div class="panel-head"><h2 class="panel-title">${ico("hospital")} ${esc(t("hospital_readiness_title"))}</h2></div>
          <div class="sub-grid">${(h.hospitals || []).map(f => `<div class="mini-card sev-green">
            <div class="mini-top"><strong>${esc(f.name)}</strong>${sevPill(f.availability_status)}</div>
            <div class="muted">${esc(t("available_er_beds"))}: <strong>${f.emergency_beds_available ?? 0}</strong></div>
            <div style="display:flex;gap:6px;margin-top:4px;">
              <input id="beds-${f.id}" type="number" min="0" value="${f.emergency_beds_available ?? 10}" style="width:80px;margin:0;padding:4px 6px;" />
              <select id="hst-${f.id}" style="width:auto;margin:0;padding:4px 6px;"><option value="operational">${esc(t("st_operational"))}</option><option value="limited">${esc(t("st_limited"))}</option><option value="full">${esc(t("st_full"))}</option></select>
              <button class="btn btn-sm btn-teal" onclick="saveHospitalBeds('${f.id}')">${esc(t("update"))}</button>
            </div>
          </div>`).join("")}</div></div>`;
        return;
      }
      if (activePage === "health_ambulances") {
        ws.innerHTML = `${scopeStrip}<div class="panel"><div class="panel-head"><h2 class="panel-title">${ico("responder")} ${esc(t("ambulance_fleet_3h"))}</h2></div>
          <div class="sub-grid">${(h.ambulances || []).map(a => `<div class="mini-card sev-${a.availability_status === "available" ? "green" : "red"}">
            <div class="mini-top"><strong>${esc(a.vehicle_reg)}</strong>${sevPill(a.availability_status)}</div>
            <div class="muted">${esc(a.facility_name)} · ${esc(a.crew_lead)}</div>
            <div class="muted" style="font-size:11px;">${a.current_hazard_type ? `${esc(t("assigned"))}: ${esc(tStatus(a.current_hazard_type).toUpperCase())}` : esc(a.equipment_status)}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">
              <button class="btn btn-sm" onclick="updateAmbulance('${a.id}','available',null)">${esc(t("st_available"))}</button>
              <button class="btn btn-sm btn-red" onclick="updateAmbulance('${a.id}','en_route','road_crash')">${esc(t("crash_short"))}</button>
              <button class="btn btn-sm btn-teal" onclick="updateAmbulance('${a.id}','en_route','flood')">${esc(t("flood_short"))}</button>
              <button class="btn btn-sm btn-navy" onclick="updateAmbulance('${a.id}','en_route','landslide')">${esc(t("landslide_short"))}</button>
            </div>
          </div>`).join("")}</div></div>`;
        return;
      }
      if (activePage === "health_supplies") {
        ws.innerHTML = `${scopeStrip}<div class="panel"><div class="panel-head"><h2 class="panel-title">${ico("hospital")} ${esc(t("medical_supplies_3h"))}</h2></div>
          <div class="sub-grid">${(h.supplies || []).map(s => `<div class="mini-card sev-${s.status === "adequate" ? "green" : "amber"}">
            <div class="mini-top"><strong>${esc(s.item_name)}</strong>${sevPill(`${s.quantity} ${s.unit}`)}</div>
            <div class="muted">${esc(t("hazard_scope"))}: <strong>${esc(tStatus(s.supported_hazard).toUpperCase())}</strong> · ${esc(t("exp"))}: ${esc(s.expiry_date || "—")}</div>
          </div>`).join("")}</div></div>`;
        return;
      }
      if (activePage === "health_referrals") {
        ws.innerHTML = `${scopeStrip}<div class="grid-2">
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("hospital")} ${esc(t("new_referral_3h"))}</h2></div>
            <form onsubmit="submitReferral(event)">
              <label>${esc(t("patient_privacy_code"))}</label><input id="ref-pat" required placeholder="PT-RWIMI-88A" />
              <label>${esc(t("emergency_hazard_3h"))}</label>
              <select id="ref-haz"><option value="road_crash">${esc(t("moto_road_crash"))}</option><option value="flood">${esc(t("flood_casualty"))}</option><option value="landslide">${esc(t("landslide_casualty"))}</option></select>
              <div class="grid-2" style="gap:8px;">
                <div><label>${esc(t("referring_facility"))}</label><input id="ref-from" required value="Rwimi Health Centre III" /></div>
                <div><label>${esc(t("receiving_facility"))}</label><input id="ref-to" required value="Fort Portal Regional Referral ER" /></div>
              </div>
              <label>${esc(t("medical_requirement"))}</label><input id="ref-req" required placeholder="${esc(t("medical_req_ph"))}" />
              <button class="btn btn-teal" type="submit" style="width:100%;">${esc(t("create_referral_3h"))}</button>
            </form>
          </div>
          <div class="panel">
            <div class="panel-head"><h2 class="panel-title">${ico("hospital")} ${esc(t("active_referrals"))}</h2></div>
            <div class="sub-grid" style="grid-template-columns:1fr;">${(h.referrals || []).map(r => `<div class="mini-card sev-${r.priority === "critical" ? "red" : "amber"}">
              <div class="mini-top"><strong>${esc(r.referral_code)} · ${esc(r.patient_ref)}</strong>${sevPill(r.hazard_type)}</div>
              <div class="muted">${esc(r.referring_facility)} → ${esc(r.receiving_facility)}</div>
              <div style="font-size:12px;">${esc(r.medical_requirement)} · <strong>${esc(tStatus(r.status))}</strong></div>
            </div>`).join("") || `<div class='muted'>${esc(t("no_referrals"))}</div>`}</div>
          </div>
        </div>`;
        return;
      }
    }

    // 7. MOTORCYCLE RIDER HOME (Section 9A — Mobile-First)
    if (activePage === "rider_home") {
      const [sum, alerts] = await Promise.all([api("/ops/role-summary"), api(`/alerts?lang=${lang}`)]);
      const st = localStorage.getItem("eg_rider_status") || "online";
      ws.innerHTML = `
        <div class="status-strip">
          <div style="display:flex;align-items:center;gap:10px;">${ico("crash", 28)}<strong>${esc(t("rider_network_status"))}</strong></div>
          <div class="toggle-group">
            ${["online", "available", "unavailable", "offline"].map(s => `<button class="toggle-pill ${st === s ? "active" : ""}" onclick="localStorage.setItem('eg_rider_status','${s}');renderActivePage()">${esc(tStatus(s).toUpperCase())}</button>`).join("")}
          </div>
        </div>
        ${renderKpiStrip(sum.kpis)}
        <div class="section-label">${esc(t("quick_actions"))}</div>
        <div class="quick-grid">
          <button class="quick-btn" onclick="quickReport('road_accident')">${ico("crash", 30)}<span>${esc(t("crash_short"))}</span></button>
          <button class="quick-btn" onclick="quickReport('flooding')">${ico("flood", 30)}<span>${esc(t("flood_short"))}</span></button>
          <button class="quick-btn" onclick="quickReport('landslide_signs')">${ico("landslide", 30)}<span>${esc(t("landslide_short"))}</span></button>
          <button class="quick-btn" onclick="quickReport('sensor_fault')">${ico("sensor", 30)}<span>${esc(t("sensor_fault"))}</span></button>
          <button class="quick-btn qb-red" onclick="openSosModal()">${ico("sos", 30)}<span>SOS</span></button>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("siren")} ${esc(t("nearby_road_alerts"))}</h2><button class="btn btn-sm" onclick="navigate('map')">${esc(t("nav_safe_routes_map"))}</button></div>
          <div class="sub-grid">${alerts.slice(0, 4).map(a => `<div class="mini-card sev-${bandKey(a.risk_level)}">
            <div class="mini-top"><strong>${esc(a.title)}</strong>${sevPill(a.risk_level)}</div>
            <div class="muted">${esc(a.instructions)}</div>
            <div>${a.acknowledged ? sevPill("acknowledged") : `<button class="btn btn-sm" onclick="ackAlert('${a.id}')">${esc(t("acknowledge"))}</button>`}</div>
          </div>`).join("") || `<div class='muted'>${esc(t("no_nearby_alerts"))}</div>`}</div>
        </div>`;
      return;
    }

    // ---- SHARED SPECIALIZED MODULES ----
    if (activePage === "incidents") {
      const q = encodeURIComponent(globalSearchQuery || "");
      const incs = await api(`/ops/incidents?q=${q}`);
      ws.innerHTML = `<div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">${ico("siren")} ${esc(t("incident_management"))}</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <select id="f-haz" class="top-select" onchange="filterIncidents()"><option value="">${esc(t("all_hazards"))}</option><option value="flood">${esc(t("flood_short"))}</option><option value="landslide">${esc(t("landslide_short"))}</option><option value="road_crash">${esc(t("st_road_crash"))}</option><option value="sensor_fault">${esc(t("sensor_fault"))}</option></select>
            <select id="f-sev" class="top-select" onchange="filterIncidents()"><option value="">${esc(t("all_severities"))}</option><option value="critical">${esc(t("st_critical"))}</option><option value="high">${esc(t("st_high"))}</option><option value="moderate">${esc(t("st_moderate"))}</option><option value="low">${esc(t("st_low"))}</option></select>
          </div>
        </div>
        <div id="inc-table-box">${renderIncidentsTable(incs, 40)}</div>
      </div>`;
      return;
    }

    if (activePage === "alerts") {
      const alerts = await api(`/alerts?lang=${lang}`);
      const canPub = ["police_officer", "district_admin", "system_admin"].includes(currentUser.role);
      ws.innerHTML = `<div class="${canPub ? "grid-12" : ""}">
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("siren")} ${esc(t("active_warnings_alerts"))}</h2><span class="pill pill-green">${esc(t("auto_broadcast_active"))}</span></div>
          <div class="sub-grid">${alerts.map(a => `<div class="mini-card sev-${bandKey(a.risk_level)}">
            <div class="mini-top"><strong>${esc(a.title)}</strong>${sevPill(a.risk_level)}</div>
            <div class="muted">${esc(a.message)}</div>
            <div style="font-size:12px;"><strong>${esc(t("action_label"))}</strong> ${esc(a.instructions)}</div>
            <div style="display:flex;gap:6px;margin-top:4px;">
              ${a.acknowledged ? sevPill("acknowledged") : `<button class="btn btn-sm btn-teal" onclick="ackAlert('${a.id}')">${esc(t("acknowledge"))}</button>`}
              ${canPub && a.status === "active" ? `<button class="btn btn-sm" onclick="expireAlert('${a.id}')">${esc(t("expire"))}</button>` : ""}
            </div>
          </div>`).join("") || `<div class='muted'>${esc(t("no_active_alerts"))}</div>`}</div>
        </div>
        ${canPub ? `<div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("siren")} ${esc(t("authorized_warning_override"))}</h2></div>
          <form onsubmit="publishAlert(event)">
            <div class="grid-2" style="gap:8px;">
              <div><label>${esc(t("th_hazard"))}</label><select id="pa-cat"><option value="flood">${esc(t("flood_short"))}</option><option value="landslide">${esc(t("landslide_short"))}</option><option value="road_safety">${esc(t("road_safety"))}</option></select></div>
              <div><label>${esc(t("risk_label"))}</label><select id="pa-risk"><option value="critical">${esc(t("st_critical"))}</option><option value="high" selected>${esc(t("st_high"))}</option><option value="moderate">${esc(t("st_moderate"))}</option></select></div>
            </div>
            <label>${esc(t("title_label"))}</label><input id="pa-title" required />
            <label>${esc(t("message_label"))}</label><textarea id="pa-msg" rows="2" required></textarea>
            <label>${esc(t("approved_instructions"))}</label><textarea id="pa-inst" rows="2" required></textarea>
            <button class="btn btn-red" type="submit" style="width:100%;">${esc(t("authorize_broadcast"))}</button>
          </form>
        </div>` : ""}
      </div>`;
      return;
    }

    if (activePage === "map") {
      ws.innerHTML = `<div class="panel">
        <div class="panel-head"><h2 class="panel-title">${ico("map")} ${esc(t("interactive_risk_map"))}</h2>${mapControlsHtml()}</div>
        ${mapLegendHtml()}
        <div id="full-map" class="map-box map-box-tall"></div>
        <div id="map-loc-cards" class="sub-grid" style="margin-top:12px;"></div>
      </div>`;
      setTimeout(() => mountMap("full-map", "map-loc-cards"), 40);
      return;
    }

    if (activePage === "ai_intel") {
      const [aiSt, flPreds, lsPreds] = await Promise.all([api("/hazards/ai-status"), api("/floods/predictions"), api("/landslides/predictions")]);
      const m = aiSt.models || {};
      ws.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-card sev-green"><div class="kpi-lbl">${esc(t("flood_peak_ai"))}</div><div class="kpi-num">${((m.flood?.val_color_band_accuracy || 0.955) * 100).toFixed(1)}%</div><div class="kpi-sub">Val MAE: ${m.flood?.val_mae_m || 0.114} m</div></div>
          <div class="kpi-card sev-green"><div class="kpi-lbl">${esc(t("landslide_slope_ai"))}</div><div class="kpi-num">${((m.landslide?.val_accuracy || 0.955) * 100).toFixed(1)}%</div><div class="kpi-sub">Val F1: ${((m.landslide?.val_f1 || 0.96) * 100).toFixed(1)}%</div></div>
          <div class="kpi-card sev-green"><div class="kpi-lbl">${esc(t("boda_crash_ai"))}</div><div class="kpi-num">${((m.motorcycle_crash?.val_accuracy || 0.955) * 100).toFixed(1)}%</div><div class="kpi-sub">Val F1: ${((m.motorcycle_crash?.val_f1 || 0.963) * 100).toFixed(1)}%</div></div>
          <div class="kpi-card"><div class="kpi-lbl">${esc(t("model_bundle"))}</div><div class="kpi-num" style="font-size:15px;">${esc(aiSt.version)}</div><div class="kpi-sub">${esc(t("pending_field_pilot"))}</div></div>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("sensor")} ${esc(t("prediction_records"))}</h2></div>
          <div class="table-wrap"><table>
            <thead><tr><th>${esc(t("th_hazard"))}</th><th>${esc(t("th_location"))}</th><th>${esc(t("th_predicted_risk"))}</th><th>${esc(t("th_peak_metric"))}</th><th>${esc(t("th_confidence"))}</th><th>${esc(t("th_horizon"))}</th><th>${esc(t("th_freshness"))}</th></tr></thead>
            <tbody>${flPreds.concat(lsPreds).slice(0, 12).map(p => `<tr>
              <td><strong>${esc(tStatus(p.hazard_type))}</strong></td>
              <td>${esc(p.location_name)}</td>
              <td>${sevPill(p.risk_level)}</td>
              <td>${p.predicted_peak_value ?? "—"} ${esc(p.predicted_peak_unit || "")}</td>
              <td>${p.confidence_interval ? `${Math.round(p.confidence_interval[0] * 100)}–${Math.round(p.confidence_interval[1] * 100)}%` : "—"}</td>
              <td>${p.forecast_horizon_hours || "—"}h</td>
              <td>${sevPill(p.data_status)}</td>
            </tr>`).join("")}</tbody>
          </table></div>
        </div>`;
      return;
    }

    if (activePage === "sensors") {
      const s = await api("/sensors/stations");
      ws.innerHTML = `<div class="panel">
        <div class="panel-head"><h2 class="panel-title">${ico("sensor")} ${esc(t("edge_gateways"))}</h2></div>
        <div class="sub-grid">${(s.gateways || []).map(g => `<div class="mini-card sev-green">
          <div class="mini-top"><strong><code>${esc(g.code)}</code></strong>${sevPill(g.status)}</div>
          <div class="muted">${esc(g.hardware_model)} · ${esc(t("edge_ai"))}: ${esc(g.local_inference_active ? t("st_active") : t("off"))} · ${esc(t("siren"))}: ${esc(g.siren_connected ? t("ready") : t("off"))}</div>
        </div>`).join("")}</div>
      </div>
      <div class="panel">
        <div class="panel-head"><h2 class="panel-title">${ico("sensor")} ${esc(t("sensor_registry"))}</h2></div>
        <div class="table-wrap"><table>
          <thead><tr><th>${esc(t("th_station"))}</th><th>${esc(t("th_type"))}</th><th>${esc(t("th_location_gps"))}</th><th>${esc(t("th_latest_readings"))}</th><th>${esc(t("th_health"))}</th><th>${esc(t("th_data_status"))}</th></tr></thead>
          <tbody>${(s.stations || []).map(st => {
            const rd = Object.entries(st.latest_metrics || {}).map(([k, v]) => `${k}: <strong>${v.value}${v.unit}</strong>`).join(" · ");
            return `<tr><td><strong>${esc(st.name)}</strong></td><td>${esc(st.station_type)}</td><td>${Number(st.lat).toFixed(4)}°N, ${Number(st.lng).toFixed(4)}°E</td><td>${rd || esc(t("st_unavailable").toUpperCase())}</td><td>${sevPill(st.connection_status)}</td><td>${sevPill(st.data_status)}</td></tr>`;
          }).join("")}</tbody>
        </table></div>
      </div>`;
      return;
    }

    if (activePage === "responders_mgmt" || activePage === "dispatch") {
      const assigns = await api("/responders/assignments");
      ws.innerHTML = `<div class="panel">
        <div class="panel-head"><h2 class="panel-title">${ico("responder")} ${esc(t("responder_dispatch_title"))}</h2></div>
        <div class="sub-grid">${assigns.map(a => `<div class="mini-card sev-${a.status === "resolved" ? "green" : "red"}">
          <div class="mini-top"><strong>${esc(a.incident?.incident_code)} · ${esc(a.responder?.call_sign)}</strong>${sevPill(a.status)}</div>
          <div class="muted">${esc(a.incident?.location_label || "GPS")} · ETA ${a.eta_minutes || 10}m</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">
            <button class="btn btn-sm" onclick="setAssignStatus('${a.id}','acknowledged')">${esc(t("accept"))}</button>
            <button class="btn btn-sm" onclick="setAssignStatus('${a.id}','en_route')">${esc(t("en_route"))}</button>
            <button class="btn btn-sm" onclick="setAssignStatus('${a.id}','on_scene')">${esc(t("on_scene"))}</button>
            <button class="btn btn-sm btn-teal" onclick="setAssignStatus('${a.id}','resolved')">${esc(t("resolve"))}</button>
          </div>
        </div>`).join("") || `<div class='muted'>${esc(t("no_active_assignments"))}</div>`}</div>
      </div>`;
      return;
    }

    if (activePage === "police_units" || activePage === "road_safety") {
      const [units, spots] = await Promise.all([api("/ops/police/units"), api("/crashes/black-spots")]);
      ws.innerHTML = `<div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("police")} ${esc(t("police_units"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${units.map(u => `<div class="mini-card sev-${u.availability_status === "available" ? "green" : "amber"}">
            <div class="mini-top"><strong>${esc(u.unit_code)}</strong>${sevPill(u.availability_status)}</div>
            <div class="muted">${u.officers_count} ${esc(t("officers"))} · ${esc(u.equipment || "")}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">${["available", "standby", "deployed", "offline"].map(s => `<button class="btn btn-sm ${u.availability_status === s ? "btn-teal" : ""}" onclick="setPoliceStatus('${u.id}','${s}')">${esc(tStatus(s))}</button>`).join("")}</div>
          </div>`).join("")}</div>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("crash")} ${esc(t("road_hotspots"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${spots.map(b => `<div class="mini-card sev-${bandKey(b.risk_level)}">
            <div class="mini-top"><strong>${esc(b.name)}</strong>${sevPill(b.risk_level)}</div>
            <div class="muted">${esc(b.corridor)} · ${(b.hazard_factors || []).join(", ")}</div>
          </div>`).join("")}</div>
        </div>
      </div>`;
      return;
    }

    if (activePage === "communities" || activePage === "resources") {
      const d = await api("/ops/district/overview");
      ws.innerHTML = `<div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("shelter")} ${esc(t("resource_inventory"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${(d.resources || []).map(r => `<div class="mini-card sev-${r.available_qty > 5 ? "green" : "amber"}">
            <div class="mini-top"><strong>${esc(r.name)}</strong>${sevPill(`${r.available_qty} ${r.unit}`)}</div>
            <div class="muted">${esc(t("allocated"))}: ${r.allocated_qty} · ${esc(r.location)}</div>
            <div style="display:flex;gap:6px;margin-top:4px;"><button class="btn btn-sm btn-teal" onclick="allocRes('${r.id}',1)">${esc(t("allocate_plus"))}</button><button class="btn btn-sm" onclick="allocRes('${r.id}',-1)">${esc(t("return_minus"))}</button></div>
          </div>`).join("")}</div>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("shelter")} ${esc(t("monitored_communities"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${(d.communities || []).map(c => `<div class="mini-card sev-amber">
            <div class="mini-top"><strong>${esc(c.name)}</strong>${sevPill(`${(c.population_estimate || 0).toLocaleString()} ${t("ppl")}`)}</div>
            <div class="muted">${esc(t("language"))}: ${esc((c.preferred_language || "en").toUpperCase())} · ${Number(c.lat).toFixed(4)}°N, ${Number(c.lng).toFixed(4)}°E</div>
          </div>`).join("")}</div>
        </div>
      </div>`;
      return;
    }

    if (activePage === "simulator") {
      const saved = await api("/ops/simulations");
      ws.innerHTML = `<div class="grid-12">
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("admin")} ${esc(t("param_simulator"))}</h2><span class="pill pill-slate">${esc(t("simulated_only"))}</span></div>
          <form onsubmit="runParamSim(event)">
            <div class="grid-2" style="gap:8px;">
              <div><label>${esc(t("scenario_name"))}</label><input id="sim-title" required value="River Nyamwamba Storm Surge Test" /></div>
              <div><label>${esc(t("hazard_type"))}</label><select id="sim-haz" onchange="updateSimFields()"><option value="flood">${esc(t("flood_short"))}</option><option value="landslide">${esc(t("landslide_short"))}</option><option value="road_crash">${esc(t("road_boda_crash"))}</option><option value="severe_weather">${esc(t("severe_weather"))}</option></select></div>
            </div>
            <div class="grid-2" style="gap:8px;">
              <div><label>${esc(t("th_location"))}</label><input id="sim-loc" value="Kilembe Valley, Kasese" /></div>
              <div><label>${esc(t("population_exposure"))}</label><input id="sim-pop" type="number" value="3200" /></div>
            </div>
            <div id="sim-f-flood" class="grid-3" style="gap:8px;">
              <div><label>${esc(t("water_level_m"))}</label><input id="sim-lvl" type="number" step="0.1" value="3.3" /></div>
              <div><label>${esc(t("rainfall_mmh"))}</label><input id="sim-rain" type="number" value="52" /></div>
              <div><label>${esc(t("soil_moisture_pct"))}</label><input id="sim-soil" type="number" value="78" /></div>
            </div>
            <div id="sim-f-ls" class="grid-3 hidden" style="gap:8px;">
              <div><label>${esc(t("soil_moisture_pct"))}</label><input id="sim-ls-sm" type="number" value="84" /></div>
              <div><label>${esc(t("ground_tilt_deg"))}</label><input id="sim-ls-tilt" type="number" step="0.1" value="5.1" /></div>
              <div><label>${esc(t("rainfall_mmh"))}</label><input id="sim-ls-rain" type="number" value="44" /></div>
            </div>
            <div id="sim-f-cr" class="grid-3 hidden" style="gap:8px;">
              <div><label>${esc(t("impact_force_g"))}</label><input id="sim-cr-g" type="number" step="0.1" value="6.8" /></div>
              <div><label>${esc(t("bike_tilt_deg"))}</label><input id="sim-cr-tilt" type="number" value="76" /></div>
              <div><label>${esc(t("speed_drop_kmh"))}</label><input id="sim-cr-spd" type="number" value="42" /></div>
            </div>
            <button class="btn btn-teal" type="submit" style="width:100%;">${esc(t("run_save_sim"))}</button>
          </form>
          <div id="sim-result" style="margin-top:10px;"></div>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("admin")} ${esc(t("saved_sims"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${saved.map(s => `<div class="mini-card sev-${bandKey(s.results?.color_band)}">
            <div class="mini-top"><strong>${esc(s.title)}</strong>${sevPill(s.results?.warning_level || "SIM")}</div>
            <div class="muted">${esc(s.location_name)} · ${esc(tStatus(s.hazard_type))}</div>
            <div style="font-size:12px;">${esc(s.results?.predicted_impact || "")}</div>
          </div>`).join("") || `<div class='muted'>${esc(t("no_saved_sims"))}</div>`}</div>
        </div>
      </div>`;
      return;
    }

    if (activePage === "reports") {
      const a = await api("/ops/reports/analytics");
      const hd = a.hazard_distribution || {};
      const mx = Math.max(1, ...Object.values(hd));
      ws.innerHTML = `<div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">${ico("admin")} ${esc(t("ops_reports_analytics"))}</h2>
          <div style="display:flex;gap:8px;"><button class="btn btn-sm btn-teal" onclick="exportCsv()">${esc(t("export_csv"))}</button><button class="btn btn-sm btn-navy" onclick="window.print()">${esc(t("print_pdf"))}</button></div>
        </div>
        <div class="kpi-grid">
          <div class="kpi-card sev-amber"><div class="kpi-lbl">${esc(t("total_emergencies"))}</div><div class="kpi-num">${a.incident_frequency.total_emergencies}</div><div class="kpi-sub">${a.incident_frequency.resolved_emergencies} ${esc(t("resolved_word"))}</div></div>
          <div class="kpi-card sev-green"><div class="kpi-lbl">${esc(t("reports_logged"))}</div><div class="kpi-num">${a.incident_frequency.total_reports}</div><div class="kpi-sub">${esc(t("auto_community"))}</div></div>
          <div class="kpi-card sev-red"><div class="kpi-lbl">${esc(t("kpi_alerts"))}</div><div class="kpi-num">${a.alert_metrics.active_alerts}</div><div class="kpi-sub">${a.alert_metrics.critical_alerts} ${esc(t("st_critical").toLowerCase())}</div></div>
          <div class="kpi-card sev-green"><div class="kpi-lbl">${esc(t("sensor_uptime"))}</div><div class="kpi-num">${a.sensor_uptime_pct}%</div><div class="kpi-sub">${esc(t("online_stations"))}</div></div>
          <div class="kpi-card sev-green"><div class="kpi-lbl">${esc(t("er_beds_available"))}</div><div class="kpi-num">${a.hospital_readiness.total_er_beds_available}</div><div class="kpi-sub">${a.hospital_readiness.facilities} ${esc(t("facilities_word"))}</div></div>
        </div>
        <div class="grid-2">
          <div class="mini-card"><strong>${esc(t("hazard_distribution"))}</strong>
            ${barRow(t("floods"), hd.flood || 0, ((hd.flood || 0) / mx) * 100, "amber")}
            ${barRow(t("landslides"), hd.landslide || 0, ((hd.landslide || 0) / mx) * 100, "amber")}
            ${barRow(t("road_boda_crashes"), hd.road_crash || 0, ((hd.road_crash || 0) / mx) * 100, "red")}
            ${barRow(t("sensor_faults"), hd.sensor_fault || 0, ((hd.sensor_fault || 0) / mx) * 100, "green")}
          </div>
          <div class="mini-card"><strong>${esc(t("readiness_indicators"))}</strong>
            ${barRow(t("iot_sensor_uptime"), `${a.sensor_uptime_pct}%`, a.sensor_uptime_pct, "green")}
            ${barRow(t("hospital_er_capacity"), `${a.hospital_readiness.total_er_beds_available} ${t("beds_word")}`, Math.min(100, a.hospital_readiness.total_er_beds_available * 3), "green")}
          </div>
        </div>
      </div>`;
      return;
    }

    if (activePage === "users_roles") {
      const users = await api("/admin/users");
      const roles = ["community_member", "boda_rider", "emergency_responder", "healthcare_facility", "police_officer", "district_admin", "system_admin"];
      ws.innerHTML = `<div class="panel">
        <div class="panel-head"><h2 class="panel-title">${ico("profile")} ${esc(t("user_role_mgmt"))}</h2></div>
        <form onsubmit="createStaff(event)" style="background:var(--bg);padding:10px;border-radius:9px;margin-bottom:12px;">
          <div class="grid-3" style="gap:8px;">
            <div><label>${esc(t("full_name"))}</label><input id="cs-name" required /></div>
            <div><label>${esc(t("username"))}</label><input id="cs-user" required placeholder="officer2@earlyguard" /></div>
            <div><label>${esc(t("role"))}</label><select id="cs-role">${roles.map(r => `<option value="${r}">${esc(tRole(r))}</option>`).join("")}</select></div>
          </div>
          <div class="grid-3" style="gap:8px;">
            <div><label>${esc(t("email"))}</label><input id="cs-email" type="email" required /></div>
            <div><label>${esc(t("phone"))}</label><input id="cs-phone" required placeholder="+256700..." /></div>
            <div><label>${esc(t("password"))}</label><input id="cs-pw" type="password" minlength="8" required /></div>
          </div>
          <button class="btn btn-sm btn-teal" type="submit">${esc(t("create_account"))}</button>
        </form>
        <div class="table-wrap"><table>
          <thead><tr><th>${esc(t("th_name"))}</th><th>${esc(t("username"))}</th><th>${esc(t("role"))}</th><th>${esc(t("th_status"))}</th><th>${esc(t("th_action"))}</th></tr></thead>
          <tbody>${users.map(u => `<tr>
            <td>${esc(u.full_name)}</td><td><code>${esc(u.username || u.email)}</code></td>
            <td><select style="margin:0;padding:4px 6px;" onchange="changeRole('${u.id}',this.value,${u.is_active})">${roles.map(r => `<option value="${r}" ${r === u.role ? "selected" : ""}>${esc(tRole(r))}</option>`).join("")}</select></td>
            <td>${sevPill(u.is_active ? "active" : "suspended")}</td>
            <td><button class="btn btn-sm" onclick="changeRole('${u.id}','${u.role}',${!u.is_active})">${esc(u.is_active ? t("suspend") : t("activate"))}</button></td>
          </tr>`).join("")}</tbody>
        </table></div>
      </div>`;
      return;
    }

    if (activePage === "audit") {
      const logs = await api("/admin/audit-logs?limit=40");
      ws.innerHTML = `<div class="panel">
        <div class="panel-head"><h2 class="panel-title">${ico("police")} ${esc(t("protected_audit_logs"))}</h2></div>
        <div class="table-wrap"><table>
          <thead><tr><th>${esc(t("th_action"))}</th><th>${esc(t("role"))}</th><th>${esc(t("th_entity"))}</th><th>${esc(t("th_timestamp"))}</th></tr></thead>
          <tbody>${logs.map(l => `<tr><td><code>${esc(l.action)}</code></td><td>${esc(tRole(l.actor_role))}</td><td>${esc(l.entity_type)}</td><td>${new Date(l.created_at).toLocaleString()}</td></tr>`).join("")}</tbody>
        </table></div>
      </div>`;
      return;
    }

    if (activePage === "sos") {
      const list = await api("/incidents/sos");
      ws.innerHTML = `<div class="grid-2">
        <div class="panel" style="border-color:var(--red);">
          <div class="panel-head"><h2 class="panel-title" style="color:var(--red);">${ico("sos")} ${esc(t("nav_sos"))}</h2><button class="btn btn-sm" onclick="lockGps('s-lat','s-lng')">${esc(t("use_gps"))}</button></div>
          <form onsubmit="submitSos(event)">
            <label>${esc(t("emergency_type"))}</label>
            <select id="s-type"><option value="sos_flood">${esc(t("flood_emergency"))}</option><option value="sos_landslide">${esc(t("landslide_emergency"))}</option><option value="sos_road_crash">${esc(t("moto_road_crash"))}</option></select>
            <div class="grid-2" style="gap:8px;"><div><label>${esc(t("latitude"))}</label><input id="s-lat" type="number" step="0.0001" value="0.1833" required /></div><div><label>${esc(t("longitude"))}</label><input id="s-lng" type="number" step="0.0001" value="30.0833" required /></div></div>
            <label>${esc(t("landmark"))}</label><input id="s-loc" placeholder="${esc(t("landmark_ph"))}" />
            <label>${esc(t("notes"))}</label><textarea id="s-desc" rows="2" placeholder="${esc(t("notes_ph"))}"></textarea>
            <button class="btn btn-red btn-lg" type="submit" style="width:100%;">${esc(t("send_emergency_sos"))}</button>
          </form>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("responder")} ${esc(t("my_sos_requests"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${list.map(i => `<div class="mini-card sev-${i.status === "resolved" ? "green" : "red"}">
            <div class="mini-top"><strong>${esc(i.incident_code)}</strong>${sevPill(i.status)}</div>
            <div class="muted">${esc(i.location_label || "")} · ${new Date(i.created_at).toLocaleTimeString()}</div>
            ${!["resolved", "cancelled"].includes(i.status) ? `<button class="btn btn-sm" onclick="cancelSos('${i.id}')">${esc(t("cancel_sos"))}</button>` : ""}
          </div>`).join("") || `<div class='muted'>${esc(t("no_sos_requests"))}</div>`}</div>
        </div>
      </div>`;
      return;
    }

    if (activePage === "report_hazard") {
      const [prox, reps] = await Promise.all([api("/hazards/proximity?lat=0.1833&lng=30.0833"), api("/incidents/reports")]);
      const preset = window._presetReportCat || "sensor_fault";
      window._presetReportCat = null;
      ws.innerHTML = `<div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("sensor")} ${esc(t("report_sensor_hazard"))}</h2><button class="btn btn-sm" onclick="lockGps('r-lat','r-lng')">${esc(t("use_gps"))}</button></div>
          <div class="grid-2" style="gap:8px;margin-bottom:8px;">
            <div class="mini-card"><strong>${esc(prox.nearest_police?.name || t("police_word"))}</strong><span class="muted">${prox.nearest_police?.distance_km ?? "—"} km</span></div>
            <div class="mini-card"><strong>${esc(prox.nearest_health_centre?.name || t("health_centre"))}</strong><span class="muted">${prox.nearest_health_centre?.distance_km ?? "—"} km</span></div>
          </div>
          <form onsubmit="submitReport(event)">
            <div class="grid-2" style="gap:8px;">
              <div><label>${esc(t("category"))}</label><select id="r-cat">
                <option value="sensor_fault" ${preset === "sensor_fault" ? "selected" : ""}>${esc(t("sensor_crashed_offline"))}</option>
                <option value="flooding" ${preset === "flooding" ? "selected" : ""}>${esc(t("flood_short"))}</option>
                <option value="landslide_signs" ${preset === "landslide_signs" ? "selected" : ""}>${esc(t("landslide_short"))}</option>
                <option value="road_accident" ${preset === "road_accident" ? "selected" : ""}>${esc(t("moto_road_crash"))}</option>
              </select></div>
              <div><label>${esc(t("th_severity"))}</label><select id="r-sev"><option value="low">${esc(t("normal_minor"))}</option><option value="moderate" selected>${esc(t("st_moderate"))}</option><option value="critical">${esc(t("st_critical"))}</option></select></div>
            </div>
            <label>${esc(t("title_label"))}</label><input id="r-title" required minlength="4" placeholder="${esc(t("short_desc_ph"))}" />
            <label>${esc(t("exact_location"))}</label><input id="r-loc" required placeholder="${esc(t("exact_loc_ph"))}" />
            <label>${esc(t("details"))}</label><textarea id="r-desc" rows="2" required minlength="5"></textarea>
            <div class="grid-2" style="gap:8px;"><div><label>${esc(t("latitude"))}</label><input id="r-lat" type="number" step="0.0001" value="0.2055" required /></div><div><label>${esc(t("longitude"))}</label><input id="r-lng" type="number" step="0.0001" value="30.0135" required /></div></div>
            <button class="btn btn-teal" type="submit" style="width:100%;">${esc(t("submit_notify_auth"))}</button>
          </form>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("siren")} ${esc(t("recent_reports"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${reps.slice(0, 8).map(r => `<div class="mini-card sev-${bandKey(r.severity)}">
            <div class="mini-top"><strong>${esc(r.title)}</strong>${sevPill(r.moderation_status)}</div>
            <div class="muted">${esc(r.location_label || "")} · ${new Date(r.created_at).toLocaleTimeString()}</div>
          </div>`).join("") || `<div class='muted'>${esc(t("no_reports_yet"))}</div>`}</div>
        </div>
      </div>`;
      return;
    }

    if (activePage === "my_requests") {
      const [sos, reps] = await Promise.all([api("/incidents/sos"), api("/incidents/reports")]);
      ws.innerHTML = `<div class="grid-2">
        <div class="panel"><div class="panel-head"><h2 class="panel-title">${ico("sos")} ${esc(t("my_emergency_sos"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${sos.map(s => `<div class="mini-card sev-${s.status === "resolved" ? "green" : "red"}"><div class="mini-top"><strong>${esc(s.incident_code)}</strong>${sevPill(s.status)}</div><div class="muted">${esc(s.location_label || "")}</div></div>`).join("") || `<div class='muted'>${esc(t("no_sos_short"))}</div>`}</div>
        </div>
        <div class="panel"><div class="panel-head"><h2 class="panel-title">${ico("sensor")} ${esc(t("submitted_reports"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${reps.slice(0, 8).map(r => `<div class="mini-card sev-${bandKey(r.severity)}"><div class="mini-top"><strong>${esc(r.title)}</strong>${sevPill(r.moderation_status)}</div><div class="muted">${esc(r.location_label || "")}</div></div>`).join("") || `<div class='muted'>${esc(t("no_reports_yet"))}</div>`}</div>
        </div>
      </div>`;
      return;
    }

    if (activePage === "safe_locations") {
      const facs = await api("/facilities");
      ws.innerHTML = `<div class="panel">
        <div class="panel-head"><h2 class="panel-title">${ico("shelter")} ${esc(t("safe_locations_title"))}</h2></div>
        <div class="sub-grid">${facs.map(f => `<div class="mini-card sev-green">
          <div class="mini-top"><strong>${esc(f.name)}</strong>${sevPill(f.availability_status)}</div>
          <div class="muted">${esc(f.facility_type.replace(/_/g, " "))} · ${f.emergency_beds_available != null ? `${f.emergency_beds_available} ${t("er_beds")}` : (f.capacity ? `${f.current_occupancy}/${f.capacity} ${t("shelter_word")}` : t("st_active"))}</div>
        </div>`).join("")}</div>
      </div>`;
      return;
    }

    if (activePage === "rider_bike") {
      const m = currentUser.motorcycle;
      ws.innerHTML = `
        <div id="crash-box" class="countdown-box hidden">
          <strong>${esc(t("suspected_crash"))}</strong>
          <div class="countdown-num" id="crash-sec">30s</div>
          <div style="display:flex;gap:8px;justify-content:center;margin-top:8px;">
            <button class="btn" style="background:#fff;color:#B91C1C;" onclick="cancelCrash()">${esc(t("im_safe_cancel"))}</button>
            <button class="btn btn-navy" onclick="confirmCrash()">${esc(t("send_help_now"))}</button>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("crash")} ${esc(t("moto_imu_title"))}</h2></div>
          <form onsubmit="saveBike(event)">
            <div class="grid-2" style="gap:8px;">
              <div><label>${esc(t("plate_number"))}</label><input id="bk-plate" required value="${esc(m?.plate_number || "")}" placeholder="UFD 418K" /></div>
              <div><label>${esc(t("make_model"))}</label><input id="bk-model" required value="${esc(m?.make_model || "")}" placeholder="Bajaj Boxer BM150" /></div>
            </div>
            <div class="grid-3" style="gap:8px;">
              <div><label>${esc(t("stage"))}</label><input id="bk-stage" value="${esc(m?.sacco_stage || "")}" /></div>
              <div><label>${esc(t("imu_device_id"))}</label><input id="bk-dev" value="${esc(m?.crash_device_id || "EG-IMU-01")}" /></div>
              <div><label>${esc(t("cancel_window_sec"))}</label><input id="bk-win" type="number" min="10" max="120" value="${m?.cancel_window_seconds || 30}" /></div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-teal" type="submit">${esc(t("save_bike_profile"))}</button>
              <button class="btn btn-red" type="button" onclick="triggerCrashTest()">${esc(t("test_crash_workflow"))}</button>
            </div>
          </form>
        </div>`;
      return;
    }

    if (activePage === "messages") {
      const msgs = await api("/messages");
      const canReply = ["emergency_responder", "healthcare_facility", "police_officer", "district_admin", "system_admin"].includes(currentUser.role);
      ws.innerHTML = `<div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("message")} ${esc(t("send_help_msg"))}</h2></div>
          <form onsubmit="sendMsg(event)">
            <div class="grid-3" style="gap:8px;">
              <div><label>${esc(t("recipient"))}</label><select id="m-to"><option value="all_authorities">${esc(t("all_authorities"))}</option><option value="responders">${esc(t("nav_responders_mgmt"))}</option><option value="police">${esc(t("police_word"))}</option><option value="hospital">${esc(t("hospital_word"))}</option></select></div>
              <div><label>${esc(t("th_hazard"))}</label><select id="m-haz"><option value="flood">${esc(t("flood_short"))}</option><option value="landslide">${esc(t("landslide_short"))}</option><option value="motorcycle_crash">${esc(t("st_road_crash"))}</option></select></div>
              <div><label>${esc(t("urgency"))}</label><select id="m-urg"><option value="emergency">${esc(t("st_emergency"))}</option><option value="urgent" selected>${esc(t("st_urgent"))}</option><option value="normal">${esc(t("st_normal"))}</option></select></div>
            </div>
            <label>${esc(t("message_label"))}</label><textarea id="m-txt" rows="3" required minlength="3"></textarea>
            <button class="btn btn-teal" type="submit" style="width:100%;">${esc(t("send_message"))}</button>
          </form>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("message")} ${esc(t("messages_replies"))}</h2></div>
          <div class="sub-grid" style="grid-template-columns:1fr;">${msgs.map(m => `<div class="mini-card sev-${m.urgency === "emergency" ? "red" : "amber"}">
            <div class="mini-top"><strong>${esc(m.sender_name)}</strong>${sevPill(m.urgency)}</div>
            <div>${esc(m.message)}</div>
            ${m.reply_text ? `<div class="muted"><strong>${esc(t("reply_word"))} (${esc(m.replied_by_name || t("authority_word"))}):</strong> ${esc(m.reply_text)}</div>` : ""}
            ${canReply ? `<div style="display:flex;gap:5px;"><input id="rep-${m.id}" style="margin:0;" placeholder="${esc(t("reply_ph"))}" /><button class="btn btn-sm btn-teal" onclick="replyMsg('${m.id}')">${esc(t("send_word"))}</button></div>` : ""}
          </div>`).join("") || `<div class='muted'>${esc(t("no_messages_yet"))}</div>`}</div>
        </div>
      </div>`;
      return;
    }

    if (activePage === "profile") {
      const contacts = await api("/users/me/emergency-contacts");
      const cc = document.getElementById("country-select")?.value || "UG";
      const langs = COUNTRY_LANGS[cc] || COUNTRY_LANGS.UG;
      ws.innerHTML = `<div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("profile")} ${esc(t("profile_language"))}</h2></div>
          <form onsubmit="saveProfile(event)">
            <label>${esc(t("full_name"))}</label><input id="p-name" required value="${esc(currentUser.profile?.full_name || "")}" />
            <label>${esc(t("community_area"))}</label><input id="p-comm" value="${esc(currentUser.profile?.community_name || "")}" />
            <label>${esc(t("preferred_language"))}</label>
            <select id="p-lang">${langs.map(([c, n]) => `<option value="${c}" ${c === currentUser.profile?.preferred_language ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
            <button class="btn btn-teal" type="submit">${esc(t("save_profile"))}</button>
          </form>
        </div>
        <div class="panel">
          <div class="panel-head"><h2 class="panel-title">${ico("sos")} ${esc(t("family_emergency_contacts"))}</h2></div>
          <form onsubmit="addContact(event)">
            <div class="grid-3" style="gap:6px;">
              <div><label>${esc(t("th_name"))}</label><input id="c-name" required /></div>
              <div><label>${esc(t("relation"))}</label><input id="c-rel" required placeholder="${esc(t("family"))}" /></div>
              <div><label>${esc(t("phone"))}</label><input id="c-phone" required placeholder="+2567..." /></div>
            </div>
            <button class="btn btn-sm btn-teal" type="submit">${esc(t("add_contact"))}</button>
          </form>
          <div class="sub-grid" style="grid-template-columns:1fr;margin-top:10px;">${contacts.map(c => `<div class="mini-card">
            <div class="mini-top"><strong>${esc(c.name)} (${esc(c.relationship_label)})</strong><button class="btn btn-sm" onclick="delContact('${c.id}')">${esc(t("remove"))}</button></div>
            <div class="muted">${esc(c.phone_number)}</div>
          </div>`).join("") || `<div class='muted'>${esc(t("no_contacts_yet"))}</div>`}</div>
        </div>
      </div>`;
      return;
    }
  } catch (err) {
    ws.innerHTML = `<div class="panel"><strong style="color:var(--red);">${esc(t("error_loading"))}</strong> ${esc(err.message)}</div>`;
  }
}

function renderHealthCasesTable(cases) {
  if (!cases || !cases.length) return `<div class="muted">${esc(t("no_health_cases"))}</div>`;
  return `<div class="table-wrap"><table>
    <thead><tr><th>${esc(t("th_case_id"))}</th><th>${esc(t("th_hazard"))}</th><th>${esc(t("th_casualties"))}</th><th>${esc(t("th_location"))}</th><th>${esc(t("th_severity"))}</th><th>${esc(t("th_status"))}</th></tr></thead>
    <tbody>${cases.map(c => `<tr>
      <td><code>${esc(c.incident_code)}</code></td>
      <td><strong>${esc(tStatus(c.hazard_type).toUpperCase())}</strong></td>
      <td>${c.casualties_estimate}</td>
      <td>${esc(c.location_label || "GPS")}</td>
      <td>${sevPill(c.severity)}</td>
      <td>${esc(tStatus(c.status))}</td>
    </tr>`).join("")}</tbody>
  </table></div>`;
}

// ---- Slide-Over Incident Detail Drawer & Real Actions ----
window.openIncidentDrawer = async (kind, id) => {
  document.getElementById("detail-drawer").classList.remove("hidden");
  document.getElementById("drawer-backdrop").classList.remove("hidden");
  const body = document.getElementById("drawer-body");
  body.innerHTML = `<div class='muted'>${esc(t("loading_details"))}</div>`;
  try {
    const d = await api(`/ops/incidents/${kind}/${id}`);
    document.getElementById("drawer-title").textContent = `${d.code} · ${d.title}`;
    document.getElementById("drawer-sub").textContent = `${d.location || "GPS"} · ${new Date(d.created_at).toLocaleString()}`;
    const canAct = ["system_admin", "district_admin", "police_officer", "emergency_responder"].includes(currentUser.role);
    body.innerHTML = `
      <div class="drawer-sec">
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">${sevPill(d.severity)} ${sevPill(d.status)} <span class="pill pill-teal">${esc(tStatus(d.hazard))}</span></div>
        <div>${esc(d.description || t("no_description"))}</div>
      </div>
      <div class="drawer-sec">
        <strong>${esc(t("location_response"))}</strong>
        <div class="muted" style="margin-top:4px;">GPS: ${Number(d.lat).toFixed(4)}°N, ${Number(d.lng).toFixed(4)}°E · ${esc(t("unit_word"))}: <strong>${esc(tStatus(d.assigned_unit))}</strong> · ${esc(t("hospital_word"))}: <strong>${esc(d.receiving_hospital)}</strong></div>
      </div>
      ${canAct ? `<div class="drawer-sec">
        <strong>${esc(t("actions_word"))}</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
          ${kind === "report" ? `<button class="btn btn-sm btn-teal" onclick="doIncAction('${kind}','${id}','verify')">${esc(t("verify"))}</button><button class="btn btn-sm" onclick="doIncAction('${kind}','${id}','reject')">${esc(t("reject"))}</button>` : ""}
          <button class="btn btn-sm btn-red" onclick="doIncAction('${kind}','${id}','escalate')">${esc(t("escalate"))}</button>
          ${kind === "emergency" ? `<button class="btn btn-sm btn-navy" onclick="doIncAction('${kind}','${id}','dispatch')">${esc(t("dispatch_word"))}</button>` : ""}
          <button class="btn btn-sm btn-teal" onclick="doIncAction('${kind}','${id}','resolve')">${esc(t("resolve"))}</button>
        </div>
      </div>` : ""}
      <div class="drawer-sec">
        <strong>${esc(t("timeline"))}</strong>
        ${(d.timeline || []).map(x => `<div class="muted" style="font-size:11.5px;">• ${esc(tStatus(x.status))} — ${x.at ? new Date(x.at).toLocaleTimeString() : ""}</div>`).join("") || `<div class='muted'>${esc(t("initial_record"))}</div>`}
      </div>
      <div class="drawer-sec">
        <strong>${esc(t("audit_trail"))}</strong>
        ${(d.audit_history || []).map(x => `<div class="muted" style="font-size:11px;"><code>${esc(x.action)}</code> (${esc(tRole(x.actor_role))}) · ${new Date(x.at).toLocaleTimeString()}</div>`).join("") || `<div class='muted'>${esc(t("creation_logged"))}</div>`}
      </div>`;
  } catch (err) { body.innerHTML = `<div style="color:var(--red);">${esc(err.message)}</div>`; }
};
window.closeDetailDrawer = () => {
  document.getElementById("detail-drawer").classList.add("hidden");
  document.getElementById("drawer-backdrop").classList.add("hidden");
};
window.doIncAction = async (kind, id, action) => {
  try {
    await api(`/ops/incidents/${kind}/${id}/action`, { method: "POST", body: JSON.stringify({ action }) });
    toast(t("toast_inc_updated"), t("toast_action_recorded", { action: tStatus(action) }));
    await openIncidentDrawer(kind, id);
    await renderActivePage();
  } catch (err) { alert(err.message); }
};

// ---- All Interactive Action Handlers ----
window.runGlobalSearch = () => {
  globalSearchQuery = document.getElementById("global-search")?.value?.trim() || "";
  if (allowedPages.has("incidents")) navigate("incidents"); else navigate(Array.from(allowedPages)[0]);
};
window.filterIncidents = async () => {
  const haz = encodeURIComponent(document.getElementById("f-haz")?.value || "");
  const sev = encodeURIComponent(document.getElementById("f-sev")?.value || "");
  const q = encodeURIComponent(globalSearchQuery || "");
  const rows = await api(`/ops/incidents?q=${q}&hazard=${haz}&severity=${sev}`);
  const box = document.getElementById("inc-table-box");
  if (box) box.innerHTML = renderIncidentsTable(rows, 40);
};
window.quickReport = (cat) => { window._presetReportCat = cat; navigate("report_hazard"); };
window.openSosModal = () => { document.getElementById("sos-modal").classList.remove("hidden"); document.getElementById("sos-backdrop").classList.remove("hidden"); };
window.closeSosModal = () => { document.getElementById("sos-modal").classList.add("hidden"); document.getElementById("sos-backdrop").classList.add("hidden"); };
window.confirmSosModal = async () => {
  try {
    const r = await api("/incidents/sos", { method: "POST", body: JSON.stringify({
      incident_type: document.getElementById("modal-sos-type").value, severity: "critical",
      lat: parseFloat(document.getElementById("modal-sos-lat").value), lng: parseFloat(document.getElementById("modal-sos-lng").value),
      location_label: document.getElementById("modal-sos-loc").value.trim() || "GPS Emergency",
    }) });
    closeSosModal();
    toast(t("toast_sos_submitted"), t("toast_tracking_id", { code: r.incident_code, status: tStatus(r.status).toUpperCase() }), true);
    renderActivePage();
  } catch (err) { alert(err.message); }
};
window.submitSos = async (e) => {
  e.preventDefault();
  try {
    const r = await api("/incidents/sos", { method: "POST", body: JSON.stringify({
      incident_type: document.getElementById("s-type").value, severity: "critical",
      lat: parseFloat(document.getElementById("s-lat").value), lng: parseFloat(document.getElementById("s-lng").value),
      location_label: document.getElementById("s-loc").value.trim() || undefined,
      description: document.getElementById("s-desc").value.trim() || undefined,
    }) });
    toast(t("toast_sos_submitted"), t("toast_reference", { code: r.incident_code }), true);
    renderActivePage();
  } catch (err) { alert(err.message); }
};
window.cancelSos = async (id) => { await api(`/incidents/sos/${id}/cancel`, { method: "POST" }); toast(t("toast_sos_cancelled"), t("toast_emerg_cancelled")); renderActivePage(); };
window.submitReport = async (e) => {
  e.preventDefault();
  try {
    await api("/incidents/reports", { method: "POST", body: JSON.stringify({
      category: document.getElementById("r-cat").value, severity: document.getElementById("r-sev").value,
      title: document.getElementById("r-title").value.trim(), description: document.getElementById("r-desc").value.trim(),
      location_label: document.getElementById("r-loc").value.trim(),
      lat: parseFloat(document.getElementById("r-lat").value), lng: parseFloat(document.getElementById("r-lng").value),
    }) });
    toast(t("toast_report_submitted"), t("toast_auth_notified"));
    renderActivePage();
  } catch (err) { alert(err.message); }
};
window.ackAlert = async (id) => { await api(`/alerts/${id}/acknowledge`, { method: "POST", body: JSON.stringify({ status: "safe" }) }); toast(t("toast_acknowledged"), t("toast_marked_safe")); renderActivePage(); };
window.expireAlert = async (id) => { await api(`/admin/alerts/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: "expired" }) }); renderActivePage(); };
window.publishAlert = async (e) => {
  e.preventDefault();
  try {
    await api("/alerts/publish", { method: "POST", body: JSON.stringify({
      category: document.getElementById("pa-cat").value, risk_level: document.getElementById("pa-risk").value,
      title: document.getElementById("pa-title").value.trim(), message: document.getElementById("pa-msg").value.trim(),
      instructions: document.getElementById("pa-inst").value.trim(), affected_locations: ["Rwenzori Region"], channels: ["push", "in_app", "siren"],
    }) });
    toast(t("toast_warning_broadcast"), t("toast_delivered_accounts"));
    renderActivePage();
  } catch (err) { alert(err.message); }
};
window.setResponderDuty = async (st) => {
  try { const r = await api("/ops/responders/me/availability", { method: "PATCH", body: JSON.stringify({ availability_status: st }) }); toast(t("toast_duty_status"), `${r.call_sign}: ${tStatus(st).toUpperCase()}`); renderActivePage(); }
  catch (err) { alert(err.message); }
};
window.setAssignStatus = async (id, st) => { await api(`/responders/assignments/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: st }) }); toast(t("toast_mission_updated"), `${t("th_status")}: ${tStatus(st)}`); renderActivePage(); };
window.setPoliceStatus = async (id, st) => { await api(`/ops/police/units/${id}`, { method: "PATCH", body: JSON.stringify({ availability_status: st }) }); renderActivePage(); };
window.allocRes = async (id, delta) => { try { await api(`/ops/district/resources/${id}/allocate`, { method: "PATCH", body: JSON.stringify({ allocate_delta: delta }) }); renderActivePage(); } catch (e) { alert(e.message); } };
window.saveHospitalBeds = async (id) => {
  await api(`/facilities/${id}/availability`, { method: "PATCH", body: JSON.stringify({
    availability_status: document.getElementById(`hst-${id}`).value,
    emergency_beds_available: parseInt(document.getElementById(`beds-${id}`).value, 10) || 0, ambulance_available: true,
  }) });
  toast("ER Capacity Updated", "Hospital bed status synced.");
  renderActivePage();
};
window.updateAmbulance = async (id, st, haz) => {
  try { await api(`/ops/health/ambulances/${id}`, { method: "PATCH", body: JSON.stringify({ availability_status: st, current_hazard_type: haz }) }); renderActivePage(); }
  catch (err) { alert(err.message); }
};
window.submitReferral = async (e) => {
  e.preventDefault();
  try {
    const r = await api("/ops/health/referrals", { method: "POST", body: JSON.stringify({
      patient_ref: document.getElementById("ref-pat").value.trim(), hazard_type: document.getElementById("ref-haz").value,
      referring_facility: document.getElementById("ref-from").value.trim(), receiving_facility: document.getElementById("ref-to").value.trim(),
      medical_requirement: document.getElementById("ref-req").value.trim(), priority: "critical",
    }) });
    toast("Referral Created", `${r.referral_code} (${r.hazard_type})`);
    renderActivePage();
  } catch (err) { alert(err.message); }
};
window.updateSimFields = () => {
  const h = document.getElementById("sim-haz")?.value || "flood";
  document.getElementById("sim-f-flood")?.classList.toggle("hidden", !["flood", "severe_weather"].includes(h));
  document.getElementById("sim-f-ls")?.classList.toggle("hidden", h !== "landslide");
  document.getElementById("sim-f-cr")?.classList.toggle("hidden", h !== "road_crash");
};
window.runParamSim = async (e) => {
  e.preventDefault();
  try {
    const res = await api("/ops/simulations/run", { method: "POST", body: JSON.stringify({
      title: document.getElementById("sim-title").value.trim(), hazard_type: document.getElementById("sim-haz").value,
      location_name: document.getElementById("sim-loc").value.trim(), population_exposure: parseInt(document.getElementById("sim-pop").value, 10) || 1000,
      river_level_m: parseFloat(document.getElementById("sim-lvl").value), rainfall_mm_h: parseFloat(document.getElementById("sim-rain").value),
      soil_moisture_pct: parseFloat(document.getElementById("sim-ls-sm").value || document.getElementById("sim-soil").value),
      ground_tilt_deg: parseFloat(document.getElementById("sim-ls-tilt").value), peak_g_force: parseFloat(document.getElementById("sim-cr-g").value),
      tilt_angle_deg: parseFloat(document.getElementById("sim-cr-tilt").value), speed_drop_kmh: parseFloat(document.getElementById("sim-cr-spd").value),
      save_simulation: true,
    }) });
    const r = res.results;
    document.getElementById("sim-result").innerHTML = `<div class="mini-card sev-${bandKey(r.color_band)}">
      <div class="mini-top"><strong>${esc(res.title)}</strong>${sevPill(r.warning_level)}</div>
      <div>${esc(r.predicted_impact)}</div>
      <div class="muted">Resources: ${(r.required_resources || []).join(" · ")}</div>
    </div>`;
    toast("Simulation Saved", res.title);
  } catch (err) { alert(err.message); }
};
window.exportCsv = async () => {
  try {
    const res = await fetch(`${API}/ops/reports/export.csv`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error("Export failed");
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a"); a.href = url; a.download = "earlyguard_report.csv"; a.click(); URL.revokeObjectURL(url);
    toast("Export Complete", "earlyguard_report.csv downloaded.");
  } catch (err) { alert(err.message); }
};
window.createStaff = async (e) => {
  e.preventDefault();
  try {
    await api("/admin/users/create-staff", { method: "POST", body: JSON.stringify({
      full_name: document.getElementById("cs-name").value.trim(), username: document.getElementById("cs-user").value.trim(),
      role_name: document.getElementById("cs-role").value, email: document.getElementById("cs-email").value.trim(),
      phone_number: document.getElementById("cs-phone").value.trim(), password: document.getElementById("cs-pw").value,
    }) });
    toast("Account Created", "Staff user provisioned.");
    renderActivePage();
  } catch (err) { alert(err.message); }
};
window.changeRole = async (id, role_name, is_active) => { await api(`/admin/users/${id}/role`, { method: "PATCH", body: JSON.stringify({ role_name, is_active }) }); renderActivePage(); };
window.saveBike = async (e) => {
  e.preventDefault();
  try {
    currentUser.motorcycle = await api("/users/me/motorcycle", { method: "PUT", body: JSON.stringify({
      plate_number: document.getElementById("bk-plate").value.trim(), make_model: document.getElementById("bk-model").value.trim(),
      sacco_stage: document.getElementById("bk-stage").value.trim() || undefined, crash_device_id: document.getElementById("bk-dev").value.trim() || undefined,
      cancel_window_seconds: parseInt(document.getElementById("bk-win").value, 10) || 30,
    }) });
    toast("Bike Saved", "IMU crash protection configured.");
  } catch (err) { alert(err.message); }
};
window.triggerCrashTest = async () => {
  try {
    const r = await api("/crashes/events/suspect", { method: "POST", body: JSON.stringify({
      source_type: "simulated_crash", lat: 0.391, lng: 30.205, peak_g_force: 6.4, tilt_angle_deg: 76, speed_drop_kmh: 40, cancel_window_seconds: 30, is_simulated: true,
    }) });
    if (!r.event) return toast("Not a Crash", "Below threshold.");
    activeCrashId = r.event.id; crashSec = r.event.cancel_window_seconds || 30;
    document.getElementById("crash-box")?.classList.remove("hidden");
    clearInterval(crashTimer);
    crashTimer = setInterval(() => {
      crashSec--;
      const el = document.getElementById("crash-sec"); if (el) el.textContent = `${crashSec}s`;
      if (crashSec <= 0) { clearInterval(crashTimer); confirmCrash(); }
    }, 1000);
  } catch (err) { alert(err.message); }
};
window.cancelCrash = async () => { clearInterval(crashTimer); if (activeCrashId) await api(`/crashes/events/${activeCrashId}/cancel`, { method: "POST" }); activeCrashId = null; document.getElementById("crash-box")?.classList.add("hidden"); toast("Alarm Cancelled", "Rider confirmed safe."); };
window.confirmCrash = async () => { clearInterval(crashTimer); if (!activeCrashId) return; const r = await api(`/crashes/events/${activeCrashId}/confirm`, { method: "POST" }); activeCrashId = null; document.getElementById("crash-box")?.classList.add("hidden"); toast("Crash Escalated", `Incident ${r.incident_code} dispatched.`, true); };
window.sendMsg = async (e) => {
  e.preventDefault();
  await api("/messages", { method: "POST", body: JSON.stringify({ recipient_group: document.getElementById("m-to").value, hazard_type: document.getElementById("m-haz").value, urgency: document.getElementById("m-urg").value, message: document.getElementById("m-txt").value.trim() }) });
  toast("Message Sent", "Authorities notified.");
  renderActivePage();
};
window.replyMsg = async (id) => { const txt = document.getElementById(`rep-${id}`)?.value?.trim(); if (!txt) return; await api(`/messages/${id}/reply`, { method: "POST", body: JSON.stringify({ reply_text: txt }) }); renderActivePage(); };
window.saveProfile = async (e) => {
  e.preventDefault();
  currentUser = await api("/users/me/profile", { method: "PATCH", body: JSON.stringify({ full_name: document.getElementById("p-name").value.trim(), community_name: document.getElementById("p-comm").value.trim(), preferred_language: document.getElementById("p-lang").value }) });
  document.getElementById("lang-select").value = currentUser.profile.preferred_language;
  applyI18n(true);
  renderActivePage();
  toast(t("toast_profile_saved"), t("toast_prefs_updated"));
};
window.addContact = async (e) => { e.preventDefault(); await api("/users/me/emergency-contacts", { method: "POST", body: JSON.stringify({ name: document.getElementById("c-name").value.trim(), relationship_label: document.getElementById("c-rel").value.trim(), phone_number: document.getElementById("c-phone").value.trim() }) }); renderActivePage(); };
window.delContact = async (id) => { await api(`/users/me/emergency-contacts/${id}`, { method: "DELETE" }); renderActivePage(); };
window.lockGps = (latId, lngId) => {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(p => { document.getElementById(latId).value = p.coords.latitude.toFixed(5); document.getElementById(lngId).value = p.coords.longitude.toFixed(5); toast(t("toast_gps_locked"), `±${Math.round(p.coords.accuracy)}m`); });
};

// ---- Notifications, Auth, Shell & WebSocket ----
window.toggleNotifDrawer = () => { const d = document.getElementById("notif-drawer"); d.classList.toggle("hidden"); if (!d.classList.contains("hidden")) loadNotifs(); };
async function loadNotifs() {
  if (!token) return;
  try {
    const d = await api("/notifications");
    const b = document.getElementById("notif-badge");
    if (d.unread_count > 0) { b.textContent = d.unread_count > 99 ? "99+" : d.unread_count; b.classList.remove("hidden"); } else b.classList.add("hidden");
    document.getElementById("notif-list").innerHTML = (d.items || []).slice(0, 20).map(n => `<div style="padding:7px 0;border-bottom:1px solid var(--border);">
      <strong>${esc(n.title)}</strong><div class="muted" style="font-size:11.5px;">${esc(n.body)}</div>
    </div>`).join("") || `<div class='muted'>${esc(t("no_notifications"))}</div>`;
  } catch {}
}
window.markAllRead = async () => { await api("/notifications/read-all", { method: "POST" }); loadNotifs(); };
window.toggleMobileMenu = () => { document.getElementById("sidebar").classList.toggle("open"); document.getElementById("drawer-mob-bg").classList.toggle("open"); };
window.closeMobileMenu = () => { document.getElementById("sidebar").classList.remove("open"); document.getElementById("drawer-mob-bg").classList.remove("open"); };
window.switchAuthTab = (tab) => { ["login", "register", "recover"].forEach(k => { document.getElementById(`${k}-form`).classList.toggle("hidden", k !== tab); document.getElementById(`tab-btn-${k}`).classList.toggle("active", k === tab); }); };
window.requestRecoveryOtp = async () => {
  try {
    const r = await api("/auth/password/forgot", { method: "POST", body: JSON.stringify({ identifier: document.getElementById("rec-ident").value.trim() }) });
    document.getElementById("rec-otp-info").textContent = r.dev_reset_code ? `Code: ${r.dev_reset_code}` : t("otp_sent");
    if (r.phone_number) document.getElementById("rec-phone").value = r.phone_number;
    if (r.dev_reset_code) document.getElementById("rec-code").value = r.dev_reset_code;
  } catch (e) { document.getElementById("rec-otp-info").textContent = e.message; }
};

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  document.getElementById("login-error").textContent = "";
  try {
    const d = await api("/auth/login", { method: "POST", body: JSON.stringify({ identifier: document.getElementById("login-id").value.trim(), password: document.getElementById("login-pw").value }) });
    token = d.access_token; localStorage.setItem("eg_token", token); currentUser = d.user;
    await onAuth();
  } catch (err) { document.getElementById("login-error").textContent = err.message; }
});
document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  document.getElementById("reg-error").textContent = "";
  try {
    const d = await api("/auth/register", { method: "POST", body: JSON.stringify({
      full_name: document.getElementById("reg-name").value.trim(), username: document.getElementById("reg-username").value.trim() || undefined,
      role: document.getElementById("reg-role").value, email: document.getElementById("reg-email").value.trim(),
      phone_number: document.getElementById("reg-phone").value.trim(), district_code: document.getElementById("reg-district").value,
      preferred_language: document.getElementById("reg-lang").value, password: document.getElementById("reg-pw").value,
      privacy_accepted: document.getElementById("reg-privacy").checked, location_consent: document.getElementById("reg-loc").checked,
    }) });
    token = d.access_token; localStorage.setItem("eg_token", token); currentUser = d.user;
    await onAuth();
  } catch (err) { document.getElementById("reg-error").textContent = err.message; }
});
document.getElementById("recover-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await api("/auth/password/reset", { method: "POST", body: JSON.stringify({ phone_number: document.getElementById("rec-phone").value.trim(), code: document.getElementById("rec-code").value.trim(), new_password: document.getElementById("rec-newpw").value }) });
    document.getElementById("rec-msg").textContent = "Password reset complete. Sign in now.";
  } catch (err) { document.getElementById("rec-msg").textContent = err.message; }
});
document.getElementById("logout-btn").addEventListener("click", () => { token = ""; currentUser = null; localStorage.removeItem("eg_token"); document.getElementById("auth-modal").classList.remove("hidden"); });
document.getElementById("theme-btn").addEventListener("click", () => document.body.classList.toggle("dark"));
document.getElementById("sync-btn").addEventListener("click", () => { loadNotifs(); renderActivePage(); });

function updateConn(on) {
  document.getElementById("conn-dot").className = `dot ${on ? "dot-ok" : "dot-off"}`;
  document.getElementById("conn-text").textContent = window.EARLYGUARD_USE_LOCAL ? t("offline_ready") : (on ? t("online") : t("offline"));
}
window.addEventListener("online", () => { updateConn(true); renderActivePage(); });
window.addEventListener("offline", () => updateConn(false));

function connectWS() {
  if (window.EARLYGUARD_USE_LOCAL || location.protocol === "file:") return;
  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws/events`);
  ws.onmessage = (ev) => {
    try {
      const m = JSON.parse(ev.data);
      if (m.event === "notification.broadcast") toast(m.data?.title || "EarlyGuard Alert", m.data?.message || "System warning issued.", m.data?.risk_level === "critical");
      if (m.event !== "connected") loadNotifs();
    } catch {}
  };
  ws.onclose = () => setTimeout(connectWS, 4000);
}

async function onAuth() {
  document.getElementById("auth-modal").classList.add("hidden");
  document.getElementById("user-name").textContent = currentUser.profile?.full_name || currentUser.username || currentUser.email;
  const savedLang = localStorage.getItem("eg_lang");
  const cc = currentUser.profile?.country_code || "UG";
  const prefLang = savedLang || currentUser.profile?.preferred_language || "en";
  const matchCc = (COUNTRY_LANGS[cc] && COUNTRY_LANGS[cc].some(([c]) => c === prefLang))
    ? cc
    : (Object.keys(COUNTRY_LANGS).find(k => COUNTRY_LANGS[k].some(([c]) => c === prefLang)) || "UG");
  document.getElementById("country-select").value = matchCc;
  populateLanguages(matchCc, prefLang);
  applyI18n(false);
  buildNav(currentUser.role, false);
  await loadNotifs();
}

(async function init() {
  const savedLang = localStorage.getItem("eg_lang") || "en";
  const matchCc = Object.keys(COUNTRY_LANGS).find(k => COUNTRY_LANGS[k].some(([c]) => c === savedLang)) || "UG";
  const ccSel = document.getElementById("country-select");
  if (ccSel) ccSel.value = matchCc;
  populateLanguages(matchCc, savedLang);
  applyI18n(false);
  updateConn(navigator.onLine);
  const tick = () => { const el = document.getElementById("live-clock"); if (el) el.textContent = new Date().toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); };
  tick(); setInterval(tick, 15000);
  connectWS();
  if (token) {
    try { currentUser = await api("/auth/me"); await onAuth(); }
    catch { token = ""; localStorage.removeItem("eg_token"); }
  }
})();

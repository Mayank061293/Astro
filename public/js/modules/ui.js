/* ================= THEME ================= */

const pageTitle = document.getElementById("pageTitle");
let systemThemeListenerAttached = false;
const nativeAlert = window.alert.bind(window);
let toastContainer = null;

function getToastContainer(){
  if(toastContainer && document.body.contains(toastContainer)){
    return toastContainer;
  }

  toastContainer = document.getElementById("appToastStack");
  if(!toastContainer){
    toastContainer = document.createElement("div");
    toastContainer.id = "appToastStack";
    toastContainer.className = "app-toast-stack";
    toastContainer.setAttribute("aria-live", "polite");
    toastContainer.setAttribute("aria-atomic", "false");
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

function inferToastType(message, type){
  if(type){
    return type;
  }

  const text = String(message || "").toLowerCase();
  if(text.includes("error") || text.includes("unable") || text.includes("not found") || text.includes("denied") || text.includes("nahi ho pa")){
    return "error";
  }
  if(text.includes("select") || text.includes("enter") || text.includes("please") || text.includes("required")){
    return "warning";
  }
  return "success";
}

function notify(message, type = "", options = {}){
  const text = String(message || "").trim();
  if(!text){
    return null;
  }

  if(!document.body){
    nativeAlert(text);
    return null;
  }

  const toastType = inferToastType(text, type);
  const stack = getToastContainer();
  const toast = document.createElement("div");
  toast.className = `app-toast ${toastType}`;
  toast.setAttribute("role", toastType === "error" ? "alert" : "status");

  const title = options.title || (
    toastType === "error" ? "Action needed" :
    toastType === "warning" ? "Please check" :
    "Success"
  );

  toast.innerHTML = `
    <div class="app-toast-mark"></div>
    <div class="app-toast-body">
      <strong>${escapeToastText(title)}</strong>
      <span>${escapeToastText(text)}</span>
    </div>
    <button type="button" class="app-toast-close" aria-label="Dismiss notification">x</button>
  `;

  const closeToast = () => {
    toast.classList.add("leaving");
    window.setTimeout(() => toast.remove(), 180);
  };

  toast.querySelector(".app-toast-close")?.addEventListener("click", closeToast);
  stack.appendChild(toast);
  window.setTimeout(closeToast, options.duration || (toastType === "error" ? 6500 : 4200));
  return toast;
}

function escapeToastText(value){
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

window.notify = notify;
window.alert = function(message){
  notify(message);
};

const WORLD_CLOCK_STORAGE_KEY = "astroWorldClockPreferences";
const WORLD_CLOCK_DEFAULTS = ["Asia/Dubai", "America/Chicago", "Asia/Kolkata"];
const WORLD_CLOCKS = {
  "India": [
    { city:"Delhi", timezone:"Asia/Kolkata" },
    { city:"Mumbai", timezone:"Asia/Kolkata" },
    { city:"Kolkata", timezone:"Asia/Kolkata" },
    { city:"Chennai", timezone:"Asia/Kolkata" },
    { city:"Bengaluru", timezone:"Asia/Kolkata" }
  ],
  "United Arab Emirates": [
    { city:"Dubai", timezone:"Asia/Dubai" },
    { city:"Abu Dhabi", timezone:"Asia/Dubai" },
    { city:"Sharjah", timezone:"Asia/Dubai" }
  ],
  "United States": [
    { city:"New York", timezone:"America/New_York" },
    { city:"Chicago", timezone:"America/Chicago" },
    { city:"Denver", timezone:"America/Denver" },
    { city:"Phoenix", timezone:"America/Phoenix" },
    { city:"Los Angeles", timezone:"America/Los_Angeles" },
    { city:"Anchorage", timezone:"America/Anchorage" },
    { city:"Honolulu", timezone:"Pacific/Honolulu" }
  ],
  "United Kingdom": [
    { city:"London", timezone:"Europe/London" },
    { city:"Manchester", timezone:"Europe/London" },
    { city:"Birmingham", timezone:"Europe/London" }
  ],
  "Canada": [
    { city:"Toronto", timezone:"America/Toronto" },
    { city:"Vancouver", timezone:"America/Vancouver" },
    { city:"Calgary", timezone:"America/Edmonton" },
    { city:"Montreal", timezone:"America/Toronto" }
  ],
  "Australia": [
    { city:"Sydney", timezone:"Australia/Sydney" },
    { city:"Melbourne", timezone:"Australia/Melbourne" },
    { city:"Brisbane", timezone:"Australia/Brisbane" },
    { city:"Perth", timezone:"Australia/Perth" },
    { city:"Adelaide", timezone:"Australia/Adelaide" }
  ],
  "Singapore": [
    { city:"Singapore", timezone:"Asia/Singapore" }
  ],
  "Japan": [
    { city:"Tokyo", timezone:"Asia/Tokyo" },
    { city:"Osaka", timezone:"Asia/Tokyo" }
  ],
  "China": [
    { city:"Shanghai", timezone:"Asia/Shanghai" },
    { city:"Beijing", timezone:"Asia/Shanghai" },
    { city:"Hong Kong", timezone:"Asia/Hong_Kong" }
  ],
  "Thailand": [
    { city:"Bangkok", timezone:"Asia/Bangkok" }
  ],
  "Malaysia": [
    { city:"Kuala Lumpur", timezone:"Asia/Kuala_Lumpur" }
  ],
  "Indonesia": [
    { city:"Jakarta", timezone:"Asia/Jakarta" },
    { city:"Bali", timezone:"Asia/Makassar" }
  ],
  "Nepal": [
    { city:"Kathmandu", timezone:"Asia/Kathmandu" }
  ],
  "Pakistan": [
    { city:"Karachi", timezone:"Asia/Karachi" },
    { city:"Lahore", timezone:"Asia/Karachi" }
  ],
  "Bangladesh": [
    { city:"Dhaka", timezone:"Asia/Dhaka" }
  ],
  "Saudi Arabia": [
    { city:"Riyadh", timezone:"Asia/Riyadh" },
    { city:"Jeddah", timezone:"Asia/Riyadh" }
  ],
  "Qatar": [
    { city:"Doha", timezone:"Asia/Qatar" }
  ],
  "Oman": [
    { city:"Muscat", timezone:"Asia/Muscat" }
  ],
  "Germany": [
    { city:"Berlin", timezone:"Europe/Berlin" },
    { city:"Munich", timezone:"Europe/Berlin" }
  ],
  "France": [
    { city:"Paris", timezone:"Europe/Paris" }
  ],
  "Italy": [
    { city:"Rome", timezone:"Europe/Rome" },
    { city:"Milan", timezone:"Europe/Rome" }
  ],
  "Spain": [
    { city:"Madrid", timezone:"Europe/Madrid" },
    { city:"Barcelona", timezone:"Europe/Madrid" }
  ],
  "Netherlands": [
    { city:"Amsterdam", timezone:"Europe/Amsterdam" }
  ],
  "Switzerland": [
    { city:"Zurich", timezone:"Europe/Zurich" }
  ],
  "Turkey": [
    { city:"Istanbul", timezone:"Europe/Istanbul" }
  ],
  "Russia": [
    { city:"Moscow", timezone:"Europe/Moscow" }
  ],
  "South Africa": [
    { city:"Johannesburg", timezone:"Africa/Johannesburg" },
    { city:"Cape Town", timezone:"Africa/Johannesburg" }
  ],
  "Egypt": [
    { city:"Cairo", timezone:"Africa/Cairo" }
  ],
  "Kenya": [
    { city:"Nairobi", timezone:"Africa/Nairobi" }
  ],
  "Brazil": [
    { city:"Sao Paulo", timezone:"America/Sao_Paulo" },
    { city:"Rio de Janeiro", timezone:"America/Sao_Paulo" }
  ],
  "Mexico": [
    { city:"Mexico City", timezone:"America/Mexico_City" }
  ],
  "Argentina": [
    { city:"Buenos Aires", timezone:"America/Argentina/Buenos_Aires" }
  ],
  "New Zealand": [
    { city:"Auckland", timezone:"Pacific/Auckland" }
  ]
};
const FALLBACK_WORLD_TIMEZONES = [
  "Africa/Cairo", "Africa/Johannesburg", "Africa/Lagos", "Africa/Nairobi",
  "America/Anchorage", "America/Argentina/Buenos_Aires", "America/Bogota", "America/Chicago",
  "America/Denver", "America/Los_Angeles", "America/Mexico_City", "America/New_York",
  "America/Phoenix", "America/Sao_Paulo", "America/Toronto", "America/Vancouver",
  "Asia/Baghdad", "Asia/Bangkok", "Asia/Dhaka", "Asia/Dubai", "Asia/Hong_Kong",
  "Asia/Jakarta", "Asia/Jerusalem", "Asia/Karachi", "Asia/Kathmandu", "Asia/Kolkata",
  "Asia/Kuala_Lumpur", "Asia/Manila", "Asia/Riyadh", "Asia/Seoul", "Asia/Shanghai",
  "Asia/Singapore", "Asia/Taipei", "Asia/Tokyo",
  "Australia/Adelaide", "Australia/Brisbane", "Australia/Melbourne", "Australia/Perth", "Australia/Sydney",
  "Europe/Amsterdam", "Europe/Berlin", "Europe/Istanbul", "Europe/London", "Europe/Madrid",
  "Europe/Moscow", "Europe/Paris", "Europe/Rome", "Europe/Zurich",
  "Pacific/Auckland", "Pacific/Fiji", "Pacific/Honolulu"
];

function getWorldTimeZones(){
  if(Intl.supportedValuesOf){
    try{
      const zones = Intl.supportedValuesOf("timeZone");
      if(Array.isArray(zones) && zones.length){
        return zones;
      }
    }catch(error){
      console.warn("Timezone list unavailable, using fallback", error);
    }
  }
  return FALLBACK_WORLD_TIMEZONES;
}

const WORLD_TIMEZONES = getWorldTimeZones().map(timezone => {
  const parts = timezone.split("/");
  const region = parts[0] || "Other";
  const city = (parts[parts.length - 1] || timezone).replace(/_/g, " ");
  const countryHint = parts.length > 2 ? parts[1].replace(/_/g, " ") : region;
  return {
    region,
    city,
    countryHint,
    timezone,
    label:`${city} (${timezone})`,
    searchText:`${timezone} ${region} ${countryHint} ${city}`.toLowerCase()
  };
}).sort((a, b) => a.label.localeCompare(b.label));


function getWorldClockPreferences(){
  try{
    const saved = JSON.parse(localStorage.getItem(WORLD_CLOCK_STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  }catch(error){
    return [];
  }
}

function saveWorldClockPreferences(){
  const preferences = [1, 2, 3].map((clockNumber) => {
    const countrySelect = document.querySelector(`.world-clock-country[data-clock="${clockNumber}"]`);
    const citySelect = document.querySelector(`.world-clock-city[data-clock="${clockNumber}"]`);
    return {
      country: countrySelect?.value || "",
      timezone: citySelect?.value || ""
    };
  });
  localStorage.setItem(WORLD_CLOCK_STORAGE_KEY, JSON.stringify(preferences));
}

function updateWorldClockCities(clockNumber, preferredTimezone = ""){
  const countrySelect = document.querySelector(`.world-clock-country[data-clock="${clockNumber}"]`);
  const citySelect = document.querySelector(`.world-clock-city[data-clock="${clockNumber}"]`);
  if(!countrySelect || !citySelect){
    return;
  }

  const cities = WORLD_CLOCKS[countrySelect.value] || [];
  const selectedTimezone = preferredTimezone || citySelect.value || cities[0]?.timezone || "";

  citySelect.innerHTML = cities.map((item, index) => `
    <option value="${item.timezone}" ${item.timezone === selectedTimezone || (!selectedTimezone && index === 0) ? "selected" : ""}>${item.city}</option>
  `).join("");

  if(!citySelect.value && cities.length){
    citySelect.value = cities[0].timezone;
  }

  saveWorldClockPreferences();
  renderWorldClocks();
}

function applySavedWorldClocks(){
  document.querySelectorAll(".world-clock-country").forEach(select => {
    const clockNumber = Number(select.dataset.clock || 0);
    const defaultTimezone = WORLD_CLOCK_DEFAULTS[clockNumber - 1] || "Asia/Kolkata";
    const defaultCountry = Object.keys(WORLD_CLOCKS).find(country =>
      WORLD_CLOCKS[country].some(city => city.timezone === defaultTimezone)
    ) || "India";
    select.innerHTML = Object.keys(WORLD_CLOCKS).map(country => `
      <option value="${country}" ${country === defaultCountry ? "selected" : ""}>${country}</option>
    `).join("");
  });

  const preferences = getWorldClockPreferences();
  [1, 2, 3].forEach((clockNumber) => {
    const countrySelect = document.querySelector(`.world-clock-country[data-clock="${clockNumber}"]`);
    const saved = preferences[clockNumber - 1] || {};
    const savedTimezone = saved.timezone || WORLD_CLOCK_DEFAULTS[clockNumber - 1] || "";
    const savedCountry = WORLD_CLOCKS[saved.country]
      ? saved.country
      : (Object.keys(WORLD_CLOCKS).find(country =>
          WORLD_CLOCKS[country].some(city => city.timezone === savedTimezone)
        ) || countrySelect?.value || "India");
    if(countrySelect){
      countrySelect.value = savedCountry;
    }
    updateWorldClockCities(clockNumber, savedTimezone);
  });
}

function handleWorldClockCityChange(){
  saveWorldClockPreferences();
  renderWorldClocks();
}

function closeWorldClockPopups(){
  document.querySelectorAll(".world-clock-popup").forEach((popup) => {
    popup.classList.add("hidden");
  });
  const backdrop = document.getElementById("worldClockBackdrop");
  if(backdrop){
    backdrop.classList.add("hidden");
  }
}

function toggleWorldClockPopup(clockNumber){
  const target = document.getElementById(`worldClockPopup${clockNumber}`);
  if(!target){
    return;
  }

  const shouldOpen = target.classList.contains("hidden");
  closeWorldClockPopups();
  if(shouldOpen){
    const backdrop = document.getElementById("worldClockBackdrop");
    if(backdrop){
      backdrop.classList.remove("hidden");
    }
    target.classList.remove("hidden");
  }
}

function renderWorldClocks(){
  [1, 2, 3].forEach((clockNumber) => {
    const countrySelect = document.querySelector(`.world-clock-country[data-clock="${clockNumber}"]`);
    const citySelect = document.querySelector(`.world-clock-city[data-clock="${clockNumber}"]`);
    const labelNode = document.getElementById(`worldClockLabel${clockNumber}`);
    const timeNode = document.getElementById(`worldClockTime${clockNumber}`);
    const dateNode = document.getElementById(`worldClockDate${clockNumber}`);

    if(!countrySelect || !citySelect || !timeNode || !dateNode || !citySelect.value){
      return;
    }

    const selectedCity = citySelect.options[citySelect.selectedIndex]?.textContent || "";
    if(labelNode){
      labelNode.textContent = selectedCity || countrySelect.value;
    }

    const now = new Date();
    timeNode.textContent = new Intl.DateTimeFormat("en-GB", {
      timeZone: citySelect.value,
      hour:"2-digit",
      minute:"2-digit",
      second:"2-digit",
      hour12:true
    }).format(now);
    dateNode.textContent = `${countrySelect.value} | ` +
      new Intl.DateTimeFormat("en-GB", {
        timeZone: citySelect.value,
        day:"2-digit",
        month:"short",
        year:"numeric"
      }).format(now);
  });
}

function updateThemeUI(mode){
  const appearanceLabel = document.getElementById("appearanceLabel");
  const effectiveMode = getEffectiveTheme(mode);

  if(appearanceLabel){
    appearanceLabel.innerText =
      mode === "system"
        ? `System (${effectiveMode === "light" ? "Light" : "Dark"})`
        : effectiveMode === "light"
          ? "Light"
          : "Dark";
  }

  document.querySelectorAll("[data-theme-choice]").forEach(button => {
    button.classList.toggle("active", button.dataset.themeChoice === mode);
  });
}

function getEffectiveTheme(mode){
  if(mode === "system"){
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }

  return mode === "light" ? "light" : "dark";
}

function setThemeMode(mode){
  document.body.classList.remove("dark-mode", "light-mode");
  document.body.classList.add(getEffectiveTheme(mode) === "light" ? "light-mode" : "dark-mode");
  localStorage.setItem("astroThemeMode", mode);
  updateThemeUI(mode);
  closeProfileMenu();
}

function handleSystemThemeChange(){
  const savedMode = localStorage.getItem("astroThemeMode") || "dark";
  if(savedMode === "system"){
    setThemeMode("system");
  }
}

if(!systemThemeListenerAttached){
  window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", handleSystemThemeChange);
  systemThemeListenerAttached = true;
}

function toggleThemeFromMenu(){
  const savedMode = localStorage.getItem("astroThemeMode") || "dark";
  const nextMode = getEffectiveTheme(savedMode) === "light" ? "dark" : "light";
  setThemeMode(nextMode);
}

const savedThemeMode = localStorage.getItem("astroThemeMode") || "dark";
setThemeMode(savedThemeMode);

/* ================= NAV ================= */

const lazyScriptPromises = {};

function loadScriptOnce(src){
  if(lazyScriptPromises[src]){
    return lazyScriptPromises[src];
  }

  const existing = Array.from(document.scripts).find(script => script.getAttribute("src") === src);
  if(existing){
    lazyScriptPromises[src] = Promise.resolve();
    return lazyScriptPromises[src];
  }

  lazyScriptPromises[src] = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Unable to load ${src}`));
    document.body.appendChild(script);
  });

  return lazyScriptPromises[src];
}

async function loadAstrologySectionScripts(id){
  if(id === "ephemeris"){
    await loadScriptOnce("js/modules/ephemeris.js?v=20260621a");
    return;
  }

  if(id === "jyotish-hub"){
    await loadScriptOnce("js/modules/jyotish-hub.js?v=20260608a");
    return;
  }

  if(id === "kundli-report"){
    await loadScriptOnce("vendor/astronomy.browser.min.js");
    await loadScriptOnce("js/modules/astro-office-report.js?v=20260423a");
    await loadScriptOnce("js/modules/kundli-report.js?v=20260607a");
    return;
  }

  if(id === "match-making"){
    await loadScriptOnce("vendor/astronomy.browser.min.js");
    await loadScriptOnce("js/modules/match-making.js?v=20260607a");
  }
}

async function openDailyPanchangFromNav(event){
  await runSingleAction("daily-panchang-open", event, async () => {
    await loadAstrologySectionScripts("jyotish-hub");
    if(typeof window.openDailyPanchangPopup === "function"){
      await window.openDailyPanchangPopup();
    }
  });
}

function unlockPageScroll(){
  if(document.body){
    document.body.style.overflow = "";
    document.body.style.position = "";
  }
  if(document.documentElement){
    document.documentElement.style.overflow = "";
  }
}

function resetTransientOverlaysForNavigation(){
  if(typeof closeAllClientWorkspaceModals === "function"){
    closeAllClientWorkspaceModals();
  }else{
    document.querySelectorAll(".client-workspace-modal").forEach(modal => {
      modal.classList.add("hidden");
    });
  }

  const taskPopup = document.getElementById("taskDetailsPopup");
  if(taskPopup){
    taskPopup.classList.add("hidden");
  }

  const dailyPanchangModal = document.getElementById("dailyPanchangModal");
  if(dailyPanchangModal){
    dailyPanchangModal.classList.add("hidden");
  }

  const planetTimelineModal = document.getElementById("planetTimelineModal");
  if(planetTimelineModal){
    planetTimelineModal.classList.add("hidden");
  }

  unlockPageScroll();
}

function getActionButtonFromEvent(event){
  const target = event?.currentTarget || event?.target;
  return target?.closest ? target.closest("button") : null;
}

async function runSingleAction(key, event, action){
  window.astroActionLocks = window.astroActionLocks || {};
  if(window.astroActionLocks[key]){
    return null;
  }

  const button = getActionButtonFromEvent(event);
  const originalText = button?.textContent || "";
  window.astroActionLocks[key] = true;
  if(button){
    button.disabled = true;
    button.dataset.originalText = originalText;
    button.textContent = "Processing...";
  }

  try{
    return await action();
  }finally{
    window.astroActionLocks[key] = false;
    if(button){
      button.disabled = false;
      button.textContent = button.dataset.originalText || originalText;
      delete button.dataset.originalText;
    }
  }
}

window.runSingleAction = runSingleAction;
window.openDailyPanchangFromNav = openDailyPanchangFromNav;

function showSection(id){
  if(id === "astro-office"){
    id = "kundli-report";
  }

  resetTransientOverlaysForNavigation();

  document.querySelectorAll(".section")
    .forEach(s => s.classList.remove("active"));

  const section = document.getElementById(id);

  if(section){
    section.classList.add("active");
  }

  requestAnimationFrame(unlockPageScroll);

  document.querySelectorAll(".quick-tab").forEach(tab => {
    const target = tab.getAttribute("onclick") || "";
    const isActive = target.includes(`showSection('${id}')`);
    tab.classList.toggle("active", isActive);
  });

  document.querySelectorAll(".sidebar .nav-btn").forEach(button => {
    const target = button.getAttribute("onclick") || "";
    button.classList.toggle("active", target.includes(`showSection('${id}')`));
  });

  document.querySelectorAll(".sidebar-group-content").forEach(group => {
    const hasActiveNav = group.querySelector(".nav-btn.active");
    if(hasActiveNav){
      group.classList.remove("hidden");
      const header = group.previousElementSibling;
      if(header){
        header.classList.add("open");
      }
    }
  });

  if(pageTitle){
    const titles = {
      "quick-access": "Quick Access",
      home: "Dashboard",
      client: "Client Records",
      tasks: "Tasks",
      reports: "Reports",
      "audit-logs": "Audit Logs",
      birthday: "Birthdays",
      bulk: "Bulk Messaging",
      registration: "Registration Data",
      "service-data": "Service Data",
      "kundli-report": "Kundli Report",
      "match-making": "Match Making",
      "jyotish-hub": "Jyotish Hub",
      ephemeris: "Ephemeris",
      calendar: "Calendar"
    };

    pageTitle.innerText = titles[id] || "Dashboard";
  }

  if(id === "birthday"){
    setTimeout(()=>{
      loadTodayBirthdays();
    },100);
  }

  if(id === "home"){
    setTimeout(()=>{
      if(typeof loadDashboard === "function"){
        loadDashboard();
      }
    },100);
  }

  if(id === "jyotish-hub"){
    setTimeout(async ()=>{
      await loadAstrologySectionScripts(id);
      if(typeof loadJyotishHub === "function"){
        loadJyotishHub();
      }
    },100);
  }

  if(id === "bulk"){
    setTimeout(()=>{
      loadBulkClients();
    },100);
  }

  if(id === "registration"){
    setTimeout(()=>{
      if(typeof loadRegistration === "function"){
        loadRegistration("month");
      }
    },100);
  }

  if(id === "service-data"){
    setTimeout(()=>{
      if(typeof loadServiceData === "function"){
        loadServiceData("month");
      }
    },100);
  }

  if(id === "tasks"){
    setTimeout(()=>{
    loadTasks();
    },100);
  }

  if(id === "reports"){
    setTimeout(()=>{
      if(typeof loadAccountsModule === "function"){
        loadAccountsModule().catch(console.error);
      }else if(typeof loadInvoicesAndAccounting === "function"){
        loadInvoicesAndAccounting().catch(console.error);
      }
    },100);
  }

  if(id === "calendar"){
    setTimeout(()=>{
    loadCalendar();
    },100);
  }

  if(id === "ephemeris"){
    setTimeout(async ()=>{
    await loadAstrologySectionScripts(id);
    if(typeof loadEphemerisModule === "function"){
      loadEphemerisModule();
    }
    },100);
  }

  if(id === "kundli-report"){
    setTimeout(async ()=>{
    await loadAstrologySectionScripts(id);
    if(typeof loadKundliReportModule === "function"){
      loadKundliReportModule();
    }
    },100);
  }

  if(id === "match-making"){
    setTimeout(async ()=>{
    await loadAstrologySectionScripts(id);
    if(typeof loadMatchMakingModule === "function"){
      loadMatchMakingModule();
    }
    },100);
  }

  if(id === "audit-logs"){
    setTimeout(()=>{
      if(typeof renderAccessControl === "function"){
        renderAccessControl();
      }
      if(typeof loadAuditLogs === "function"){
        loadAuditLogs();
      }
    },100);
  }
}

function bootDashboardUi(){
  applyAdminProfileUi();
  const startupSection =
    window.location.hash ? window.location.hash.replace("#", "") : localStorage.getItem("astroOpenSection");

  if(startupSection){
    localStorage.removeItem("astroOpenSection");
    if(document.getElementById(startupSection)){
      showSection(startupSection);
    }else{
      showSection("home");
    }
  }else{
    showSection("home");
  }
}

function formatRoleLabel(role){
  return String(role || "owner")
    .replace(/-/g, " ")
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function applyAdminProfileUi(){
  const profile = window.currentAdminUser || currentAdminUser || {};
  const displayName = profile.displayName || "Bharat Patni";
  const roleLabel = formatRoleLabel(profile.role || currentAdminRole || "owner");

  const adminDisplayName = document.getElementById("adminDisplayName");
  const adminRoleLabel = document.getElementById("adminRoleLabel");
  const profileDisplayName = document.getElementById("profileDisplayName");
  const profileRoleLabel = document.getElementById("profileRoleLabel");

  if(adminDisplayName) adminDisplayName.textContent = displayName;
  if(adminRoleLabel) adminRoleLabel.textContent = `${roleLabel} account`;
  if(profileDisplayName) profileDisplayName.textContent = displayName;
  if(profileRoleLabel) profileRoleLabel.textContent = roleLabel;

  document.body.dataset.adminRole = (profile.role || currentAdminRole || "owner");
}

if(document.body?.id === "mainBody" && !window.astroAuthReady){
  window.addEventListener("astro-auth-ready", bootDashboardUi, { once:true });
}else{
  bootDashboardUi();
}

function logout(){
if(window.firebase && firebase.auth){
firebase.auth().signOut().finally(()=>{
window.location.href="index.html";
});
return;
}
window.location.href="index.html";
}

function toggleProfileMenu(event){
  if(event){
    event.stopPropagation();
  }

  const menu = document.getElementById("profileMenu");
  if(!menu) return;

  menu.classList.toggle("hidden");
}

function closeProfileMenu(){
  const menu = document.getElementById("profileMenu");
  if(menu){
    menu.classList.add("hidden");
  }
}

function toggleSidebarGroup(groupId){
  const group = document.getElementById(groupId);
  const header = document.querySelector(`[data-sidebar-group="${groupId}"]`);
  if(!group){
    return;
  }
  const willOpen = group.classList.contains("hidden");
  group.classList.toggle("hidden", !willOpen);
  if(header){
    header.classList.toggle("open", willOpen);
  }
}

function openSettingsPanel(){
  const panel = document.getElementById("settingsPanel");
  if(panel){
    panel.classList.remove("hidden");
  }
  closeProfileMenu();
}

function closeSettingsPanel(){
  const panel = document.getElementById("settingsPanel");
  if(panel){
    panel.classList.add("hidden");
  }
}

document.addEventListener("click", function(event){
  const menu = document.getElementById("profileMenu");
  const trigger = document.querySelector(".profile-trigger");
  const settingsPanel = document.getElementById("settingsPanel");

  if(menu && !menu.classList.contains("hidden")){
    const clickedInsideMenu = menu.contains(event.target);
    const clickedTrigger = trigger && trigger.contains(event.target);

    if(!clickedInsideMenu && !clickedTrigger){
      closeProfileMenu();
    }
  }

  if(settingsPanel && event.target === settingsPanel){
    closeSettingsPanel();
  }

  if(!event.target.closest(".world-clock-card") && !event.target.closest(".world-clock-popup")){
    closeWorldClockPopups();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const watchBar = document.querySelector(".topbar-watch-nav");
  const topbar = document.querySelector(".topbar");
  const topbarActions = document.querySelector(".topbar-actions");
  if(watchBar && topbar && topbarActions){
    watchBar.classList.remove("topbar-watch-nav");
    watchBar.classList.add("topbar-watch-inline");
    topbar.insertBefore(watchBar, topbarActions);
  }
  applySavedWorldClocks();
  renderWorldClocks();
  renderStopwatch();
  window.setInterval(renderWorldClocks, 1000);
});

window.updateWorldClockCities = updateWorldClockCities;
window.renderWorldClocks = renderWorldClocks;
window.handleWorldClockCityChange = handleWorldClockCityChange;
window.toggleWorldClockPopup = toggleWorldClockPopup;
window.closeWorldClockPopups = closeWorldClockPopups;
window.toggleSidebarGroup = toggleSidebarGroup;
window.toggleStopwatch = toggleStopwatch;
window.resetStopwatch = resetStopwatch;





let stopwatchElapsedMs = 0;
let stopwatchRunning = false;
let stopwatchInterval = null;
let stopwatchLastTickMs = 0;

function formatStopwatch(ms){
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function renderStopwatch(){
  const display = document.getElementById("stopwatchDisplay");
  const toggleBtn = document.getElementById("stopwatchToggleBtn");
  if(display){
    display.textContent = formatStopwatch(stopwatchElapsedMs);
  }
  if(toggleBtn){
    toggleBtn.textContent = stopwatchRunning ? "Pause" : "Start";
  }
}

function stopStopwatchInterval(){
  if(stopwatchInterval){
    clearInterval(stopwatchInterval);
    stopwatchInterval = null;
  }
}

function startStopwatchInterval(){
  stopStopwatchInterval();
  stopwatchLastTickMs = Date.now();
  stopwatchInterval = window.setInterval(() => {
    const now = Date.now();
    stopwatchElapsedMs += now - stopwatchLastTickMs;
    stopwatchLastTickMs = now;
    renderStopwatch();
  }, 200);
}

function toggleStopwatch(){
  stopwatchRunning = !stopwatchRunning;
  if(stopwatchRunning){
    startStopwatchInterval();
  }else{
    stopStopwatchInterval();
  }
  renderStopwatch();
}

function resetStopwatch(){
  stopwatchElapsedMs = 0;
  stopwatchRunning = false;
  stopStopwatchInterval();
  renderStopwatch();
}



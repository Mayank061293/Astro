const ASTRO_OFFICE_INSTALL_PATH = "D:\\OneDrive - Bharat Patni Astrologer\\Computers\\HP Laptop\\Astrocomp\\ASOF2025";
const ASTRO_OFFICE_PDF_PATH = "D:\\OneDrive - Bharat Patni Astrologer\\Computers\\HP Laptop\\Astrocomp\\ASOF2025\\pdf";
const ASTRO_OFFICE_BRIDGE_URL = "http://127.0.0.1:8765";

let astroOfficeModuleLoaded = false;
let astroOfficeRecentFiles = [];
let astroOfficePreviewUrl = null;
let astroOfficeGenerationJobId = null;
let astroOfficeGenerationPollHandle = null;
let astroOfficeGenerationInFlight = false;

function normalizeClientFolderName(name){
  return (name || "")
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findClientByName(name, clients){
  const normalized = (name || "").trim().toLowerCase();
  if(!normalized) return null;

  return clients.find(client => (client.fullName || "").trim().toLowerCase() === normalized) || null;
}

function setAstroOfficeStatus(message, type = "info"){
  const status = document.getElementById("astroOfficeStatus");
  if(!status) return;

  status.className = `astro-office-status ${type}`;
  status.textContent = message || "";
}

function setAstroOfficeBridgeStatus(message, type = "info"){
  const status = document.getElementById("astroOfficeBridgeStatus");
  if(!status) return;

  status.className = `astro-office-status ${type}`;
  status.textContent = message || "";
}

function setAstroOfficeGenerateStatus(message, type = "info"){
  const status = document.getElementById("astroOfficeGenerateStatus");
  if(!status) return;

  status.className = `astro-office-status ${type}`;
  status.textContent = message || "";
}

function setAstroOfficeGenerateBusy(isBusy){
  astroOfficeGenerationInFlight = !!isBusy;
  const button = document.getElementById("astroOfficeGenerateBtn");
  if(!button) return;
  button.disabled = astroOfficeGenerationInFlight;
  button.textContent = astroOfficeGenerationInFlight ? "Generating..." : "Generate Exact PDF Now";
}

function renderAstroOfficeSelectedFiles(files){
  const container = document.getElementById("astroOfficeSelectedFiles");
  if(!container) return;

  if(!files || !files.length){
    container.innerHTML = "No file selected";
    return;
  }

  container.innerHTML = files.map(file => `
    <div class="astro-office-file-pill">
      <strong>${file.name}</strong>
      <span>${(file.size / 1024 / 1024).toFixed(2)} MB</span>
    </div>
  `).join("");
}

function inferReportTypeFromName(name){
  const value = (name || "").toLowerCase();
  if(value.includes("matching")) return "matching";
  if(value.includes("transit") || value.includes("year")) return "transit";
  return "horoscope";
}

function renderAstroOfficeRecentPdfs(files){
  const container = document.getElementById("astroOfficeRecentPdfs");
  if(!container) return;

  astroOfficeRecentFiles = files || [];

  if(!astroOfficeRecentFiles.length){
    container.innerHTML = `<div class="astro-office-empty">Recent Astro Office PDF nahi mili.</div>`;
    return;
  }

  container.innerHTML = astroOfficeRecentFiles.map(file => `
    <div class="astro-office-recent-item">
      <div class="astro-office-recent-meta">
        <strong>${file.name}</strong>
        <span>${file.modifiedLabel} - ${file.sizeLabel} - ${file.kindLabel}</span>
      </div>
      <div class="astro-office-actions">
        <button type="button" onclick="previewAstroOfficeBridgePdf('${encodeURIComponent(file.name)}')">Preview</button>
        <button type="button" onclick="importAstroOfficeBridgePdf('${encodeURIComponent(file.name)}')">Attach To Client</button>
      </div>
    </div>
  `).join("");
}

function renderAstroOfficeSuggestedPdfs(files){
  const container = document.getElementById("astroOfficeSuggestedPdfs");
  if(!container) return;

  if(!files || !files.length){
    container.innerHTML = `<div class="astro-office-empty">Current request ke liye koi suggested PDF nahi mili.</div>`;
    return;
  }

  container.innerHTML = files.map(file => `
    <div class="astro-office-recent-item astro-office-suggested-item">
      <div class="astro-office-recent-meta">
        <strong>${file.name}</strong>
        <span>${file.modifiedLabel} - ${file.sizeLabel} - Score ${file.matchScore}</span>
      </div>
      <div class="astro-office-actions">
        <button type="button" onclick="previewAstroOfficeBridgePdf('${encodeURIComponent(file.name)}')">Preview</button>
        <button type="button" onclick="importAstroOfficeBridgePdf('${encodeURIComponent(file.name)}')">Attach To Client</button>
      </div>
    </div>
  `).join("");
}

async function astroOfficeBridgeFetch(path, options = {}){
  const response = await fetch(`${ASTRO_OFFICE_BRIDGE_URL}${path}`, options);
  if(!response.ok){
    const message = await response.text();
    throw new Error(message || `Bridge request failed: ${response.status}`);
  }
  return response;
}

async function checkAstroOfficeBridge(){
  try{
    const response = await astroOfficeBridgeFetch("/health");
    const data = await response.json();
    setAstroOfficeBridgeStatus(`Bridge connected. Astro Office ${data.app_running ? "running" : "available"} at ${data.install_path}.`, "success");
  }catch(error){
    setAstroOfficeBridgeStatus("Bridge connect nahi ho rahi. `python scripts/astro_office_bridge.py` run kijiye.", "error");
  }
}

async function launchAstroOfficeApp(){
  try{
    await astroOfficeBridgeFetch("/launch", {
      method: "POST"
    });
    setAstroOfficeBridgeStatus("Astro Office launch command bhej diya gaya hai.", "success");
  }catch(error){
    setAstroOfficeBridgeStatus("Astro Office launch nahi ho paya. Bridge status check kijiye.", "error");
  }
}

async function openAstroOfficePdfFolder(){
  try{
    await astroOfficeBridgeFetch("/open-pdf-folder", {
      method: "POST"
    });
    setAstroOfficeBridgeStatus("Astro Office PDF folder open command bhej diya gaya hai.", "success");
  }catch(error){
    setAstroOfficeBridgeStatus("PDF folder open nahi ho paya. Bridge status check kijiye.", "error");
  }
}

async function loadAstroOfficeRecentPdfs(){
  const container = document.getElementById("astroOfficeRecentPdfs");
  if(container){
    container.innerHTML = `<div class="astro-office-empty">Loading recent Astro Office PDFs...</div>`;
  }

  try{
    const response = await astroOfficeBridgeFetch("/pdfs?limit=20");
    const data = await response.json();
    renderAstroOfficeRecentPdfs(data.files || []);
    setAstroOfficeBridgeStatus(`Recent PDF sync ready. ${data.files?.length || 0} file mili.`, "success");
  }catch(error){
    renderAstroOfficeRecentPdfs([]);
    setAstroOfficeBridgeStatus("Recent PDFs load nahi hui. Bridge run kijiye aur phir refresh kijiye.", "error");
  }
}

async function loadAstroOfficeModule(){
  const installEl = document.getElementById("astroOfficeInstallPath");
  const pdfEl = document.getElementById("astroOfficePdfPath");

  if(installEl){
    installEl.textContent = ASTRO_OFFICE_INSTALL_PATH;
  }

  if(pdfEl){
    pdfEl.textContent = ASTRO_OFFICE_PDF_PATH;
  }

  if(!astroOfficeModuleLoaded){
    const list = document.getElementById("astroOfficeClientsList");
    if(list){
      const clients = await getAllClientsCached();
      list.innerHTML = clients
        .filter(client => client.fullName)
        .sort((a, b) => a.fullName.localeCompare(b.fullName))
        .map(client => `<option value="${client.fullName.replace(/"/g, "&quot;")}"></option>`)
        .join("");
    }

    astroOfficeModuleLoaded = true;
  }

  syncAstroOfficeFolderFromType();
  renderAstroOfficeSelectedFiles(document.getElementById("astroOfficeFiles")?.files);
  setAstroOfficeStatus("Astro Office exact-PDF import ready.");
  setAstroOfficeGenerateStatus("Portal generation form ready.");
  checkAstroOfficeBridge();
}

function syncAstroOfficeFolderFromType(){
  const reportType = document.getElementById("astroOfficeReportType");
  const targetFolder = document.getElementById("astroOfficeTargetFolder");
  if(!reportType || !targetFolder) return;

  const mapping = {
    horoscope: "Horoscope",
    matching: "MatchMaking",
    transit: "Horoscope",
    other: "Media"
  };

  targetFolder.value = mapping[reportType.value] || "Horoscope";
  handleAstroOfficeTargetFolderChange();
}

function handleAstroOfficeTargetFolderChange(){
  const targetFolder = document.getElementById("astroOfficeTargetFolder");
  const subFolderInput = document.getElementById("astroOfficeMatchSubFolder");
  if(!targetFolder || !subFolderInput) return;
  subFolderInput.style.display = targetFolder.value === "MatchMaking" ? "block" : "none";
}

function previewAstroOfficeFiles(){
  const files = Array.from(document.getElementById("astroOfficeFiles")?.files || []);
  renderAstroOfficeSelectedFiles(files);
  if(files.length){
    setAstroOfficeStatus(`${files.length} Astro Office PDF selected. Ready to upload.`);
  }else{
    setAstroOfficeStatus("No file selected.", "warning");
  }
}

function resetAstroOfficeForm(){
  const clientName = document.getElementById("astroOfficeClientName");
  if(clientName){
    clientName.value = "";
  }

  const language = document.getElementById("astroOfficeLanguage");
  if(language){
    language.value = "Hindi";
  }

  const reportType = document.getElementById("astroOfficeReportType");
  if(reportType){
    reportType.value = "horoscope";
  }

  syncAstroOfficeFolderFromType();

  const fileInput = document.getElementById("astroOfficeFiles");
  if(fileInput){
    fileInput.value = "";
  }

  renderAstroOfficeSelectedFiles([]);
  setAstroOfficeStatus("Form reset.");
}

function collectAstroOfficeGeneratePayload(){
  return {
    name: document.getElementById("astroGenerateName")?.value?.trim() || "",
    gender: document.getElementById("astroGenerateGender")?.value || "Male",
    dateOfBirth: document.getElementById("astroGenerateDob")?.value || "",
    timeOfBirth: document.getElementById("astroGenerateTob")?.value || "",
    birthCountry: document.getElementById("astroGenerateCountry")?.value?.trim() || "",
    birthPlace: document.getElementById("astroGeneratePlace")?.value?.trim() || "",
    latitude: document.getElementById("astroGenerateLat")?.value?.trim() || "",
    longitude: document.getElementById("astroGenerateLng")?.value?.trim() || "",
    timezone: document.getElementById("astroGenerateTimezone")?.value?.trim() || "+05:30",
    language: document.getElementById("astroGenerateLanguage")?.value || "Hindi",
    ayanamsa: document.getElementById("astroGenerateAyanamsa")?.value || "CP",
    chartStyle: document.getElementById("astroGenerateChartStyle")?.value || "North"
  };
}

async function saveAstroOfficeGenerateRequest(){
  const payload = collectAstroOfficeGeneratePayload();

  if(!payload.name || !payload.dateOfBirth || !payload.timeOfBirth || !payload.birthPlace){
    setAstroOfficeGenerateStatus("Name, DOB, TOB, aur Birth Place bharna zaroori hai.", "error");
    return;
  }

  try{
    await astroOfficeBridgeFetch("/request", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    setAstroOfficeGenerateStatus("Inputs bridge ko save ho gaye. Next automation pass yehi payload use karega.", "success");
    loadAstroOfficeSuggestedPdfs();
  }catch(error){
    setAstroOfficeGenerateStatus("Generate request bridge ko save nahi hua. Bridge status check kijiye.", "error");
  }
}

async function autoResolveAstroOfficePdf(){
  const payload = collectAstroOfficeGeneratePayload();

  if(!payload.name || !payload.dateOfBirth || !payload.timeOfBirth || !payload.birthPlace){
    setAstroOfficeGenerateStatus("Auto resolve se pehle Name, DOB, TOB, aur Birth Place bharna zaroori hai.", "error");
    return;
  }

  try{
    setAstroOfficeGenerateStatus("Exact Astro Office PDF resolve ki ja rahi hai...", "info");
    const response = await astroOfficeBridgeFetch("/resolve", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    renderAstroOfficeSuggestedPdfs(data.files || []);

    const clientNameInput = document.getElementById("astroOfficeClientName");
    if(clientNameInput && !clientNameInput.value?.trim()){
      clientNameInput.value = payload.name;
    }

    if(data.file?.name){
      await previewAstroOfficeBridgePdf(encodeURIComponent(data.file.name));
      setAstroOfficeGenerateStatus(`Exact PDF mil gayi: ${data.file.name}. Preview ready.`, "success");
    }else{
      setAstroOfficeGenerateStatus("Is request ke liye exact PDF abhi nahi mili. Suggested files panel check kijiye ya native generation continue kijiye.", "warning");
    }
  }catch(error){
    setAstroOfficeGenerateStatus(`Auto resolve fail hua: ${error.message}`, "error");
  }
}

async function generateAstroOfficeExactPdf(){
  const payload = collectAstroOfficeGeneratePayload();

  if(astroOfficeGenerationInFlight){
    setAstroOfficeGenerateStatus("Ek generation already chal rahi hai. Preview ya status ka wait kijiye.", "warning");
    return;
  }

  if(!payload.name || !payload.dateOfBirth || !payload.timeOfBirth || !payload.birthPlace){
    setAstroOfficeGenerateStatus("Generate se pehle Name, DOB, TOB, aur Birth Place bharna zaroori hai.", "error");
    return;
  }

  try{
    setAstroOfficeGenerateBusy(true);
    if(astroOfficeGenerationPollHandle){
      clearInterval(astroOfficeGenerationPollHandle);
      astroOfficeGenerationPollHandle = null;
    }

    setAstroOfficeGenerateStatus("Background generation start ho rahi hai. Aap isi portal par kaam continue kar sakte ho...", "info");
    const response = await astroOfficeBridgeFetch("/native/generate-pdf-async", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    astroOfficeGenerationJobId = data.job?.id || null;

    if(!astroOfficeGenerationJobId){
      setAstroOfficeGenerateStatus("Background generation job start nahi hui.", "error");
      return;
    }

    let pollCount = 0;
    let fallbackPreviewShown = false;
    astroOfficeGenerationPollHandle = setInterval(async () => {
      pollCount += 1;
      try{
        const jobResponse = await astroOfficeBridgeFetch(`/native/generation-job/${astroOfficeGenerationJobId}`);
        const jobData = await jobResponse.json();
        const job = jobData.job || {};
        const status = job.status || "queued";

        if(status === "queued" || status === "running"){
          if(!fallbackPreviewShown && pollCount >= 6){
            fallbackPreviewShown = true;
            setAstroOfficeGenerateStatus("Background generation abhi chal rahi hai. Tab tak best exact preview load ki ja rahi hai...", "warning");
            autoResolveAstroOfficePdf();
            return;
          }
          setAstroOfficeGenerateStatus(`Background generation chal rahi hai... ${pollCount * 2}s`, "info");
          return;
        }

        clearInterval(astroOfficeGenerationPollHandle);
        astroOfficeGenerationPollHandle = null;
        setAstroOfficeGenerateBusy(false);

        if(status === "completed"){
          const result = job.result || {};
          if(result.file?.name){
            renderAstroOfficeSuggestedPdfs(result.resolved?.files || [result.file]);
            await previewAstroOfficeBridgePdf(encodeURIComponent(result.file.name));

            const clientNameInput = document.getElementById("astroOfficeClientName");
            if(clientNameInput && !clientNameInput.value?.trim()){
              clientNameInput.value = payload.name;
            }

            if(result.generated){
              setAstroOfficeGenerateStatus(`New kundli ready hai: ${result.file.name}`, "success");
            }else{
              setAstroOfficeGenerateStatus(`Best exact PDF ready hai: ${result.file.name}`, "warning");
            }
          }else{
            setAstroOfficeGenerateStatus("Background generation complete hui, but preview file nahi mili.", "error");
          }
          return;
        }

        if(status === "failed"){
          setAstroOfficeGenerateBusy(false);
          setAstroOfficeGenerateStatus(`Background generation fail hui: ${job.error || "Unknown error"}`, "error");
          return;
        }

        setAstroOfficeGenerateStatus(`Generation status: ${status}`, "warning");
      }catch(error){
        clearInterval(astroOfficeGenerationPollHandle);
        astroOfficeGenerationPollHandle = null;
        setAstroOfficeGenerateBusy(false);
        setAstroOfficeGenerateStatus(`Background status check fail hui: ${error.message}`, "error");
      }
    }, 2000);
  }catch(error){
    setAstroOfficeGenerateBusy(false);
    setAstroOfficeGenerateStatus(`Native generation fail hui: ${error.message}`, "error");
  }
}

async function startAstroOfficeGenerationSession(){
  const payload = collectAstroOfficeGeneratePayload();

  if(!payload.name){
    setAstroOfficeGenerateStatus("Tracking start karne se pehle client name bhariye.", "error");
    return;
  }

  try{
    await astroOfficeBridgeFetch("/generation-session/start", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    setAstroOfficeGenerateStatus("Generation tracking start ho gayi. Ab Astro Office me PDF generate kijiye, phir `Check Latest Generated PDF` dabaiye.", "success");
  }catch(error){
    setAstroOfficeGenerateStatus("Generation tracking start nahi hui. Bridge check kijiye.", "error");
  }
}

async function checkAstroOfficeLatestGeneratedPdf(){
  try{
    const response = await astroOfficeBridgeFetch("/generation-session/latest");
    const data = await response.json();

    if(data.file){
      renderAstroOfficeSuggestedPdfs([data.file]);
      await previewAstroOfficeBridgePdf(encodeURIComponent(data.file.name));
      setAstroOfficeGenerateStatus(`Latest generated PDF mil gayi: ${data.file.name}`, "success");
    }else{
      setAstroOfficeGenerateStatus("Tracking ke baad abhi koi nayi PDF detect nahi hui.", "warning");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Latest generated PDF check nahi ho payi. Bridge check kijiye.", "error");
  }
}

async function probeAstroOfficeNativeForm(){
  try{
    const response = await astroOfficeBridgeFetch("/native/form-map");
    const data = await response.json();
    const controls = (data.formMap?.controls || []).join(", ");
    setAstroOfficeGenerateStatus(`Native form map ready: ${data.formMap?.title || "Unknown"} | Controls: ${controls}`, "success");
  }catch(error){
    setAstroOfficeGenerateStatus("Native form map load nahi hui. Bridge check kijiye.", "error");
  }
}

async function mapAstroOfficeToolbar(){
  try{
    const response = await astroOfficeBridgeFetch("/native/toolbar-map");
    const data = await response.json();
    const count = data.buttons?.length || 0;
    setAstroOfficeGenerateStatus(`Toolbar map ready. ${count} blank command buttons detect hui hain. Trigger path ab inke basis par trace ho raha hai.`, "success");
  }catch(error){
    setAstroOfficeGenerateStatus("Toolbar map load nahi hui. Bridge check kijiye.", "error");
  }
}

async function scanAstroOfficeNativeWindows(){
  try{
    const response = await astroOfficeBridgeFetch("/native/window-scan");
    const data = await response.json();
    const formTitle = data.children?.find(item => item.title === "Horoscopes")?.title || "No titled child yet";
    setAstroOfficeGenerateStatus(`Native scan ready. Main window mili aur current titled child: ${formTitle}.`, "success");
  }catch(error){
    setAstroOfficeGenerateStatus("Native window scan fail hui. Bridge check kijiye.", "error");
  }
}

async function verifyAstroOfficeCurrentState(){
  try{
    const response = await astroOfficeBridgeFetch("/native/current-state");
    const data = await response.json();
    if(data.ok){
      const combos = data.combos || {};
      const text = data.text || {};
      const summary = [
        `Language=${combos.language || "-"}`,
        `Ayanamsa=${combos.ayanamsa || "-"}`,
        `Chart=${combos.chartStyle || "-"}`,
        `Place=${text.birthPlace || "-"}`,
        `Lat=${[text.latDeg, text.latMin, text.latHem].filter(Boolean).join(" ") || "-"}`,
        `Lng=${[text.lngDeg, text.lngMin, text.lngHem].filter(Boolean).join(" ") || "-"}`,
      ].join(" | ");
      setAstroOfficeGenerateStatus(`Read-back verify: ${summary}`, "success");
    }else{
      const topTitle = data.topWindows?.[0]?.title || data.dialogs?.[0]?.title || "-";
      setAstroOfficeGenerateStatus(`Current state verify fail hui: ${data.error || "Unknown error"} | Window=${topTitle}`, "error");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Current state verify fail hui. Bridge check kijiye.", "error");
  }
}

async function openAstroOfficeHoroscopeForm(){
  try{
    const response = await astroOfficeBridgeFetch("/native/open-horoscope", {
      method: "POST"
    });
    const data = await response.json();
    if(data.ok){
      setAstroOfficeGenerateStatus("Astro Office horoscope entry screen open ho gayi. Ab current request autofill ki ja sakti hai.", "success");
    }else{
      setAstroOfficeGenerateStatus(`Horoscope form open nahi hui: ${data.error || "Unknown error"}`, "error");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Horoscope form open command fail hui. Bridge check kijiye.", "error");
  }
}

async function autofillAstroOfficeHoroscope(){
  const payload = collectAstroOfficeGeneratePayload();

  if(!payload.name || !payload.dateOfBirth || !payload.birthPlace){
    setAstroOfficeGenerateStatus("Autofill se pehle Name, DOB, aur Birth Place bhariye.", "error");
    return;
  }

  try{
    const response = await astroOfficeBridgeFetch("/native/autofill-horoscope", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if(data.ok){
      setAstroOfficeGenerateStatus("Native horoscope form me current request autofill ho gayi. Ab Astro Office screen par details verify karke PDF generate kijiye.", "success");
    }else{
      setAstroOfficeGenerateStatus(`Native horoscope autofill fail hui: ${data.error || "Unknown error"}`, "error");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Native horoscope autofill fail hui. Bridge check kijiye.", "error");
  }
}

async function setAstroOfficeLowerOptions(){
  const payload = collectAstroOfficeGeneratePayload();

  try{
    const response = await astroOfficeBridgeFetch("/native/set-lower-options", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if(data.ok){
      setAstroOfficeGenerateStatus("Lower options set ho gayi: Output Size, Language, Ayanamsa, Module, aur Chart Style.", "success");
    }else{
      setAstroOfficeGenerateStatus(`Lower options set nahi hui: ${data.error || "Unknown error"}`, "error");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Lower options automation fail hui. Bridge check kijiye.", "error");
  }
}

async function clickAstroOfficeAction(action){
  try{
    const response = await astroOfficeBridgeFetch("/native/click-action", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action })
    });
    const data = await response.json();
    if(data.ok){
      setAstroOfficeGenerateStatus(`Astro Office ${action} button trigger kar diya gaya. Screen verify kijiye.`, "success");
    }else{
      setAstroOfficeGenerateStatus(`Astro Office ${action} trigger nahi hua: ${data.error || "Unknown error"}`, "error");
    }
  }catch(error){
    setAstroOfficeGenerateStatus(`Astro Office ${action} trigger fail hua. Bridge check kijiye.`, "error");
  }
}

async function traceAstroOfficeAnalysis(){
  try{
    const response = await astroOfficeBridgeFetch("/native/analysis-trace");
    const data = await response.json();
    const after = data.afterState || {};
    const topTitle = after.topWindows?.[0]?.title || data.topWindows?.[0]?.title || "-";
    const dialogText = after.dialogs?.[0]?.title || data.dialogs?.[0]?.title || "no dialog";
    const childForm = after.childForms?.[0]?.title || data.childForms?.[0]?.title || "no child form";
    const newFile = data.newFiles?.[0]?.name || "";
    const statusType = data.ok ? "success" : "warning";
    const message = newFile
      ? `Analysis trace captured. Window=${topTitle}. Child=${childForm}. Dialog=${dialogText}. New PDF=${newFile}`
      : `Analysis trace captured. Window=${topTitle}. Child=${childForm}. Dialog=${dialogText}.`;
    setAstroOfficeGenerateStatus(message, statusType);
  }catch(error){
    setAstroOfficeGenerateStatus("Analysis trace fail hui. Bridge check kijiye.", "error");
  }
}

async function traceAstroOfficeNamedAction(actionTitle){
  try{
    const response = await astroOfficeBridgeFetch("/native/trace-action", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ actionTitle })
    });
    const data = await response.json();
    const after = data.afterState || {};
    const topTitle = after.topWindows?.[0]?.title || data.topWindows?.[0]?.title || "-";
    const dialogText = after.dialogs?.[0]?.title || data.dialogs?.[0]?.title || "no dialog";
    const childForm = after.childForms?.[0]?.title || data.childForms?.[0]?.title || "no child form";
    const newFile = data.newFiles?.[0]?.name || "";
    const statusType = data.ok ? "success" : "warning";
    const message = newFile
      ? `${actionTitle} trace captured. Window=${topTitle}. Child=${childForm}. Dialog=${dialogText}. New PDF=${newFile}`
      : `${actionTitle} trace captured. Window=${topTitle}. Child=${childForm}. Dialog=${dialogText}.`;
    setAstroOfficeGenerateStatus(message, statusType);
  }catch(error){
    setAstroOfficeGenerateStatus(`${actionTitle} trace fail hui. Bridge check kijiye.`, "error");
  }
}

async function traceAstroOfficeTabstrip(){
  try{
    const response = await astroOfficeBridgeFetch("/native/tabstrip-trace");
    const data = await response.json();
    if(data.ok){
      const sample = data.samples?.find(item => (item.childForms?.length || item.dialogs?.length)) || data.samples?.[0];
      const childForm = sample?.childForms?.[0]?.title || "no child form";
      const dialogText = sample?.dialogs?.[0]?.title || "no dialog";
      setAstroOfficeGenerateStatus(`Tab trace captured. Child=${childForm}. Dialog=${dialogText}. Samples=${data.samples?.length || 0}`, "success");
    }else{
      setAstroOfficeGenerateStatus(`Tab trace fail hui: ${data.error || "Unknown error"}`, "error");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Tab trace fail hui. Bridge check kijiye.", "error");
  }
}

async function mapAstroOfficeAdditionalForm(){
  try{
    const response = await astroOfficeBridgeFetch("/native/additional-form-map");
    const data = await response.json();
    if(data.ok){
      const comboCount = data.combos?.length || 0;
      const buttonCount = data.buttons?.length || 0;
      setAstroOfficeGenerateStatus(`Additional form map ready. Combos=${comboCount}, Buttons=${buttonCount}`, "success");
    }else{
      setAstroOfficeGenerateStatus(`Additional form map fail hui: ${data.error || "Unknown error"}`, "error");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Additional form map fail hui. Bridge check kijiye.", "error");
  }
}

async function openAstroOfficeAdditionalForm(){
  try{
    const response = await astroOfficeBridgeFetch("/native/open-additional-form");
    const data = await response.json();
    if(data.ok){
      setAstroOfficeGenerateStatus("Additional information form open ho gayi.", "success");
    }else{
      setAstroOfficeGenerateStatus(`Additional form open nahi hui: ${data.error || "Unknown error"}`, "error");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Additional form open fail hui. Bridge check kijiye.", "error");
  }
}

async function autofillAstroOfficeAdditionalForm(){
  const payload = collectAstroOfficeGeneratePayload();
  try{
    const response = await astroOfficeBridgeFetch("/native/additional-form-autofill", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if(data.ok){
      setAstroOfficeGenerateStatus(`Additional form autofill ho gayi: Chart=${data.values?.chart || "-"}, Year=${data.values?.transitYear || "-"}, Span=${data.values?.transitYears || "-"}`, "success");
    }else{
      setAstroOfficeGenerateStatus(`Additional form autofill fail hui: ${data.error || "Unknown error"}`, "error");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Additional form autofill fail hui. Bridge check kijiye.", "error");
  }
}

async function traceAstroOfficeAdditionalOk(){
  try{
    const response = await astroOfficeBridgeFetch("/native/additional-form-trace-ok", {
      method: "POST"
    });
    const data = await response.json();
    const topTitle = data.topWindows?.[0]?.title || "-";
    const newFile = data.newFiles?.[0]?.name || "";
    const status = newFile
      ? `Additional form OK traced. Window=${topTitle}. New PDF=${newFile}`
      : `Additional form OK traced. Window=${topTitle}.`;
    setAstroOfficeGenerateStatus(status, data.ok ? "success" : "warning");
  }catch(error){
    setAstroOfficeGenerateStatus("Additional form OK trace fail hui. Bridge check kijiye.", "error");
  }
}

async function attemptAstroOfficeNativeAutofill(){
  try{
    const response = await astroOfficeBridgeFetch("/native/autofill-attempt", {
      method: "POST"
    });
    const data = await response.json();

    if(data.triggered){
      setAstroOfficeGenerateStatus(`Native entry form trigger ho gayi via ${data.shortcut}. Next step field autofill mapping ka hoga.`, "success");
    }else{
      setAstroOfficeGenerateStatus("Native form map mil gaya hai, lekin trigger shortcut abhi direct form nahi khol raha. Main deeper trigger path par continue karunga.", "warning");
    }
  }catch(error){
    setAstroOfficeGenerateStatus("Native autofill attempt fail hui. Bridge check kijiye.", "error");
  }
}

function prefillAstroOfficeBharatPatni(){
  const mapping = {
    astroGenerateName: "Bharat Patni",
    astroGenerateDob: "1959-04-22",
    astroGenerateTob: "02:20",
    astroGenerateCountry: "India",
    astroGeneratePlace: "Indore",
    astroGenerateLat: "22 43 N",
    astroGenerateLng: "75 53 E",
    astroGenerateTimezone: "+05:30"
  };

  Object.entries(mapping).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if(el){
      el.value = value;
    }
  });

  const gender = document.getElementById("astroGenerateGender");
  if(gender) gender.value = "Male";
  const language = document.getElementById("astroGenerateLanguage");
  if(language) language.value = "Hindi";
  const ayanamsa = document.getElementById("astroGenerateAyanamsa");
  if(ayanamsa) ayanamsa.value = "CP";
  const chartStyle = document.getElementById("astroGenerateChartStyle");
  if(chartStyle) chartStyle.value = "North";

  setAstroOfficeGenerateStatus("Bharat Patni reference loaded.");
}

async function previewAstroOfficeBridgePdf(encodedName){
  const fileName = decodeURIComponent(encodedName);
  const frame = document.getElementById("astroOfficePreviewFrame");
  if(!frame) return;

  try{
    const response = await astroOfficeBridgeFetch(`/pdf?name=${encodeURIComponent(fileName)}`);
    const blob = await response.blob();
    if(astroOfficePreviewUrl){
      URL.revokeObjectURL(astroOfficePreviewUrl);
    }
    astroOfficePreviewUrl = URL.createObjectURL(blob);
    frame.src = astroOfficePreviewUrl;
    setAstroOfficeStatus(`${fileName} preview ready.`, "success");
  }catch(error){
    setAstroOfficeStatus(`Preview load fail hui: ${error.message}`, "error");
  }
}

async function loadAstroOfficeSuggestedPdfs(){
  const container = document.getElementById("astroOfficeSuggestedPdfs");
  if(container){
    container.innerHTML = `<div class="astro-office-empty">Finding suggested PDFs...</div>`;
  }

  try{
    const response = await astroOfficeBridgeFetch("/suggested");
    const data = await response.json();
    renderAstroOfficeSuggestedPdfs(data.files || []);
    if((data.files || []).length){
      setAstroOfficeGenerateStatus(`Current request ke liye ${data.files.length} suggested PDF mili.`, "success");
    }else{
      setAstroOfficeGenerateStatus("Suggested PDF abhi nahi mili. Astro Office me PDF generate karke refresh kijiye.", "warning");
    }
  }catch(error){
    renderAstroOfficeSuggestedPdfs([]);
    setAstroOfficeGenerateStatus("Suggested PDFs load nahi hui. Bridge check kijiye.", "error");
  }
}

async function uploadAstroOfficeBlob(clientName, targetFolder, reportType, language, blob, fileName, subFolder = ""){
  const clients = await getAllClientsCached();
  const client = findClientByName(clientName, clients);

  if(!client){
    throw new Error("Ye client name records me nahi mila. Exact client name choose kijiye.");
  }

  const folderName = normalizeClientFolderName(client.fullName || clientName);
  const cleanFileName = fileName.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim();
  const cleanSubFolder = (subFolder || "").replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim();
  const storagePath = cleanSubFolder
    ? `clients/${folderName}/${targetFolder}/${cleanSubFolder}/${cleanFileName}`
    : `clients/${folderName}/${targetFolder}/${cleanFileName}`;

  await storage.ref().child(storagePath).put(blob, {
    customMetadata: {
      source: "astro-office",
      reportType,
      language,
      clientId: client.id || "",
      clientName: client.fullName || clientName
    }
  });

  await db.collection("astroOfficeImports").add({
    clientId: client.id || null,
    clientName: client.fullName || clientName,
    reportType,
    targetFolder,
    language,
    files: [{
      name: fileName,
      size: blob.size || 0
    }],
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });

  if(currentClientId === client.id && typeof loadFolder === "function"){
    currentSubFolder = null;
    currentStorageViewToken += 1;
    loadFolder(targetFolder);
  }
}

async function uploadAstroOfficeFiles(){
  const clientName = document.getElementById("astroOfficeClientName")?.value?.trim();
  const targetFolder = document.getElementById("astroOfficeTargetFolder")?.value?.trim() || "Horoscope";
  const subFolder = document.getElementById("astroOfficeMatchSubFolder")?.value?.trim() || "";
  const reportType = document.getElementById("astroOfficeReportType")?.value || "horoscope";
  const language = document.getElementById("astroOfficeLanguage")?.value || "Hindi";
  const files = Array.from(document.getElementById("astroOfficeFiles")?.files || []);

  if(!clientName){
    setAstroOfficeStatus("Client name select kijiye.", "error");
    return;
  }

  if(!files.length){
    setAstroOfficeStatus("Kam se kam ek PDF select kijiye.", "error");
    return;
  }

  setAstroOfficeStatus("Uploading exact Astro Office PDF...");

  let uploadedCount = 0;
  for(const file of files){
    await uploadAstroOfficeBlob(clientName, targetFolder, reportType, language, file, file.name, subFolder);
    uploadedCount += 1;
  }

  setAstroOfficeStatus(`${uploadedCount} file client folder me upload ho gayi. Exact Astro Office PDF ab portal workflow ka hissa hai.`, "success");
}

async function importAstroOfficeBridgePdf(encodedName){
  const fileName = decodeURIComponent(encodedName);
  const clientName = document.getElementById("astroOfficeClientName")?.value?.trim();
  const targetFolder = document.getElementById("astroOfficeTargetFolder")?.value?.trim() || "Horoscope";
  const subFolder = document.getElementById("astroOfficeMatchSubFolder")?.value?.trim() || "";
  const reportTypeSelect = document.getElementById("astroOfficeReportType");
  const language = document.getElementById("astroOfficeLanguage")?.value || "Hindi";
  const reportType = reportTypeSelect?.value || inferReportTypeFromName(fileName);

  if(!clientName){
    setAstroOfficeStatus("Pehle client name select kijiye, phir recent PDF attach kijiye.", "error");
    return;
  }

  try{
    setAstroOfficeStatus(`Bridge se ${fileName} fetch ho rahi hai...`);
    const response = await astroOfficeBridgeFetch(`/pdf?name=${encodeURIComponent(fileName)}`);
    const blob = await response.blob();
    await uploadAstroOfficeBlob(clientName, targetFolder, reportType, language, blob, fileName, subFolder);
    setAstroOfficeStatus(`${fileName} exact Astro Office PDF ke roop me client folder me attach ho gayi.`, "success");
  }catch(error){
    setAstroOfficeStatus(`Bridge import fail hui: ${error.message}`, "error");
  }
}

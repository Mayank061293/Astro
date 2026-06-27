let currentAstroRequest = null;
let currentAstroResponses = {};
let currentAstroAiReport = "";
let currentAstroCustomerId = "";

const ASTRO_TABS = [
  ["basic","Basic Details"],
  ["lagna","Lagna / Ascendant"],
  ["planets","Planets"],
  ["houses","Houses"],
  ["nakshatra","Nakshatra"],
  ["rashi","Rashi"],
  ["sadeSati","Sade Sati"],
  ["dasha","Dasha"],
  ["gochar","Gochar"],
  ["yogas","Yogas"],
  ["strength","Strength"],
  ["vargas","Vargas"],
  ["panchang","Panchang"],
  ["match","Match Making"],
  ["ai","AI Report"],
  ["pdf","PDF Report"]
];

function astroValue(id){
  return String(document.getElementById(id)?.value || "").trim();
}

function setAstroStatus(message, isError = false){
  const box = document.getElementById("astroApiStatus");
  if(box){
    box.textContent = message;
    box.style.borderColor = isError ? "#ef4444" : "";
  }
}

function buildAstroBirthPayload(){
  const dob = astroValue("astroDob");
  const tob = astroValue("astroTob");
  const lat = Number(astroValue("astroLat"));
  const lon = Number(astroValue("astroLng"));
  const timezone = astroValue("astroTimezone") || "Asia/Kolkata";
  if(!astroValue("astroCustomerName") || !dob || !tob || Number.isNaN(lat) || Number.isNaN(lon) || !timezone){
    throw new Error("Customer name, DOB, time, latitude, longitude aur timezone required hai.");
  }
  return {
    name: astroValue("astroCustomerName"),
    gender: astroValue("astroGender"),
    date: dob,
    time: tob,
    birth_place: astroValue("astroBirthPlace"),
    city: astroValue("astroCity"),
    state: astroValue("astroState"),
    country: astroValue("astroCountry") || "India",
    latitude: lat,
    longitude: lon,
    timezone,
    mobile: astroValue("astroMobile"),
    email: astroValue("astroEmail"),
    language: astroValue("astroLanguage") || "both",
    ayanamsha: astroValue("astroAyanamsha") || "lahiri",
    house_system: astroValue("astroHouseSystem") || "whole_sign",
    node_type: astroValue("astroNodeType") || "mean"
  };
}

function buildAstroPartnerPayload(){
  const lat = Number(astroValue("astroPartnerLat"));
  const lon = Number(astroValue("astroPartnerLng"));
  return {
    name: astroValue("astroPartnerName"),
    date: astroValue("astroPartnerDob"),
    time: astroValue("astroPartnerTob"),
    city: astroValue("astroPartnerCity"),
    latitude: lat,
    longitude: lon,
    timezone: astroValue("astroPartnerTimezone") || "Asia/Kolkata"
  };
}

function buildFreeAstroPayload(input){
  const [year, month, day] = String(input.date || "").split("-").map(Number);
  const [hour, minute] = String(input.time || "00:00").split(":").map(Number);
  return {
    year,
    month,
    day,
    hour,
    minute,
    city: input.city || input.birth_place || "",
    lat: input.latitude,
    lng: input.longitude,
    tz_str: input.timezone,
    ayanamsha: input.ayanamsha,
    house_system: input.house_system,
    node_type: input.node_type,
    include_avastha:true,
    include_vargas:true,
    include_dasha:true,
    include_yogas:true,
    include_panchang:true,
    include_strength:true,
    meta: input
  };
}

async function saveAstroCustomer(input){
  const payload = {
    fullName: input.name,
    customerName: input.name,
    gender: input.gender,
    dob: input.date,
    birthTime: input.time,
    birthPlace: input.birth_place,
    city: input.city,
    state: input.state,
    country: input.country,
    lat: input.latitude,
    lng: input.longitude,
    timezone: input.timezone,
    mobile: input.mobile,
    email: input.email,
    language: input.language,
    createdAt:firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt:firebase.firestore.FieldValue.serverTimestamp()
  };
  const doc = await db.collection("customers").add(payload);
  return doc.id;
}

async function safeAstroCall(name, fn){
  try{
    return { success:true, data:await fn() };
  }catch(error){
    console.warn("Astro module failed", name, error);
    return { success:false, error:String(error.message || error) };
  }
}

async function runAstroApiKundliFlow(){
  if(!window.astroApiService){
    window.astroApiService = astroApiService;
  }
  try{
    setAstroStatus("कुंडली डाटा लोड हो रहा है...");
    const input = buildAstroBirthPayload();
    const requestPayload = buildFreeAstroPayload(input);
    currentAstroCustomerId = await saveAstroCustomer(input);
    const context = { customerId:currentAstroCustomerId, moduleName:"kundli" };
    currentAstroRequest = { input, requestPayload };

    const callList = {
      basic: () => astroApiService.createBirthChart(requestPayload, context),
      full: () => astroApiService.fullCalculate(requestPayload, context),
      visual: () => astroApiService.getVisualChart(requestPayload, context),
      dasha: () => astroApiService.getDasha(requestPayload, context),
      dashaFacts: () => astroApiService.getDashaFacts(requestPayload, context),
      gochar: () => astroApiService.getGochar(requestPayload, context),
      gocharFacts: () => astroApiService.getGocharFacts(requestPayload, context),
      yogas: () => astroApiService.getYogas(requestPayload, context),
      strength: () => astroApiService.getPlanetStrength(requestPayload, context),
      vargas: () => astroApiService.getVargas(requestPayload, context),
      panchang: () => astroApiService.getPanchang(requestPayload, context),
      muhurat: () => astroApiService.getMuhurat(requestPayload, context)
    };
    const entries = await Promise.all(Object.entries(callList).map(async ([key, fn]) => [key, await safeAstroCall(key, fn)]));
    currentAstroResponses = Object.fromEntries(entries);
    await db.collection("kundli_requests").add({
      customerId:currentAstroCustomerId,
      customerName:input.name,
      gender:input.gender,
      dob:input.date,
      birthTime:input.time,
      birthPlace:input.birth_place,
      city:input.city,
      state:input.state,
      country:input.country,
      lat:input.latitude,
      lng:input.longitude,
      timezone:input.timezone,
      language:input.language,
      ayanamsha:input.ayanamsha,
      house_system:input.house_system,
      node_type:input.node_type,
      requestPayload,
      apiResponse:currentAstroResponses,
      status:"completed",
      createdAt:firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
      createdBy:window.currentAdminUser?.email || ""
    });
    currentAstroAiReport = buildAstroAiReportText();
    await saveAstroReport("kundli");
    renderAstroTabs("basic");
    setAstroStatus("Kundli generated and saved successfully.");
  }catch(error){
    console.error("Kundli flow failed", error);
    setAstroStatus("कुंडली डाटा लोड नहीं हो पाया। कृपया जन्म विवरण चेक करके दोबारा प्रयास करें।", true);
    alert(error.message || "Kundli generate nahi ho pa rahi.");
  }
}

async function runAstroApiMatchFlow(){
  try{
    const input = buildAstroBirthPayload();
    const partner = buildAstroPartnerPayload();
    if(!partner.name || !partner.date || !partner.time || Number.isNaN(partner.latitude) || Number.isNaN(partner.longitude)){
      alert("Partner details complete kijiye.");
      return;
    }
    setAstroStatus("Match making data load ho raha hai...");
    const payload = {
      male: buildFreeAstroPayload(input),
      female: buildFreeAstroPayload({
        ...input,
        name:partner.name,
        date:partner.date,
        time:partner.time,
        city:partner.city,
        latitude:partner.latitude,
        longitude:partner.longitude,
        timezone:partner.timezone
      })
    };
    const context = { customerId:currentAstroCustomerId, moduleName:"match" };
    currentAstroResponses.match = await safeAstroCall("match", () => astroApiService.getMatchMaking(payload, context));
    currentAstroResponses.compatibility = await safeAstroCall("compatibility", () => astroApiService.getCompatibility(payload, context));
    await saveAstroReport("match");
    renderAstroTabs("match");
    setAstroStatus("Match making result saved.");
  }catch(error){
    console.error("Match flow failed", error);
    alert("Match making data load nahi ho pa raha.");
  }
}

function renderAstroTabs(activeKey){
  const tabs = document.getElementById("astroResultTabs");
  if(tabs){
    tabs.innerHTML = ASTRO_TABS.map(([key, label]) => `<button type="button" class="${key === activeKey ? "active" : ""}" onclick="renderAstroTab('${key}')">${label}</button>`).join("");
  }
  renderAstroTab(activeKey);
}

function renderAstroTab(key){
  const panel = document.getElementById("astroResultPanel");
  const tabs = document.getElementById("astroResultTabs");
  if(!panel) return;
  tabs?.querySelectorAll("button").forEach(button => button.classList.toggle("active", button.textContent === (ASTRO_TABS.find(tab => tab[0] === key)?.[1] || "")));
  if(key === "ai"){
    panel.innerHTML = `<pre class="astro-json-preview">${escapeAstroHtml(currentAstroAiReport || buildAstroAiReportText())}</pre>`;
    return;
  }
  if(key === "pdf"){
    panel.innerHTML = `<p class="ephemeris-note">PDF report ke liye button dabaiye. Browser print dialog se Save as PDF kar sakte hain.</p><button type="button" onclick="printAstroPdfReport()">Generate PDF / PDF बनाएं</button>`;
    return;
  }
  const map = {
    basic:"basic", lagna:"full", planets:"full", houses:"full", nakshatra:"full",
    rashi:"full", sadeSati:"gocharFacts", dasha:"dasha", gochar:"gochar",
    yogas:"yogas", strength:"strength", vargas:"vargas", panchang:"panchang", match:"match"
  };
  const result = currentAstroResponses[map[key] || key];
  panel.innerHTML = renderAstroResultBlock(key, result);
}

function renderAstroResultBlock(title, result){
  if(!result){
    return `<p class="ephemeris-note">No data available.</p>`;
  }
  if(result.success === false){
    return `<p class="ephemeris-note">This section failed: ${escapeAstroHtml(result.error)}</p>`;
  }
  return `<h3>${escapeAstroHtml(title)}</h3><pre class="astro-json-preview">${escapeAstroHtml(JSON.stringify(result.data, null, 2))}</pre>`;
}

function buildAstroAiReportText(){
  const name = currentAstroRequest?.input?.name || "Client";
  const language = currentAstroRequest?.input?.language || "both";
  const sections = [
    ["Personal Summary","व्यक्तिगत सारांश","Birth chart ke graha, rashi, nakshatra aur dasha data ke आधार पर यह guidance तैयार की गई है."],
    ["Personality","व्यक्तित्व","Lagna, Moon and planetary strength se personality tone samjhi ja sakti hai."],
    ["Career","करियर","Strong planets aur dasha support ke अनुसार career direction analyze karein."],
    ["Money / Finance","धन / वित्त","Finance reading belief-based hai; guaranteed financial advice nahi hai."],
    ["Marriage","विवाह","Seventh house, Venus/Jupiter, dasha aur compatibility data ko saath me dekhein."],
    ["Health","स्वास्थ्य","Health section spiritual indication ke roop me hai, medical advice nahi."],
    ["Family","परिवार","Moon, fourth house aur Jupiter influence family comfort dikhate hain."],
    ["Education","शिक्षा","Mercury, Jupiter and fifth house learning tendency dikhate hain."],
    ["Business","व्यापार","Mercury, Saturn, Mars aur tenth/eleventh house business rhythm batate hain."],
    ["Strong Planets","मजबूत ग्रह","Strength endpoint me high scoring planets ko priority se dekhein."],
    ["Weak Planets","कमजोर ग्रह","Weak planets ke liye discipline, mantra, seva aur lifestyle remedies use karein."],
    ["Important Yogas","महत्वपूर्ण योग","Yogas endpoint me listed yogas ko practical context ke saath explain karein."],
    ["Dasha Summary","दशा सारांश","Current mahadasha/antardasha life theme ko activate karti hai."],
    ["Current Transit / Gochar Summary","वर्तमान गोचर सारांश","Gochar current opportunities and caution periods batata hai."],
    ["Remedies","उपाय","Daily prayer, daan, mantra jaap aur positive karma remedies useful ho sakte hain."],
    ["Lucky Color","शुभ रंग","Yellow, white, green ya blue chart support ke अनुसार choose karein."],
    ["Lucky Number","शुभ अंक"," जन्मांक और graha strength ke अनुसार number select karein."],
    ["Lucky Day","शुभ दिन","Thursday, Monday, Friday or Saturday graha support ke अनुसार."],
    ["Gemstone Suggestion","रत्न सुझाव","Gemstone pehnne se pehle final expert review zaroor karein."],
    ["Final Summary","अंतिम सारांश","This astrology report is for guidance and belief-based purposes only."]
  ];
  return sections.map(([en, hi, text]) => {
    if(language === "hi") return `${hi}\n${text}`;
    if(language === "en") return `${en}\n${text}`;
    return `${en} / ${hi}\n${text}`;
  }).join("\n\n");
}

async function generateAstroAiReport(){
  currentAstroAiReport = buildAstroAiReportText();
  await saveAstroReport("ai_report");
  renderAstroTabs("ai");
}

async function saveAstroReport(type){
  if(!currentAstroRequest){
    return;
  }
  await db.collection("kundli_reports").add({
    customerId:currentAstroCustomerId,
    customerName:currentAstroRequest.input.name,
    reportType:type,
    language:currentAstroRequest.input.language,
    requestPayload:currentAstroRequest.requestPayload,
    apiResponse:currentAstroResponses,
    aiReport:currentAstroAiReport || "",
    status:"ready",
    createdAt:firebase.firestore.FieldValue.serverTimestamp(),
    createdBy:window.currentAdminUser?.email || ""
  });
}

function printAstroPdfReport(){
  if(!currentAstroRequest){
    alert("Pehle kundli generate kijiye.");
    return;
  }
  const html = `
  <html><head><title>Kundli Report - ${escapeAstroHtml(currentAstroRequest.input.name)}</title>
  <style>body{font-family:Arial,'Nirmala UI',sans-serif;color:#111827;padding:24px}.page{max-width:900px;margin:auto}h1{color:#b36915}table{width:100%;border-collapse:collapse;margin:18px 0}td,th{border:1px solid #ddd;padding:8px;text-align:left}pre{white-space:pre-wrap;background:#f8fafc;padding:12px;border:1px solid #e5e7eb}.muted{color:#64748b}</style>
  </head><body><div class="page">
  <h1>Bharat Patni Astrologer</h1>
  <h2>Kundli Report / कुंडली रिपोर्ट</h2>
  <p><b>Customer:</b> ${escapeAstroHtml(currentAstroRequest.input.name)} | <b>DOB:</b> ${escapeAstroHtml(currentAstroRequest.input.date)} ${escapeAstroHtml(currentAstroRequest.input.time)}</p>
  <p><b>Place:</b> ${escapeAstroHtml(currentAstroRequest.input.city)}, ${escapeAstroHtml(currentAstroRequest.input.country)} | <b>Lat/Lng:</b> ${currentAstroRequest.input.latitude}, ${currentAstroRequest.input.longitude}</p>
  <p><b>Generated:</b> ${new Date().toLocaleString("en-IN")}</p>
  <h3>AI Report / AI रिपोर्ट</h3><pre>${escapeAstroHtml(currentAstroAiReport || buildAstroAiReportText())}</pre>
  <h3>API Data Snapshot</h3><pre>${escapeAstroHtml(JSON.stringify(currentAstroResponses, null, 2).slice(0, 30000))}</pre>
  <p class="muted">Disclaimer: This astrology report is for guidance and belief-based purposes only.</p>
  <p>Thank You / धन्यवाद</p>
  </div><script>window.print();<\/script></body></html>`;
  const win = window.open("", "_blank");
  win.document.write(html);
  win.document.close();
  db.collection("pdf_reports").add({
    customerId:currentAstroCustomerId,
    customerName:currentAstroRequest.input.name,
    language:currentAstroRequest.input.language,
    generatedAt:firebase.firestore.FieldValue.serverTimestamp(),
    createdBy:window.currentAdminUser?.email || "",
    status:"print_generated"
  }).catch(error => console.warn("PDF report log failed", error));
}

function resetAstroApiForm(){
  currentAstroRequest = null;
  currentAstroResponses = {};
  currentAstroAiReport = "";
  currentAstroCustomerId = "";
  document.getElementById("astroResultTabs").innerHTML = "";
  document.getElementById("astroResultPanel").textContent = "No kundli generated yet.";
  setAstroStatus("Enter birth details and generate kundli.");
}

function escapeAstroHtml(value){
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;"
  }[char]));
}

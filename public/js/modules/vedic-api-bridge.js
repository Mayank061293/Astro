let latestVedicKundliApiData = null;
let latestVedicMatchApiData = null;

function vedicBridgeEscape(value){
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;"
  }[char]));
}

function vedicBridgeTimezone(value){
  const clean = String(value || "").trim();
  if(!clean || clean === "+05:30" || clean === "05:30" || clean.toLowerCase() === "india"){
    return "Asia/Kolkata";
  }
  if(clean.includes("/")){
    return clean;
  }
  return clean;
}

function vedicBridgeLanguage(value){
  const clean = String(value || "").toLowerCase();
  if(clean.includes("hindi") && clean.includes("english")) return "both";
  if(clean.includes("hindi")) return "hi";
  return "en";
}

function vedicBridgeParseCoordinate(value){
  if(typeof parseCoordinateValue === "function"){
    return parseCoordinateValue(value);
  }
  const text = String(value || "").trim();
  if(!text) return NaN;
  const direct = Number.parseFloat(text);
  if(Number.isFinite(direct) && /^[-+]?\d+(\.\d+)?$/.test(text)){
    return direct;
  }
  const upper = text.toUpperCase().replace(/[°º]/g, " ").replace(/['"]/g, " ");
  const direction = (upper.match(/[NSEW]/) || [""])[0];
  const parts = upper.replace(/[NSEW]/g, " ").match(/[-+]?\d+(\.\d+)?/g);
  if(!parts?.length) return direct;
  let result = Math.abs(Number(parts[0] || 0)) + (Number(parts[1] || 0) / 60) + (Number(parts[2] || 0) / 3600);
  if(/[SW]/.test(direction) || Number(parts[0]) < 0) result *= -1;
  return result;
}

function vedicBridgePayloadFromPerson(person, extra = {}){
  const [year, month, day] = String(person.dob || "").split("-").map(Number);
  const [hour, minute] = String(person.tob || "00:00").split(":").map(Number);
  const lat = vedicBridgeParseCoordinate(person.latitude);
  const lng = vedicBridgeParseCoordinate(person.longitude);
  if(!person.name || !person.dob || !person.tob || !Number.isFinite(lat) || !Number.isFinite(lng)){
    throw new Error("Name, DOB, TOB, latitude aur longitude complete kijiye.");
  }
  return {
    year,
    month,
    day,
    hour,
    minute,
    city:person.place || "",
    lat,
    lng,
    tz_str:vedicBridgeTimezone(person.timezone),
    ayanamsha:extra.ayanamsha || "lahiri",
    house_system:extra.houseSystem || "whole_sign",
    node_type:"mean",
    include_avastha:true,
    include_vargas:true,
    include_dasha:true,
    include_yogas:true,
    include_panchang:true,
    include_strength:true,
    meta:{ ...person, language:extra.language || "both" }
  };
}

async function vedicBridgeSafeCall(label, fn){
  try{
    return { ok:true, data:await fn() };
  }catch(error){
    console.warn("Vedic API bridge failed", label, error);
    return { ok:false, error:String(error.message || error) };
  }
}

function renderVedicApiReportBox(title, result){
  if(!result){
    return `<div class="kundli-report-box"><h4>${vedicBridgeEscape(title)}</h4><p>No data.</p></div>`;
  }
  if(!result.ok){
    return `<div class="kundli-report-box"><h4>${vedicBridgeEscape(title)}</h4><p>${vedicBridgeEscape(result.error)}</p></div>`;
  }
  return `
    <div class="kundli-report-box vedic-api-result-box">
      <h4>${vedicBridgeEscape(title)}</h4>
      <pre class="astro-json-preview">${vedicBridgeEscape(JSON.stringify(result.data, null, 2))}</pre>
    </div>`;
}

function buildVedicKundliReportHtml(data, apiData){
  const aiText = buildVedicBridgeAiSummary(data, apiData);
  return `
    <div class="kundli-report">
      <div class="kundli-report-cover">
        <p class="topbar-kicker">FreeAstroAPI Kundli Report</p>
        <h3>Bharat Patni Astrologer</h3>
        <div class="kundli-report-meta">
          <span>Name: ${vedicBridgeEscape(data.name || "-")}</span>
          <span>DOB: ${vedicBridgeEscape(data.dob || "-")} ${vedicBridgeEscape(data.tob || "")}</span>
          <span>Place: ${vedicBridgeEscape(data.place || "-")}</span>
          <span>Generated: ${vedicBridgeEscape(new Date().toLocaleString("en-IN"))}</span>
        </div>
      </div>
      <div class="kundli-report-callout">
        <strong>API Report Ready:</strong> FreeAstroAPI se chart, dasha, gochar, yogas, strength, vargas aur panchang data load ho gaya. Report belief-based guidance ke liye hai.
      </div>
      <div class="kundli-report-grid">
        ${renderVedicApiReportBox("Basic / Chart", apiData.basic)}
        ${renderVedicApiReportBox("Full Calculate", apiData.full)}
        ${renderVedicApiReportBox("Dasha", apiData.dasha)}
        ${renderVedicApiReportBox("Gochar", apiData.gochar)}
        ${renderVedicApiReportBox("Yogas", apiData.yogas)}
        ${renderVedicApiReportBox("Strength", apiData.strength)}
        ${renderVedicApiReportBox("Vargas", apiData.vargas)}
        ${renderVedicApiReportBox("Panchang", apiData.panchang)}
      </div>
      <div class="kundli-report-box">
        <h4>AI Astrology Report / AI ज्योतिष रिपोर्ट</h4>
        <pre class="astro-json-preview">${vedicBridgeEscape(aiText)}</pre>
      </div>
      <div class="kundli-report-callout">
        Disclaimer: This astrology report is for guidance and belief-based purposes only.
      </div>
      <div class="kundli-print-note">Print / Save PDF dabane par yahi API Kundli report printable format me open hoga.</div>
    </div>`;
}

function buildVedicBridgeAiSummary(data){
  return [
    `Personal Summary / व्यक्तिगत सारांश: ${data.name || "Client"} ki kundli birth details ke आधार पर generate ki gayi hai.`,
    "Personality / व्यक्तित्व: Lagna, Moon, rashi aur planetary strength se temperament samjha ja sakta hai.",
    "Career / करियर: Dasha, tenth house aur strong planets ko combine karke career direction dekhein.",
    "Money / Finance / धन: Finance reading spiritual guidance hai, guaranteed financial advice nahi.",
    "Marriage / विवाह: Venus, Jupiter, seventh house aur dasha timing ko saath me check karein.",
    "Health / स्वास्थ्य: Health indications belief-based hain; medical advice ke liye doctor se consult karein.",
    "Important Yogas / महत्वपूर्ण योग: Yogas section me listed yogas ko practical context ke saath read karein.",
    "Dasha Summary / दशा सारांश: Current mahadasha/antardasha life theme activate karti hai.",
    "Gochar Summary / गोचर सारांश: Transit short-term timing aur caution areas batata hai.",
    "Remedies / उपाय: Mantra, daan, seva, discipline aur positive karma remedies useful ho sakte hain.",
    "Lucky Color / शुभ रंग: Chart support ke according final color select karein.",
    "Lucky Number / शुभ अंक: Birth number aur graha strength ke basis par finalize karein.",
    "Final Summary / अंतिम सारांश: This astrology report is for guidance and belief-based purposes only."
  ].join("\n\n");
}

async function generateVedicApiKundliInReport(){
  try{
    if(typeof astroApiService === "undefined"){
      alert("Astro API service load nahi hui. Page hard refresh kijiye.");
      return;
    }
    const data = typeof getKundliFormData === "function" ? getKundliFormData() : null;
    if(!data){
      alert("Kundli form data nahi mila.");
      return;
    }
    const preview = document.getElementById("kundliReportPreview");
    if(preview){
      preview.innerHTML = `<div class="kundli-report-callout"><strong>Loading:</strong> FreeAstroAPI se kundli data aa raha hai...</div>`;
    }
    const payload = vedicBridgePayloadFromPerson(data, {
      ayanamsha:String(data.ayanamsa || "lahiri").toLowerCase(),
      houseSystem:String(data.houseSystem || "whole_sign").replace("-", "_"),
      language:vedicBridgeLanguage(data.language)
    });
    const customerDoc = await db.collection("customers").add({
      fullName:data.name,
      dob:data.dob,
      birthTime:data.tob,
      birthPlace:data.place,
      country:data.country,
      lat:payload.lat,
      lng:payload.lng,
      timezone:payload.tz_str,
      language:data.language,
      createdAt:firebase.firestore.FieldValue.serverTimestamp()
    });
    const context = { customerId:customerDoc.id, moduleName:"kundli_report" };
    const entries = await Promise.all([
      ["basic", vedicBridgeSafeCall("basic", () => astroApiService.createBirthChart(payload, context))],
      ["full", vedicBridgeSafeCall("full", () => astroApiService.fullCalculate(payload, context))],
      ["dasha", vedicBridgeSafeCall("dasha", () => astroApiService.getDasha(payload, context))],
      ["gochar", vedicBridgeSafeCall("gochar", () => astroApiService.getGochar(payload, context))],
      ["yogas", vedicBridgeSafeCall("yogas", () => astroApiService.getYogas(payload, context))],
      ["strength", vedicBridgeSafeCall("strength", () => astroApiService.getPlanetStrength(payload, context))],
      ["vargas", vedicBridgeSafeCall("vargas", () => astroApiService.getVargas(payload, context))],
      ["panchang", vedicBridgeSafeCall("panchang", () => astroApiService.getPanchang(payload, context))]
    ]);
    latestVedicKundliApiData = Object.fromEntries(await Promise.all(entries.map(async ([key, promise]) => [key, await promise])));
    const html = buildVedicKundliReportHtml(data, latestVedicKundliApiData);
    if(preview) preview.innerHTML = html;
    await db.collection("kundli_requests").add({
      customerId:customerDoc.id,
      customerName:data.name,
      requestPayload:payload,
      apiResponse:latestVedicKundliApiData,
      status:"completed",
      createdAt:firebase.firestore.FieldValue.serverTimestamp(),
      createdBy:window.currentAdminUser?.email || ""
    });
    await db.collection("kundli_reports").add({
      customerId:customerDoc.id,
      customerName:data.name,
      reportType:"freeastroapi_kundli",
      htmlPreview:html.slice(0, 100000),
      apiResponse:latestVedicKundliApiData,
      createdAt:firebase.firestore.FieldValue.serverTimestamp(),
      createdBy:window.currentAdminUser?.email || ""
    });
  }catch(error){
    console.error("Vedic API Kundli report failed", error);
    alert("कुंडली डाटा लोड नहीं हो पाया। कृपया जन्म विवरण चेक करके दोबारा प्रयास करें।");
  }
}

function buildVedicMatchReportHtml(data, apiData){
  return `
    <div class="kundli-report">
      <div class="kundli-report-cover">
        <p class="topbar-kicker">FreeAstroAPI Match Report</p>
        <h3>Bharat Patni Astrologer</h3>
        <div class="kundli-report-meta">
          <span>${vedicBridgeEscape(data.partnerA.name || "Partner A")}</span>
          <span>${vedicBridgeEscape(data.partnerB.name || "Partner B")}</span>
          <span>Generated: ${vedicBridgeEscape(new Date().toLocaleString("en-IN"))}</span>
        </div>
      </div>
      <div class="kundli-report-callout"><strong>API Matching Ready:</strong> FreeAstroAPI matching aur compatibility result yahan same Match Making preview me load hua.</div>
      <div class="kundli-report-grid">
        ${renderVedicApiReportBox("Match Making / मिलान", apiData.match)}
        ${renderVedicApiReportBox("Compatibility / अनुकूलता", apiData.compatibility)}
      </div>
      <div class="kundli-report-box">
        <h4>Reading Notes / परामर्श नोट्स</h4>
        <p>Ashtakoot, compatibility, dasha support, emotional bonding aur family adjustment ko final consultation me saath me read kijiye.</p>
        <p>Disclaimer: This astrology report is for guidance and belief-based purposes only.</p>
      </div>
      <div class="kundli-print-note">Print / Save PDF dabane par yahi API match report printable format me open hoga.</div>
    </div>`;
}

async function generateVedicApiMatchInMatchMaking(){
  try{
    const data = typeof getMatchMakingFormData === "function" ? getMatchMakingFormData() : null;
    if(!data){
      alert("Match making form data nahi mila.");
      return;
    }
    const preview = document.getElementById("matchMakingPreview");
    if(preview){
      preview.innerHTML = `<div class="kundli-report-callout"><strong>Loading:</strong> FreeAstroAPI se matching data aa raha hai...</div>`;
    }
    const extra = {
      ayanamsha:String(data.ayanamsa || "lahiri").toLowerCase(),
      houseSystem:String(data.houseSystem || "whole_sign").replace("-", "_"),
      language:vedicBridgeLanguage(data.language)
    };
    const payload = {
      male: vedicBridgePayloadFromPerson(data.partnerB.gender === "Male" ? data.partnerB : data.partnerA, extra),
      female: vedicBridgePayloadFromPerson(data.partnerA.gender === "Female" ? data.partnerA : data.partnerB, extra)
    };
    const context = { moduleName:"match_making" };
    latestVedicMatchApiData = {
      match: await vedicBridgeSafeCall("match", () => astroApiService.getMatchMaking(payload, context)),
      compatibility: await vedicBridgeSafeCall("compatibility", () => astroApiService.getCompatibility(payload, context))
    };
    const html = buildVedicMatchReportHtml(data, latestVedicMatchApiData);
    if(preview) preview.innerHTML = html;
    await db.collection("kundli_reports").add({
      customerName:`${data.partnerA.name || "Partner A"} & ${data.partnerB.name || "Partner B"}`,
      reportType:"freeastroapi_match",
      htmlPreview:html.slice(0, 100000),
      requestPayload:payload,
      apiResponse:latestVedicMatchApiData,
      createdAt:firebase.firestore.FieldValue.serverTimestamp(),
      createdBy:window.currentAdminUser?.email || ""
    });
  }catch(error){
    console.error("Vedic API Match report failed", error);
    alert("Match making API data load nahi ho pa raha. Birth details/coordinates check kijiye.");
  }
}

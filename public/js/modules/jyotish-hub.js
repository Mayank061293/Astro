let hubEphemerisData = null;
let hubPanchangData = null;
let hubPanchangYear = null;
let jyotishHubLoadPromise = null;

const HUB_RASHI_ORDER = ["Mesh","Vrishabh","Mithun","Kark","Simha","Kanya","Tula","Vrischik","Dhanu","Makar","Kumbh","Meen"];
const HUB_PLANETS = [
  ["sun","Ravi"],
  ["moon","Chandra"],
  ["mars","Mangal"],
  ["mercury","Budh"],
  ["jupiter","Guru"],
  ["venus","Shukra"],
  ["saturn","Shani"],
  ["rahu","Rahu"],
  ["ketu","Ketu"]
];
const HUB_NAKSHATRAS = [
  "Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha",
  "Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha",
  "Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishtha","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"
];
const HUB_YOGA_NAMES = [
  "Vishkumbha","Priti","Ayushman","Saubhagya","Shobhana","Atiganda","Sukarma","Dhriti","Shoola",
  "Ganda","Vriddhi","Dhruva","Vyaghata","Harshana","Vajra","Siddhi","Vyatipata","Variyana","Parigha",
  "Shiva","Siddha","Sadhya","Shubha","Shukla","Brahma","Indra","Vaidhriti"
];
const HUB_KARANA_NAMES = ["Bava","Balava","Kaulava","Taitila","Garaja","Vanija","Vishti"];

function hubTodayValue(){
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hubToPdfDate(input){
  const date = new Date(input);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()}`;
}

function hubParsePdfDate(value){
  const [day, month, year] = String(value).split("/").map(Number);
  return new Date(year, month - 1, day);
}

function hubTimeToMinutes(value){
  const [hrs, mins] = String(value || "00:00").split(":").map(Number);
  return (hrs || 0) * 60 + (mins || 0);
}

function hubFormatMinutes(total){
  const hrs = Math.floor(total / 60);
  const mins = Math.round(total % 60);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function hubWrapMinutes(total){
  const minutesInDay = 24 * 60;
  return ((total % minutesInDay) + minutesInDay) % minutesInDay;
}

function hubFormatTimeRange(start, end){
  return `${hubFormatMinutes(hubWrapMinutes(start))} - ${hubFormatMinutes(hubWrapMinutes(end))}`;
}

function hubParseLongitude(value){
  const parts = String(value || "").split(":").map(Number);
  const deg = parts[0] || 0;
  const min = parts[1] || 0;
  const sec = parts[2] || 0;
  return deg + (min / 60) + (sec / 3600);
}

function hubAbsoluteLongitude(planet){
  if(!planet?.sign) return null;
  const signIndex = HUB_RASHI_ORDER.indexOf(planet.sign);
  if(signIndex === -1) return null;
  return signIndex * 30 + hubParseLongitude(planet.value);
}

async function loadHubEphemerisData(){
  if(hubEphemerisData){
    return hubEphemerisData;
  }
  const year = Number(hubTodayValue().slice(0, 4));
  const yearFile = year >= 2026 && year <= 2050
    ? `data/ephemeris-${year}.json`
    : "data/ephemeris-2026.json";
  const response = await fetch(yearFile);
  if(!response.ok){
    throw new Error("Hub ephemeris data could not be loaded");
  }
  hubEphemerisData = await response.json();
  return hubEphemerisData;
}

async function loadHubEphemerisYear(year){
  if(hubEphemerisData?.year === Number(year)){
    return hubEphemerisData;
  }
  const response = await fetch(`data/ephemeris-${year}.json`);
  if(!response.ok){
    return loadHubEphemerisData();
  }
  hubEphemerisData = await response.json();
  return hubEphemerisData;
}

async function loadHubPanchangData(){
  if(hubPanchangData){
    return hubPanchangData;
  }
  return loadHubPanchangYear(Number(hubTodayValue().slice(0, 4)));
}

async function loadHubPanchangYear(year){
  if(hubPanchangData && hubPanchangYear === Number(year)){
    return hubPanchangData;
  }

  const targetYear = Number(year) || 2026;
  const response = await fetch(`data/panchang-${targetYear}.json`);
  if(!response.ok){
    if(targetYear !== 2026){
      const fallback = await fetch("data/panchang-2026.json");
      if(fallback.ok){
        hubPanchangData = await fallback.json();
        hubPanchangYear = 2026;
        return hubPanchangData;
      }
    }
    throw new Error("Hub panchang data could not be loaded");
  }
  hubPanchangData = await response.json();
  hubPanchangYear = targetYear;
  return hubPanchangData;
}

function getHubPanchangEntry(inputDate){
  if(!hubPanchangData?.entries?.length || !inputDate){
    return null;
  }
  return hubPanchangData.entries.find(item => item.isoDate === inputDate) || null;
}

function getHubNearestRecord(inputDate){
  if(!hubEphemerisData?.records?.length){
    return null;
  }
  const target = new Date(inputDate);
  const sorted = [...hubEphemerisData.records].sort((a, b) => hubParsePdfDate(a.date) - hubParsePdfDate(b.date));
  let nearest = sorted[0];
  for(const record of sorted){
    if(hubParsePdfDate(record.date) <= target){
      nearest = record;
    }else{
      break;
    }
  }
  return nearest;
}

function renderHubPlanetaryPositions(record){
  const grid = document.getElementById("hubPlanetGrid");
  const dateBadge = document.getElementById("hubTransitDate");
  const timeBadge = document.getElementById("hubTransitTime");
  if(!grid || !record){
    return;
  }

  dateBadge.textContent = `Date: ${record.date}`;
  timeBadge.textContent = `Sidereal: ${record.siderealTime}`;
  grid.innerHTML = HUB_PLANETS.map(([key, label]) => {
    const planet = record.planets[key] || {};
    return `
      <div class="jyotish-planet-card">
        <small>${label}</small>
        <strong>${planet.sign || "-"}</strong>
        <span>${planet.value || "-"}</span>
      </div>
    `;
  }).join("");
}

function getHubSadeSatiSigns(moonSign){
  const index = HUB_RASHI_ORDER.indexOf(moonSign);
  if(index === -1){
    return [];
  }
  return [
    HUB_RASHI_ORDER[(index + 11) % 12],
    HUB_RASHI_ORDER[index],
    HUB_RASHI_ORDER[(index + 1) % 12]
  ];
}

async function runHubSadeSatiCalculator(){
  const resultBox = document.getElementById("hubSadeSatiResult");
  if(!resultBox || !hubEphemerisData){
    return;
  }

  const rashi = document.getElementById("hubSadeSatiRashi")?.value || "Meen";
  const inputDate = document.getElementById("hubSadeSatiDate")?.value || hubTodayValue();
  await loadHubEphemerisYear(Number(inputDate.slice(0, 4)));
  const record = getHubNearestRecord(inputDate);
  if(!record){
    resultBox.innerHTML = "";
    return;
  }

  const shaniSign = record.planets?.saturn?.sign || "-";
  const sadeSatiSigns = getHubSadeSatiSigns(rashi);
  const active = sadeSatiSigns.includes(shaniSign);
  const phase = shaniSign === sadeSatiSigns[0] ? "Start Phase" : shaniSign === sadeSatiSigns[1] ? "Peak Phase" : shaniSign === sadeSatiSigns[2] ? "Ending Phase" : "Outside";

  resultBox.innerHTML = `
    <div class="jyotish-result-card">
      <small>Shani Sign</small>
      <strong>${shaniSign}</strong>
      <span>${record.date} ke nearest ephemeris record ke hisaab se.</span>
    </div>
    <div class="jyotish-result-card">
      <small>Sade Sati Status</small>
      <strong>${active ? "Active" : "Not Active"}</strong>
      <span>Signs: ${sadeSatiSigns.join(", ")} | Phase: ${phase}</span>
    </div>
  `;
}

function runHubMuhuratCalculator(){
  const resultBox = document.getElementById("hubMuhuratResult");
  if(!resultBox){
    return;
  }

  const dateValue = document.getElementById("hubMuhuratDate")?.value || hubTodayValue();
  const sunrise = hubTimeToMinutes(document.getElementById("hubSunriseTime")?.value || "06:00");
  const sunset = hubTimeToMinutes(document.getElementById("hubSunsetTime")?.value || "18:00");
  const date = new Date(dateValue);
  const weekday = date.getDay();
  const dayLength = sunset - sunrise;
  const slot = dayLength / 8;
  const rahuIndexMap = [7,1,6,4,5,3,2];
  const rahuIndex = rahuIndexMap[weekday];
  const rahuStart = sunrise + slot * rahuIndex;
  const rahuEnd = rahuStart + slot;
  const midday = sunrise + (dayLength / 2);
  const abhijitHalfSpan = dayLength / 30;

  resultBox.innerHTML = `
    <div class="jyotish-result-card">
      <small>Rahu Kaal</small>
      <strong>${hubFormatMinutes(rahuStart)} - ${hubFormatMinutes(rahuEnd)}</strong>
      <span>Weekday-based daylight division ke hisaab se.</span>
    </div>
    <div class="jyotish-result-card">
      <small>Abhijit Muhurat</small>
      <strong>${hubFormatMinutes(midday - abhijitHalfSpan)} - ${hubFormatMinutes(midday + abhijitHalfSpan)}</strong>
      <span>Local midday centered auspicious timing.</span>
    </div>
  `;
}

async function updateHubPanchangDate(inputId = "hubCalcDate"){
  const inputDate = document.getElementById(inputId)?.value || hubTodayValue();
  await loadHubEphemerisYear(Number(inputDate.slice(0, 4)));
  try{
    await loadHubPanchangYear(Number(inputDate.slice(0, 4)));
  }catch(error){
    console.warn("Exact Panchang dataset unavailable for selected year.", error);
  }
  const record = getHubNearestRecord(inputDate);
  renderHubPanchang(record, inputDate);
}

function getHubChoghadiyaConfig(weekday){
  const cycle = ["Udveg","Chara","Labh","Amrit","Kaal","Shubh","Rog"];
  const dayStartMap = [0,3,6,2,5,1,4];
  const nightStartMap = [4,0,3,6,2,5,1];
  const labels = {
    Udveg: "Avoid for calm starts and sensitive commitments.",
    Chara: "Good for movement, outreach, travel, and dynamic work.",
    Labh: "Useful for gains, client follow-up, and business action.",
    Amrit: "Most supportive slot for key auspicious undertakings.",
    Kaal: "Avoid for launch or sacred actions unless unavoidable.",
    Shubh: "Good for rituals, meetings, and positive beginnings.",
    Rog: "Best avoided for smooth outcomes and harmony-focused work."
  };
  return { cycle, dayStartIndex: dayStartMap[weekday] || 0, nightStartIndex: nightStartMap[weekday] || 0, labels };
}

function buildHubChoghadiyaSlots(startMinutes, slotSize, startIndex, cycle, labels, prefix){
  return Array.from({ length: 8 }, (_, index) => {
    const name = cycle[(startIndex + index) % cycle.length];
    const slotStart = startMinutes + (slotSize * index);
    const slotEnd = slotStart + slotSize;
    return `
      <div class="jyotish-observance-card">
        <small>${prefix} ${index + 1}</small>
        <strong>${name}</strong>
        <span>${hubFormatTimeRange(slotStart, slotEnd)}</span>
        <span>${labels[name]}</span>
      </div>
    `;
  }).join("");
}

function runHubChoghadiyaCalculator(){
  const resultBox = document.getElementById("hubChoghadiyaResult");
  if(!resultBox){
    return;
  }

  const dateValue = document.getElementById("hubChoghadiyaDate")?.value || hubTodayValue();
  const sunrise = hubTimeToMinutes(document.getElementById("hubChoghadiyaSunrise")?.value || "06:00");
  const sunset = hubTimeToMinutes(document.getElementById("hubChoghadiyaSunset")?.value || "18:00");
  const weekday = new Date(dateValue).getDay();
  const daySpan = Math.max(1, sunset - sunrise);
  const nightSpan = (24 * 60) - daySpan;
  const config = getHubChoghadiyaConfig(weekday);

  resultBox.innerHTML = `
    ${buildHubChoghadiyaSlots(sunrise, daySpan / 8, config.dayStartIndex, config.cycle, config.labels, "Day")}
    ${buildHubChoghadiyaSlots(sunset, nightSpan / 8, config.nightStartIndex, config.cycle, config.labels, "Night")}
  `;
}

function renderHubNarrative(record){
  const box = document.getElementById("hubTransitNarrative");
  if(!box || !record){
    return;
  }

  const shani = record.planets?.saturn;
  const guru = record.planets?.jupiter;
  const chandra = record.planets?.moon;

  box.innerHTML = `
    <p style="margin:0 0 12px"><strong style="color:var(--gold-strong)">Date:</strong> ${record.date}</p>
    <p style="margin:0">Aaj ke transit reference me Shani <b>${shani.sign}</b> me <b>${shani.value}</b> par hai, Guru <b>${guru.sign}</b> me hai aur Chandra <b>${chandra.sign}</b> me chal raha hai. Internal consultation me aap is combo ko karma pressure, expansion tone aur emotional state ke quick cross-check ke liye use kar sakte ho.</p>
  `;
}

function getHubTithi(record){
  const moon = hubAbsoluteLongitude(record.planets?.moon);
  const sun = hubAbsoluteLongitude(record.planets?.sun);
  if(moon === null || sun === null) return null;
  const diff = (moon - sun + 360) % 360;
  return Math.floor(diff / 12) + 1;
}

function getHubNakshatra(record){
  const moon = hubAbsoluteLongitude(record.planets?.moon);
  if(moon === null) return null;
  const segment = 360 / 27;
  const index = Math.floor(moon / segment);
  const pada = Math.floor((moon % segment) / (segment / 4)) + 1;
  return {
    name: HUB_NAKSHATRAS[index] || "-",
    pada
  };
}

function getHubYoga(record){
  const moon = hubAbsoluteLongitude(record.planets?.moon);
  const sun = hubAbsoluteLongitude(record.planets?.sun);
  if(moon === null || sun === null) return "-";
  const value = (moon + sun) % 360;
  const index = Math.floor(value / (360 / 27));
  return HUB_YOGA_NAMES[index] || "-";
}

function getHubKarana(record){
  const tithi = getHubTithi(record);
  if(!tithi) return "-";
  const halfIndex = ((tithi - 1) * 2) % HUB_KARANA_NAMES.length;
  return HUB_KARANA_NAMES[halfIndex] || "-";
}

function renderHubPanchang(record, inputDate = hubTodayValue()){
  const box = document.getElementById("hubPanchangGrid");
  if(!box || !record) return;
  const pdfEntry = getHubPanchangEntry(inputDate);
  const inputYear = Number(String(inputDate).slice(0, 4));

  if(pdfEntry){
    box.innerHTML = `
      <div class="jyotish-result-card">
        <small>Vaar / Sunrise</small>
        <strong>${pdfEntry.weekday}</strong>
        <span>Sunrise: ${pdfEntry.sunrise}</span>
      </div>
      <div class="jyotish-result-card">
        <small>Amant / Purnimant</small>
        <strong>${pdfEntry.amant || "-"}</strong>
        <span>${pdfEntry.purnimant || "-"}</span>
      </div>
      <div class="jyotish-result-card">
        <small>Tithi</small>
        <strong>${pdfEntry.tithi?.map(item => item.name).join(", ") || "-"}</strong>
        <span>${pdfEntry.tithi?.map(item => `${item.start}-${item.end}`).join(" | ") || "Time range pending"}</span>
      </div>
      <div class="jyotish-result-card">
        <small>Nakshatra</small>
        <strong>${pdfEntry.nakshatra?.map(item => item.name).join(", ") || "-"}</strong>
        <span>${pdfEntry.nakshatra?.map(item => `${item.start}-${item.end}`).join(" | ") || "Time range pending"}</span>
      </div>
      <div class="jyotish-result-card">
        <small>Yoga</small>
        <strong>${pdfEntry.yoga?.map(item => item.name).join(", ") || "-"}</strong>
        <span>${pdfEntry.yoga?.map(item => `${item.start}-${item.end}`).join(" | ") || "Time range pending"}</span>
      </div>
      <div class="jyotish-result-card">
        <small>Karan</small>
        <strong>${pdfEntry.karan?.map(item => item.name).join(", ") || "-"}</strong>
        <span>${pdfEntry.karan?.map(item => `${item.start}-${item.end}`).join(" | ") || "Time range pending"}</span>
      </div>
    `;
    return;
  }

  const date = hubParsePdfDate(record.date);
  const weekday = date.toLocaleDateString("en-US", { weekday: "long" });
  const tithi = getHubTithi(record);
  const nakshatra = getHubNakshatra(record);
  const paksha = tithi <= 15 ? "Shukla Paksha" : "Krishna Paksha";

  box.innerHTML = `
    <div class="jyotish-result-card">
      <small>Vaar</small>
      <strong>${weekday}</strong>
      <span>Date reference: ${record.date}</span>
    </div>
    <div class="jyotish-result-card">
      <small>Tithi</small>
      <strong>${tithi || "-"}</strong>
      <span>${paksha}</span>
    </div>
    <div class="jyotish-result-card">
      <small>Nakshatra</small>
      <strong>${nakshatra?.name || "-"}</strong>
      <span>Pada ${nakshatra?.pada || "-"}</span>
    </div>
    <div class="jyotish-result-card">
      <small>Yoga / Karana</small>
      <strong>${getHubYoga(record)}</strong>
      <span>Karana: ${getHubKarana(record)}</span>
    </div>
    <div class="jyotish-result-card">
      <small>Panchang Source</small>
      <strong>${inputYear === 2026 ? "Ephemeris-derived" : "Future-year PDF pending"}</strong>
      <span>${inputYear === 2026 ? "PDF entry unavailable for this date, calculated fallback shown." : `panchang-${inputYear}.json add hote hi exact PDF timings show honge.`}</span>
    </div>
  `;
}

function formatDailyPanchangItems(items){
  return items?.length
    ? items.map(item => `${item.name}${item.start || item.end ? ` (${item.start || "-"}-${item.end || "-"})` : ""}`).join(", ")
    : "-";
}

function setDailyPanchangLoading(message = "Loading..."){
  const content = document.getElementById("dailyPanchangContent");
  if(content){
    content.innerHTML = `<div class="daily-panchang-status">${message}</div>`;
  }
}

async function updateDailyPanchangPopup(inputDate = hubTodayValue()){
  const content = document.getElementById("dailyPanchangContent");
  const title = document.getElementById("dailyPanchangTitle");
  const dateInput = document.getElementById("dailyPanchangDate");
  if(!content){
    return;
  }

  const selectedDate = inputDate || hubTodayValue();
  if(dateInput){
    dateInput.value = selectedDate;
  }
  if(title){
    title.textContent = `Daily Panchang - ${selectedDate}`;
  }

  setDailyPanchangLoading("Panchang details load ho rahe hain...");

  try{
    await loadHubEphemerisYear(Number(selectedDate.slice(0, 4)));
    try{
      await loadHubPanchangYear(Number(selectedDate.slice(0, 4)));
    }catch(error){
      console.warn("Exact panchang data unavailable, using calculated fallback.", error);
    }

    const record = getHubNearestRecord(selectedDate);
    const pdfEntry = getHubPanchangEntry(selectedDate);
    const nakshatra = record ? getHubNakshatra(record) : null;
    const tithi = record ? getHubTithi(record) : null;
    const moonSign = record?.planets?.moon?.sign || "-";
    const sunSign = record?.planets?.sun?.sign || "-";

    content.innerHTML = `
      <div class="daily-panchang-card primary">
        <span>Tithi</span>
        <strong>${pdfEntry ? formatDailyPanchangItems(pdfEntry.tithi) : (tithi || "-")}</strong>
        <small>${pdfEntry ? "Exact PDF timing" : (tithi ? (tithi <= 15 ? "Shukla Paksha" : "Krishna Paksha") : "-")}</small>
      </div>
      <div class="daily-panchang-card">
        <span>Rashi</span>
        <strong>${moonSign}</strong>
        <small>Moon Rashi | Sun: ${sunSign}</small>
      </div>
      <div class="daily-panchang-card">
        <span>Nakshatra</span>
        <strong>${pdfEntry ? formatDailyPanchangItems(pdfEntry.nakshatra) : (nakshatra?.name || "-")}</strong>
        <small>${pdfEntry ? "Exact PDF timing" : `Pada ${nakshatra?.pada || "-"}`}</small>
      </div>
      <div class="daily-panchang-card">
        <span>Vaar / Sunrise</span>
        <strong>${pdfEntry?.weekday || (record ? hubParsePdfDate(record.date).toLocaleDateString("en-US", { weekday:"long" }) : "-")}</strong>
        <small>Sunrise: ${pdfEntry?.sunrise || "-"}</small>
      </div>
      <div class="daily-panchang-card">
        <span>Yoga</span>
        <strong>${pdfEntry ? formatDailyPanchangItems(pdfEntry.yoga) : (record ? getHubYoga(record) : "-")}</strong>
        <small>Daily reference</small>
      </div>
      <div class="daily-panchang-card">
        <span>Karan</span>
        <strong>${pdfEntry ? formatDailyPanchangItems(pdfEntry.karan) : (record ? getHubKarana(record) : "-")}</strong>
        <small>${pdfEntry ? "Exact PDF timing" : "Calculated fallback"}</small>
      </div>
    `;
  }catch(error){
    console.error("Unable to load daily panchang", error);
    content.innerHTML = `<div class="daily-panchang-status">Daily Panchang load nahi ho pa raha.</div>`;
  }
}

async function openDailyPanchangPopup(inputDate = hubTodayValue()){
  const modal = document.getElementById("dailyPanchangModal");
  if(!modal){
    return;
  }
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  await updateDailyPanchangPopup(inputDate);
}

function closeDailyPanchangPopup(){
  const modal = document.getElementById("dailyPanchangModal");
  if(modal){
    modal.classList.add("hidden");
  }
  document.body.style.overflow = "";
}

function handleDailyPanchangBackdrop(event){
  if(event.target?.id === "dailyPanchangModal"){
    closeDailyPanchangPopup();
  }
}

async function runHubMoonCalculator(){
  const resultBox = document.getElementById("hubMoonCalcResult");
  if(!resultBox || !hubEphemerisData) return;

  const inputDate = document.getElementById("hubCalcDate")?.value || hubTodayValue();
  const mode = document.getElementById("hubCalcMode")?.value || "rashi";
  await loadHubEphemerisYear(Number(inputDate.slice(0, 4)));
  const record = getHubNearestRecord(inputDate);
  if(!record){
    resultBox.innerHTML = "";
    return;
  }

  if(mode === "rashi"){
    resultBox.innerHTML = `
      <div class="jyotish-result-card">
        <small>Moon Sign</small>
        <strong>${record.planets?.moon?.sign || "-"}</strong>
        <span>${record.date} ke nearest ephemeris record ke hisaab se.</span>
      </div>
      <div class="jyotish-result-card">
        <small>Longitude</small>
        <strong>${record.planets?.moon?.value || "-"}</strong>
        <span>Use this for daily consultation and rashi validation.</span>
      </div>
    `;
    return;
  }

  const nakshatra = getHubNakshatra(record);
  resultBox.innerHTML = `
    <div class="jyotish-result-card">
      <small>Nakshatra</small>
      <strong>${nakshatra?.name || "-"}</strong>
      <span>Calculated from Moon longitude.</span>
    </div>
    <div class="jyotish-result-card">
      <small>Pada</small>
      <strong>${nakshatra?.pada || "-"}</strong>
      <span>Moon sign: ${record.planets?.moon?.sign || "-"}</span>
    </div>
  `;
}

function getHubNavamsaSign(sign, degreeValue){
  const signIndex = HUB_RASHI_ORDER.indexOf(sign);
  if(signIndex === -1) return "-";
  const padaSize = 30 / 9;
  const navamsaOffset = Math.floor(degreeValue / padaSize);
  return HUB_RASHI_ORDER[(signIndex + navamsaOffset) % 12];
}

function runHubNavamsaCalculator(){
  const resultBox = document.getElementById("hubNavamsaResult");
  if(!resultBox) return;

  const sign = document.getElementById("hubNavamsaRashi")?.value || "Meen";
  const degree = Number(document.getElementById("hubNavamsaDegree")?.value || 0);
  const minute = Number(document.getElementById("hubNavamsaMinute")?.value || 0);
  const totalDegree = Math.min(29.999, Math.max(0, degree + (minute / 60)));
  const navamsa = getHubNavamsaSign(sign, totalDegree);
  const pada = Math.floor(totalDegree / (30 / 9)) + 1;

  resultBox.innerHTML = `
    <div class="jyotish-result-card">
      <small>Navamsa Sign</small>
      <strong>${navamsa}</strong>
      <span>${sign} ${degree}° ${minute}' ke hisaab se D9 sign.</span>
    </div>
    <div class="jyotish-result-card">
      <small>Navamsa Pada</small>
      <strong>${pada}</strong>
      <span>Same sign ke 9 divisions me calculated slot.</span>
    </div>
  `;
}

function runHubPurposeMuhurat(){
  const resultBox = document.getElementById("hubPurposeMuhuratResult");
  if(!resultBox){
    return;
  }

  const purpose = document.getElementById("hubMuhuratPurpose")?.value || "general";
  const dateValue = document.getElementById("hubPurposeDate")?.value || hubTodayValue();
  const sunrise = hubTimeToMinutes(document.getElementById("hubSunriseTime")?.value || "06:00");
  const sunset = hubTimeToMinutes(document.getElementById("hubSunsetTime")?.value || "18:00");
  const weekday = new Date(dateValue).getDay();
  const dayLength = Math.max(1, sunset - sunrise);
  const slot = dayLength / 8;
  const rahuIndexMap = [7,1,6,4,5,3,2];
  const rahuStart = sunrise + slot * rahuIndexMap[weekday];
  const rahuEnd = rahuStart + slot;
  const midday = sunrise + (dayLength / 2);
  const abhijitHalfSpan = dayLength / 30;
  const config = getHubChoghadiyaConfig(weekday);
  const favorableMap = {
    general: ["Shubh","Labh","Amrit","Chara"],
    marriage: ["Shubh","Amrit","Labh"],
    business: ["Labh","Chara","Shubh"],
    travel: ["Chara","Labh","Shubh"]
  };
  const preferred = favorableMap[purpose] || favorableMap.general;
  const bestSlot = Array.from({ length: 8 }, (_, index) => {
    const name = config.cycle[(config.dayStartIndex + index) % config.cycle.length];
    return { index, name };
  }).find((item) => preferred.includes(item.name)) || { index: 0, name: config.cycle[config.dayStartIndex] };
  const bestStart = sunrise + slot * bestSlot.index;
  const purposeLabels = {
    general: "Daily auspicious work, pooja, sign-off, and consultations.",
    marriage: "Harmony-first window that avoids Rahu Kaal and prefers Shubh/Amrit quality.",
    business: "Useful for agreements, launches, collections, and client movement.",
    travel: "Movement-friendly timing with Chara/Labh preference and Rahu Kaal avoidance."
  };

  resultBox.innerHTML = `
    <div class="jyotish-result-card">
      <small>Recommended Slot</small>
      <strong>${bestSlot.name}</strong>
      <span>${hubFormatTimeRange(bestStart, bestStart + slot)}</span>
    </div>
    <div class="jyotish-result-card">
      <small>Abhijit Support</small>
      <strong>${hubFormatTimeRange(midday - abhijitHalfSpan, midday + abhijitHalfSpan)}</strong>
      <span>${purposeLabels[purpose]}</span>
    </div>
    <div class="jyotish-result-card">
      <small>Avoid Window</small>
      <strong>Rahu Kaal</strong>
      <span>${hubFormatTimeRange(rahuStart, rahuEnd)}</span>
    </div>
    <div class="jyotish-result-card">
      <small>Reading Note</small>
      <strong>${purpose.charAt(0).toUpperCase() + purpose.slice(1)} Focus</strong>
      <span>Day quality, Abhijit support aur Rahu avoidance ko saath me dekhkar final suggestion do.</span>
    </div>
  `;
}

function collectUpcomingObservances(limit = 4){
  if(!hubEphemerisData?.records?.length){
    return {};
  }
  const output = { purnima: null, amavasya: null, ekadashi: null, sankranti: null };
  const today = new Date(hubTodayValue());

  for(let i = 0; i < hubEphemerisData.records.length; i++){
    const record = hubEphemerisData.records[i];
    const recordDate = hubParsePdfDate(record.date);
    if(recordDate < today) continue;

    const tithi = getHubTithi(record);
    const previous = hubEphemerisData.records[i - 1];
    const previousTithi = previous ? getHubTithi(previous) : null;
    const previousSunSign = previous?.planets?.sun?.sign;

    if(!output.purnima && tithi === 15){
      output.purnima = record;
    }
    if(!output.amavasya && tithi === 30){
      output.amavasya = record;
    }
    if(!output.ekadashi && (tithi === 11 || tithi === 26) && previousTithi !== tithi){
      output.ekadashi = record;
    }
    if(!output.sankranti && previousSunSign && previousSunSign !== record.planets?.sun?.sign){
      output.sankranti = record;
    }

    if(Object.values(output).every(Boolean)){
      break;
    }
  }

  return output;
}

function renderHubObservances(){
  const box = document.getElementById("hubObservanceGrid");
  if(!box || !hubEphemerisData) return;

  const items = collectUpcomingObservances();
  box.innerHTML = `
    <div class="jyotish-observance-card">
      <small>Purnima</small>
      <strong>${items.purnima?.date || "-"}</strong>
      <span>Moon sign: ${items.purnima?.planets?.moon?.sign || "-"}</span>
    </div>
    <div class="jyotish-observance-card">
      <small>Amavasya</small>
      <strong>${items.amavasya?.date || "-"}</strong>
      <span>Sun sign: ${items.amavasya?.planets?.sun?.sign || "-"}</span>
    </div>
    <div class="jyotish-observance-card">
      <small>Ekadashi</small>
      <strong>${items.ekadashi?.date || "-"}</strong>
      <span>Tithi-based upcoming observance</span>
    </div>
    <div class="jyotish-observance-card">
      <small>Sankranti</small>
      <strong>${items.sankranti?.date || "-"}</strong>
      <span>Sun enters ${items.sankranti?.planets?.sun?.sign || "-"}</span>
    </div>
  `;
}

async function loadJyotishHub(){
  if(jyotishHubLoadPromise){
    return jyotishHubLoadPromise;
  }
  jyotishHubLoadPromise = loadJyotishHubInner().finally(() => {
    jyotishHubLoadPromise = null;
  });
  return jyotishHubLoadPromise;
}

async function loadJyotishHubInner(){
  const section = document.getElementById("jyotish-hub");
  if(!section){
    return;
  }

  try{
    const today = hubTodayValue();
    await loadHubEphemerisData();
    try{
      await loadHubPanchangYear(Number(today.slice(0, 4)));
    }catch(panchangError){
      console.warn("Panchang PDF dataset unavailable, falling back to ephemeris-derived panchang.", panchangError);
    }

    const sadeDate = document.getElementById("hubSadeSatiDate");
    const muhuratDate = document.getElementById("hubMuhuratDate");
    const calcDate = document.getElementById("hubCalcDate");
    const choghadiyaDate = document.getElementById("hubChoghadiyaDate");
    const purposeDate = document.getElementById("hubPurposeDate");
    const panchangDate = document.getElementById("hubPanchangDate");

    if(sadeDate && !sadeDate.value){
      sadeDate.value = today;
    }
    if(muhuratDate && !muhuratDate.value){
      muhuratDate.value = today;
    }
    if(calcDate && !calcDate.value){
      calcDate.value = today;
    }
    if(panchangDate && !panchangDate.value){
      panchangDate.value = today;
    }
    if(choghadiyaDate && !choghadiyaDate.value){
      choghadiyaDate.value = today;
    }
    if(purposeDate && !purposeDate.value){
      purposeDate.value = today;
    }

    const record = getHubNearestRecord(today);
    renderHubPlanetaryPositions(record);
    renderHubNarrative(record);
    renderHubPanchang(record, today);
    renderHubObservances();
    await runHubSadeSatiCalculator();
    runHubMuhuratCalculator();
    runHubChoghadiyaCalculator();
    await runHubMoonCalculator();
    runHubNavamsaCalculator();
    runHubPurposeMuhurat();
  }catch(error){
    console.error("Unable to load Jyotish Hub", error);
  }
}

window.loadJyotishHub = loadJyotishHub;
window.runHubSadeSatiCalculator = runHubSadeSatiCalculator;
window.runHubMuhuratCalculator = runHubMuhuratCalculator;
window.runHubChoghadiyaCalculator = runHubChoghadiyaCalculator;
window.runHubMoonCalculator = runHubMoonCalculator;
window.runHubNavamsaCalculator = runHubNavamsaCalculator;
window.runHubPurposeMuhurat = runHubPurposeMuhurat;
window.updateHubPanchangDate = updateHubPanchangDate;
window.openDailyPanchangPopup = openDailyPanchangPopup;
window.closeDailyPanchangPopup = closeDailyPanchangPopup;
window.handleDailyPanchangBackdrop = handleDailyPanchangBackdrop;
window.updateDailyPanchangPopup = updateDailyPanchangPopup;

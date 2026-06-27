let ephemerisData = null;
let fullEphemerisData = null;
let fullEphemerisPromise = null;
let transitSummary = null;
let nakshatraNavmanshData = null;
let transitFinderRowCount = 0;
let ephemerisModuleLoadPromise = null;
let planetTimelineCache = {};
const ephemerisYearCache = new Map();
const PLANET_SEQUENCE = [
  { key: "sun", label: "Ravi" },
  { key: "moon", label: "Chandra" },
  { key: "mars", label: "Mangal" },
  { key: "mercury", label: "Budh" },
  { key: "jupiter", label: "Guru" },
  { key: "venus", label: "Shukra" },
  { key: "saturn", label: "Shani" },
  { key: "rahu", label: "Rahu" },
  { key: "ketu", label: "Ketu" }
];
const COMBUST_LIMITS = {
  mercury: 14,
  venus: 10,
  mars: 17,
  jupiter: 11,
  saturn: 15
};

const RASHI_ORDER = [
  "Mesh",
  "Vrishabh",
  "Mithun",
  "Kark",
  "Simha",
  "Kanya",
  "Tula",
  "Vrischik",
  "Dhanu",
  "Makar",
  "Kumbh",
  "Meen"
];

const PLANET_TIMELINE_CONFIG = [
  { key:"sun", label:"Ravi", amount:12, unit:"month", display:"12 months" },
  { key:"moon", label:"Chandra", amount:3, unit:"month", display:"3 months" },
  { key:"mars", label:"Mangal", amount:3, unit:"year", display:"3 years" },
  { key:"mercury", label:"Budh", amount:12, unit:"month", display:"12 months" },
  { key:"jupiter", label:"Guru", amount:12, unit:"year", display:"12 years" },
  { key:"venus", label:"Shukra", amount:1, unit:"year", display:"1 year" },
  { key:"saturn", label:"Shani", amount:30, unit:"year", display:"30 years" },
  { key:"rahu", label:"Rahu", amount:18, unit:"year", display:"18 years" },
  { key:"ketu", label:"Ketu", amount:18, unit:"year", display:"18 years" }
];

async function loadEphemerisData(){
  const selectedYear = Number((getSelectedReadingDate() || getTodayInputValue()).slice(0, 4));
  const targetYear = selectedYear >= 2026 && selectedYear <= 2050 ? selectedYear : 2026;
  if(ephemerisData?.year === targetYear){
    return ephemerisData;
  }

  if(ephemerisYearCache.has(targetYear)){
    ephemerisData = ephemerisYearCache.get(targetYear);
    return ephemerisData;
  }

  const response = await fetch(`data/ephemeris-${targetYear}.json`);
  if(!response.ok){
    throw new Error("Ephemeris data file could not be loaded");
  }

  ephemerisData = await response.json();
  ephemerisYearCache.set(targetYear, ephemerisData);
  return ephemerisData;
}

async function loadFullEphemerisData(){
  if(fullEphemerisData){
    return fullEphemerisData;
  }
  if(fullEphemerisPromise){
    return fullEphemerisPromise;
  }

  fullEphemerisPromise = (async () => {
    const years = Array.from({ length:25 }, (_, index) => 2026 + index);
    const files = await Promise.all(years.map(async year => {
      const response = await fetch(`data/ephemeris-${year}.json`);
      if(!response.ok) return [];
      const data = await response.json();
      ephemerisYearCache.set(year, data);
      return data.records || [];
    }));

    fullEphemerisData = {
      source:"Year-wise ephemeris 2026-2050",
      records:files.flat()
    };
    return fullEphemerisData;
  })().finally(() => {
    fullEphemerisPromise = null;
  });

  return fullEphemerisPromise;
}

async function loadNakshatraNavmanshData(){
  if(nakshatraNavmanshData){
    return nakshatraNavmanshData;
  }

  const response = await fetch("data/nakshatra-navmansh.json");
  if(!response.ok){
    throw new Error("Nakshatra Navmansh reference could not be loaded");
  }

  nakshatraNavmanshData = await response.json();
  return nakshatraNavmanshData;
}

function normalizeDateToPdfFormat(dateInput){
  const date = new Date(dateInput);
  const day = ("0" + date.getDate()).slice(-2);
  const month = ("0" + (date.getMonth() + 1)).slice(-2);
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function findEphemerisRecord(dateInput){
  if(!ephemerisData) return null;
  const key = normalizeDateToPdfFormat(dateInput);
  return ephemerisData.records.find(record => record.date === key) || null;
}

function getSelectedReadingDate(){
  const input = document.getElementById("ephemerisDate");
  return input?.value || "";
}

function getTodayInputValue(){
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLongitudeValueToDegrees(value){
  if(!value) return null;
  const parts = String(value).split(":").map(Number);
  if(parts.some(Number.isNaN)) return null;
  const deg = parts[0] || 0;
  const min = parts[1] || 0;
  const sec = parts[2] || 0;
  return deg + (min / 60) + (sec / 3600);
}

function getAbsoluteLongitude(planet){
  if(!planet?.sign) return null;
  const signIndex = RASHI_ORDER.indexOf(planet.sign);
  const intraSign = parseLongitudeValueToDegrees(planet.value);
  if(signIndex === -1 || intraSign === null) return null;
  return signIndex * 30 + intraSign;
}

function normalizeAbsoluteDegree(value){
  if(value === null || value === undefined || Number.isNaN(value)){
    return null;
  }
  const normalized = ((Number(value) % 360) + 360) % 360;
  return normalized === 0 ? 360 : normalized;
}

function getNakshatraNavmanshForPlanet(planet){
  const absoluteDegree = normalizeAbsoluteDegree(getAbsoluteLongitude(planet));
  if(absoluteDegree === null || !nakshatraNavmanshData?.rows?.length){
    return null;
  }

  return nakshatraNavmanshData.rows.find(row => absoluteDegree <= row.endDegree) || nakshatraNavmanshData.rows[nakshatraNavmanshData.rows.length - 1];
}

function getPreviousExcelBoundary(reference){
  if(!reference || !nakshatraNavmanshData?.rows?.length){
    return 0;
  }

  const previous = nakshatraNavmanshData.rows.find(row => row.serial === reference.serial - 1);
  return previous?.endDegree || 0;
}

function getExcelMatchStatus(planet, reference){
  if(!planet?.sign || !reference?.rashi){
    return "-";
  }

  return planet.sign === reference.rashi ? "Same" : "Check";
}

function getPlanetDirection(record, planetKey){
  if(planetKey === "rahu" || planetKey === "ketu"){
    return "R";
  }

  if(planetKey === "sun" || planetKey === "moon"){
    return "-";
  }

  const currentIndex = ephemerisData?.records?.findIndex(item => item.date === record.date) ?? -1;
  if(currentIndex === -1){
    return "-";
  }

  const currentLongitude = getAbsoluteLongitude(record.planets?.[planetKey]);
  if(currentLongitude === null){
    return "-";
  }

  const previous = ephemerisData.records[currentIndex - 1];
  const next = ephemerisData.records[currentIndex + 1];
  const previousLongitude = previous ? getAbsoluteLongitude(previous.planets?.[planetKey]) : null;
  const nextLongitude = next ? getAbsoluteLongitude(next.planets?.[planetKey]) : null;

  if(previousLongitude !== null){
    return currentLongitude < previousLongitude ? "R" : "D";
  }

  if(nextLongitude !== null){
    return nextLongitude < currentLongitude ? "R" : "D";
  }

  return "-";
}

function getPlanetCombustStatus(record, planetKey){
  if(["sun", "moon", "rahu", "ketu"].includes(planetKey)){
    return "-";
  }

  const limit = COMBUST_LIMITS[planetKey];
  if(!limit){
    return "-";
  }

  const sunLongitude = getAbsoluteLongitude(record.planets?.sun);
  const planetLongitude = getAbsoluteLongitude(record.planets?.[planetKey]);
  if(sunLongitude === null || planetLongitude === null){
    return "-";
  }

  const rawDifference = Math.abs(planetLongitude - sunLongitude);
  const angularDifference = Math.min(rawDifference, 360 - rawDifference);
  return angularDifference <= limit ? "Combust" : "-";
}

function buildPlanetCard(label, value, planet){
  const reference = getNakshatraNavmanshForPlanet(planet);
  return `
    <div class="ephemeris-planet">
      <span>${label}</span>
      <strong>${value}</strong>
      ${reference ? `
        <small class="ephemeris-planet-meta">
          ${reference.nakshatra} ${reference.charan} | ${reference.lord} | Navmansh ${reference.navmansh}
        </small>
      ` : ""}
    </div>
  `;
}

function renderTransitSequenceTable(record){
  const tableBox = document.getElementById("transitSequenceTable");
  if(!tableBox) return;

  if(!record){
    tableBox.innerHTML = "";
    return;
  }

  tableBox.innerHTML = `
    <div class="card ephemeris-sequence-card">
      <div class="ephemeris-report-head">
        <span class="ephemeris-report-kicker">TRANSIT REFERENCE SHEET</span>
        <h4>Fixed Transit Sequence</h4>
        <p class="ephemeris-note">Place: India | Time reference: ${record.siderealTime} | Rashi order fixed as Mesh to Meen.</p>
      </div>
      <div class="ephemeris-sequence-meta">
        <span><b>Date:</b> ${record.date}</span>
        <span><b>Sidereal Time:</b> ${record.siderealTime}</span>
        <span><b>Reference:</b> India Ephemeris + Excel Nakshatra/Navmansh</span>
      </div>
      <table class="ephemeris-table">
        <thead>
          <tr>
            <th>Planet</th>
            <th>Rashi</th>
            <th>Longitude</th>
            <th>Nakshatra</th>
            <th>Charan</th>
            <th>Lord</th>
            <th>Navmansh</th>
            <th>Direction</th>
            <th>Combust</th>
          </tr>
        </thead>
        <tbody>
          ${PLANET_SEQUENCE.map(({ key, label }) => {
            const planet = record.planets[key] || {};
            const reference = getNakshatraNavmanshForPlanet(planet);
            return `
              <tr>
                <td>${label}</td>
                <td>${planet.sign || "-"}</td>
                <td>${planet.value || "-"}</td>
                <td>${reference?.nakshatra || "-"}</td>
                <td>${reference?.charan || "-"}</td>
                <td>${reference?.lord || "-"}</td>
                <td>${reference?.navmansh || "-"}</td>
                <td>${getPlanetDirection(record, key)}</td>
                <td>${getPlanetCombustStatus(record, key)}</td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function getPlanetLabel(key){
  const labels = {
    sun: "Ravi",
    moon: "Chandra",
    mars: "Mangal",
    mercury: "Budh",
    jupiter: "Guru",
    venus: "Shukra",
    saturn: "Shani",
    rahu: "Rahu",
    ketu: "Ketu",
    uranus: "Uranus",
    neptune: "Neptune",
    pluto: "Pluto"
  };

  return labels[key] || key;
}

function getTransitPlanetOptions(selectedValue){
  return `
    <option value="" ${!selectedValue ? "selected" : ""} disabled>Select Planet</option>
    ${PLANET_SEQUENCE.map(({ key, label }) => `
    <option value="${key}" ${selectedValue === key ? "selected" : ""}>${label}</option>
  `).join("")}
  `;
}

function getTransitSignOptions(selectedValue){
  return `
    <option value="" ${!selectedValue ? "selected" : ""} disabled>Select Sign</option>
    ${RASHI_ORDER.map(sign => `
    <option value="${sign}" ${selectedValue === sign ? "selected" : ""}>${sign}</option>
  `).join("")}
  `;
}

function addTransitFinderRow(defaults = {}){
  const rowsBox = document.getElementById("transitFinderRows");
  if(!rowsBox) return;

  transitFinderRowCount += 1;
  const rowId = `transitFinderRow${transitFinderRowCount}`;
  const planetValue = defaults.planet || "";
  const signValue = defaults.sign || "";
  const signAltValue = defaults.signAlt || "";

  const row = document.createElement("div");
  row.className = "transit-finder-row";
  row.dataset.rowId = rowId;
  row.innerHTML = `
    <div class="transit-finder-index">${rowsBox.children.length + 1}</div>
    <select class="transit-finder-planet" onchange="renderTransitFinder()">
      ${getTransitPlanetOptions(planetValue)}
    </select>
    <select class="transit-finder-sign" onchange="renderTransitFinder()">
      ${getTransitSignOptions(signValue)}
    </select>
    <select class="transit-finder-sign-alt" onchange="renderTransitFinder()">
      ${getTransitSignOptions(signAltValue)}
    </select>
    <button type="button" class="secondary-btn transit-finder-remove" onclick="removeTransitFinderRow('${rowId}')">Remove</button>
  `;

  rowsBox.appendChild(row);
  syncTransitFinderRows();
}

function removeTransitFinderRow(rowId){
  const rowsBox = document.getElementById("transitFinderRows");
  if(!rowsBox) return;

  const row = rowsBox.querySelector(`[data-row-id="${rowId}"]`);
  if(row){
    row.remove();
  }

  if(!rowsBox.children.length){
    addTransitFinderRow();
    return;
  }

  syncTransitFinderRows();
  renderTransitFinder();
}

function syncTransitFinderRows(){
  const rows = Array.from(document.querySelectorAll(".transit-finder-row"));
  rows.forEach((row, index) => {
    const badge = row.querySelector(".transit-finder-index");
    const removeButton = row.querySelector(".transit-finder-remove");
    if(badge){
      badge.textContent = String(index + 1);
    }
    if(removeButton){
      removeButton.disabled = rows.length === 1;
    }
  });
}

function clearTransitFinder(){
  const rowsBox = document.getElementById("transitFinderRows");
  if(rowsBox){
    rowsBox.innerHTML = "";
  }
  transitFinderRowCount = 0;
  addTransitFinderRow();

  const rangeSelect = document.getElementById("transitYearRange");
  if(rangeSelect){
    rangeSelect.value = "5";
  }

  const resultBox = document.getElementById("transitFinderResult");
  if(resultBox){
    resultBox.innerHTML = `<p class="ephemeris-note">Transit filter dekhne ke liye pehle dropdown se options select kijiye.</p>`;
  }

  renderTransitSequenceTable(findEphemerisRecord(getSelectedReadingDate()));
}

function getTransitFinderSelections(){
  return Array.from(document.querySelectorAll(".transit-finder-row")).map((row, index) => ({
    index:index + 1,
    planetKey:row.querySelector(".transit-finder-planet")?.value || "",
    sign:row.querySelector(".transit-finder-sign")?.value || "",
    signAlt:row.querySelector(".transit-finder-sign-alt")?.value || ""
  })).filter(item => item.planetKey || item.sign || item.signAlt);
}

function getMoonRelation(janmaRashi, currentMoonSign){
  const janmaIndex = RASHI_ORDER.indexOf(janmaRashi);
  const currentIndex = RASHI_ORDER.indexOf(currentMoonSign);

  if(janmaIndex === -1 || currentIndex === -1){
    return "";
  }

  const distance = (currentIndex - janmaIndex + 12) % 12;
  return `${distance + 1}th from Janma Rashi`;
}

function renderEphemerisRecord(record){
  const summary = document.getElementById("ephemerisSummary");
  const planetGrid = document.getElementById("ephemerisPlanetGrid");
  const notes = document.getElementById("ephemerisReadingNotes");

  if(!summary || !planetGrid || !notes) return;

  if(!record){
    summary.innerHTML = "<p>No ephemeris record found for this date.</p>";
    planetGrid.innerHTML = "";
    notes.innerHTML = "";
    return;
  }

  summary.innerHTML = `
    <div class="ephemeris-summary-grid">
      <div class="ephemeris-summary-card">
        <span>Date</span>
        <strong>${record.date} (${record.weekday})</strong>
      </div>
    </div>
  `;
  notes.innerHTML = "";
  planetGrid.innerHTML = "";
}

function getSadeSatiSigns(moonSign){
  const moonIndex = RASHI_ORDER.indexOf(moonSign);
  if(moonIndex === -1) return [];

  return [
    RASHI_ORDER[(moonIndex + 11) % 12],
    RASHI_ORDER[moonIndex],
    RASHI_ORDER[(moonIndex + 1) % 12]
  ];
}

function parsePdfDate(dateString){
  const [day, month, year] = dateString.split("/").map(Number);
  return new Date(year, month - 1, day);
}

function getTransitYearRangeValue(){
  return document.getElementById("transitYearRange")?.value || "max";
}

function getTransitRangeLimitDates(){
  const yearRange = getTransitYearRangeValue();
  if(yearRange === "max"){
    return null;
  }

  const baseInput = getSelectedReadingDate() || getTodayInputValue();
  const startDate = new Date(baseInput);
  if(Number.isNaN(startDate.getTime())){
    return null;
  }

  const endDate = new Date(startDate);
  endDate.setFullYear(endDate.getFullYear() + Number(yearRange));
  return { startDate, endDate };
}

function filterTransitRangesByYearLimit(ranges){
  const limits = getTransitRangeLimitDates();
  if(!limits){
    return ranges;
  }

  return ranges.reduce((filteredRanges, range) => {
    const rangeStart = parsePdfDate(range.start);
    const rangeEnd = parsePdfDate(range.end);
    if(rangeEnd < limits.startDate || rangeStart > limits.endDate){
      return filteredRanges;
    }

    filteredRanges.push({
      start: formatTransitRangeDate(rangeStart < limits.startDate ? limits.startDate : rangeStart),
      end: formatTransitRangeDate(rangeEnd > limits.endDate ? limits.endDate : rangeEnd)
    });
    return filteredRanges;
  }, []);
}

function formatTransitRangeDate(date){
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()}`;
}

function getTransitFinderRanges(selection){
  const primaryRanges = transitSummary?.[selection.planetKey]?.[selection.sign] || [];
  const secondaryRanges = selection.signAlt && selection.signAlt !== selection.sign
    ? (transitSummary?.[selection.planetKey]?.[selection.signAlt] || [])
    : [];
  const combinedRanges = [...primaryRanges, ...secondaryRanges].filter((range, index, array) =>
    index === array.findIndex(item => item.start === range.start && item.end === range.end)
  );
  return filterTransitRangesByYearLimit(combinedRanges);
}

function getTransitSelectionLabel(selection){
  const signs = [selection.sign, selection.signAlt].filter((sign, index, array) =>
    sign && array.indexOf(sign) === index
  );
  return `${selection.index}. ${getPlanetLabel(selection.planetKey)} in ${signs.join(" / ")}`;
}

function buildCombinedTransitRanges(selections){
  const rangeGroups = selections.map(selection => getTransitFinderRanges(selection));
  if(!rangeGroups.length || rangeGroups.some(ranges => !ranges.length)){
    return [];
  }

  let intersections = rangeGroups[0].map(range => ({
    start: parsePdfDate(range.start),
    end: parsePdfDate(range.end)
  }));

  for(const ranges of rangeGroups.slice(1)){
    const nextIntersections = [];
    const normalizedRanges = ranges.map(range => ({
      start: parsePdfDate(range.start),
      end: parsePdfDate(range.end)
    }));

    intersections.forEach(currentRange => {
      normalizedRanges.forEach(nextRange => {
        const start = currentRange.start > nextRange.start ? currentRange.start : nextRange.start;
        const end = currentRange.end < nextRange.end ? currentRange.end : nextRange.end;
        if(start <= end){
          nextIntersections.push({ start, end });
        }
      });
    });

    intersections = nextIntersections;
    if(!intersections.length){
      break;
    }
  }

  return intersections
    .sort((a, b) => a.start - b.start)
    .map(range => ({
      start: formatTransitRangeDate(range.start),
      end: formatTransitRangeDate(range.end)
    }));
}

function renderTransitFinderSingleReport(selections, ranges, selectedWindow){
  const reportTitle = selections.length > 1 ? "Common Match Report" : "Transit Range Report";
  const filterLabel = selections.map(getTransitSelectionLabel).join(" + ");

  return `
    <div class="card transit-finder-result-card transit-finder-combined-card">
      <div class="ephemeris-summary-grid">
        <div class="ephemeris-summary-card">
          <span>Final Report</span>
          <strong>${reportTitle}</strong>
        </div>
        <div class="ephemeris-summary-card">
          <span>Filters Applied</span>
          <strong>${selections.length}</strong>
        </div>
        <div class="ephemeris-summary-card">
          <span>Range Count</span>
          <strong>${ranges.length}</strong>
        </div>
        <div class="ephemeris-summary-card">
          <span>Window</span>
          <strong>${selectedWindow === "max" ? "Max" : `Next ${selectedWindow} Year${selectedWindow === "1" ? "" : "s"}`}</strong>
        </div>
      </div>
      <div class="ephemeris-range-list">
        ${ranges.length ? ranges.map(range => `
          <div class="file-item">
            <span>${range.start} to ${range.end}</span>
          </div>
        `).join("") : "<p>No common transit range found for selected filters in this window.</p>"}
      </div>
      <p class="ephemeris-note">${selections.length > 1 ? "Pehle filter ke output par next filter apply karke final ranges dikh rahe hain." : "Selected filter ke final ranges dikh rahe hain."} ${filterLabel}</p>
    </div>
  `;
}

function buildRanges(records){
  const ranges = [];
  let start = null;
  let previous = null;

  for(const record of records){
    if(!start){
      start = record;
      previous = record;
      continue;
    }

    const previousDate = parsePdfDate(previous.date);
    const currentDate = parsePdfDate(record.date);
    const diffDays = (currentDate - previousDate) / (1000 * 60 * 60 * 24);

    if(diffDays > 1){
      ranges.push({ start: start.date, end: previous.date });
      start = record;
    }

    previous = record;
  }

  if(start && previous){
    ranges.push({ start: start.date, end: previous.date });
  }

  return ranges;
}

function buildTransitSummary(data = ephemerisData){
  if(!data?.records?.length){
    return {};
  }

  const summary = {};

  for(const planetKey of Object.keys(data.records[0].planets)){
    summary[planetKey] = {};
    for(const sign of RASHI_ORDER){
      summary[planetKey][sign] = [];
    }
  }

  data.records.forEach(record => {
    Object.keys(summary).forEach(planetKey => {
      const sign = record.planets?.[planetKey]?.sign;
      if(summary[planetKey][sign]){
        summary[planetKey][sign].push(record);
      }
    });
  });

  Object.keys(summary).forEach(planetKey => {
    RASHI_ORDER.forEach(sign => {
      summary[planetKey][sign] = buildRanges(summary[planetKey][sign]);
    });
  });

  return summary;
}

async function loadEphemerisYearsForRange(startDate, endDate){
  const startYear = Math.max(2026, startDate.getFullYear());
  const endYear = Math.min(2050, endDate.getFullYear());
  if(startYear > endYear){
    return [];
  }

  const years = Array.from({ length:endYear - startYear + 1 }, (_, index) => startYear + index);
  const files = await Promise.all(years.map(async year => {
    if(ephemerisYearCache.has(year)){
      return ephemerisYearCache.get(year).records || [];
    }
    const response = await fetch(`data/ephemeris-${year}.json`);
    if(!response.ok){
      return [];
    }
    const data = await response.json();
    ephemerisYearCache.set(year, data);
    return data.records || [];
  }));

  return files.flat()
    .filter(record => {
      const date = parsePdfDate(record.date);
      return date >= startDate && date <= endDate;
    })
    .sort((a, b) => parsePdfDate(a.date) - parsePdfDate(b.date));
}

function addTimelineDuration(date, config){
  const endDate = new Date(date);
  if(config.unit === "month"){
    endDate.setMonth(endDate.getMonth() + config.amount);
  }else{
    endDate.setFullYear(endDate.getFullYear() + config.amount);
  }
  return endDate;
}

function buildPlanetTimeline(planetKey, records = []){
  if(!records.length){
    return [];
  }

  const ranges = [];
  let startRecord = null;
  let previousRecord = null;
  let currentSign = null;

  records.forEach(record => {
    const sign = record.planets?.[planetKey]?.sign || "-";

    if(!startRecord){
      startRecord = record;
      previousRecord = record;
      currentSign = sign;
      return;
    }

    if(sign !== currentSign){
      ranges.push({
        sign: currentSign,
        start: startRecord.date,
        end: previousRecord.date
      });
      startRecord = record;
      currentSign = sign;
    }

    previousRecord = record;
  });

  if(startRecord && previousRecord){
    ranges.push({
      sign: currentSign,
      start: startRecord.date,
      end: previousRecord.date
    });
  }

  return ranges;
}

function getRashiTone(sign){
  const index = RASHI_ORDER.indexOf(sign);
  return index % 2 === 0 ? "green" : "red";
}

async function renderPlanetTimelines(){
  const box = document.getElementById("planetTimeline");
  if(!box){
    return;
  }

  const startDate = new Date(getSelectedReadingDate() || getTodayInputValue());
  if(Number.isNaN(startDate.getTime())){
    box.innerHTML = `<p class="ephemeris-note">Valid date select kijiye.</p>`;
    return;
  }

  box.innerHTML = `<p class="ephemeris-note">Planet timeline buttons load ho rahe hain...</p>`;

  const maxEndDate = PLANET_TIMELINE_CONFIG.reduce((latest, config) => {
    const endDate = addTimelineDuration(startDate, config);
    return endDate > latest ? endDate : latest;
  }, new Date(startDate));
  const records = await loadEphemerisYearsForRange(startDate, maxEndDate);
  const availableEndDate = records.length ? parsePdfDate(records[records.length - 1].date) : null;

  planetTimelineCache = {};
  PLANET_TIMELINE_CONFIG.forEach(config => {
    const endDate = addTimelineDuration(startDate, config);
    const planetRecords = records.filter(record => {
      const date = parsePdfDate(record.date);
      return date >= startDate && date <= endDate;
    });
    const timeline = buildPlanetTimeline(config.key, planetRecords);
    const clipped = availableEndDate && availableEndDate < endDate;
    planetTimelineCache[config.key] = {
      config,
      timeline,
      clipped,
      availableEndDate,
      startDate,
      endDate
    };
  });

  box.innerHTML = PLANET_TIMELINE_CONFIG.map(config => `
    <button type="button" class="planet-timeline-button" onclick="openPlanetTimelinePopup('${config.key}')">
      <strong>${config.label}</strong>
      <span>Next ${config.display}</span>
    </button>
  `).join("");
}

function openPlanetTimelinePopup(planetKey){
  const modal = document.getElementById("planetTimelineModal");
  const title = document.getElementById("planetTimelineModalTitle");
  const content = document.getElementById("planetTimelineModalContent");
  const item = planetTimelineCache[planetKey];
  if(!modal || !title || !content || !item){
    return;
  }

  const { config, timeline, clipped, availableEndDate } = item;
  title.textContent = `${config.label} - Next ${config.display}`;
  content.innerHTML = `
    ${timeline.length ? timeline.map(range => `
      <div class="file-item">
        <span><b class="rashi-pill ${getRashiTone(range.sign)}">${range.sign}</b> : ${range.start} to ${range.end}</span>
      </div>
    `).join("") : `<p class="ephemeris-note">Timeline data available nahi hai.</p>`}
    ${clipped ? `<p class="ephemeris-note">Available ephemeris data ${formatTransitRangeDate(availableEndDate)} tak hai.</p>` : ""}
  `;
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closePlanetTimelinePopup(){
  const modal = document.getElementById("planetTimelineModal");
  if(modal){
    modal.classList.add("hidden");
  }
  document.body.style.overflow = "";
}

function handlePlanetTimelineBackdrop(event){
  if(event.target?.id === "planetTimelineModal"){
    closePlanetTimelinePopup();
  }
}

async function ensureTransitSummary(){
  if(transitSummary){
    return transitSummary;
  }
  const resultBox = document.getElementById("transitFinderResult");
  if(resultBox){
    resultBox.innerHTML = `<p class="ephemeris-note">Transit ranges load ho rahe hain...</p>`;
  }
  const data = await loadFullEphemerisData();
  transitSummary = buildTransitSummary(data);
  return transitSummary;
}

async function renderTransitFinder(){
  const resultBox = document.getElementById("transitFinderResult");
  const selectedRecord = findEphemerisRecord(getSelectedReadingDate());
  const selections = getTransitFinderSelections();

  if(!resultBox){
    return;
  }

  const validSelections = selections.filter(item => item.planetKey && (item.sign || item.signAlt));
  if(!validSelections.length){
    resultBox.innerHTML = `<p class="ephemeris-note">Transit filter dekhne ke liye pehle dropdown se options select kijiye.</p>`;
    renderTransitSequenceTable(selectedRecord);
    return;
  }

  await ensureTransitSummary();
  const selectedWindow = getTransitYearRangeValue();
  const finalRanges = validSelections.length > 1
    ? buildCombinedTransitRanges(validSelections)
    : getTransitFinderRanges(validSelections[0]);

  resultBox.innerHTML = renderTransitFinderSingleReport(validSelections, finalRanges, selectedWindow);

  renderTransitSequenceTable(selectedRecord);
}

function renderSadeSatiResult(){
  const moonSign = document.getElementById("moonRashi")?.value;
  const resultBox = document.getElementById("sadeSatiResult");
  const selectedDate = getSelectedReadingDate();

  if(!resultBox || !moonSign || !ephemerisData){
    return;
  }

  const sadeSigns = getSadeSatiSigns(moonSign);
  const activeRecords = ephemerisData.records.filter(record =>
    sadeSigns.includes(record.planets.saturn.sign)
  );

  const ranges = buildRanges(activeRecords);

  const selectedRecord = selectedDate ? findEphemerisRecord(selectedDate) : null;
  const activeToday = selectedRecord
    ? sadeSigns.includes(selectedRecord.planets.saturn.sign)
    : false;

  resultBox.innerHTML = `
    <div class="ephemeris-summary-grid">
      <div class="ephemeris-summary-card">
        <span>Janma Rashi</span>
        <strong>${moonSign}</strong>
      </div>
      <div class="ephemeris-summary-card">
        <span>Sade-Sati Signs</span>
        <strong>${sadeSigns.join(", ")}</strong>
      </div>
      <div class="ephemeris-summary-card">
        <span>Selected Date Status</span>
        <strong>${activeToday ? "Active" : "Not Active"}</strong>
      </div>
      <div class="ephemeris-summary-card">
        <span>Shani Phase</span>
        <strong>${
          selectedRecord
            ? selectedRecord.planets.saturn.sign === sadeSigns[0]
              ? "Start"
              : selectedRecord.planets.saturn.sign === sadeSigns[1]
                ? "Peak"
                : selectedRecord.planets.saturn.sign === sadeSigns[2]
                  ? "End"
                  : "Outside"
            : "-"
        }</strong>
      </div>
    </div>
    <div class="ephemeris-range-list">
      ${ranges.length ? ranges.map(range => `
        <div class="file-item">
          <span>${range.start} to ${range.end}</span>
        </div>
      `).join("") : "<p>No Sade-Sati range found in the loaded data.</p>"}
    </div>
  `;
}

async function loadEphemerisModule(){
  if(ephemerisModuleLoadPromise){
    return ephemerisModuleLoadPromise;
  }
  ephemerisModuleLoadPromise = loadEphemerisModuleInner().finally(() => {
    ephemerisModuleLoadPromise = null;
  });
  return ephemerisModuleLoadPromise;
}

async function loadEphemerisModuleInner(){
  const section = document.getElementById("ephemeris");
  if(!section) return;

  try{
    const dateInput = document.getElementById("ephemerisDate");
    if(dateInput && !dateInput.value){
      dateInput.value = getTodayInputValue();
    }

    await loadEphemerisData();
    await loadNakshatraNavmanshData();
    const rowsBox = document.getElementById("transitFinderRows");
    if(rowsBox && !rowsBox.children.length){
      addTransitFinderRow();
    }

    renderEphemerisRecord(findEphemerisRecord(getSelectedReadingDate()));
    await renderTransitFinder();
    renderSadeSatiResult();
    await renderPlanetTimelines();
  }catch(error){
    const summary = document.getElementById("ephemerisSummary");
    if(summary){
      summary.innerHTML = `<p>${error.message}</p>`;
    }
  }
}

async function updateEphemerisLookup(){
  const selectedYear = Number((getSelectedReadingDate() || "").slice(0, 4));
  const loadedYear = ephemerisData?.year;
  if(selectedYear && loadedYear && selectedYear !== loadedYear){
    ephemerisData = null;
    await loadEphemerisData();
  }
  if(!ephemerisData){
    await loadEphemerisData();
  }
  const record = findEphemerisRecord(getSelectedReadingDate());
  renderEphemerisRecord(record);
  renderTransitSequenceTable(record);
  await renderTransitFinder();
  renderSadeSatiResult();
  await renderPlanetTimelines();
}


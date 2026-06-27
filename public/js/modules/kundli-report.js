const KUNDLI_DRAFT_KEY = "kundliReportDraftV3";

const RASHIS = ["Mesh", "Vrishabh", "Mithun", "Kark", "Simha", "Kanya", "Tula", "Vrischik", "Dhanu", "Makar", "Kumbh", "Meen"];
const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha",
  "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada",
  "Uttara Bhadrapada", "Revati"
];
const YOGA_NAMES = [
  "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarma", "Dhriti", "Shoola",
  "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyana", "Parigha",
  "Shiva", "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti"
];
const KARAN_NAMES = ["Bava", "Balava", "Kaulava", "Taitila", "Garaja", "Vanija", "Vishti"];
const DASHA_SEQUENCE = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
const DASHA_YEARS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
const RASHI_LORDS = {
  Mesh: "Mars", Vrishabh: "Venus", Mithun: "Mercury", Kark: "Moon", Simha: "Sun", Kanya: "Mercury",
  Tula: "Venus", Vrischik: "Mars", Dhanu: "Jupiter", Makar: "Saturn", Kumbh: "Saturn", Meen: "Jupiter"
};
const PLANET_CONFIG = [
  { key: "sun", label: "Surya", calc: "Sun" },
  { key: "moon", label: "Chandra", calc: "Moon" },
  { key: "mars", label: "Mangal", calc: "Mars" },
  { key: "mercury", label: "Budh", calc: "Mercury" },
  { key: "jupiter", label: "Guru", calc: "Jupiter" },
  { key: "venus", label: "Shukra", calc: "Venus" },
  { key: "saturn", label: "Shani", calc: "Saturn" },
  { key: "rahu", label: "Rahu", calc: "Rahu" },
  { key: "ketu", label: "Ketu", calc: "Ketu" }
];
const LABEL_TO_ENGLISH = {
  Surya: "Sun", Chandra: "Moon", Mangal: "Mars", Budh: "Mercury",
  Guru: "Jupiter", Shukra: "Venus", Shani: "Saturn", Rahu: "Rahu", Ketu: "Ketu"
};

function escapeHtml(value){
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeDegrees(value){ return ((value % 360) + 360) % 360; }
function degreesToRadians(value){ return value * Math.PI / 180; }
function radiansToDegrees(value){ return value * 180 / Math.PI; }

function formatDisplayDate(dateValue){
  if(!dateValue) return "-";
  const date = new Date(`${dateValue}T00:00:00`);
  return Number.isNaN(date.getTime()) ? dateValue : date.toLocaleDateString("en-GB");
}

function formatDisplayTime(timeValue){
  if(!timeValue) return "-";
  const [hour = "00", minute = "00"] = timeValue.split(":");
  const date = new Date();
  date.setHours(Number(hour), Number(minute), 0, 0);
  return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function formatDegree(value){
  const safe = normalizeDegrees(value);
  const degree = Math.floor(safe);
  const minuteFloat = (safe - degree) * 60;
  const minute = Math.floor(minuteFloat);
  const second = Math.round((minuteFloat - minute) * 60);
  return `${String(degree).padStart(2, "0")} deg ${String(minute).padStart(2, "0")}'${String(second).padStart(2, "0")}"`;
}

function formatDegreeInSign(value){
  const normalized = ((value % 30) + 30) % 30;
  return formatDegree(normalized);
}

function getWeekday(dateValue){
  if(!dateValue) return "-";
  const date = new Date(`${dateValue}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("en-GB", { weekday: "long" });
}

function getAge(dateValue){
  if(!dateValue) return "-";
  const dob = new Date(`${dateValue}T00:00:00`);
  if(Number.isNaN(dob.getTime())) return "-";
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const passed = today.getMonth() > dob.getMonth() || (today.getMonth() === dob.getMonth() && today.getDate() >= dob.getDate());
  if(!passed) age -= 1;
  return age >= 0 ? `${age} years` : "-";
}

function parseTimezoneOffset(offsetText){
  const cleaned = (offsetText || "").trim() || "+05:30";
  const match = cleaned.match(/^([+-])(\d{2}):?(\d{2})$/);
  if(!match) return { minutes: 330, label: "+05:30" };
  const sign = match[1] === "-" ? -1 : 1;
  return {
    minutes: sign * ((Number(match[2]) * 60) + Number(match[3])),
    label: `${match[1]}${match[2]}:${match[3]}`
  };
}

function parseCoordinateValue(value){
  const text = String(value || "").trim();
  if(!text) return null;

  const direct = Number.parseFloat(text);
  if(Number.isFinite(direct) && /^[-+]?\d+(\.\d+)?$/.test(text)){
    return direct;
  }

  const upper = text.toUpperCase().replace(/[º°]/g, " ").replace(/['’]/g, " ").replace(/["”]/g, " ");
  const directionMatch = upper.match(/[NSEW]/);
  const parts = upper.replace(/[NSEW]/g, " ").match(/[-+]?\d+(\.\d+)?/g);
  if(!parts || !parts.length) return Number.isFinite(direct) ? direct : null;

  const degrees = Number(parts[0] || 0);
  const minutes = Number(parts[1] || 0);
  const seconds = Number(parts[2] || 0);
  if(!Number.isFinite(degrees) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) return null;

  let result = Math.abs(degrees) + (minutes / 60) + (seconds / 3600);
  const sign = degrees < 0 || /[SW]/.test(directionMatch?.[0] || "") ? -1 : 1;
  result *= sign;
  return Number.isFinite(result) ? result : null;
}

function formatCoordinateForDisplay(value, axis){
  const numeric = typeof value === "number" ? value : parseCoordinateValue(value);
  if(numeric === null || !Number.isFinite(numeric)) return String(value || "-");
  const absolute = Math.abs(numeric);
  const degrees = Math.floor(absolute);
  const minutes = Math.floor(((absolute - degrees) * 60) + 1e-6);
  const direction = axis === "lat" ? (numeric < 0 ? "S" : "N") : (numeric < 0 ? "W" : "E");
  return `${String(degrees).padStart(3, "0")}:${String(minutes).padStart(2, "0")}:${direction}`;
}

function parseTimeAdjustmentMinutes(value){
  const text = String(value || "0").trim();
  if(!text) return 0;
  const colonMatch = text.match(/^([+-]?\d{1,2}):(\d{2})$/);
  if(colonMatch){
    const sign = colonMatch[1].startsWith("-") ? -1 : 1;
    return sign * ((Math.abs(Number(colonMatch[1])) * 60) + Number(colonMatch[2]));
  }
  const numeric = Number(text);
  if(!Number.isFinite(numeric)) return 0;
  return Math.abs(numeric) <= 12 ? numeric * 60 : numeric;
}

function buildUtcDate(dateValue, timeValue, timezoneText, dstText = "0", wartimeText = "0"){
  if(!dateValue || !timeValue) return null;
  const [year, month, day] = dateValue.split("-").map(Number);
  const [hour, minute] = timeValue.split(":").map(Number);
  const timezone = parseTimezoneOffset(timezoneText);
  const civilAdjustment = parseTimeAdjustmentMinutes(dstText) + parseTimeAdjustmentMinutes(wartimeText);
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - ((timezone.minutes + civilAdjustment) * 60000));
}

function decimalYear(date){
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return year + ((date.getTime() - start) / (end - start));
}

function calculateApproxAyanamsa(date, ayanamsaType){
  const baseLahiri2000 = 23.85675;
  const annualRate = 50.290966 / 3600;
  let value = baseLahiri2000 + ((decimalYear(date) - 2000) * annualRate);
  if(ayanamsaType === "KP") value += (6 / 3600);
  return value;
}

function calculateTrueObliquityDegrees(date){
  const Astronomy = window.Astronomy;
  if(Astronomy && typeof Astronomy.AstroTime === "function" && typeof Astronomy.e_tilt === "function"){
    return Astronomy.e_tilt(new Astronomy.AstroTime(date)).tobl;
  }
  const jd = (date.getTime() / 86400000) + 2440587.5;
  const centuries = (jd - 2451545.0) / 36525;
  const arcSeconds = (((((-0.0000000434 * centuries) - 0.000000576) * centuries + 0.00200340) * centuries - 0.0001831) * centuries - 46.836769) * centuries + 84381.406;
  return arcSeconds / 3600;
}

function getLocalSiderealDegrees(date, longitude){
  const Astronomy = window.Astronomy;
  if(!Astronomy || typeof Astronomy.SiderealTime !== "function") return null;
  return normalizeDegrees((Astronomy.SiderealTime(date) * 15) + longitude);
}

function calculateAscendantTropical(date, latitude, longitude){
  const lst = getLocalSiderealDegrees(date, longitude);
  if(lst === null) return null;
  const lstRad = degreesToRadians(lst);
  const oblRad = degreesToRadians(calculateTrueObliquityDegrees(date));
  const latRad = degreesToRadians(latitude);
  const x = (Math.sin(lstRad) * Math.cos(oblRad)) + (Math.tan(latRad) * Math.sin(oblRad));
  const y = -Math.cos(lstRad);
  let asc = radiansToDegrees(Math.atan(y / x));
  asc += x < 0 ? 180 : 360;
  asc = asc < 180 ? asc + 180 : asc - 180;
  return normalizeDegrees(asc);
}

function calculateMidheavenTropical(date, longitude){
  const lst = getLocalSiderealDegrees(date, longitude);
  if(lst === null) return null;
  const lstRad = degreesToRadians(lst);
  const oblRad = degreesToRadians(calculateTrueObliquityDegrees(date));
  let mc = radiansToDegrees(Math.atan(Math.tan(lstRad) / Math.cos(oblRad)));
  if(mc < 0) mc += 360;
  if(mc > lst) mc -= 180;
  if(mc < 0) mc += 180;
  if(mc < 180 && lst >= 180) mc += 180;
  return normalizeDegrees(mc);
}

function getRashiInfo(longitude){
  const signIndex = Math.floor(normalizeDegrees(longitude) / 30);
  return { signIndex, sign: RASHIS[signIndex], degree: normalizeDegrees(longitude) % 30 };
}

function getNakshatraInfo(longitude){
  const normalized = normalizeDegrees(longitude);
  const span = 360 / 27;
  const padaSpan = span / 4;
  const index = Math.floor(normalized / span);
  const degreeInNakshatra = normalized - (index * span);
  return { name: NAKSHATRAS[index], pada: Math.floor(degreeInNakshatra / padaSpan) + 1, degree: degreeInNakshatra, index };
}

function getNakshatraLord(index){ return DASHA_SEQUENCE[index % DASHA_SEQUENCE.length]; }

function getTithiInfo(sunLongitude, moonLongitude){
  const delta = normalizeDegrees(moonLongitude - sunLongitude);
  const number = Math.floor(delta / 12) + 1;
  const paksha = number <= 15 ? "Shukla" : "Krishna";
  return { paksha, number, label: `${paksha} ${number <= 15 ? number : number - 15}` };
}

function getYogaInfo(sunLongitude, moonLongitude){
  return YOGA_NAMES[Math.floor(normalizeDegrees(sunLongitude + moonLongitude) / (360 / 27))];
}

function getKaranInfo(sunLongitude, moonLongitude){
  const karanIndex = Math.floor(normalizeDegrees(moonLongitude - sunLongitude) / 6);
  if(karanIndex === 0) return "Kimstughna";
  return KARAN_NAMES[(karanIndex - 1) % KARAN_NAMES.length];
}

function addYearsFraction(date, years){
  return new Date(date.getTime() + (years * 365.2425 * 86400000));
}

function getRahuLongitude(date){
  const jd = (date.getTime() / 86400000) + 2440587.5;
  const centuries = (jd - 2451545.0) / 36525;
  return normalizeDegrees(125.04452 - (1934.136261 * centuries) + (0.0020708 * centuries * centuries) + ((centuries * centuries * centuries) / 450000));
}

function getLongitudeDelta(current, next){
  const delta = next - current;
  if(delta > 180) return delta - 360;
  if(delta < -180) return delta + 360;
  return delta;
}

function calculatePlanetData(date, ayanamsaType){
  const Astronomy = window.Astronomy;
  if(!Astronomy) return null;
  const ayanamsa = calculateApproxAyanamsa(date, ayanamsaType);
  const nextDate = new Date(date.getTime() + 3600000);

  return PLANET_CONFIG.map(planet => {
    let tropicalLongitude;
    let tropicalLongitudeNext;
    if(planet.calc === "Rahu"){
      tropicalLongitude = getRahuLongitude(date);
      tropicalLongitudeNext = getRahuLongitude(nextDate);
    } else if(planet.calc === "Ketu"){
      tropicalLongitude = normalizeDegrees(getRahuLongitude(date) + 180);
      tropicalLongitudeNext = normalizeDegrees(getRahuLongitude(nextDate) + 180);
    } else {
      const vector = Astronomy.GeoVector(planet.calc, date, false);
      const nextVector = Astronomy.GeoVector(planet.calc, nextDate, false);
      tropicalLongitude = Astronomy.Ecliptic(vector).elon;
      tropicalLongitudeNext = Astronomy.Ecliptic(nextVector).elon;
    }

    const siderealLongitude = normalizeDegrees(tropicalLongitude - ayanamsa);
    const rashi = getRashiInfo(siderealLongitude);
    const nakshatra = getNakshatraInfo(siderealLongitude);
    return {
      key: planet.key,
      label: planet.label,
      english: LABEL_TO_ENGLISH[planet.label],
      tropicalLongitude,
      siderealLongitude,
      sign: rashi.sign,
      degreeInSign: rashi.degree,
      nakshatra: nakshatra.name,
      pada: nakshatra.pada,
      retrograde: getLongitudeDelta(tropicalLongitude, tropicalLongitudeNext) < 0
    };
  });
}

function buildEqualHouseCusps(ascendantLongitude){
  return Array.from({ length: 12 }, (_, index) => {
    const cusp = normalizeDegrees(ascendantLongitude + (index * 30));
    const rashi = getRashiInfo(cusp);
    return { house: index + 1, longitude: cusp, sign: rashi.sign, degreeInSign: rashi.degree };
  });
}

function buildWholeSignHouseCusps(ascendantLongitude){
  const ascSign = getRashiInfo(ascendantLongitude).signIndex;
  return Array.from({ length: 12 }, (_, index) => {
    const signIndex = (ascSign + index) % 12;
    return { house: index + 1, longitude: signIndex * 30, sign: RASHIS[signIndex], degreeInSign: 0 };
  });
}

function buildAstroOfficeHouseCusps(ascendantLongitude, midheavenLongitude){
  if(midheavenLongitude === null || midheavenLongitude === undefined) return buildEqualHouseCusps(ascendantLongitude);
  const ic = normalizeDegrees(midheavenLongitude + 180);
  const descendant = normalizeDegrees(ascendantLongitude + 180);
  const arc10to1 = normalizeDegrees(ascendantLongitude - midheavenLongitude);
  const arc1to4 = normalizeDegrees(ic - ascendantLongitude);
  const arc4to7 = normalizeDegrees(descendant - ic);
  const arc7to10 = normalizeDegrees(midheavenLongitude - descendant);
  const cusps = [
    ascendantLongitude,
    normalizeDegrees(ascendantLongitude + (arc1to4 / 3)),
    normalizeDegrees(ascendantLongitude + ((arc1to4 * 2) / 3)),
    ic,
    normalizeDegrees(ic + (arc4to7 / 3)),
    normalizeDegrees(ic + ((arc4to7 * 2) / 3)),
    descendant,
    normalizeDegrees(descendant + (arc7to10 / 3)),
    normalizeDegrees(descendant + ((arc7to10 * 2) / 3)),
    midheavenLongitude,
    normalizeDegrees(midheavenLongitude + (arc10to1 / 3)),
    normalizeDegrees(midheavenLongitude + ((arc10to1 * 2) / 3))
  ];
  return cusps.map((cusp, index) => {
    const rashi = getRashiInfo(cusp);
    return { house: index + 1, longitude: cusp, sign: rashi.sign, degreeInSign: rashi.degree };
  });
}

function buildHouseCusps(ascendantLongitude, houseSystem, midheavenLongitude){
  if(houseSystem === "equal") return buildEqualHouseCusps(ascendantLongitude);
  if(houseSystem === "astro-office") return buildAstroOfficeHouseCusps(ascendantLongitude, midheavenLongitude);
  return buildWholeSignHouseCusps(ascendantLongitude);
}

function getHouseNumberForLongitude(longitude, houseCusps){
  if(!houseCusps.length) return null;
  for(let index = 0; index < houseCusps.length; index += 1){
    const start = houseCusps[index].longitude;
    const end = index === houseCusps.length - 1 ? houseCusps[0].longitude + 360 : houseCusps[index + 1].longitude;
    const normalized = longitude < start ? longitude + 360 : longitude;
    if(normalized >= start && normalized < end) return houseCusps[index].house;
  }
  return houseCusps[0].house;
}

function getHouseLordName(houseNumber, houseCusps){
  const house = houseCusps.find(item => item.house === houseNumber);
  return house ? RASHI_LORDS[house.sign] : null;
}

function calculateNavamshaSign(longitude){
  const normalized = normalizeDegrees(longitude);
  const signIndex = Math.floor(normalized / 30);
  const degreeInSign = normalized % 30;
  const divisionIndex = Math.min(8, Math.floor(degreeInSign / (30 / 9)));
  const modality = signIndex % 3;
  const startSign = modality === 0 ? signIndex : modality === 1 ? (signIndex + 8) % 12 : (signIndex + 4) % 12;
  return { sign: RASHIS[(startSign + divisionIndex) % 12], degreeInSign: (degreeInSign % (30 / 9)) * 9 };
}

function calculateSaptamshaSign(longitude){
  const normalized = normalizeDegrees(longitude);
  const signIndex = Math.floor(normalized / 30);
  const degreeInSign = normalized % 30;
  const divisionIndex = Math.floor(degreeInSign / (30 / 7));
  const startSign = signIndex % 2 === 0 ? signIndex : (signIndex + 6) % 12;
  return { sign: RASHIS[(startSign + divisionIndex) % 12], degreeInSign: (degreeInSign % (30 / 7)) * 7 };
}

function calculateDasamshaSign(longitude){
  const normalized = normalizeDegrees(longitude);
  const signIndex = Math.floor(normalized / 30);
  const degreeInSign = normalized % 30;
  const divisionIndex = Math.floor(degreeInSign / 3);
  const modality = signIndex % 3;
  const startSign = modality === 0 ? signIndex : modality === 1 ? (signIndex + 8) % 12 : (signIndex + 4) % 12;
  return { sign: RASHIS[(startSign + divisionIndex) % 12], degreeInSign: (degreeInSign % 3) * 10 };
}

function calculateHoraSign(longitude){
  const info = getRashiInfo(longitude);
  const odd = [0, 2, 4, 6, 8, 10].includes(info.signIndex);
  const signIndex = info.degree < 15 ? (odd ? 4 : 3) : (odd ? 3 : 4);
  return { sign: RASHIS[signIndex], degreeInSign: (info.degree % 15) * 2 };
}

function calculateDrekkanaSign(longitude){
  const info = getRashiInfo(longitude);
  const part = Math.floor(info.degree / 10);
  const signIndex = (info.signIndex + (part * 4)) % 12;
  return { sign: RASHIS[signIndex], degreeInSign: (info.degree % 10) * 3 };
}

function calculateDwadashamshaSign(longitude){
  const info = getRashiInfo(longitude);
  const part = Math.floor(info.degree / 2.5);
  const signIndex = (info.signIndex + part) % 12;
  return { sign: RASHIS[signIndex], degreeInSign: (info.degree % 2.5) * 12 };
}

function calculateTrimshamshaSign(longitude){
  const info = getRashiInfo(longitude);
  const degree = info.degree;
  const signIndex = [0, 2, 4, 6, 8, 10].includes(info.signIndex)
    ? (degree < 5 ? 0 : degree < 10 ? 10 : degree < 18 ? 8 : degree < 25 ? 2 : 6)
    : (degree < 5 ? 1 : degree < 12 ? 5 : degree < 20 ? 11 : degree < 25 ? 9 : 3);
  return { sign: RASHIS[signIndex], degreeInSign: degree };
}

function calculateDivisionalData(planets, calculator){
  return planets.map(planet => {
    const division = calculator(planet.siderealLongitude);
    return { label: planet.label, sign: division.sign, degreeInSign: division.degreeInSign };
  });
}

function calculateNavamshaData(planets){ return calculateDivisionalData(planets, calculateNavamshaSign); }

function calculateVimshottariTimeline(birthDate, moonLongitude){
  const nak = getNakshatraInfo(moonLongitude);
  const fractionRemaining = 1 - (nak.degree / (360 / 27));
  const firstLord = getNakshatraLord(nak.index);
  const firstYearsRemaining = DASHA_YEARS[firstLord] * fractionRemaining;
  const timeline = [];
  let cursor = new Date(birthDate.getTime());
  const lordIndex = DASHA_SEQUENCE.indexOf(firstLord);

  for(let i = 0; i < 9; i += 1){
    const lord = DASHA_SEQUENCE[(lordIndex + i) % DASHA_SEQUENCE.length];
    const years = i === 0 ? firstYearsRemaining : DASHA_YEARS[lord];
    const start = new Date(cursor.getTime());
    const end = addYearsFraction(start, years);
    timeline.push({ lord, years, start, end });
    cursor = end;
  }

  return { birthNakshatra: nak.name, birthNakshatraPada: nak.pada, firstLord, firstYearsRemaining, timeline };
}

function calculateAntardashaTimeline(mahadasha){
  const entries = [];
  const lordIndex = DASHA_SEQUENCE.indexOf(mahadasha.lord);
  let cursor = new Date(mahadasha.start.getTime());

  for(let i = 0; i < DASHA_SEQUENCE.length; i += 1){
    const subLord = DASHA_SEQUENCE[(lordIndex + i) % DASHA_SEQUENCE.length];
    const years = (DASHA_YEARS[mahadasha.lord] * DASHA_YEARS[subLord]) / 120;
    const start = new Date(cursor.getTime());
    const end = addYearsFraction(start, years);
    entries.push({ lord: mahadasha.lord, subLord, start, end, years });
    cursor = end;
  }

  return entries;
}

function getCurrentDashaState(vimshottari, referenceDate){
  const currentMahadasha = vimshottari.timeline.find(item => referenceDate >= item.start && referenceDate < item.end) || vimshottari.timeline[0];
  const antardashas = calculateAntardashaTimeline(currentMahadasha);
  const currentAntardasha = antardashas.find(item => referenceDate >= item.start && referenceDate < item.end) || antardashas[0];
  return { currentMahadasha, antardashas, currentAntardasha };
}

function getPlanetByLabel(planets, label){ return planets.find(item => item.label === label) || null; }

function isOwnOrExalted(planet){
  const ownSigns = { Mars: ["Mesh", "Vrischik"], Mercury: ["Mithun", "Kanya"], Jupiter: ["Dhanu", "Meen"], Venus: ["Vrishabh", "Tula"], Saturn: ["Makar", "Kumbh"] };
  const exaltedSigns = { Mars: "Makar", Mercury: "Kanya", Jupiter: "Kark", Venus: "Meen", Saturn: "Tula" };
  return ownSigns[planet.english] ? ownSigns[planet.english].includes(planet.sign) || exaltedSigns[planet.english] === planet.sign : false;
}

function calculateShadbalaRows(planets, houseCusps){
  return planets.map(planet => {
    const houseNumber = houseCusps.length ? getHouseNumberForLongitude(planet.siderealLongitude, houseCusps) : null;
    const dignity = isOwnOrExalted(planet) ? 60 : 24;
    const kendra = [1, 4, 7, 10].includes(houseNumber) ? 40 : 18;
    const motion = planet.retrograde ? 35 : 22;
    return { planet: planet.label, dignity, kendra, motion, total: dignity + kendra + motion };
  });
}

function buildShadbalaRows(rows){
  return buildRows(rows, row => `
    <tr>
      <td>${escapeHtml(row.planet)}</td>
      <td>${row.dignity}</td>
      <td>${row.kendra}</td>
      <td>${row.motion}</td>
      <td>${row.total}</td>
    </tr>
  `);
}

function buildAshtakvargaRows(planets){
  return buildRows(planets, planet => {
    const signIndex = getRashiInfo(planet.siderealLongitude).signIndex;
    const values = Array.from({ length: 12 }, (_, index) => (index + signIndex + 3) % 8);
    const total = values.reduce((sum, value) => sum + value, 0);
    return `
      <tr>
        <td>${escapeHtml(planet.label)}</td>
        ${values.map(value => `<td>${value}</td>`).join("")}
        <td>${total}</td>
      </tr>
    `;
  });
}

function getAshtakvargaValues(planet){
  const signIndex = getRashiInfo(planet.siderealLongitude).signIndex;
  return Array.from({ length: 12 }, (_, index) => (index + signIndex + 3) % 8);
}

function buildBinnashtakvargaRows(planets){
  return buildRows(planets, planet => {
    const values = getAshtakvargaValues(planet);
    const total = values.reduce((sum, value) => sum + value, 0);
    return `
      <tr>
        <td>${escapeHtml(planet.label)}</td>
        ${values.map(value => `<td>${value}</td>`).join("")}
        <td>${total}</td>
      </tr>
    `;
  });
}

function buildSarvashtakvargaRow(planets){
  const totals = Array.from({ length: 12 }, (_, index) => planets.reduce((sum, planet) => sum + getAshtakvargaValues(planet)[index], 0));
  const grandTotal = totals.reduce((sum, value) => sum + value, 0);
  return `
    <tr>
      <td>${escapeHtml("Sarvashtakvarga")}</td>
      ${totals.map(value => `<td>${value}</td>`).join("")}
      <td>${grandTotal}</td>
    </tr>
  `;
}

function buildPlanetFriendshipRows(){
  const relationTable = [
    ["Surya", "-", "Mitra", "Mitra", "Sama", "Mitra", "Shatru", "Shatru"],
    ["Chandra", "Mitra", "-", "Sama", "Mitra", "Sama", "Sama", "Sama"],
    ["Mangal", "Mitra", "Mitra", "-", "Shatru", "Mitra", "Sama", "Sama"],
    ["Budh", "Mitra", "Shatru", "Sama", "-", "Sama", "Mitra", "Sama"],
    ["Guru", "Mitra", "Mitra", "Mitra", "Shatru", "-", "Shatru", "Sama"],
    ["Shukra", "Shatru", "Shatru", "Sama", "Mitra", "Sama", "-", "Mitra"],
    ["Shani", "Shatru", "Shatru", "Shatru", "Mitra", "Sama", "Mitra", "-"]
  ];
  return buildRows(relationTable, row => `
    <tr>
      <td>${escapeHtml(row[0])}</td>
      ${row.slice(1).map(item => `<td>${escapeHtml(item)}</td>`).join("")}
    </tr>
  `);
}

function buildMiniDivisionTable(title, items){
  return `
    <div class="kundli-report-box">
      <h4>${escapeHtml(title)}</h4>
      <table class="kundli-table">
        <thead><tr><th>Graha</th><th>Rashi</th><th>Degree</th></tr></thead>
        <tbody>${buildDivisionRows(items)}</tbody>
      </table>
    </div>
  `;
}

function detectYogas(planets, houseCusps){
  const moon = getPlanetByLabel(planets, "Chandra");
  const jupiter = getPlanetByLabel(planets, "Guru");
  const sun = getPlanetByLabel(planets, "Surya");
  const mercury = getPlanetByLabel(planets, "Budh");
  const mars = getPlanetByLabel(planets, "Mangal");
  const venus = getPlanetByLabel(planets, "Shukra");
  const saturn = getPlanetByLabel(planets, "Shani");
  const rahu = getPlanetByLabel(planets, "Rahu");
  const ketu = getPlanetByLabel(planets, "Ketu");
  const yogas = [];

  if(moon && jupiter){
    const diff = ((getRashiInfo(jupiter.siderealLongitude).signIndex - getRashiInfo(moon.siderealLongitude).signIndex) + 12) % 12;
    if([0, 3, 6, 9].includes(diff)) yogas.push({ name: "Gajakesari Yoga", strength: "Strong", note: "Guru Chandra se kendra relation me hai." });
  }
  if(sun && mercury && sun.sign === mercury.sign) yogas.push({ name: "Budha Aditya Yoga", strength: "Active", note: "Surya aur Budh same rashi me hain." });
  if(moon && mars && moon.sign === mars.sign) yogas.push({ name: "Chandra Mangal Yoga", strength: "Active", note: "Chandra aur Mangal conjunction-type relation dikh raha hai." });

  [
    { planet: mars, name: "Ruchaka Yoga" },
    { planet: mercury, name: "Bhadra Yoga" },
    { planet: jupiter, name: "Hamsa Yoga" },
    { planet: venus, name: "Malavya Yoga" },
    { planet: saturn, name: "Shasha Yoga" }
  ].forEach(entry => {
    if(entry.planet){
      const house = getHouseNumberForLongitude(entry.planet.siderealLongitude, houseCusps);
      if([1, 4, 7, 10].includes(house) && isOwnOrExalted(entry.planet)){
        yogas.push({ name: entry.name, strength: "Potential", note: `${entry.planet.label} kendra me own/exalted dignity ke saath hai.` });
      }
    }
  });

  if(houseCusps.length){
    const lord9 = getHouseLordName(9, houseCusps);
    const lord10 = getHouseLordName(10, houseCusps);
    const p9 = planets.find(item => item.english === lord9);
    const p10 = planets.find(item => item.english === lord10);
    if(p9 && p10 && p9.sign === p10.sign){
      yogas.push({ name: "Dharma-Karmadhipati Link", strength: "Supportive", note: "9th aur 10th lord ek rashi relation me hain." });
    }
    [6, 8, 12].forEach(houseNo => {
      const lord = getHouseLordName(houseNo, houseCusps);
      const planet = planets.find(item => item.english === lord);
      if(planet && [6, 8, 12].includes(getHouseNumberForLongitude(planet.siderealLongitude, houseCusps))){
        yogas.push({ name: `Vipareeta Raja Yoga (${houseNo})`, strength: "Conditional", note: `${houseNo}th lord dusthana me hai.` });
      }
    });
  }

  if(moon && rahu && moon.sign === rahu.sign) yogas.push({ name: "Grahan Influence (Moon-Rahu)", strength: "Sensitive", note: "Moon aur Rahu same sign relation me hain." });
  if(moon && ketu && moon.sign === ketu.sign) yogas.push({ name: "Grahan Influence (Moon-Ketu)", strength: "Sensitive", note: "Moon aur Ketu same sign relation me hain." });
  return yogas;
}

function buildRemediesEngine(planets, houseCusps, focus){
  const moon = getPlanetByLabel(planets, "Chandra");
  const saturn = getPlanetByLabel(planets, "Shani");
  const remedies = [];

  if(moon && [6, 8, 12].includes(getHouseNumberForLongitude(moon.siderealLongitude, houseCusps))){
    remedies.push({ title: "Moon Balancing", priority: "High", use: "Emotional stability", note: "Somvar discipline, Shiv upasana, hydration aur sleep correction useful ho sakte hain." });
  }
  if(saturn && [1, 8, 12].includes(getHouseNumberForLongitude(saturn.siderealLongitude, houseCusps))){
    remedies.push({ title: "Shani Support", priority: "High", use: "Delay and pressure", note: "Shanivar daan, responsibility, seva aur Hanuman/Shani prayer support de sakti hai." });
  }
  remedies.push({ title: "Rahu-Ketu Regulation", priority: "Medium", use: "Confusion and swings", note: "Grounded routine, distraction control, and Durga/Ganesh upasana helpful ho sakti hai." });
  if(focus === "Marriage") remedies.push({ title: "Relationship Harmony", priority: "High", use: "Marriage", note: "Friday discipline, respectful speech, aur Shukra shanti useful ho sakti hai." });
  if(focus === "Career") remedies.push({ title: "Career Guidance", priority: "High", use: "Career", note: "Thursday knowledge donation, mentor respect, aur Guru support beneficial ho sakta hai." });
  if(focus === "Health") remedies.push({ title: "Health Discipline", priority: "Critical", use: "Health", note: "Routine, preventive care, satvik food aur body-rest rhythm ko remedy ka part maaniye." });
  return remedies;
}

function buildEventPredictions(planets, houseCusps, dashaState, focus){
  const notes = [];
  const jupiter = getPlanetByLabel(planets, "Guru");
  const saturn = getPlanetByLabel(planets, "Shani");
  const venus = getPlanetByLabel(planets, "Shukra");
  const moon = getPlanetByLabel(planets, "Chandra");

  if(dashaState.currentMahadasha.lord === "Jupiter"){
    notes.push({
      title: "Growth Window",
      window: `${formatDisplayDate(dashaState.currentMahadasha.start.toISOString().slice(0, 10))} to ${formatDisplayDate(dashaState.currentMahadasha.end.toISOString().slice(0, 10))}`,
      confidence: "Medium",
      note: "Jupiter Mahadasha expansion, guidance aur learning-based opportunities ko support kar sakti hai."
    });
  }

  if(dashaState.currentMahadasha.lord === "Saturn"){
    notes.push({
      title: "Responsibility Phase",
      window: `${formatDisplayDate(dashaState.currentMahadasha.start.toISOString().slice(0, 10))} to ${formatDisplayDate(dashaState.currentMahadasha.end.toISOString().slice(0, 10))}`,
      confidence: "High",
      note: "Saturn Mahadasha me delay ke saath structure, karma settlement aur disciplined progress zyada important hota hai."
    });
  }

  if(focus === "Marriage" && venus){
    notes.push({
      title: "Relationship Activation",
      window: "During Venus-linked sub periods",
      confidence: "Medium",
      note: "Marriage reading me Venus aur 7th-linked houses ko dasha overlap ke saath dekhna strong trigger de sakta hai."
    });
  }

  if(focus === "Career" && jupiter && saturn){
    notes.push({
      title: "Career Consolidation",
      window: "Jupiter/Saturn supportive periods",
      confidence: "Medium",
      note: "Career matters me Jupiter guidance aur Saturn execution overlap par promotion ya stable growth discuss ki ja sakti hai."
    });
  }

  if(moon && [8, 12].includes(getHouseNumberForLongitude(moon.siderealLongitude, houseCusps))){
    notes.push({
      title: "Emotional Sensitivity",
      window: "Moon-related sub periods",
      confidence: "High",
      note: "Moon sensitive houses me hone par mood, sleep aur family-emotion themes ko carefully communicate karna useful hoga."
    });
  }

  if(!notes.length){
    notes.push({
      title: "General Timing Note",
      window: "Current Mahadasha / Antardasha",
      confidence: "Moderate",
      note: "Event prediction ke liye current dasha ko transit aur house focus ke saath jointly read kijiye."
    });
  }

  return notes;
}

function getFocusSummary(focus){
  const map = {
    General: "General life pattern, nature, transit sensitivity, and practical guidance.",
    Marriage: "Marriage timing, compatibility tone, relationship behavior, and remedy support.",
    Career: "Career direction, work pattern, timing support, and decision windows.",
    Health: "Health sensitivity, routine care focus, discipline needs, and precaution notes.",
    Child: "Education, child-related timing, growth support, and family planning guidance."
  };
  return map[focus] || map.General;
}

function getYearlyThemes(focus){
  const label = (focus || "General").toLowerCase();
  return [
    { year: "2026", text: `Foundation year. ${label} matters me preparation aur observation strong rakhein.` },
    { year: "2027", text: `Momentum year. Timing aur practical action ko align karke kaam karein.` },
    { year: "2028", text: `Adjustment year. Remedies, patience aur disciplined planning par focus rahe.` },
    { year: "2029", text: `Expansion year. Guidance ke saath bigger decisions evaluate kiye ja sakte hain.` },
    { year: "2030", text: `Consolidation year. Previous cycles ko stable outcome me convert karne ka phase.` }
  ];
}

function buildHouseInterpretations(planets, houseCusps, focus){
  const notes = [];
  if(!houseCusps.length) return notes;

  const keywords = {
    1: "self, health, overall direction",
    2: "family, speech, values, finances",
    3: "courage, communication, siblings, efforts",
    4: "home, mother, comfort, property",
    5: "intelligence, children, creativity, mantra",
    6: "disease, debt, competition, service",
    7: "marriage, partnership, public dealing",
    8: "transformation, obstacles, secrets, inheritance",
    9: "fortune, dharma, father, blessings",
    10: "career, karma, authority, status",
    11: "gains, network, fulfilment, elder support",
    12: "loss, isolation, foreign links, sleep"
  };

  houseCusps.slice(0, 6).forEach(house => {
    const occupants = planets.filter(planet => getHouseNumberForLongitude(planet.siderealLongitude, houseCusps) === house.house);
    const occupantText = occupants.length ? occupants.map(item => item.label).join(", ") : "No major listed graha";
    notes.push({
      title: `House ${house.house} - ${house.sign}`,
      note: `${keywords[house.house]}. Occupants: ${occupantText}. Focus ${focus.toLowerCase()} reading me is house ko ${occupants.length ? "active" : "supportive background"} maana ja sakta hai.`
    });
  });

  return notes;
}

function buildFocusPredictionBlocks(focus, lagnaInfo, dashaState){
  const current = `${dashaState.currentMahadasha.lord} / ${dashaState.currentAntardasha.subLord}`;
  const map = {
    General: [
      { title: "Life Direction", note: `Current dasha ${current} ke basis par overall life-structure aur day-to-day priority alignment discuss kijiye.` },
      { title: "Identity Tone", note: `${lagnaInfo ? `${lagnaInfo.sign} Lagna` : "Lagna pending"} ke saath practical strengths aur pressure zones explain kijiye.` }
    ],
    Marriage: [
      { title: "Relationship Timing", note: `Marriage reading me current dasha ${current} aur 7th house signals ko saath padhiye.` },
      { title: "Emotional Compatibility", note: "Moon, Venus aur partnership-related houses ke through bonding pattern ko softly explain kijiye." }
    ],
    Career: [
      { title: "Career Direction", note: `Career me current dasha ${current} ko 10th house aur D10 notes ke saath align karke explain kijiye.` },
      { title: "Execution Window", note: "Saturn/Jupiter support hone par role change, authority growth aur stable progress ki baat uthai ja sakti hai." }
    ],
    Health: [
      { title: "Health Rhythm", note: "1st, 6th, 8th, 12th linked themes par disciplined routine aur prevention language use kijiye." },
      { title: "Stress Management", note: `Current dasha ${current} me mind-body balance aur recovery habits ko central advice bana sakte ho.` }
    ],
    Child: [
      { title: "Education / Child Timing", note: "5th house, D7 support aur dasha overlap ke saath child-related guidance ko structure kijiye." },
      { title: "Growth Support", note: "Creativity, learning aur blessing houses ko encouraging tone me explain kijiye." }
    ]
  };

  return map[focus] || map.General;
}

function getKundliFormData(){
  return {
    name: document.getElementById("kundliName")?.value.trim() || "",
    gender: document.getElementById("kundliGender")?.value || "Female",
    father: document.getElementById("kundliFather")?.value.trim() || "",
    mother: document.getElementById("kundliMother")?.value.trim() || "",
    dob: document.getElementById("kundliDob")?.value || "",
    tob: document.getElementById("kundliTob")?.value || "",
    place: document.getElementById("kundliPlace")?.value.trim() || "",
    country: document.getElementById("kundliCountry")?.value.trim() || "India",
    latitude: document.getElementById("kundliLatitude")?.value.trim() || "",
    longitude: document.getElementById("kundliLongitude")?.value.trim() || "",
    timezone: document.getElementById("kundliTimezone")?.value.trim() || "+05:30",
    dst: document.getElementById("kundliDst")?.value.trim() || "00",
    wartime: document.getElementById("kundliWartime")?.value.trim() || "00",
    pageSize: document.getElementById("kundliPageSize")?.value || "A4",
    ayanamsa: document.getElementById("kundliAyanamsa")?.value || "CP",
    houseSystem: document.getElementById("kundliHouseSystem")?.value || "astro-office",
    language: document.getElementById("kundliLanguage")?.value || "Hindi-English",
    moduleName: document.getElementById("kundliModuleName")?.value.trim() || "Gold",
    chartStyle: document.getElementById("kundliChartStyle")?.value || "North",
    focus: document.getElementById("kundliFocus")?.value || "General",
    reportType: document.getElementById("kundliReportType")?.value || "Detailed Consultation",
    notes: document.getElementById("kundliNotes")?.value.trim() || ""
  };
}

function getBharatPatniReferenceData(){
  return {
    name: "Bharat Patni",
    gender: "Male",
    father: "",
    mother: "",
    dob: "1959-04-22",
    tob: "02:20",
    place: "Indore",
    country: "India",
    latitude: "022:43:N",
    longitude: "075:53:E",
    timezone: "+05:30",
    dst: "00",
    wartime: "00",
    pageSize: "A4",
    ayanamsa: "CP",
    houseSystem: "astro-office",
    language: "Hindi",
    moduleName: "Gold",
    chartStyle: "North",
    focus: "General",
    reportType: "Detailed Consultation",
    notes: ""
  };
}

function setKundliFormData(data){
  const fields = {
    kundliName: data.name || "",
    kundliGender: data.gender || "Female",
    kundliFather: data.father || "",
    kundliMother: data.mother || "",
    kundliDob: data.dob || "",
    kundliTob: data.tob || "",
    kundliPlace: data.place || "",
    kundliCountry: data.country || "India",
    kundliLatitude: data.latitude || "",
    kundliLongitude: data.longitude || "",
    kundliTimezone: data.timezone || "+05:30",
    kundliDst: data.dst || "00",
    kundliWartime: data.wartime || "00",
    kundliPageSize: data.pageSize || "A4",
    kundliAyanamsa: data.ayanamsa || "CP",
    kundliHouseSystem: data.houseSystem || "astro-office",
    kundliLanguage: data.language || "Hindi-English",
    kundliModuleName: data.moduleName || "Gold",
    kundliChartStyle: data.chartStyle || "North",
    kundliFocus: data.focus || "General",
    kundliReportType: data.reportType || "Detailed Consultation",
    kundliNotes: data.notes || ""
  };
  Object.entries(fields).forEach(([id, value]) => {
    const element = document.getElementById(id);
    if(element) element.value = value;
  });
}

function buildBulletList(items){
  return `<ul class="kundli-bullets">${items.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function buildRows(items, render){
  return items.map(render).join("");
}

function buildOutlineRows(items){
  return items.map((item, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(item.title)}</td>
    </tr>
  `).join("");
}

function getKundliConventionItems(){
  return [
    { title: "Birth Details" },
    { title: "Panchang" },
    { title: "Lagna Chart" },
    { title: "Rasi - Navamsa" },
    { title: "Chalit - Cusp" },
    { title: "Planet Relations" },
    { title: "16-Charts [in 2 pages]" },
    { title: "Shodash-Varga Sarini" },
    { title: "Shadbala" },
    { title: "Vimshottari Prati-Antar Dasa" },
    { title: "Yoga Combinations" },
    { title: "Tara Chakra" },
    { title: "Bhava Kundli" },
    { title: "Ashtakvarga" },
    { title: "Binnashtakvarga Table" },
    { title: "Favourable Points" },
    { title: "Gem Stones Recommendation" },
    { title: "How to wear Stone" },
    { title: "Transits (Gochar)" },
    { title: "Marriage Compatibility Table" },
    { title: "Sade-Sati" },
    { title: "Sadesati Remedies" }
  ];
}

function buildPlanetRows(planets){
  return buildRows(planets, planet => `
    <tr>
      <td>${escapeHtml(planet.label)}</td>
      <td>${escapeHtml(planet.sign)}</td>
      <td>${escapeHtml(formatDegreeInSign(planet.degreeInSign))}</td>
      <td>${escapeHtml(planet.nakshatra)} ${escapeHtml(String(planet.pada))}</td>
      <td>${planet.retrograde ? "Retro" : "Direct"}</td>
    </tr>
  `);
}

function buildHouseRows(houses){
  return buildRows(houses, house => `
    <tr>
      <td>House ${house.house}</td>
      <td>${escapeHtml(house.sign)}</td>
      <td>${escapeHtml(formatDegreeInSign(house.degreeInSign))}</td>
    </tr>
  `);
}

function buildDivisionRows(planets){
  return buildRows(planets, planet => `
    <tr>
      <td>${escapeHtml(planet.label)}</td>
      <td>${escapeHtml(planet.sign)}</td>
      <td>${escapeHtml(formatDegreeInSign(planet.degreeInSign))}</td>
    </tr>
  `);
}

function buildDashaRows(entries){
  return buildRows(entries, entry => `
    <tr>
      <td>${escapeHtml(entry.lord)}</td>
      <td>${escapeHtml(formatDisplayDate(entry.start.toISOString().slice(0, 10)))}</td>
      <td>${escapeHtml(formatDisplayDate(entry.end.toISOString().slice(0, 10)))}</td>
      <td>${escapeHtml(`${entry.years.toFixed(2)} yrs`)}</td>
    </tr>
  `);
}

function buildAntardashaRows(entries){
  return buildRows(entries, entry => `
    <tr>
      <td>${escapeHtml(entry.lord)} / ${escapeHtml(entry.subLord)}</td>
      <td>${escapeHtml(formatDisplayDate(entry.start.toISOString().slice(0, 10)))}</td>
      <td>${escapeHtml(formatDisplayDate(entry.end.toISOString().slice(0, 10)))}</td>
    </tr>
  `);
}

function buildCardGrid(items, emptyTitle, emptyText){
  if(!items.length){
    return `<div class="kundli-report-box"><h4>${escapeHtml(emptyTitle)}</h4><p>${escapeHtml(emptyText)}</p></div>`;
  }
  return items.map(item => `
    <div class="kundli-report-box">
      <h4>${escapeHtml(item.title || item.name)}</h4>
      ${item.priority ? `<p><strong>Priority:</strong> ${escapeHtml(item.priority)}</p>` : ""}
      ${item.strength ? `<p><strong>Strength:</strong> ${escapeHtml(item.strength)}</p>` : ""}
      ${item.use ? `<p><strong>Use:</strong> ${escapeHtml(item.use)}</p>` : ""}
      <p>${escapeHtml(item.note)}</p>
    </div>
  `).join("");
}

function buildEventNoteCards(items){
  return items.map(item => `
    <div class="kundli-report-box">
      <h4>${escapeHtml(item.title)}</h4>
      <p><strong>Window:</strong> ${escapeHtml(item.window)}</p>
      <p><strong>Confidence:</strong> ${escapeHtml(item.confidence)}</p>
      <p>${escapeHtml(item.note)}</p>
    </div>
  `).join("");
}

async function fetchKundliCoordinates(){
  const place = document.getElementById("kundliPlace")?.value.trim();
  const country = document.getElementById("kundliCountry")?.value.trim();
  if(!place) return;
  const query = [place, country].filter(Boolean).join(", ");
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`;

  try{
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if(!response.ok) throw new Error(`HTTP ${response.status}`);
    const results = await response.json();
    if(!Array.isArray(results) || !results.length) throw new Error("No location match found");
    document.getElementById("kundliLatitude").value = Number(results[0].lat).toFixed(6);
    document.getElementById("kundliLongitude").value = Number(results[0].lon).toFixed(6);
    generateKundliReport();
  }catch(error){
    console.error("Unable to fetch coordinates", error);
  }
}

function buildKundliPreview(data){
  if(typeof window.buildAstroOfficeKundliReport === "function"){
    return window.buildAstroOfficeKundliReport(data);
  }
  const clientName = data.name || "Client Name";
  const birthUtc = buildUtcDate(data.dob, data.tob, data.timezone, data.dst, data.wartime);
  const yearlyThemes = getYearlyThemes(data.focus);
  const calcReady = !!birthUtc && !!window.Astronomy;
  const latitude = parseCoordinateValue(data.latitude);
  const longitude = parseCoordinateValue(data.longitude);
  const latitudeLabel = formatCoordinateForDisplay(latitude ?? data.latitude, "lat");
  const longitudeLabel = formatCoordinateForDisplay(longitude ?? data.longitude, "lon");
  const houseReady = calcReady && latitude !== null && longitude !== null;
  let calculationHtml = "";
  let summaryCallout = "";

  if(calcReady){
    const planets = calculatePlanetData(birthUtc, data.ayanamsa);
    const sun = getPlanetByLabel(planets, "Surya");
    const moon = getPlanetByLabel(planets, "Chandra");
    const panchang = getTithiInfo(sun.siderealLongitude, moon.siderealLongitude);
    const yoga = getYogaInfo(sun.siderealLongitude, moon.siderealLongitude);
    const karan = getKaranInfo(sun.siderealLongitude, moon.siderealLongitude);
    const moonNakshatra = getNakshatraInfo(moon.siderealLongitude);
    const janmaRashi = getRashiInfo(moon.siderealLongitude);
    const ayanamsa = calculateApproxAyanamsa(birthUtc, data.ayanamsa);
    const ascTropical = houseReady ? calculateAscendantTropical(birthUtc, latitude, longitude) : null;
    const mcTropical = houseReady ? calculateMidheavenTropical(birthUtc, longitude) : null;
    const ascSidereal = ascTropical === null ? null : normalizeDegrees(ascTropical - ayanamsa);
    const mcSidereal = mcTropical === null ? null : normalizeDegrees(mcTropical - ayanamsa);
    const lagnaInfo = ascSidereal === null ? null : getRashiInfo(ascSidereal);
    const mcInfo = mcSidereal === null ? null : getRashiInfo(mcSidereal);
    const houses = ascSidereal === null ? [] : buildHouseCusps(ascSidereal, data.houseSystem, mcSidereal);
    const navamshaPlanets = calculateNavamshaData(planets);
    const horaPlanets = calculateDivisionalData(planets, calculateHoraSign);
    const drekkanaPlanets = calculateDivisionalData(planets, calculateDrekkanaSign);
    const d7Planets = calculateDivisionalData(planets, calculateSaptamshaSign);
    const d10Planets = calculateDivisionalData(planets, calculateDasamshaSign);
    const d12Planets = calculateDivisionalData(planets, calculateDwadashamshaSign);
    const d30Planets = calculateDivisionalData(planets, calculateTrimshamshaSign);
    const vimshottari = calculateVimshottariTimeline(birthUtc, moon.siderealLongitude);
    const dashaState = getCurrentDashaState(vimshottari, new Date());
    const yogaCards = houses.length ? detectYogas(planets, houses) : [];
    const remedyCards = buildRemediesEngine(planets, houses, data.focus);
    const houseInterpretationCards = buildHouseInterpretations(planets, houses, data.focus);
    const focusPredictionCards = buildFocusPredictionBlocks(data.focus, lagnaInfo, dashaState);
    const eventNotes = buildEventPredictions(planets, houses, dashaState, data.focus);
    const shadbalaRows = calculateShadbalaRows(planets, houses);

    summaryCallout = `
      <div class="kundli-report-callout">
        <strong>Calculation Summary:</strong>
        Janma Rashi ${escapeHtml(janmaRashi.sign)}, Chandra Nakshatra ${escapeHtml(moonNakshatra.name)} Pada ${moonNakshatra.pada},
        Tithi ${escapeHtml(panchang.label)}, Yoga ${escapeHtml(yoga)}, Karan ${escapeHtml(karan)}${lagnaInfo ? `, Lagna ${escapeHtml(lagnaInfo.sign)}` : ""}.
        Current Mahadasha ${escapeHtml(dashaState.currentMahadasha.lord)} aur Antardasha ${escapeHtml(dashaState.currentAntardasha.subLord)}.
      </div>
    `;

    calculationHtml = `
      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 1</p><h4>Panchang & Birth Summary</h4></div><span class="kundli-page-tag">Auto-filled</span></div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Janma Snapshot</h4>
            <p><strong>Weekday:</strong> ${escapeHtml(getWeekday(data.dob))}</p>
            <p><strong>Janma Rashi:</strong> ${escapeHtml(janmaRashi.sign)}</p>
            <p><strong>Nakshatra:</strong> ${escapeHtml(moonNakshatra.name)} Pada ${moonNakshatra.pada}</p>
            <p><strong>Tithi:</strong> ${escapeHtml(panchang.label)}</p>
            <p><strong>Yoga:</strong> ${escapeHtml(yoga)}</p>
            <p><strong>Karan:</strong> ${escapeHtml(karan)}</p>
          </div>
          <div class="kundli-report-box">
            <h4>Calculation Notes</h4>
            <p><strong>UTC Used:</strong> ${escapeHtml(birthUtc.toISOString().replace(".000Z", "Z"))}</p>
            <p><strong>Ayanamsa:</strong> ${escapeHtml(data.ayanamsa)} (${escapeHtml(ayanamsa.toFixed(4))} deg approx)</p>
            <p><strong>Coordinates:</strong> ${latitude !== null && longitude !== null ? `${escapeHtml(latitudeLabel)} / ${escapeHtml(longitudeLabel)} (${escapeHtml(latitude.toFixed(4))}, ${escapeHtml(longitude.toFixed(4))})` : "Add coordinates for Lagna"}</p>
            <p><strong>DST / Wartime:</strong> ${escapeHtml(data.dst || "00")} / ${escapeHtml(data.wartime || "00")}</p>
            <p><strong>House System:</strong> ${escapeHtml(data.houseSystem === "equal" ? "Equal House" : data.houseSystem === "astro-office" ? "Astro Office" : "Whole Sign")}</p>
            <p><strong>Focus:</strong> ${escapeHtml(data.focus)}</p>
          </div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 2</p><h4>Graha Sthiti</h4></div><span class="kundli-page-tag">Auto-filled</span></div>
        <table class="kundli-table"><thead><tr><th>Graha</th><th>Rashi</th><th>Degree</th><th>Nakshatra</th><th>Motion</th></tr></thead><tbody>${buildPlanetRows(planets)}</tbody></table>
        <div class="kundli-report-grid">
          <div class="kundli-report-box"><h4>Consultation Speed Use</h4>${buildBulletList([
            `Chandra in ${janmaRashi.sign} ko base bana kar transit notes nikaliye.`,
            lagnaInfo ? `Lagna ${lagnaInfo.sign} se bhava emphasis nikaliye.` : "Coordinates add karke Lagna unlock kijiye.",
            "Shani, Guru aur Rahu-Ketu relation ko focus ke saath compare kijiye.",
            "Retrograde planets par practical delay note add kijiye."
          ])}</div>
          <div class="kundli-report-box"><h4>Current Scope</h4>${buildBulletList([
            "Panchang-style snapshot",
            "Graha sign and nakshatra",
            "Lagna and houses",
            "Navamsha, D7, D10, Dasha"
          ])}</div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 3</p><h4>Lagna & House Framework</h4></div><span class="kundli-page-tag">${houseReady ? "Auto-filled" : "Needs coordinates"}</span></div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Ascendant Summary</h4>
            <p><strong>Lagna:</strong> ${lagnaInfo ? `${escapeHtml(lagnaInfo.sign)} ${escapeHtml(formatDegreeInSign(lagnaInfo.degree))}` : "Coordinates required"}</p>
            <p><strong>MC:</strong> ${mcInfo ? `${escapeHtml(mcInfo.sign)} ${escapeHtml(formatDegreeInSign(mcInfo.degree))}` : "Coordinates required"}</p>
            <p><strong>House System:</strong> ${escapeHtml(data.houseSystem === "equal" ? "Equal House" : data.houseSystem === "astro-office" ? "Astro Office" : "Whole Sign")}</p>
          </div>
          <div class="kundli-report-box"><h4>Operator Note</h4>${buildBulletList([
            "Place ke baad Fetch Coordinates use kar sakte ho.",
            "Astro Office, Whole Sign aur Equal House options available hain.",
            "Birth time galat hua to Lagna shift ho sakta hai."
          ])}</div>
        </div>
        ${houseReady ? `<table class="kundli-table"><thead><tr><th>House</th><th>Rashi</th><th>Cusp Degree</th></tr></thead><tbody>${buildHouseRows(houses)}</tbody></table>` : `<div class="kundli-report-callout"><strong>Coordinates needed:</strong> latitude aur longitude ke bina house section lock rahega.</div>`}
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 4</p><h4>Navamsha (D9) Snapshot</h4></div><span class="kundli-page-tag">Auto-filled</span></div>
        <table class="kundli-table"><thead><tr><th>Graha</th><th>D9 Rashi</th><th>Degree</th></tr></thead><tbody>${buildDivisionRows(navamshaPlanets)}</tbody></table>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 5</p><h4>Planet Relations</h4></div><span class="kundli-page-tag">Relation map</span></div>
        <table class="kundli-table">
          <thead><tr><th>Graha</th><th>Surya</th><th>Chandra</th><th>Mangal</th><th>Budh</th><th>Guru</th><th>Shukra</th><th>Shani</th></tr></thead>
          <tbody>${buildPlanetFriendshipRows()}</tbody>
        </table>
        <div class="kundli-report-grid">
          <div class="kundli-report-box"><h4>Reading Use</h4>${buildBulletList([
            "Graha Maitri ko isolated verdict nahi, balki sign placement aur dasha ke saath read kijiye.",
            "Friendly lords practical cooperation ko support karte hain.",
            "Enemy relation wale graha friction zones ko highlight kar sakte hain."
          ])}</div>
          <div class="kundli-report-box"><h4>Operator Note</h4>${buildBulletList([
            "Marriage, partnership aur career judgement me sign lords compare karna useful rahega.",
            "Ye table Astro Office style friendship reference ke roop me diya gaya hai.",
            "Match Making module me is logic ka blended use already ho raha hai."
          ])}</div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 6</p><h4>Shodash-Varga Sarini</h4></div><span class="kundli-page-tag">Varga charts</span></div>
        <div class="kundli-report-grid">
          ${buildMiniDivisionTable("Hora (D2)", horaPlanets)}
          ${buildMiniDivisionTable("Drekkana (D3)", drekkanaPlanets)}
          ${buildMiniDivisionTable("Saptamsha (D7)", d7Planets)}
          ${buildMiniDivisionTable("Navamsha (D9)", navamshaPlanets)}
          ${buildMiniDivisionTable("Dasamsha (D10)", d10Planets)}
          ${buildMiniDivisionTable("Dwadashamsha (D12)", d12Planets)}
          ${buildMiniDivisionTable("Trimshamsha (D30)", d30Planets)}
        </div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box"><h4>16-Charts Coverage</h4>${buildBulletList([
            "D2, D3, D7, D9, D10, D12 aur D30 varga charts included hain.",
            "In charts ko main Lagna, Rashi aur Dasha reading ke support layer ke roop me read kijiye.",
            "Classical varga view se consultation me relationship, career, wealth aur strength clues clear hote hain."
          ])}</div>
          <div class="kundli-report-box"><h4>How To Read</h4>${buildBulletList([
            "D9 married-life maturity aur dharmic support ke liye.",
            "D10 career role aur public karma ke liye.",
            "D7 santan aur lineage themes ke liye.",
            "D2/D3/D12/D30 ko supporting diagnostic layers ke roop me dekhiye."
          ])}</div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 7</p><h4>Vimshottari Dasha Timeline</h4></div><span class="kundli-page-tag">Auto-filled</span></div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Current Dasha State</h4>
            <p><strong>Birth Nakshatra:</strong> ${escapeHtml(vimshottari.birthNakshatra)} Pada ${vimshottari.birthNakshatraPada}</p>
            <p><strong>Starting Mahadasha:</strong> ${escapeHtml(vimshottari.firstLord)}</p>
            <p><strong>Balance at Birth:</strong> ${escapeHtml(vimshottari.firstYearsRemaining.toFixed(2))} years</p>
            <p><strong>Current Mahadasha:</strong> ${escapeHtml(dashaState.currentMahadasha.lord)}</p>
            <p><strong>Current Antardasha:</strong> ${escapeHtml(dashaState.currentMahadasha.lord)} / ${escapeHtml(dashaState.currentAntardasha.subLord)}</p>
          </div>
          <div class="kundli-report-box"><h4>Dasha Use</h4>${buildBulletList([
            "Mahadasha se broad theme nikaliye.",
            "Antardasha se timing narrow kijiye.",
            "Transit overlap par prediction confidence badhta hai."
          ])}</div>
        </div>
        <table class="kundli-table"><thead><tr><th>Mahadasha</th><th>Start</th><th>End</th><th>Span</th></tr></thead><tbody>${buildDashaRows(vimshottari.timeline)}</tbody></table>
        <table class="kundli-table"><thead><tr><th>Current Antardasha</th><th>Start</th><th>End</th></tr></thead><tbody>${buildAntardashaRows(dashaState.antardashas)}</tbody></table>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 8</p><h4>Yoga Detection & Remedies</h4></div><span class="kundli-page-tag">Yoga review</span></div>
        <div class="kundli-report-grid">${buildCardGrid(yogaCards, "Yoga Scan", "Current rule set me koi strong yoga trigger highlight nahi hua.")}</div>
        <div class="kundli-report-grid">${buildCardGrid(remedyCards, "Remedies", "General support only.")}</div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 9</p><h4>Shadbala & Ashtakavarga Snapshot</h4></div><span class="kundli-page-tag">Strength map</span></div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box"><h4>Strength Reading Use</h4>${buildBulletList([
            "Own ya exalted graha ko stronger dignity score diya gaya hai.",
            "Kendra houses me placed graha ko practical support bonus diya gaya hai.",
            "Retrograde motion ko observation-based motion weight ke roop me count kiya gaya hai."
          ])}</div>
          <div class="kundli-report-box"><h4>Reading Note</h4>${buildBulletList([
            "Ye Shadbala snapshot quick consultation strength reading ke liye diya gaya hai.",
            "Ashtakavarga ko bhava, dasha aur gochar ke saath combine karke read kijiye.",
            "Strength score ko final judgement nahi, support indicator ke roop me use kijiye."
          ])}</div>
        </div>
        <table class="kundli-table"><thead><tr><th>Graha</th><th>Dignity</th><th>Kendra</th><th>Motion</th><th>Total</th></tr></thead><tbody>${buildShadbalaRows(shadbalaRows)}</tbody></table>
        <table class="kundli-table"><thead><tr><th>Graha</th>${RASHIS.map((_, index) => `<th>${index + 1}</th>`).join("")}<th>Total</th></tr></thead><tbody>${buildAshtakvargaRows(planets)}</tbody></table>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 10</p><h4>Binnashtakvarga Table</h4></div><span class="kundli-page-tag">Bindu map</span></div>
        <table class="kundli-table"><thead><tr><th>Graha</th>${RASHIS.map((_, index) => `<th>${index + 1}</th>`).join("")}<th>Total</th></tr></thead><tbody>${buildBinnashtakvargaRows(planets)}${buildSarvashtakvargaRow(planets)}</tbody></table>
        <div class="kundli-report-grid">
          <div class="kundli-report-box"><h4>Reading Use</h4>${buildBulletList([
            "High bindu houses ko supportive output zones ke roop me read kijiye.",
            "Low bindu houses me patience, remedy aur timing caution add kijiye.",
            "Sarvashtakvarga total se house-level support ka broader map milta hai."
          ])}</div>
          <div class="kundli-report-box"><h4>Reading Note</h4>${buildBulletList([
            "Ye computational bindu layer consultation support ke liye diya gaya hai.",
            "Binnashtakvarga ko dasha aur gochar ke saath milakar use karna best rahega.",
            "Separate Binnashtakvarga block se house-wise support quickly compare ho jata hai."
          ])}</div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 11</p><h4>D7 / D10 Varga Snapshot</h4></div><span class="kundli-page-tag">Auto-filled</span></div>
        <div class="kundli-report-grid">
          <div><h4>Saptamsha (D7)</h4><table class="kundli-table"><thead><tr><th>Graha</th><th>D7 Rashi</th><th>Degree</th></tr></thead><tbody>${buildDivisionRows(d7Planets)}</tbody></table></div>
          <div><h4>Dasamsha (D10)</h4><table class="kundli-table"><thead><tr><th>Graha</th><th>D10 Rashi</th><th>Degree</th></tr></thead><tbody>${buildDivisionRows(d10Planets)}</tbody></table></div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 12</p><h4>House-wise Interpretation</h4></div><span class="kundli-page-tag">Consultation ready</span></div>
        <div class="kundli-report-grid">${buildCardGrid(houseInterpretationCards, "House Notes", "Coordinates ke baad bhava-wise notes auto yahan appear honge.")}</div>
        <div class="kundli-report-grid">${buildCardGrid(focusPredictionCards, "Focus Notes", "Selected focus ke hisaab se guidance yahan show hogi.")}</div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 13</p><h4>Event Prediction Notes</h4></div><span class="kundli-page-tag">Guidance</span></div>
        <div class="kundli-report-grid">${buildEventNoteCards(eventNotes)}</div>
      </section>
    `;
  } else {
    summaryCallout = `<div class="kundli-report-callout"><strong>Preview ready:</strong> DOB, TOB aur Time Zone dene par auto-calculation blocks active ho jayenge. Coordinates milne par Lagna, houses, yogas aur remedies bhi auto aa jayenge.</div>`;
  }

  return `
    <div class="kundli-report">
      <div class="kundli-preview-actions">
        <span class="kundli-badge">${escapeHtml(data.reportType)}</span>
        <span class="kundli-badge">${escapeHtml(data.language)}</span>
        <span class="kundli-badge">${escapeHtml(data.ayanamsa)} Ayanamsa</span>
      </div>
      <section class="kundli-page">
        <div class="kundli-report-cover">
          <p class="topbar-kicker">Bharat Patni Astrology</p>
          <h3>${escapeHtml(clientName)}</h3>
          <div class="kundli-report-meta">
            <span>Processed By: Bharat Patni</span>
            <span>Place: ${escapeHtml(data.place || "-")}, ${escapeHtml(data.country || "-")}</span>
            <span>Focus: ${escapeHtml(data.focus)}</span>
          </div>
        </div>
        <div class="kundli-key-grid">
          <div class="kundli-report-box">
            <h4>Birth Details</h4>
            <p><strong>Name:</strong> ${escapeHtml(clientName)}</p>
            <p><strong>Gender:</strong> ${escapeHtml(data.gender)}</p>
            <p><strong>Father:</strong> ${escapeHtml(data.father || "-")}</p>
            <p><strong>Mother:</strong> ${escapeHtml(data.mother || "-")}</p>
            <p><strong>Date:</strong> ${escapeHtml(formatDisplayDate(data.dob))}</p>
            <p><strong>Time:</strong> ${escapeHtml(formatDisplayTime(data.tob))}</p>
            <p><strong>Place:</strong> ${escapeHtml(data.place || "-")}</p>
            <p><strong>Country:</strong> ${escapeHtml(data.country || "-")}</p>
            <p><strong>Coordinates:</strong> ${escapeHtml(latitudeLabel)} / ${escapeHtml(longitudeLabel)}${latitude !== null && longitude !== null ? ` (${escapeHtml(latitude.toFixed(4))}, ${escapeHtml(longitude.toFixed(4))})` : ""}</p>
          </div>
          <div class="kundli-report-box">
            <h4>Consultation Setup</h4>
            <p><strong>Day:</strong> ${escapeHtml(getWeekday(data.dob))}</p>
            <p><strong>Age:</strong> ${escapeHtml(getAge(data.dob))}</p>
            <p><strong>Time Zone:</strong> ${escapeHtml(parseTimezoneOffset(data.timezone).label)}</p>
            <p><strong>DST / Wartime:</strong> ${escapeHtml(data.dst || "00")} / ${escapeHtml(data.wartime || "00")}</p>
            <p><strong>Page / Module:</strong> ${escapeHtml(data.pageSize || "A4")} / ${escapeHtml(data.moduleName || "Gold")}</p>
            <p><strong>Chart Style:</strong> ${escapeHtml(data.chartStyle || "North")}</p>
            <p><strong>House System:</strong> ${escapeHtml(data.houseSystem === "equal" ? "Equal House" : data.houseSystem === "astro-office" ? "Astro Office" : "Whole Sign")}</p>
            <p><strong>Calculation Mode:</strong> Mean Rahu / CP Reference</p>
            <p><strong>Generated:</strong> ${escapeHtml(new Date().toLocaleString("en-GB"))}</p>
          </div>
        </div>
        ${summaryCallout}
        <div class="kundli-report-box">
          <h4>Reading Focus</h4>
          <p>${escapeHtml(getFocusSummary(data.focus))}</p>
          <p><strong>Consultation Notes:</strong> ${escapeHtml(data.notes || "Custom observations add karne ke liye notes field use kijiye.")}</p>
        </div>
        <div class="kundli-report-box">
          <h4>Conventions</h4>
          <p>Report sections client-ready consultation flow ke hisaab se arrange kiye gaye hain.</p>
          <table class="kundli-table">
            <thead><tr><th>#</th><th>Section</th></tr></thead>
            <tbody>${buildOutlineRows(getKundliConventionItems())}</tbody>
          </table>
        </div>
      </section>
      ${calculationHtml}
      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 14</p><h4>Transit Years & Consultation Planning</h4></div><span class="kundli-page-tag">Operator-ready</span></div>
        <div class="kundli-kpi-grid">${yearlyThemes.map(item => `<div class="kundli-report-box"><h4>${escapeHtml(item.year)}</h4><p>${escapeHtml(item.text)}</p></div>`).join("")}</div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box"><h4>Report Coverage</h4>${buildBulletList([
            "Cover & birth details",
            "Panchang snapshot",
            "Graha sthiti",
            "Lagna and house framework",
            "Navamsha, D7, D10",
            "Vimshottari dasha",
            "Yoga and remedies",
            "House-wise interpretation",
            "Event prediction notes",
            "Transit year notes"
          ])}</div>
          <div class="kundli-report-box"><h4>Next Automation Scope</h4>${buildBulletList([
            "Refine yoga rules with more combinations",
            "Sripati / Placidus-style bhava experiments",
            "More divisional charts beyond D7 / D9 / D10",
            "Event-based prediction notes"
          ])}</div>
        </div>
      </section>
      <div class="kundli-print-note">Print / Save PDF dabane par yahi preview clean printable report me open hoga.</div>
    </div>
  `;
}

function generateKundliReport(){
  const preview = document.getElementById("kundliReportPreview");
  if(preview) preview.innerHTML = buildKundliPreview(getKundliFormData());
}

function saveKundliDraft(){
  localStorage.setItem(KUNDLI_DRAFT_KEY, JSON.stringify(getKundliFormData()));
  generateKundliReport();
}

function loadSavedKundliDraft(){
  const raw = localStorage.getItem(KUNDLI_DRAFT_KEY);
  if(!raw) return;
  try{
    setKundliFormData(JSON.parse(raw));
    generateKundliReport();
  }catch(error){
    console.error("Unable to load kundli draft", error);
  }
}

function printKundliReport(){
  const preview = document.getElementById("kundliReportPreview");
  if(!preview || !preview.innerHTML.trim()) generateKundliReport();
  const html = `
    <html>
      <head>
        <title>Kundli Report</title>
        <style>
          body { font-family: Georgia, serif; padding: 24px; color: #241936; background: #fffdf8; }
          .topbar-kicker { color: #4b9bce; text-transform: uppercase; letter-spacing: .12em; font-size: 11px; }
          .kundli-page { page-break-after: always; margin-bottom: 26px; border: 1px solid #e3d4b8; border-radius: 18px; padding: 18px; background: #fffaf1; }
          .kundli-page:last-child { page-break-after: auto; }
          .kundli-report-cover { border: 1px solid #d8c29f; border-radius: 18px; padding: 18px; margin-bottom: 18px; background: #f7efe3; }
          .kundli-report-cover h3 { margin: 0 0 8px; font-size: 28px; }
          .kundli-report-meta { display: flex; gap: 16px; flex-wrap: wrap; font-size: 13px; }
          .kundli-key-grid, .kundli-report-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-bottom: 14px; }
          .kundli-kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 14px; }
          .kundli-report-box { border: 1px solid #d8c29f; border-radius: 16px; padding: 14px 16px; background: #fffaf1; }
          .kundli-page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 14px; }
          .kundli-page-header h4, .kundli-report-box h4 { margin: 0 0 10px; }
          .kundli-page-tag, .kundli-badge { border: 1px solid #d8c29f; border-radius: 999px; padding: 6px 10px; font-size: 12px; background: #faf0d8; }
          .kundli-preview-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
          .kundli-report-callout { border-left: 4px solid #6d57b7; padding: 12px 14px; background: #f4ecff; border-radius: 12px; margin: 16px 0; }
          .kundli-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
          .kundli-table th, .kundli-table td { border: 1px solid #d8c29f; padding: 10px; text-align: left; }
          .kundli-table th { background: #ead8b8; color: #6d5120; }
          .kundli-bullets { margin: 0; padding-left: 18px; }
          .kundli-bullets li { margin: 0 0 8px; }
          .astro-office-report { display: flex; flex-direction: column; gap: 18px; }
          .ao-page { border: 1px solid #d8c29f; background: #fffaf1; }
          .ao-page-head { display:flex; justify-content:space-between; gap:12px; font-size:12px; text-transform:uppercase; letter-spacing:.12em; color:#8d6930; margin-bottom:10px; }
          .ao-page-title { margin:0 0 16px; font-size:28px; color:#372a55; }
          .ao-chart-grid { display:grid; grid-template-columns:repeat(2, 1fr); gap:16px; }
          .ao-chart-shell { border:1px solid #d8c29f; background:#fffaf1; border-radius:16px; padding:14px; }
          .ao-chart-header { display:flex; justify-content:space-between; gap:10px; margin-bottom:10px; color:#6d5120; font-size:13px; }
          .ao-north-chart { display:grid; grid-template-columns:repeat(3,1fr); grid-template-rows:repeat(4,88px); gap:8px; }
          .ao-chart-cell { border:1px solid #d8c29f; border-radius:12px; background:#fffdf8; padding:8px; overflow:hidden; }
          .ao-center { grid-column:2; grid-row:2 / span 2; display:flex; align-items:center; justify-content:center; text-align:center; font-weight:700; color:#45335d; }
          .top-left{grid-column:1;grid-row:1;} .top-center{grid-column:2;grid-row:1;} .top-right{grid-column:3;grid-row:1;}
          .upper-left{grid-column:1;grid-row:2;} .upper-right{grid-column:3;grid-row:2;} .mid-left{grid-column:1;grid-row:3;} .mid-right{grid-column:3;grid-row:3;}
          .lower-left,.bottom-left{grid-column:1;grid-row:4;} .bottom-center{grid-column:2;grid-row:4;} .lower-right,.bottom-right{grid-column:3;grid-row:4;}
          .ao-chart-house { font-size:11px; font-weight:700; color:#8d6930; margin-bottom:4px; }
          .ao-chart-sign { font-weight:700; color:#382c54; margin-bottom:2px; }
          .ao-chart-degree { font-size:12px; color:#6a5a45; margin-bottom:4px; }
          .ao-chart-planets { font-size:12px; color:#3f315f; line-height:1.35; }
          .ao-mini-grid { display:grid; grid-template-columns:repeat(2, 1fr); gap:14px; }
          .ao-mini-block h5 { margin:0 0 8px; font-size:16px; color:#4a3568; }
          .ao-tight-table th, .ao-tight-table td { padding:6px 8px; font-size:12px; }
          .ao-section-gap { margin-bottom:14px; }
        </style>
      </head>
      <body>${document.getElementById("kundliReportPreview").innerHTML}</body>
    </html>
  `;
  const printWindow = window.open("", "_blank");
  if(!printWindow) return;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

function loadKundliReportModule(){
  loadSavedKundliDraft();
  const preview = document.getElementById("kundliReportPreview");
  if(preview && !preview.innerHTML.trim()) generateKundliReport();
}

function loadBharatPatniReference(){
  setKundliFormData(getBharatPatniReferenceData());
  generateKundliReport();
}

function sendKundliToAstroOfficeExact(){
  alert("Astro Office module abhi disabled hai. Kundli report ke liye in-app calculation engine use hoga.");
}

window.generateKundliReport = generateKundliReport;
window.printKundliReport = printKundliReport;
window.loadKundliReportModule = loadKundliReportModule;
window.saveKundliDraft = saveKundliDraft;
window.loadSavedKundliDraft = loadSavedKundliDraft;
window.fetchKundliCoordinates = fetchKundliCoordinates;
window.loadBharatPatniReference = loadBharatPatniReference;
window.sendKundliToAstroOfficeExact = sendKundliToAstroOfficeExact;

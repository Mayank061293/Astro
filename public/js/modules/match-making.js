const MATCH_DRAFT_KEY = "matchMakingDraftV1";
let latestMatchMakingPayload = null;
let matchMakingHistoryItems = [];
const MATCH_RASHIS = ["Mesh", "Vrishabh", "Mithun", "Kark", "Simha", "Kanya", "Tula", "Vrischik", "Dhanu", "Makar", "Kumbh", "Meen"];
const MATCH_NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha",
  "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada",
  "Uttara Bhadrapada", "Revati"
];
const MATCH_DASHA_SEQUENCE = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
const MATCH_DASHA_YEARS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
const MATCH_PLANETS = [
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
const MATCH_NADI_GROUPS = ["Adi", "Madhya", "Antya"];
const MATCH_GANA_GROUPS = ["Deva", "Manushya", "Rakshasa"];
const MATCH_NADI_BY_NAKSHATRA = [
  "Adi", "Madhya", "Antya", "Antya", "Madhya", "Adi", "Adi", "Madhya", "Antya",
  "Antya", "Madhya", "Adi", "Adi", "Madhya", "Antya", "Antya", "Madhya", "Adi",
  "Adi", "Madhya", "Antya", "Antya", "Madhya", "Adi", "Adi", "Madhya", "Antya"
];
const MATCH_GANA_BY_NAKSHATRA = [
  "Deva", "Manushya", "Rakshasa", "Manushya", "Deva", "Manushya", "Deva", "Deva", "Rakshasa",
  "Rakshasa", "Manushya", "Manushya", "Deva", "Rakshasa", "Deva", "Rakshasa", "Deva", "Rakshasa",
  "Rakshasa", "Manushya", "Manushya", "Deva", "Rakshasa", "Rakshasa", "Manushya", "Manushya", "Deva"
];
const MATCH_YONI_BY_NAKSHATRA = [
  "Ashwa", "Gaja", "Mesha", "Sarpa", "Sarpa", "Shwan", "Marjar", "Mesha", "Marjar",
  "Mushak", "Mushak", "Gau", "Mahisha", "Vyaghra", "Mahisha", "Vyaghra", "Mriga", "Mriga",
  "Shwan", "Vanara", "Nakul", "Vanara", "Simha", "Ashwa", "Simha", "Gau", "Gaja"
];
const MATCH_VARNA_BY_SIGN = {
  Mesh: "Kshatriya", Simha: "Kshatriya", Dhanu: "Kshatriya",
  Vrishabh: "Vaishya", Kanya: "Vaishya", Makar: "Vaishya",
  Mithun: "Shudra", Tula: "Shudra", Kumbh: "Shudra",
  Kark: "Brahmin", Vrischik: "Brahmin", Meen: "Brahmin"
};
const MATCH_VARNA_SCORE = { Brahmin: 4, Kshatriya: 3, Vaishya: 2, Shudra: 1 };
const MATCH_VASHYA_BY_SIGN = {
  Mesh: "Chatushpada", Vrishabh: "Chatushpada", Dhanu: "Chatushpada", Makar: "Chatushpada",
  Mithun: "Manav", Kanya: "Manav", Tula: "Manav", Kumbh: "Manav",
  Kark: "Jalachar", Meen: "Jalachar",
  Simha: "Vanchar",
  Vrischik: "Keeta"
};
const MATCH_VASHYA_MATRIX = {
  Chatushpada: { Chatushpada: 2, Manav: 1.5, Jalachar: 1, Vanchar: 1, Keeta: 1 },
  Manav: { Chatushpada: 1.5, Manav: 2, Jalachar: 1, Vanchar: 0.5, Keeta: 1 },
  Jalachar: { Chatushpada: 1, Manav: 1, Jalachar: 2, Vanchar: 0.5, Keeta: 1 },
  Vanchar: { Chatushpada: 1, Manav: 0.5, Jalachar: 0.5, Vanchar: 2, Keeta: 1 },
  Keeta: { Chatushpada: 1, Manav: 1, Jalachar: 1, Vanchar: 1, Keeta: 2 }
};
const MATCH_SIGN_LORDS = {
  Mesh: "Mars", Vrishabh: "Venus", Mithun: "Mercury", Kark: "Moon", Simha: "Sun", Kanya: "Mercury",
  Tula: "Venus", Vrischik: "Mars", Dhanu: "Jupiter", Makar: "Saturn", Kumbh: "Saturn", Meen: "Jupiter"
};
const MATCH_PLANET_FRIENDS = {
  Sun: { friends: ["Moon", "Mars", "Jupiter"], neutral: ["Mercury"], enemies: ["Venus", "Saturn"] },
  Moon: { friends: ["Sun", "Mercury"], neutral: ["Mars", "Jupiter", "Venus", "Saturn"], enemies: [] },
  Mars: { friends: ["Sun", "Moon", "Jupiter"], neutral: ["Venus", "Saturn"], enemies: ["Mercury"] },
  Mercury: { friends: ["Sun", "Venus"], neutral: ["Mars", "Jupiter", "Saturn"], enemies: ["Moon"] },
  Jupiter: { friends: ["Sun", "Moon", "Mars"], neutral: ["Saturn"], enemies: ["Mercury", "Venus"] },
  Venus: { friends: ["Mercury", "Saturn"], neutral: ["Mars", "Jupiter"], enemies: ["Sun", "Moon"] },
  Saturn: { friends: ["Mercury", "Venus"], neutral: ["Jupiter"], enemies: ["Sun", "Moon", "Mars"] }
};
const MATCH_EXALTED_SIGNS = { Mars: "Makar", Mercury: "Kanya", Jupiter: "Kark", Venus: "Meen", Saturn: "Tula" };
const MATCH_YONI_COMPATIBILITY = {
  Ashwa: { Ashwa: 4, Gaja: 3, Gau: 3, Sarpa: 2, Shwan: 2, Marjar: 2, Mushak: 1, Mahisha: 3, Mesha: 3 },
  Gaja: { Ashwa: 3, Gaja: 4, Gau: 3, Sarpa: 2, Shwan: 2, Marjar: 2, Mushak: 1, Mahisha: 3, Mesha: 3 },
  Mesha: { Ashwa: 3, Gaja: 3, Gau: 4, Sarpa: 2, Shwan: 2, Marjar: 2, Mushak: 1, Mahisha: 3, Mesha: 4 },
  Sarpa: { Ashwa: 2, Gaja: 2, Gau: 2, Sarpa: 4, Shwan: 2, Marjar: 2, Mushak: 3, Mahisha: 2, Mesha: 2 },
  Shwan: { Ashwa: 2, Gaja: 2, Gau: 2, Sarpa: 2, Shwan: 4, Marjar: 2, Mushak: 2, Mahisha: 2, Mesha: 2 },
  Marjar: { Ashwa: 2, Gaja: 2, Gau: 2, Sarpa: 2, Shwan: 2, Marjar: 4, Mushak: 1, Mahisha: 2, Mesha: 2 },
  Mushak: { Ashwa: 1, Gaja: 1, Gau: 1, Sarpa: 3, Shwan: 2, Marjar: 1, Mushak: 4, Mahisha: 1, Mesha: 1 },
  Gau: { Ashwa: 3, Gaja: 3, Gau: 4, Sarpa: 2, Shwan: 2, Marjar: 2, Mushak: 1, Mahisha: 3, Mesha: 4 },
  Mahisha: { Ashwa: 3, Gaja: 3, Gau: 3, Sarpa: 2, Shwan: 2, Marjar: 2, Mushak: 1, Mahisha: 4, Mesha: 3 },
  Vyaghra: { Vyaghra: 4, Gau: 1, Mahisha: 2, Mriga: 1, Simha: 2, Vanara: 2, Nakul: 2, Sarpa: 1 },
  Mriga: { Mriga: 4, Vyaghra: 1, Shwan: 2, Vanara: 2, Simha: 1, Gau: 3, Gaja: 3 },
  Vanara: { Vanara: 4, Mesha: 2, Shwan: 2, Mriga: 2, Nakul: 1, Simha: 2 },
  Nakul: { Nakul: 4, Sarpa: 0, Vanara: 1, Mushak: 2, Simha: 2 },
  Simha: { Simha: 4, Mriga: 1, Gaja: 1, Gau: 1, Vanara: 2, Vyaghra: 2 }
};

function mmEscape(value){
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function mmNormalizeDegrees(value){ return ((value % 360) + 360) % 360; }

function mmParseCoordinateValue(value){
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

function mmFormatDate(value){
  if(!value) return "-";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB");
}

function mmFormatTime(value){
  if(!value) return "-";
  const [hour = "00", minute = "00"] = value.split(":");
  const date = new Date();
  date.setHours(Number(hour), Number(minute), 0, 0);
  return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function mmFormatDegree(value){
  const safe = mmNormalizeDegrees(value);
  const degree = Math.floor(safe);
  const minuteFloat = (safe - degree) * 60;
  const minute = Math.floor(minuteFloat);
  const second = Math.round((minuteFloat - minute) * 60);
  return `${String(degree).padStart(2, "0")} deg ${String(minute).padStart(2, "0")}'${String(second).padStart(2, "0")}"`;
}

function mmParseTimezone(offsetText){
  const cleaned = (offsetText || "").trim() || "+05:30";
  const match = cleaned.match(/^([+-])(\d{2}):?(\d{2})$/);
  if(!match) return { minutes: 330, label: "+05:30" };
  const sign = match[1] === "-" ? -1 : 1;
  return {
    minutes: sign * ((Number(match[2]) * 60) + Number(match[3])),
    label: `${match[1]}${match[2]}:${match[3]}`
  };
}

function mmBuildUtcDate(dateValue, timeValue, timezoneText){
  if(!dateValue || !timeValue) return null;
  const [year, month, day] = dateValue.split("-").map(Number);
  const [hour, minute] = timeValue.split(":").map(Number);
  const timezone = mmParseTimezone(timezoneText);
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - (timezone.minutes * 60000));
}

function mmDecimalYear(date){
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return year + ((date.getTime() - start) / (end - start));
}

function mmApproxAyanamsa(date, ayanamsaType){
  const baseLahiri2000 = 23.85675;
  const annualRate = 50.290966 / 3600;
  let value = baseLahiri2000 + ((mmDecimalYear(date) - 2000) * annualRate);
  if(ayanamsaType === "KP") value += (6 / 3600);
  return value;
}

function mmRadians(value){ return value * Math.PI / 180; }
function mmDegrees(value){ return value * 180 / Math.PI; }

function mmObliquity(date){
  const Astronomy = window.Astronomy;
  if(Astronomy && typeof Astronomy.AstroTime === "function" && typeof Astronomy.e_tilt === "function"){
    return Astronomy.e_tilt(new Astronomy.AstroTime(date)).tobl;
  }
  return 23.4366;
}

function mmSiderealDegrees(date, longitude){
  const Astronomy = window.Astronomy;
  if(!Astronomy || typeof Astronomy.SiderealTime !== "function") return null;
  return mmNormalizeDegrees((Astronomy.SiderealTime(date) * 15) + longitude);
}

function mmAscendantTropical(date, latitude, longitude){
  const lst = mmSiderealDegrees(date, longitude);
  if(lst === null) return null;
  const lstRad = mmRadians(lst);
  const oblRad = mmRadians(mmObliquity(date));
  const latRad = mmRadians(latitude);
  const x = (Math.sin(lstRad) * Math.cos(oblRad)) + (Math.tan(latRad) * Math.sin(oblRad));
  const y = -Math.cos(lstRad);
  let asc = mmDegrees(Math.atan(y / x));
  asc += x < 0 ? 180 : 360;
  asc = asc < 180 ? asc + 180 : asc - 180;
  return mmNormalizeDegrees(asc);
}

function mmMidheavenTropical(date, longitude){
  const lst = mmSiderealDegrees(date, longitude);
  if(lst === null) return null;
  const lstRad = mmRadians(lst);
  const oblRad = mmRadians(mmObliquity(date));
  let mc = mmDegrees(Math.atan(Math.tan(lstRad) / Math.cos(oblRad)));
  if(mc < 0) mc += 360;
  if(mc > lst) mc -= 180;
  if(mc < 0) mc += 180;
  if(mc < 180 && lst >= 180) mc += 180;
  return mmNormalizeDegrees(mc);
}

function mmRahuLongitude(date){
  const jd = (date.getTime() / 86400000) + 2440587.5;
  const centuries = (jd - 2451545.0) / 36525;
  return mmNormalizeDegrees(125.04452 - (1934.136261 * centuries) + (0.0020708 * centuries * centuries) + ((centuries * centuries * centuries) / 450000));
}

function mmPlanetData(date, ayanamsaType){
  const Astronomy = window.Astronomy;
  if(!Astronomy) return [];
  const ayanamsa = mmApproxAyanamsa(date, ayanamsaType);
  return MATCH_PLANETS.map(planet => {
    let longitude = 0;
    let retrograde = false;

    if(planet.calc === "Rahu"){
      longitude = mmRahuLongitude(date);
      retrograde = true;
    } else if(planet.calc === "Ketu"){
      longitude = mmNormalizeDegrees(mmRahuLongitude(date) + 180);
      retrograde = true;
    } else {
      const body = Astronomy.GeoVector(planet.calc, date, false);
      const ecliptic = Astronomy.Ecliptic(body);
      longitude = mmNormalizeDegrees(ecliptic.elon - ayanamsa);
      const futureVector = Astronomy.GeoVector(planet.calc, new Date(date.getTime() + 3600000), false);
      const futureEcliptic = Astronomy.Ecliptic(futureVector);
      const futureLongitude = mmNormalizeDegrees(futureEcliptic.elon - ayanamsa);
      retrograde = mmNormalizeDegrees(futureLongitude - longitude) > 180;
    }

    return {
      label: planet.label,
      siderealLongitude: longitude,
      retrograde
    };
  });
}

function mmRashiInfo(longitude){
  const signIndex = Math.floor(mmNormalizeDegrees(longitude) / 30);
  return { signIndex, sign: MATCH_RASHIS[signIndex], degree: mmNormalizeDegrees(longitude) % 30 };
}

function mmNakshatraInfo(longitude){
  const normalized = mmNormalizeDegrees(longitude);
  const span = 360 / 27;
  const padaSpan = span / 4;
  const index = Math.floor(normalized / span);
  const degreeInNakshatra = normalized - (index * span);
  return {
    name: MATCH_NAKSHATRAS[index],
    index,
    pada: Math.floor(degreeInNakshatra / padaSpan) + 1
  };
}

function mmPlanetByLabel(planets, label){
  return planets.find(item => item.label === label);
}

function mmNavamshaSign(longitude){
  const normalized = mmNormalizeDegrees(longitude);
  const signIndex = Math.floor(normalized / 30);
  const degreeInSign = normalized % 30;
  const navamshaPart = Math.floor(degreeInSign / (30 / 9));
  let startIndex;
  if([0, 3, 6, 9].includes(signIndex)) startIndex = signIndex;
  else if([1, 4, 7, 10].includes(signIndex)) startIndex = (signIndex + 8) % 12;
  else startIndex = (signIndex + 4) % 12;
  return MATCH_RASHIS[(startIndex + navamshaPart) % 12];
}

function mmDivisionalData(planets){
  return planets.map(item => ({
    label: item.label,
    sign: mmNavamshaSign(item.siderealLongitude),
    degree: mmFormatDegree(item.siderealLongitude)
  }));
}

function mmNakshatraLord(index){
  return MATCH_DASHA_SEQUENCE[index % MATCH_DASHA_SEQUENCE.length];
}

function mmAddYears(date, years){
  return new Date(date.getTime() + (years * 365.2425 * 86400000));
}

function mmVimshottariTimeline(birthUtc, moonLongitude){
  const nak = mmNakshatraInfo(moonLongitude);
  const firstLord = mmNakshatraLord(nak.index);
  const fullYears = MATCH_DASHA_YEARS[firstLord];
  const segment = 360 / 27;
  const progress = (mmNormalizeDegrees(moonLongitude) % segment) / segment;
  const yearsRemaining = fullYears * (1 - progress);
  const timeline = [];
  let cursor = birthUtc;
  let index = MATCH_DASHA_SEQUENCE.indexOf(firstLord);

  timeline.push({ lord: firstLord, start: cursor, end: mmAddYears(cursor, yearsRemaining) });
  cursor = timeline[0].end;
  for(let count = 1; count < MATCH_DASHA_SEQUENCE.length; count += 1){
    index = (index + 1) % MATCH_DASHA_SEQUENCE.length;
    const lord = MATCH_DASHA_SEQUENCE[index];
    const end = mmAddYears(cursor, MATCH_DASHA_YEARS[lord]);
    timeline.push({ lord, start: cursor, end });
    cursor = end;
  }
  return timeline;
}

function mmCurrentDasha(timeline, now){
  const current = timeline.find(item => now >= item.start && now < item.end) || timeline[0];
  return current;
}

function mmAntardashaTimeline(mahadasha){
  const startIndex = MATCH_DASHA_SEQUENCE.indexOf(mahadasha.lord);
  const spanYears = (mahadasha.end.getTime() - mahadasha.start.getTime()) / (365.2425 * 86400000);
  const sequence = [];
  let cursor = mahadasha.start;

  for(let index = 0; index < MATCH_DASHA_SEQUENCE.length; index += 1){
    const lord = MATCH_DASHA_SEQUENCE[(startIndex + index) % MATCH_DASHA_SEQUENCE.length];
    const durationYears = spanYears * (MATCH_DASHA_YEARS[lord] / 120);
    const end = index === MATCH_DASHA_SEQUENCE.length - 1 ? mahadasha.end : mmAddYears(cursor, durationYears);
    sequence.push({ lord, start: cursor, end });
    cursor = end;
  }
  return sequence;
}

function mmCurrentAntardasha(antardashas, now){
  return antardashas.find(item => now >= item.start && now < item.end) || antardashas[0];
}

function mmBuildHouseCusps(ascSidereal, system){
  if(system === "equal"){
    return Array.from({ length: 12 }, (_, index) => {
      const cusp = mmNormalizeDegrees(ascSidereal + (index * 30));
      const info = mmRashiInfo(cusp);
      return { house: index + 1, cusp, sign: info.sign };
    });
  }

  if(system === "astro-office"){
    return [];
  }

  const lagnaInfo = mmRashiInfo(ascSidereal);
  return Array.from({ length: 12 }, (_, index) => {
    const signIndex = (lagnaInfo.signIndex + index) % 12;
    return {
      house: index + 1,
      cusp: signIndex * 30,
      sign: MATCH_RASHIS[signIndex]
    };
  });
}

function mmAstroOfficeHouseCusps(ascSidereal, mcSidereal){
  if(mcSidereal === null || mcSidereal === undefined) return mmBuildHouseCusps(ascSidereal, "equal");
  const ic = mmNormalizeDegrees(mcSidereal + 180);
  const descendant = mmNormalizeDegrees(ascSidereal + 180);
  const arc10to1 = mmNormalizeDegrees(ascSidereal - mcSidereal);
  const arc1to4 = mmNormalizeDegrees(ic - ascSidereal);
  const arc4to7 = mmNormalizeDegrees(descendant - ic);
  const arc7to10 = mmNormalizeDegrees(mcSidereal - descendant);
  const cusps = [
    ascSidereal,
    mmNormalizeDegrees(ascSidereal + (arc1to4 / 3)),
    mmNormalizeDegrees(ascSidereal + ((arc1to4 * 2) / 3)),
    ic,
    mmNormalizeDegrees(ic + (arc4to7 / 3)),
    mmNormalizeDegrees(ic + ((arc4to7 * 2) / 3)),
    descendant,
    mmNormalizeDegrees(descendant + (arc7to10 / 3)),
    mmNormalizeDegrees(descendant + ((arc7to10 * 2) / 3)),
    mcSidereal,
    mmNormalizeDegrees(mcSidereal + (arc10to1 / 3)),
    mmNormalizeDegrees(mcSidereal + ((arc10to1 * 2) / 3))
  ];
  return cusps.map((cusp, index) => {
    const info = mmRashiInfo(cusp);
    return { house: index + 1, cusp, sign: info.sign };
  });
}

function mmBuildHouseCuspsResolved(ascSidereal, mcSidereal, system){
  if(system === "astro-office") return mmAstroOfficeHouseCusps(ascSidereal, mcSidereal);
  return mmBuildHouseCusps(ascSidereal, system);
}

function mmHouseForLongitude(longitude, houses){
  if(!houses.length) return null;
  for(let index = 0; index < houses.length; index += 1){
    const start = houses[index].cusp;
    const end = index === houses.length - 1 ? houses[0].cusp + 360 : houses[index + 1].cusp;
    const normalized = longitude < start ? longitude + 360 : longitude;
    if(normalized >= start && normalized < end) return houses[index].house;
  }
  return houses[0].house;
}

function mmCalculateProfile(person, ayanamsaType, houseSystem){
  const birthUtc = mmBuildUtcDate(person.dob, person.tob, person.timezone);
  if(!birthUtc || !window.Astronomy) return null;
  const planets = mmPlanetData(birthUtc, ayanamsaType);
  const moon = planets.find(item => item.label === "Chandra");
  const venus = planets.find(item => item.label === "Shukra");
  const mars = planets.find(item => item.label === "Mangal");
  const jupiter = planets.find(item => item.label === "Guru");
  const saturn = planets.find(item => item.label === "Shani");
  const lat = mmParseCoordinateValue(person.latitude);
  const lng = mmParseCoordinateValue(person.longitude);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    const ayanamsa = mmApproxAyanamsa(birthUtc, ayanamsaType);
    const ascTropical = hasCoords ? mmAscendantTropical(birthUtc, lat, lng) : null;
    const mcTropical = hasCoords ? mmMidheavenTropical(birthUtc, lng) : null;
    const ascSidereal = ascTropical === null ? null : mmNormalizeDegrees(ascTropical - ayanamsa);
    const mcSidereal = mcTropical === null ? null : mmNormalizeDegrees(mcTropical - ayanamsa);
    const lagna = ascSidereal === null ? null : mmRashiInfo(ascSidereal);
    const houses = ascSidereal === null ? [] : mmBuildHouseCuspsResolved(ascSidereal, mcSidereal, houseSystem);
  const moonRashi = mmRashiInfo(moon.siderealLongitude);
  const moonNakshatra = mmNakshatraInfo(moon.siderealLongitude);
  const venusRashi = mmRashiInfo(venus.siderealLongitude);
  const marsRashi = mmRashiInfo(mars.siderealLongitude);
  const jupiterRashi = mmRashiInfo(jupiter.siderealLongitude);
  const saturnRashi = mmRashiInfo(saturn.siderealLongitude);
  const navamsha = mmDivisionalData(planets);
  const timeline = mmVimshottariTimeline(birthUtc, moon.siderealLongitude);
  const currentDasha = mmCurrentDasha(timeline, new Date());
  const antardashas = mmAntardashaTimeline(currentDasha);
  const currentAntardasha = mmCurrentAntardasha(antardashas, new Date());
  const mangalHouse = houses.length ? mmHouseForLongitude(mars.siderealLongitude, houses) : null;
  const manglik = houses.length ? [1, 4, 7, 8, 12].includes(mangalHouse) : [1, 4, 7, 8, 12].includes(((mmRashiInfo(mars.siderealLongitude).signIndex - moonRashi.signIndex + 12) % 12) + 1);
  const seventhHouse = houses.length ? houses.find(item => item.house === 7) : null;
  const seventhOccupants = houses.length ? planets.filter(item => mmHouseForLongitude(item.siderealLongitude, houses) === 7) : [];

  return {
    birthUtc,
    planets,
    moonRashi,
    moonNakshatra,
    venusRashi,
    marsRashi,
    jupiterRashi,
    saturnRashi,
      lagna,
      mcSidereal,
      houses,
    navamsha,
    currentDasha,
    antardashas,
    currentAntardasha,
    manglik,
    mangalHouse,
    seventhHouse,
    seventhOccupants
  };
}

function mmPairDistance(a, b){
  return ((b - a) + 12) % 12;
}

function mmScoreCard(title, score, max, note){
  return { title, score, max, note };
}

function mmNaturalFriendScore(lordA, lordB){
  if(lordA === lordB) return 5;
  const relationA = MATCH_PLANET_FRIENDS[lordA];
  const relationB = MATCH_PLANET_FRIENDS[lordB];
  const friendA = relationA?.friends.includes(lordB);
  const friendB = relationB?.friends.includes(lordA);
  const enemyA = relationA?.enemies.includes(lordB);
  const enemyB = relationB?.enemies.includes(lordA);
  if(friendA && friendB) return 5;
  if(enemyA && enemyB) return 0;
  if(friendA || friendB) return 4;
  if(enemyA || enemyB) return 1;
  return 3;
}

function mmNakshatraNadi(index){
  return MATCH_NADI_BY_NAKSHATRA[index] || MATCH_NADI_GROUPS[index % 3] || "-";
}

function mmNakshatraGana(index){
  return MATCH_GANA_BY_NAKSHATRA[index] || MATCH_GANA_GROUPS[index % 3] || "-";
}

function mmNakshatraYoni(index){
  return MATCH_YONI_BY_NAKSHATRA[index] || "-";
}

function mmYoniScore(yoniA, yoniB){
  if(yoniA === yoniB) return 4;
  return MATCH_YONI_COMPATIBILITY[yoniA]?.[yoniB] ?? MATCH_YONI_COMPATIBILITY[yoniB]?.[yoniA] ?? 2;
}

function mmGanaScore(ganaA, ganaB){
  if(ganaA === ganaB) return 6;
  if(ganaA === "Rakshasa" && ganaB === "Deva") return 1;
  if(ganaA === "Deva" && ganaB === "Rakshasa") return 1;
  if(ganaA === "Rakshasa" || ganaB === "Rakshasa") return 3;
  return 5;
}

function mmBhakootScore(brideSignIndex, groomSignIndex){
  const brideToGroom = mmPairDistance(brideSignIndex, groomSignIndex) + 1;
  const groomToBride = mmPairDistance(groomSignIndex, brideSignIndex) + 1;
  const badPairs = new Set(["2-12", "12-2", "5-9", "9-5", "6-8", "8-6"]);
  return badPairs.has(`${brideToGroom}-${groomToBride}`) ? { score: 0, brideToGroom, groomToBride } : { score: 7, brideToGroom, groomToBride };
}

function mmAshtakoot(profileA, profileB, personA, personB){
  const female = personA.gender === "Female" ? { person: personA, profile: profileA } : { person: personB, profile: profileB };
  const male = personA.gender === "Male" ? { person: personA, profile: profileA } : { person: personB, profile: profileB };

  const bride = female.person.gender ? female : { person: personA, profile: profileA };
  const groom = male.person.gender ? male : { person: personB, profile: profileB };

  const brideVarna = MATCH_VARNA_BY_SIGN[bride.profile.moonRashi.sign];
  const groomVarna = MATCH_VARNA_BY_SIGN[groom.profile.moonRashi.sign];
  const varnaScore = MATCH_VARNA_SCORE[groomVarna] >= MATCH_VARNA_SCORE[brideVarna] ? 1 : 0;

  const brideVashya = MATCH_VASHYA_BY_SIGN[bride.profile.moonRashi.sign];
  const groomVashya = MATCH_VASHYA_BY_SIGN[groom.profile.moonRashi.sign];
  const vashyaScore = MATCH_VASHYA_MATRIX[brideVashya]?.[groomVashya] ?? 1;

  const taraDistance = ((groom.profile.moonNakshatra.index - bride.profile.moonNakshatra.index + 27) % 27) + 1;
  const taraBad = [3, 5, 7];
  const taraScore = taraBad.includes(taraDistance % 9) ? 0 : 3;

  const yoniA = mmNakshatraYoni(profileA.moonNakshatra.index);
  const yoniB = mmNakshatraYoni(profileB.moonNakshatra.index);
  const yoniScore = mmYoniScore(yoniA, yoniB);

  const lordA = MATCH_SIGN_LORDS[profileA.moonRashi.sign];
  const lordB = MATCH_SIGN_LORDS[profileB.moonRashi.sign];
  const maitriScore = mmNaturalFriendScore(lordA, lordB);

  const ganaA = mmNakshatraGana(profileA.moonNakshatra.index);
  const ganaB = mmNakshatraGana(profileB.moonNakshatra.index);
  const ganaScore = mmGanaScore(ganaA, ganaB);

  const bhakoot = mmBhakootScore(bride.profile.moonRashi.signIndex, groom.profile.moonRashi.signIndex);
  const bhakootScore = bhakoot.score;

  const nadiA = mmNakshatraNadi(profileA.moonNakshatra.index);
  const nadiB = mmNakshatraNadi(profileB.moonNakshatra.index);
  const nadiScore = nadiA === nadiB ? 0 : 8;

  const cards = [
    mmScoreCard("Varna", varnaScore, 1, `${groomVarna} groom vs ${brideVarna} bride varna comparison.`),
    mmScoreCard("Vashya", vashyaScore, 2, `${brideVashya} aur ${groomVashya} attraction/control pattern.`),
    mmScoreCard("Tara", taraScore, 3, `Nakshatra tara distance ${taraDistance} ke hisaab se.`),
    mmScoreCard("Yoni", yoniScore, 4, `${yoniA} aur ${yoniB} physical-emotional instinct pattern.`),
    mmScoreCard("Graha Maitri", maitriScore, 5, `${lordA} aur ${lordB} sign-lord friendship.`),
    mmScoreCard("Gana", ganaScore, 6, `${ganaA} aur ${ganaB} temperament match.`),
    mmScoreCard("Bhakoot", bhakootScore, 7, `Bride-to-groom ${bhakoot.brideToGroom}, groom-to-bride ${bhakoot.groomToBride} moon sign relation.`),
    mmScoreCard("Nadi", nadiScore, 8, `${nadiA} aur ${nadiB} nadi comparison.`)
  ];

  const total = cards.reduce((sum, item) => sum + item.score, 0);
  return { cards, total, max: 36, brideVarna, groomVarna, brideVashya, groomVashya, yoniA, yoniB, ganaA, ganaB, nadiA, nadiB, lordA, lordB };
}

function mmCompatibility(profileA, profileB, focus){
  const cards = [];
  const signDistance = mmPairDistance(profileA.moonRashi.signIndex, profileB.moonRashi.signIndex);
  const reverseDistance = mmPairDistance(profileB.moonRashi.signIndex, profileA.moonRashi.signIndex);
  const mutualDistance = Math.min(signDistance, reverseDistance);

  let moonScore = 4;
  if([1, 5, 7, 9].includes(signDistance) || [1, 5, 7, 9].includes(reverseDistance)) moonScore = 8;
  else if([3, 11].includes(signDistance) || [3, 11].includes(reverseDistance)) moonScore = 7;
  else if([2, 6, 8, 12].includes(signDistance) || [2, 6, 8, 12].includes(reverseDistance)) moonScore = 4;
  cards.push(mmScoreCard("Moon Sign Harmony", moonScore, 8, `${profileA.moonRashi.sign} aur ${profileB.moonRashi.sign} ke beech emotional rhythm ${moonScore >= 7 ? "supportive" : moonScore >= 5 ? "manageable" : "sensitive"} dikh raha hai.`));

  const nakDistance = Math.abs(profileA.moonNakshatra.index - profileB.moonNakshatra.index);
  const taraScore = nakDistance === 0 ? 4 : [1, 3, 5, 7, 9, 11, 13].includes(nakDistance % 9) ? 7 : 5;
  cards.push(mmScoreCard("Nakshatra Flow", taraScore, 7, `${profileA.moonNakshatra.name} aur ${profileB.moonNakshatra.name} ke beech intuitive understanding ${taraScore >= 6 ? "achchi" : "mixed"} hai.`));

  const ganaA = mmNakshatraGana(profileA.moonNakshatra.index);
  const ganaB = mmNakshatraGana(profileB.moonNakshatra.index);
  const ganaScore = mmGanaScore(ganaA, ganaB);
  cards.push(mmScoreCard("Temperament Blend", ganaScore, 6, `${ganaA} aur ${ganaB} nature ke hisaab se response style ${ganaScore >= 5 ? "naturally aligned" : "samjhauta-demanding"} ho sakta hai.`));

  const nadiA = mmNakshatraNadi(profileA.moonNakshatra.index);
  const nadiB = mmNakshatraNadi(profileB.moonNakshatra.index);
  const nadiScore = nadiA === nadiB ? 2 : 8;
  cards.push(mmScoreCard("Nadi Balance", nadiScore, 8, `${nadiA} vs ${nadiB} pattern ${nadiScore >= 8 ? "traditionally supportive" : "careful review mangta hai"}.`));

  const manglikScore = profileA.manglik === profileB.manglik ? 7 : 4;
  cards.push(mmScoreCard("Manglik Balance", manglikScore, 7, `${profileA.manglik ? "Partner A" : "Partner B"} side par Mangal emphasis ${profileA.manglik !== profileB.manglik ? "asymmetry" : "balanced tone"} dikha raha hai.`));

  let chemistryScore = 4;
  if(mutualDistance <= 2) chemistryScore = 5;
  if(profileA.venusRashi.sign === profileB.marsRashi.sign || profileB.venusRashi.sign === profileA.marsRashi.sign) chemistryScore = 7;
  cards.push(mmScoreCard("Chemistry & Attraction", chemistryScore, 7, `Shukra-Mangal comparison partnership attraction ko ${chemistryScore >= 6 ? "strong" : "steady"} dikhata hai.`));

  let practicalScore = 4;
  if(profileA.jupiterRashi.sign === profileB.moonRashi.sign || profileB.jupiterRashi.sign === profileA.moonRashi.sign) practicalScore = 6;
  if(profileA.saturnRashi.sign === profileB.saturnRashi.sign) practicalScore += 1;
  cards.push(mmScoreCard("Family Stability", Math.min(practicalScore, 6), 6, `${focus} focus ke hisaab se Guru-Shani alignment long-term structure ko ${practicalScore >= 5 ? "support" : "discipline"} deta hai.`));

  const total = cards.reduce((sum, item) => sum + item.score, 0);
  const max = cards.reduce((sum, item) => sum + item.max, 0);
  const percentage = Math.round((total / max) * 100);
  const verdict = percentage >= 78 ? "Strong Match" : percentage >= 60 ? "Workable Match" : "Careful Matching";

  return { cards, total, max, percentage, verdict, ganaA, ganaB, nadiA, nadiB };
}

function mmReportBoxes(profileA, profileB, pair){
  const data = latestMatchMakingPayload?.data || {};
  return `
    <div class="kundli-report-grid">
      <div class="kundli-report-box">
        <h4>Partner A Snapshot</h4>
        <p><strong>Moon Sign:</strong> ${mmEscape(profileA.moonRashi.sign)}</p>
        <p><strong>Nakshatra:</strong> ${mmEscape(profileA.moonNakshatra.name)} Pada ${profileA.moonNakshatra.pada}</p>
        <p><strong>Lagna:</strong> ${profileA.lagna ? mmEscape(profileA.lagna.sign) : "Coordinates pending"}</p>
        <p><strong>Manglik:</strong> ${profileA.manglik ? "Yes" : "No"}</p>
        <p><strong>DST / Wartime:</strong> ${mmEscape(data.partnerA?.dst || "00")} / ${mmEscape(data.partnerA?.wartime || "00")}</p>
      </div>
      <div class="kundli-report-box">
        <h4>Partner B Snapshot</h4>
        <p><strong>Moon Sign:</strong> ${mmEscape(profileB.moonRashi.sign)}</p>
        <p><strong>Nakshatra:</strong> ${mmEscape(profileB.moonNakshatra.name)} Pada ${profileB.moonNakshatra.pada}</p>
        <p><strong>Lagna:</strong> ${profileB.lagna ? mmEscape(profileB.lagna.sign) : "Coordinates pending"}</p>
        <p><strong>Manglik:</strong> ${profileB.manglik ? "Yes" : "No"}</p>
        <p><strong>DST / Wartime:</strong> ${mmEscape(data.partnerB?.dst || "00")} / ${mmEscape(data.partnerB?.wartime || "00")}</p>
      </div>
    </div>
    <div class="kundli-kpi-grid">
      <div class="kundli-report-box"><h4>Total Score</h4><p><strong>${pair.total}/${pair.max}</strong></p></div>
      <div class="kundli-report-box"><h4>Compatibility</h4><p><strong>${pair.percentage}%</strong></p></div>
      <div class="kundli-report-box"><h4>Verdict</h4><p><strong>${mmEscape(pair.verdict)}</strong></p></div>
    </div>
  `;
}

function mmBuildOutlineRows(items){
  return items.map((item, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${mmEscape(item.title)}</td>
      <td>${mmEscape(item.status)}</td>
    </tr>
  `).join("");
}

function mmCombinedDetailItems(){
  return [
    { title: "Combined Details", status: "Ready" },
    { title: "Male Lagna Chart", status: "Ready with coordinates" },
    { title: "Female Lagna Chart", status: "Ready with coordinates" },
    { title: "Shadbala", status: "Ready" },
    { title: "Aspects and Nav-Pancham Yog", status: "Ready" },
    { title: "Vimshottari Dasa", status: "Ready" },
    { title: "Guna Match Table Paramparik", status: "Ready" },
    { title: "Guna Analysis", status: "Ready" }
  ];
}

function mmIsOwnOrExalted(planet){
  const english = {
    Surya: "Sun",
    Chandra: "Moon",
    Mangal: "Mars",
    Budh: "Mercury",
    Guru: "Jupiter",
    Shukra: "Venus",
    Shani: "Saturn",
    Rahu: "Rahu",
    Ketu: "Ketu"
  }[planet.label];
  if(!english || english === "Sun" || english === "Moon" || english === "Rahu" || english === "Ketu") return false;
  const ownSigns = Object.keys(MATCH_SIGN_LORDS).filter(sign => MATCH_SIGN_LORDS[sign] === english);
  return ownSigns.includes(planet.sign) || MATCH_EXALTED_SIGNS[english] === planet.sign;
}

function mmStrengthRows(profile){
  return profile.planets.map(planet => {
    const signInfo = mmRashiInfo(planet.siderealLongitude);
    const houseNumber = profile.houses.length ? mmHouseForLongitude(planet.siderealLongitude, profile.houses) : null;
    const dignity = mmIsOwnOrExalted({ ...planet, sign: signInfo.sign }) ? 60 : 24;
    const kendra = [1, 4, 7, 10].includes(houseNumber) ? 40 : 18;
    const motion = planet.retrograde ? 35 : 22;
    return { planet: planet.label, dignity, kendra, motion, total: dignity + kendra + motion };
  });
}

function mmStrengthTableRows(rows){
  return rows.map(row => `
    <tr>
      <td>${mmEscape(row.planet)}</td>
      <td>${row.dignity}</td>
      <td>${row.kendra}</td>
      <td>${row.motion}</td>
      <td>${row.total}</td>
    </tr>
  `).join("");
}

function mmNavPanchamSnapshot(profileA, profileB){
  const moonDistance = mmPairDistance(profileA.moonRashi.signIndex, profileB.moonRashi.signIndex) + 1;
  const navMoonA = profileA.navamsha.find(item => item.label === "Chandra")?.sign || profileA.moonRashi.sign;
  const navMoonB = profileB.navamsha.find(item => item.label === "Chandra")?.sign || profileB.moonRashi.sign;
  const navA = MATCH_RASHIS.indexOf(navMoonA);
  const navB = MATCH_RASHIS.indexOf(navMoonB);
  const navDistance = navA >= 0 && navB >= 0 ? (mmPairDistance(navA, navB) + 1) : null;
  const isNavPancham = [5, 9].includes(moonDistance) || [5, 9].includes(navDistance || 0);
  const supportive = [1, 5, 7, 9].includes(moonDistance);
  return {
    moonDistance,
    navDistance,
    status: isNavPancham ? "Nav-Pancham support seen" : supportive ? "Supportive relation" : "Mixed relation",
    note: isNavPancham
      ? "Moon sign ya Navamsha level par 5/9 type relation mil raha hai, jo dharmic support aur natural alignment ko improve karta hai."
      : supportive
        ? "Moon sign relation workable-supportive zone me hai, lekin pura judgement Ashtakoot aur timing ke saath hi lena chahiye."
        : "Nav-Pancham type direct support strong nahi hai, isliye communication, family expectation aur remedies ko zyada weight dijiye."
  };
}

function mmAngularDifference(a, b){
  const diff = Math.abs(mmNormalizeDegrees(a - b));
  return diff > 180 ? 360 - diff : diff;
}

function mmAspectLabel(diff){
  const aspectTargets = [
    { angle: 0, label: "Conjunction", effect: "Strong fusion / direct blending" },
    { angle: 60, label: "Sextile", effect: "Supportive cooperation" },
    { angle: 90, label: "Square", effect: "Pressure / adjustment demand" },
    { angle: 120, label: "Trine", effect: "Natural harmony" },
    { angle: 180, label: "Opposition", effect: "Polar pull / balancing axis" }
  ];
  let best = null;
  for(const target of aspectTargets){
    const orb = Math.abs(diff - target.angle);
    if(orb <= 8 && (!best || orb < best.orb)){
      best = { ...target, orb };
    }
  }
  return best || { label: "No major aspect", effect: "Mild / background interaction", orb: null };
}

function mmPairAspectRows(profileA, profileB){
  const pairs = [
    { title: "Moon to Moon", a: mmPlanetByLabel(profileA.planets, "Chandra"), b: mmPlanetByLabel(profileB.planets, "Chandra") },
    { title: "Venus to Mars", a: mmPlanetByLabel(profileA.planets, "Shukra"), b: mmPlanetByLabel(profileB.planets, "Mangal") },
    { title: "Mars to Venus", a: mmPlanetByLabel(profileA.planets, "Mangal"), b: mmPlanetByLabel(profileB.planets, "Shukra") },
    { title: "Jupiter to Moon", a: mmPlanetByLabel(profileA.planets, "Guru"), b: mmPlanetByLabel(profileB.planets, "Chandra") },
    { title: "Moon to Jupiter", a: mmPlanetByLabel(profileA.planets, "Chandra"), b: mmPlanetByLabel(profileB.planets, "Guru") }
  ];

  return pairs.map(pair => {
    const diff = mmAngularDifference(pair.a.siderealLongitude, pair.b.siderealLongitude);
    const aspect = mmAspectLabel(diff);
    return {
      title: pair.title,
      difference: `${diff.toFixed(1)} deg`,
      aspect: aspect.label,
      note: aspect.orb === null ? aspect.effect : `${aspect.effect} | Orb ${aspect.orb.toFixed(1)} deg`
    };
  });
}

function mmAspectTableRows(rows){
  return rows.map(row => `
    <tr>
      <td>${mmEscape(row.title)}</td>
      <td>${mmEscape(row.difference)}</td>
      <td>${mmEscape(row.aspect)}</td>
      <td>${mmEscape(row.note)}</td>
    </tr>
  `).join("");
}

function mmScoreRows(cards){
  return cards.map(item => `
    <tr>
      <td>${mmEscape(item.title)}</td>
      <td>${mmEscape(`${item.score}/${item.max}`)}</td>
      <td>${mmEscape(item.note)}</td>
    </tr>
  `).join("");
}

function mmInterpretationCards(profileA, profileB, pair, focus){
  return [
    {
      title: "Emotional Matching",
      note: `${profileA.moonRashi.sign} aur ${profileB.moonRashi.sign} se emotional pace samajh aati hai. ${pair.percentage >= 75 ? "Bonding naturally flow kar sakti hai." : "Mood handling aur communication conscious rakhna padega."}`
    },
    {
      title: "Family Adjustment",
      note: `Nadi ${pair.nadiA} vs ${pair.nadiB} aur gana ${pair.ganaA} vs ${pair.ganaB} ke basis par family rhythm ka tone ${pair.percentage >= 60 ? "manageable" : "careful"} hai.`
    },
    {
      title: "Marriage Focus",
      note: `${focus} reading me Shukra-Mangal chemistry aur Manglik balance ko central point rakhiye. ${profileA.manglik !== profileB.manglik ? "Mangal mismatch par practical remedies discuss karna better hoga." : "Mangal side relatively balanced lag rahi hai."}`
    },
    {
      title: "Consultation Use",
      note: "Final yes/no dene se pehle family background, timing, dasha overlap, aur expectations ko verbal consultation me zaroor cross-check kijiye."
    }
  ];
}

function mmSeventhHouseAnalysis(profile, name){
  const venus = mmPlanetByLabel(profile.planets, "Shukra");
  const jupiter = mmPlanetByLabel(profile.planets, "Guru");
  const navVenus = profile.navamsha.find(item => item.label === "Shukra");
  const occupantText = profile.seventhOccupants.length ? profile.seventhOccupants.map(item => item.label).join(", ") : "No major listed graha";
  return {
    title: `${name} Marriage Axis`,
    note: `${profile.seventhHouse ? `7th house ${profile.seventhHouse.sign}` : "7th house exact reading ke liye coordinates helpful hain"}. Occupants: ${occupantText}. Venus ${mmRashiInfo(venus.siderealLongitude).sign} me hai${navVenus ? `, Navamsha me ${navVenus.sign}` : ""}. ${jupiter ? `Guru ${mmRashiInfo(jupiter.siderealLongitude).sign} se wisdom/support tone dekhna useful rahega.` : ""}`
  };
}

function mmTimingAndRemedies(profileA, profileB, pair){
  const sharedSupport = [];
  const remedyCards = [];

  [profileA, profileB].forEach((profile, index) => {
    const label = index === 0 ? "Partner A" : "Partner B";
    const venus = mmPlanetByLabel(profile.planets, "Shukra");
    const saturn = mmPlanetByLabel(profile.planets, "Shani");
    const moon = mmPlanetByLabel(profile.planets, "Chandra");
    const venusHouse = profile.houses.length ? mmHouseForLongitude(venus.siderealLongitude, profile.houses) : null;
    const saturnHouse = profile.houses.length ? mmHouseForLongitude(saturn.siderealLongitude, profile.houses) : null;
    sharedSupport.push({
      title: `${label} Timing Note`,
      note: `${profile.currentDasha.lord} Mahadasha current active hai. ${venusHouse === 7 ? "Venus 7th house support marriage timing ko strengthen kar sakta hai." : "Marriage timing me Venus periods aur 7th-house activation observe kijiye."} ${saturnHouse === 7 ? "Saturn 7th me delay ke saath commitment depth bhi de sakta hai." : ""}`
    });
    remedyCards.push({
      title: `${label} Marriage Remedy`,
      note: `${profile.manglik ? "Mangal shanti, Hanuman Chalisa, aur marriage before/after maturity advice consider kijiye." : "Shukra strengthening, Friday discipline, aur relationship softness helpful rahegi."} Moon in ${mmRashiInfo(moon.siderealLongitude).sign} ke hisaab se emotional routine stable rakhiye.`
    });
  });

  sharedSupport.push({
    title: "Pair Timing Window",
    note: `${pair.percentage >= 75 ? "Supportive" : pair.percentage >= 60 ? "Moderate" : "Sensitive"} compatibility ke hisaab se Venus, Jupiter, aur 7th-house linked periods me match ko activate karna better rahega.`
  });

  if(pair.percentage < 60){
    remedyCards.push({
      title: "Pair Remedy Priority",
      note: "Nadi/Bhakoot/Gana weak ho to final marriage se pehle family counseling tone, practical expectations, aur astrological remedies dono saath discuss kijiye."
    });
  }

  return { sharedSupport, remedyCards };
}

function mmManglikCancellation(profileA, profileB){
  const reasons = [];
  let cancelled = false;

  if(profileA.manglik === profileB.manglik){
    cancelled = true;
    reasons.push("Dono charts me Mangal emphasis similar hai, isliye dosha balancing naturally ho sakti hai.");
  }

  if(profileA.mangalHouse === 1 || profileB.mangalHouse === 1){
    reasons.push("1st house Mangal practical temperament ko strong banata hai; final effect ko maturity ke saath read kijiye.");
  }

  const aJupiter = mmPlanetByLabel(profileA.planets, "Guru");
  const bJupiter = mmPlanetByLabel(profileB.planets, "Guru");
  const aVenus = mmPlanetByLabel(profileA.planets, "Shukra");
  const bVenus = mmPlanetByLabel(profileB.planets, "Shukra");
  const aMoon = mmPlanetByLabel(profileA.planets, "Chandra");
  const bMoon = mmPlanetByLabel(profileB.planets, "Chandra");

  const supportCheck = [
    [aJupiter, profileA.houses, "Partner A"],
    [bJupiter, profileB.houses, "Partner B"],
    [aVenus, profileA.houses, "Partner A"],
    [bVenus, profileB.houses, "Partner B"]
  ];

  supportCheck.forEach(([planet, houses, label]) => {
    const house = planet && houses.length ? mmHouseForLongitude(planet.siderealLongitude, houses) : null;
    if([1, 7].includes(house)){
      cancelled = true;
      reasons.push(`${label} me benefic support marriage axis ko soften kar raha hai.`);
    }
  });

  if(aMoon && bMoon){
    const moonDistance = mmPairDistance(mmRashiInfo(aMoon.siderealLongitude).signIndex, mmRashiInfo(bMoon.siderealLongitude).signIndex) + 1;
    if([1, 5, 7, 9, 11].includes(moonDistance)){
      reasons.push("Moon sign support emotional adjustment improve kar raha hai, jo Manglik tension ko soften kar sakta hai.");
    }
  }

  return {
    cancelled,
    status: cancelled ? "Cancellation / Balance Seen" : "Needs Strong Remedy Support",
    note: reasons.join(" ") || "Mangal effect ko houses, Venus, Guru aur maturity ke saath manually verify kijiye."
  };
}

function mmDashaOverlap(profileA, profileB){
  const sameLord = profileA.currentDasha.lord === profileB.currentDasha.lord;
  const supportivePair = ["Venus", "Jupiter", "Moon"].includes(profileA.currentDasha.lord) || ["Venus", "Jupiter", "Moon"].includes(profileB.currentDasha.lord);
  const tensionPair = ["Saturn", "Rahu", "Ketu"].includes(profileA.currentDasha.lord) && ["Saturn", "Rahu", "Ketu"].includes(profileB.currentDasha.lord);

  const status = sameLord ? "Same Mahadasha Tone" : supportivePair ? "Supportive Overlap" : tensionPair ? "Heavy Karmic Overlap" : "Mixed Dasha Tone";
  const note = sameLord
    ? `Dono charts me ${profileA.currentDasha.lord} Mahadasha active hai, isliye relationship theme ek jaise lessons le kar aa sakta hai.`
    : supportivePair
      ? `${profileA.currentDasha.lord} aur ${profileB.currentDasha.lord} me se kam se kam ek supportive marriage graha tone active hai.`
      : tensionPair
        ? "Dono side karmic-pressure dashas me ho sakte hain, isliye delay, practical maturity aur family expectations ko carefully handle kijiye."
        : `${profileA.currentDasha.lord} aur ${profileB.currentDasha.lord} ka blend relationship me mixed pace create kar sakta hai.`;

  return { status, note };
}

function mmPredictMarriageYears(profileA, profileB){
  const currentYear = new Date().getFullYear();
  const years = [];
  for(let offset = 0; offset < 5; offset += 1){
    const year = currentYear + offset;
    let strength = 0;
    let noteParts = [];
    const aLord = profileA.currentDasha.lord;
    const bLord = profileB.currentDasha.lord;

    if(["Venus", "Jupiter", "Moon"].includes(aLord)) strength += 2;
    if(["Venus", "Jupiter", "Moon"].includes(bLord)) strength += 2;
    if(profileA.seventhHouse?.sign === "Tula" || profileB.seventhHouse?.sign === "Tula") strength += 1;
    if(profileA.manglik !== profileB.manglik) strength -= 1;
    if(offset >= 1 && offset <= 2) strength += 1;

    if(strength >= 5){
      noteParts.push("strong activation");
    } else if(strength >= 3){
      noteParts.push("moderate activation");
    } else {
      noteParts.push("careful activation");
    }

    if(profileA.currentDasha.lord === "Saturn" || profileB.currentDasha.lord === "Saturn"){
      noteParts.push("Saturn discipline/delay influence");
    }
    if(profileA.currentDasha.lord === "Venus" || profileB.currentDasha.lord === "Venus"){
      noteParts.push("Venus support visible");
    }

    years.push({
      year: String(year),
      strength: strength >= 5 ? "High" : strength >= 3 ? "Medium" : "Guarded",
      note: noteParts.join(", ")
    });
  }
  return years;
}

function mmClassicalRemedyEngine(profileA, profileB, pair, cancellation){
  const remedies = [];
  if(profileA.manglik !== profileB.manglik){
    remedies.push({
      title: "Manglik Balancing",
      priority: cancellation.cancelled ? "Medium" : "High",
      note: "Mangal shanti, Hanuman upasana, aur marriage timing ko maturity ke saath align kijiye."
    });
  }
  if(pair.percentage < 60){
    remedies.push({
      title: "Relationship Stabilisation",
      priority: "High",
      note: "Shukra strengthening, Friday discipline, aur practical expectation setting ko remedy plan ka part banaiye."
    });
  }
  if(profileA.currentDasha.lord === "Saturn" || profileB.currentDasha.lord === "Saturn"){
    remedies.push({
      title: "Shani Harmony",
      priority: "Medium",
      note: "Shani mantra, patience, aur elders ki blessing based remedies delay ko soften kar sakti hain."
    });
  }
  if(profileA.currentDasha.lord === "Rahu" || profileB.currentDasha.lord === "Rahu"){
    remedies.push({
      title: "Rahu Clarity",
      priority: "Medium",
      note: "Confusion-based decisions se bachne ke liye grounding, family clarity aur spiritual discipline helpful rahega."
    });
  }
  if(!remedies.length){
    remedies.push({
      title: "General Marriage Support",
      priority: "Supportive",
      note: "Blessings, transparent communication, aur Venus-Jupiter supportive practices relationship ko nourish karenge."
    });
  }
  return remedies;
}

function mmTransitMarriageTrigger(profileA, profileB){
  const today = new Date();
  const transitPlanets = mmPlanetData(today, "Lahiri");
  const jupiter = mmPlanetByLabel(transitPlanets, "Guru");
  const saturn = mmPlanetByLabel(transitPlanets, "Shani");
  const venus = mmPlanetByLabel(transitPlanets, "Shukra");
  const jupiterSign = mmRashiInfo(jupiter.siderealLongitude).sign;
  const saturnSign = mmRashiInfo(saturn.siderealLongitude).sign;
  const venusSign = mmRashiInfo(venus.siderealLongitude).sign;
  const supportive = [profileA.seventhHouse?.sign, profileB.seventhHouse?.sign, profileA.moonRashi.sign, profileB.moonRashi.sign].includes(jupiterSign) || [profileA.venusRashi.sign, profileB.venusRashi.sign].includes(venusSign);
  return {
    status: supportive ? "Supportive Marriage Transit" : "Transit Watch Mode",
    note: `Current transit me Guru ${jupiterSign}, Shani ${saturnSign}, aur Shukra ${venusSign} me hai. ${supportive ? "Jupiter/Venus support marriage activation ko strengthen kar raha hai." : "Transit ko dasha aur 7th-house notes ke saath hi confirm karna better hoga."}`
  };
}

function mmFamilyDelayFactors(profileA, profileB, pair){
  const reasons = [];
  if(profileA.seventhOccupants.some(item => ["Shani", "Rahu", "Ketu"].includes(item.label)) || profileB.seventhOccupants.some(item => ["Shani", "Rahu", "Ketu"].includes(item.label))){
    reasons.push("7th house me karmic/delay graha family approval ya commitment timing ko slow kar sakte hain.");
  }
  if(profileA.currentDasha.lord === "Saturn" || profileB.currentDasha.lord === "Saturn"){
    reasons.push("Saturn Mahadasha relationship ko slow but serious tone me le ja sakti hai.");
  }
  if(pair.percentage < 60){
    reasons.push("Low blended compatibility practical objections ya expectation mismatch ko bada sakti hai.");
  }
  if(profileA.currentDasha.lord === "Rahu" || profileB.currentDasha.lord === "Rahu"){
    reasons.push("Rahu phase me confusion, external influence, ya sudden family pressure dekhne ko mil sakta hai.");
  }

  return {
    status: reasons.length ? "Delay / Objection Signals" : "Low Delay Signals",
    note: reasons.length ? reasons.join(" ") : "Major classical delay signals currently strong nahi dikh rahe."
  };
}

function mmNavamshaRows(profileA, profileB){
  const rows = profileA.navamsha.map((item, index) => `
    <tr>
      <td>${mmEscape(item.label)}</td>
      <td>${mmEscape(item.sign)}</td>
      <td>${mmEscape(profileB.navamsha[index]?.sign || "-")}</td>
    </tr>
  `).join("");
  return rows;
}

function mmPlanetRows(planets){
  return planets.map(item => {
    const sign = mmRashiInfo(item.siderealLongitude);
    const nak = mmNakshatraInfo(item.siderealLongitude);
    return `
      <tr>
        <td>${mmEscape(item.label)}</td>
        <td>${mmEscape(sign.sign)}</td>
        <td>${mmEscape(mmFormatDegree(sign.degree))}</td>
        <td>${mmEscape(nak.name)} Pada ${nak.pada}</td>
        <td>${item.retrograde ? "Retro" : "Direct"}</td>
      </tr>
    `;
  }).join("");
}

function mmBuildWhatsappSummary(data, pair, ashtakoot, cancellation, dashaOverlap, transitTrigger){
  return [
    `Marriage Matching Summary`,
    `${data.partnerA.name || "Partner A"} & ${data.partnerB.name || "Partner B"}`,
    `Compatibility: ${pair.percentage}%`,
    `Ashtakoot: ${ashtakoot.total}/36`,
    `Verdict: ${pair.verdict}`,
    `Manglik: ${cancellation.status}`,
    `Dasha: ${dashaOverlap.status}`,
    `Transit: ${transitTrigger.status}`,
    `Focus: ${data.focus}`
  ].join("\n");
}

function mmBuildBulletList(items){
  return `<ul class="kundli-bullets">${items.map(item => `<li>${mmEscape(item)}</li>`).join("")}</ul>`;
}

function mmRead(prefix){
  return {
    name: document.getElementById(`match${prefix}Name`)?.value.trim() || "",
    gender: document.getElementById(`match${prefix}Gender`)?.value || "",
    dob: document.getElementById(`match${prefix}Dob`)?.value || "",
    tob: document.getElementById(`match${prefix}Tob`)?.value || "",
    place: document.getElementById(`match${prefix}Place`)?.value.trim() || "",
    country: document.getElementById(`match${prefix}Country`)?.value.trim() || "India",
    latitude: document.getElementById(`match${prefix}Latitude`)?.value.trim() || "",
    longitude: document.getElementById(`match${prefix}Longitude`)?.value.trim() || "",
    timezone: document.getElementById(`match${prefix}Timezone`)?.value.trim() || "+05:30",
    dst: document.getElementById(`match${prefix}Dst`)?.value.trim() || "00",
    wartime: document.getElementById(`match${prefix}Wartime`)?.value.trim() || "00"
  };
}

function getMatchMakingFormData(){
  return {
    partnerA: mmRead("A"),
    partnerB: mmRead("B"),
    ayanamsa: document.getElementById("matchAyanamsa")?.value || "CP",
    houseSystem: document.getElementById("matchHouseSystem")?.value || "astro-office",
    focus: document.getElementById("matchFocus")?.value || "Marriage",
    language: document.getElementById("matchLanguage")?.value || "Hindi-English",
    notes: document.getElementById("matchNotes")?.value.trim() || "",
    linkedClientName: document.getElementById("matchLinkedClient")?.value.trim() || "",
    pageSize: document.getElementById("matchPageSize")?.value || "A4",
    moduleName: document.getElementById("matchModuleName")?.value.trim() || "M1",
    chartStyle: document.getElementById("matchChartStyle")?.value || "North"
  };
}

function setMatchMakingFormData(data){
  const pairs = [
    ["A", data.partnerA || {}],
    ["B", data.partnerB || {}]
  ];
  pairs.forEach(([prefix, item]) => {
    const map = {
      Name: item.name || "",
      Gender: item.gender || (prefix === "A" ? "Female" : "Male"),
      Dob: item.dob || "",
      Tob: item.tob || "",
      Place: item.place || "",
      Country: item.country || "India",
      Latitude: item.latitude || "",
      Longitude: item.longitude || "",
      Timezone: item.timezone || "+05:30",
      Dst: item.dst || "00",
      Wartime: item.wartime || "00"
    };
    Object.entries(map).forEach(([suffix, value]) => {
      const element = document.getElementById(`match${prefix}${suffix}`);
      if(element) element.value = value;
    });
  });

  const simpleMap = {
    matchAyanamsa: data.ayanamsa || "CP",
    matchHouseSystem: data.houseSystem || "astro-office",
    matchFocus: data.focus || "Marriage",
    matchLanguage: data.language || "Hindi-English",
    matchNotes: data.notes || "",
    matchLinkedClient: data.linkedClientName || "",
    matchPageSize: data.pageSize || "A4",
    matchModuleName: data.moduleName || "M1",
    matchChartStyle: data.chartStyle || "North"
  };
  Object.entries(simpleMap).forEach(([id, value]) => {
    const element = document.getElementById(id);
    if(element) element.value = value;
  });
}

function buildMatchMakingPreview(data){
  const aName = data.partnerA.name || "Partner A";
  const bName = data.partnerB.name || "Partner B";
  const profileA = mmCalculateProfile(data.partnerA, data.ayanamsa, data.houseSystem);
  const profileB = mmCalculateProfile(data.partnerB, data.ayanamsa, data.houseSystem);

  if(!profileA || !profileB){
    return `
      <div class="kundli-report">
        <section class="kundli-page">
          <div class="kundli-report-cover">
            <p class="topbar-kicker">Marriage Matching</p>
            <h3>${mmEscape(aName)} & ${mmEscape(bName)}</h3>
          <div class="kundli-report-meta">
            <span>Focus: ${mmEscape(data.focus)}</span>
            <span>Language: ${mmEscape(data.language)}</span>
            <span>Page / Module: ${mmEscape(data.pageSize || "A4")} / ${mmEscape(data.moduleName || "M1")}</span>
            <span>Chart Style: ${mmEscape(data.chartStyle || "North")}</span>
          </div>
        </div>
          <div class="kundli-report-callout"><strong>Preview ready:</strong> Dono partners ke DOB, TOB aur basic birth details dene par matching report auto generate ho jayegi.</div>
        </section>
      </div>
    `;
  }

  const pair = mmCompatibility(profileA, profileB, data.focus);
  const ashtakoot = mmAshtakoot(profileA, profileB, data.partnerA, data.partnerB);
  const interpretationCards = mmInterpretationCards(profileA, profileB, pair, data.focus);
  const seventhHouseCards = [
    mmSeventhHouseAnalysis(profileA, aName),
    mmSeventhHouseAnalysis(profileB, bName)
  ];
  const timingAndRemedies = mmTimingAndRemedies(profileA, profileB, pair);
  const cancellation = mmManglikCancellation(profileA, profileB);
  const dashaOverlap = mmDashaOverlap(profileA, profileB);
  const marriageYears = mmPredictMarriageYears(profileA, profileB);
  const classicalRemedies = mmClassicalRemedyEngine(profileA, profileB, pair, cancellation);
  const transitTrigger = mmTransitMarriageTrigger(profileA, profileB);
  const familyDelay = mmFamilyDelayFactors(profileA, profileB, pair);
  const shadbalaA = mmStrengthRows(profileA);
  const shadbalaB = mmStrengthRows(profileB);
  const navPancham = mmNavPanchamSnapshot(profileA, profileB);
  const pairAspects = mmPairAspectRows(profileA, profileB);
  const whatsappSummary = mmBuildWhatsappSummary(data, pair, ashtakoot, cancellation, dashaOverlap, transitTrigger);

  latestMatchMakingPayload = {
    data,
    generatedAt: new Date().toISOString(),
    summary: {
      compatibility: pair.percentage,
      verdict: pair.verdict,
      ashtakoot: ashtakoot.total,
      manglikStatus: cancellation.status,
      dashaOverlap: dashaOverlap.status,
      transitTrigger: transitTrigger.status
    },
    whatsappSummary,
    reportHtml: ""
  };

  const html = `
    <div class="kundli-report">
      <div class="kundli-preview-actions">
        <span class="kundli-badge">Marriage Matching</span>
        <span class="kundli-badge">${mmEscape(data.focus)}</span>
        <span class="kundli-badge">${mmEscape(data.ayanamsa)} Ayanamsa</span>
      </div>

      <section class="kundli-page">
        <div class="kundli-report-cover">
          <p class="topbar-kicker">Bharat Patni Astrology</p>
          <div class="matchmaking-cover-strip">
            <span>Marriage Matching Dossier</span>
            <span>${mmEscape(data.focus)}</span>
          </div>
          <h3>${mmEscape(aName)} & ${mmEscape(bName)}</h3>
          <div class="kundli-report-meta">
            <span>Focus: ${mmEscape(data.focus)}</span>
            <span>Language: ${mmEscape(data.language)}</span>
            <span>Generated: ${mmEscape(new Date().toLocaleString("en-GB"))}</span>
          </div>
        </div>
        ${mmReportBoxes(profileA, profileB, pair)}
        <div class="kundli-kpi-grid">
          <div class="kundli-report-box"><h4>Ashtakoot Score</h4><p><strong>${ashtakoot.total}/${ashtakoot.max}</strong></p></div>
          <div class="kundli-report-box"><h4>Nadi</h4><p><strong>${mmEscape(ashtakoot.nadiA)} / ${mmEscape(ashtakoot.nadiB)}</strong></p></div>
          <div class="kundli-report-box"><h4>Gana</h4><p><strong>${mmEscape(ashtakoot.ganaA)} / ${mmEscape(ashtakoot.ganaB)}</strong></p></div>
        </div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Manglik Cancellation</h4>
            <p><strong>${mmEscape(cancellation.status)}</strong></p>
            <p>${mmEscape(cancellation.note)}</p>
          </div>
          <div class="kundli-report-box">
            <h4>Dasha Overlap</h4>
            <p><strong>${mmEscape(dashaOverlap.status)}</strong></p>
            <p>${mmEscape(dashaOverlap.note)}</p>
            <p><strong>Current Antar:</strong> ${mmEscape(profileA.currentDasha.lord)} / ${mmEscape(profileA.currentAntardasha.lord)} and ${mmEscape(profileB.currentDasha.lord)} / ${mmEscape(profileB.currentAntardasha.lord)}</p>
          </div>
        </div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Transit Trigger</h4>
            <p><strong>${mmEscape(transitTrigger.status)}</strong></p>
            <p>${mmEscape(transitTrigger.note)}</p>
          </div>
          <div class="kundli-report-box">
            <h4>Family Delay / Objection</h4>
            <p><strong>${mmEscape(familyDelay.status)}</strong></p>
            <p>${mmEscape(familyDelay.note)}</p>
          </div>
        </div>
        <div class="kundli-report-box">
          <h4>Marriage Notes</h4>
          <p>${mmEscape(data.notes || "Family expectation, timing concerns, aur remedies ke liye custom notes yahan add kiye ja sakte hain.")}</p>
        </div>
        <div class="kundli-report-box">
          <h4>Combined Details</h4>
          <p>Yeh index tumhare screenshot wale combined marriage report structure ko mirror karta hai, jisse preview aur printable PDF dono me familiar sequence mile.</p>
          <table class="kundli-table">
            <thead><tr><th>#</th><th>Section</th><th>Status</th></tr></thead>
            <tbody>${mmBuildOutlineRows(mmCombinedDetailItems())}</tbody>
          </table>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 1</p><h4>Compatibility Scoring</h4></div><span class="kundli-page-tag">Beta engine</span></div>
        <table class="kundli-table">
          <thead><tr><th>Factor</th><th>Score</th><th>Interpretation</th></tr></thead>
          <tbody>${mmScoreRows(pair.cards)}</tbody>
        </table>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 2</p><h4>Exact Ashtakoot Milan</h4></div><span class="kundli-page-tag">36 points</span></div>
        <table class="kundli-table">
          <thead><tr><th>Koot</th><th>Score</th><th>Reading</th></tr></thead>
          <tbody>${mmScoreRows(ashtakoot.cards)}</tbody>
        </table>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Deep Rule Notes</h4>
            ${mmBuildBulletList([
              `Bhakoot score ${ashtakoot.cards.find(item => item.title === "Bhakoot").score}/7 moon-sign distance par based hai.`,
              `Nadi ${ashtakoot.nadiA} vs ${ashtakoot.nadiB} lineage-energy pattern batata hai.`,
              `Gana ${ashtakoot.ganaA} vs ${ashtakoot.ganaB} temperament aur behaviour tone dikhata hai.`,
              `Yoni ${ashtakoot.yoniA} vs ${ashtakoot.yoniB} attraction-instinct level ko represent karta hai.`
            ])}
          </div>
          <div class="kundli-report-box">
            <h4>Marriage Matching Verdict</h4>
            <p><strong>${ashtakoot.total}/36</strong> traditional matching score ke saath <strong>${pair.percentage}%</strong> modern blended compatibility read ki gayi hai.</p>
            <p>${ashtakoot.total >= 26 ? "Traditional milan side kaafi supportive dikh rahi hai." : ashtakoot.total >= 18 ? "Match workable hai, but weak koots ko practical samajh ke saath dekhna hoga." : "Traditional koot side me caution zones zyada hain, isliye remedies aur deeper counseling zaroori hogi."}</p>
          </div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 3</p><h4>Shadbala & Nav-Pancham Snapshot</h4></div><span class="kundli-page-tag">Strength map</span></div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Nav-Pancham Reading</h4>
            <p><strong>Status:</strong> ${mmEscape(navPancham.status)}</p>
            <p><strong>Moon Distance:</strong> ${mmEscape(String(navPancham.moonDistance))}</p>
            <p><strong>Navamsha Distance:</strong> ${mmEscape(navPancham.navDistance === null ? "-" : String(navPancham.navDistance))}</p>
            <p>${mmEscape(navPancham.note)}</p>
          </div>
          <div class="kundli-report-box">
            <h4>Reading Note</h4>
            ${mmBuildBulletList([
              "Ye strength snapshot quick compatibility reading ke liye diya gaya hai.",
              "Nav-Pancham read ko Ashtakoot, Manglik aur Dasha overlap ke saath combine karke final judgement dijiye.",
              "Coordinates available hon to house-based strength aur refine ho jati hai."
            ])}
          </div>
        </div>
        <div class="kundli-report-grid">
          <div>
            <h4>${mmEscape(aName)} Shadbala</h4>
            <table class="kundli-table">
              <thead><tr><th>Graha</th><th>Dignity</th><th>Kendra</th><th>Motion</th><th>Total</th></tr></thead>
              <tbody>${mmStrengthTableRows(shadbalaA)}</tbody>
            </table>
          </div>
          <div>
            <h4>${mmEscape(bName)} Shadbala</h4>
            <table class="kundli-table">
              <thead><tr><th>Graha</th><th>Dignity</th><th>Kendra</th><th>Motion</th><th>Total</th></tr></thead>
              <tbody>${mmStrengthTableRows(shadbalaB)}</tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 4</p><h4>Aspects & Pair Dynamics</h4></div><span class="kundli-page-tag">Pair dynamics</span></div>
        <table class="kundli-table">
          <thead><tr><th>Pair</th><th>Angle</th><th>Aspect</th><th>Reading</th></tr></thead>
          <tbody>${mmAspectTableRows(pairAspects)}</tbody>
        </table>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Aspect Reading Use</h4>
            ${mmBuildBulletList([
              "Moon-Moon aspect emotional rhythm ko show karta hai.",
              "Venus-Mars axis attraction aur chemistry ka major cue deta hai.",
              "Jupiter-Moon support se wisdom, care aur marriage stability tone improve hota hai."
            ])}
          </div>
          <div class="kundli-report-box">
            <h4>Combined Note</h4>
            <p>${mmEscape(navPancham.status)} ke saath aspect table ko combine karke pair dynamics read karna best rahega. Strong trine/sextile support natural flow deta hai, jabki square/opposition adjustment demand karta hai.</p>
          </div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 5</p><h4>7th House & Marriage Reading</h4></div><span class="kundli-page-tag">Consultation ready</span></div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Partner A Marriage Notes</h4>
            ${mmBuildBulletList([
              `Moon sign ${profileA.moonRashi.sign} aur Nakshatra ${profileA.moonNakshatra.name} emotional style dikhate hain.`,
              profileA.lagna ? `Lagna ${profileA.lagna.sign} se partnership response ko further refine kiya ja sakta hai.` : "Coordinates add karne par Lagna-based matching aur strong ho jayegi.",
              profileA.manglik ? "Mangal emphasis present hai; partner-side balance aur remedies discuss kijiye." : "Mangal side relatively calm hai."
            ])}
          </div>
          <div class="kundli-report-box">
            <h4>Partner B Marriage Notes</h4>
            ${mmBuildBulletList([
              `Moon sign ${profileB.moonRashi.sign} aur Nakshatra ${profileB.moonNakshatra.name} bonding tone ko influence karte hain.`,
              profileB.lagna ? `Lagna ${profileB.lagna.sign} se married life adjustment aur behavior pattern dekhiye.` : "Coordinates add karne se bhava reading aur clear hogi.",
              profileB.manglik ? "Mangal placement ko remedy aur maturity ke saath read kijiye." : "Mangal mismatch pressure comparatively kam hai."
            ])}
          </div>
        </div>
        <div class="kundli-report-grid">
          ${seventhHouseCards.map(item => `
            <div class="kundli-report-box">
              <h4>${mmEscape(item.title)}</h4>
              <p>${mmEscape(item.note)}</p>
            </div>
          `).join("")}
        </div>
        <div class="kundli-report-grid">
          ${interpretationCards.map(item => `
            <div class="kundli-report-box">
              <h4>${mmEscape(item.title)}</h4>
              <p>${mmEscape(item.note)}</p>
            </div>
          `).join("")}
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 6</p><h4>Navamsha Marriage Analysis</h4></div><span class="kundli-page-tag">D9 snapshot</span></div>
        <table class="kundli-table">
          <thead><tr><th>Graha</th><th>${mmEscape(aName)} D9</th><th>${mmEscape(bName)} D9</th></tr></thead>
          <tbody>${mmNavamshaRows(profileA, profileB)}</tbody>
        </table>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>D9 Reading Use</h4>
            ${mmBuildBulletList([
              "Navamsha me Shukra aur Guru ki signs married-life maturity ka extra clue deti hain.",
              "D1 supportive ho aur D9 weak ho to relationship ko maintenance zyada chahiye hota hai.",
              "D9 alignment strong ho to after-marriage stability improve hoti dikhti hai."
            ])}
          </div>
          <div class="kundli-report-box">
            <h4>Pair Navamsha Note</h4>
            <p>${mmEscape(aName)} aur ${mmEscape(bName)} ke D9 signs ko Venus, Moon aur 7th-house notes ke saath combined padhna best rahega.</p>
          </div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 7</p><h4>Partner-wise Graha Sthiti</h4></div><span class="kundli-page-tag">Detailed table</span></div>
        <div class="kundli-report-grid">
          <div>
            <h4>${mmEscape(aName)} Graha Table</h4>
            <table class="kundli-table">
              <thead><tr><th>Graha</th><th>Rashi</th><th>Degree</th><th>Nakshatra</th><th>Motion</th></tr></thead>
              <tbody>${mmPlanetRows(profileA.planets)}</tbody>
            </table>
          </div>
          <div>
            <h4>${mmEscape(bName)} Graha Table</h4>
            <table class="kundli-table">
              <thead><tr><th>Graha</th><th>Rashi</th><th>Degree</th><th>Nakshatra</th><th>Motion</th></tr></thead>
              <tbody>${mmPlanetRows(profileB.planets)}</tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 8</p><h4>Marriage Timing & Remedies</h4></div><span class="kundli-page-tag">Practical guidance</span></div>
        <div class="kundli-kpi-grid">
          ${marriageYears.slice(0, 3).map(item => `
            <div class="kundli-report-box">
              <h4>${mmEscape(item.year)}</h4>
              <p><strong>${mmEscape(item.strength)}</strong></p>
              <p>${mmEscape(item.note)}</p>
            </div>
          `).join("")}
        </div>
        <div class="kundli-report-grid">
          ${timingAndRemedies.sharedSupport.map(item => `
            <div class="kundli-report-box">
              <h4>${mmEscape(item.title)}</h4>
              <p>${mmEscape(item.note)}</p>
            </div>
          `).join("")}
        </div>
        <div class="kundli-report-grid">
          ${timingAndRemedies.remedyCards.map(item => `
            <div class="kundli-report-box">
              <h4>${mmEscape(item.title)}</h4>
              <p>${mmEscape(item.note)}</p>
            </div>
          `).join("")}
        </div>
        <div class="kundli-report-grid">
          ${classicalRemedies.map(item => `
            <div class="kundli-report-box">
              <h4>${mmEscape(item.title)}</h4>
              <p><strong>Priority:</strong> ${mmEscape(item.priority)}</p>
              <p>${mmEscape(item.note)}</p>
            </div>
          `).join("")}
        </div>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 9</p><h4>Marriage Year Prediction</h4></div><span class="kundli-page-tag">5 year window</span></div>
        <table class="kundli-table">
          <thead><tr><th>Year</th><th>Strength</th><th>Prediction Note</th></tr></thead>
          <tbody>${marriageYears.map(item => `
            <tr>
              <td>${mmEscape(item.year)}</td>
              <td>${mmEscape(item.strength)}</td>
              <td>${mmEscape(item.note)}</td>
            </tr>
          `).join("")}</tbody>
        </table>
      </section>

      <section class="kundli-page">
        <div class="kundli-page-header"><div><p class="topbar-kicker">Section 10</p><h4>Marriage Recommendation</h4></div><span class="kundli-page-tag">${mmEscape(pair.verdict)}</span></div>
        <div class="kundli-report-grid">
          <div class="kundli-report-box">
            <h4>Overall Verdict</h4>
            <p><strong>${mmEscape(pair.verdict)}</strong></p>
            <p>${pair.percentage >= 78 ? "Chart matching me natural support aur marriage readiness ka signal achcha hai." : pair.percentage >= 60 ? "Match workable hai, lekin kuch practical aur emotional areas ko consciously handle karna hoga." : "Matching ko family expectations, maturity, timing aur remedies ke saath hi finalise karna better hoga."}</p>
          </div>
          <div class="kundli-report-box">
            <h4>Operator Guidance</h4>
            ${mmBuildBulletList([
              "Final decision se pehle real-life compatibility aur family background zaroor cross-check kijiye.",
              "Manglik mismatch ho to remedy + maturity + timing ko saath padhiye.",
              "Antardasha overlap aur live transit trigger ko final timing me use kijiye.",
              "Coordinates available hon to houses aur 7th-bhava analysis aur refine kiya ja sakta hai."
            ])}
          </div>
        </div>
      </section>
      <div class="kundli-print-note">Print / Save PDF dabane par yahi matching preview printable marriage report me open hoga.</div>
    </div>
  `;
  latestMatchMakingPayload.reportHtml = html;
  return html;
}

function generateMatchMakingReport(){
  const preview = document.getElementById("matchMakingPreview");
  try{
    if(preview) preview.innerHTML = buildMatchMakingPreview(getMatchMakingFormData());
  }catch(error){
    console.error("Unable to generate match making preview", error);
    if(preview){
      preview.innerHTML = `
        <div class="kundli-report">
          <section class="kundli-page">
            <div class="kundli-report-warning">
              <strong>Preview error</strong>
              <span>Match making preview generate nahi ho pa raha. Inputs check kijiye aur page ko refresh karke dubara try kijiye.</span>
              <span>${mmEscape(error?.message || "Unknown error")}</span>
            </div>
          </section>
        </div>
      `;
    }
  }
}

async function fetchMatchCoordinates(prefix){
  const place = document.getElementById(`match${prefix}Place`)?.value.trim();
  const country = document.getElementById(`match${prefix}Country`)?.value.trim();
  if(!place) return;
  const query = [place, country].filter(Boolean).join(", ");
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`;

  try{
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if(!response.ok) throw new Error(`HTTP ${response.status}`);
    const results = await response.json();
    if(!Array.isArray(results) || !results.length) throw new Error("No location match found");
    document.getElementById(`match${prefix}Latitude`).value = Number(results[0].lat).toFixed(6);
    document.getElementById(`match${prefix}Longitude`).value = Number(results[0].lon).toFixed(6);
    generateMatchMakingReport();
  }catch(error){
    console.error("Unable to fetch match coordinates", error);
  }
}

function saveMatchMakingDraft(){
  localStorage.setItem(MATCH_DRAFT_KEY, JSON.stringify(getMatchMakingFormData()));
  generateMatchMakingReport();
}

function loadSavedMatchMakingDraft(){
  const raw = localStorage.getItem(MATCH_DRAFT_KEY);
  if(!raw) return;
  try{
    setMatchMakingFormData(JSON.parse(raw));
    generateMatchMakingReport();
  }catch(error){
    console.error("Unable to load match making draft", error);
  }
}

function printMatchMakingReport(){
  const preview = document.getElementById("matchMakingPreview");
  if(!preview || !preview.innerHTML.trim()) generateMatchMakingReport();
  const reportTitle = `Bharat Patni Match Report - ${getMatchMakingFormData().partnerA.name || "Partner A"} & ${getMatchMakingFormData().partnerB.name || "Partner B"}`;
  const html = `
    <html>
      <head>
        <title>${mmEscape(reportTitle)}</title>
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
        </style>
      </head>
      <body>${document.getElementById("matchMakingPreview").innerHTML}</body>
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

async function saveMatchMakingReportToFirestore(){
  if(!latestMatchMakingPayload || !latestMatchMakingPayload.reportHtml){
    generateMatchMakingReport();
  }
  if(!latestMatchMakingPayload || !latestMatchMakingPayload.reportHtml || typeof db === "undefined") return;

  const payload = {
    ...latestMatchMakingPayload,
    linkedClientName: latestMatchMakingPayload.data?.linkedClientName || "",
    reportId: "",
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  };

  try{
    const docRef = db.collection("matchMakingReports").doc();
    payload.reportId = docRef.id;
    await docRef.set(payload);
    await attachMatchReportToClient(payload);
    latestMatchMakingPayload.id = docRef.id;
    alert("Match making report records me save ho gayi.");
    loadMatchMakingHistory();
  }catch(error){
    console.error("Unable to save match making report", error);
    alert("Report save nahi ho payi. Console me error check kijiye.");
  }
}

async function shareMatchMakingWhatsApp(){
  if(!latestMatchMakingPayload || !latestMatchMakingPayload.whatsappSummary){
    generateMatchMakingReport();
  }
  if(!latestMatchMakingPayload?.whatsappSummary) return;

  const text = latestMatchMakingPayload.whatsappSummary;
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(text);
    }
  }catch(error){
    console.warn("Clipboard write skipped", error);
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
}

async function attachMatchReportToClient(payload){
  const linkedName = payload.linkedClientName || "";
  if(!linkedName || typeof db === "undefined") return;
  try{
    const snapshot = await db.collection("clients").where("fullName", "==", linkedName).limit(1).get();
    if(snapshot.empty) return;
    const clientDoc = snapshot.docs[0];
    await db.collection("clients").doc(clientDoc.id).update({
      matchReports: firebase.firestore.FieldValue.arrayUnion({
        reportId: payload.reportId,
        partnerA: payload.data?.partnerA?.name || "",
        partnerB: payload.data?.partnerB?.name || "",
        verdict: payload.summary?.verdict || "",
        savedAt: new Date().toISOString()
      })
    });
  }catch(error){
    console.error("Unable to attach match report to client", error);
  }
}

function formatMatchHistoryDate(value){
  if(!value) return "Pending timestamp";
  if(typeof value.toDate === "function") return value.toDate().toLocaleString("en-GB");
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Pending timestamp" : date.toLocaleString("en-GB");
}

function renderMatchMakingHistory(items){
  matchMakingHistoryItems = items;
  const container = document.getElementById("matchMakingHistory");
  if(!container) return;
  if(!items.length){
    container.innerHTML = `<div class="kundli-report-box"><h4>No saved reports</h4><p>Save to Records karne ke baad yahan recent reports dikhenge.</p></div>`;
    return;
  }

  container.innerHTML = items.map(item => `
    <div class="kundli-report-box history-item">
      <h4>${mmEscape(item.data?.partnerA?.name || "Partner A")} & ${mmEscape(item.data?.partnerB?.name || "Partner B")}</h4>
      <p><strong>Verdict:</strong> ${mmEscape(item.summary?.verdict || "-")}</p>
      <p><strong>Compatibility:</strong> ${mmEscape(String(item.summary?.compatibility || "-"))}%</p>
      <p><strong>Client:</strong> ${mmEscape(item.linkedClientName || item.data?.linkedClientName || "-")}</p>
      <p><strong>Saved:</strong> ${mmEscape(formatMatchHistoryDate(item.createdAt))}</p>
      <div class="history-actions">
        <button type="button" onclick="openSavedMatchMakingReport('${item.id}')">Open Report</button>
        <button type="button" onclick="loadSavedMatchMakingDraftFromDb('${item.id}')">Load In Form</button>
        <button type="button" onclick="duplicateSavedMatchMakingReport('${item.id}')">Duplicate</button>
        <button type="button" onclick="deleteSavedMatchMakingReport('${item.id}')">Delete</button>
      </div>
    </div>
  `).join("");
}

function filterMatchMakingHistory(){
  const searchText = (document.getElementById("matchHistorySearch")?.value || "").trim().toLowerCase();
  const verdict = document.getElementById("matchHistoryVerdict")?.value || "";
  const filtered = matchMakingHistoryItems.filter(item => {
    const haystack = [
      item.data?.partnerA?.name || "",
      item.data?.partnerB?.name || "",
      item.linkedClientName || item.data?.linkedClientName || ""
    ].join(" ").toLowerCase();
    const searchOk = !searchText || haystack.includes(searchText);
    const verdictOk = !verdict || (item.summary?.verdict === verdict);
    return searchOk && verdictOk;
  });
  const container = document.getElementById("matchMakingHistory");
  if(container && !filtered.length){
    container.innerHTML = `<div class="kundli-report-box"><h4>No matching reports</h4><p>Search ya verdict filter ke hisaab se koi report nahi mili.</p></div>`;
    return;
  }
  const currentItems = matchMakingHistoryItems;
  matchMakingHistoryItems = filtered;
  renderMatchMakingHistory(filtered);
  matchMakingHistoryItems = currentItems;
}

async function loadMatchMakingHistory(){
  const container = document.getElementById("matchMakingHistory");
  if(container) container.innerHTML = "Loading saved reports...";
  if(typeof db === "undefined") return;
  try{
    const snapshot = await db.collection("matchMakingReports").orderBy("createdAt", "desc").limit(20).get();
    const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    renderMatchMakingHistory(items);
  }catch(error){
    console.error("Unable to load match making history", error);
    if(container) container.innerHTML = `<div class="kundli-report-box"><h4>History unavailable</h4><p>Saved report list abhi load nahi ho pa rahi.</p></div>`;
  }
}

async function openSavedMatchMakingReport(id){
  if(typeof db === "undefined") return;
  try{
    const doc = await db.collection("matchMakingReports").doc(id).get();
    if(!doc.exists) return;
    const data = doc.data();
    latestMatchMakingPayload = { id: doc.id, ...data };
    const preview = document.getElementById("matchMakingPreview");
    if(preview && data.reportHtml) preview.innerHTML = data.reportHtml;
    showSection("match-making");
  }catch(error){
    console.error("Unable to open saved match making report", error);
  }
}

async function loadSavedMatchMakingDraftFromDb(id){
  if(typeof db === "undefined") return;
  try{
    const doc = await db.collection("matchMakingReports").doc(id).get();
    if(!doc.exists) return;
    const data = doc.data();
    setMatchMakingFormData(data.data || {});
    generateMatchMakingReport();
    showSection("match-making");
  }catch(error){
    console.error("Unable to load saved match making draft from db", error);
  }
}

async function updateCurrentMatchMakingRecord(){
  if(!latestMatchMakingPayload?.id || typeof db === "undefined"){
    alert("Pehle saved report open karo ya Save to Records se report save karo.");
    return;
  }
  generateMatchMakingReport();
  const payload = {
    ...latestMatchMakingPayload,
    linkedClientName: latestMatchMakingPayload.data?.linkedClientName || "",
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  };
  try{
    await db.collection("matchMakingReports").doc(latestMatchMakingPayload.id).set(payload, { merge: true });
    await attachMatchReportToClient({ ...payload, reportId: latestMatchMakingPayload.id });
    alert("Current report update ho gayi.");
    loadMatchMakingHistory();
  }catch(error){
    console.error("Unable to update current match making record", error);
    alert("Current record update nahi ho payi.");
  }
}

async function duplicateCurrentMatchMakingRecord(){
  if(!latestMatchMakingPayload?.reportHtml){
    generateMatchMakingReport();
  }
  latestMatchMakingPayload.id = null;
  await saveMatchMakingReportToFirestore();
}

async function duplicateSavedMatchMakingReport(id){
  if(typeof db === "undefined") return;
  try{
    const doc = await db.collection("matchMakingReports").doc(id).get();
    if(!doc.exists) return;
    const data = doc.data();
    latestMatchMakingPayload = { ...data, id: null };
    await saveMatchMakingReportToFirestore();
  }catch(error){
    console.error("Unable to duplicate saved match making report", error);
  }
}

async function deleteSavedMatchMakingReport(id){
  if(typeof db === "undefined") return;
  const confirmed = window.confirm("Is saved match making report ko delete karna hai?");
  if(!confirmed) return;
  try{
    await db.collection("matchMakingReports").doc(id).delete();
    if(latestMatchMakingPayload?.id === id) latestMatchMakingPayload = null;
    loadMatchMakingHistory();
  }catch(error){
    console.error("Unable to delete saved match making report", error);
  }
}

async function loadMatchClientOptions(){
  const list = document.getElementById("matchClientOptions");
  if(!list || typeof db === "undefined") return;
  try{
    const clients = await getAllClientsCached();
    const names = [];
    clients.forEach(client => {
      const value = client?.fullName;
      if(value) names.push(value);
    });
    list.innerHTML = names.sort().map(name => `<option value="${mmEscape(name)}"></option>`).join("");
  }catch(error){
    console.error("Unable to load client options for match making", error);
  }
}

function loadMatchMakingModule(){
  loadSavedMatchMakingDraft();
  loadMatchMakingHistory();
  loadMatchClientOptions();
  const preview = document.getElementById("matchMakingPreview");
  if(preview && !preview.innerHTML.trim()) generateMatchMakingReport();
}

window.generateMatchMakingReport = generateMatchMakingReport;
window.fetchMatchCoordinates = fetchMatchCoordinates;
window.saveMatchMakingDraft = saveMatchMakingDraft;
window.loadSavedMatchMakingDraft = loadSavedMatchMakingDraft;
window.printMatchMakingReport = printMatchMakingReport;
window.loadMatchMakingModule = loadMatchMakingModule;
window.saveMatchMakingReportToFirestore = saveMatchMakingReportToFirestore;
window.updateCurrentMatchMakingRecord = updateCurrentMatchMakingRecord;
window.duplicateCurrentMatchMakingRecord = duplicateCurrentMatchMakingRecord;
window.shareMatchMakingWhatsApp = shareMatchMakingWhatsApp;
window.loadMatchMakingHistory = loadMatchMakingHistory;
window.openSavedMatchMakingReport = openSavedMatchMakingReport;
window.loadSavedMatchMakingDraftFromDb = loadSavedMatchMakingDraftFromDb;
window.duplicateSavedMatchMakingReport = duplicateSavedMatchMakingReport;
window.deleteSavedMatchMakingReport = deleteSavedMatchMakingReport;
window.filterMatchMakingHistory = filterMatchMakingHistory;

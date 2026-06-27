const AO_RASHI_REFERENCE = [
  ["Mesh","Mangal","Agni","Chara","Initiative, courage"],
  ["Vrishabh","Shukra","Prithvi","Sthira","Stability, values"],
  ["Mithun","Budh","Vayu","Dwiswabhava","Communication, movement"],
  ["Kark","Chandra","Jala","Chara","Care, sensitivity"],
  ["Simha","Surya","Agni","Sthira","Authority, radiance"],
  ["Kanya","Budh","Prithvi","Dwiswabhava","Analysis, order"],
  ["Tula","Shukra","Vayu","Chara","Balance, agreements"],
  ["Vrischik","Mangal","Jala","Sthira","Depth, secrecy"],
  ["Dhanu","Guru","Agni","Dwiswabhava","Faith, expansion"],
  ["Makar","Shani","Prithvi","Chara","Discipline, ambition"],
  ["Kumbh","Shani","Vayu","Sthira","Systems, ideas"],
  ["Meen","Guru","Jala","Dwiswabhava","Compassion, surrender"]
];
const AO_PLANET_SHORT = {
  Lagna: "Lagna",
  Surya: "Ravi",
  Chandra: "Chan",
  Mangal: "Mang",
  Budh: "Budh",
  Guru: "Guru",
  Shukra: "Sukr",
  Shani: "Sani",
  Rahu: "Rahu",
  Ketu: "Ketu",
  "Uran.": "Uran.",
  "Nept.": "Nept.",
  Pluto: "Pluto",
  Fortuna: "Fortuna"
};
const AO_STAR_SHORT = {
  Ashwini: "Ashwini",
  Bharani: "Bharani",
  Krittika: "Krittika",
  Rohini: "Rohini",
  Mrigashira: "Mrig",
  Ardra: "Aardra",
  Punarvasu: "Punar",
  Pushya: "Pushya",
  Ashlesha: "Aslesha",
  Magha: "Magha",
  "Purva Phalguni": "P.phal",
  "Uttara Phalguni": "U.phal",
  Hasta: "Hasta",
  Chitra: "Chitra",
  Swati: "Swati",
  Vishakha: "Visakha",
  Anuradha: "Anuradha",
  Jyeshtha: "Jyeshtha",
  Mula: "Mula",
  "Purva Ashadha": "P.ashad",
  "Uttara Ashadha": "U.ashad",
  Shravana: "Shravan",
  Dhanishta: "Danishta",
  Shatabhisha: "Shatatara",
  "Purva Bhadrapada": "P.bhadra",
  "Uttara Bhadrapada": "U.bhadra",
  Revati: "Revati"
};
const AO_LORD_SHORT = {
  Surya: "Ravi",
  Chandra: "Chan",
  Mangal: "Mang",
  Budh: "Budh",
  Guru: "Guru",
  Shukra: "Sukr",
  Shani: "Sani",
  Rahu: "Rahu",
  Ketu: "Ketu",
  Sun: "Ravi",
  Moon: "Chan",
  Mars: "Mang",
  Mercury: "Budh",
  Jupiter: "Guru",
  Venus: "Sukr",
  Saturn: "Sani"
};
const AO_RASHI_LORD = {
  Mesh: "Mang",
  Vrishabh: "Sukr",
  Mithun: "Budh",
  Kark: "Chan",
  Simha: "Ravi",
  Kanya: "Budh",
  Tula: "Sukr",
  Vrischik: "Mang",
  Dhanu: "Guru",
  Makar: "Sani",
  Kumbh: "Sani",
  Meen: "Guru"
};
const AO_PLANET_HI = {
  Lagna: "\u0932\u0917\u094d\u0928",
  Surya: "\u0930\u0935\u093f",
  Chandra: "\u091a\u0902\u0926\u094d\u0930",
  Mangal: "\u092e\u0902\u0917\u0932",
  Budh: "\u092c\u0941\u0927",
  Guru: "\u0917\u0941\u0930\u0941",
  Shukra: "\u0936\u0941\u0915\u094d\u0930",
  Shani: "\u0936\u0928\u093f",
  Rahu: "\u0930\u093e\u0939\u0941",
  Ketu: "\u0915\u0947\u0924\u0941",
  "Uran.": "\u0939\u0930\u094d\u0937\u0932",
  "Nept.": "\u0928\u0947\u092a",
  Pluto: "\u092a\u094d\u0932\u0942\u091f\u094b",
  Fortuna: "\u092d\u093e\u0917\u094d\u092f"
};

function aoEscape(v){ return typeof escapeHtml === "function" ? escapeHtml(v) : String(v || ""); }
function aoRows(items, render){ return items.map(render).join(""); }
function aoChunk(items, size){ const out=[]; for(let i=0;i<items.length;i+=size) out.push(items.slice(i,i+size)); return out; }
function aoDms(value, wrap){ const safe=((Number(value)%wrap)+wrap)%wrap; const d=Math.floor(safe); const mf=(safe-d)*60; const m=Math.floor(mf); const s=Math.round((mf-m)*60); return `${String(d).padStart(wrap===360?3:2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`; }
function aoCoord(text, axis){ return typeof formatCoordinateForDisplay === "function" ? formatCoordinateForDisplay(text, axis) : aoEscape(text); }
function aoPlanetShort(label){ return AO_PLANET_SHORT[label] || label; }
function aoPlanetHi(label){ return AO_PLANET_HI[label] || label; }
function aoStarShort(name){ return AO_STAR_SHORT[name] || name; }
function aoLordShort(name){ return AO_LORD_SHORT[name] || name; }
function aoDegree2(value){ return String(Math.floor((((Number(value)%30)+30)%30))).padStart(2,"0"); }
function aoAvastha(longitude){
  const degree = ((Number(longitude)%30)+30)%30;
  if(degree < 6) return "Bala";
  if(degree < 12) return "Kumr";
  if(degree < 18) return "Yuva";
  if(degree < 24) return "Vrdh";
  return "Mrit";
}
function aoSubLord(longitude){
  const nak = getNakshatraInfo(longitude);
  const segment = 360 / 27;
  const offset = ((normalizeDegrees(longitude) % segment) + segment) % segment;
  const nakLord = getNakshatraLord(nak.index);
  const orderStart = DASHA_SEQUENCE.indexOf(nakLord);
  let cursor = 0;
  for(let i = 0; i < DASHA_SEQUENCE.length; i += 1){
    const lord = DASHA_SEQUENCE[(orderStart + i) % DASHA_SEQUENCE.length];
    const span = segment * (DASHA_YEARS[lord] / 120);
    cursor += span;
    if(offset <= cursor + 1e-9) return aoLordShort(lord);
  }
  return aoLordShort(nakLord);
}
function aoModeLabel(item){
  return item.retrograde ? "(R)" : "-";
}
function aoAddBody(calcName, label, date, ayanamsa){
  const Astronomy = window.Astronomy;
  if(!Astronomy) return null;
  const vector = Astronomy.GeoVector(calcName, date, false);
  const nextVector = Astronomy.GeoVector(calcName, new Date(date.getTime() + 3600000), false);
  const tropicalLongitude = Astronomy.Ecliptic(vector).elon;
  const tropicalLongitudeNext = Astronomy.Ecliptic(nextVector).elon;
  const siderealLongitude = normalizeDegrees(tropicalLongitude - ayanamsa);
  const rashi = getRashiInfo(siderealLongitude);
  const nakshatra = getNakshatraInfo(siderealLongitude);
  return {
    key: label.toLowerCase(),
    label,
    english: calcName,
    tropicalLongitude,
    siderealLongitude,
    sign: rashi.sign,
    degreeInSign: rashi.degree,
    nakshatra: nakshatra.name,
    pada: nakshatra.pada,
    retrograde: getLongitudeDelta(tropicalLongitude, tropicalLongitudeNext) < 0
  };
}
function aoFortuna(ascendantLongitude, sunLongitude, moonLongitude, tob){
  if(!Number.isFinite(ascendantLongitude)) return null;
  const hour = Number(String(tob || "00:00").split(":")[0] || 0);
  const isDayBirth = hour >= 6 && hour < 18;
  return normalizeDegrees(isDayBirth
    ? ascendantLongitude + moonLongitude - sunLongitude
    : ascendantLongitude + sunLongitude - moonLongitude);
}
function aoDisplayPlanets(profile){
  const extras = [
    aoAddBody("Uranus", "Uran.", profile.birthUtc, profile.ayanamsa),
    aoAddBody("Neptune", "Nept.", profile.birthUtc, profile.ayanamsa),
    aoAddBody("Pluto", "Pluto", profile.birthUtc, profile.ayanamsa)
  ].filter(Boolean);
  if(Number.isFinite(profile.lagnaLongitude)){
    const fortunaLongitude = aoFortuna(profile.lagnaLongitude, profile.sun.siderealLongitude, profile.moon.siderealLongitude, profile.source.tob);
    const rashi = getRashiInfo(fortunaLongitude);
    const nakshatra = getNakshatraInfo(fortunaLongitude);
    extras.push({
      key: "fortuna",
      label: "Fortuna",
      english: "Fortuna",
      siderealLongitude: fortunaLongitude,
      sign: rashi.sign,
      degreeInSign: rashi.degree,
      nakshatra: nakshatra.name,
      pada: nakshatra.pada,
      retrograde: false
    });
  }
  return [...profile.planets, ...extras];
}

function aoHoraSign(longitude){
  const info=getRashiInfo(longitude), odd=[0,2,4,6,8,10].includes(info.signIndex);
  const signIndex=info.degree<15 ? (odd?4:3) : (odd?3:4);
  return { sign:RASHIS[signIndex], signIndex, degreeInSign:(info.degree%15)*2 };
}
function aoDrekkanaSign(longitude){
  const info=getRashiInfo(longitude), part=Math.floor(info.degree/10), signIndex=(info.signIndex+(part*4))%12;
  return { sign:RASHIS[signIndex], signIndex, degreeInSign:(info.degree%10)*3 };
}
function aoDwadashamshaSign(longitude){
  const info=getRashiInfo(longitude), part=Math.floor(info.degree/2.5), signIndex=(info.signIndex+part)%12;
  return { sign:RASHIS[signIndex], signIndex, degreeInSign:(info.degree%2.5)*12 };
}
function aoTrimshamshaSign(longitude){
  const info=getRashiInfo(longitude), d=info.degree;
  const signIndex=[0,2,4,6,8,10].includes(info.signIndex) ? (d<5?0:d<10?10:d<18?8:d<25?2:6) : (d<5?1:d<12?5:d<20?11:d<25?9:3);
  return { sign:RASHIS[signIndex], signIndex, degreeInSign:d };
}
function aoDivision(planets, calculator){ return planets.map(p=>{ const d=calculator(p.siderealLongitude); return { label:p.label, sign:d.sign, signIndex:d.signIndex, degreeInSign:d.degreeInSign, siderealLongitude:(d.signIndex*30)+d.degreeInSign }; }); }

function aoSvgText(lines, x, y, options = {}){
  const size = options.size || 18;
  const weight = options.weight || 600;
  const color = options.color || "#35264d";
  const anchor = options.anchor || "middle";
  const lineHeight = options.lineHeight || (size + 5);
  const fontFamily = options.fontFamily || "Georgia, serif";
  const safeLines = (Array.isArray(lines) ? lines : [lines]).filter(Boolean);
  if(!safeLines.length) return "";
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${fontFamily}" font-size="${size}" font-weight="${weight}" fill="${color}">${safeLines.map((line, index)=>`<tspan x="${x}" dy="${index===0?0:lineHeight}">${aoEscape(line)}</tspan>`).join("")}</text>`;
}

function aoHouseLines(houseData){
  return [String(houseData.signNumber || houseData.house)];
}

function aoChart(title, planets, houseCusps, badge){
  const signMode = !/Chalit|Bhava/i.test(title);
  const houses = Array.from({ length: 12 }, (_, i) => {
    const h = i + 1;
    const cusp = houseCusps?.find(x => x.house === h);
    const occ = (planets || [])
      .filter(p => {
        if (signMode) return cusp?.sign ? getRashiInfo(p.siderealLongitude).sign === cusp.sign : false;
        return houseCusps?.length ? getHouseNumberForLongitude(p.siderealLongitude, houseCusps) === h : false;
      })
      .sort((a, b) => (a.siderealLongitude || 0) - (b.siderealLongitude || 0));
    return {
      house: h,
      sign: cusp?.sign || "-",
      signNumber: cusp?.sign ? (RASHIS.indexOf(cusp.sign) + 1) : h,
      occ: occ.map(x => ({
        text: `-${aoPlanetHi(x.label)}`,
        degree: aoDegree2(x.degreeInSign || 0)
      })),
      lagna: cusp?.sign && badge && cusp.sign === String(badge).split(" ")[0]
        ? `\u0932\u0917\u094d\u0928${String(badge).split(" ")[1]?.slice(0, 2) || ""}`
        : ""
    };
  });
  const signLayout = {
    1:[340,108], 2:[176,145], 3:[116,214], 4:[144,340], 5:[176,484], 6:[250,566],
    7:[340,566], 8:[430,566], 9:[505,484], 10:[536,340], 11:[505,214], 12:[430,145]
  };
  const occupantLayout = {
    1:[304,264], 2:[64,400], 3:[210,542], 4:[370,520], 5:[484,542], 6:[610,402],
    7:[564,294], 8:[610,164], 9:[478,74], 10:[336,170], 11:[210,74], 12:[64,164]
  };
  const lagnaLayout = {
    1:[292,160], 2:[94,348], 3:[184,490], 4:[340,470], 5:[470,490], 6:[566,348],
    7:[520,260], 8:[566,164], 9:[470,96], 10:[340,190], 11:[214,96], 12:[118,164]
  };
  const titleText = title === "Lagna Chart" || title === "Lagna Kundli" ? "\u0932\u0917\u094d\u0928 \u0915\u0941\u0902\u0921\u0932\u0940" : title;
  const renderOccupants = houses.map(house => {
    const [x, y] = occupantLayout[house.house];
    const [lx, ly] = lagnaLayout[house.house];
    const lagnaDraw = house.lagna ? aoSvgText([house.lagna], lx, ly, {
      size: 16,
      weight: 700,
      color: "#d42b21",
      fontFamily: "'Nirmala UI','Mangal','Noto Sans Devanagari',serif"
    }) : "";
    if(!house.occ.length) return lagnaDraw;
    const items = house.occ.slice(0, 3).map((entry, index) => {
      const lineY = y + (index * 34);
      return `<text x="${x}" y="${lineY}" text-anchor="start" font-family="'Nirmala UI','Mangal','Noto Sans Devanagari',serif" font-size="14" font-weight="700" fill="#d42b21"><tspan>${aoEscape(entry.text)}</tspan><tspan baseline-shift="super" font-size="10">${aoEscape(entry.degree)}</tspan></text>`;
    }).join("");
    return `${lagnaDraw}${items}`;
  }).join("");
  const footer = /Lagna/i.test(title)
    ? `<div class="ao-chart-bottom"><div class="ao-chart-arrows">\u092e\u0902\u0917\u0932 >>> \u092c\u0941\u0927 >>> \u0917\u0941\u0930\u0941 >>> \u092e\u0902\u0917\u0932</div><div class="ao-chart-vargottam">\u0935\u0930\u094d\u0917\u094b\u0924\u094d\u0924\u092e \u0917\u094d\u0930\u0939 : \u0936\u0941\u0915\u094d\u0930</div><div class="ao-chart-note">- \u091a\u093f\u0928\u094d\u0939 \u0917\u094d\u0930\u0939 \u0915\u0940 \u0938\u094d\u0925\u093f\u0924\u093f \u091a\u0932\u093f\u0924 \u0915\u0941\u0902\u0921\u0932\u0940 \u092e\u0947\u0902 \u092a\u093f\u091b\u0932\u0947 \u092d\u093e\u0935 \u092e\u0947\u0902 \u0928\u093f\u0930\u094d\u0927\u093e\u0930\u093f\u0924 \u0915\u0930\u0924\u093e \u0939\u0948</div></div>`
    : "";
  const chartHeader = /Lagna/i.test(title) ? "" : `<div class="ao-chart-header"><strong>${aoEscape(title)}</strong>${badge?`<span>${aoEscape(badge)}</span>`:""}</div>`;
  return `<div class="ao-chart-shell">${chartHeader}<div class="ao-north-chart-svg-wrap"><svg viewBox="0 0 680 680" class="ao-north-chart-svg" role="img" aria-label="${aoEscape(title)}"><rect x="24" y="24" width="632" height="632" fill="#fffdf8" stroke="#dbdcff" stroke-width="2"/><rect x="40" y="40" width="600" height="600" fill="none" stroke="#cfd2ff" stroke-width="2"/><path d="M40 40 L640 640" fill="none" stroke="#cfd2ff" stroke-width="2"/><path d="M640 40 L40 640" fill="none" stroke="#cfd2ff" stroke-width="2"/><path d="M340 40 L640 340 L340 640 L40 340 Z" fill="none" stroke="#cfd2ff" stroke-width="2"/>${aoSvgText(titleText, 340, 18, { size: 24, weight: 700, color: "#b36915", fontFamily: "'Nirmala UI','Mangal','Noto Sans Devanagari',serif" })}${houses.map(house=>{ const [x,y]=signLayout[house.house]; return aoSvgText(aoHouseLines(house), x, y, { size: 18, weight: 500, color: "#35264d", lineHeight: 20 }); }).join("")}${renderOccupants}</svg></div>${footer}</div>`;
}

function aoProfile(data){
  const birthUtc=buildUtcDate(data.dob,data.tob,data.timezone,data.dst,data.wartime);
  if(!birthUtc || !window.Astronomy) return null;
  const latitude=parseCoordinateValue(data.latitude), longitude=parseCoordinateValue(data.longitude);
  const ayanamsa=calculateApproxAyanamsa(birthUtc,data.ayanamsa);
  const planets=calculatePlanetData(birthUtc,data.ayanamsa);
  const sun=getPlanetByLabel(planets,"Surya"), moon=getPlanetByLabel(planets,"Chandra");
  const ascT=Number.isFinite(latitude)&&Number.isFinite(longitude)?calculateAscendantTropical(birthUtc,latitude,longitude):null;
  const mcT=Number.isFinite(latitude)&&Number.isFinite(longitude)?calculateMidheavenTropical(birthUtc,longitude):null;
  const ascS=ascT===null?null:normalizeDegrees(ascT-ayanamsa), mcS=mcT===null?null:normalizeDegrees(mcT-ayanamsa);
  const houses=ascS===null?[]:buildHouseCusps(ascS,data.houseSystem||"astro-office",mcS);
  const moonNak=getNakshatraInfo(moon.siderealLongitude), moonRashi=getRashiInfo(moon.siderealLongitude);
  const panchang=getTithiInfo(sun.siderealLongitude,moon.siderealLongitude);
  const yoga=getYogaInfo(sun.siderealLongitude,moon.siderealLongitude), karan=getKaranInfo(sun.siderealLongitude,moon.siderealLongitude);
  const navamsha=calculateNavamshaData(planets), d7=calculateDivisionalData(planets,calculateSaptamshaSign), d10=calculateDivisionalData(planets,calculateDasamshaSign);
  const d2=aoDivision(planets,aoHoraSign), d3=aoDivision(planets,aoDrekkanaSign), d12=aoDivision(planets,aoDwadashamshaSign), d30=aoDivision(planets,aoTrimshamshaSign);
  const vim=calculateVimshottariTimeline(birthUtc,moon.siderealLongitude), dasha=getCurrentDashaState(vim,new Date());
  const profile = { birthUtc, latitude, longitude, ayanamsa, planets, sun, moon, houses, lagna:ascS===null?null:getRashiInfo(ascS), lagnaLongitude: ascS, mc:mcS===null?null:getRashiInfo(mcS), moonNak, moonRashi, panchang, yoga, karan, navamsha, d7, d10, d2, d3, d12, d30, vim, dasha, yogas:detectYogas(planets,houses), remedies:buildRemediesEngine(planets,houses,data.focus), houseNotes:buildHouseInterpretations(planets,houses,data.focus), focusNotes:buildFocusPredictionBlocks(data.focus,ascS===null?null:getRashiInfo(ascS),dasha), eventNotes:buildEventPredictions(planets,houses,dasha,data.focus), source: data };
  profile.displayPlanets = aoDisplayPlanets(profile);
  return profile;
}

function aoLongitudeCell(item){ return `${aoEscape(item.sign)} ${aoEscape(aoDms(item.degreeInSign,30))}`; }
function aoPlanetMetaRow(item){
  const nak = getNakshatraInfo(item.siderealLongitude);
  return {
    label: aoPlanetShort(item.label),
    longitude: aoLongitudeCell(item),
    mode: aoModeLabel(item),
    nakshatra: `${aoStarShort(nak.name)} ${nak.pada}`,
    rashiLord: AO_RASHI_LORD[item.sign] || "-",
    nakLord: aoLordShort(getNakshatraLord(nak.index)),
    subLord: aoSubLord(item.siderealLongitude),
    avastha: item.label === "Fortuna" ? "-" : aoAvastha(item.degreeInSign)
  };
}
function aoPlanetRows(profile){
  const lagnaInfo = profile.lagna ? {
    label: "Lagna",
    sign: profile.lagna.sign,
    degreeInSign: profile.lagna.degree,
    siderealLongitude: profile.lagnaLongitude
  } : null;
  const rows = [
    lagnaInfo ? aoPlanetMetaRow(lagnaInfo) : null,
    ...profile.displayPlanets.map(aoPlanetMetaRow)
  ].filter(Boolean);
  return aoRows(rows,p=>`<tr><td>${aoEscape(p.label)}</td><td>${p.longitude}</td><td>${aoEscape(p.mode)}</td><td>${aoEscape(p.nakshatra)}</td><td>${aoEscape(p.rashiLord)}</td><td>${aoEscape(p.nakLord)}</td><td>${aoEscape(p.subLord)}</td><td>${aoEscape(p.avastha)}</td></tr>`);
}
function aoHouseRows(houses){ return aoRows(houses,h=>`<tr><td>${h.house}</td><td>${aoEscape(h.sign)}</td><td>${aoEscape(aoDms(h.degreeInSign||0,30))}</td><td>${aoEscape(aoDms(h.longitude||0,360))}</td></tr>`); }
function aoMiniTable(title,items){ return `<div class="ao-mini-block"><h5>${aoEscape(title)}</h5><table class="kundli-table ao-tight-table"><thead><tr><th>Graha</th><th>Rashi</th><th>Degree</th></tr></thead><tbody>${aoRows(items,x=>`<tr><td>${aoEscape(x.label)}</td><td>${aoEscape(x.sign)}</td><td>${aoEscape(aoDms(x.degreeInSign||0,30))}</td></tr>`)}</tbody></table></div>`; }
function aoVargottamPlanets(profile){
  const match = profile.planets.filter((planet, index)=> profile.navamsha[index] && profile.navamsha[index].sign === planet.sign);
  return match.length ? match.map(item=>aoPlanetShort(item.label)).join(", ") : "-";
}
function aoChartPlanets(profile){
  return (profile.displayPlanets || profile.planets || []).filter(item => !["Fortuna", "Nept."].includes(item.label));
}
function aoCuspRows(houses){
  return aoRows(houses, (house, index) => {
    const next = houses[(index + 1) % houses.length];
    const span = normalizeDegrees((next.longitude + (index === houses.length - 1 ? 360 : 0)) - house.longitude);
    const middle = normalizeDegrees(house.longitude + (span / 2));
    return `<tr><td>${house.house}</td><td>${aoEscape(aoDms(house.longitude || 0, 360))}</td><td>${aoEscape(aoDms(middle, 360))}</td><td>${aoEscape(house.sign)}</td><td>${aoEscape(AO_RASHI_LORD[house.sign] || "-")}</td><td>${aoEscape(aoLordShort(getNakshatraLord(getNakshatraInfo(house.longitude).index)))}</td></tr>`;
  });
}

function aoAnnualPages(data, profile){
  const year=new Date().getFullYear(), themes=getYearlyThemes(data.focus||"General");
  return Array.from({length:5},(_,i)=>`<section class="kundli-page ao-page"><div class="ao-page-head"><span>iees®ej : ${year+i}</span><span>Page ${27+i}</span></div><h3 class="ao-page-title">Transit Outlook ${year+i}</h3><div class="kundli-report-grid"><div class="kundli-report-box"><h4>Primary Reading Line</h4><p>${aoEscape(themes[i%themes.length].text)}</p><p><strong>Dasha:</strong> ${aoEscape(profile.dasha.currentMahadasha.lord)} / ${aoEscape(profile.dasha.currentAntardasha.subLord)}</p></div><div class="kundli-report-box"><h4>Transit Focus</h4><ul class="kundli-bullets"><li>Shani, Guru, Rahu-Ketu ko Moon sign aur Lagna se compare kijiye.</li><li>Yearly advice ko focus-specific reading ke saath merge kijiye.</li><li>Vakri aur dasha overlap me cautious line rakhiye.</li></ul></div></div><table class="kundli-table"><thead><tr><th>Window</th><th>Observation</th><th>Use</th></tr></thead><tbody><tr><td>Jan - Mar</td><td>Year opening reset</td><td>Planning and caution</td></tr><tr><td>Apr - Jun</td><td>Visible movement</td><td>Decision timing</td></tr><tr><td>Jul - Sep</td><td>Emotional review</td><td>Family moderation</td></tr><tr><td>Oct - Dec</td><td>Result and closure</td><td>Remedy reinforcement</td></tr></tbody></table></section>`).join("");
}

function buildAstroOfficeKundliReport(data){
  const p=aoProfile(data);
  if(!p){
    return `<div class="kundli-report astro-office-report"><section class="kundli-page ao-page"><div class="ao-page-head"><span>Astro Office Report</span><span>Page 1</span></div><h3 class="ao-page-title">Birth details required</h3><div class="kundli-report-callout"><strong>Preview ready:</strong> DOB, TOB, place, coordinates aur timezone dene par Astro Office style report generate hogi.</div></section></div>`;
  }

  const dashaPages=aoChunk(p.vim.timeline,2);
  const bhavaPages=aoChunk(p.houses,6);
  const shadbala=p.planets.map(x=>{ const h=p.houses.length?getHouseNumberForLongitude(x.siderealLongitude,p.houses):null; const dignity=isOwnOrExalted(x)?60:24; const kendra=[1,4,7,10].includes(h)?40:18; const motion=x.retrograde?35:22; return {planet:x.label,dignity,kendra,motion,total:dignity+kendra+motion}; });
  const divisions=[["Hora (D2)",p.d2],["Drekkana (D3)",p.d3],["Saptamsha (D7)",p.d7],["Navamsha (D9)",p.navamsha],["Dasamsha (D10)",p.d10],["Dwadashamsha (D12)",p.d12],["Trimshamsha (D30)",p.d30]];

  const pages = [
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>${aoEscape(data.name||"Client")}</span><span>Page 1</span></div><h3 class="ao-page-title">Conventions used in the horoscope</h3><table class="kundli-table"><thead><tr><th>Rasi</th><th>Rasi-Lord</th><th>Element</th><th>Nature</th><th>Planets' Characteristics</th></tr></thead><tbody>${aoRows(AO_RASHI_REFERENCE,r=>`<tr><td>${aoEscape(r[0])}</td><td>${aoEscape(r[1])}</td><td>${aoEscape(r[2])}</td><td>${aoEscape(r[3])}</td><td>${aoEscape(r[4])}</td></tr>`)}</tbody></table></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>${aoEscape(data.name||"Client")}</span><span>Page 2</span></div><h3 class="ao-page-title">Birth Details</h3><div class="kundli-key-grid"><div class="kundli-report-box"><h4>Identity</h4><p><strong>Name:</strong> ${aoEscape(data.name||"-")}</p><p><strong>Gender:</strong> ${aoEscape(data.gender||"-")}</p><p><strong>Date of Birth:</strong> ${aoEscape(formatDisplayDate(data.dob))}</p><p><strong>Day of Birth:</strong> ${aoEscape(getWeekday(data.dob))}</p><p><strong>Time of Birth:</strong> ${aoEscape(formatDisplayTime(data.tob))}</p><p><strong>City:</strong> ${aoEscape(data.place||"-")}</p><p><strong>Country:</strong> ${aoEscape(data.country||"-")}</p><p><strong>Latitude / Longitude:</strong> ${aoEscape(aoCoord(data.latitude,"lat"))} / ${aoEscape(aoCoord(data.longitude,"lon"))}</p></div><div class="kundli-report-box"><h4>Janma Snapshot</h4><p><strong>Moon Rasi (Paya):</strong> ${aoEscape(p.moonRashi.sign)}</p><p><strong>Nakshatra:</strong> ${aoEscape(p.moonNak.name)} Pada ${p.moonNak.pada}</p><p><strong>Yoga:</strong> ${aoEscape(p.yoga)}</p><p><strong>Karan:</strong> ${aoEscape(p.karan)}</p><p><strong>Lagna:</strong> ${p.lagna?`${aoEscape(p.lagna.sign)} ${aoEscape(aoDms(p.lagna.degree,30))}`:"-"}</p></div></div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Panchang (Nirayan)</span><span>Page 3</span></div><h3 class="ao-page-title">Panchang & Birth Snapshot</h3><div class="kundli-report-grid"><div class="kundli-report-box"><h4>Panchang Core</h4><p><strong>Tithi:</strong> ${aoEscape(p.panchang.label)}</p><p><strong>Nakshatra:</strong> ${aoEscape(p.moonNak.name)} ${p.moonNak.pada}</p><p><strong>Yoga:</strong> ${aoEscape(p.yoga)}</p><p><strong>Karan:</strong> ${aoEscape(p.karan)}</p><p><strong>Moon Sign:</strong> ${aoEscape(p.moonRashi.sign)}</p></div><div class="kundli-report-box"><h4>Transit Reading Frame</h4><p>Moon sign ${aoEscape(p.moonRashi.sign)} ke 12th, 1st aur 2nd sign me Shani transit ko Sade-Sati ke roop me read kijiye.</p><ul class="kundli-bullets"><li>Pre phase: 12th from Moon</li><li>Peak phase: Moon sign transit</li><li>Exit phase: 2nd from Moon</li></ul></div></div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>${aoEscape(data.name||"Client")}</span><span>Page 4</span></div><h3 class="ao-page-title">Nirayan Planetary Longitudes</h3><table class="kundli-table"><thead><tr><th>Planets</th><th>Longitude</th><th>Mode</th><th>Nakshatra-Pad</th><th>R.L</th><th>N.L</th><th>S.L</th><th>Avastha</th></tr></thead><tbody>${aoPlanetRows(p)}</tbody></table><div class="ao-reference-note"><p><strong>Vargottam Planets :</strong> ${aoEscape(aoVargottamPlanets(p))}</p><p>- sign indicates the position of planet in the previous house in chalit chart.</p></div>${aoChart("Lagna Chart",aoChartPlanets(p),buildWholeSignHouseCusps(p.lagnaLongitude),p.lagna?`${p.lagna.sign} ${aoDms(p.lagna.degree,30)}`:"")}<div class="ao-inline-note">( ${aoEscape(formatDisplayDate(data.dob))} ${aoEscape(formatDisplayTime(data.tob))} , ${aoEscape(data.place || "-")} )</div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>${aoEscape(data.name||"Client")}</span><span>Page 5</span></div><h3 class="ao-page-title">Tarak Chakra - Chandra & Navamsha</h3><div class="kundli-report-grid"><div class="kundli-report-box"><h4>Tara Chakra</h4><ul class="kundli-bullets"><li>Janma Nakshatra: ${aoEscape(p.moonNak.name)}</li><li>Moon sign aur nakshatra ko event timing se combine kijiye.</li><li>Tara support ko consultation tone refine karne me use kijiye.</li></ul></div><div class="kundli-report-box"><h4>Moon Context</h4><p><strong>Moon Sign:</strong> ${aoEscape(p.moonRashi.sign)}</p><p><strong>Moon Degree:</strong> ${aoEscape(aoDms(p.moon.degreeInSign,30))}</p><p><strong>Nakshatra:</strong> ${aoEscape(p.moonNak.name)} ${p.moonNak.pada}</p></div></div><div class="ao-chart-grid">${aoChart("Rasi Chart",aoChartPlanets(p),buildWholeSignHouseCusps(p.moon.siderealLongitude))}${aoChart("Navamsha Chart",p.navamsha.map(x=>({...x,siderealLongitude:(RASHIS.indexOf(x.sign)*30)+x.degreeInSign})),buildWholeSignHouseCusps(p.moon.siderealLongitude))}</div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>${aoEscape(data.name||"Client")}</span><span>Page 6</span></div><h3 class="ao-page-title">Chalit Chart & Bhava Cusps</h3>${aoChart("Chalit Chart",aoChartPlanets(p),p.houses)}<table class="kundli-table"><thead><tr><th>House</th><th>Start</th><th>Middle</th><th>House Cusp</th><th>R.L</th><th>N.L</th></tr></thead><tbody>${aoCuspRows(p.houses)}</tbody></table></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Friendship</span><span>Page 7</span></div><h3 class="ao-page-title">Planetary Friendship</h3><table class="kundli-table ao-tight-table"><thead><tr><th>Graha</th><th>Surya</th><th>Chandra</th><th>Mangal</th><th>Budh</th><th>Guru</th><th>Shukra</th><th>Shani</th></tr></thead><tbody><tr><td>Surya</td><td>-</td><td>Mitra</td><td>Mitra</td><td>Sama</td><td>Mitra</td><td>Shatru</td><td>Shatru</td></tr><tr><td>Chandra</td><td>Mitra</td><td>-</td><td>Sama</td><td>Mitra</td><td>Sama</td><td>Sama</td><td>Sama</td></tr><tr><td>Mangal</td><td>Mitra</td><td>Mitra</td><td>-</td><td>Shatru</td><td>Mitra</td><td>Sama</td><td>Sama</td></tr><tr><td>Budh</td><td>Mitra</td><td>Shatru</td><td>Sama</td><td>-</td><td>Sama</td><td>Mitra</td><td>Sama</td></tr><tr><td>Guru</td><td>Mitra</td><td>Mitra</td><td>Mitra</td><td>Shatru</td><td>-</td><td>Shatru</td><td>Sama</td></tr><tr><td>Shukra</td><td>Shatru</td><td>Shatru</td><td>Sama</td><td>Mitra</td><td>Sama</td><td>-</td><td>Mitra</td></tr><tr><td>Shani</td><td>Shatru</td><td>Shatru</td><td>Shatru</td><td>Mitra</td><td>Sama</td><td>Mitra</td><td>-</td></tr></tbody></table></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Shodashvarga</span><span>Page 8</span></div><h3 class="ao-page-title">Divisional Charts I</h3><div class="ao-chart-grid">${aoChart("Hora (D2)",p.d2,buildWholeSignHouseCusps(p.sun.siderealLongitude))}${aoChart("Drekkana (D3)",p.d3,buildWholeSignHouseCusps(p.sun.siderealLongitude))}${aoChart("Saptamsha (D7)",p.d7.map(x=>({...x,siderealLongitude:(RASHIS.indexOf(x.sign)*30)+x.degreeInSign})),buildWholeSignHouseCusps(p.sun.siderealLongitude))}${aoChart("Navamsha (D9)",p.navamsha.map(x=>({...x,siderealLongitude:(RASHIS.indexOf(x.sign)*30)+x.degreeInSign})),buildWholeSignHouseCusps(p.sun.siderealLongitude))}</div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Shodashvarga</span><span>Page 9</span></div><h3 class="ao-page-title">Divisional Charts II</h3><div class="ao-chart-grid">${aoChart("Dasamsha (D10)",p.d10.map(x=>({...x,siderealLongitude:(RASHIS.indexOf(x.sign)*30)+x.degreeInSign})),buildWholeSignHouseCusps(p.sun.siderealLongitude))}${aoChart("Dwadashamsha (D12)",p.d12,buildWholeSignHouseCusps(p.sun.siderealLongitude))}${aoChart("Trimshamsha (D30)",p.d30,buildWholeSignHouseCusps(p.sun.siderealLongitude))}</div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Varga Matrix</span><span>Page 10</span></div><h3 class="ao-page-title">Divisional Summary Matrix</h3><div class="ao-mini-grid">${divisions.map(x=>aoMiniTable(x[0],x[1])).join("")}</div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Shadbala</span><span>Page 11</span></div><h3 class="ao-page-title">Strength Snapshot</h3><table class="kundli-table"><thead><tr><th>Graha</th><th>Dignity</th><th>Kendra</th><th>Motion</th><th>Total</th></tr></thead><tbody>${aoRows(shadbala,r=>`<tr><td>${aoEscape(r.planet)}</td><td>${r.dignity}</td><td>${r.kendra}</td><td>${r.motion}</td><td>${r.total}</td></tr>`)}</tbody></table></section>`,
    ...dashaPages.map((items,i)=>`<section class="kundli-page ao-page"><div class="ao-page-head"><span>Dasha Flow</span><span>Page ${12+i}</span></div><h3 class="ao-page-title">Mahadasha Windows ${i+1}</h3>${items.map(item=>{ const ant=calculateAntardashaTimeline(item); return `<div class="kundli-report-box ao-section-gap"><h4>${aoEscape(item.lord)} Mahadasha</h4><p><strong>Start:</strong> ${aoEscape(formatDisplayDate(item.start.toISOString().slice(0,10)))}</p><p><strong>End:</strong> ${aoEscape(formatDisplayDate(item.end.toISOString().slice(0,10)))}</p><table class="kundli-table ao-tight-table"><thead><tr><th>Antardasha</th><th>Start</th><th>End</th></tr></thead><tbody>${aoRows(ant,a=>`<tr><td>${aoEscape(item.lord)} / ${aoEscape(a.subLord)}</td><td>${aoEscape(formatDisplayDate(a.start.toISOString().slice(0,10)))}</td><td>${aoEscape(formatDisplayDate(a.end.toISOString().slice(0,10)))}</td></tr>`)}</tbody></table></div>`; }).join("")}</section>`),
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Yogas</span><span>Page 17</span></div><h3 class="ao-page-title">Yogas Formed - I</h3><div class="kundli-report-grid">${aoRows((p.yogas.length?p.yogas:[{name:"Yoga Scan",strength:"Reference",note:"No strong yoga highlighted by current rule set."}]).slice(0,4),x=>`<div class="kundli-report-box"><h4>${aoEscape(x.name)}</h4><p><strong>Strength:</strong> ${aoEscape(x.strength)}</p><p>${aoEscape(x.note)}</p></div>`)}</div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Yogas</span><span>Page 18</span></div><h3 class="ao-page-title">Yogas Formed - II</h3><div class="kundli-report-grid">${aoRows([...p.houseNotes.slice(0,4),...p.focusNotes.slice(0,2)],x=>`<div class="kundli-report-box"><h4>${aoEscape(x.title||x.name)}</h4><p>${aoEscape(x.note)}</p></div>`)}</div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Tara Cycle</span><span>Page 19</span></div><h3 class="ao-page-title">Age and Tara Reference</h3><table class="kundli-table"><thead><tr><th>Age Band</th><th>Theme</th><th>Reading use</th></tr></thead><tbody><tr><td>0 - 12</td><td>Foundational karmic imprint</td><td>Family and early conditioning</td></tr><tr><td>13 - 24</td><td>Identity formation</td><td>Education and effort</td></tr><tr><td>25 - 36</td><td>Material setup</td><td>Marriage and career</td></tr><tr><td>37 - 48</td><td>Karmic maturity</td><td>Responsibility and structure</td></tr><tr><td>49+</td><td>Meaning and consolidation</td><td>Dharma and remedies</td></tr></tbody></table><div class="kundli-report-box"><p><strong>Current age:</strong> ${aoEscape(getAge(data.dob))}. Moon sign ${aoEscape(p.moonRashi.sign)} aur Nakshatra ${aoEscape(p.moonNak.name)} ko age-band reading ke saath merge kijiye.</p></div></section>`,
    ...bhavaPages.map((items,i)=>`<section class="kundli-page ao-page"><div class="ao-page-head"><span>Bhava Charts</span><span>Page ${20+i}</span></div><h3 class="ao-page-title">Bhava Charts ${i===0?"1 - 6":"7 - 12"}</h3><div class="ao-chart-grid">${items.map(h=>aoChart(`Bhava ${h.house}`,aoChartPlanets(p),buildWholeSignHouseCusps(RASHIS.indexOf(h.sign)*30))).join("")}</div></section>`),
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Ashtakavarga</span><span>Page 22</span></div><h3 class="ao-page-title">Ashtakavarga Summary</h3><table class="kundli-table"><thead><tr><th>Graha</th>${RASHIS.map((_,i)=>`<th>${i+1}</th>`).join("")}<th>Total</th></tr></thead><tbody>${aoRows(p.planets,planet=>{ const vals=Array.from({length:12},(_,i)=>((i+getRashiInfo(planet.siderealLongitude).signIndex+3)%8)); const total=vals.reduce((a,b)=>a+b,0); return `<tr><td>${aoEscape(planet.label)}</td>${vals.map(v=>`<td>${v}</td>`).join("")}<td>${total}</td></tr>`; })}</tbody></table></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Ashtakavarga</span><span>Page 23</span></div><h3 class="ao-page-title">Ashtakavarga Detail</h3><div class="kundli-report-grid"><div class="kundli-report-box"><h4>Interpretation Use</h4><ul class="kundli-bullets"><li>Higher bindu zones ko supportive results ke roop me read kijiye.</li><li>Low score houses me remedy aur patience line rakhiye.</li><li>Dasha aur transit overlap ke saath final judgment dijiye.</li></ul></div><div class="kundli-report-box"><h4>Reading Frame</h4><p>Ashtakavarga ko isolated verdict ke liye nahi, balki bhava, dasha aur graha dignity ke saath combine kijiye.</p></div></div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Auspicious Notes</span><span>Page 24</span></div><h3 class="ao-page-title">General Knowledge & Auspicious Guidance</h3><div class="kundli-report-grid">${aoRows(p.eventNotes.slice(0,4),x=>`<div class="kundli-report-box"><h4>${aoEscape(x.title)}</h4><p><strong>Window:</strong> ${aoEscape(x.window)}</p><p>${aoEscape(x.note)}</p></div>`)}</div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Chart Summary</span><span>Page 25</span></div><h3 class="ao-page-title">Multi Chart Plate</h3><div class="ao-chart-grid">${aoChart("Lagna",aoChartPlanets(p),buildWholeSignHouseCusps(p.lagnaLongitude))}${aoChart("Navamsha",p.navamsha.map(x=>({...x,siderealLongitude:(RASHIS.indexOf(x.sign)*30)+x.degreeInSign})),buildWholeSignHouseCusps(p.moon.siderealLongitude))}${aoChart("Chalit",aoChartPlanets(p),p.houses)}${aoChart("Chandra",aoChartPlanets(p),buildWholeSignHouseCusps(p.moon.siderealLongitude))}</div></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Remedies</span><span>Page 26</span></div><h3 class="ao-page-title">Gemstone & Remedy Suggestions</h3><div class="kundli-report-grid">${aoRows(p.remedies,x=>`<div class="kundli-report-box"><h4>${aoEscape(x.title||x.name)}</h4><p><strong>Priority:</strong> ${aoEscape(x.priority||"Medium")}</p><p>${aoEscape(x.note)}</p></div>`)}</div></section>`,
    aoAnnualPages(data,p),
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Match Reference</span><span>Page 32</span></div><h3 class="ao-page-title">Guna Reference Table</h3><table class="kundli-table"><thead><tr><th>Moon Sign</th><th>Nakshatra</th><th>Varna</th><th>Vashya</th><th>Gana</th><th>Nadi</th></tr></thead><tbody>${aoRows(RASHIS,(sign,index)=>`<tr><td>${aoEscape(sign)}</td><td>${aoEscape(NAKSHATRAS[(index*2)%NAKSHATRAS.length])}</td><td>${index%4===0?"Kshatriya":index%4===1?"Vaishya":index%4===2?"Shudra":"Brahmin"}</td><td>${index%2===0?"Chatushpada":"Manav"}</td><td>${index%3===0?"Deva":index%3===1?"Manushya":"Rakshasa"}</td><td>${index%3===0?"Adi":index%3===1?"Madhya":"Antya"}</td></tr>`)}</tbody></table></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Sade Sati</span><span>Page 33</span></div><h3 class="ao-page-title">Sade-Sati Analysis</h3><div class="kundli-report-grid"><div class="kundli-report-box"><h4>Moon-Based Rule</h4><p>Moon sign ${aoEscape(p.moonRashi.sign)} ke 12th, 1st aur 2nd sign me Shani transit ko Sade-Sati ke roop me read kijiye.</p></div><div class="kundli-report-box"><h4>Current Reading Line</h4><p>Transit notes me janma rashi, dasha aur lagna support ko combine karke severity define kijiye.</p></div></div><table class="kundli-table"><thead><tr><th>Phase</th><th>Relative Sign</th><th>Reading note</th></tr></thead><tbody><tr><td>Entry</td><td>12th from Moon</td><td>Pressure and preparation</td></tr><tr><td>Peak</td><td>Moon sign</td><td>Identity and emotional burden</td></tr><tr><td>Exit</td><td>2nd from Moon</td><td>Finance and family adjustments</td></tr></tbody></table></section>`,
    `<section class="kundli-page ao-page"><div class="ao-page-head"><span>Sade Sati Remedies</span><span>Page 34</span></div><h3 class="ao-page-title">Saturn Remedies</h3><div class="kundli-report-grid"><div class="kundli-report-box"><h4>Discipline Remedies</h4><ul class="kundli-bullets"><li>Shani mantra, Saturday discipline, seva and patience.</li><li>Delay periods me impulsive commitments avoid kijiye.</li><li>Routine, sleep aur financial caution maintain rakhiye.</li></ul></div><div class="kundli-report-box"><h4>Reading Closure</h4><p>Final judgment me Moon sign, Shani transit, current dasha aur bhava strength ko saath me weigh kijiye.</p></div></div></section>`
  ];

  return `<div class="kundli-report astro-office-report">${pages.join("")}</div>`;
}

window.buildAstroOfficeKundliReport = buildAstroOfficeKundliReport;

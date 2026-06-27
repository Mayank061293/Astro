const ASTRO_API_ACTIONS = {
  createBirthChart:"chart",
  fullCalculate:"calculate",
  getVisualChart:"visualChart",
  getDasha:"dasha",
  getDashaFacts:"dashaFacts",
  getGochar:"gochar",
  getGocharFacts:"gocharFacts",
  getYogas:"yogas",
  getPlanetStrength:"strength",
  getVargas:"vargas",
  getPanchang:"panchang",
  getMuhurat:"muhurat",
  getMatchMaking:"match",
  getCompatibility:"compatibility",
  generateAiReport:"personal",
  generatePdfReport:"personal"
};

const astroApiService = {
  async call(action, payload = {}, context = {}){
    const response = await fetch("/api/astro", {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body:JSON.stringify({
        action,
        payload,
        customerId:context.customerId || "",
        moduleName:context.moduleName || action
      })
    });
    const result = await response.json().catch(() => ({}));
    if(!response.ok || result.success === false){
      throw new Error(result.error || "Astro API request failed");
    }
    return result.data;
  },
  createBirthChart(payload, context){ return this.call(ASTRO_API_ACTIONS.createBirthChart, payload, context); },
  fullCalculate(payload, context){ return this.call(ASTRO_API_ACTIONS.fullCalculate, payload, context); },
  getVisualChart(payload, context){ return this.call(ASTRO_API_ACTIONS.getVisualChart, payload, context); },
  getDasha(payload, context){ return this.call(ASTRO_API_ACTIONS.getDasha, payload, context); },
  getDashaFacts(payload, context){ return this.call(ASTRO_API_ACTIONS.getDashaFacts, payload, context); },
  getGochar(payload, context){ return this.call(ASTRO_API_ACTIONS.getGochar, payload, context); },
  getGocharFacts(payload, context){ return this.call(ASTRO_API_ACTIONS.getGocharFacts, payload, context); },
  getYogas(payload, context){ return this.call(ASTRO_API_ACTIONS.getYogas, payload, context); },
  getPlanetStrength(payload, context){ return this.call(ASTRO_API_ACTIONS.getPlanetStrength, payload, context); },
  getVargas(payload, context){ return this.call(ASTRO_API_ACTIONS.getVargas, payload, context); },
  getPanchang(payload, context){ return this.call(ASTRO_API_ACTIONS.getPanchang, payload, context); },
  getMuhurat(payload, context){ return this.call(ASTRO_API_ACTIONS.getMuhurat, payload, context); },
  getMatchMaking(payload, context){ return this.call(ASTRO_API_ACTIONS.getMatchMaking, payload, context); },
  getCompatibility(payload, context){ return this.call(ASTRO_API_ACTIONS.getCompatibility, payload, context); },
  generateAiReport(payload, context){ return this.call(ASTRO_API_ACTIONS.generateAiReport, payload, context); },
  generatePdfReport(payload, context){ return this.call(ASTRO_API_ACTIONS.generatePdfReport, payload, context); }
};

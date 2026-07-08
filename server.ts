import express, { Request, Response } from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Parse JSON payloads up to 10MB (for base64 image uploads)
app.use(express.json({ limit: "10mb" }));

// Lazy initialize Google GenAI
let aiClient: GoogleGenAI | null = null;

function getAIClient(): GoogleGenAI | null {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("GEMINI_API_KEY environment variable is missing. Offline fallbacks will be used.");
      return null;
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
    });
  }
  return aiClient;
}

// Use gemini-3.5-flash for fast and robust responses
const MODEL_NAME = "gemini-3.5-flash";

// --- In-Memory API Cache & Circuit Breaker to handle Quota Exhaustion (429) ---
const apiCache = new Map<string, { data: any; expiry: number }>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function getCachedResponse(endpoint: string, body: any): any | null {
  const cacheKey = `${endpoint}:${JSON.stringify(body)}`;
  const cached = apiCache.get(cacheKey);
  if (cached && cached.expiry > Date.now()) {
    return cached.data;
  }
  return null;
}

function setCachedResponse(endpoint: string, body: any, data: any) {
  const cacheKey = `${endpoint}:${JSON.stringify(body)}`;
  apiCache.set(cacheKey, {
    data,
    expiry: Date.now() + CACHE_TTL_MS,
  });
}

let isQuotaExhausted = false;
let quotaResetTime = 0;

function checkQuotaCircuitBreaker(): boolean {
  if (isQuotaExhausted) {
    if (Date.now() > quotaResetTime) {
      isQuotaExhausted = false;
      return true;
    }
    return false;
  }
  return true;
}

function tripQuotaCircuitBreaker() {
  if (!isQuotaExhausted) {
    isQuotaExhausted = true;
    quotaResetTime = Date.now() + 5 * 60 * 1000; // Cool off for 5 minutes
    console.warn("⚠️ Gemini API Quota exceeded. Activating offline fallback circuit breaker for 5 minutes.");
  }
}

function handleApiError(endpointName: string, error: any, fallbackData: any, res: Response) {
  const errStr = (error?.message || String(error || "")).toLowerCase();
  const isQuota = errStr.includes("429") || errStr.includes("quota") || errStr.includes("resource_exhausted") || error?.status === "RESOURCE_EXHAUSTED" || error?.statusCode === 429;
  
  if (isQuota) {
    tripQuotaCircuitBreaker();
    console.log(`[Offline Advisory Mode] Quota reached. Serving localized prediction engine for ${endpointName}.`);
  } else {
    console.log(`[Offline Advisory Mode] Notice on ${endpointName}:`, error?.message || error);
  }
  
  if (!res.headersSent) {
    res.json(fallbackData);
  }
}

// --- Robust Fallback Generators in Case of Gemini API Error or Quota (429) ---

function getCropRecommendationsFallback(body: any) {
  const b = body || {};
  const district = b.district || "your region";
  const soilType = b.soilType || "Clayey / Alluvial";
  const farmSize = b.farmSize || "2";

  return {
    crops: [
      {
        name: "Chilli",
        suitability: 95,
        expectedYield: "12-15 Quintals per Acre",
        profit: 125000,
        waterReq: "Moderate drip irrigation, twice a week",
        fertilizer: "NPK 120:60:60 kg/hectare + Neem cake organic manure",
        sowingDate: "October - November (Rabi Season)",
        riskLevel: "Medium",
        marketDemand: "High",
        expectedSellingPrice: "₹15,000 - ₹18,000 per Quintal"
      },
      {
        name: "Cotton",
        suitability: 91,
        expectedYield: "8-10 Quintals per Acre",
        profit: 85000,
        waterReq: "Low to moderate, highly drought resistant once established",
        fertilizer: "NPK 80:40:40 kg/hectare, gypsum application recommended",
        sowingDate: "June - July (Kharif Monsoon)",
        riskLevel: "Medium",
        marketDemand: "Steady",
        expectedSellingPrice: "₹7,200 - ₹7,800 per Quintal"
      },
      {
        name: "Rice / Paddy",
        suitability: 88,
        expectedYield: "20-24 Quintals per Acre",
        profit: 65000,
        waterReq: "High, standing water or constant saturation required",
        fertilizer: "Urea split doses (100 kg), Zinc Sulphate (10 kg/acre)",
        sowingDate: "June (Monsoon Kharif) or Nov (Rabi)",
        riskLevel: "Low",
        marketDemand: "High",
        expectedSellingPrice: "₹2,183 - ₹2,203 per Quintal (MSP)"
      },
      {
        name: "Groundnut",
        suitability: 84,
        expectedYield: "10-12 Quintals per Acre",
        profit: 75000,
        waterReq: "Moderate, sensitive to waterlogging at pegging stage",
        fertilizer: "NPK 10:20:20 kg/acre + Single Super Phosphate",
        sowingDate: "June - July (Kharif) or Oct (Rabi)",
        riskLevel: "Medium",
        marketDemand: "High",
        expectedSellingPrice: "₹6,375 - ₹6,800 per Quintal"
      },
      {
        name: "Soybeans",
        suitability: 80,
        expectedYield: "8-10 Quintals per Acre",
        profit: 55000,
        waterReq: "Moderate, requires good drainage",
        fertilizer: "NPK 20:60:40 kg/hectare + Rhizobium seed inoculation",
        sowingDate: "Mid June - early July",
        riskLevel: "Low",
        marketDemand: "Steady",
        expectedSellingPrice: "₹4,600 - ₹4,850 per Quintal"
      }
    ]
  };
}

function getCropDoctorFallback(body: any) {
  const b = body || {};
  const desc = (b.voiceDescription || b.textDescription || "").toLowerCase();
  
  let diseaseName = "Powdery Mildew (Fungal Infection)";
  let cause = "Fungal pathogen (Erysiphe species) triggered by high humidity and dense crop canopy.";
  let symptoms = "White powdery fungal growth on the upper surface of leaves, causing leaf curling and premature yellowing.";
  let organicSolution = "Spray organic neem oil solution (1% concentration) mixed with a few drops of dish soap. Alternatively, apply diluted sour buttermilk spray (1:10 ratio with water) on infected foliage.";
  let chemicalSolution = "Apply Wettable Sulphur (2g per Liter of water) or spray Propiconazole 25% EC (1 ml per Liter of water) during early morning or cool evening hours.";
  let preventionTips = "Maintain optimal crop spacing for airflow, avoid overhead sprinkler irrigation to keep leaves dry, and clear dry crop residues after harvest.";
  let severityLevel = "Medium";
  let confidence = 85;

  if (desc.includes("blast") || desc.includes("paddy") || desc.includes("rice")) {
    diseaseName = "Rice Blast (Pyricularia oryzae)";
    cause = "Fungal pathogen (Pyricularia oryzae) active in cool temperatures and high relative humidity (>90%).";
    symptoms = "Spindle-shaped spots on leaves with reddish-brown borders and grey centers. Nodes and neck of panicles may turn black and break easily.";
    organicSolution = "Spray Pseudomonas fluorescens liquid formulation @ 10g/L. Keep soil well-aerated and avoid excessive nitrogen application which fuels fungal growth.";
    chemicalSolution = "Spray Tricyclazole 75% WP @ 0.6g/L or Hexaconazole 5% EC @ 2 ml/L immediately upon spotting lesion spots.";
    preventionTips = "Use disease-free seeds, avoid dense sowing, and burn infected stubble from previous harvests.";
    severityLevel = "Critical";
    confidence = 90;
  } else if (desc.includes("yellow") || desc.includes("mosaic") || desc.includes("spot") || desc.includes("vein")) {
    diseaseName = "Yellow Vein Mosaic Virus (YVMV)";
    cause = "Begomovirus transmitted by Whitefly insect vectors (Bemisia tabaci) in warm, humid climates.";
    symptoms = "Alternating yellow and green patches on leaves. Veins become thick and bright yellow. Pods/fruits become pale yellow, small, and tough.";
    organicSolution = "Install yellow sticky traps (10 per acre) to trap whitefly vectors. Spray organic garlic-chilli extract or 5% Neem Seed Kernel Extract (NSKE) to repel vectors.";
    chemicalSolution = "Spray systemic insecticide Imidacloprid 17.8% SL @ 0.5 ml/L or Thiamethoxam 25% WG @ 0.5 g/L to control the vector population.";
    preventionTips = "Grow virus-resistant crop varieties, destroy wild weed hosts around the farm border, and remove infected plants promptly.";
    severityLevel = "Critical";
    confidence = 92;
  } else if (desc.includes("rust") || desc.includes("orange") || desc.includes("brown")) {
    diseaseName = "Leaf Rust (Puccinia species)";
    cause = "Airborne fungal pathogen (Puccinia) favored by mild temperatures (15-22°C) and dew/free moisture on leaves.";
    symptoms = "Small, round, reddish-orange or dusty brown pustules appearing on the upper and lower leaf surfaces resembling rust spots.";
    organicSolution = "Apply wood ash on damp leaves. Use vermicompost tea or fermented weed extracts to bolster natural foliar immunity.";
    chemicalSolution = "Spray Mancozeb 75% WP @ 2.5g/L or Tebuconazole 250% EC @ 1 ml/L upon initial symptom expression.";
    preventionTips = "Plant rust-resistant cultivars, schedule early sowing to avoid peak rust weather, and eradicate volunteer host crops.";
    severityLevel = "Medium";
    confidence = 88;
  } else if (desc.includes("wilt") || desc.includes("dry") || desc.includes("dead")) {
    diseaseName = "Fusarium Wilt (Soil-borne Fungus)";
    cause = "Soil-borne pathogen (Fusarium oxysporum) that blocks the vascular system of the plant, preventing water uptake.";
    symptoms = "Progressive yellowing and wilting of lower leaves, spreading upwards. Vascular tissue inside the stem shows dark brown discoloration when split.";
    organicSolution = "Inoculate soil with Trichoderma viride bio-fungicide (2.5 kg mixed with 100 kg farmyard manure per acre) during soil preparation.";
    chemicalSolution = "Drench the soil root zone with Carbendazim 50% WP @ 2g per Liter of water. Avoid waterlogged soils.";
    preventionTips = "Practice 3-year crop rotation with non-host crops, maintain proper soil drainage, and raise soil pH to 6.5-7.0 with lime application.";
    severityLevel = "Critical";
    confidence = 87;
  }

  return {
    diseaseName,
    confidence,
    cause,
    symptoms,
    organicSolution,
    chemicalSolution,
    preventionTips,
    severityLevel
  };
}

function getVoiceAssistantFallback(query: string, language: string) {
  const q = query.toLowerCase();
  const lang = (language || "English").toLowerCase();

  if (lang === "hindi" || q.includes("नमस्ते") || q.includes("राम") || q.includes("किसान")) {
    return {
      response: `नमस्ते किसान भाई! मैं कृषि मित्र हूँ। ऐसा लग रहा है कि मुख्य जेमिनी सर्वर पर अभी अधिक लोड है, इसलिए मैं आपको यह त्वरित मार्गदर्शन दे रहा हूँ:
1. अपनी मिट्टी और खाद की गणना के लिए 'AI Crop Planner' का उपयोग करें।
2. पत्ती की बीमारी की जांच के लिए 'AI Crop Doctor' में फोटो अपलोड करें या बोलकर बताएं। नीम के तेल का छिड़काव एक उत्कृष्ट जैविक उपाय है।
3. मंडी के ताज़ा भाव और सरकारी योजनाओं के लिए 'Market & Schemes' टैब देखें, जहाँ आपकी जमीन के आकार के आधार पर योजनाएं खुद फिल्टर हो जाती हैं।
क्या मैं आपकी किसी अन्य कृषि समस्या में मदद कर सकता हूँ?`
    };
  }

  if (lang === "telugu" || q.includes("నమస్తే") || q.includes("రైతు")) {
    return {
      response: `నమస్తే రైతు సోదరులారా! నేను కృషిమిత్ర సహాయకుడిని. ప్రస్తుతం జెమిని సర్వర్ పై లోడ్ ఎక్కువగా ఉన్నందున, నేను మీకు ఈ ఉపయోగకరమైన సమాచారాన్ని అందిస్తున్నాను:
1. మీ పొలానికి సరిపోయే పంట కాలెండర్ మరియు విత్తన రేట్ల కోసం 'AI Crop Planner' విభాగం చూడండి.
2. పంట తెగుళ్ల నివారణ కోసం 'AI Crop Doctor' లో ఆకు ఫోటోను అప్‌లోడ్ చేయండి. వేప నూనె పిచికారీ చేయడం చాలా మంచి సేంద్రీయ పరిష్కారం.
3. తాజా మార్కెట్ ధరలు మరియు సబ్సిడీల కోసం 'Market & Schemes' విభాగం ఉపయోగించండి.
మీకు ఏవైనా ప్రశ్నలు ఉంటే అడగండి!`
    };
  }

  if (lang === "tamil" || q.includes("வணக்கம்") || q.includes("விவசாயி")) {
    return {
      response: `வணக்கம் விவசாய தோழரே! நான் கிருஷிமித்ரா பேசுகிறேன். ஜெமினி சர்வர் தற்காலிகமாக பிஸியாக இருப்பதால், இந்த அவசர ஆலோசனையை உங்களுக்கு வழங்குகிறேன்:
1. பயிர் திட்டமிடல் மற்றும் விதை தேவைகளுக்கு 'AI Crop Planner' பக்கத்தைப் பார்க்கவும்.
2. பூச்சி அல்லது இலை நோய் கண்டறிய 'AI Crop Doctor' இல் இலை புகைப்படத்தை பதிவேற்றவும். வேப்பெண்ணெய் கரைசல் சிறந்த இயற்கை மருந்தாகும்.
3. அரசு மானியங்கள் மற்றும் சந்தை விலைக்கு 'Market & Schemes' பக்கத்தை பயன்படுத்தவும்.
வேறு ஏதேனும் உதவி தேவையா?`
    };
  }

  // Default English fallback
  return {
    response: `Hello! As your KrishiMitra Assistant, I'm providing this localized guidance since the main Gemini server is experiencing high traffic:
1. **Crop Selection & Seeding**: Open the 'AI Crop Planner' to calculate seed quantities, costs, and a detailed step-by-step fertilizer calendar for your land.
2. **Crop Diseases**: For leaf spots, rust, or wilts, capture a photo and upload it to 'AI Crop Doctor'. A quick organic remedy is spraying 1% Neem Oil mixed with water.
3. **Mandi Rates & Schemes**: Tap the 'Market & Schemes' tab to examine live Mandi pricing forecasts and find government subsidies tailored specifically to your farm size.
What specific crop or issue are you working on today?`
  };
}

function getWeatherAdvisoryFallback(body: any) {
  const b = body || {};
  const rainProb = Number(b.rainProbability || "80");
  const temp = Number(b.temperature || "32");
  const humidity = Number(b.humidity || "75");

  let irrigationAdvice = "Irrigate your fields during early morning or late evening to prevent rapid moisture loss. Maintain light but frequent watering for young crops.";
  const alerts: any[] = [];

  if (rainProb >= 60) {
    irrigationAdvice = "Sufficient rainfall expected soon. Postpone immediate irrigation cycles. Clear and unclog farm field drainage channels to prevent stagnating pool zones.";
    alerts.push({
      type: "Heavy Rain & Waterlogging",
      severity: "Medium",
      message: "Expect rainfall in the next 24-48 hours. Secure stored produce in sheds, clear drainage lines, and delay any scheduled chemical fertilizer top-dressing or pesticide sprays."
    });
  }

  if (humidity >= 80) {
    alerts.push({
      type: "Fungal Disease Outbreak Risk",
      severity: "Medium",
      message: "High relative humidity combined with warm temperatures creates optimal conditions for fungal blights, downey mildew, and leaf spot pathogen growth. Monitor lower leaves closely."
    });
  }

  if (temp >= 38) {
    irrigationAdvice = "Severe high-temperature dry spell. Increase irrigation cycles by 20-30%. Implement soil mulching using straw or crop residue to retain critical moisture.";
    alerts.push({
      type: "Heatwave & Moisture Stress",
      severity: "Critical",
      message: "Extreme high temperatures detected. Irrigate plants immediately to avoid heat stress and leaf-scorch. Avoid applying chemical fertilizers until temperature drops."
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      type: "Normal Crop Advisory",
      severity: "Low",
      message: "Weather conditions are highly stable and ideal for general farm operations. Complete weeding and soil turning as planned."
    });
  }

  return {
    irrigationAdvice,
    alerts
  };
}

function getSmsAdvisoryFallback(body: any) {
  const b = body || {};
  const triggerType = b.triggerType || "Heavy Rain Warning";
  const language = b.language || "English";
  const district = b.district || "your area";
  const crops = b.crops || "crops";

  let smsContent = `KrishiMitra: Weather update for ${district}. Clear your crop fields drainage channels to prevent waterlogging. Postpone all chemical foliar sprayings.`;

  const isHindi = language.toLowerCase() === "hindi";
  const isTelugu = language.toLowerCase() === "telugu";

  if (triggerType.includes("Rain")) {
    if (isHindi) {
      smsContent = `कृषि मित्र: ${district} में भारी बारिश की चेतावनी। जलभराव रोकने के लिए खेतों में जल निकासी नालियां साफ करें। कीटनाशक छिड़काव रोक दें।`;
    } else if (isTelugu) {
      smsContent = `కృషిమిత్ర: ${district} లో భారీ వర్ష సూచన. పొలంలో నీరు నిల్వ ఉండకుండా కాలువలు శుభ్రం చేసుకోండి. పురుగుల మందుల పిచికారీ వాయిదా వేయండి.`;
    } else {
      smsContent = `KrishiMitra: Heavy rain alert in ${district}. Clear field drainage channels immediately to prevent waterlogging. Suspend pesticide spraying.`;
    }
  } else if (triggerType.includes("Pest") || triggerType.includes("Infestation")) {
    if (isHindi) {
      smsContent = `कृषि मित्र: ${crops} फसल में कीटों का खतरा। पत्तों के निचले हिस्से की जांच करें। जैविक नियंत्रण के लिए 10,000 PPM नीम तेल का छिड़काव करें।`;
    } else if (isTelugu) {
      smsContent = `కృషిమిత్ర: ${crops} పంటలో పురుగుల ఉధృతి గమనించబడింది. నివారణకు ఎకరాకు 10 పసుపు బంక కాగితాలు అమర్చండి మరియు సేంద్రీయ వేప నూనె పిచికారీ చేయండి.`;
    } else {
      smsContent = `KrishiMitra: Pest outbreak warning for ${crops}. Inspect leaf undersides for whiteflies/thrips. Apply 5% Neem Seed Kernel Extract (NSKE) spray.`;
    }
  } else if (triggerType.includes("Fertilizer") || triggerType.includes("Reminder")) {
    if (isHindi) {
      smsContent = `कृषि मित्र: नाइट्रोजन (यूरिया) की दूसरी खुराक का समय। छिड़काव हमेशा शाम के समय पर्याप्त मिट्टी की नमी होने पर ही करें।`;
    } else if (isTelugu) {
      smsContent = `కృషిమిత్ర: పంటకు నత్రజని (యూరియా) రెండవ దఫా వేసే సమయం. నేలలో తగినంత తేమ ఉన్నప్పుడు మాత్రమే సాయంత్రం వేళల్లో చల్లండి.`;
    } else {
      smsContent = `KrishiMitra: Time for 2nd split dose of nitrogen top-dressing. Apply fertilizer in evening hours when soil has adequate moisture.`;
    }
  } else {
    if (isHindi) {
      smsContent = `कृषि मित्र: महत्वपूर्ण कृषि सलाह। मौसम अनुकूल है। फसल में समय पर सिंचाई करें और मंडी भाव जानने के लिए कृषि मित्र पोर्टल पर जाएँ।`;
    } else if (isTelugu) {
      smsContent = `కృషిమిత్ర: ముఖ్యమైన వ్యవసాయ సమాచారం. వాతావరణం అనుకూలంగా ఉంది. పంట తెగుళ్ల రక్షణ చర్యలు మరియు మార్కెట్ ధరలకు కృషిమిత్ర చూడండి.`;
    } else {
      smsContent = `KrishiMitra: Important crop advisory. Conditions are normal. Continue standard micro-irrigation and inspect fields for early vector pests.`;
    }
  }

  return { smsContent };
}

function getMarketInsightsFallback(body: any) {
  const b = body || {};
  const cropName = b.cropName || "Chilli";
  const district = b.district || "Guntur";

  let currentPrice = "₹2,150 - ₹2,350 per Quintal";
  let msp = "₹2,183 per Quintal";
  let nearbyMarkets = ["Guntur Mandi", "Eluru Mandi", "Khammam Mandi"];
  let demandTrend = "Steady";
  let bestSellingTime = "Demand is steady. We recommend selling 60% of your crop stock now and holding 40% to leverage expected price surges next month.";
  let priceForecast = [
    { month: "Jan", percentageChange: 0, expectedPrice: 2200 },
    { month: "Feb", percentageChange: 2, expectedPrice: 2244 },
    { month: "Mar", percentageChange: 5, expectedPrice: 2310 },
    { month: "Apr", percentageChange: 9, expectedPrice: 2398 },
    { month: "May", percentageChange: 12, expectedPrice: 2464 },
    { month: "Jun", percentageChange: 15, expectedPrice: 2530 }
  ];

  const cLower = cropName.toLowerCase();
  if (cLower.includes("chilli")) {
    currentPrice = "₹16,500 - ₹18,200 per Quintal";
    msp = "₹15,000 per Quintal (Grade A)";
    nearbyMarkets = ["Guntur Mirchi Yard", "Khammam Chilli Mandi", "Warangal Mandi"];
    demandTrend = "High";
    bestSellingTime = "Export demand for dry Chilli is very strong. Hold your stock for 4-6 weeks to secure an estimated 12% to 15% price premium.";
    priceForecast = [
      { month: "Jan", percentageChange: 0, expectedPrice: 17000 },
      { month: "Feb", percentageChange: 3, expectedPrice: 17510 },
      { month: "Mar", percentageChange: 7, expectedPrice: 18190 },
      { month: "Apr", percentageChange: 11, expectedPrice: 18870 },
      { month: "May", percentageChange: 14, expectedPrice: 19380 },
      { month: "Jun", percentageChange: 18, expectedPrice: 20060 }
    ];
  } else if (cLower.includes("cotton")) {
    currentPrice = "₹7,200 - ₹7,650 per Quintal";
    msp = "₹7,020 per Quintal (Long Staple)";
    nearbyMarkets = ["Adilabad Cotton Yard", "Warangal Cotton Mandi", "Yavatmal Mandi"];
    demandTrend = "Steady";
    bestSellingTime = "Cotton yarn market is holding stable. Sell 50% of your harvest immediately to meet immediate operational cash needs, hold remaining.";
    priceForecast = [
      { month: "Jan", percentageChange: 0, expectedPrice: 7400 },
      { month: "Feb", percentageChange: 1, expectedPrice: 7474 },
      { month: "Mar", percentageChange: 3, expectedPrice: 7622 },
      { month: "Apr", percentageChange: 6, expectedPrice: 7844 },
      { month: "May", percentageChange: 8, expectedPrice: 7992 },
      { month: "Jun", percentageChange: 11, expectedPrice: 8214 }
    ];
  } else if (cLower.includes("rice") || cLower.includes("paddy")) {
    currentPrice = "₹2,183 - ₹2,250 per Quintal";
    msp = "₹2,183 per Quintal (Common Grade)";
    nearbyMarkets = ["Nalgonda Paddy Market", "Kakinada Port Mandi", "Bhatapara Mandi"];
    demandTrend = "High";
    bestSellingTime = "Government procurement centers are actively buying at MSP. Sell directly to local PACS centers to ensure guaranteed MSP pricing with direct bank transfer.";
    priceForecast = [
      { month: "Jan", percentageChange: 0, expectedPrice: 2183 },
      { month: "Feb", percentageChange: 1, expectedPrice: 2205 },
      { month: "Mar", percentageChange: 2, expectedPrice: 2227 },
      { month: "Apr", percentageChange: 4, expectedPrice: 2270 },
      { month: "May", percentageChange: 6, expectedPrice: 2314 },
      { month: "Jun", percentageChange: 8, expectedPrice: 2358 }
    ];
  } else if (cLower.includes("groundnut") || cLower.includes("peanut")) {
    currentPrice = "₹6,400 - ₹6,850 per Quintal";
    msp = "₹6,375 per Quintal";
    nearbyMarkets = ["Anantapur Groundnut Yard", "Rajkot Mandi", "Gondal Mandi"];
    demandTrend = "High";
    bestSellingTime = "Oil mill demand is robust. Prices are trading above MSP. Sell immediately to capture strong cash liquidity for the next sowing prep.";
    priceForecast = [
      { month: "Jan", percentageChange: 0, expectedPrice: 6600 },
      { month: "Feb", percentageChange: 2, expectedPrice: 6732 },
      { month: "Mar", percentageChange: 5, expectedPrice: 6930 },
      { month: "Apr", percentageChange: 7, expectedPrice: 7062 },
      { month: "May", percentageChange: 9, expectedPrice: 7194 },
      { month: "Jun", percentageChange: 11, expectedPrice: 7326 }
    ];
  }

  return {
    cropName,
    currentPrice,
    msp,
    nearbyMarkets,
    demandTrend,
    bestSellingTime,
    priceForecast
  };
}

function getSchemeEligibilityFallback(body: any) {
  const b = body || {};
  const farmSize = Number(b.farmSize || 2);
  let category = "Small Farmer (1 to 2 Hectares)";

  if (farmSize < 2.5) {
    category = "Marginal Farmer (Less than 1 Hectare / 2.5 Acres)";
  } else if (farmSize >= 2.5 && farmSize <= 5) {
    category = "Small Farmer (1 to 2 Hectares / 2.5 to 5 Acres)";
  } else if (farmSize > 5 && farmSize <= 10) {
    category = "Semi-Medium Farmer (2 to 4 Hectares / 5 to 10 Acres)";
  } else {
    category = "Medium & Large Farmer (Above 4 Hectares / 10 Acres)";
  }

  return {
    category,
    schemes: [
      {
        name: "PM-KISAN Samman Nidhi",
        benefits: "₹6,000 per year paid in three equal installments of ₹2,000 directly to bank accounts",
        subsidyPercentage: 100,
        eligibility: "All landholding farmer families with cultivable land up to 5 acres.",
        howToApply: "Register on the PM-KISAN portal (pmkisan.gov.in) with Aadhaar, land registry records, and bank account details."
      },
      {
        name: "Pradhan Mantri Fasal Bima Yojana (PMFBY)",
        benefits: "Comprehensive crop insurance coverage against natural calamities, insect pests, and disease blights",
        subsidyPercentage: 90,
        eligibility: "All farmers growing notified food/oilseed crops. Premium capped at 1.5% to 2% of sum insured",
        howToApply: "Apply online at pmfby.gov.in or visit your local cooperative society, bank branch, or Common Service Center (CSC)."
      },
      {
        name: "Sub-Mission on Agricultural Mechanization (SMAM)",
        benefits: "40% to 50% direct subsidy on purchasing tractors, laser land levelers, rotavators, and sprayers",
        subsidyPercentage: 50,
        eligibility: "Individual small/marginal farmers, women farmers, and agricultural self-help groups (SHGs)",
        howToApply: "Submit online application on the national SMAM portal with land ownership details, ID proof, and invoice of equipment."
      },
      {
        name: "PM-KUSUM (Solar Pump Subsidy Scheme)",
        benefits: "60% direct subsidy on installing high-efficiency off-grid Solar Water Pumps for agricultural irrigation",
        subsidyPercentage: 60,
        eligibility: "Individual farmers, water user associations, and community farming cooperatives",
        howToApply: "Submit application on your state's Renewable Energy Development agency website with land papers and borewell depth report."
      }
    ]
  };
}

function getFarmHealthFallback(body: any) {
  const b = body || {};
  const pH = Number(b.soilPH || 6.5);
  const n = b.nitrogen || "Medium";
  const p = b.phosphorus || "Medium";
  const k = b.potassium || "High";
  const water = b.waterAvailability || "Sufficient";
  const pests = b.pestSeverity || "Low";

  let overallScore = 82;
  let soilScore = 84;
  let waterScore = 80;
  let cropScore = 85;
  let riskScore = 81;

  const suggestions: string[] = [];

  // Evaluate soil PH
  if (pH < 6.0) {
    soilScore -= 10;
    suggestions.push("Soil pH is highly acidic (< 6.0). Apply agricultural lime (dolomite) @ 500 kg per acre during soil turning to raise pH levels.");
  } else if (pH > 7.5) {
    soilScore -= 8;
    suggestions.push("Soil pH is alkaline (> 7.5). Apply gypsum @ 400 kg per acre or use organic manure / leaf compost to restore neutral soil balance.");
  } else {
    suggestions.push("Your Soil pH (6.5 - 7.0) is in the perfect sweet spot for optimal nutrient absorption across major crops.");
  }

  // Evaluate nitrogen/phosphorus/potassium
  if (n === "Low" || p === "Low") {
    soilScore -= 12;
    suggestions.push("Low nitrogen/phosphorus spotted. Mix well-decomposed farmyard manure (FYM) @ 5 tons/acre and sow nitrogen-fixing legumes.");
  } else {
    suggestions.push("Soil nitrogen and potassium reserves are well balanced. Maintain soil carbon levels through periodic green manuring (dhaincha).");
  }

  // Evaluate water
  if (water === "Scarse" || water === "Low") {
    waterScore -= 20;
    suggestions.push("Irrigation source is limited. Highly recommend switching to micro-drip irrigation. It reduces water consumption by 35% and maintains optimal root zone moisture.");
  } else {
    suggestions.push("Water resources are healthy. Ensure proper drainage channels to prevent waterlogging during monsoon downpours.");
  }

  // Evaluate pests
  if (pests === "High" || pests === "Critical") {
    cropScore -= 20;
    riskScore -= 15;
    suggestions.push("Critical pest activity warning. Set up pheromone traps (10 per acre) and yellow sticky traps. Spray organic neem oil (10,000 PPM) at 15-day intervals.");
  } else {
    suggestions.push("Crop disease and pest vectors are currently well-managed. Continue weekly crop scouting to catch early signs.");
  }

  overallScore = Math.round((soilScore + waterScore + cropScore + riskScore) / 4);

  return {
    overallScore,
    soilScore,
    waterScore,
    cropScore,
    riskScore,
    suggestions
  };
}

// 1. AI Crop Recommendation Endpoint
app.post("/api/recommend-crops", async (req: Request, res: Response): Promise<void> => {
  try {
    const cached = getCachedResponse("recommend-crops", req.body);
    if (cached) {
      res.json(cached);
      return;
    }

    if (!checkQuotaCircuitBreaker()) {
      res.json(getCropRecommendationsFallback(req.body));
      return;
    }

    const {
      district,
      village,
      soilType,
      soilPH,
      nitrogen,
      phosphorus,
      potassium,
      groundwaterDepth,
      irrigation,
      farmSize,
    } = req.body;

    const prompt = `
      As an expert agricultural AI scientist, recommend the top 5 most suitable crops for a farm in India with the following parameters:
      - District: ${district || "Not specified"}
      - Village: ${village || "Not specified"}
      - Soil Type: ${soilType || "Clayey / Alluvial"}
      - Soil pH: ${soilPH || "6.5"}
      - Nitrogen: ${nitrogen || "Medium"} mg/kg
      - Phosphorus: ${phosphorus || "Medium"} mg/kg
      - Potassium: ${potassium || "High"} mg/kg
      - Groundwater Depth: ${groundwaterDepth || "15"} meters
      - Irrigation Availability: ${irrigation || "Borewell"}
      - Farm Size: ${farmSize || "2"} Acres

      Include expected yield, profit prediction (in INR per acre), water and fertilizer requirements, best sowing date, risk level, market demand, and expected selling price.
    `;

    try {
      const aiClient = getAIClient();
      if (!aiClient) throw new Error("GEMINI_API_KEY is not configured");
      const response = await aiClient.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              crops: {
                type: Type.ARRAY,
                description: "Top 5 recommended crops",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: "Common name of the crop" },
                    suitability: { type: Type.NUMBER, description: "Confidence / suitability score percentage from 0 to 100" },
                    expectedYield: { type: Type.STRING, description: "Expected yield in tons per acre or quintals per acre" },
                    profit: { type: Type.NUMBER, description: "Expected profit in INR per acre" },
                    waterReq: { type: Type.STRING, description: "Irrigation requirement details" },
                    fertilizer: { type: Type.STRING, description: "Recommended fertilizers and amount" },
                    sowingDate: { type: Type.STRING, description: "Best sowing month or time of year" },
                    riskLevel: { type: Type.STRING, description: "Risk level: Low, Medium, High" },
                    marketDemand: { type: Type.STRING, description: "Market demand level: Low, Medium, High" },
                    expectedSellingPrice: { type: Type.STRING, description: "Expected selling price range in INR per quintal" },
                  },
                  required: [
                    "name",
                    "suitability",
                    "expectedYield",
                    "profit",
                    "waterReq",
                    "fertilizer",
                    "sowingDate",
                    "riskLevel",
                    "marketDemand",
                    "expectedSellingPrice",
                  ],
                },
              },
            },
            required: ["crops"],
          },
        },
      });

      const resultText = response.text || "{}";
      const parsed = JSON.parse(resultText);
      setCachedResponse("recommend-crops", req.body, parsed);
      res.json(parsed);
    } catch (apiError: any) {
      handleApiError("recommend-crops", apiError, getCropRecommendationsFallback(req.body), res);
    }
  } catch (error: any) {
    console.error("Error in recommend-crops:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || "Failed to generate crop recommendations" });
    }
  }
});

// 2. AI Crop Doctor (Disease Diagnosis)
app.post("/api/crop-doctor", async (req: Request, res: Response): Promise<void> => {
  try {
    const cached = getCachedResponse("crop-doctor", req.body);
    if (cached) {
      res.json(cached);
      return;
    }

    if (!checkQuotaCircuitBreaker()) {
      res.json(getCropDoctorFallback(req.body));
      return;
    }

    const { imageBase64, mimeType, voiceDescription, textDescription } = req.body;

    let contents: any[] = [];

    if (imageBase64 && mimeType) {
      contents.push({
        inlineData: {
          mimeType: mimeType,
          data: imageBase64,
        },
      });
    }

    const descriptionText = voiceDescription || textDescription || "Analyze this crop leaf for symptoms.";
    contents.push({
      text: `
        Analyze the provided leaf image/description for crop diseases.
        Details / Description provided by farmer: "${descriptionText}".
        
        Diagnose the disease, provide severity level, cause, clear organic solution, chemical solution, and prevention tips.
      `,
    });

    try {
      const aiClient = getAIClient();
      if (!aiClient) throw new Error("GEMINI_API_KEY is not configured");
      const response = await aiClient.models.generateContent({
        model: MODEL_NAME,
        contents: { parts: contents },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diseaseName: { type: Type.STRING, description: "Scientific or common name of the disease" },
              confidence: { type: Type.NUMBER, description: "Confidence score from 0 to 100" },
              cause: { type: Type.STRING, description: "Root cause of the disease (fungal, bacterial, viral, nutrient deficiency)" },
              symptoms: { type: Type.STRING, description: "Primary visible symptoms" },
              organicSolution: { type: Type.STRING, description: "Organic or traditional treatments and solutions" },
              chemicalSolution: { type: Type.STRING, description: "Chemical pesticide or fertilizer treatments if needed" },
              preventionTips: { type: Type.STRING, description: "Tips to prevent this issue in the future" },
              severityLevel: { type: Type.STRING, description: "Severity: Low, Medium, High" },
            },
            required: [
              "diseaseName",
              "confidence",
              "cause",
              "symptoms",
              "organicSolution",
              "chemicalSolution",
              "preventionTips",
              "severityLevel",
            ],
          },
        },
      });

      const resultText = response.text || "{}";
      const parsed = JSON.parse(resultText);
      setCachedResponse("crop-doctor", req.body, parsed);
      res.json(parsed);
    } catch (apiError: any) {
      handleApiError("crop-doctor", apiError, getCropDoctorFallback(req.body), res);
    }
  } catch (error: any) {
    console.error("Error in crop-doctor:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || "Failed to diagnose crop disease" });
    }
  }
});

// 3. AI Voice Assistant & Multi-turn Chatbot
app.post("/api/voice-assistant", async (req: Request, res: Response): Promise<void> => {
  try {
    const cached = getCachedResponse("voice-assistant", req.body);
    if (cached) {
      res.json(cached);
      return;
    }

    if (!checkQuotaCircuitBreaker()) {
      res.json(getVoiceAssistantFallback(req.body.query, req.body.language));
      return;
    }

    const { query, language, chatHistory } = req.body;
    
    const sysInstruction = `
      You are KrishiMitra, an empathetic, highly knowledgeable agricultural AI voice assistant for Indian farmers.
      The farmer is speaking/writing in ${language || "English"}.
      You must respond in ${language || "English"} language.
      Keep your answer direct, practical, and localized to Indian farming. Avoid fluff.
      Use simple language. If they ask about crop diseases, weather advice, fertilizers, or government schemes, give highly scientific yet easy-to-understand solutions.
    `;

    // Build a clean, valid alternating conversation starting with user and ending with user (query)
    const contents: any[] = [];
    let lastRole: "user" | "model" | null = null;

    if (chatHistory && Array.isArray(chatHistory)) {
      chatHistory.forEach((msg: any) => {
        if (!msg.text || typeof msg.text !== "string" || !msg.text.trim()) return;
        
        const role = msg.role === "user" ? "user" : "model";
        
        // Skip any leading model messages to guarantee contents starts with "user"
        if (contents.length === 0 && role === "model") {
          return;
        }
        
        // Skip consecutive turns of the same role to strictly alternate
        if (role === lastRole) {
          return;
        }
        
        contents.push({
          role: role,
          parts: [{ text: msg.text }],
        });
        lastRole = role;
      });
    }

    // Now append the active user query.
    // If the last message was a user message, we update it to avoid consecutive "user" roles.
    // Otherwise we push a new one.
    if (lastRole === "user") {
      contents[contents.length - 1] = {
        role: "user",
        parts: [{ text: query }],
      };
    } else {
      contents.push({
        role: "user",
        parts: [{ text: query }],
      });
    }

    try {
      const aiClient = getAIClient();
      if (!aiClient) throw new Error("GEMINI_API_KEY is not configured");
      const response = await aiClient.models.generateContent({
        model: MODEL_NAME,
        contents: contents,
        config: {
          systemInstruction: sysInstruction,
        },
      });

      const parsed = { response: response.text };
      setCachedResponse("voice-assistant", req.body, parsed);
      res.json(parsed);
    } catch (apiError: any) {
      handleApiError("voice-assistant", apiError, getVoiceAssistantFallback(query, language), res);
    }
  } catch (error: any) {
    console.error("Error in voice-assistant:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || "Failed to process chat query" });
    }
  }
});

// 4. Weather Intelligence Advisory
app.post("/api/weather-advisory", async (req: Request, res: Response): Promise<void> => {
  try {
    const cached = getCachedResponse("weather-advisory", req.body);
    if (cached) {
      res.json(cached);
      return;
    }

    if (!checkQuotaCircuitBreaker()) {
      res.json(getWeatherAdvisoryFallback(req.body));
      return;
    }

    const { temperature, humidity, windSpeed, rainProbability, uvi } = req.body;

    const prompt = `
      Based on the following weather conditions:
      - Temperature: ${temperature || "32"}°C
      - Humidity: ${humidity || "75"}%
      - Wind Speed: ${windSpeed || "12"} km/h
      - Rain Probability: ${rainProbability || "80"}%
      - UV Index: ${uvi || "8"}

      Analyze agricultural risks and provide irrigation advice and specific smart alerts (e.g., dry spell alerts, heavy rain warnings, frost warnings, pest outbreak risks, heatwave guidelines).
    `;

    try {
      const aiClient = getAIClient();
      if (!aiClient) throw new Error("GEMINI_API_KEY is not configured");
      const response = await aiClient.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              irrigationAdvice: { type: Type.STRING, description: "Specific advice on when and how much to irrigate" },
              alerts: {
                type: Type.ARRAY,
                description: "Alerts related to weather conditions",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING, description: "Type: Heavy Rain, Pest Alert, Heatwave, Dry Spell, etc." },
                    severity: { type: Type.STRING, description: "Severity: Low, Medium, Critical" },
                    message: { type: Type.STRING, description: "Specific warning and action items for the farmer" },
                  },
                  required: ["type", "severity", "message"],
                },
              },
            },
            required: ["irrigationAdvice", "alerts"],
          },
        },
      });

      const resultText = response.text || "{}";
      const parsed = JSON.parse(resultText);
      setCachedResponse("weather-advisory", req.body, parsed);
      res.json(parsed);
    } catch (apiError: any) {
      handleApiError("weather-advisory", apiError, getWeatherAdvisoryFallback(req.body), res);
    }
  } catch (error: any) {
    console.error("Error in weather-advisory:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || "Failed to generate weather advisory" });
    }
  }
});

// 5. SMS Advisory Generator (Multilingual automated alert creator)
app.post("/api/sms-advisory", async (req: Request, res: Response): Promise<void> => {
  try {
    const cached = getCachedResponse("sms-advisory", req.body);
    if (cached) {
      res.json(cached);
      return;
    }

    if (!checkQuotaCircuitBreaker()) {
      res.json(getSmsAdvisoryFallback(req.body));
      return;
    }

    const { triggerType, language, district, village, crops } = req.body;

    const prompt = `
      Generate a short, concise SMS advisory alert for a farmer in India.
      - Type of alert: ${triggerType || "Heavy Rain Alert / Fertilizer Reminder"}
      - Selected language: ${language || "Hindi"}
      - Farm location: ${district}, ${village}
      - Primary crops: ${crops || "Rice / Cotton"}

      The message must be in ${language} language, extremely short (under 160 characters), starting with "KrishiMitra: " and contain actionable advice.
    `;

    try {
      const aiClient = getAIClient();
      if (!aiClient) throw new Error("GEMINI_API_KEY is not configured");
      const response = await aiClient.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
      });

      const parsed = { smsContent: response.text?.trim() };
      setCachedResponse("sms-advisory", req.body, parsed);
      res.json(parsed);
    } catch (apiError: any) {
      handleApiError("sms-advisory", apiError, getSmsAdvisoryFallback(req.body), res);
    }
  } catch (error: any) {
    console.error("Error in sms-advisory:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || "Failed to generate SMS advisory" });
    }
  }
});

// 6. Market Intelligence (Price Prediction & Insights)
app.post("/api/market-insights", async (req: Request, res: Response): Promise<void> => {
  try {
    const cached = getCachedResponse("market-insights", req.body);
    if (cached) {
      res.json(cached);
      return;
    }

    if (!checkQuotaCircuitBreaker()) {
      res.json(getMarketInsightsFallback(req.body));
      return;
    }

    const { cropName, district } = req.body;

    const prompt = `
      Provide market pricing insights and price forecasts for the crop "${cropName || "Paddy / Rice"}" in the district "${district || "Guntur, Andhra Pradesh"}".
      Give current typical market price, Government Minimum Support Price (MSP), demand trend, nearby market names (Mandis), best time to sell, and a 6-month percentage price forecast.
    `;

    try {
      const aiClient = getAIClient();
      if (!aiClient) throw new Error("GEMINI_API_KEY is not configured");
      const response = await aiClient.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cropName: { type: Type.STRING },
              currentPrice: { type: Type.STRING, description: "Current typical price per quintal in INR (e.g. ₹2,100 - ₹2,300)" },
              msp: { type: Type.STRING, description: "Government MSP in INR per quintal" },
              nearbyMarkets: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Nearby Mandis / markets" },
              demandTrend: { type: Type.STRING, description: "Demand status: High, Steady, Slow" },
              bestSellingTime: { type: Type.STRING, description: "AI recommendation on when to sell (e.g. Hold for 2 months, Sell immediately)" },
              priceForecast: {
                type: Type.ARRAY,
                description: "6-month price projection details",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    month: { type: Type.STRING, description: "Month name" },
                    percentageChange: { type: Type.NUMBER, description: "Projected percentage change relative to current price (e.g. +5 or -2)" },
                    expectedPrice: { type: Type.NUMBER, description: "Estimated price in INR per quintal" },
                  },
                  required: ["month", "percentageChange", "expectedPrice"],
                },
              },
            },
            required: ["cropName", "currentPrice", "msp", "nearbyMarkets", "demandTrend", "bestSellingTime", "priceForecast"],
          },
        },
      });

      const resultText = response.text || "{}";
      const parsed = JSON.parse(resultText);
      setCachedResponse("market-insights", req.body, parsed);
      res.json(parsed);
    } catch (apiError: any) {
      handleApiError("market-insights", apiError, getMarketInsightsFallback(req.body), res);
    }
  } catch (error: any) {
    console.error("Error in market-insights:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || "Failed to generate market insights" });
    }
  }
});

// 7. Government Schemes Eligibility & Recommendations
app.post("/api/scheme-eligibility", async (req: Request, res: Response): Promise<void> => {
  try {
    const cached = getCachedResponse("scheme-eligibility", req.body);
    if (cached) {
      res.json(cached);
      return;
    }

    if (!checkQuotaCircuitBreaker()) {
      res.json(getSchemeEligibilityFallback(req.body));
      return;
    }

    const { farmSize, state, district, cropType } = req.body;

    const prompt = `
      List active government agricultural schemes that an Indian farmer with the following details would be eligible for:
      - State/District: ${state || "Andhra Pradesh"} / ${district || "Guntur"}
      - Farm size: ${farmSize || 2} Acres (Marginal/Small/Medium/Large categories)
      - Key Crops: ${cropType || "Rice, Cotton"}

      Recommend schemes (like PM-KISAN, PM Fasal Bima Yojana, Seed/Fertilizer subsidies, Solar Pump subsidy) with brief details, subsidy percentages, and application steps.
    `;

    try {
      const aiClient = getAIClient();
      if (!aiClient) throw new Error("GEMINI_API_KEY is not configured");
      const response = await aiClient.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING, description: "Farmer classification (e.g., Small Farmer, Marginal Farmer)" },
              schemes: {
                type: Type.ARRAY,
                description: "List of eligible schemes",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: "Name of the government scheme" },
                    benefits: { type: Type.STRING, description: "Subsidy amount or physical benefit" },
                    subsidyPercentage: { type: Type.NUMBER, description: "Subsidy percentage from 0 to 100" },
                    eligibility: { type: Type.STRING, description: "Eligibility criteria statement" },
                    howToApply: { type: Type.STRING, description: "Actionable steps to apply" },
                  },
                  required: ["name", "benefits", "subsidyPercentage", "eligibility", "howToApply"],
                },
              },
            },
            required: ["category", "schemes"],
          },
        },
      });

      const resultText = response.text || "{}";
      const parsed = JSON.parse(resultText);
      setCachedResponse("scheme-eligibility", req.body, parsed);
      res.json(parsed);
    } catch (apiError: any) {
      handleApiError("scheme-eligibility", apiError, getSchemeEligibilityFallback(req.body), res);
    }
  } catch (error: any) {
    console.error("Error in scheme-eligibility:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || "Failed to fetch government schemes" });
    }
  }
});

// 8. Farm Health Score Calculator
app.post("/api/farm-health", async (req: Request, res: Response): Promise<void> => {
  try {
    const cached = getCachedResponse("farm-health", req.body);
    if (cached) {
      res.json(cached);
      return;
    }

    if (!checkQuotaCircuitBreaker()) {
      res.json(getFarmHealthFallback(req.body));
      return;
    }

    const { soilPH, nitrogen, phosphorus, potassium, waterAvailability, pestSeverity } = req.body;

    const prompt = `
      Calculate a Farm Health Score (out of 100) based on these telemetry inputs:
      - Soil pH: ${soilPH || 6.5}
      - Nitrogen Level: ${nitrogen || "Medium"}
      - Phosphorus Level: ${phosphorus || "Medium"}
      - Potassium Level: ${potassium || "High"}
      - Water Availability Index: ${waterAvailability || "Sufficient"}
      - Crop Disease/Pest Severity: ${pestSeverity || "Low"}

      Return the detailed breakdown, suggestions to improve, and scores for each segment (soil, water, crop, risk).
    `;

    try {
      const aiClient = getAIClient();
      if (!aiClient) throw new Error("GEMINI_API_KEY is not configured");
      const response = await aiClient.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallScore: { type: Type.NUMBER, description: "Total score from 0 to 100" },
              soilScore: { type: Type.NUMBER, description: "Soil health score from 0 to 100" },
              waterScore: { type: Type.NUMBER, description: "Water resource score from 0 to 100" },
              cropScore: { type: Type.NUMBER, description: "Crop status score from 0 to 100" },
              riskScore: { type: Type.NUMBER, description: "Risk and safety score from 0 to 100" },
              suggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Actionable suggestions to improve the score",
              },
            },
            required: ["overallScore", "soilScore", "waterScore", "cropScore", "riskScore", "suggestions"],
          },
        },
      });

      const resultText = response.text || "{}";
      const parsed = JSON.parse(resultText);
      setCachedResponse("farm-health", req.body, parsed);
      res.json(parsed);
    } catch (apiError: any) {
      handleApiError("farm-health", apiError, getFarmHealthFallback(req.body), res);
    }
  } catch (error: any) {
    console.error("Error in farm-health:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || "Failed to calculate farm health score" });
    }
  }
});

// Serve frontend assets and start full-stack server
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`KrishiMitra server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();

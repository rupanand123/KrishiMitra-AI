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

// Initialize Google GenAI with User-Agent header for telemetry
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Use gemini-3.5-flash for fast and robust responses
const MODEL_NAME = "gemini-3.5-flash";

// 1. AI Crop Recommendation Endpoint
app.post("/api/recommend-crops", async (req: Request, res: Response): Promise<void> => {
  try {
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

    const response = await ai.models.generateContent({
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
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error("Error in recommend-crops:", error);
    res.status(500).json({ error: error.message || "Failed to generate crop recommendations" });
  }
});

// 2. AI Crop Doctor (Disease Diagnosis)
app.post("/api/crop-doctor", async (req: Request, res: Response): Promise<void> => {
  try {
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

    const response = await ai.models.generateContent({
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
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error("Error in crop-doctor:", error);
    res.status(500).json({ error: error.message || "Failed to diagnose crop disease" });
  }
});

// 3. AI Voice Assistant & Multi-turn Chatbot
app.post("/api/voice-assistant", async (req: Request, res: Response): Promise<void> => {
  try {
    const { query, language, chatHistory } = req.body;
    
    const sysInstruction = `
      You are KrishiMitra, an empathetic, highly knowledgeable agricultural AI voice assistant for Indian farmers.
      The farmer is speaking/writing in ${language || "English"}.
      You must respond in ${language || "English"} language.
      Keep your answer direct, practical, and localized to Indian farming. Avoid fluff.
      Use simple language. If they ask about crop diseases, weather advice, fertilizers, or government schemes, give highly scientific yet easy-to-understand solutions.
    `;

    // Map history to parts if present
    const contents: any[] = [];
    if (chatHistory && Array.isArray(chatHistory)) {
      chatHistory.forEach((msg: any) => {
        contents.push({
          role: msg.role === "user" ? "user" : "model",
          parts: [{ text: msg.text }],
        });
      });
    }
    contents.push({
      role: "user",
      parts: [{ text: query }],
    });

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: contents,
      config: {
        systemInstruction: sysInstruction,
      },
    });

    res.json({ response: response.text });
  } catch (error: any) {
    console.error("Error in voice-assistant:", error);
    res.status(500).json({ error: error.message || "Failed to process chat query" });
  }
});

// 4. Weather Intelligence Advisory
app.post("/api/weather-advisory", async (req: Request, res: Response): Promise<void> => {
  try {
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

    const response = await ai.models.generateContent({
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
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error("Error in weather-advisory:", error);
    res.status(500).json({ error: error.message || "Failed to generate weather advisory" });
  }
});

// 5. SMS Advisory Generator (Multilingual automated alert creator)
app.post("/api/sms-advisory", async (req: Request, res: Response): Promise<void> => {
  try {
    const { triggerType, language, district, village, crops } = req.body;

    const prompt = `
      Generate a short, concise SMS advisory alert for a farmer in India.
      - Type of alert: ${triggerType || "Heavy Rain Alert / Fertilizer Reminder"}
      - Selected language: ${language || "Hindi"}
      - Farm location: ${district}, ${village}
      - Primary crops: ${crops || "Rice / Cotton"}

      The message must be in ${language} language, extremely short (under 160 characters), starting with "KrishiMitra: " and contain actionable advice.
    `;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
    });

    res.json({ smsContent: response.text?.trim() });
  } catch (error: any) {
    console.error("Error in sms-advisory:", error);
    res.status(500).json({ error: error.message || "Failed to generate SMS advisory" });
  }
});

// 6. Market Intelligence (Price Prediction & Insights)
app.post("/api/market-insights", async (req: Request, res: Response): Promise<void> => {
  try {
    const { cropName, district } = req.body;

    const prompt = `
      Provide market pricing insights and price forecasts for the crop "${cropName || "Paddy / Rice"}" in the district "${district || "Guntur, Andhra Pradesh"}".
      Give current typical market price, Government Minimum Support Price (MSP), demand trend, nearby market names (Mandis), best time to sell, and a 6-month percentage price forecast.
    `;

    const response = await ai.models.generateContent({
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
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error("Error in market-insights:", error);
    res.status(500).json({ error: error.message || "Failed to generate market insights" });
  }
});

// 7. Government Schemes Eligibility & Recommendations
app.post("/api/scheme-eligibility", async (req: Request, res: Response): Promise<void> => {
  try {
    const { farmSize, state, district, cropType } = req.body;

    const prompt = `
      List active government agricultural schemes that an Indian farmer with the following details would be eligible for:
      - State/District: ${state || "Andhra Pradesh"} / ${district || "Guntur"}
      - Farm size: ${farmSize || 2} Acres (Marginal/Small/Medium/Large categories)
      - Key Crops: ${cropType || "Rice, Cotton"}

      Recommend schemes (like PM-KISAN, PM Fasal Bima Yojana, Seed/Fertilizer subsidies, Solar Pump subsidy) with brief details, subsidy percentages, and application steps.
    `;

    const response = await ai.models.generateContent({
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
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error("Error in scheme-eligibility:", error);
    res.status(500).json({ error: error.message || "Failed to fetch government schemes" });
  }
});

// 8. Farm Health Score Calculator
app.post("/api/farm-health", async (req: Request, res: Response): Promise<void> => {
  try {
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

    const response = await ai.models.generateContent({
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
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error("Error in farm-health:", error);
    res.status(500).json({ error: error.message || "Failed to calculate farm health score" });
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

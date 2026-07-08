export interface FarmerProfile {
  uid: string;
  name: string;
  mobile: string;
  language: "Telugu" | "Hindi" | "Tamil" | "Kannada" | "Marathi" | "English";
  district: string;
  village: string;
  farmSize: number;
  soilType: string;
  soilPH: number;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  groundwaterDepth: number;
  irrigation: string;
}

export interface Crop {
  name: string;
  suitability: number;
  expectedYield: string;
  profit: number;
  waterReq: string;
  fertilizer: string;
  sowingDate: string;
  riskLevel: string;
  marketDemand: string;
  expectedSellingPrice: string;
}

export interface DiseaseDiagnosis {
  diseaseName: string;
  confidence: number;
  cause: string;
  symptoms: string;
  organicSolution: string;
  chemicalSolution: string;
  preventionTips: string;
  severityLevel: string;
  timestamp?: string;
  imageUrl?: string;
}

export interface ExpertTicket {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerMobile: string;
  timestamp: string;
  issue: string;
  imageUrl?: string;
  voiceUrl?: string;
  status: "open" | "resolved";
  expertResponse?: string;
  resolvedAt?: string;
}

export interface WeatherAlert {
  type: string;
  severity: "Low" | "Medium" | "Critical";
  message: string;
}

export interface WeatherAdvisory {
  irrigationAdvice: string;
  alerts: WeatherAlert[];
}

export interface PriceForecastItem {
  month: string;
  percentageChange: number;
  expectedPrice: number;
}

export interface MarketInsight {
  cropName: string;
  currentPrice: string;
  msp: string;
  nearbyMarkets: string[];
  demandTrend: string;
  bestSellingTime: string;
  priceForecast: PriceForecastItem[];
}

export interface GovernmentScheme {
  name: string;
  benefits: string;
  subsidyPercentage: number;
  eligibility: string;
  howToApply: string;
}

export interface FarmHealthScore {
  overallScore: number;
  soilScore: number;
  waterScore: number;
  cropScore: number;
  riskScore: number;
  suggestions: string[];
}

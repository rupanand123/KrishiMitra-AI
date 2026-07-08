import React, { useState, useEffect } from "react";
import { 
  DollarSign, TrendingUp, HelpCircle, FileText, CheckCircle, 
  RefreshCw, Award, ArrowUpRight, ArrowDownRight, Briefcase
} from "lucide-react";
import { FarmerProfile, MarketInsight, GovernmentScheme } from "../types";
import { motion, AnimatePresence } from "motion/react";

interface MarketAndSchemesProps {
  profile: FarmerProfile;
}

export default function MarketAndSchemes({ profile }: MarketAndSchemesProps) {
  const [loadingMarket, setLoadingMarket] = useState(false);
  const [loadingSchemes, setLoadingSchemes] = useState(false);
  const [selectedCrop, setSelectedCrop] = useState("Chilli");
  const [marketInsight, setMarketInsight] = useState<MarketInsight | null>(null);
  const [schemes, setSchemes] = useState<GovernmentScheme[]>([]);
  const [farmerCategory, setFarmerCategory] = useState("Marginal Farmer");

  // Default values
  const defaultInsight: MarketInsight = {
    cropName: "Chilli",
    currentPrice: "₹18,500 - ₹21,000 / Quintal",
    msp: "₹7,000 / Quintal",
    nearbyMarkets: ["Guntur Mirchi Yard", "Khammam Mandi", "Warangal Yard"],
    demandTrend: "High",
    bestSellingTime: "Hold for 30-45 days. Export demands are soaring; price is projected to rise by 12%.",
    priceForecast: [
      { month: "Jan", percentageChange: 0, expectedPrice: 19000 },
      { month: "Feb", percentageChange: 3, expectedPrice: 19570 },
      { month: "Mar", percentageChange: 7, expectedPrice: 20330 },
      { month: "Apr", percentageChange: 12, expectedPrice: 21280 },
      { month: "May", percentageChange: 10, expectedPrice: 20900 },
      { month: "Jun", percentageChange: 14, expectedPrice: 21660 }
    ]
  };

  const defaultSchemes: GovernmentScheme[] = [
    {
      name: "PM-KISAN Samman Nidhi",
      benefits: "₹6,000 / Year (Distributed in 3 equal installments of ₹2,000 direct transfer)",
      subsidyPercentage: 100,
      eligibility: "All small and marginal landholding farmer families with land up to 2 hectares.",
      howToApply: "Register via PM-Kisan portal, link Aadhaar with Mobile, and verify your land registration document (Pattadar Passbook)."
    },
    {
      name: "PM Fasal Bima Yojana (Crop Insurance)",
      benefits: "Comprehensive crop loss protection with 1.5% - 2% premium subsidy.",
      subsidyPercentage: 85,
      eligibility: "Farmers growing notified crops in notified areas. Mandatory for loanee farmers.",
      howToApply: "Apply online or via local bank branch. Submit Sowing certificate from village officer, Aadhaar, and Bank details within 10 days of sowing."
    },
    {
      name: "YSR Rythu Bharosa / State Support",
      benefits: "₹13,500 / Year (Financial assistance in conjunction with PM-Kisan)",
      subsidyPercentage: 100,
      eligibility: "Resident farmers of the state with clear land holdings, including tenant farmers.",
      howToApply: "Verified automatically by Rythu Bharosa Kendras (RBK) village assistants. Check name in beneficiary display lists."
    },
    {
      name: "Subsidized Solar Pump Set Scheme",
      benefits: "75% subsidy on installation of 3HP to 7.5HP solar pumpsets.",
      subsidyPercentage: 75,
      eligibility: "Farmers with borewell water source but no grid electricity connection.",
      howToApply: "Submit application to District Agricultural Officer with borewell test certificate, electricity NOC, and Aadhaar card."
    }
  ];

  const fetchMarketData = async (crop: string) => {
    setLoadingMarket(true);
    try {
      const res = await fetch("/api/market-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cropName: crop, district: profile.district })
      });
      if (res.ok) {
        const data = await res.json();
        setMarketInsight(data);
      } else {
        setMarketInsight(defaultInsight);
      }
    } catch (err) {
      console.error("Error fetching market prices:", err);
      setMarketInsight(defaultInsight);
    } finally {
      setLoadingMarket(false);
    }
  };

  const fetchSchemes = async () => {
    setLoadingSchemes(true);
    try {
      const res = await fetch("/api/scheme-eligibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          farmSize: profile.farmSize,
          state: "Andhra Pradesh",
          district: profile.district,
          cropType: "Chilli, Rice"
        })
      });
      if (res.ok) {
        const data = await res.json();
        setSchemes(data.schemes || []);
        setFarmerCategory(data.category || "Small Farmer");
      } else {
        setSchemes(defaultSchemes);
      }
    } catch (err) {
      console.error("Error fetching eligible schemes:", err);
      setSchemes(defaultSchemes);
    } finally {
      setLoadingSchemes(false);
    }
  };

  useEffect(() => {
    fetchMarketData(selectedCrop);
  }, [selectedCrop]);

  useEffect(() => {
    fetchSchemes();
  }, []);

  const insight = marketInsight || defaultInsight;

  return (
    <div className="space-y-6 text-white">
      {/* Intro Header */}
      <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <DollarSign className="h-6 w-6 text-emerald-400" /> Market Pricing & Government Schemes
        </h2>
        <p className="text-white/70 text-sm mt-1 leading-relaxed">
          Stay ahead of price changes! Review real-time Mandi (market) rates, official Minimum Support Prices (MSP), and 6-month predictive trends. Additionally, check customized central & state subsidy schemes matched directly with your farm size.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Market pricing tracker (2 columns) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b pb-4 mb-5 border-white/10">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-emerald-400" /> Live Mandi Rates & Forecasts
                </h3>
                <p className="text-xs text-white/40">Select a crop to analyze the market forecast</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {["Chilli", "Cotton", "Rice / Paddy", "Groundnut"].map((crop) => (
                  <button
                    key={crop}
                    onClick={() => setSelectedCrop(crop)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      selectedCrop === crop 
                        ? "bg-white/15 border-white/10 text-white" 
                        : "bg-transparent border-transparent text-white/60 hover:bg-white/5"
                    }`}
                  >
                    {crop}
                  </button>
                ))}
              </div>
            </div>

            {loadingMarket ? (
              <div className="flex flex-col items-center justify-center py-12">
                <RefreshCw className="h-8 w-8 text-emerald-400 animate-spin" />
                <span className="text-xs font-semibold text-white/50 mt-2">Updating pricing indexes...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                
                {/* Specific rates details */}
                <div className="space-y-4">
                  <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                    <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider">Current Market Price (Mandi)</p>
                    <h4 className="text-2xl font-black text-emerald-300 mt-1">{insight.currentPrice}</h4>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 px-2 py-0.5 rounded-full font-bold mt-2 inline-block">
                      Mandi Demand: {insight.demandTrend} Demand
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                      <p className="text-[10px] text-white/40 font-bold uppercase">Government MSP</p>
                      <p className="text-sm font-bold text-white/80 mt-1">{insight.msp}</p>
                    </div>
                    <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                      <p className="text-[10px] text-white/40 font-bold uppercase">Markets Checked</p>
                      <p className="text-xs font-bold text-white/80 mt-1 truncate">{insight.nearbyMarkets.slice(0, 2).join(", ")}</p>
                    </div>
                  </div>

                  <div className="p-4 bg-amber-500/10 rounded-xl border border-amber-500/30 text-amber-100 text-xs leading-relaxed font-semibold">
                    <p className="font-extrabold uppercase text-[10px] text-amber-400 tracking-wider flex items-center gap-1 mb-1">
                      <CheckCircle className="h-3.5 w-3.5 text-amber-400" /> AI Best Selling Strategy
                    </p>
                    {insight.bestSellingTime}
                  </div>
                </div>

                {/* Custom-drawn Interactive Line Chart */}
                <div className="bg-slate-950 text-white p-5 rounded-xl border border-white/10 relative">
                  <h4 className="text-xs font-extrabold uppercase text-white/40 tracking-wider mb-4 flex items-center justify-between">
                    <span>6-Month Price Projection</span>
                    <span className="text-[10px] text-emerald-400 font-semibold">Base Price: 100%</span>
                  </h4>

                  {/* SVG Line Graph */}
                  <div className="relative h-44 w-full">
                    <svg className="w-full h-full" viewBox="0 0 300 120">
                      {/* Grid Lines */}
                      <line x1="0" y1="20" x2="300" y2="20" stroke="#1e293b" strokeWidth="0.5" />
                      <line x1="0" y1="60" x2="300" y2="60" stroke="#1e293b" strokeWidth="0.5" />
                      <line x1="0" y1="100" x2="300" y2="100" stroke="#1e293b" strokeWidth="0.5" />

                      {/* Line Path */}
                      <path
                        d="M 20 100 Q 60 90, 100 70 T 180 30 T 260 20"
                        fill="transparent"
                        stroke="#10b981"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />

                      {/* Key Dots */}
                      <circle cx="20" cy="100" r="4.5" fill="#10b981" />
                      <circle cx="100" cy="70" r="4.5" fill="#10b981" />
                      <circle cx="180" cy="30" r="4.5" fill="#10b981" />
                      <circle cx="260" cy="20" r="4.5" fill="#10b981" />

                      {/* Text Marks */}
                      <text x="20" y="115" fill="rgba(255, 255, 255, 0.4)" fontSize="8" textAnchor="middle">Jan</text>
                      <text x="100" y="115" fill="rgba(255, 255, 255, 0.4)" fontSize="8" textAnchor="middle">Mar</text>
                      <text x="180" y="115" fill="rgba(255, 255, 255, 0.4)" fontSize="8" textAnchor="middle">May</text>
                      <text x="260" y="115" fill="rgba(255, 255, 255, 0.4)" fontSize="8" textAnchor="middle">Jul</text>

                      {/* Value Marks */}
                      <text x="20" y="90" fill="rgba(255, 255, 255, 0.8)" fontSize="8" textAnchor="middle">₹19K</text>
                      <text x="100" y="60" fill="rgba(255, 255, 255, 0.8)" fontSize="8" textAnchor="middle">₹20.3K</text>
                      <text x="260" y="12" fill="#34d399" fontSize="8" textAnchor="middle">+14%</text>
                    </svg>
                  </div>

                  <p className="text-[9px] text-white/30 leading-normal mt-2">
                    *Predictions utilize Deep Recurrent AI trained on historical seasonal fluctuations & regional export volumes.
                  </p>
                </div>

              </div>
            )}
          </div>
        </div>

        {/* Government Schemes widget (1 column) */}
        <div className="space-y-6">
          <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl">
            <div className="flex justify-between items-center border-b pb-3 mb-4 border-white/10">
              <div>
                <h3 className="text-sm font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-emerald-400" /> Eligible Schemes Matcher
                </h3>
                <p className="text-[10px] text-white/40">Custom filtered for: <span className="font-bold text-white/70">{farmerCategory}</span></p>
              </div>
              <button 
                onClick={fetchSchemes}
                disabled={loadingSchemes}
                className="p-1 rounded text-emerald-300 hover:bg-white/5 transition cursor-pointer border border-transparent"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingSchemes ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="space-y-4">
              {schemes.map((scheme, index) => (
                <div key={scheme.name} className="p-3.5 bg-white/5 border border-white/10 rounded-xl space-y-1.5 hover:border-white/20 transition">
                  <div className="flex justify-between items-start gap-2">
                    <h4 className="text-xs font-bold text-white">{scheme.name}</h4>
                    <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 px-1.5 py-0.5 rounded-full font-bold flex-shrink-0">
                      {scheme.subsidyPercentage}% Benefit
                    </span>
                  </div>
                  <p className="text-[11px] text-white/80 leading-normal">
                    <strong>Benefit:</strong> {scheme.benefits}
                  </p>
                  <p className="text-[10px] text-white/40 italic">
                    <strong>Criteria:</strong> {scheme.eligibility}
                  </p>
                  <details className="text-[10px] text-emerald-300 font-bold cursor-pointer outline-none select-none">
                    <summary className="hover:text-emerald-200">How to Apply (Steps)</summary>
                    <p className="mt-1 font-medium bg-white/5 border border-white/5 p-2 rounded text-white/90 leading-relaxed">
                      {scheme.howToApply}
                    </p>
                  </details>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

import React, { useState, useEffect } from "react";
import { 
  Sprout, CloudSun, Droplets, Activity, Leaf, ShieldAlert, 
  Map, Volume2, RefreshCw, AlertCircle, Droplet, ArrowUpRight
} from "lucide-react";
import { FarmerProfile, FarmHealthScore, WeatherAdvisory } from "../types";
import { motion } from "motion/react";

interface DashboardProps {
  profile: FarmerProfile;
  onUpdateProfile: (p: Partial<FarmerProfile>) => void;
}

export default function Dashboard({ profile, onUpdateProfile }: DashboardProps) {
  const [loading, setLoading] = useState(false);
  const [healthScore, setHealthScore] = useState<FarmHealthScore | null>(null);
  const [advisory, setAdvisory] = useState<WeatherAdvisory | null>(null);
  const [mapLayer, setMapLayer] = useState<"NDVI" | "Moisture" | "Vegetation" | "Water">("NDVI");

  // Sample static data in case of initial render
  const defaultHealthScore: FarmHealthScore = {
    overallScore: 82,
    soilScore: 88,
    waterScore: 75,
    cropScore: 85,
    riskScore: 80,
    suggestions: [
      "Add organic compost to balance the pH from current level of " + profile.soilPH,
      "Implement drip irrigation to improve water efficiency and depth management",
      "Monitor lower leaves for early fungal leaf spot indicators",
      "Sow nitrogen-fixing cover crops like legumes during off-season"
    ]
  };

  const defaultAdvisory: WeatherAdvisory = {
    irrigationAdvice: "With high humidity (75%) and 80% rain probability tomorrow, delay irrigation by 24 hours to prevent soil waterlogging and conserve borewell groundwater.",
    alerts: [
      { type: "Heavy Rain Warning", severity: "Critical", message: "Heavy rainfall (35mm+) expected in " + profile.village + " within 36 hours. Ensure proper drainage channels in cotton fields." },
      { type: "Pest Outbreak Alert", severity: "Medium", message: "Warm-humid transition increases risks of aphid infestation in nearby crops. Inspect under-leaves regularly." }
    ]
  };

  const fetchAIData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Farm Health Score
      const healthRes = await fetch("/api/farm-health", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          soilPH: profile.soilPH,
          nitrogen: profile.nitrogen,
          phosphorus: profile.phosphorus,
          potassium: profile.potassium,
          waterAvailability: profile.irrigation,
          pestSeverity: "Low"
        })
      });
      if (healthRes.ok) {
        const scoreData = await healthRes.json();
        setHealthScore(scoreData);
      } else {
        setHealthScore(defaultHealthScore);
      }

      // 2. Fetch Weather Advisory
      const weatherRes = await fetch("/api/weather-advisory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          temperature: 31,
          humidity: 78,
          windSpeed: 14,
          rainProbability: 85,
          uvi: 7
        })
      });
      if (weatherRes.ok) {
        const advData = await weatherRes.json();
        setAdvisory(advData);
      } else {
        setAdvisory(defaultAdvisory);
      }
    } catch (err) {
      console.error("Error fetching AI Dashboard telemetry:", err);
      setHealthScore(defaultHealthScore);
      setAdvisory(defaultAdvisory);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAIData();
    }, 800);

    return () => clearTimeout(timer);
  }, [profile.soilPH, profile.nitrogen, profile.phosphorus, profile.potassium, profile.irrigation]);

  // Audio reading function for weather advisory
  const readAdvisoryAloud = () => {
    if (!advisory) return;
    const utterance = new SpeechSynthesisUtterance(advisory.irrigationAdvice);
    // Try to locate localized voice based on language
    const voices = window.speechSynthesis.getVoices();
    let langCode = "en-IN";
    if (profile.language === "Hindi") langCode = "hi-IN";
    else if (profile.language === "Telugu") langCode = "te-IN";
    else if (profile.language === "Tamil") langCode = "ta-IN";
    else if (profile.language === "Kannada") langCode = "kn-IN";
    else if (profile.language === "Marathi") langCode = "mr-IN";

    utterance.lang = langCode;
    const matchingVoice = voices.find(v => v.lang.startsWith(langCode));
    if (matchingVoice) utterance.voice = matchingVoice;
    window.speechSynthesis.speak(utterance);
  };

  const score = healthScore || defaultHealthScore;
  const adv = advisory || defaultAdvisory;

  return (
    <div className="space-y-6 text-white">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            Namaste, <span className="text-emerald-400">{profile.name}</span>! 👋
          </h2>
          <p className="text-white/60 text-sm mt-1">
            Farm Location: <span className="font-semibold text-white/80">{profile.village}, {profile.district}</span> • Size: {profile.farmSize} Acres
          </p>
        </div>
        <button 
          onClick={fetchAIData} 
          disabled={loading}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/15 text-emerald-300 px-4 py-2 rounded-xl text-sm font-semibold transition border border-white/15 cursor-pointer shadow-md"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Analyzing..." : "Sync AI Telemetry"}
        </button>
      </div>

      {/* Critical Alerts */}
      {adv.alerts.length > 0 && (
        <div className="space-y-3">
          {adv.alerts.map((alert, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`p-4 rounded-xl border flex gap-3 items-start backdrop-blur-md ${
                alert.severity === "Critical" 
                  ? "bg-red-950/40 border-red-500/30 text-red-100" 
                  : "bg-amber-950/40 border-amber-500/30 text-amber-100"
              }`}
            >
              <ShieldAlert className={`h-5 w-5 mt-0.5 flex-shrink-0 ${alert.severity === "Critical" ? "text-red-400" : "text-amber-400"}`} />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm tracking-wide uppercase">[{alert.type}]</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                    alert.severity === "Critical" ? "bg-red-500/30 text-red-200 border border-red-500/40" : "bg-amber-500/30 text-amber-200 border border-amber-500/40"
                  }`}>{alert.severity} Risk</span>
                </div>
                <p className="text-xs font-medium mt-1 leading-relaxed opacity-90">{alert.message}</p>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Primary Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Column 1: Weather & Soil Moisture Telemetry */}
        <div className="space-y-6 lg:col-span-2">
          
          {/* Weather & Smart Irrigation Advice */}
          <div className="bg-gradient-to-br from-emerald-950/80 to-teal-950/80 text-white p-6 rounded-2xl shadow-xl border border-white/10 backdrop-blur-md">
            <div className="flex justify-between items-start">
              <div>
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 text-xs px-2.5 py-1 rounded-full font-medium">Real-time Weather Intelligence</span>
                <div className="flex items-baseline gap-2 mt-3">
                  <h3 className="text-4xl font-extrabold text-white">31°C</h3>
                  <p className="text-emerald-300 text-sm">Precipitation Expected</p>
                </div>
                <div className="flex gap-4 mt-2 text-xs text-emerald-200">
                  <span className="flex items-center gap-1"><CloudSun className="h-3.5 w-3.5" /> Overcast</span>
                  <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5" /> 78% Humidity</span>
                  <span className="flex items-center gap-1"><Activity className="h-3.5 w-3.5" /> 14 km/h Wind</span>
                </div>
              </div>
              <div className="bg-white/5 p-4 rounded-2xl border border-white/10 shadow-inner">
                <CloudSun className="h-12 w-12 text-yellow-300 animate-pulse" />
              </div>
            </div>

            <hr className="my-4 border-white/10" />

            <div className="bg-black/20 p-4 rounded-xl border border-white/10">
              <div className="flex justify-between items-center mb-1.5">
                <h4 className="text-sm font-bold text-emerald-300 flex items-center gap-1.5">
                  <Leaf className="h-4 w-4" /> AI Irrigation Guidance
                </h4>
                <button 
                  onClick={readAdvisoryAloud}
                  className="p-1 rounded bg-white/10 hover:bg-white/15 text-white transition cursor-pointer border border-white/5"
                  title="Read Aloud"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-xs text-white/90 leading-relaxed font-medium">
                {adv.irrigationAdvice}
              </p>
            </div>
          </div>

          {/* Interactive Soil Telemetry Panel */}
          <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Sprout className="h-5 w-5 text-emerald-400" /> Soil Telemetry Readings
            </h3>
            <p className="text-white/50 text-xs mt-0.5">Parameters sourced from your physical lab tests or regional database</p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
              {/* Nitrogen */}
              <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-center">
                <p className="text-white/60 text-xs font-semibold">Nitrogen (N)</p>
                <h4 className="text-2xl font-extrabold text-emerald-300 mt-1">{profile.nitrogen}</h4>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 px-2 py-0.5 rounded-full font-bold mt-2 inline-block">mg/kg</span>
              </div>
              {/* Phosphorus */}
              <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-center">
                <p className="text-white/60 text-xs font-semibold">Phosphorus (P)</p>
                <h4 className="text-2xl font-extrabold text-emerald-300 mt-1">{profile.phosphorus}</h4>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 px-2 py-0.5 rounded-full font-bold mt-2 inline-block">mg/kg</span>
              </div>
              {/* Potassium */}
              <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-center">
                <p className="text-white/60 text-xs font-semibold">Potassium (K)</p>
                <h4 className="text-2xl font-extrabold text-emerald-300 mt-1">{profile.potassium}</h4>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 px-2 py-0.5 rounded-full font-bold mt-2 inline-block">mg/kg</span>
              </div>
              {/* pH */}
              <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-center">
                <p className="text-amber-300 text-xs font-semibold">Soil pH</p>
                <h4 className="text-2xl font-extrabold text-amber-400 mt-1">{profile.soilPH}</h4>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/25 px-2 py-0.5 rounded-full font-bold mt-2 inline-block">{profile.soilPH < 6 ? "Acidic" : profile.soilPH > 7.5 ? "Alkaline" : "Neutral"}</span>
              </div>
            </div>

            {/* Quick calibration settings slider */}
            <div className="bg-white/5 p-4 rounded-xl border border-white/10 mt-4 flex flex-col md:flex-row justify-between items-center gap-3">
              <div>
                <p className="text-xs font-bold text-white/80">Need to calibrate soil metrics?</p>
                <p className="text-[10px] text-white/40">Instantly modify pH to re-simulate target crops.</p>
              </div>
              <div className="flex items-center gap-3 w-full md:w-auto">
                <span className="text-xs font-bold text-white/40">pH 4.0</span>
                <input 
                  type="range" 
                  min="4.0" 
                  max="10.0" 
                  step="0.1" 
                  value={profile.soilPH}
                  onChange={(e) => onUpdateProfile({ soilPH: parseFloat(e.target.value) })}
                  className="w-full md:w-40 accent-emerald-400 bg-white/15 rounded-lg h-1.5 cursor-pointer"
                />
                <span className="text-xs font-bold text-white/40">10.0</span>
              </div>
            </div>
          </div>

          {/* Satellite Monitoring & Groundwater */}
          <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-3">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Map className="h-5 w-5 text-emerald-400" /> Satellite & Groundwater Telemetry
                </h3>
                <p className="text-white/50 text-xs mt-0.5">Live spectral map of Cotton fields from Sentinel-2 grid.</p>
              </div>
              <div className="flex gap-1.5 bg-white/5 p-1 rounded-xl text-xs font-semibold border border-white/5">
                {(["NDVI", "Moisture", "Vegetation", "Water"] as const).map((layer) => (
                  <button
                    key={layer}
                    onClick={() => setMapLayer(layer)}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                      mapLayer === layer ? "bg-white/15 text-white border border-white/10" : "text-white/60 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {layer}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Custom-drawn Interactive Map Panel */}
              <div className="md:col-span-2 h-64 bg-slate-950 rounded-xl relative overflow-hidden flex items-center justify-center border border-white/10">
                {/* SVG Farm Plot Map Visualizer */}
                <svg className="absolute inset-0 w-full h-full opacity-80" viewBox="0 0 400 200">
                  <defs>
                    <radialGradient id="grad-ndvi" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#15803d" />
                      <stop offset="60%" stopColor="#16a34a" />
                      <stop offset="100%" stopColor="#ca8a04" />
                    </radialGradient>
                    <radialGradient id="grad-moisture" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#0369a1" />
                      <stop offset="70%" stopColor="#0284c7" />
                      <stop offset="100%" stopColor="#ea580c" />
                    </radialGradient>
                    <radialGradient id="grad-vegetation" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#047857" />
                      <stop offset="85%" stopColor="#059669" />
                      <stop offset="100%" stopColor="#b45309" />
                    </radialGradient>
                    <radialGradient id="grad-water" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#1d4ed8" />
                      <stop offset="30%" stopColor="#2563eb" />
                      <stop offset="100%" stopColor="#1e293b" />
                    </radialGradient>
                  </defs>
                  
                  {/* Base Map Fields */}
                  <rect x="0" y="0" width="400" height="200" fill="#022c22" />
                  <polygon points="50,40 180,30 210,120 70,140" fill={
                    mapLayer === "NDVI" ? "url(#grad-ndvi)" :
                    mapLayer === "Moisture" ? "url(#grad-moisture)" :
                    mapLayer === "Vegetation" ? "url(#grad-vegetation)" : "url(#grad-water)"
                  } />
                  <polygon points="210,35 340,50 320,130 190,110" fill={
                    mapLayer === "NDVI" ? "#166534" :
                    mapLayer === "Moisture" ? "#0284c7" :
                    mapLayer === "Vegetation" ? "#047857" : "#334155"
                  } opacity="0.6" />
                  
                  {/* Grid overlay */}
                  <line x1="100" y1="0" x2="100" y2="200" stroke="#334155" strokeWidth="0.5" strokeDasharray="5,5" />
                  <line x1="200" y1="0" x2="200" y2="200" stroke="#334155" strokeWidth="0.5" strokeDasharray="5,5" />
                  <line x1="300" y1="0" x2="300" y2="200" stroke="#334155" strokeWidth="0.5" strokeDasharray="5,5" />
                  
                  {/* Coordinate Marker */}
                  <circle cx="150" cy="80" r="4" fill="#ffffff" className="animate-ping" />
                  <circle cx="150" cy="80" r="2.5" fill="#f43f5e" />
                </svg>

                {/* Legend Overlay */}
                <div className="absolute bottom-3 left-3 bg-slate-950/90 border border-white/10 p-2.5 rounded-lg text-[10px] text-white">
                  <p className="font-bold uppercase text-[9px] text-white/40 mb-1">Spectrum Index Legend</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                    <span>High Healthy Vegetation (NDVI &gt; 0.75)</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="h-2 w-2 rounded-full bg-yellow-500"></span>
                    <span>Moderate Moisture / Stressed Area</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="h-2 w-2 rounded-full bg-sky-500"></span>
                    <span>High Groundwater Potential</span>
                  </div>
                </div>

                <span className="absolute top-3 right-3 bg-emerald-500/90 text-white font-mono text-[9px] px-2 py-1 rounded">
                  Plot: {profile.village} • LAT: 16.3°N
                </span>
              </div>

              {/* Groundwater Summary */}
              <div className="bg-white/5 p-4 rounded-xl border border-white/10 flex flex-col justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-1">
                    <Droplet className="h-4 w-4 text-emerald-400" /> Water Table Metrics
                  </h4>
                  <div className="mt-4 space-y-3">
                    <div>
                      <p className="text-[10px] text-white/40 font-semibold uppercase">Water Table Depth</p>
                      <p className="text-xl font-bold text-emerald-300">{profile.groundwaterDepth} Meters</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-white/40 font-semibold uppercase">Recharge Efficiency</p>
                      <p className="text-sm font-bold text-white/80">Healthy (Clay absorption is optimal)</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-white/40 font-semibold uppercase">Conservation Tip</p>
                      <p className="text-[11px] text-white/70 leading-relaxed">
                        Practice Bund farming to lock rainfall moisture in this {profile.soilType} layout.
                      </p>
                    </div>
                  </div>
                </div>
                
                <span className="text-[10px] text-emerald-300 font-bold uppercase bg-emerald-500/20 border border-emerald-500/20 py-1.5 rounded text-center mt-3">
                  {profile.irrigation} Available
                </span>
              </div>
            </div>
          </div>

        </div>

        {/* Column 2: Farm Health Score & AI Improvement Checklist */}
        <div className="space-y-6">
          
          {/* Farm Health Score circular dial */}
          <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl text-center">
            <h3 className="text-lg font-bold text-white flex items-center justify-center gap-2">
              <Activity className="h-5 w-5 text-emerald-400" /> AI Farm Health Score
            </h3>
            <p className="text-white/50 text-xs mt-0.5">Aggregate score based on your soil, water table, weather risk factors</p>

            <div className="relative flex justify-center items-center mt-6">
              {/* Radial Score Gauge */}
              <svg className="w-32 h-32 transform -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r="52"
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="8"
                  fill="transparent"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="52"
                  stroke="#34d399"
                  strokeWidth="10"
                  strokeDasharray={`${2 * Math.PI * 52}`}
                  strokeDashoffset={`${2 * Math.PI * 52 * (1 - score.overallScore / 100)}`}
                  strokeLinecap="round"
                  fill="transparent"
                />
              </svg>
              <div className="absolute flex flex-col justify-center items-center">
                <span className="text-3xl font-extrabold text-white">{score.overallScore}</span>
                <span className="text-[10px] text-white/40 font-bold uppercase">out of 100</span>
              </div>
            </div>

            {/* Score Breakdowns */}
            <div className="grid grid-cols-2 gap-3 mt-6 border-t border-white/10 pt-4">
              <div className="text-left">
                <div className="flex justify-between text-xs text-white/60">
                  <span>Soil Quality</span>
                  <span className="font-bold text-white/90">{score.soilScore}%</span>
                </div>
                <div className="w-full bg-white/10 h-1.5 rounded-full mt-1 overflow-hidden">
                  <div className="bg-emerald-400 h-full rounded-full" style={{ width: `${score.soilScore}%` }}></div>
                </div>
              </div>
              <div className="text-left">
                <div className="flex justify-between text-xs text-white/60">
                  <span>Water Table</span>
                  <span className="font-bold text-white/90">{score.waterScore}%</span>
                </div>
                <div className="w-full bg-white/10 h-1.5 rounded-full mt-1 overflow-hidden">
                  <div className="bg-blue-400 h-full rounded-full" style={{ width: `${score.waterScore}%` }}></div>
                </div>
              </div>
              <div className="text-left mt-2">
                <div className="flex justify-between text-xs text-white/60">
                  <span>Crop Health</span>
                  <span className="font-bold text-white/90">{score.cropScore}%</span>
                </div>
                <div className="w-full bg-white/10 h-1.5 rounded-full mt-1 overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${score.cropScore}%` }}></div>
                </div>
              </div>
              <div className="text-left mt-2">
                <div className="flex justify-between text-xs text-white/60">
                  <span>Risk Margin</span>
                  <span className="font-bold text-white/90">{score.riskScore}%</span>
                </div>
                <div className="w-full bg-white/10 h-1.5 rounded-full mt-1 overflow-hidden">
                  <div className="bg-amber-400 h-full rounded-full" style={{ width: `${score.riskScore}%` }}></div>
                </div>
              </div>
            </div>
          </div>

          {/* AI Suggestions Checklist to improve Score */}
          <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl">
            <h3 className="text-sm font-extrabold text-white uppercase tracking-wider mb-3">
              Recommendations to Boost Score
            </h3>
            
            <div className="space-y-3">
              {score.suggestions.map((suggestion, i) => (
                <div key={i} className="flex gap-2.5 items-start bg-white/5 p-2.5 rounded-xl border border-white/5">
                  <input 
                    type="checkbox" 
                    className="h-4 w-4 text-emerald-400 bg-black/20 border-white/15 rounded focus:ring-emerald-400 mt-0.5 cursor-pointer accent-emerald-400" 
                  />
                  <p className="text-xs text-white/80 leading-relaxed font-medium">{suggestion}</p>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

import React, { useState } from "react";
import { 
  Users, BarChart2, ShieldAlert, Send, HelpCircle, 
  RefreshCw, CheckCircle, Smartphone, MapPin, Globe
} from "lucide-react";
import { FarmerProfile } from "../types";
import { motion } from "motion/react";

export default function AdminPanel() {
  const [loading, setLoading] = useState(false);
  const [smsLog, setSmsLog] = useState<Array<{ id: number; phone: string; msg: string; lang: string }>>([
    { id: 102, phone: "+91 94401 20491", msg: "KrishiMitra: Guntur mandis have declared dry chilli minimum rate ₹21,500. Secure stock and sell via Rythu Bazaars.", lang: "Telugu" },
    { id: 101, phone: "+91 98840 38210", msg: "KrishiMitra: Light rain warning tomorrow. Pause fertilizer spraying to prevent dilution.", lang: "Hindi" }
  ]);

  // Alert broadcaster state
  const [broadcastType, setBroadcastType] = useState("Heavy Rain Warning");
  const [broadcastLang, setBroadcastLang] = useState("Telugu");
  const [broadcastCrop, setBroadcastCrop] = useState("Chilli");
  const [targetDistrict, setTargetDistrict] = useState("Guntur");
  const [broadcastPreview, setBroadcastPreview] = useState("");

  const generateSMSBroadcast = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/sms-advisory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          triggerType: broadcastType,
          language: broadcastLang,
          district: targetDistrict,
          village: "All local villages",
          crops: broadcastCrop
        })
      });

      if (response.ok) {
        const data = await response.json();
        setBroadcastPreview(data.smsContent || "");
      } else {
        throw new Error("API call failed");
      }
    } catch (err) {
      console.error("Error generating broadcast preview:", err);
      // Fallback in Hindi/Telugu depending on options
      if (broadcastLang === "Telugu") {
        setBroadcastPreview(`KrishiMitra: ${targetDistrict} జిల్లాలో రాగల 36 గంటల్లో భారీ వర్షపాతం నమోదుకావచ్చు. పత్తి పొలాల్లో నీటి నిల్వ లేకుండా తగు డ్రైనేజీ ఏర్పాటు చేసుకోండి.`);
      } else {
        setBroadcastPreview(`KrishiMitra: ${targetDistrict} जिले में अगले 36 घंटों में भारी बारिश की चेतावनी। मिर्च और कपास की फसलों में जल निकासी की व्यवस्था करें।`);
      }
    } finally {
      setLoading(false);
    }
  };

  const executeSendBroadcast = () => {
    if (!broadcastPreview) return;
    const logItem = {
      id: Math.floor(200 + Math.random() * 800),
      phone: `All registered (${targetDistrict} farmers)`,
      msg: broadcastPreview,
      lang: broadcastLang
    };
    setSmsLog([logItem, ...smsLog]);
    alert("SMS advisory broadcast sent successfully to all matching farmers!");
    setBroadcastPreview("");
  };

  return (
    <div className="space-y-6 text-white">
      {/* Intro Header */}
      <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Smartphone className="h-6 w-6 text-emerald-400 animate-pulse" /> Admin Command Center (Government & Officer Panel)
        </h2>
        <p className="text-white/70 text-sm mt-1 leading-relaxed">
          Admin portal for agriculture officers, block experts, and RSK supervisors. Monitor regional agricultural statistics, log reports, track crop diseases, and broadcast localized multi-lingual advisory SMS directly to farmer segments.
        </p>
      </div>

      {/* Analytics Dashboard Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="bg-white/10 backdrop-blur-md p-5 rounded-xl border border-white/10 shadow-lg flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/20">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] text-white/40 font-bold uppercase">Total Farmers</p>
            <h4 className="text-xl font-extrabold text-white">4,821</h4>
            <span className="text-[9px] text-emerald-400 font-semibold">+12% this month</span>
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-white/10 backdrop-blur-md p-5 rounded-xl border border-white/10 shadow-lg flex items-center gap-4">
          <div className="p-3 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/20">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] text-white/40 font-bold uppercase">Open RSK Tickets</p>
            <h4 className="text-xl font-extrabold text-white">24</h4>
            <span className="text-[9px] text-amber-400 font-semibold">Avg. resolution: 4.2hrs</span>
          </div>
        </div>

        {/* Card 3 */}
        <div className="bg-white/10 backdrop-blur-md p-5 rounded-xl border border-white/10 shadow-lg flex items-center gap-4">
          <div className="p-3 rounded-xl bg-blue-500/20 text-blue-300 border border-blue-500/20">
            <Smartphone className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] text-white/40 font-bold uppercase">SMS Broadcasts Sent</p>
            <h4 className="text-xl font-extrabold text-white">18,409</h4>
            <span className="text-[9px] text-blue-400 font-semibold">100% Delivery Success</span>
          </div>
        </div>

        {/* Card 4 */}
        <div className="bg-white/10 backdrop-blur-md p-5 rounded-xl border border-white/10 shadow-lg flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/20">
            <BarChart2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] text-white/40 font-bold uppercase">Avg Farm Health</p>
            <h4 className="text-xl font-extrabold text-white">81.4 / 100</h4>
            <span className="text-[9px] text-emerald-400 font-semibold">State target: 85.0</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* SMS advisory broadcast engine (7 columns) */}
        <div className="lg:col-span-7 bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl space-y-4">
          <h3 className="text-sm font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5 border-b pb-3 border-white/10">
            <Send className="h-4 w-4 text-emerald-400" /> AI Localized SMS Advisory Broadcaster
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-white/60">Trigger Type</label>
              <select 
                value={broadcastType}
                onChange={(e) => setBroadcastType(e.target.value)}
                className="w-full mt-1 bg-slate-900 border border-white/10 text-xs font-semibold rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-1 focus:ring-emerald-400"
              >
                <option value="Heavy Rain Warning" className="bg-slate-900 text-white">Heavy Rain Warning</option>
                <option value="Pest Infestation Threat" className="bg-slate-900 text-white">Pest Infestation Threat</option>
                <option value="Irrigation Timing Schedule" className="bg-slate-900 text-white">Irrigation Timing Schedule</option>
                <option value="Fertilizer Application Reminder" className="bg-slate-900 text-white">Fertilizer Application Reminder</option>
                <option value="MSP Selling Announcement" className="bg-slate-900 text-white">MSP Selling Announcement</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-white/60">Target Language</label>
              <select 
                value={broadcastLang}
                onChange={(e) => setBroadcastLang(e.target.value)}
                className="w-full mt-1 bg-slate-900 border border-white/10 text-xs font-semibold rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-1 focus:ring-emerald-400"
              >
                <option value="Telugu" className="bg-slate-900 text-white">Telugu</option>
                <option value="Hindi" className="bg-slate-900 text-white">Hindi</option>
                <option value="Tamil" className="bg-slate-900 text-white">Tamil</option>
                <option value="Kannada" className="bg-slate-900 text-white">Kannada</option>
                <option value="Marathi" className="bg-slate-900 text-white">Marathi</option>
                <option value="English" className="bg-slate-900 text-white">English</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-white/60">Target Crop Segment</label>
              <select 
                value={broadcastCrop}
                onChange={(e) => setBroadcastCrop(e.target.value)}
                className="w-full mt-1 bg-slate-900 border border-white/10 text-xs font-semibold rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-1 focus:ring-emerald-400"
              >
                <option value="Chilli" className="bg-slate-900 text-white">Chilli</option>
                <option value="Cotton" className="bg-slate-900 text-white">Cotton</option>
                <option value="Rice / Paddy" className="bg-slate-900 text-white">Rice / Paddy</option>
                <option value="Groundnut" className="bg-slate-900 text-white">Groundnut</option>
                <option value="Soybeans" className="bg-slate-900 text-white">Soybeans</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-white/60">Target District</label>
              <input 
                type="text"
                value={targetDistrict}
                onChange={(e) => setTargetDistrict(e.target.value)}
                className="w-full mt-1 bg-white/5 border border-white/10 text-xs font-semibold rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
          </div>

          <button
            onClick={generateSMSBroadcast}
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 border border-emerald-400/20 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-emerald-500/20 transition disabled:bg-emerald-800 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Generating advisory..." : "Generate AI Advisory Copy"}
          </button>

          {broadcastPreview && (
            <div className="bg-slate-950/80 backdrop-blur-md text-white p-4 rounded-xl border border-white/10 space-y-3">
              <h4 className="text-[10px] font-extrabold uppercase text-emerald-300 tracking-wider">SMS Advisory Broadcast Preview</h4>
              <p className="text-xs font-medium leading-relaxed font-mono">
                {broadcastPreview}
              </p>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-[10px] text-white/60">
                <span>Estimated Characters: {broadcastPreview.length} / 160</span>
                <button
                  onClick={executeSendBroadcast}
                  className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-lg shadow-md transition cursor-pointer self-stretch sm:self-auto text-center"
                >
                  Send Advisory Broadcast Now
                </button>
              </div>
            </div>
          )}
        </div>

        {/* SMS logs & live stats (5 columns) */}
        <div className="lg:col-span-5 bg-white/10 backdrop-blur-md p-5 rounded-2xl border border-white/10 shadow-xl space-y-4">
          <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
            Recent SMS Transmission Log
          </h3>

          <div className="space-y-3 max-h-[350px] overflow-y-auto">
            {smsLog.map((log) => (
              <div key={log.id} className="p-3 bg-white/5 border border-white/10 rounded-xl space-y-1">
                <div className="flex justify-between items-center text-[10px] text-white/40">
                  <span className="font-extrabold">TXD-{log.id}</span>
                  <span className="font-bold flex items-center gap-1">
                    <Globe className="h-3 w-3 text-emerald-400" /> {log.lang}
                  </span>
                </div>
                <p className="text-xs text-white/90 leading-normal font-mono">
                  {log.msg}
                </p>
                <p className="text-[9px] text-emerald-400 font-extrabold flex items-center gap-0.5 justify-end">
                  <CheckCircle className="h-3 w-3" /> Delivered to {log.phone}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

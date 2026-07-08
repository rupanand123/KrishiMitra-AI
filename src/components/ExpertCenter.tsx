import React, { useState } from "react";
import { 
  MessageSquare, Mic, Volume2, Send, Plus, Upload, 
  HelpCircle, CheckCircle, RefreshCw, Clock, Image, ArrowRight
} from "lucide-react";
import { FarmerProfile, ExpertTicket } from "../types";
import { motion, AnimatePresence } from "motion/react";

interface ExpertCenterProps {
  profile: FarmerProfile;
}

export default function ExpertCenter({ profile }: ExpertCenterProps) {
  const [chatLanguage, setChatLanguage] = useState<FarmerProfile["language"]>(profile.language);
  const [chatbotQuery, setChatbotQuery] = useState("");
  const [chatHistory, setChatHistory] = useState<Array<{ role: "user" | "model"; text: string }>>([
    { 
      role: "model", 
      text: "Hello! As your KrishiMitra Assistant, I'm providing this localized guidance since the main Gemini server is experiencing high traffic:\n\n1. **Crop Selection & Seeding**: Open the 'AI Crop Planner' to calculate seed quantities, costs, and a detailed step-by-step fertilizer calendar for your land.\n\n2. **Crop Diseases**: For leaf spots, rust, or wilts, capture a photo and upload it to 'AI Crop Doctor'. A quick organic remedy is spraying 1% Neem Oil mixed with water.\n\n3. **Mandi Rates & Schemes**: Tap the 'Market & Schemes' tab to examine live Mandi pricing forecasts and find government subsidies tailored specifically to your farm size.\n\nWhat specific crop or issue are you working on today?"
    }
  ]);
  const [chatLoading, setChatLoading] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);

  // Helper to render bold text and multi-line breaks beautifully
  const renderMessageText = (text: string) => {
    return text.split("\n").map((line, lineIdx) => {
      const parts = line.split(/(\*\*.*?\*\*)/g);
      return (
        <div key={lineIdx} className={line.trim() === "" ? "h-2" : "min-h-[1.25rem]"}>
          {parts.map((part, partIdx) => {
            if (part.startsWith("**") && part.endsWith("**")) {
              return (
                <strong key={partIdx} className="font-extrabold text-emerald-300">
                  {part.slice(2, -2)}
                </strong>
              );
            }
            return part;
          })}
        </div>
      );
    });
  };

  // Tickets states
  const [tickets, setTickets] = useState<ExpertTicket[]>([
    {
      id: "TKT-1049",
      farmerId: profile.uid,
      farmerName: profile.name,
      farmerMobile: profile.mobile,
      timestamp: "2026-07-06T14:32:00Z",
      issue: "My black cotton soil is drying up very fast and cracking in some corners. What can I do to retain moisture before sowing Chillies?",
      status: "resolved",
      expertResponse: "Namaste! For Guntur black cotton soil, clay density is high. Add 4-5 tons of farmyard manure (FYM) or green compost per acre to lock water structure. Avoid deep tillage during extreme heat to prevent capillary evaporation.",
      resolvedAt: "2026-07-06T18:15:00Z"
    },
    {
      id: "TKT-1082",
      farmerId: profile.uid,
      farmerName: profile.name,
      farmerMobile: profile.mobile,
      timestamp: "2026-07-07T10:15:00Z",
      issue: "Yellow mosaic patches are forming on some lower soybean leaves. Please review my uploaded photo.",
      status: "open"
    }
  ]);

  const [newIssue, setNewIssue] = useState("");
  const [ticketFile, setTicketFile] = useState<string | null>(null);

  // Handlers for Multi-turn Chatbot with voice TTS
  const handleSendMessage = async () => {
    if (!chatbotQuery.trim()) return;
    const userMsg = chatbotQuery;
    setChatbotQuery("");

    const updatedHistory = [...chatHistory, { role: "user" as const, text: userMsg }];
    setChatHistory(updatedHistory);
    setChatLoading(true);

    try {
      const response = await fetch("/api/voice-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: userMsg,
          language: chatLanguage,
          chatHistory: updatedHistory.slice(-5) // Pass recent conversations for context
        })
      });

      if (response.ok) {
        const data = await response.json();
        setChatHistory([...updatedHistory, { role: "model" as const, text: data.response }]);
      } else {
        throw new Error("Chat assistant API failed");
      }
    } catch (err) {
      console.error("Error in AI Chat:", err);
      // Fallback
      setChatHistory([
        ...updatedHistory,
        { role: "model" as const, text: "I apologize, my satellite server is slightly congested. Try checking your internet connectivity, or ask me about organic urea alternatives!" }
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // Sound reading text function
  const playTTS = (text: string) => {
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    let langCode = "en-IN";
    if (chatLanguage === "Hindi") langCode = "hi-IN";
    else if (chatLanguage === "Telugu") langCode = "te-IN";
    else if (chatLanguage === "Tamil") langCode = "ta-IN";
    else if (chatLanguage === "Kannada") langCode = "kn-IN";
    else if (chatLanguage === "Marathi") langCode = "mr-IN";

    utterance.lang = langCode;
    const voice = voices.find(v => v.lang.startsWith(langCode));
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  };

  // Browser Web Speech recognition
  const runVoiceRecognizer = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Browser Speech to text not supported");
      return;
    }

    const rec = new SpeechRecognition();
    let langCode = "en-IN";
    if (chatLanguage === "Hindi") langCode = "hi-IN";
    else if (chatLanguage === "Telugu") langCode = "te-IN";
    else if (chatLanguage === "Tamil") langCode = "ta-IN";
    else if (chatLanguage === "Kannada") langCode = "kn-IN";
    else if (chatLanguage === "Marathi") langCode = "mr-IN";

    rec.lang = langCode;
    rec.onstart = () => {
      setVoiceActive(true);
      setChatbotQuery("Listening to your voice...");
    };
    rec.onresult = (e: any) => {
      const txt = e.results[0][0].transcript;
      setChatbotQuery(txt);
    };
    rec.onend = () => {
      setVoiceActive(false);
    };
    rec.start();
  };

  // Raised ticket submissions
  const handleRaiseTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIssue.trim()) return;

    const tkt: ExpertTicket = {
      id: `TKT-${Math.floor(1000 + Math.random() * 9000)}`,
      farmerId: profile.uid,
      farmerName: profile.name,
      farmerMobile: profile.mobile,
      timestamp: new Date().toISOString(),
      issue: newIssue,
      status: "open",
      imageUrl: ticketFile || undefined
    };

    setTickets([tkt, ...tickets]);
    setNewIssue("");
    setTicketFile(null);
  };

  return (
    <div className="space-y-6 text-white">
      {/* Intro Header */}
      <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <MessageSquare className="h-6 w-6 text-emerald-400" /> Interactive AI Assistant & Expert consultation
        </h2>
        <p className="text-white/70 text-sm mt-1 leading-relaxed">
          Ask KrishiMitra AI any question or submit a formal support ticket to agriculture officers at the local Rythu Seva Kendra.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Chatbot section (7 columns) */}
        <div className="lg:col-span-7 bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 shadow-xl flex flex-col h-[520px] overflow-hidden">
          {/* Top Chat Bar */}
          <div className="bg-white/5 px-5 py-4 border-b border-white/10 flex justify-between items-center flex-shrink-0">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping"></span>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">KrishiMitra Voice AI Chatbot</h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-white/40">Language:</span>
              <select 
                value={chatLanguage} 
                onChange={(e) => setChatLanguage(e.target.value as any)}
                className="bg-slate-900 border border-white/10 text-xs font-bold rounded-lg px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-emerald-400 text-white"
              >
                <option value="English" className="bg-slate-900 text-white">English</option>
                <option value="Hindi" className="bg-slate-900 text-white">Hindi</option>
                <option value="Telugu" className="bg-slate-900 text-white">Telugu</option>
                <option value="Tamil" className="bg-slate-900 text-white">Tamil</option>
                <option value="Kannada" className="bg-slate-900 text-white">Kannada</option>
                <option value="Marathi" className="bg-slate-900 text-white">Marathi</option>
              </select>
            </div>
          </div>

          {/* Messages Lists */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {chatHistory.map((msg, i) => (
              <div 
                key={i} 
                className={`flex gap-2 max-w-[85%] ${msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                <div className={`p-3.5 rounded-2xl text-xs font-semibold leading-relaxed relative group ${
                  msg.role === "user" 
                    ? "bg-emerald-500 text-white rounded-br-none" 
                    : "bg-white/5 text-white rounded-bl-none border border-white/10"
                }`}>
                  <div className="space-y-1">{renderMessageText(msg.text)}</div>
                  
                  {/* Speaker audio playback */}
                  {msg.role === "model" && (
                    <button 
                      onClick={() => playTTS(msg.text)}
                      className="absolute bottom-2 right-2 p-1 bg-white/10 hover:bg-white/20 rounded text-emerald-300 shadow-xs opacity-0 group-hover:opacity-100 transition cursor-pointer border border-white/10"
                      title="Speak Aloud"
                    >
                      <Volume2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 p-3 rounded-2xl w-32 mr-auto text-xs text-white/60 font-semibold animate-pulse">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                <span>AI thinking...</span>
              </div>
            )}
          </div>

          {/* Input text send area */}
          <div className="p-4 border-t border-white/10 bg-white/5 flex-shrink-0 flex gap-2.5 items-center">
            <button
              onClick={runVoiceRecognizer}
              className={`p-3 rounded-xl border transition cursor-pointer ${
                voiceActive 
                  ? "bg-red-600 border-red-600 text-white animate-pulse" 
                  : "bg-white/5 border-white/10 text-emerald-400 hover:bg-white/10"
              }`}
              title="Record Voice Note"
            >
              <Mic className="h-4 w-4" />
            </button>

            <input 
              type="text" 
              placeholder="Ask a question or record voice..."
              value={chatbotQuery}
              onChange={(e) => setChatbotQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-400 text-white"
            />

            <button
              onClick={handleSendMessage}
              disabled={chatLoading || !chatbotQuery.trim()}
              className="p-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl shadow-lg shadow-emerald-500/20 border border-emerald-400/20 transition disabled:bg-emerald-800 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Expert consultation (5 columns) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Ticket raising Form */}
          <div className="bg-white/10 backdrop-blur-md p-5 rounded-2xl border border-white/10 shadow-xl">
            <h3 className="text-sm font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5 border-b pb-3 mb-4 border-white/10">
              <Plus className="h-4 w-4 text-emerald-400" /> Raise Rythu Seva Ticket
            </h3>

            <form onSubmit={handleRaiseTicket} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-white/60">Describe Crop Problem / Query</label>
                <textarea 
                  placeholder="Detail your leaf patch patterns, soil condition, or loan doubts..."
                  required
                  value={newIssue}
                  onChange={(e) => setNewIssue(e.target.value)}
                  rows={3}
                  className="w-full mt-1.5 bg-white/5 border border-white/10 rounded-xl p-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-400 text-white"
                />
              </div>

              {/* Upload image to ticket mock */}
              <div className="flex gap-3">
                <label className="flex-1 border border-dashed border-white/20 hover:border-emerald-400 rounded-xl p-2.5 flex items-center justify-center gap-1.5 text-xs text-white/80 font-semibold cursor-pointer bg-white/5 transition">
                  <Image className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Attach Photo</span>
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={(e) => setTicketFile("https://images.unsplash.com/photo-1597250861262-42128b51865b?auto=format&fit=crop&q=80&w=400")} 
                    className="hidden" 
                  />
                </label>
                {ticketFile && (
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 px-2.5 py-2 rounded-xl font-bold flex items-center">
                    Image Attached!
                  </span>
                )}
              </div>

              <button
                type="submit"
                className="w-full bg-emerald-500 hover:bg-emerald-600 border border-emerald-400/20 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-emerald-500/20 transition text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Submit Consultation Request <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>

          {/* Previous Tickets List */}
          <div className="bg-white/10 backdrop-blur-md p-5 rounded-2xl border border-white/10 shadow-xl space-y-4 max-h-[300px] overflow-y-auto">
            <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
              Previous Support Tickets
            </h3>

            <div className="space-y-3">
              {tickets.map((tkt) => (
                <div key={tkt.id} className="p-3 bg-white/5 border border-white/10 rounded-xl space-y-2">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-extrabold text-white/50">{tkt.id}</span>
                    <span className={`px-2 py-0.5 rounded-full font-bold uppercase border ${
                      tkt.status === "resolved" 
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/25" 
                        : "bg-amber-500/20 text-amber-300 border-amber-500/25 animate-pulse"
                    }`}>
                      {tkt.status}
                    </span>
                  </div>

                  <p className="text-xs text-white/90 font-medium leading-relaxed">
                    {tkt.issue}
                  </p>

                  {tkt.expertResponse && (
                    <div className="bg-emerald-500/10 p-2.5 rounded border border-emerald-500/20 text-[11px] text-white/95 leading-normal">
                      <p className="font-bold text-emerald-300">Expert Response (Rythu Officer):</p>
                      <p className="mt-1">{tkt.expertResponse}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

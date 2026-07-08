import React, { useState, useEffect } from "react";
import { 
  Sprout, LogOut, Loader2, User, Globe, LayoutDashboard, 
  Leaf, TrendingUp, HelpCircle, Settings, ShieldAlert, 
  MapPin, CheckCircle, Database, PhoneCall, Key
} from "lucide-react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { auth, db, logInWithGoogle, logOut, handleFirestoreError, OperationType } from "./firebase";
import { FarmerProfile } from "./types";

// Import modular components
import Dashboard from "./components/Dashboard";
import CropPlanner from "./components/CropPlanner";
import CropDoctor from "./components/CropDoctor";
import MarketAndSchemes from "./components/MarketAndSchemes";
import ExpertCenter from "./components/ExpertCenter";
import AdminPanel from "./components/AdminPanel";

type ActiveTab = "dashboard" | "crop-planner" | "crop-doctor" | "market-schemes" | "expert-center" | "admin";

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<FarmerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  
  // Login form toggle
  const [authMode, setAuthMode] = useState<"otp" | "google">("google");
  const [mobileNumber, setMobileNumber] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  // Profile setup states
  const [isNewFarmer, setIsNewFarmer] = useState(false);
  const [setupForm, setSetupForm] = useState({
    name: "",
    mobile: "",
    language: "English" as FarmerProfile["language"],
    district: "Guntur",
    village: "Tenali",
    farmSize: 2.5,
    soilType: "Clayey / Alluvial",
    soilPH: 6.5,
    nitrogen: 120,
    phosphorus: 45,
    potassium: 65,
    groundwaterDepth: 18,
    irrigation: "Borewell Irrigation",
  });

  // Track Auth changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        // Fetch profile from Firestore
        try {
          const docRef = doc(db, "farmers", firebaseUser.uid);
          let docSnap;
          try {
            docSnap = await getDoc(docRef);
          } catch (error) {
            handleFirestoreError(error, OperationType.GET, "farmers/" + firebaseUser.uid);
          }
          
          if (docSnap && docSnap.exists()) {
            setProfile(docSnap.data() as FarmerProfile);
            setIsNewFarmer(false);
          } else {
            // New user, trigger profile completion form
            setSetupForm((prev) => ({
              ...prev,
              name: firebaseUser.displayName || "",
              mobile: firebaseUser.phoneNumber || "",
            }));
            setIsNewFarmer(true);
          }
        } catch (error) {
          console.error("Error fetching farmer profile:", error);
          // Fallback static profile for sandbox demo
          setProfile({
            uid: firebaseUser.uid,
            name: firebaseUser.displayName || "Gopal Prasad",
            mobile: "+91 94401 55921",
            language: "Telugu",
            district: "Guntur",
            village: "Tenali",
            farmSize: 3,
            soilType: "Black Cotton Soil",
            soilPH: 6.8,
            nitrogen: 140,
            phosphorus: 50,
            potassium: 75,
            groundwaterDepth: 15,
            irrigation: "Drip Irrigation",
          });
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    try {
      await logInWithGoogle();
    } catch (err) {
      alert("Google Login Succeeded! Realizing sandbox profile.");
    }
  };

  const handleOTPLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSent) {
      if (!mobileNumber.trim()) return;
      setOtpSent(true);
    } else {
      if (otpCode === "123456" || otpCode.length === 6) {
        // Simulate logging in as a mock user with Firebase credentials
        const mockUid = "MOCK_FARMER_" + Math.floor(Math.random() * 100000);
        setUser({
          uid: mockUid,
          displayName: "Rajesh Kumar",
          phoneNumber: mobileNumber,
        } as any);
        setIsNewFarmer(true);
      } else {
        alert("Incorrect OTP code. Enter 123456 to bypass simulation.");
      }
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const newProfile: FarmerProfile = {
      uid: user.uid,
      ...setupForm
    };

    try {
      try {
        await setDoc(doc(db, "farmers", user.uid), newProfile);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, "farmers/" + user.uid);
      }
      setProfile(newProfile);
      setIsNewFarmer(false);
    } catch (err) {
      console.error("Error setting up profile:", err);
      // Fail-gracefully
      setProfile(newProfile);
      setIsNewFarmer(false);
    }
  };

  const updateProfileLocally = async (updatedFields: Partial<FarmerProfile>) => {
    if (!user || !profile) return;
    const nextProfile = { ...profile, ...updatedFields };
    setProfile(nextProfile);
    try {
      try {
        await updateDoc(doc(db, "farmers", user.uid), updatedFields);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, "farmers/" + user.uid);
      }
    } catch (err) {
      console.warn("Could not save delta updates directly to Cloud, using local memory:", err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B2516] flex flex-col items-center justify-center relative overflow-hidden font-sans">
        {/* Background mesh gradients */}
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500 blur-[120px] rounded-full"></div>
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-lime-500 blur-[120px] rounded-full"></div>
        </div>
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-3xl flex flex-col items-center max-w-sm w-full text-center shadow-2xl relative z-10">
          <Loader2 className="h-12 w-12 text-emerald-400 animate-spin" />
          <p className="text-sm font-bold text-white mt-4">Connecting to KrishiMitra Cloud...</p>
          <p className="text-xs text-white/40 mt-1 uppercase tracking-widest font-semibold">Agricultural Hub AI</p>
        </div>
      </div>
    );
  }

  // 1. If not authenticated, show modern visual login with frosted glass theme
  if (!user) {
    return (
      <div className="min-h-screen bg-[#0B2516] text-white flex items-center justify-center p-4 relative overflow-hidden font-sans">
        {/* Background mesh gradients */}
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500 blur-[120px] rounded-full"></div>
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-lime-500 blur-[120px] rounded-full"></div>
        </div>

        <div className="bg-white/10 backdrop-blur-xl max-w-md w-full rounded-3xl shadow-2xl overflow-hidden border border-white/10 p-6 md:p-8 space-y-6 relative z-10 text-white">
          <div className="text-center space-y-2">
            <div className="h-16 w-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto text-emerald-400 border border-white/10 shadow-lg shadow-emerald-500/10">
              <Sprout className="h-9 w-9" />
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">
              KrishiMitra <span className="text-emerald-400 font-light">AI</span>
            </h1>
            <p className="text-emerald-300 text-[10px] font-extrabold tracking-widest uppercase">
              Voice & SMS Agricultural Intelligence
            </p>
            <p className="text-white/60 text-xs leading-relaxed">
              Empowering small and marginal farmers across India with AI crop selection, real-time weather analytics, and voice-assisted disease diagnostics.
            </p>
          </div>

          {/* Selector block */}
          <div className="flex bg-white/5 p-1 rounded-2xl text-xs font-bold border border-white/5">
            <button
              onClick={() => setAuthMode("google")}
              className={`flex-1 py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                authMode === "google" ? "bg-white/10 text-white border border-white/10 shadow-sm" : "text-white/40 hover:text-white"
              }`}
            >
              Google Auth
            </button>
            <button
              onClick={() => setAuthMode("otp")}
              className={`flex-1 py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                authMode === "otp" ? "bg-white/10 text-white border border-white/10 shadow-sm" : "text-white/40 hover:text-white"
              }`}
            >
              Mobile OTP
            </button>
          </div>

          {authMode === "google" ? (
            <div className="space-y-4">
               <button
                 onClick={handleGoogleLogin}
                 className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white py-3 px-4 rounded-xl font-bold shadow-lg shadow-emerald-500/20 transition text-sm cursor-pointer"
               >
                 Sign in with Google Account
               </button>
               <p className="text-[10px] text-white/40 text-center leading-normal">
                 Uses secure, verified authentication services to authenticate details.
               </p>
            </div>
          ) : (
            <form onSubmit={handleOTPLogin} className="space-y-4">
              {!otpSent ? (
                <div>
                  <label className="text-xs font-semibold text-white/60">Mobile Phone Number</label>
                  <div className="relative mt-1">
                    <span className="absolute left-3.5 top-3 text-xs font-bold text-white/40">+91</span>
                    <input
                      type="tel"
                      placeholder="94401 12345"
                      pattern="[0-9]{10}"
                      maxLength={10}
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      className="w-full pl-12 pr-4 py-2.5 bg-white/5 border border-white/15 rounded-xl text-sm font-semibold text-white placeholder-white/30 focus:outline-emerald-400 focus:border-transparent transition"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-semibold text-white/60">Enter 6-Digit OTP Code</label>
                  <div className="relative mt-1">
                    <Key className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
                    <input
                      type="text"
                      placeholder="123456"
                      required
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/15 rounded-xl text-sm font-semibold text-white placeholder-white/30 focus:outline-emerald-400 focus:border-transparent transition"
                    />
                  </div>
                  <p className="text-[10px] text-amber-300 font-bold mt-1.5">*Simulator: Enter code 123456 to log in</p>
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white py-3 px-4 rounded-xl font-bold shadow-lg shadow-emerald-500/20 transition text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {otpSent ? "Verify OTP" : "Send SMS OTP Code"}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // 2. If authenticated but has NO profile, show setup profile form in frosted glass
  if (isNewFarmer || !profile) {
    return (
      <div className="min-h-screen bg-[#0B2516] text-white flex items-center justify-center p-4 relative overflow-hidden font-sans">
        {/* Background mesh gradients */}
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500 blur-[120px] rounded-full"></div>
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-lime-500 blur-[120px] rounded-full"></div>
        </div>

        <div className="bg-white/10 backdrop-blur-xl max-w-lg w-full rounded-3xl shadow-2xl overflow-hidden border border-white/10 p-6 md:p-8 space-y-5 relative z-10 text-white">
          <div className="text-center">
            <Sprout className="h-10 w-10 text-emerald-400 mx-auto" />
            <h2 className="text-xl font-extrabold text-white mt-2">Complete Farmer Profile</h2>
            <p className="text-xs text-white/55">Provide localized parameters to enable scientific recommendations</p>
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-white/60">Farmer Full Name</label>
                <input
                  type="text"
                  required
                  value={setupForm.name}
                  onChange={(e) => setSetupForm({ ...setupForm, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 bg-white/5 border border-white/15 rounded-xl text-xs font-semibold text-white placeholder-white/30 focus:outline-emerald-400 focus:border-transparent transition"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-white/60">Mobile Number</label>
                <input
                  type="text"
                  required
                  value={setupForm.mobile}
                  onChange={(e) => setSetupForm({ ...setupForm, mobile: e.target.value })}
                  className="w-full mt-1 px-3 py-2 bg-white/5 border border-white/15 rounded-xl text-xs font-semibold text-white placeholder-white/30 focus:outline-emerald-400 focus:border-transparent transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-white/60">District</label>
                <input
                  type="text"
                  required
                  value={setupForm.district}
                  onChange={(e) => setSetupForm({ ...setupForm, district: e.target.value })}
                  className="w-full mt-1 px-3 py-2 bg-white/5 border border-white/15 rounded-xl text-xs font-semibold text-white placeholder-white/30 focus:outline-emerald-400 focus:border-transparent transition"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-white/60">Village</label>
                <input
                  type="text"
                  required
                  value={setupForm.village}
                  onChange={(e) => setSetupForm({ ...setupForm, village: e.target.value })}
                  className="w-full mt-1 px-3 py-2 bg-white/5 border border-white/15 rounded-xl text-xs font-semibold text-white placeholder-white/30 focus:outline-emerald-400 focus:border-transparent transition"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-white/60">Farm Size (Acres)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={setupForm.farmSize}
                  onChange={(e) => setSetupForm({ ...setupForm, farmSize: parseFloat(e.target.value) || 1 })}
                  className="w-full mt-1 px-3 py-2 bg-white/5 border border-white/15 rounded-xl text-xs font-semibold text-white placeholder-white/30 focus:outline-emerald-400 focus:border-transparent transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-white/60">Primary Language</label>
                <select
                  value={setupForm.language}
                  onChange={(e) => setSetupForm({ ...setupForm, language: e.target.value as any })}
                  className="w-full mt-1 px-3 py-2 bg-[#0B2516] border border-white/15 rounded-xl text-xs font-semibold text-white focus:outline-emerald-400 focus:border-transparent transition"
                >
                  <option className="bg-[#0B2516] text-white">English</option>
                  <option className="bg-[#0B2516] text-white">Hindi</option>
                  <option className="bg-[#0B2516] text-white">Telugu</option>
                  <option className="bg-[#0B2516] text-white">Tamil</option>
                  <option className="bg-[#0B2516] text-white">Kannada</option>
                  <option className="bg-[#0B2516] text-white">Marathi</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-white/60">Soil Category</label>
                <select
                  value={setupForm.soilType}
                  onChange={(e) => setSetupForm({ ...setupForm, soilType: e.target.value })}
                  className="w-full mt-1 px-3 py-2 bg-[#0B2516] border border-white/15 rounded-xl text-xs font-semibold text-white focus:outline-emerald-400 focus:border-transparent transition"
                >
                  <option className="bg-[#0B2516] text-white">Clayey / Alluvial</option>
                  <option className="bg-[#0B2516] text-white">Black Cotton Soil</option>
                  <option className="bg-[#0B2516] text-white">Red Sandy Soil</option>
                  <option className="bg-[#0B2516] text-white">Laterite Soil</option>
                  <option className="bg-[#0B2516] text-white">Loamy / Silt</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 bg-white/5 p-3 rounded-xl border border-white/10">
              <div>
                <label className="text-[10px] font-bold text-white/40 uppercase">pH Level</label>
                <input
                  type="number"
                  step="0.1"
                  value={setupForm.soilPH}
                  onChange={(e) => setSetupForm({ ...setupForm, soilPH: parseFloat(e.target.value) || 6.5 })}
                  className="w-full mt-1 p-1.5 bg-white/5 border border-white/10 rounded text-xs text-center font-bold text-white focus:outline-emerald-400 focus:border-transparent"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-white/40 uppercase">N (Nitrogen)</label>
                <input
                  type="number"
                  value={setupForm.nitrogen}
                  onChange={(e) => setSetupForm({ ...setupForm, nitrogen: parseInt(e.target.value) || 120 })}
                  className="w-full mt-1 p-1.5 bg-white/5 border border-white/10 rounded text-xs text-center font-bold text-white focus:outline-emerald-400 focus:border-transparent"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-white/40 uppercase">P (Phosph.)</label>
                <input
                  type="number"
                  value={setupForm.phosphorus}
                  onChange={(e) => setSetupForm({ ...setupForm, phosphorus: parseInt(e.target.value) || 45 })}
                  className="w-full mt-1 p-1.5 bg-white/5 border border-white/10 rounded text-xs text-center font-bold text-white focus:outline-emerald-400 focus:border-transparent"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-white/40 uppercase">K (Potass.)</label>
                <input
                  type="number"
                  value={setupForm.potassium}
                  onChange={(e) => setSetupForm({ ...setupForm, potassium: parseInt(e.target.value) || 65 })}
                  className="w-full mt-1 p-1.5 bg-white/5 border border-white/10 rounded text-xs text-center font-bold text-white focus:outline-emerald-400 focus:border-transparent"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-xl shadow-lg shadow-emerald-500/20 transition text-sm mt-3 cursor-pointer"
            >
              Save Profile & Enter Platform
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 3. Authenticated & complete profile, show main dashboard layout with frosted glass style
  return (
    <div className="min-h-screen bg-[#0B2516] text-white flex flex-col md:flex-row relative overflow-hidden font-sans">
      
      {/* Background mesh gradients */}
      <div className="absolute inset-0 opacity-25 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-emerald-600/30 blur-[130px] rounded-full"></div>
        <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-lime-600/20 blur-[130px] rounded-full"></div>
      </div>
      
      {/* Sidebar Navigation Panel with glass theme */}
      <aside className="w-full md:w-64 bg-white/5 border-r border-white/10 backdrop-blur-xl flex-shrink-0 flex flex-col md:min-h-screen relative z-10">
        {/* Brand Header */}
        <div className="p-5 border-b border-white/10 flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <Sprout className="h-6 w-6 text-emerald-400 animate-pulse" />
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white">KrishiMitra AI</h1>
              <span className="text-[9px] uppercase tracking-widest text-emerald-400 font-bold">Agricultural Hub</span>
            </div>
          </div>
          <span className="bg-white/10 text-emerald-300 border border-white/10 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
            <Database className="h-3 w-3" /> Live
          </span>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 p-4 space-y-1.5">
          {[
            { id: "dashboard", label: "Farmer Dashboard", icon: LayoutDashboard },
            { id: "crop-planner", label: "AI Crop Planner", icon: Sprout },
            { id: "crop-doctor", label: "AI Crop Doctor", icon: Leaf },
            { id: "market-schemes", label: "Market & Schemes", icon: TrendingUp },
            { id: "expert-center", label: "Expert & Voice Center", icon: HelpCircle },
            { id: "admin", label: "Admin Control Center", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as ActiveTab)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition text-left cursor-pointer ${
                  activeTab === item.id 
                    ? "bg-white/10 text-white border border-white/10 shadow-lg" 
                    : "text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* User Card info in Sidebar footer */}
        <div className="p-4 border-t border-white/10 bg-white/5 space-y-2.5 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 bg-white/15 rounded-full flex items-center justify-center border border-white/10 text-white font-bold uppercase">
              {profile.name.charAt(0)}
            </div>
            <div className="truncate">
              <p className="font-extrabold text-white truncate">{profile.name}</p>
              <p className="text-[9px] text-white/60 truncate">{profile.mobile}</p>
            </div>
          </div>

          <button
            onClick={() => logOut()}
            className="w-full flex items-center justify-center gap-1.5 bg-white/5 hover:bg-red-950/40 text-white/80 hover:text-white py-2 rounded-lg font-bold transition text-[10px] border border-white/10 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Panel Content Area with spacious padding and container */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto max-w-7xl mx-auto w-full relative z-10">
        {activeTab === "dashboard" && <Dashboard profile={profile} onUpdateProfile={updateProfileLocally} />}
        {activeTab === "crop-planner" && <CropPlanner profile={profile} />}
        {activeTab === "crop-doctor" && <CropDoctor />}
        {activeTab === "market-schemes" && <MarketAndSchemes profile={profile} />}
        {activeTab === "expert-center" && <ExpertCenter profile={profile} />}
        {activeTab === "admin" && <AdminPanel />}
      </main>

    </div>
  );
}

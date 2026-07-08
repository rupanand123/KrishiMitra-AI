# KrishiMitra AI (कृषि मित्र)
### Voice & SMS Agricultural Intelligence Platform

**KrishiMitra AI** is a comprehensive full-stack intelligent agricultural advisor, specifically designed to empower rural and localized farming communities. It bridges the gap between complex digital data and practical agricultural insights through speech interaction, multi-lingual translation, localized SMS broadcasts, and computer-vision-based crop disease diagnosis.
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/22bb7862-9f00-439d-9ce4-5fcf8e14da18" />

---

## 🌟 Core Functional Modules

### 1. 🌾 Interactive AI Crop Planner
*   **Fertility Calendars**: Calculates step-by-step chemical and organic fertilizer application milestones throughout the crop lifecycle.
*   **Seed Rate & Cost Calculator**: Computes exact seeding density and cost requirements based on farm size and crop type.
*   **Aesthetic Dashboards**: Keeps track of land acreage, crop health indexes, and localized weather metrics at a single glance.

### 2. 🍃 AI Crop Doctor (Leaf Disease Scanner)
*   **Image Scan Diagnostics**: Instantly analyzes leaf/fruit photos to detect pathogens, fungi, and bacterial blights.
*   **Organic & Chemical Control**: Offers detailed organic cures alongside balanced chemical treatment strategies.
*   **Voice Symptoms**: Allows farmers to speak or describe crop issues verbally.
*   **Audio Solutions**: Features integrated Text-to-Speech (TTS) to read recommended treatments aloud.

### 3. 📈 Mandi Market & Government Schemes Matcher
*   **Predictive Trends**: Modern visualization of current market prices, government Minimum Support Prices (MSP), and a 6-month predictive projection model.
*   **Automatic Subsidies Matcher**: Filters and matches national and state schemes specifically for farmers based on their farm size (Marginal, Small, Semi-Medium, Medium, Large).
*   **Step-by-step Application Guides**: Integrated application instructions for each matched policy benefit.

### 4. 💬 Expert Consultation & Voice Chatbot
*   **KrishiMitra Multi-lingual Chatbot**: High-fidelity conversational AI speaking English, Hindi, Telugu, Tamil, Kannada, and Marathi.
*   **Rythu Seva ticketing**: Digital service desk for lodging formal consultation tickets directly with regional agricultural officers.

### 5. 📢 Admin Command Center
*   **Regional Statistics**: Comprehensive dashboard displaying regional farmer counts, open service tickets, and active broadcasts.
*   **AI Localized SMS Broadcaster**: Lets agricultural supervisors generate dynamic advice copies and broadcast localized SMS advisories to specific farmer segments sorted by district, language, and crop type.

---

## 🛠️ Technological Stack & Architecture

*   **Frontend**: React 18 (TypeScript), Vite, Tailwind CSS, Motion (Animations)
*   **Icons**: Lucide React
*   **State & Persistence**: Firestore (for storing farmer profiles, Rythu tickets, and SMS broadcast logs)
*   **Authentication**: Firebase Authentication (Google Single Sign-On and multi-factor capabilities)
*   **Design & Theme**: Elegant dark twilight theme designed for outdoor readability and professional visual hierarchy.

---

## 🚀 Local Setup & Installation

To run this application locally, ensure you have **Node.js** (v18 or higher) installed:

1.  **Clone the workspace** or extract the ZIP.
2.  **Install dependencies**:
    ```bash
    npm install
    ```
3.  **Run Development Server**:
    ```bash
    npm run dev
    ```
4.  **Production Build**:
    ```bash
    npm run build
    ```
    To start the built app:
    ```bash
    npm run start
    ```

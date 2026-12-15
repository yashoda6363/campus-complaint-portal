# CampusCare AI — Smart Complaint Preview & Operations Portal

Dark-theme campus grievance and maintenance portal featuring a real-time **Smart Complaint Preview & AI Recommendation** workflow integrated across **Student**, **Faculty**, **Volunteer**, and **Administrator** dashboards.

## Key Features
- **Campus Login Page**: Uses the uploaded campus aerial photograph (`public/campus-bg.jpg`) with a dark glassmorphic UI and 4 role dashboards.
- **Real-Time Smart Complaint Preview**: Dynamically analyzes category, issue type, description, location (building/floor/room), impact level, people affected, urgency, safety risk, and uploaded images on every input change without auto-submitting.
- **Priority & Deadline Engine**: Automatically computes priority (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), response target, resolution deadline, and human-readable classification reasons—all reviewable and overridable by the user before submission.
- **AI Recommendation + Optional Gemini Vision**: Provides domain-specific safety and troubleshooting advisories (plus mandatory safety disclaimer). Connects to Gemini `gemini-2.5-flash` for live multimodal image inspection when a Gemini API key is configured; explicitly reports image analysis as inactive when unconfigured.
- **Duplicate Complaint Warning (`SIMILAR COMPLAINT FOUND`)**: Compares location (building, floor, room) and issue similarity against existing records, surfacing previous complaint ID, date, status, resolution details, count of similar complaints, and assigned volunteer, with an option to link to the recurring issue.
- **Identity Verification & Tracking**: Requires identity confirmation before saving to Firebase Firestore/Storage (or Local Demo Store when Firebase is unconfigured), starting SLA deadline monitoring, notifying Faculty and Administrators, and opening the Complaint Tracking view.

## Setup
```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` (or configure keys in-app via the **Integrations** button) to connect Firebase Firestore/Storage and Gemini Vision AI.

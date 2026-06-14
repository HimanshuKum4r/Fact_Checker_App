# TRUTH LAYER | Claims Forensic Audit Suite

**Truth Layer** is an enterprise-grade web application engineered to ingest PDF documents containing deceptive trap assertions, extract factual statements, and run deep web-grounded audits. Using advanced structured synthesis patterns powered by **Gemini 2.5/3.5 models**, Truth Layer reviews statements in real-time, compiles authoritative source citations, scores domains, and crafts corrections for false statistics or hallucinated dates.

---

## 🚀 Key Features

1. **Structured Claim Extraction**: Uses schema-validated AI parsing to pull Statistics, Percentages, Dates, Financials, and Technical specifications into an actionable ledger.
2. **Search Grounding Agent**: Runs targeted Google Search indexes to trace specific assertations against the live web.
3. **Multi-Source Ranking**: Scores source reliability on a 0–100 scale, prioritizing government, research hubs, and official institutions (`.gov`, `.edu`, `.mil`).
4. **Resilience Index**: Computes a holistic truth index indicating the compliance of the document (detecting whether it is high-integrity or a dangerous trap-document).
5. **Freshness & Alignment Metrics**: Computes recency ratings (to catch outdated stats) and agreement matching ratios.
6. **Double-Pass Verification**: Bypasses traditional JSON tool-call conflicts by first searching the web, then feeding clean grounded transcripts into structured JSON schemas.
7. **JSON Findings Exporter**: Allows auditors to download the complete verification report ledger object.

---

## 🛠️ Architecture

Our stack leverages a modern **Full-Stack (React SPA + Express Node) API model**:
- **Frontend**: Crafted in React with Tailwind CSS, utilizing `pdfjs-dist` for fast client-side text extraction.
- **Backend**: An Express.js microservice compiling down to a bundled, self-contained `dist/server.cjs` format via `esbuild`. 
- **AI Core**: Secured server-side calls using `@google/genai` to guarantee API keys remain fully isolated from public browser scripts.

---

## 📋 Folder & Module Map

- `/server.ts` : Lead Express.js controller orchestrating AI endpoints, authority weight formulas, and grounding models.
- `/src/App.tsx` : Core React dashboard loop managing progress increments and step-views.
- `/src/types.ts` : Static schema interface bindings.
- `/src/utils/pdfExtractor.ts` : Page-by-page PDF parser.
- `/src/components/` : Modular interface tiles:
  - `DocumentUpload.tsx` - Drag-and-drop & raw paste field.
  - `ClaimsInspectionTable.tsx` - Search filters and ledger selectors.
  - `VerificationDashboard.tsx` - Bento metrics, gauge meters, and domain trust log.
  - `ExecutiveSummaryView.tsx` - Narrative auditor briefings and JSON exporter.

---

## 💻 Setup and Deployment

### 1. Environment Variable Setup
Ensure you copy `.env.example` to `.env` and add your secure API Key:
```env
GEMINI_API_KEY="AI_STUDIO_INJECTED_KEY"
```

### 2. Manual Commands
To run the server in development mode:
```bash
npm run dev
```

To compile assets for production:
```bash
npm run build
```

To boot compiled production service:
```bash
npm run start
```
*Port 3000 serves the live reverse proxy layer.*

---

## 🛡️ Evaluation Resilience
Our verification engine is designed with extensive prompt guardrails to actively identify **trap assertions**:
- **Financial figures**: Validated against global databases (IMF, Bloomberg).
- **Milestone Dates**: Cross-checked with official press releases.
- **Percentages**: Traced to specific corporate, research, or governmental documentation.

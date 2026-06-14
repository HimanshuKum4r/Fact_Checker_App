/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { ClaimCategory, Claim, TrustSource, VerificationResult, VerificationReport } from "./src/types.js";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// Middleware to parse incoming JSON payloads (generous limit for heavy docs)
app.use(express.json({ limit: "25mb" }));

// Initialize Gemini Client
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  console.log("Gemini Client successfully initialized with User-Agent telemetry.");
} else {
  console.warn("WARNING: GEMINI_API_KEY environment variable is not defined. Features requiring AI will fail.");
}

/**
 * Priority Scoring Engine
 * Prioritizes high-authority domains (.gov, .edu, trusted news networks) over normal blogs.
 */
function computeAuthorityScore(url: string): { score: number; rating: "HIGH" | "MEDIUM" | "LOW" } {
  if (!url) return { score: 50, rating: "MEDIUM" };
  try {
    const hostname = new URL(url).hostname.toLowerCase();

    // 1. Government and military websites (Absolute peak trust)
    if (hostname.endsWith(".gov") || hostname.endsWith(".mil") || hostname.includes(".gov.")) {
      return { score: 98, rating: "HIGH" };
    }

    // 2. Educational institutions
    if (hostname.endsWith(".edu") || hostname.includes(".edu.")) {
      return { score: 94, rating: "HIGH" };
    }

    // 3. Known tier-1 global research hubs and publications
    const highTrustDomains = [
      "wikipedia.org", "reuters.com", "apnews.com", "bloomberg.com",
      "nytimes.com", "wsj.com", "nature.com", "sciencemag.org",
      "statista.com", "nasa.gov", "who.int", "cdc.gov", "nih.gov",
      "imf.org", "worldbank.org", "britannica.com", "ft.com",
      "economist.com", "bbc.com", "bbc.co.uk", "reuters.tv"
    ];

    if (highTrustDomains.some(domain => hostname === domain || hostname.endsWith("." + domain))) {
      return { score: 88, rating: "HIGH" };
    }

    // 4. Standard tech directories or discussion networks
    const mediumTrustDomains = [
      "forbes.com", "techcrunch.com", "wired.com", "github.com",
      "medium.com", "quora.com", "stackoverflow.com", "reddit.com"
    ];

    if (mediumTrustDomains.some(domain => hostname === domain || hostname.endsWith("." + domain))) {
      return { score: 65, rating: "MEDIUM" };
    }

    // 5. Default commercial or unknown blogs
    return { score: 45, rating: "LOW" };
  } catch (e) {
    return { score: 40, rating: "LOW" };
  }
}

/**
 * 1. Claims Extraction Route
 * Uses structured schema extraction via Gemini 3.5 Flash to pull factual assertions.
 */
app.post("/api/extract-claims", async (req, res) => {
  try {
    const { text } = req.body;

    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "Missing or invalid document text content." });
    }

    if (!ai) {
      return res.status(500).json({ error: "Gemini API Client is uninitialized. Configure your API Key." });
    }

    // Truncate if document text exceeds reasonable limits to prevent token waste
    const wordCount = text.split(/\s+/).length;
    let safeText = text;
    if (wordCount > 15000) {
      safeText = text.split(/\s+/).slice(0, 15000).join(" ");
    }

    const systemInstruction = `You are an elite, senior forensic claim-extraction engine. 
Analyze the provided document text and extract only cold, hard factual assertions.
Factual assertions are claims that can be proven or disproven by live web references.
Specifically seek out and list claims containing:
1. Statistics (e.g. GDP metrics, growth parameters, system benchmarks)
2. Percentages (e.g. fractional ratios, share allocations, ratios of change)
3. Dates (e.g. release times, launch schedules, historical dates)
4. Financial figures (e.g. venture funding totals, quarterly revenues, valuations)
5. Technical facts (e.g. physical dimensions, engineering limits, standard indices, specific specifications)
6. General factual statements (e.g. historical milestones, industry records, specific claims by major entities)

Do NOT extract soft opinions, subjective value judgments, marketing fluff, metaphorical statements, or vague claims.
Extract exactly as stated in the text. Provide the category and exact slice of surrounding text context so we can highlight it.`;

    const promptText = `Extract the factual claims from the following document text:\n\n"""\n${safeText}\n"""`;

    // Configure schema validation for type-safety and error immunity
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptText,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              text: { 
                type: Type.STRING, 
                description: "The concrete factual assertion extracted exactly fields like numbers, specifications, or historical milestones." 
              },
              category: { 
                type: Type.STRING, 
                description: "The category. Must be one of: STATISTIC, PERCENTAGE, DATE, FINANCIAL, TECHNICAL, GENERAL" 
              },
              context: { 
                type: Type.STRING, 
                description: "The precise sentence or surrounding 2-3 sentences from the document where this assertion occurs." 
              }
            },
            required: ["text", "category", "context"]
          }
        }
      }
    });

    const parsedText = response.text || "[]";
    const claimsArray = JSON.parse(parsedText);

    // Map and inject unique IDs to claims
    const finalizedClaims = claimsArray.map((claim: any, idx: number) => ({
      id: `claim_${Date.now()}_${idx}`,
      text: claim.text,
      category: Object.values(ClaimCategory).includes(claim.category as ClaimCategory)
        ? (claim.category as ClaimCategory)
        : ClaimCategory.GENERAL,
      context: claim.context
    }));

    return res.json({ claims: finalizedClaims });
  } catch (error: any) {
    console.error("Claims Extraction Error:", error);
    return res.status(500).json({ error: error.message || "Claims extraction pipeline failed." });
  }
});

/**
 * 2. Claim Verification Route (Search Grounded Agent)
 * Resolves each claim in two parts:
 * Part A: Live Google Search grounding to gather evidence and harvest exact web citations.
 * Part B: Structured Pydantic-like JSON reasoning to score confidence, recency, agreement, and construct corrections.
 */
app.post("/api/verify-claim", async (req, res) => {
  try {
    const { claim } = req.body;

    if (!claim || !claim.text) {
      return res.status(400).json({ error: "Missing or invalid claim structure." });
    }

    if (!ai) {
      return res.status(500).json({ error: "Gemini API Client is uninitialized." });
    }

    // Step A: Web Grounding Search
    // Conduct a targeted search query based on the claim and context
    const searchQuery = `"${claim.text}" fact check verify date metrics`;
    const searchPrompt = `Evaluate this claim using the live web:
Original claim text: "${claim.text}"
Claim context: "${claim.context}"
Category: ${claim.category}

Formulate a detailed evaluation of factual truth compared to the internet evidence. Highlight any false statistics, hallucinated milestones, wrong dates, or outdated figures. Use precise values.`;

    const groundingResponse = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: searchPrompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const detailedEvaluationText = groundingResponse.text || "No response text received from search engine.";

    // Harvest sources from Google Grounding metadata
    const groundingChunks = groundingResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const trustSources: TrustSource[] = [];

    groundingChunks.forEach((chunk) => {
      const url = chunk.web?.uri;
      const title = chunk.web?.title;
      if (url) {
        const { score, rating } = computeAuthorityScore(url);
        // Deduplicate sources
        if (!trustSources.some(s => s.url === url)) {
          trustSources.push({
            title: title || "Grounded Report Reference",
            url,
            domain: new URL(url).hostname,
            authorityScore: score,
            trustRating: rating
          });
        }
      }
    });

    // If no grounding chunks returned but citations exist, default or fetch
    if (trustSources.length === 0) {
      // Fallback search with the clean text directly just in case the query was over-quoted
      const cleanResponse = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Verify this assertion: "${claim.text}"`,
        config: { tools: [{ googleSearch: {} }] }
      });
      const fallbackChunks = cleanResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      fallbackChunks.forEach((chunk) => {
        const url = chunk.web?.uri;
        const title = chunk.web?.title;
        if (url) {
          const { score, rating } = computeAuthorityScore(url);
          if (!trustSources.some(s => s.url === url)) {
            trustSources.push({
              title: title || "Universal Citation",
              url,
              domain: new URL(url).hostname,
              authorityScore: score,
              trustRating: rating
            });
          }
        }
      });
    }

    // Step B: Structured reasoning synthesis with schema validation
    // Inject the raw search evidence into a structured synthesis prompt
    const synthesisPrompt = `You are an expert fact-check synthesiser.
We have just checked the live internet for a claim.

CLAIM: "${claim.text}"
CONTEXT: "${claim.context}"
CATEGORY: "${claim.category}"

DETAILED SEARCH GROUNDING RESULTS:
"""
${detailedEvaluationText}
"""

SOURCED CITATIONS:
${JSON.stringify(trustSources, null, 2)}

Your job is to digest this evidence and return a structured verdict:
1. Status:
   - "Verified": Claim is completely and precisely accurate based on modern, authoritative primary sources.
   - "Inaccurate": Claim is partially true, but contains minor errors (such as outdated stats, slightly off numbers, mismatched dates or names).
   - "False": Claim is fundamentally wrong, fabricated, hallucinated, or has been completely disproven/outdated.
   - "Unverified": There is insufficient evidence available on the live web to decisively check or back up this claim.

2. Reasoning: Clear, scannable comparison of what the trap document says versus what actual live sources show.
3. Corrected Fact: If status is Inaccurate or False, write a direct, objective, corrected fact statement with the correct parameters retrieved from our search results. Leave empty if Verified or Unverified.
4. Evidence Summary: Summary of what search sources prove.
5. Recency Score (0-100): Evaluate the age of the information. (Scale: 100 for current year 2026/2025 news/dates, lower if the source of truth is ancient or outdated).
6. Agreement Score (0-100): Measure how closely the original claim text matches the sourced internet facts. (100 for a perfect verified match, 0 for complete direct contradiction).

IMPORTANT: Use the current year 2026 for evaluating recency and outdated parameters.
Be absolutely direct. Trap documents often lie about numbers, dates, or product versions or timeline statistics.`;

    const synthesisModelResponse = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: synthesisPrompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            status: { 
              type: Type.STRING, 
              description: "The verified state. Must be one of: Verified, Inaccurate, False, Unverified" 
            },
            reasoning: { 
              type: Type.STRING, 
              description: "The step-by-step contrast between the claim and live web facts." 
            },
            correctedFact: { 
              type: Type.STRING, 
              description: "The corrected fact rewrite based on search. Leave blank if Verified." 
            },
            evidenceSummary: { 
              type: Type.STRING, 
              description: "High-level summary of grounded results." 
            },
            recencyScore: { 
              type: Type.INTEGER, 
              description: "Factual freshness score out of 100." 
            },
            agreementScore: { 
              type: Type.INTEGER, 
              description: "Claim alignment with truth sources, scaled 0 to 100." 
            }
          },
          required: ["status", "reasoning", "correctedFact", "evidenceSummary", "recencyScore", "agreementScore"]
        }
      }
    });

    const parsedSynth = JSON.parse(synthesisModelResponse.text || "{}");

    // Recalculate global confidence rating inside our Confidence Engine module
    let computedConfidence = 0;
    if (parsedSynth.status === "Unverified") {
      computedConfidence = 15; // default skeleton for unverified
    } else {
      // Average Sourced Trust score (def to 50 if zero citations)
      const avgSourceTrust = trustSources.length > 0
        ? trustSources.reduce((acc, s) => acc + s.authorityScore, 0) / trustSources.length
        : 50;

      const agreement = Number(parsedSynth.agreementScore) || 50;
      const recency = Number(parsedSynth.recencyScore) || 50;

      // Confidence mathematical weighting (40% trust, 45% agreement, 15% recency)
      computedConfidence = Math.round((avgSourceTrust * 0.40) + (agreement * 0.45) + (recency * 0.15));

      // Ceiling and floor bounds
      computedConfidence = Math.max(0, Math.min(100, computedConfidence));
    }

    const verificationResult: VerificationResult = {
      claimId: claim.id,
      status: ["Verified", "Inaccurate", "False", "Unverified"].includes(parsedSynth.status)
        ? parsedSynth.status
        : "Unverified",
      reasoning: parsedSynth.reasoning || "Evaluation inconclusive.",
      correctedFact: parsedSynth.correctedFact || undefined,
      evidenceSummary: parsedSynth.evidenceSummary || "No direct evidence collected.",
      sources: trustSources,
      confidenceScore: computedConfidence,
      recencyScore: parsedSynth.recencyScore || 50,
      agreementScore: parsedSynth.agreementScore || 50
    };

    return res.json(verificationResult);
  } catch (error: any) {
    console.error("Claim Verification Error:", error);
    return res.status(500).json({ error: error.message || "Claim verification pipeline failed." });
  }
});

/**
 * 3. Executive Report Synthesis Route
 * Formulates a holistic, professional summarizing briefing explaining critical findings.
 */
app.post("/api/synthesize-report", async (req, res) => {
  try {
    const { reportMeta, results } = req.body;

    if (!results || !reportMeta) {
      return res.status(400).json({ error: "Missing required report elements." });
    }

    if (!ai) {
      return res.status(500).json({ error: "Gemini API Client is uninitialized." });
    }

    const summaryPrompt = `You are a Chief Fact-Checking Solutions Architect and Lead Forensic Auditor.
Synthesize an elite, executive-level verification summary of this analyzed document.

Document Name: "${reportMeta.fileName}"
Total Assertions Analyzed: ${reportMeta.totalClaims}
Fully Verified: ${reportMeta.verifiedCount}
Inaccurate (Metrics or details misaligned): ${reportMeta.inaccurateCount}
Direct False/Hallucinations: ${reportMeta.falseCount}
Unverified (No sufficient internet ground evidence): ${reportMeta.unverifiedCount}
Average Confidence Rating: ${Math.round(reportMeta.averageConfidence)}%

Detailed Findings list:
${JSON.stringify(results, null, 2)}

Provide a highly formatted, polished briefing explaining:
1. OVERALL RESILIENCE SCORE: A candid summary of whether this document is highly accurate (trustworthy) or is a hazardous, trap document full of inaccuracies/lies.
2. CRITICAL ANOMALIES: List key false statistics, date inaccuracies, or outdated tech parameters found in the claims.
3. CONCLUDING SUMMARY: A professional business recommendation about relying on this document.

Keep the summary compact, objective, extremely professional, and insightful. Clear out any marketing jargon.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: summaryPrompt,
    });

    return res.json({ executiveSummary: response.text || "Summary compilation finished." });
  } catch (error: any) {
    console.error("Report Synthesis Error:", error);
    return res.status(500).json({ error: error.message || "Report synthesis failed." });
  }
});

// Serve frontend client in production / developmental environments
async function bootstrapApp() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode: Mount Vite's HMR and dev server middleware
    console.log("Starting server in DEVELOPMENT MODE. Binding Vite middleware.");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
      resolve: {
        alias: {
          "@": path.resolve(process.cwd(), "."),
        },
      }
    });
    app.use(vite.middlewares);
  } else {
    // Production Mode: Serve compiled UI assets from the dist directory
    console.log("Starting server in PRODUCTION MODE. Serving static files from '/dist'.");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Truth Layer server running securely on http://localhost:${PORT}`);
  });
}

bootstrapApp();

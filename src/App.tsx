/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState } from "react";
import { Claim, VerificationResult, VerificationReport } from "./types.js";
import DocumentUpload from "./components/DocumentUpload.jsx";
import ClaimsInspectionTable from "./components/ClaimsInspectionTable.jsx";
import VerificationDashboard from "./components/VerificationDashboard.jsx";
import ExecutiveSummaryView from "./components/ExecutiveSummaryView.jsx";
import { 
  ShieldCheck, Activity, AlertTriangle, 
  HelpCircle, CheckCircle2, ChevronRight, FileCheck2, Trash2
} from "lucide-react";

export default function App() {
  const [step, setStep] = useState<"upload" | "extracting" | "claims" | "verifying" | "completed">("upload");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState("");
  const [extractedText, setExtractedText] = useState("");
  const [claims, setClaims] = useState<Claim[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [results, setResults] = useState<Record<string, VerificationResult>>({});
  
  // Progress tracker variables
  const [verifyMetrics, setVerifyMetrics] = useState({
    totalToVerify: 0,
    currentIdx: 0,
    activeClaimText: "",
    statusMessage: ""
  });
  
  const [report, setReport] = useState<VerificationReport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  /**
   * Part 1: Handle text extraction and call claims extraction endpoint
   */
  const handleTextExtracted = async (text: string, name: string, size: string) => {
    setFileName(name);
    setFileSize(size);
    setExtractedText(text);
    setStep("extracting");
    setErrorMessage(null);

    try {
      const response = await fetch("/api/extract-claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || "Claims extraction endpoint returned an error.");
      }

      const data = await response.json();
      if (!data.claims || data.claims.length === 0) {
        throw new Error("No factual claims or key assertions could be identified in this text. Try adjusting your vocabulary or paste source targets with explicit figures/ratios.");
      }

      setClaims(data.claims);
      setSelectedIds(data.claims.map((c: Claim) => c.id));
      setStep("claims");
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Claims extraction pipeline failed. Please retry.");
      setStep("upload");
    }
  };

  /**
   * Part 2: Trigger sequential/batched claim verifications
   */
  const handleTriggerVerification = async (claimIdsToVerify: string[]) => {
    setStep("verifying");
    setSelectedIds(claimIdsToVerify);
    setResults({});
    setErrorMessage(null);

    const totalToVerify = claimIdsToVerify.length;
    setVerifyMetrics({
      totalToVerify,
      currentIdx: 0,
      activeClaimText: "",
      statusMessage: "Configuring audit worker parameters..."
    });

    const tempResults: Record<string, VerificationResult> = {};

    try {
      for (let i = 0; i < totalToVerify; i++) {
        const claimId = claimIdsToVerify[i];
        const claim = claims.find((c) => c.id === claimId);
        if (!claim) continue;

        // Update progress indicators on screen
        setVerifyMetrics({
          totalToVerify,
          currentIdx: i + 1,
          activeClaimText: claim.text,
          statusMessage: `Checking: "${claim.text.substring(0, 50)}..."`
        });

        // Call the search grounding API endpoint
        const response = await fetch("/api/verify-claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ claim }),
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Failed to verify assertion ID ${claimId}.`);
        }

        const result: VerificationResult = await response.json();
        tempResults[claimId] = result;
        setResults({ ...tempResults }); // Refresh visual logs iteratively
      }

      // Step 3: All checked claims resolved! Compile high-level stats & summaries.
      setVerifyMetrics((prev) => ({
        ...prev,
        statusMessage: "Compiling executive briefing narrative report details..."
      }));

      const verifiedCount = Object.values(tempResults).filter((r) => r.status === "Verified").length;
      const inaccurateCount = Object.values(tempResults).filter((r) => r.status === "Inaccurate").length;
      const falseCount = Object.values(tempResults).filter((r) => r.status === "False").length;
      const unverifiedCount = Object.values(tempResults).filter((r) => r.status === "Unverified").length;

      const totalScored = Object.values(tempResults).length;
      const averageConfidence = totalScored > 0
        ? Math.round(Object.values(tempResults).reduce((acc, r) => acc + r.confidenceScore, 0) / totalScored)
        : 100;

      const reportMeta = {
        fileName,
        totalClaims: totalToVerify,
        verifiedCount,
        inaccurateCount,
        falseCount,
        unverifiedCount,
        averageConfidence
      };

      // Call reports narrative compiler endpoint
      const summaryResponse = await fetch("/api/synthesize-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportMeta, results: tempResults }),
      });

      if (!summaryResponse.ok) {
        throw new Error("Auditor Briefing synthesiser compilation failed on finishing stages.");
      }

      const summaryData = await summaryResponse.json();

      const compiledReport: VerificationReport = {
        id: `report_${Date.now()}`,
        fileName,
        fileSize,
        compiledAt: new Date().toISOString(),
        totalClaims: totalToVerify,
        verifiedCount,
        inaccurateCount,
        falseCount,
        unverifiedCount,
        averageConfidence,
        claims: claims.filter((c) => claimIdsToVerify.includes(c.id)),
        results: tempResults,
        outdatedFactsCount: inaccurateCount + falseCount,
        executiveSummary: summaryData.executiveSummary
      };

      setReport(compiledReport);
      setStep("completed");
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Fact verification workflow failed during search grounding.");
      setStep("claims");
    }
  };

  const handleReset = () => {
    setStep("upload");
    setFileName("");
    setFileSize("");
    setExtractedText("");
    setClaims([]);
    setSelectedIds([]);
    setResults({});
    setReport(null);
    setErrorMessage(null);
  };

  return (
    <div id="truth-layer-application" className="min-h-screen bg-slate-50 flex flex-col font-sans">
      
      {/* Global Elegant Floating Header */}
      <header id="global-header" className="bg-white border-b border-slate-200/80 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-lg text-white shadow-sm flex items-center justify-center">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight text-slate-900 flex items-center gap-1.5 leading-none">
                TRUTH LAYER <span className="text-[9px] bg-indigo-100 text-indigo-700 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider">v1.1</span>
              </h1>
              <p className="text-[10px] text-slate-400 mt-1 uppercase font-semibold tracking-wider leading-none">Claims Forensic Audit Engine</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-500 font-mono">
            <span>2026 AUDIT COMPLIANT</span>
          </div>
        </div>
      </header>

      {/* Main Container Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {errorMessage && step !== "upload" && (
          <div id="global-error-card" className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-start gap-3 shadow-sm max-w-3xl mx-auto">
            <AlertTriangle className="size-5 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold mb-0.5 text-rose-800">Operational Anomaly Detected</h4>
              <p className="leading-relaxed text-xs">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* STEP 1: Upload Panel */}
        {step === "upload" && (
          <div className="py-8">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h1 className="text-3xl font-black text-slate-900 tracking-tight mb-3">
                Verify Document Truth Accuracy
              </h1>
              <p className="text-sm text-slate-500 leading-normal max-w-xl mx-auto">
                Truth Layer extracts hard metrics, statistics, launch dates, and figures from trap-documents to audit correctness using live Google Grounding indexes.
              </p>
            </div>
            <DocumentUpload onTextExtracted={handleTextExtracted} />
          </div>
        )}

        {/* STEP 2: Extracting processing placeholder */}
        {step === "extracting" && (
          <div id="extracting-stage-loading" className="flex flex-col items-center justify-center py-20 max-w-md mx-auto text-center">
            <div className="relative flex items-center justify-center mb-6">
              <div className="absolute size-16 bg-indigo-100 rounded-full animate-ping opacity-60" />
              <div className="size-16 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin flex items-center justify-center shadow" />
            </div>
            <h3 className="font-extrabold text-slate-800 text-lg mb-1.5">Parsing Text Annotations</h3>
            <p className="text-xs text-slate-500 leading-normal">
              Running deep schema extraction models to compile the claims ledger from the document manuscript.
            </p>
          </div>
        )}

        {/* STEP 3: Claims ledger review list */}
        {step === "claims" && (
          <div className="animate-fade-in max-w-4xl mx-auto">
            <div className="bg-white border border-slate-200 rounded-xl p-4.5 mb-6 shadow-sm flex flex-col sm:flex-row justify-between sm:items-center gap-4">
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Selected Document Target</p>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 mt-0.5">
                  <FileCheck2 className="size-4.5 text-indigo-600" />
                  {fileName} <span className="text-[10px] text-slate-400">({fileSize})</span>
                </h3>
              </div>
              <button
                id="reset-ledger-btn"
                onClick={handleReset}
                className="text-xs font-semibold px-3 py-1.5 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50 transition shrink-0"
              >
                Choose Different File
              </button>
            </div>

            <ClaimsInspectionTable
              claims={claims}
              onTriggerVerification={handleTriggerVerification}
              isVerifying={false}
            />
          </div>
        )}

        {/* STEP 4: Live Verification looping loop panel */}
        {step === "verifying" && (
          <div id="active-verification-console" className="max-w-2xl mx-auto py-12 text-center animate-fade-in">
            <div className="mb-8 flex items-center justify-center">
              <div className="relative size-20 flex items-center justify-center">
                <div className="absolute size-20 bg-indigo-50 border border-indigo-100 rounded-full animate-pulse" />
                <Activity className="size-10 text-indigo-600 animate-bounce" />
              </div>
            </div>

            <h3 className="font-extrabold text-slate-800 text-lg mb-1">
              Active Claim Investigation ({verifyMetrics.currentIdx} of {verifyMetrics.totalToVerify})
            </h3>
            <p className="text-[11px] text-slate-400 tracking-wider uppercase font-bold text-indigo-600 font-mono mb-4">
              {verifyMetrics.statusMessage}
            </p>

            <div className="w-full bg-slate-200 rounded-full h-2 mb-6 overflow-hidden">
              <div
                className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${(verifyMetrics.currentIdx / verifyMetrics.totalToVerify) * 100}%` }}
              />
            </div>

            {verifyMetrics.activeClaimText && (
              <div id="active-claim-card" className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm text-left animate-fade-in">
                <span className="text-[9px] font-bold text-slate-400 tracking-wider block uppercase mb-1">Evaluating Assertion:</span>
                <p className="text-xs text-slate-700 italic leading-relaxed font-semibold">
                  "{verifyMetrics.activeClaimText}"
                </p>
              </div>
            )}
            
            {/* Live streaming status ticks */}
            <div className="mt-8 text-left max-h-40 overflow-y-auto border border-slate-200 rounded-lg bg-white p-3 divide-y divide-slate-50 flex flex-col-reverse shadow-inner">
              {(Object.values(results) as VerificationResult[]).map((res, index) => {
                const associatedClaim = claims.find(c => c.id === res.claimId);
                return (
                  <div key={res.claimId} className="py-2 flex items-center justify-between text-xs font-medium">
                    <span className="truncate text-slate-600 max-w-[340px]">
                      {associatedClaim ? `"${associatedClaim.text.substring(0, 50)}..."` : "Checked Assertion Ledger"}
                    </span>
                    <span className={`font-bold uppercase text-[10px] ${
                      res.status === "Verified" ? "text-emerald-600" :
                      res.status === "Inaccurate" ? "text-amber-500" : "text-rose-500"
                    }`}>
                      {res.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 5: Verification completed - report download and dashboard dashboard */}
        {step === "completed" && report && (
          <div className="animate-fade-in">
            {/* Back action */}
            <div className="flex justify-between items-center mb-6">
              <div>
                <h1 className="text-2xl font-black text-slate-800 tracking-tight">Audit Report Findings</h1>
                <p className="text-xs text-slate-500">Completed forensic evaluation, cross-verifying citations against real-time 2026 index parameters.</p>
              </div>
              <button
                id="reset-back-btn"
                onClick={handleReset}
                className="text-xs font-semibold px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition"
              >
                Reset Verification Panel
              </button>
            </div>

            <ExecutiveSummaryView report={report} onReset={handleReset} />
            
            <VerificationDashboard
              claims={report.claims}
              results={report.results}
              fileName={report.fileName}
            />
          </div>
        )}

      </main>

      {/* Workspace Footer */}
      <footer id="global-footer" className="bg-white border-t border-slate-200 mt-auto py-5">
        <div className="max-w-7xl mx-auto px-4 text-center text-[10px] text-slate-400 font-mono flex flex-col md:flex-row justify-between items-center gap-2">
          <span>TRUTH LAYER © 2026 | VERIFIED TRACE WEB INTELLIGENCE</span>
          <span>SYSTEM RUNNING PORT 3000 SANDBOX</span>
        </div>
      </footer>

    </div>
  );
}

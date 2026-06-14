/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Claim, VerificationResult, TrustSource } from "../types.js";
import { 
  CheckCircle2, AlertTriangle, XCircle, HelpCircle, 
  ExternalLink, BarChart3, Clock, ShieldCheck, 
  ChevronRight, ArrowRight, CornerDownRight, FileCheck2, ShieldAlert
} from "lucide-react";

interface VerificationDashboardProps {
  claims: Claim[];
  results: Record<string, VerificationResult>;
  fileName: string;
}

export default function VerificationDashboard(props: VerificationDashboardProps) {
  const [activeClaimId, setActiveClaimId] = useState<string | null>(
    props.claims.length > 0 ? props.claims[0].id : null
  );

  // Derive global metrics
  const totalClaims = props.claims.length;
  const verifiedList = Object.values(props.results).filter(r => r.status === "Verified");
  const inaccurateList = Object.values(props.results).filter(r => r.status === "Inaccurate");
  const falseList = Object.values(props.results).filter(r => r.status === "False");
  const unverifiedList = Object.values(props.results).filter(r => r.status === "Unverified");

  const verifiedCount = verifiedList.length;
  const inaccurateCount = inaccurateList.length;
  const falseCount = falseList.length;
  const unverifiedCount = unverifiedList.length;

  const totalScored = Object.values(props.results).length;
  const avgConfidence = totalScored > 0
    ? Math.round(Object.values(props.results).reduce((acc, r) => acc + r.confidenceScore, 0) / totalScored)
    : 0;

  // Resilience score formula: Verified (100 pts), Inaccurate (40 pts), False (0 pts), Unverified (50 pts)
  const resilienceIndex = totalScored > 0
    ? Math.round(
        (verifiedCount * 100 + inaccurateCount * 40 + unverifiedCount * 50) / totalScored
      )
    : 100;

  // Gather unique domains and rank them by trust
  const allSources: TrustSource[] = [];
  Object.values(props.results).forEach(r => {
    r.sources.forEach(source => {
      if (!allSources.some(s => s.url === source.url)) {
        allSources.push(source);
      }
    });
  });

  // Sort sources by authority score
  const sortedSources = [...allSources].sort((a, b) => b.authorityScore - a.authorityScore);

  const getResilienceRating = (score: number) => {
    if (score >= 85) return { text: "CRITICAL INTEGRITY (EXCELLENT)", color: "text-emerald-700 bg-emerald-50 border-emerald-200" };
    if (score >= 60) return { text: "COMPROMISED (CONTAINS METRIC ERRORS)", color: "text-amber-700 bg-amber-50 border-amber-200" };
    return { text: "VOLATILE / TOXIC TRAP DOCUMENT", color: "text-rose-700 bg-rose-50 border-rose-200 animate-pulse" };
  };

  const getStatusBadge = (status: "Verified" | "Inaccurate" | "False" | "Unverified") => {
    switch (status) {
      case "Verified":
        return (
          <span className="flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            <CheckCircle2 className="size-3.5" /> Verified
          </span>
        );
      case "Inaccurate":
        return (
          <span className="flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
            <AlertTriangle className="size-3.5" /> Inaccurate
          </span>
        );
      case "False":
        return (
          <span className="flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
            <XCircle className="size-3.5" /> False
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-full">
            <HelpCircle className="size-3.5" /> Unverified
          </span>
        );
    }
  };

  const getConfidenceRatingColor = (score: number) => {
    if (score >= 80) return "text-emerald-600 bg-emerald-50";
    if (score >= 50) return "text-amber-600 bg-amber-50";
    return "text-rose-600 bg-rose-50";
  };

  const activeClaim = props.claims.find(c => c.id === activeClaimId);
  const activeResult = activeClaim ? props.results[activeClaim.id] : null;

  return (
    <div id="results-dashboard" className="my-8">
      {/* 1. Bento Stat Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        
        {/* Gauge Gauge Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm md:col-span-2 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-2">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Document Truth Index</p>
              <h2 className="text-4xl font-extrabold text-slate-800 focus:outline-none">{resilienceIndex}%</h2>
            </div>
            <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border ${getResilienceRating(resilienceIndex).color}`}>
              {getResilienceRating(resilienceIndex).text}
            </span>
          </div>
          
          <div className="my-3">
            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-1000 ${
                  resilienceIndex >= 85 ? "bg-emerald-500" : resilienceIndex >= 60 ? "bg-amber-500" : "bg-rose-500"
                }`}
                style={{ width: `${resilienceIndex}%` }}
              />
            </div>
          </div>
          
          <p className="text-[11px] text-slate-400">
            Calculated score incorporating verified assertions vs. critical date and statistical anomalies.
          </p>
        </div>

        {/* Aggregate Confidence Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Average Confidence</p>
            <h2 className="text-3xl font-extrabold text-slate-800">{avgConfidence}%</h2>
          </div>
          <div className="mt-4">
            <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
              Evidence fresh & aligned
            </span>
            <p className="text-[10px] text-slate-400 mt-1.5 leading-normal">
              Freshness index factoring domain auth & web source recency.
            </p>
          </div>
        </div>

        {/* Claim Ledger counts */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2.5">Audit Breakdown</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-100 p-1.5 rounded-md font-bold">
                <CheckCircle2 className="size-3.5 shrink-0" /> {verifiedCount} Verified
              </div>
              <div className="flex items-center gap-1 text-amber-700 bg-amber-50 border border-amber-100 p-1.5 rounded-md font-bold">
                <AlertTriangle className="size-3.5 shrink-0" /> {inaccurateCount} Inacc
              </div>
              <div className="flex items-center gap-1 text-rose-700 bg-rose-50 border border-rose-100 p-1.5 rounded-md font-bold">
                <XCircle className="size-3.5 shrink-0" /> {falseCount} False
              </div>
              <div className="flex items-center gap-1 text-slate-700 bg-slate-50 border border-slate-100 p-1.5 rounded-md font-bold">
                <HelpCircle className="size-3.5 shrink-0" /> {unverifiedCount} Unver
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* 2. Interactive claims explorer side-by-side */}
      <div className="grid grid-cols-1 lg:grid-cols-11 border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden mb-8">
        
        {/* Left Column Ledger list */}
        <div className="lg:col-span-4 border-r border-slate-200 overflow-hidden flex flex-col h-[520px]">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-widest">Verify Ledger</h4>
            <span className="text-[10px] text-slate-400">{totalScored} of {totalClaims} checked</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {props.claims.map((claim) => {
              const res = props.results[claim.id];
              const isActive = claim.id === activeClaimId;
              return (
                <div
                  key={claim.id}
                  id={`side-ledger-${claim.id}`}
                  onClick={() => setActiveClaimId(claim.id)}
                  className={`p-3.5 text-left transition cursor-pointer select-none ${
                    isActive ? "bg-indigo-50/40 border-l-4 border-indigo-600" : "hover:bg-slate-50/50"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-700 line-clamp-1 mb-1">
                    "{claim.text}"
                  </p>
                  
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <span className="text-[9px] px-1.5 py-0.5 bg-slate-100 text-slate-600 uppercase font-bold rounded">
                      {claim.category}
                    </span>
                    {res ? (
                      <span className={`text-[9px] font-bold uppercase shrink-0 ${
                        res.status === "Verified" ? "text-emerald-700" :
                        res.status === "Inaccurate" ? "text-amber-700" :
                        res.status === "False" ? "text-rose-700" : "text-slate-500"
                      }`}>
                        ● {res.status}
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-400 font-mono animate-pulse">Pending...</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column details viewer */}
        <div className="lg:col-span-7 flex flex-col h-[520px] overflow-y-auto p-6 bg-slate-50/30">
          {activeClaim && activeResult ? (
            <div id="active-claim-report-viewer">
              {/* Heading */}
              <div className="flex flex-wrap justify-between items-start gap-4 pb-4 border-b border-slate-200 mb-6">
                <div>
                  <span className="text-[9px] text-indigo-700 bg-indigo-50 border border-indigo-200 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider mb-2 inline-block">
                    {activeClaim.category} Assertion Analysis
                  </span>
                  <h3 className="text-lg font-bold text-slate-800 leading-snug">
                    "{activeClaim.text}"
                  </h3>
                </div>
                <div>{getStatusBadge(activeResult.status)}</div>
              </div>

              {/* Side by side original claim vs corrected block */}
              {(activeResult.status === "False" || activeResult.status === "Inaccurate") && activeResult.correctedFact && (
                <div id="correction-bento-card" className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  <div className="bg-rose-50 border border-rose-100 rounded-xl p-4">
                    <h5 className="text-[10px] font-extrabold text-rose-700 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                      <ShieldAlert className="size-4" /> Original Assertion (Deceptive/Incorrect)
                    </h5>
                    <p className="text-xs text-rose-800 italic leading-relaxed">
                      "{activeClaim.text}"
                    </p>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 shadow-sm animate-fade-in">
                    <h5 className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                      <ShieldCheck className="size-4" /> Corrected Fact (Grounded Synthesis)
                    </h5>
                    <p className="text-xs text-emerald-800 font-semibold leading-relaxed">
                      "{activeResult.correctedFact}"
                    </p>
                  </div>
                </div>
              )}

              {/* Reasoning */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm mb-6">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-1">
                  <BarChart3 className="size-4 text-indigo-500" /> Grounded Reasoning Analysis
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                  {activeResult.reasoning}
                </p>
              </div>

              {/* Scores metric metrics */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                <div className="bg-white border border-slate-100 p-3 rounded-lg text-center">
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Alignment</p>
                  <h4 className="text-lg font-extrabold text-slate-700">{activeResult.agreementScore}%</h4>
                </div>
                
                <div className="bg-white border border-slate-100 p-3 rounded-lg text-center">
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Freshness</p>
                  <h4 className="text-lg font-extrabold text-slate-700">{activeResult.recencyScore}%</h4>
                </div>

                <div className={`border p-3 rounded-lg text-center ${getConfidenceRatingColor(activeResult.confidenceScore)}`}>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Confidence</p>
                  <h4 className="text-lg font-extrabold">{activeResult.confidenceScore}%</h4>
                </div>
              </div>

              {/* Evidence References */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-emerald-600" /> Sourced Trust Web References ({activeResult.sources.length})
                </h4>
                {activeResult.sources.length === 0 ? (
                  <p className="text-xs text-slate-400 bg-slate-100 p-3.5 rounded-lg border border-slate-200 italic">
                    Could not identify direct authoritative source matching on search query grounding. Assessed with standard Gemini knowledge base fallback. 
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm">
                    {activeResult.sources.map((source, sIdx) => (
                      <div key={sIdx} className="p-3 flex items-center justify-between hover:bg-slate-50 transition">
                        <div className="flex-1 min-w-0 pr-4">
                          <p className="text-xs font-semibold text-slate-700 truncate">{source.title}</p>
                          <span className="text-[9px] text-slate-400 font-mono flex items-center gap-1 mt-0.5 truncate">
                            {source.domain} | Rating: 
                            <span className={`font-bold ${
                              source.trustRating === "HIGH" ? "text-emerald-600" : "text-amber-500"
                            }`}>
                              [{source.trustRating} - {source.authorityScore}]
                            </span>
                          </span>
                        </div>
                        <a
                          id={`source-reference-link-${sIdx}`}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 rounded-md text-slate-600 hover:text-slate-800 transition shrink-0"
                        >
                          <ExternalLink className="size-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
              <FileCheck2 className="size-16 stroke-1 text-slate-300 animate-pulse" />
              <p className="text-sm font-semibold">Verification data uninitialized.</p>
              <p className="text-xs text-slate-400 font-sans">Trigger claim ledger audit verification on the inspection console.</p>
            </div>
          )}
        </div>

      </div>

      {/* 3. Global Sources Authority ledger of trust */}
      {sortedSources.length > 0 && (
        <div id="sources-audit-log-card" className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <h3 className="font-bold text-slate-800 tracking-tight text-sm uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <ShieldCheck className="size-4.5 text-indigo-600" />
            Global Sourced Verification Reference Log ({sortedSources.length})
          </h3>
          <p className="text-xs text-slate-400 mb-4 pb-2 border-b border-slate-100">
            Audit domains logged during background web searches, prioritized by authority scoring mechanics.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sortedSources.map((source, sIdx) => (
              <div 
                key={sIdx} 
                id={`global-source-bento-${sIdx}`}
                className="p-3 border border-slate-100 rounded-lg hover:border-slate-200 bg-slate-50/40 transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start gap-1 pb-1">
                    <p className="text-xs font-bold text-slate-700 truncate max-w-[160px]">{source.title}</p>
                    <span className={`text-[8px] font-extrabold px-1.5 rounded uppercase ${
                      source.trustRating === "HIGH" ? "text-emerald-700 bg-emerald-50 border border-emerald-100" : "text-amber-700 bg-amber-50 border border-amber-100"
                    }`}>
                      {source.trustRating}
                    </span>
                  </div>
                  <span className="text-[10px] text-indigo-600 font-mono truncate block pb-1">{source.domain}</span>
                </div>

                <div className="flex justify-between items-center pt-2.5 mt-2.5 border-t border-slate-100/60">
                  <span className="text-[9px] text-slate-400 shrink-0">
                    Authority: <span className="font-bold text-slate-600">{source.authorityScore}</span>
                  </span>
                  <a
                    id={`source-external-link-${sIdx}`}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-indigo-600 font-semibold flex items-center gap-1 shrink-0 hover:underline hover:text-indigo-800 transition"
                  >
                    View Domain <ExternalLink className="size-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}

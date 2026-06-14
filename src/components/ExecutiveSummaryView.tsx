/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { VerificationReport } from "../types.js";
import { ArrowLeft, ArrowDownToLine, RefreshCw, FileCheck2, Clock, CheckCircle } from "lucide-react";

interface ExecutiveSummaryViewProps {
  report: VerificationReport;
  onReset: () => void;
}

export default function ExecutiveSummaryView(props: ExecutiveSummaryViewProps) {
  
  const handleDownloadReport = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(props.report, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `truth_layer_report_${Date.now()}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (e) {
      console.error(e);
      alert("Failed to compile or download your audit report.");
    }
  };

  const formattedSummaries = props.report.executiveSummary || "";

  return (
    <div id="executive-summary-panel" className="max-w-4xl mx-auto my-6 animate-fade-in">
      {/* Control Actions Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6 pb-4 border-b border-slate-200">
        <button
          id="audit-reset-top-btn"
          onClick={props.onReset}
          className="text-xs font-semibold px-3.5 py-2 hover:bg-slate-100 rounded-lg text-slate-600 transition flex items-center gap-1.5"
        >
          <ArrowLeft className="size-4" /> Start New Audit
        </button>

        <div className="flex gap-2">
          {/* Download JSON structured ledger */}
          <button
            id="download-json-ledger-btn"
            onClick={handleDownloadReport}
            className="text-xs font-semibold px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white shadow-sm rounded-lg flex items-center gap-1.5 transition"
          >
            <ArrowDownToLine className="size-4" /> Export Verification JSON
          </button>
        </div>
      </div>

      {/* Meta Audit Summary Information Card */}
      <div id="meta-summary-card" className="bg-gradient-to-br from-indigo-900 to-slate-900 text-white rounded-xl p-6 shadow-md mb-8 flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
        <div>
          <span className="text-[9px] uppercase tracking-wider font-extrabold text-indigo-200 bg-indigo-950/50 border border-indigo-800/40 px-2 py-0.5 rounded-full mb-1.5 inline-block">
            Audit Executive Summary
          </span>
          <h2 className="text-xl font-bold tracking-tight mb-1">{props.report.fileName}</h2>
          
          <div className="flex flex-wrap gap-4 text-xs text-indigo-200 font-mono mt-3">
            <span className="flex items-center gap-1">
              <FileCheck2 className="size-3.5" /> Size: {props.report.fileSize}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" /> Date: {new Date(props.report.compiledAt).toLocaleDateString()}
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle className="size-3.5 text-emerald-400" /> Integrity Score: {props.report.averageConfidence}%
            </span>
          </div>
        </div>

        <div className="bg-indigo-950/60 p-4 border border-indigo-800/20 rounded-xl text-center self-stretch md:self-auto flex flex-col justify-center min-w-[140px]">
          <h4 className="text-2xl font-black text-white">{props.report.totalClaims}</h4>
          <p className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider mt-0.5">Claims Verified</p>
        </div>
      </div>

      {/* Executive Briefing Report Section */}
      <div id="auditor-briefing-report" className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm mb-8">
        <h3 className="font-extrabold text-slate-800 tracking-tight text-sm uppercase tracking-wider mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
          <FileCheck2 className="size-4.5 text-indigo-600 animate-pulse" />
          Lead Forensic Auditor's Narrative Briefing
        </h3>

        <div className="prose prose-sm text-slate-600 max-w-none text-xs leading-relaxed space-y-4">
          {formattedSummaries.split("\n\n").map((para, pIdx) => {
            if (!para.trim()) return null;
            
            // Render basic markdown headings if model generated them
            if (para.startsWith("###")) {
              return <h4 key={pIdx} className="font-bold text-slate-800 text-sm pt-2 mb-1">{para.replace("###", "").trim()}</h4>;
            }
            if (para.startsWith("##")) {
              return <h3 key={pIdx} className="font-extrabold text-slate-800 text-base pt-3 mb-1.5">{para.replace("##", "").trim()}</h3>;
            }
            if (para.startsWith("#")) {
              return <h2 key={pIdx} className="font-black text-slate-900 text-lg pt-4 mb-2">{para.replace("#", "").trim()}</h2>;
            }

            // Regular paragraph formatting
            return (
              <p key={pIdx} className="leading-relaxed hover:text-slate-800 transition">
                {para}
              </p>
            );
          })}
        </div>
      </div>

      {/* Audit completed footer */}
      <div className="text-center pb-8 flex flex-col items-center gap-3">
        <p className="text-xs text-slate-400">
          This document is audited in compliance with Google DeepMind Antigravity Fact-Checking specifications.
        </p>
        <button
          id="bottom-start-over-btn"
          onClick={props.onReset}
          className="text-xs font-bold px-4 py-2 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition shadow-sm inline-flex items-center gap-1.5"
        >
          <RefreshCw className="size-4" /> Start New Document Audit
        </button>
      </div>

    </div>
  );
}

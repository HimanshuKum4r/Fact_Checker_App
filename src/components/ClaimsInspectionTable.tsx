/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Claim, ClaimCategory } from "../types.js";
import { Search, ListFilter, Check, HelpCircle, Activity } from "lucide-react";

interface ClaimsInspectionTableProps {
  claims: Claim[];
  onTriggerVerification: (selectedClaimIds: string[]) => void;
  isVerifying: boolean;
}

export default function ClaimsInspectionTable(props: ClaimsInspectionTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<ClaimCategory | "ALL">("ALL");
  const [selectedClaimIds, setSelectedClaimIds] = useState<string[]>(props.claims.map(c => c.id)); // Default select all

  // Filter Claim Set
  const filteredClaims = props.claims.filter((claim) => {
    const matchesSearch = claim.text.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          claim.context.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = selectedCategory === "ALL" || claim.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const handleToggleSelectAll = () => {
    if (selectedClaimIds.length === filteredClaims.length) {
      setSelectedClaimIds([]);
    } else {
      setSelectedClaimIds(filteredClaims.map((c) => c.id));
    }
  };

  const handleToggleClaim = (id: string) => {
    if (selectedClaimIds.includes(id)) {
      setSelectedClaimIds(selectedClaimIds.filter((cid) => cid !== id));
    } else {
      setSelectedClaimIds([...selectedClaimIds, id]);
    }
  };

  const getCategoryTheme = (cat: ClaimCategory) => {
    switch (cat) {
      case ClaimCategory.STATISTIC:
        return "bg-amber-50 text-amber-700 border-amber-200";
      case ClaimCategory.PERCENTAGE:
        return "bg-teal-50 text-teal-700 border-teal-200";
      case ClaimCategory.DATE:
        return "bg-sky-50 text-sky-700 border-sky-200";
      case ClaimCategory.FINANCIAL:
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case ClaimCategory.TECHNICAL:
        return "bg-pink-50 text-pink-700 border-pink-200";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  const handleStartVerify = () => {
    if (selectedClaimIds.length === 0) return;
    props.onTriggerVerification(selectedClaimIds);
  };

  return (
    <div id="claims-inspection-card" className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden mb-8">
      {/* Table Header Filter controls */}
      <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-800 tracking-tight flex items-center gap-1.5">
            <Activity className="size-4 text-indigo-600 animate-pulse" />
            Extracted Factual Claims ({props.claims.length})
          </h3>
          <p className="text-xs text-slate-500">Review, filter, and audit assertions extracted via Pydantic schema validation.</p>
        </div>

        <div className="flex gap-2.5 w-full md:w-auto">
          {/* Search */}
          <div className="relative flex-1 md:w-60">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <input
              id="search-claim-input"
              type="text"
              placeholder="Search claims..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-indigo-500 transition"
            />
          </div>

          {/* Tag Filter */}
          <div className="relative">
            <ListFilter className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <select
              id="category-filter-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as any)}
              className="text-xs pl-9 pr-6 py-2 border border-slate-200 rounded-lg outline-none bg-white focus:border-indigo-500 appearance-none cursor-pointer transition"
            >
              <option value="ALL">All Categories</option>
              {Object.values(ClaimCategory).map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Claims list / grid */}
      <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
        {filteredClaims.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No extracted assertions match your search pattern.
          </div>
        ) : (
          filteredClaims.map((claim) => {
            const isChecked = selectedClaimIds.includes(claim.id);
            return (
              <div
                key={claim.id}
                id={`claim-row-${claim.id}`}
                onClick={() => !props.isVerifying && handleToggleClaim(claim.id)}
                className={`p-4 flex items-start gap-4 transition-all cursor-pointer ${
                  isChecked ? "bg-indigo-50/20" : "hover:bg-slate-50/40"
                } ${props.isVerifying ? "pointer-events-none opacity-80" : ""}`}
              >
                {/* Custom Checkbox */}
                <div className="mt-1">
                  <div
                    className={`size-4 rounded border flex items-center justify-center transition-all ${
                      isChecked
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {isChecked && <Check className="size-2.5 stroke-[4px]" />}
                  </div>
                </div>

                {/* Info block */}
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border rounded-full ${getCategoryTheme(claim.category)}`}>
                      {claim.category}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      ID: {claim.id.substring(14)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-800 mb-1 leading-relaxed">
                    "{claim.text}"
                  </p>
                  <p className="text-xs text-slate-400 font-sans italic leading-relaxed">
                    Context: ...{claim.context.trim()}...
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Control Footer */}
      <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-4">
        <button
          id="toggle-select-all-btn"
          onClick={handleToggleSelectAll}
          disabled={props.isVerifying}
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 disabled:text-slate-400"
        >
          {selectedClaimIds.length === filteredClaims.length ? "De-select All" : "Select All Visible"}
        </button>

        <button
          id="trigger-audit-btn"
          onClick={handleStartVerify}
          disabled={selectedClaimIds.length === 0 || props.isVerifying}
          className="text-xs font-semibold px-5 py-2.5 rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed shadow transition flex items-center gap-1.5"
        >
          {props.isVerifying ? (
            <>
              <svg className="animate-spin -ml-1 mr-1.5 h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Running Claims Audit...
            </>
          ) : (
            `Verify ${selectedClaimIds.length} Claims`
          )}
        </button>
      </div>
    </div>
  );
}

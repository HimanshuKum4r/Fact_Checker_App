/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { Upload, FileText, AlertTriangle, ArrowRight } from "lucide-react";
import { extractTextFromPdf } from "../utils/pdfExtractor.js";

interface DocumentUploadProps {
  onTextExtracted: (text: string, sourceName: string, sourceSize: string) => void;
}

export default function DocumentUpload(props: DocumentUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [parsingProgress, setParsingProgress] = useState<number | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [rawText, setRawText] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const handleFile = async (file: File) => {
    if (!file) return;
    setErrorMessage(null);

    if (file.type !== "application/pdf" && !file.name.endsWith(".pdf")) {
      setErrorMessage("Unsupported file type. Please upload a valid PDF document containing claims.");
      return;
    }

    try {
      setParsingProgress(0);
      const sizeStr = formatFileSize(file.size);
      const text = await extractTextFromPdf(file, (pct) => {
        setParsingProgress(pct);
      });

      if (!text || text.trim().length === 0) {
        throw new Error("No readable text could be extracted from this PDF document. Ensure it's not scanned/purely image-based inside.");
      }

      props.onTextExtracted(text, file.name, sizeStr);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Failed to extract text from the PDF file. Please try pasting the text manually.");
    } finally {
      setParsingProgress(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleManualUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  };

  const handleSubmitText = () => {
    if (!rawText.trim()) {
      setErrorMessage("Please paste or type factual text to analyze.");
      return;
    }
    setErrorMessage(null);
    props.onTextExtracted(rawText, "Pasted Claims Sheet", `${(rawText.length / 1024).toFixed(1)} KB`);
  };

  return (
    <div id="document-upload-panel" className="max-w-3xl mx-auto my-6">
      {/* Header and Toggle Button */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">Upload Target Source</h2>
          <p className="text-sm text-slate-500">Provide the claim-containing PDF for deep forensic audit.</p>
        </div>
        <button
          id="toggle-paste-mode-btn"
          onClick={() => {
            setPasteMode(!pasteMode);
            setErrorMessage(null);
          }}
          className="text-xs font-semibold px-3 py-1.5 rounded-md border border-slate-200 hover:border-slate-300 text-slate-600 transition"
        >
          {pasteMode ? "Switch to PDF Drag & Drop" : "Paste Claims Manually"}
        </button>
      </div>

      {errorMessage && (
        <div id="upload-error-banner" className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-sm flex items-start gap-2.5">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Drag and Drop Container */}
      {!pasteMode ? (
        <div
          id="dropzone-container"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`h-64 border-2 border-dashed rounded-xl cursor-pointer flex flex-col items-center justify-center p-6 text-center transition-all ${
            isDragging
              ? "border-indigo-500 bg-indigo-50/40"
              : "border-slate-300 bg-white hover:border-slate-400"
          }`}
        >
          <input
            id="file-picker-input"
            type="file"
            ref={fileInputRef}
            onChange={handleManualUpload}
            accept=".pdf"
            className="hidden"
          />

          {parsingProgress !== null ? (
            <div id="parsing-progress-box" className="w-full max-w-sm flex flex-col items-center">
              <FileText className="size-12 text-indigo-500 animate-pulse mb-3" />
              <h3 className="text-sm font-semibold text-slate-700 mb-1">Parsing PDF Content</h3>
              <p className="text-xs text-slate-500 mb-3">Extracting factual text pages : {parsingProgress}%</p>
              <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-indigo-600 h-1.5 transition-all duration-300 rounded-full"
                  style={{ width: `${parsingProgress}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="p-4 bg-slate-50 rounded-full border border-slate-100 shadow-sm mb-4">
                <Upload className="size-8 text-indigo-600" />
              </div>
              <h3 className="text-base font-semibold text-slate-700 mb-1">Drag and drop your PDF here</h3>
              <p className="text-xs text-slate-400 max-w-xs leading-normal">
                Supports claims trap-documents, quarterly reviews, product spec sheets up to 25MB
              </p>
              <button
                id="browse-files-btn"
                type="button"
                className="mt-4 text-xs font-semibold px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg shadow-sm transition"
              >
                Browse Local Files
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Manual Form Inputs */
        <div id="manual-text-form" className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm">
          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
            Paste Claims Sheet or Manuscript
          </label>
          <textarea
            id="manual-claim-textarea"
            rows={8}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Example: Company launched the service on May 12, 2024. GDP growth hit 4.2% in Q1. Our platform features 99.999% uptime under specification SP-102..."
            className="w-full text-sm border border-slate-200 rounded-lg p-3 outline-none focus:border-indigo-500 transition font-sans leading-relaxed resize-none"
          />
          <div className="mt-4 flex justify-end">
            <button
              id="analyze-text-btn"
              onClick={handleSubmitText}
              className="text-xs font-semibold px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center gap-1.5 shadow-sm transition"
            >
              Analyze Claims <ArrowRight className="size-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

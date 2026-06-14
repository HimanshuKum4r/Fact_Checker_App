"""
TRUTH LAYER - app.py
An enterprise-grade Streamlit application for factual claims forensic auditing
and grounded verification indexing.
"""
import io
import json
import streamlit as st
import pandas as pd
from config import GEMINI_API_KEY
from models import Claim, ClaimCategory, VerificationResult, VerificationReport
from pdf_parser import extract_text_from_pdf
from claim_extractor import extract_claims_from_text
from search_agent import run_grounded_web_search
from verifier import verify_single_claim
from report_generator import synthesize_executive_report

# Configure Page Layout and Styles
st.set_page_config(
    page_title="Truth Layer | Fact Checker & Claims Auditor",
    page_icon="🛡️",
    layout="wide",
    initial_sidebar_state="expanded"
)

# UI Accent Styling inject
st.markdown("""
<style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');
    
    html, body, [class*="css"] {
        font-family: 'Inter', sans-serif;
    }
    
    .main-title {
        font-size: 2.2rem;
        font-weight: 800;
        background: linear-gradient(135deg, #4f46e5 0%, #1e1b4b 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        letter-spacing: -0.025em;
        margin-bottom: 0.1rem;
    }
    
    .subtitle {
        font-size: 0.85rem;
        font-weight: 600;
        color: #64748b;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        margin-bottom: 1.5rem;
    }
    
    .bento-card {
        background-color: #fafafa;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 1.25rem;
        margin-bottom: 1rem;
    }
    
    .badge-statistic { background-color: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
    .badge-percentage { background-color: #ccfbf1; color: #0f766e; border: 1px solid #99f6e4; }
    .badge-date { background-color: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; }
    .badge-financial { background-color: #d1fae5; color: #047857; border: 1px solid #6ee7b7; }
    .badge-technical { background-color: #fce7f3; color: #be185d; border: 1px solid #fbcfe8; }
    .badge-general { background-color: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
    
    .badge {
        padding: 0.15rem 0.5rem;
        border-radius: 9999px;
        font-size: 0.65rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.025em;
        display: inline-block;
    }
</style>
""", unsafe_allow_html=True)

# Helper function to clear state
def reset_audit_session():
    st.session_state.step = "upload"
    st.session_state.file_name = ""
    st.session_state.file_size = ""
    st.session_state.raw_text = ""
    st.session_state.claims = []
    st.session_state.selected_claim_ids = []
    st.session_state.results = {}
    st.session_state.report = None
    st.session_state.active_claim_index = None

# Initialize Session State
if "step" not in st.session_state:
    reset_audit_session()

# Sidebar Info Panel
with st.sidebar:
    st.markdown('<div class="main-title" style="font-size:1.6rem;">TRUTH LAYER</div>', unsafe_allow_html=True)
    st.markdown('<div class="subtitle" style="font-size:0.65rem; margin-bottom:1rem;">Claims Forensic Audit Suite</div>', unsafe_allow_html=True)
    
    st.markdown("---")
    
    st.markdown("### 📋 Configuration Metadata")
    if GEMINI_API_KEY:
        st.success("API Credentials Configured")
    else:
        st.warning("GEMINI_API_KEY is currently uninitialized.")
        st.info("Ensure it is supplied via terminal settings or environmental exports.")
        
    st.markdown("---")
    
    st.markdown("### 🏛️ Domain Reference Scoring")
    st.caption("Institutions evaluated on authority ratios:")
    st.markdown("• **High Authority (90-100)**: `.gov`, `.edu`, verified research networks (IMF, Bloomberg, World Bank)")
    st.markdown("• **Medium Authority (60-80)**: Popular tech repositories, reference wiki sheets, validated outlets")
    st.markdown("• **Standard (40-50)**: Default commercial sites and unknown blogs")
    
    st.markdown("---")
    st.caption("TRUTH LAYER © 2026. Audit Compliant Engine. Powered by Google Gemini Grounding models.")

# Main Application Stage Layout
st.markdown('<div class="main-title">TRUTH LAYER</div>', unsafe_allow_html=True)
st.markdown('<div class="subtitle">Claims Forensic Audit & Web Grounding Engine</div>', unsafe_allow_html=True)

# ==========================================
# STEP 1: UPLOAD PHASE
# ==========================================
if st.session_state.step == "upload":
    st.markdown("### 📤 Upload Target Resource")
    st.write("Provide the claim-containing PDF document or paste factual claim manuscripts below to run deep grounding validations.")
    
    if not GEMINI_API_KEY:
        st.error(
            "GEMINI_API_KEY is not configured. Configure it in your environment or use `.streamlit/secrets.toml` before uploading a document."
        )
        st.markdown("*The claim extraction engine is disabled until the secure API key is available.*")

    upload_tab, paste_tab = st.tabs(["📄 Upload PDF Document", "📝 Paste Claims Manually"])
    
    with upload_tab:
        uploaded_file = st.file_uploader("Choose a PDF File (Max 25MB)", type=["pdf"])
        if uploaded_file is not None:
            if not GEMINI_API_KEY:
                st.warning("Upload is disabled until GEMINI_API_KEY is configured.")
            else:
                # Process File
                try:
                    with st.spinner("Parsing text allocations page-by-page..."):
                        bytes_data = uploaded_file.getvalue()
                        file_size_kb = len(bytes_data) / 1024
                        file_size_str = f"{file_size_kb:.1f} KB" if file_size_kb < 1021 else f"{(file_size_kb/1024):.2f} MB"
                        
                        extracted_text = extract_text_from_pdf(io.BytesIO(bytes_data))
                        
                    if extracted_text:
                        st.success("PDF document read completed successfully.")
                        
                        # Trigger extraction stage
                        with st.spinner("Running deep schema-validated extraction pipeline..."):
                            claims = extract_claims_from_text(extracted_text)
                            
                        if claims:
                            st.session_state.file_name = uploaded_file.name
                            st.session_state.file_size = file_size_str
                            st.session_state.raw_text = extracted_text
                            st.session_state.claims = claims
                            st.session_state.selected_claim_ids = [c.id for c in claims]
                            st.session_state.step = "claims"
                            st.rerun()
                        else:
                            st.warning("No discrete factual statistics or milestone parameters could be decoded.")
                except Exception as e:
                    st.error(f"Failed to read PDF document: {str(e)}")
                    
    with paste_tab:
        manual_title = st.text_input("Source Identifier Title", value="Pasted Claims Sheet")
        pasted_text = st.text_area(
            "Paste Claims Sheet or Manuscript", 
            placeholder="Example: Company launched the service on May 12, 2024. GDP growth hit 4.2% in Q1. Our platform features 99.999% uptime under specification SP-102...",
            height=250
        )
        
        if not GEMINI_API_KEY:
            st.warning("Manual evaluation is disabled until GEMINI_API_KEY is configured.")
        
        if GEMINI_API_KEY and st.button("Evaluate Pasted Content", type="primary"):
            if not pasted_text.strip():
                st.error("Please insert manuscript text assertions.")
            else:
                try:
                    with st.spinner("Extracting schemas..."):
                        claims = extract_claims_from_text(pasted_text)
                    if claims:
                        st.session_state.file_name = manual_title
                        st.session_state.file_size = f"{(len(pasted_text) / 1024):.1f} KB"
                        st.session_state.raw_text = pasted_text
                        st.session_state.claims = claims
                        st.session_state.selected_claim_ids = [c.id for c in claims]
                        st.session_state.step = "claims"
                        st.rerun()
                    else:
                        st.error("No factual metrics, dates or ratios detected in text.")
                except Exception as e:
                    st.error(f"Extraction failed: {str(e)}")

# ==========================================
# STEP 2: CLAIMS INSPECTION LEDGER
# ==========================================
elif st.session_state.step == "claims":
    st.markdown("### 🔎 Factual Claims Ledger")
    
    col_a, col_b = st.columns([3, 1])
    with col_a:
        st.write(f"**Target Identifier**: {st.session_state.file_name} ({st.session_state.file_size})")
    with col_b:
        if st.button("Choose Different File", use_container_width=True):
            reset_audit_session()
            st.rerun()
            
    st.markdown("---")
    
    # Filtering Control Interface
    search_term = st.text_input("🔍 Search Claims Text", "")
    category_filter = st.selectbox(
        "🏷️ Filter by Category",
        ["ALL"] + [cat.value for cat in ClaimCategory]
    )
    
    # Compute Filtered Claims list
    filtered_claims = []
    for c in st.session_state.claims:
        matches_text = search_term.lower() in c.text.lower() or search_term.lower() in c.context.lower()
        matches_cat = category_filter == "ALL" or c.category.value == category_filter
        if matches_text and matches_cat:
            filtered_claims.append(c)
            
    st.write(f"Asserted Statements Isolated: **{len(filtered_claims)}**")
    
    # Custom Selection Controls
    st.markdown("Select claims to examine by toggling ledger checkboxes below:")
    
    # Render Claims list with Selectboxes
    claim_selections = {}
    for c in filtered_claims:
        badge_class = f"badge-{c.category.value.lower()}"
        col_c, col_d = st.columns([12, 1])
        
        with col_c:
            st.markdown(
                f'<span class="badge {badge_class}">{c.category.value}</span> '
                f'<strong>"{c.text}"</strong>'
                f'<br><span style="font-size:0.75rem; color:#64748b; font-style:italic;">Context: ...{c.context.strip()}...</span>',
                unsafe_allow_html=True
            )
            st.markdown("<br>", unsafe_allow_html=True)
            
        with col_d:
            is_checked = c.id in st.session_state.selected_claim_ids
            selected = st.checkbox("", value=is_checked, key=f"sel_{c.id}")
            claim_selections[c.id] = selected
            
    # Sync selected claims
    st.session_state.selected_claim_ids = [cid for cid, sel in claim_selections.items() if sel]
    
    st.markdown("---")
    
    col_e, col_f = st.columns([1, 1])
    with col_e:
        if st.button("Select All Claims", use_container_width=False):
            st.session_state.selected_claim_ids = [c.id for c in st.session_state.claims]
            st.rerun()
    with col_f:
        if st.button("Audit Verified Claims", type="primary", use_container_width=True):
            if not st.session_state.selected_claim_ids:
                st.error("Please mark at least one claim checkbox to run evaluation.")
            else:
                st.session_state.step = "verifying"
                st.rerun()

# ==========================================
# STEP 3: LIVE AUDIT RUNNING
# ==========================================
elif st.session_state.step == "verifying":
    st.markdown("### ⚙️ Performing Live Claims Audit")
    
    claims_to_check = [c for c in st.session_state.claims if c.id in st.session_state.selected_claim_ids]
    total_to_verify = len(claims_to_check)
    
    progress_bar = st.progress(0)
    status_text = st.empty()
    active_claim_box = st.empty()
    live_history_box = st.empty()
    
    verified_results = {}
    live_ticks = []
    
    for idx, claim in enumerate(claims_to_check):
        pct = (idx + 1) / total_to_verify
        progress_bar.progress(pct)
        status_text.write(f"Investigating segment **{idx+1} of {total_to_verify}**...")
        
        active_claim_box.markdown(f"""
        <div class="bento-card" style="border-left: 4px solid #4f46e5;">
            <p style="font-size:0.75rem; font-weight:700; color:#4f46e5; text-transform:uppercase; margin-bottom:4px;">Evaluating Assertion:</p>
            <p style="font-weight:600; font-size:0.9rem; margin-bottom:0px;">"{claim.text}"</p>
        </div>
        """, unsafe_allow_html=True)
        
        # 1. Grounding Google Search
        search_res = run_grounded_web_search(claim)
        
        # 2. Verifier Synthesis
        res = verify_single_claim(claim, search_res)
        verified_results[claim.id] = res
        
        # Append live tick
        status_icon = "🟢" if res.status == "Verified" else "🟡" if res.status == "Inaccurate" else "🔴" if res.status == "False" else "⚪"
        live_ticks.append(f"{status_icon} **{res.status}** — \"{claim.text[:55]}...\"")
        
        # Display list
        with live_history_box.container():
            st.markdown("#### Live Verification Logs")
            for tick in reversed(live_ticks):
                st.write(tick)
                
    # 3. Compile report
    status_text.write("Writing comprehensive executive briefing narrative report details...")
    compiled_report = synthesize_executive_report(
        file_name=st.session_state.file_name,
        file_size=st.session_state.file_size,
        claims=claims_to_check,
        results=verified_results
    )
    
    st.session_state.results = verified_results
    st.session_state.report = compiled_report
    st.session_state.step = "completed"
    st.rerun()

# ==========================================
# STEP 4: REPORT DASHBOARD FINDINGS
# ==========================================
elif st.session_state.step == "completed" and st.session_state.report:
    report: VerificationReport = st.session_state.report
    
    # Top Action buttons
    col0_a, col0_b = st.columns([3, 1])
    with col0_a:
        st.markdown(f"### 📑 Findings Report - {report.file_name}")
    with col0_b:
        if st.button("New Audit", use_container_width=True):
            reset_audit_session()
            st.rerun()
            
    # Calculate Resilience score
    verified_count = report.verified_count
    inaccurate_count = report.inaccurate_count
    false_count = report.false_count
    unverified_count = report.unverified_count
    
    # Factual resilience formula
    resilience_score = int(round(
        (verified_count * 100 + inaccurate_count * 40 + unverified_count * 50) / len(report.results)
    )) if report.results else 100
    
    # 1. Bento Dashboard Metrics
    b1, b2, b3 = st.columns([2, 1, 1])
    
    with b1:
        # Determine safety rating
        if resilience_score >= 85:
            rating_text = "CRITICAL INTEGRITY (EXCELLENT)"
            rating_col = "#047857"
            rating_bg = "#d1fae5"
        elif resilience_score >= 60:
            rating_text = "COMPROMISED (METRICS MISALIGNED)"
            rating_col = "#b45309"
            rating_bg = "#fef3c7"
        else:
            rating_text = "VOLATILE / DECEPTIVE MANUSCRIPT"
            rating_col = "#be185d"
            rating_bg = "#fce7f3"
            
        st.markdown(f"""
        <div class="bento-card">
            <p style="font-size:0.75rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:4px;">Document Truth Index</p>
            <h1 style="font-weight:900; color:#1e1b4b; font-size:2.8rem; margin:0px; line-height:1.1;">{resilience_score}%</h1>
            <div style="margin-top:8px; display:inline-block; font-size:0.65rem; font-weight:800; color:{rating_col}; background-color:{rating_bg}; padding:2px 8px; border-radius:4px; text-transform:uppercase;">{rating_text}</div>
        </div>
        """, unsafe_allow_html=True)
        
    with b2:
        st.markdown(f"""
        <div class="bento-card">
            <p style="font-size:0.75rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:4px;">Average Confidence</p>
            <h1 style="font-weight:900; color:#4f46e5; font-size:2.8rem; margin:0px; line-height:1.1;">{report.average_confidence}%</h1>
            <p style="font-size:0.65rem; color:#94a3b8; margin-top:12px;">Based on authority, freshness & alignment ratings.</p>
        </div>
        """, unsafe_allow_html=True)
        
    with b3:
        st.markdown(f"""
        <div class="bento-card" style="padding-bottom:12px;">
            <p style="font-size:0.75rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:6px;">Verdict Logs Ledger</p>
            <div style="font-size:0.75rem; font-weight:600;">
                <span style="color:#047857;">🟢 Verified</span>: {verified_count}<br>
                <span style="color:#b45309;">🟡 Inaccurate</span>: {inaccurate_count}<br>
                <span style="color:#be185d;">🔴 False</span>: {false_count}<br>
                <span style="color:#475569;">⚪ Unverified</span>: {unverified_count}
            </div>
        </div>
        """, unsafe_allow_html=True)

    # Main dashboard column breakdown
    col_dash_left, col_dash_right = st.columns([4, 6])
    
    # Left ledger pane
    with col_dash_left:
        st.markdown("#### 📓 Claim Ledger Feed")
        st.caption("Select a claim assertion to view grounded citation facts:")
        
        # Sort and render claims buttons
        for id_idx, claim in enumerate(report.claims):
            outcome_res = report.results.get(claim.id)
            if not outcome_res: continue
            
            icon = "🟢" if outcome_res.status == "Verified" else "🟡" if outcome_res.status == "Inaccurate" else "🔴" if outcome_res.status == "False" else "⚪"
            
            # Setup interactive state indicator
            is_active = (st.session_state.active_claim_index == id_idx) or (st.session_state.active_claim_index is None and id_idx == 0)
            
            button_label = f"{icon} \"{claim.text[:48]}...\""
            
            if st.button(button_label, key=f"btn_claim_{claim.id}", use_container_width=True):
                st.session_state.active_claim_index = id_idx
                st.rerun()
                
    # Right details review pane
    with col_dash_right:
        st.markdown("#### 🔬 Detailed Forensic Report")
        
        active_idx = st.session_state.active_claim_index if st.session_state.active_claim_index is not None else 0
        if active_idx < len(report.claims):
            selected_claim = report.claims[active_idx]
            selected_res = report.results.get(selected_claim.id)
            
            if selected_res:
                status_color = "#047857" if selected_res.status == "Verified" else "#b45309" if selected_res.status == "Inaccurate" else "#be185d" if selected_res.status == "False" else "#475569"
                
                st.markdown(f"""
                <div style="background-color: white; border: 1px solid #e2e8f0; border-radius:12px; padding:1.25rem;">
                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:8px; margin-bottom:10px;">
                        <span class="badge badge-{selected_claim.category.value.lower()}">{selected_claim.category.value}</span>
                        <span style="font-weight:800; color:{status_color}; font-size:0.8rem; text-transform:uppercase;">● {selected_res.status}</span>
                    </div>
                    <p style="font-size:1.05rem; font-weight:700; color:#1e1b4b; line-height:1.35; margin-bottom:6px;">"{selected_claim.text}"</p>
                    <p style="font-size:0.75rem; color:#64748b; font-style:italic; margin-bottom:15px;">Context: ...{selected_claim.context.strip()}...</p>
                </div>
                """, unsafe_allow_html=True)
                
                # Correction Alert Box if Inaccurate or False
                if selected_res.status in ["Inaccurate", "False"] and selected_res.corrected_fact:
                    st.warning(f"**⚡ Grounded Corrected Fact Rewrite**:\n\n\"{selected_res.corrected_fact}\"")
                    
                # Reasoning Analysis block
                st.markdown("##### 🔍 Grounded Reasoning Analysis")
                st.info(selected_res.reasoning)
                
                # Freshness / Alignment Scores row
                score_col1, score_col2 = st.columns(2)
                with score_col1:
                    st.metric("Factual Freshness Ratio", f"{selected_res.recency_score}%")
                with score_col2:
                    st.metric("Web Grounded Alignment", f"{selected_res.agreement_score}%")
                    
                # Sources sub-section inside the assertion details
                st.markdown("##### 📌 Sourced Citations & Authorities")
                if selected_res.sources:
                    for s_idx, source in enumerate(selected_res.sources):
                        authority_badge = "[HIGH]" if source.trust_rating == "HIGH" else "[MED]" if source.trust_rating == "MEDIUM" else "[LOW]"
                        st.markdown(f"**{s_idx+1}. {source.title}**")
                        st.markdown(
                            f'<div style="font-size:0.75rem; font-family:\'JetBrains Mono\'; color:#4f46e5; margin-bottom:4px;">'
                            f'{source.domain} | Rating: {authority_badge} Score: {source.authority_score} '
                            f'<a href="{source.url}" target="_blank">View Site ↗</a></div>',
                            unsafe_allow_html=True
                        )
                else:
                    st.caption("No direct URL citations could be isolated. Assessed using default Gemini index parameter baseline.")
                    
    st.markdown("---")
    
    # 2. Executive Summaries Narrative & Download Report Frame
    st.markdown("### 🎙️ Lead Auditor Narrative Executive Summary")
    st.markdown(report.executive_summary)
    
    st.markdown("---")
    
    # JSON exporter structured utility block
    st.markdown("### 💾 Export Audit Documents")
    
    report_dict = {
        "id": report.id,
        "file_name": report.file_name,
        "file_size": report.file_size,
        "compiled_at": report.compiled_at,
        "resilience_score": resilience_score,
        "average_confidence": report.average_confidence,
        "total_claims": report.total_claims,
        "verified_count": report.verified_count,
        "inaccurate_count": report.inaccurate_count,
        "false_count": report.false_count,
        "unverified_count": report.unverified_count,
        "claims": [{
            "text": c.text,
            "category": c.category.value,
            "context": c.context
        } for c in report.claims],
        "findings": {
            k: {
                "status": v.status,
                "reasoning": v.reasoning,
                "corrected_fact": v.corrected_fact,
                "confidence_score": v.confidence_score,
                "agreement_score": v.agreement_score,
                "recency_score": v.recency_score,
                "citations": [{
                    "title": s.title,
                    "url": s.url,
                    "domain": s.domain,
                    "trust_rating": s.trust_rating,
                    "authority_score": s.authority_score
                } for s in v.sources]
            } for k, v in report.results.items()
        },
        "executive_summary_report": report.executive_summary
    }
    
    json_str = json.dumps(report_dict, indent=2)
    st.download_button(
        label="Download Complete Findings JSON Report Ledger",
        data=json_str,
        file_name=f"truth_layer_report_{report.id}.json",
        mime="application/json",
        use_container_width=True
    )

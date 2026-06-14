"""
TRUTH LAYER - report_generator.py
Synthesizes professional narrative-briefing, compile reports metadata, and resilient scores.
"""
from typing import Dict, List
from google.genai import types
from models import Claim, VerificationResult, VerificationReport
from config import get_genai_client

def synthesize_executive_report(
    file_name: str,
    file_size: str,
    claims: List[Claim],
    results: Dict[str, VerificationResult]
) -> VerificationReport:
    """
    Connects with Gemini 3.5 Flash to write structured analytical findings and reports.
    """
    client = get_genai_client()
    if not client:
        raise ValueError("Gemini Client uninitialized.")

    # 1. Calculate general stats
    total_claims = len(claims)
    verified_count = sum(1 for r in results.values() if r.status == "Verified")
    inaccurate_count = sum(1 for r in results.values() if r.status == "Inaccurate")
    false_count = sum(1 for r in results.values() if r.status == "False")
    unverified_count = sum(1 for r in results.values() if r.status == "Unverified")
    outdated_count = inaccurate_count + false_count

    average_confidence = 100
    if results:
        average_confidence = int(round(sum(r.confidence_score for r in results.values()) / len(results)))

    # Compute truth resilience score formula
    resilience_score = 100
    if results:
        resilience_score = int(round(
            (verified_count * 100 + inaccurate_count * 40 + unverified_count * 50) / len(results)
        ))

    # Format findings JSON for model review context
    findings_context = []
    for claim in claims:
        res = results.get(claim.id)
        if res:
            findings_context.append({
                "text": claim.text,
                "category": claim.category.value,
                "status": res.status,
                "reasoning": res.reasoning,
                "corrected_fact": res.corrected_fact or ""
            })

    summary_prompt = (
        f"You are a Chief Fact-Checking Solutions Architect and Lead Forensic Auditor.\n"
        f"Synthesize an elite, executive-level verification summary of this analyzed document.\n\n"
        f"Document Name: \"{file_name}\"\n"
        f"Total Assertions Analyzed: {total_claims}\n"
        f"Fully Verified: {verified_count}\n"
        f"Inaccurate (Metrics or details misaligned): {inaccurate_count}\n"
        f"Direct False/Hallucinations: {false_count}\n"
        f"Unverified (No sufficient internet ground evidence): {unverified_count}\n"
        f"Factual Resilience/Truth Score: {resilience_score}%\n"
        f"Average Confidence Rating: {average_confidence}%\n\n"
        f"Detailed Findings list:\n"
        f"{findings_context}\n\n"
        f"Provide a highly formatted, polished briefing explaining:\n"
        f"### 1. OVERALL RESILIENCE SCORE\n"
        f"A candid summary of whether this document is highly accurate (trustworthy) or is a hazardous, trap document full of inaccuracies/lies. Incorporate the Resilience Score of {resilience_score}%\n\n"
        f"### 2. CRITICAL ANOMALIES\n"
        f"List key false statistics, date inaccuracies, or outdated tech parameters found in the claims specifically citing discrepancies from findings.\n\n"
        f"### 3. CONCLUDING SUMMARY\n"
        f"A professional business recommendation about relying on this document for decision making.\n\n"
        f"Keep the summary compact, objective, extremely professional, and insightful. Present using clean headings."
    )

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash",
            contents=summary_prompt,
        )
        executive_summary = response.text or "Narrative briefing synthesized successfully."
    except Exception as e:
        executive_summary = f"Narrative compiler failed with error: {str(e)}"

    import datetime
    compiled_at = datetime.datetime.now().isoformat()

    return VerificationReport(
        id=f"report_{int(datetime.datetime.now().timestamp())}",
        file_name=file_name,
        file_size=file_size,
        compiled_at=compiled_at,
        total_claims=total_claims,
        verified_count=verified_count,
        inaccurate_count=inaccurate_count,
        false_count=false_count,
        unverified_count=unverified_count,
        average_confidence=average_confidence,
        outdated_facts_count=outdated_count,
        claims=claims,
        results=results,
        executive_summary=executive_summary
    )

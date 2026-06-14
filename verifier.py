"""
TRUTH LAYER - verifier.py
Orchestrates claim synthesis and verification checks integrating Search findings.
"""
from typing import List, Optional
from pydantic import BaseModel, Field
from google.genai import types
from models import Claim, TrustSource, VerificationResult
from config import get_genai_client
from confidence_engine import evaluate_verification_confidence

class VerificationSynthesisSchema(BaseModel):
    status: str = Field(..., description="The verified state. Must be one of: Verified, Inaccurate, False, Unverified")
    reasoning: str = Field(..., description="The step-by-step contrast between the claim and live web facts.")
    correctedFact: Optional[str] = Field(None, description="The corrected fact rewrite based on search. Leave blank if Verified.")
    evidenceSummary: str = Field(..., description="High-level summary of grounded results.")
    recencyScore: int = Field(..., description="Factual freshness score out of 100.")
    agreementScore: int = Field(..., description="Claim alignment with truth sources, scaled 0 to 100.")

def verify_single_claim(claim: Claim, search_results: dict) -> VerificationResult:
    """
    Synthesizes grounded search data and outputs a type-safe VerificationResult.
    """
    client = get_genai_client()
    if not client:
        raise ValueError("AI Client engine not initialized.")

    detailed_text = search_results["detailed_text"]
    sources: List[TrustSource] = search_results["sources"]

    synthesis_prompt = (
        f"You are an expert fact-check synthesiser.\n"
        f"We have just checked the live internet for a claim.\n\n"
        f"CLAIM: \"{claim.text}\"\n"
        f"CONTEXT: \"{claim.context}\"\n"
        f"CATEGORY: \"{claim.category.value}\"\n\n"
        f"DETAILED SEARCH GROUNDING RESULTS:\n"
        f"\"\"\"\n{detailed_text}\n\"\"\"\n\n"
        f"SOURCED CITATIONS:\n"
        f"{sources}\n\n"
        f"Your job is to digest this evidence and return a structured verdict:\n"
        f"1. Status: \n"
        f"   - \"Verified\": Claim is completely and precisely accurate based on modern, authoritative primary sources.\n"
        f"   - \"Inaccurate\": Claim is partially true, but contains minor errors (such as outdated stats, slightly off numbers, mismatched dates or names).\n"
        f"   - \"False\": Claim is fundamentally wrong, fabricated, hallucinated, or has been completely disproven/outdated.\n"
        f"   - \"Unverified\": There is insufficient evidence available on the live web to decisively check or back up this claim.\n"
        f"2. Reasoning: Clear, scannable comparison of what the draft document says versus what actual live sources show.\n"
        f"3. Corrected Fact: If status is Inaccurate or False, write a direct, objective, corrected fact statement with the correct parameters retrieved from our search results. Leave empty if Verified or Unverified.\n"
        f"4. Evidence Summary: Summary of what search sources prove.\n"
        f"5. Recency Score (0-100): Evaluate the age of the information. Scale: 100 for current year 2026/2025 news/dates, lower if the source of truth is ancient or outdated.\n"
        f"6. Agreement Score (0-100): Measure how closely the original claim text matches the sourced internet facts (100 for perfect verified match, 0 for direct contradiction).\n\n"
        f"Current Year: 2026."
    )

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash",
            contents=synthesis_prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=VerificationSynthesisSchema,
                temperature=0.1
            )
        )

        # Build schema validated validate
        parsed_data = VerificationSynthesisSchema.model_validate_json(response.text)

        # Enforce safe values
        safe_status = parsed_data.status if parsed_data.status in ["Verified", "Inaccurate", "False", "Unverified"] else "Unverified"
        
        # Calculate final confidence score
        confidence = evaluate_verification_confidence(
            status=safe_status,
            agreement_score=parsed_data.agreementScore,
            recency_score=parsed_data.recencyScore,
            sources=sources
        )

        return VerificationResult(
            claim_id=claim.id,
            status=safe_status,
            reasoning=parsed_data.reasoning,
            evidence_summary=parsed_data.evidenceSummary,
            sources=sources,
            confidence_score=confidence,
            recency_score=parsed_data.recencyScore,
            agreement_score=parsed_data.agreementScore,
            corrected_fact=parsed_data.correctedFact if parsed_data.correctedFact and safe_status in ["Inaccurate", "False"] else None
        )

    except Exception as e:
        return VerificationResult(
            claim_id=claim.id,
            status="Unverified",
            reasoning=f"Grounded verification analysis encountered an processing failure: {str(e)}",
            evidence_summary="Compilation error.",
            sources=sources,
            confidence_score=15,
            recency_score=50,
            agreement_score=50,
            corrected_fact=None
        )

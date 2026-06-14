"""
TRUTH LAYER - claim_extractor.py
Leverages Gemini 3.5 Flash schema-guided structured output to harvest claims ledger.
"""
import time
from typing import List
from pydantic import BaseModel, Field
from google.genai import types
from models import Claim, ClaimCategory
from config import get_genai_client

class ExtractedClaimSchema(BaseModel):
    text: str = Field(..., description="The concrete factual assertion extracted exactly containing numbers, specifications, or milestone metrics.")
    category: str = Field(..., description="The label categorizing the assertion. Must be one of: STATISTIC, PERCENTAGE, DATE, FINANCIAL, TECHNICAL, GENERAL")
    context: str = Field(..., description="The precise sentence or surrounding 2-3 sentences where this assertion is found.")

class ExtractedClaimsList(BaseModel):
    claims: List[ExtractedClaimSchema]

def extract_claims_from_text(text: str) -> List[Claim]:
    """
    Connects to server-side Gemini 3.5 Flash to extract type-safe factual claims.
    Returns:
        List of structured Claim dataclasses.
    """
    client = get_genai_client()
    if not client:
        raise ValueError("AI Engine Core uninitialized. Please configure GEMINI_API_KEY secure parameter.")

    # Guard length bounds
    word_count = len(text.split())
    safe_text = text
    if word_count > 15000:
        safe_text = " ".join(text.split()[:15000])

    system_instruction = (
        "You are an elite, senior forensic claim-extraction engine. "
        "Analyze the provided document text and extract only cold, hard factual assertions. "
        "Factual assertions are claims that can be proven or disproven by live web references. "
        "Specifically seek out and list claims containing: "
        "1. Statistics (e.g. GDP metrics, growth parameters, system benchmarks) "
        "2. Percentages (e.g. fractional ratios, share allocations, ratios of change) "
        "3. Dates (e.g. release times, launch schedules, historical dates) "
        "4. Financial figures (e.g. venture funding totals, quarterly revenues, valuations) "
        "5. Technical facts (e.g. physical dimensions, engineering limits, standard indices, specific specifications) "
        "6. General factual statements (e.g. historical milestones, industry records, specific claims by major entities) "
        "Do NOT extract soft opinions, subjective value judgments, marketing fluff, or vague claims. "
        "Extract exactly as stated in the text. Provide the category and surrounding context."
    )

    prompt = f"Extract factual claims from the following document:\n\n{safe_text}"

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=ExtractedClaimsList,
                temperature=0.1
            )
        )
        
        # Parse output safely and map to dataclass formats
        parsed_output = ExtractedClaimsList.model_validate_json(response.text)
        
        final_claims = []
        for idx, item in enumerate(parsed_output.claims):
            # Resolve category type safely
            raw_cat = item.category.upper()
            try:
                category = ClaimCategory(raw_cat)
            except ValueError:
                category = ClaimCategory.GENERAL

            final_claims.append(Claim(
                id=f"claim_{int(time.time())}_{idx}",
                text=item.text,
                category=category,
                context=item.context
            ))
            
        return final_claims
    except Exception as e:
        raise ValueError(f"Extracted claims parsing error: {str(e)}")

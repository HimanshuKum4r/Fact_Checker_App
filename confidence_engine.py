"""
TRUTH LAYER - confidence_engine.py
Mathematical weighting metrics engine incorporating domain authority, alignment, and recency.
"""
from typing import List
from models import TrustSource

def evaluate_verification_confidence(
    status: str,
    agreement_score: int,
    recency_score: int,
    sources: List[TrustSource]
) -> int:
    """
    Formulates a composite 0-100 confidence rating.
    Weighs:
      - Sourced Trust Rating (Domain authority coefficient): 40%
      - Agreement Score (Grounded alignment ratio): 40%
      - Recency Score (Freshness factor): 20%
    Args:
        status: Verified status
        agreement_score: raw alignment rating (0-100)
        recency_score: raw freshness rating (0-100)
        sources: List of TrustSource items
    Returns:
        Confidence weighted integer (0-100)
    """
    if status == "Unverified":
        return 15

    # 1. Average Sourced Trust (Domain Authority)
    if sources:
        avg_source_trust = sum(source.authority_score for source in sources) / len(sources)
    else:
        avg_source_trust = 50.0  # fallback baseline

    # Keep alignment score safe
    agreement = max(0, min(100, agreement_score))
    recency = max(0, min(100, recency_score))

    # Composite formula
    score = (avg_source_trust * 0.40) + (agreement * 0.40) + (recency * 0.20)
    
    return max(0, min(100, int(round(score))))

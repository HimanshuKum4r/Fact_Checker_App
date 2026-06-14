"""
TRUTH LAYER - models.py
Defines the clean, structured dataclasses representing extracted claims, 
verification metrics, trust sources, and reports.
"""
from dataclasses import dataclass, field
from typing import List, Optional, Dict
from enum import Enum

class ClaimCategory(str, Enum):
    STATISTIC = "STATISTIC"
    PERCENTAGE = "PERCENTAGE"
    DATE = "DATE"
    FINANCIAL = "FINANCIAL"
    TECHNICAL = "TECHNICAL"
    GENERAL = "GENERAL"

@dataclass
class Claim:
    id: str
    text: str
    category: ClaimCategory
    context: str

@dataclass
class TrustSource:
    title: str
    url: str
    domain: str
    authority_score: int
    trust_rating: str  # "HIGH" | "MEDIUM" | "LOW"

@dataclass
class VerificationResult:
    claim_id: str
    status: str  # "Verified" | "Inaccurate" | "False" | "Unverified"
    reasoning: str
    evidence_summary: str
    confidence_score: int
    recency_score: int
    agreement_score: int
    sources: List[TrustSource] = field(default_factory=list)
    corrected_fact: Optional[str] = None

@dataclass
class VerificationReport:
    id: str
    file_name: str
    file_size: str
    compiled_at: str
    total_claims: int
    verified_count: int
    inaccurate_count: int
    false_count: int
    unverified_count: int
    average_confidence: int
    outdated_facts_count: int
    claims: List[Claim]
    results: Dict[str, VerificationResult]
    executive_summary: str

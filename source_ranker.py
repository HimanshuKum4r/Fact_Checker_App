"""
TRUTH LAYER - source_ranker.py
Assigns trusted authority weight-coefficients to web sources based on domains.
"""
from typing import Tuple
from urllib.parse import urlparse

def compute_authority_score(url: str) -> Tuple[int, str]:
    """
    Evaluates the authority and institutional integrity of a domain URL.
    Returns:
        Tuple[int, str]: (score out of 100, ratings level "HIGH" | "MEDIUM" | "LOW")
    """
    if not url:
        return 40, "LOW"
        
    try:
        hostname = urlparse(url).netloc.lower()
        if hostname.startswith("www."):
            hostname = hostname[4:]

        # 1. Government and Military (Highest possible authority)
        if hostname.endswith(".gov") or hostname.endswith(".mil") or ".gov." in hostname or ".mil." in hostname:
            return 98, "HIGH"

        # 2. Education institutions and academic publications
        if hostname.endswith(".edu") or ".edu." in hostname:
            return 94, "HIGH"

        # 3. Tier-1 Global Research, Journals, and Global News Outlets
        high_trust_domains = [
            "wikipedia.org", "reuters.com", "apnews.com", "bloomberg.com",
            "nytimes.com", "wsj.com", "nature.com", "sciencemag.org",
            "statista.com", "nasa.gov", "who.int", "cdc.gov", "nih.gov",
            "imf.org", "worldbank.org", "britannica.com", "ft.com",
            "economist.com", "bbc.com", "bbc.co.uk", "reuters.tv"
        ]

        if any(domain == hostname or hostname.endswith("." + domain) for domain in high_trust_domains):
            return 88, "HIGH"

        # 4. Standard Repositories, News, and Discussion Networks
        medium_trust_domains = [
            "forbes.com", "techcrunch.com", "wired.com", "github.com",
            "medium.com", "quora.com", "stackoverflow.com", "reddit.com"
        ]

        if any(domain == hostname or hostname.endswith("." + domain) for domain in medium_trust_domains):
            return 65, "MEDIUM"

        # 5. Default corporate/individual commercial blogs
        return 45, "LOW"
    except Exception:
        return 40, "LOW"

"""
TRUTH LAYER - search_agent.py
Coordinates live Google Search Grounding to assemble authoritative citations and references.
"""
from typing import Dict, Any, List
from google.genai import types
from models import Claim, TrustSource
from config import get_genai_client
from source_ranker import compute_authority_score

def run_grounded_web_search(claim: Claim) -> Dict[str, Any]:
    """
    Executes a web-grounded validation search targeting facts about the claim.
    Returns:
        Dict with "detailed_evaluation_text" and "sources" list of TrustSource objects.
    """
    client = get_genai_client()
    if not client:
        raise ValueError("Gemini Client uninitialized.")

    search_prompt = (
        f"Evaluate this claim using the live web:\n"
        f"Original claim: \"{claim.text}\"\n"
        f"Claim context: \"{claim.context}\"\n"
        f"Category: {claim.category.value}\n\n"
        f"Formulate a detailed evaluation of factual truth compared to current live internet evidence. "
        f"Identify false statistics, hallucinated milestones, wrong dates, or outdated metrics. "
        f"Current year for context is 2026."
    )

    try:
        # Step A: Perform grounded search
        response = client.models.generate_content(
            model="gemini-3.5-flash",
            contents=search_prompt,
            config=types.GenerateContentConfig(
                tools=[types.Tool(google_search=types.GoogleSearch())]
            )
        )

        detailed_text = response.text or "Search query executed but returned empty response."

        # Extract Grounding Metadata
        metadata = None
        if hasattr(response, "candidates") and response.candidates:
            candidate = response.candidates[0]
            if hasattr(candidate, "grounding_metadata") and candidate.grounding_metadata:
                metadata = candidate.grounding_metadata
        elif hasattr(response, "grounding_metadata") and response.grounding_metadata:
            metadata = response.grounding_metadata

        trust_sources: List[TrustSource] = []
        
        if metadata:
            chunks = getattr(metadata, "grounding_chunks", []) or []
            for chunk in chunks:
                web = getattr(chunk, "web", None)
                if web:
                    url = getattr(web, "uri", getattr(web, "url", None))
                    title = getattr(web, "title", "Grounded Citation Source")
                    if url:
                        # Extract domain
                        try:
                            from urllib.parse import urlparse
                            domain = urlparse(url).netloc
                        except Exception:
                            domain = "web-citation"

                        # Compute score
                        score, rating = compute_authority_score(url)

                        # Deduplicate
                        if not any(s.url == url for s in trust_sources):
                            trust_sources.append(TrustSource(
                                title=title,
                                url=url,
                                domain=domain,
                                authority_score=score,
                                trust_rating=rating
                            ))

        # Fallback if no sources found
        if not trust_sources:
            fallback_response = client.models.generate_content(
                model="gemini-3.5-flash",
                contents=f"Conduct a verification on direct fact check for: \"{claim.text}\"",
                config=types.GenerateContentConfig(
                    tools=[types.Tool(google_search=types.GoogleSearch())]
                )
            )
            
            fallback_metadata = None
            if hasattr(fallback_response, "candidates") and fallback_response.candidates:
                candidate = fallback_response.candidates[0]
                if hasattr(candidate, "grounding_metadata") and candidate.grounding_metadata:
                    fallback_metadata = candidate.grounding_metadata
            elif hasattr(fallback_response, "grounding_metadata") and fallback_response.grounding_metadata:
                fallback_metadata = fallback_response.grounding_metadata

            if fallback_metadata:
                chunks = getattr(fallback_metadata, "grounding_chunks", []) or []
                for chunk in chunks:
                    web = getattr(chunk, "web", None)
                    if web:
                        url = getattr(web, "uri", getattr(web, "url", None))
                        title = getattr(web, "title", "Direct Fact check reference")
                        if url:
                            try:
                                from urllib.parse import urlparse
                                domain = urlparse(url).netloc
                            except Exception:
                                domain = "web-citation"
                                
                            score, rating = compute_authority_score(url)
                            if not any(s.url == url for s in trust_sources):
                                trust_sources.append(TrustSource(
                                    title=title,
                                    url=url,
                                    domain=domain,
                                    authority_score=score,
                                    trust_rating=rating
                                ))

        return {
            "detailed_text": detailed_text,
            "sources": trust_sources
        }

    except Exception as e:
        return {
            "detailed_text": f"Grounded web checking encountered an error: {str(e)}",
            "sources": []
        }

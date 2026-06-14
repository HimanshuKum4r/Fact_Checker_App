"""
TRUTH LAYER - config.py
Handles environment parameters and initializes the modern google-genai client.
"""
import os
import streamlit as st
from google import genai

# Load Gemini API Key
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")

@st.cache_resource
def get_genai_client():
    """
    Initializes and returns the GoogleGenAI Client using the secure environment key.
    Includes the 'User-Agent' header configuration for standard telemetry.
    """
    api_key = GEMINI_API_KEY
    if not api_key:
        # Fallback to streamlit secrets if available
        try:
            if "GEMINI_API_KEY" in st.secrets:
                api_key = st.secrets["GEMINI_API_KEY"]
            elif "general" in st.secrets and "GEMINI_API_KEY" in st.secrets["general"]:
                api_key = st.secrets["general"]["GEMINI_API_KEY"]
        except Exception:
            # If secrets.toml is missing or not configured, ignore it
            api_key = None
    
    if not api_key:
        return None
        
    try:
        # Initialize client with modern google-genai SDK
        return genai.Client(
            api_key=api_key,
            http_options={
                "headers": {
                    "User-Agent": "aistudio-build"
                }
            }
        )
    except Exception as e:
        st.error(f"Failed to initialize Gemini Client: {str(e)}")
        return None

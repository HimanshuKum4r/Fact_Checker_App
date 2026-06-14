# Helper to run Streamlit on Windows
# Checks for `python` or the `py` launcher, installs requirements, and runs Streamlit.

$pythonCmd = $null
if (Get-Command python -ErrorAction SilentlyContinue) {
    $pythonCmd = "python"
} elseif (Get-Command py -ErrorAction SilentlyContinue) {
    $pythonCmd = "py"
    $pyArg = "-3"
}

if (-not $pythonCmd) {
    Write-Host "Python not found on PATH."
    Write-Host "Install Python from https://www.python.org/downloads/ or run (requires winget):"
    Write-Host "  winget install --id=Python.Python.3 -e"
    Write-Host "After installation, ensure 'python' is on PATH or disable App Execution Aliases for Python in Settings."
    exit 1
}

Write-Host "Using Python executable: $pythonCmd"

# Install requirements
if ($pythonCmd -eq 'py' -and $pyArg) {
    & $pythonCmd $pyArg -m pip install -r requirements.txt
} else {
    & $pythonCmd -m pip install -r requirements.txt
}

# Run Streamlit
if ($pythonCmd -eq 'py' -and $pyArg) {
    & $pythonCmd $pyArg -m streamlit run app.py --server.port 3000 --server.address 0.0.0.0 --server.headless true
} else {
    & $pythonCmd -m streamlit run app.py --server.port 3000 --server.address 0.0.0.0 --server.headless true
}

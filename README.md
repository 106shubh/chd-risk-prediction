# Heart Disease Prediction — Cardiovascular Risk Research Platform

**Academic Session:** 2024–28 (B.Tech Research Project)  
**Dataset:** Framingham Heart Study (`dataset/framingham.csv`, N = 4,240, 15 candidate predictors, target `TenYearCHD`)

A complete, end-to-end cardiovascular risk research platform combining:
1. **Consolidated Research Notebook (`notebooks/Heart_Disease_Research_Final.ipynb`)** — Leakage-free EDA, preprocessing & imbalance experiments, statistical relationship analysis, exhaustive 32,767-subset feature selection, nested 5×5 CV ML benchmarking, exact SHAP explainability, and verified `final_chd_model.joblib` serialization.
2. **FastAPI Inference & Research API (`backend/`)** — Loads `artifacts/final_chd_model.joblib` once at startup, serves verified research data, computes real-time predictions, exact log-odds SHAP attributions, and hypothetical what-if simulations.
3. **Interactive React Research Platform (`frontend/`)** — 8-page light-mode clinical research dashboard built with React, Vite, Tailwind CSS, Framer Motion, Recharts, and Plotly.js.

---

## Project Structure

```
├── artifacts/
│   ├── final_chd_model.joblib          # Complete fitted sklearn Pipeline (ColumnSelector → ClinicalImputer → StandardScaler → LR)
│   ├── final_model_metadata.json       # Verified CV/test metrics, threshold, linear equation & SHA-256 fingerprint
│   ├── research_data/                  # Structured JSON exports consumed by FastAPI
│   └── figures/                        # 180 DPI PNG research charts
├── backend/
│   ├── main.py                         # FastAPI app + CORS + download endpoints
│   ├── schemas.py                      # Pydantic request/response validation schemas
│   ├── services.py                     # Reusable inference, SHAP explainer & dataset preview service
│   └── tests/test_api.py               # Automated API & SHAP additivity integration tests
├── dataset/
│   ├── framingham.csv                  # Original Framingham Heart Study dataset
│   └── processed/                      # Leakage-free stratified 80:20 train/test CSVs
├── docs/
│   └── RESEARCH_SUMMARY.md             # Academic presentation & viva summary
├── frontend/
│   ├── src/pages/                      # 8 interactive research pages
│   ├── src/components/                 # AppShell, PlotlyChart, UI primitives
│   └── src/lib/                        # API client & formatting helpers
├── notebooks/
│   ├── 01_data_problems_and_solutions.ipynb ... 05_explainable_ai.ipynb  (preserved originals)
│   └── Heart_Disease_Research_Final.ipynb                                 (consolidated research notebook)
├── src/
│   └── chd_utils.py                    # Shared split, ClinicalImputer, ColumnSelector & subset search
└── requirements.txt
```

---

## Installation & Running Locally

### 1. Python Backend & Research Environment

```bash
pip install -r requirements.txt
```

Run the FastAPI server from the project root:

```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

API documentation will be available at `http://127.0.0.1:8000/docs`.

### 2. React + Vite Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

### 3. Production Build

```bash
cd frontend
npm run build
```

### 4. Re-executing the Final Research Notebook & Running Tests

```bash
python -m nbconvert --to notebook --execute --inplace --ExecutePreprocessor.timeout=600 notebooks/Heart_Disease_Research_Final.ipynb
python -m pytest backend/tests/test_api.py -v
```

---

## Academic & Clinical Disclaimer

This application is an educational research platform built on the Framingham Heart Study dataset. Predictions and SHAP contributions reflect statistical associations in historical cohort data and **do not constitute a medical diagnosis or treatment recommendation**.

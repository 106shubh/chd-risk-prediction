"""FastAPI backend for the Heart Disease Prediction Cardiovascular Risk Research Platform."""
from __future__ import annotations

import io
import zipfile
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse

from backend.schemas import (
    HealthResponse,
    PatientRiskInput,
    PredictionResponse,
    SimulationRequest,
    SimulationResponse,
)
from backend.services import (
    FIGURES_DIR,
    META_PATH,
    MODEL_PATH,
    NOTEBOOK_PATH,
    RESEARCH_DATA_DIR,
    SUMMARY_DOC_PATH,
    service,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    service.startup()
    yield


app = FastAPI(
    title="Heart Disease Prediction — Cardiovascular Risk Research API",
    version="1.0.0",
    description="Research-backed 10-year CHD prediction, statistical analysis, and exact SHAP explainability API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse)
def health():
    return {
        "status": "ok",
        "model_loaded": service.model is not None,
        "model_name": service.metadata.get("model", "Unknown"),
        "features": service.features,
        "threshold": service.threshold,
        "research_files_loaded": sorted(service.research_cache.keys()),
        "dataset_rows": int(len(service.raw_df)) if service.raw_df is not None else 0,
    }


@app.get("/api/dataset/summary")
def get_dataset_summary():
    try:
        return service.get_research("dataset_summary")
    except KeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/dataset/features")
def get_dataset_features():
    try:
        summary = service.get_research("dataset_summary")
        return {"features": summary["features"], "correlation_matrix": summary["correlation_matrix"]}
    except KeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/dataset/preview")
def get_dataset_preview(
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=5, le=100),
    search: str = Query("", max_length=80),
    sort_by: str = Query("id"),
    sort_dir: str = Query("asc", pattern="^(asc|desc)$"),
    chd_filter: str = Query("all", pattern="^(all|chd|no_chd|missing)$"),
):
    return service.preview_dataset(
        page=page,
        page_size=page_size,
        search=search,
        sort_by=sort_by,
        sort_dir=sort_dir,
        chd_filter=chd_filter,
    )


@app.get("/api/research/preprocessing")
def get_preprocessing():
    try:
        return service.get_research("preprocessing_experiments")
    except KeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/research/feature-selection")
def get_feature_selection():
    try:
        return service.get_research("feature_selection")
    except KeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/research/statistics")
def get_statistics():
    try:
        return service.get_research("statistical_analysis")
    except KeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/models/comparison")
def get_models_comparison():
    try:
        ev = service.get_research("model_evaluation")
        return {
            "final_model": ev["final_model"],
            "cv_leaderboard": ev["cv_leaderboard"],
            "cv_fold_aucs": ev["cv_fold_aucs"],
            "learning_curves": ev["learning_curves"],
        }
    except KeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/models/evaluation")
def get_models_evaluation():
    try:
        return service.get_research("model_evaluation")
    except KeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/explainability/global")
def get_explainability_global():
    try:
        return service.get_research("explainability")
    except KeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/api/predict", response_model=PredictionResponse)
def predict(patient: PatientRiskInput):
    return service.predict_and_explain(patient.model_dump())


@app.post("/api/explainability/local", response_model=PredictionResponse)
def explain_local(patient: PatientRiskInput):
    return service.predict_and_explain(patient.model_dump())


@app.post("/api/simulate", response_model=SimulationResponse)
def simulate(req: SimulationRequest):
    return service.simulate(req.original.model_dump(), req.modified.model_dump())


@app.get("/api/research/summary")
def get_research_summary():
    try:
        return service.get_research("research_summary")
    except KeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/downloads/list")
def list_downloads():
    """Return only real, existing downloadable research deliverables."""
    items = []
    candidates = [
        ("research_summary", "Research Summary Report (Markdown)", SUMMARY_DOC_PATH, "text/markdown"),
        ("notebook", "Final Consolidated Jupyter Notebook", NOTEBOOK_PATH, "application/x-ipynb+json"),
        ("final_model", "Trained Joblib Pipeline (final_chd_model.joblib)", MODEL_PATH, "application/octet-stream"),
        ("model_metadata", "Model Metadata JSON", META_PATH, "application/json"),
    ]
    for key, label, path, mime in candidates:
        if path.exists():
            items.append({"key": key, "label": label, "filename": path.name, "size_bytes": path.stat().st_size, "mime": mime})

    if RESEARCH_DATA_DIR.exists() and list(RESEARCH_DATA_DIR.glob("*.json")):
        items.append({
            "key": "research_results_bundle",
            "label": "Verified Experimental Results Bundle (JSON ZIP)",
            "filename": "verified_research_results.zip",
            "size_bytes": sum(p.stat().st_size for p in RESEARCH_DATA_DIR.glob("*.json")),
            "mime": "application/zip",
        })

    if FIGURES_DIR.exists() and list(FIGURES_DIR.glob("*.png")):
        items.append({
            "key": "figures_bundle",
            "label": "Publication Research Figures Bundle (PNG ZIP)",
            "filename": "research_figures.zip",
            "size_bytes": sum(p.stat().st_size for p in FIGURES_DIR.glob("*.png")),
            "mime": "application/zip",
        })

    figures = [
        {"key": f"figure:{p.stem}", "label": p.stem.replace("_", " ").title(), "filename": p.name, "size_bytes": p.stat().st_size}
        for p in sorted(FIGURES_DIR.glob("*.png"))
    ] if FIGURES_DIR.exists() else []

    return {"items": items, "figures": figures}


@app.get("/api/downloads/{artifact_key}")
def download_artifact(artifact_key: str):
    file_map = {
        "research_summary": (SUMMARY_DOC_PATH, "Heart_Disease_Research_Summary.md", "text/markdown"),
        "notebook": (NOTEBOOK_PATH, "Heart_Disease_Research_Final.ipynb", "application/x-ipynb+json"),
        "final_model": (MODEL_PATH, "final_chd_model.joblib", "application/octet-stream"),
        "model_metadata": (META_PATH, "final_model_metadata.json", "application/json"),
    }
    if artifact_key in file_map:
        path, fname, media = file_map[artifact_key]
        if not path.exists():
            raise HTTPException(status_code=404, detail=f"File {fname} does not exist.")
        return FileResponse(path, filename=fname, media_type=media)

    if artifact_key == "research_results_bundle":
        files = sorted(RESEARCH_DATA_DIR.glob("*.json"))
        if not files:
            raise HTTPException(status_code=404, detail="No research JSON files available.")
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            for f in files:
                zf.write(f, arcname=f.name)
        buf.seek(0)
        return StreamingResponse(buf, media_type="application/zip", headers={"Content-Disposition": 'attachment; filename="verified_research_results.zip"'})

    if artifact_key == "figures_bundle":
        files = sorted(FIGURES_DIR.glob("*.png"))
        if not files:
            raise HTTPException(status_code=404, detail="No research figures available.")
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            for f in files:
                zf.write(f, arcname=f.name)
        buf.seek(0)
        return StreamingResponse(buf, media_type="application/zip", headers={"Content-Disposition": 'attachment; filename="research_figures.zip"'})

    if artifact_key.startswith("figure:"):
        stem = artifact_key.split(":", 1)[1]
        # Safe single-segment filename lookup
        if "/" in stem or "\\" in stem or ".." in stem:
            raise HTTPException(status_code=400, detail="Invalid figure name.")
        fig_path = FIGURES_DIR / f"{stem}.png"
        if not fig_path.exists():
            raise HTTPException(status_code=404, detail=f"Figure {stem}.png not found.")
        return FileResponse(fig_path, filename=fig_path.name, media_type="image/png")

    raise HTTPException(status_code=404, detail="Unknown download artifact key.")

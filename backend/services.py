"""Reusable ML inference, SHAP explainability, and research data services."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any, Optional

import joblib
import numpy as np
import pandas as pd
import shap

ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = ROOT / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from chd_utils import FEATURES, LABELS, TARGET  # noqa: E402

ARTIFACTS_DIR = ROOT / "artifacts"
RESEARCH_DATA_DIR = ARTIFACTS_DIR / "research_data"
FIGURES_DIR = ARTIFACTS_DIR / "figures"
RAW_CSV = ROOT / "dataset" / "framingham.csv"
TRAIN_CSV = ROOT / "dataset" / "processed" / "train.csv"
MODEL_PATH = ARTIFACTS_DIR / "final_chd_model.joblib"
META_PATH = ARTIFACTS_DIR / "final_model_metadata.json"
NOTEBOOK_PATH = ROOT / "notebooks" / "Heart_Disease_Research_Final.ipynb"
SUMMARY_DOC_PATH = ROOT / "docs" / "RESEARCH_SUMMARY.md"

FEATURE_UNITS = {
    "male": "0=Female, 1=Male",
    "age": "years",
    "cigsPerDay": "cigs/day",
    "sysBP": "mmHg",
    "glucose": "mg/dL",
}


class ResearchPlatformService:
    """Holds the loaded pipeline, SHAP explainer, dataset, and verified research JSONs."""

    def __init__(self) -> None:
        self.model = None
        self.metadata: dict[str, Any] = {}
        self.features: list[str] = []
        self.threshold: float = 1.0 / 6.0
        self.explainer: Optional[shap.LinearExplainer] = None
        self.base_log_odds: float = 0.0
        self.base_probability: float = 0.0
        self.raw_df: Optional[pd.DataFrame] = None
        self.research_cache: dict[str, Any] = {}

    def startup(self) -> None:
        if not MODEL_PATH.exists():
            raise FileNotFoundError(
                f"Trained model not found at {MODEL_PATH}. Run Heart_Disease_Research_Final.ipynb first."
            )
        self.model = joblib.load(MODEL_PATH)
        self.metadata = json.loads(META_PATH.read_text(encoding="utf-8"))
        self.features = list(self.metadata["features"])
        self.threshold = float(self.metadata["threshold"])

        # Initialize deterministic SHAP LinearExplainer using training background
        train_df = pd.read_csv(TRAIN_CSV)
        X_train_scaled = self.model[:-1].transform(train_df[self.features])
        background = shap.maskers.Independent(X_train_scaled, max_samples=len(X_train_scaled))
        self.explainer = shap.LinearExplainer(self.model["model"], background)
        self.base_log_odds = float(np.ravel(self.explainer.expected_value)[0])
        self.base_probability = float(1.0 / (1.0 + np.exp(-self.base_log_odds)))

        # Load raw dataset once for explorer pagination/search/sort
        self.raw_df = pd.read_csv(RAW_CSV)

        # Load verified JSON artifacts
        self.research_cache = {}
        if RESEARCH_DATA_DIR.exists():
            for p in sorted(RESEARCH_DATA_DIR.glob("*.json")):
                self.research_cache[p.stem] = json.loads(p.read_text(encoding="utf-8"))

    def get_research(self, key: str) -> Any:
        if key not in self.research_cache:
            raise KeyError(f"Research artifact '{key}' is not loaded.")
        return self.research_cache[key]

    def predict_and_explain(self, payload: dict[str, Any]) -> dict[str, Any]:
        if self.model is None or self.explainer is None:
            raise RuntimeError("Model service is not initialized.")

        row = pd.DataFrame([{f: float(payload[f]) for f in self.features}], columns=self.features)
        prob = float(self.model.predict_proba(row)[0, 1])
        total_log_odds = float(self.model.decision_function(row)[0])

        scaled_row = self.model[:-1].transform(row)
        sv = self.explainer.shap_values(scaled_row)[0]

        contributions = []
        for idx, feat in enumerate(self.features):
            val = float(row.iloc[0][feat])
            shap_val = float(sv[idx])
            if shap_val > 1e-6:
                direction = "increases_risk"
            elif shap_val < -1e-6:
                direction = "decreases_risk"
            else:
                direction = "neutral"
            contributions.append(
                {
                    "feature": feat,
                    "label": LABELS[feat],
                    "value": val,
                    "unit": FEATURE_UNITS[feat],
                    "shap_log_odds": round(shap_val, 6),
                    "direction": direction,
                }
            )
        contributions.sort(key=lambda c: abs(c["shap_log_odds"]), reverse=True)

        classification = "High Risk" if prob >= self.threshold else "Low Risk"
        if prob >= max(0.28, self.threshold * 1.6):
            risk_band = "High"
        elif prob >= self.threshold:
            risk_band = "Elevated"
        else:
            risk_band = "Low"

        stroke_alert = None
        if payload.get("previous_stroke"):
            stroke_alert = (
                "Clinical safety notice: Prior stroke history is reported. Because only 22 patients in the "
                "training cohort had a prior stroke, it was excluded from the 5-feature ML score; direct clinical "
                "assessment is strongly indicated regardless of the predicted probability."
            )

        return {
            "probability": round(prob, 6),
            "probability_pct": round(prob * 100.0, 2),
            "classification": classification,
            "threshold": round(self.threshold, 6),
            "threshold_pct": round(self.threshold * 100.0, 2),
            "risk_band": risk_band,
            "base_log_odds": round(self.base_log_odds, 6),
            "total_log_odds": round(total_log_odds, 6),
            "base_probability": round(self.base_probability, 6),
            "contributions": contributions,
            "stroke_alert": stroke_alert,
            "disclaimer": (
                "Research screening aid only — not a medical diagnosis. SHAP values measure model feature "
                "contributions in log-odds space and do not establish causal clinical effects."
            ),
        }

    def simulate(self, original_payload: dict[str, Any], modified_payload: dict[str, Any]) -> dict[str, Any]:
        orig_res = self.predict_and_explain(original_payload)
        mod_res = self.predict_and_explain(modified_payload)
        abs_diff = round(mod_res["probability_pct"] - orig_res["probability_pct"], 2)
        rel_change = (
            round(((mod_res["probability"] - orig_res["probability"]) / orig_res["probability"]) * 100.0, 1)
            if orig_res["probability"] > 1e-9
            else None
        )
        return {
            "original": orig_res,
            "modified": mod_res,
            "absolute_diff_pct_points": abs_diff,
            "relative_change_pct": rel_change,
            "classification_changed": orig_res["classification"] != mod_res["classification"],
            "simulation_disclaimer": (
                "Model-based what-if simulation only. These are hypothetical predictions from observational "
                "cohort patterns, not guaranteed treatment outcomes or medical recommendations."
            ),
        }

    def preview_dataset(
        self,
        page: int = 1,
        page_size: int = 15,
        search: str = "",
        sort_by: str = "index",
        sort_dir: str = "asc",
        chd_filter: str = "all",
    ) -> dict[str, Any]:
        if self.raw_df is None:
            raise RuntimeError("Dataset not loaded.")
        df_view = self.raw_df.copy()
        df_view.insert(0, "id", np.arange(1, len(df_view) + 1))

        if chd_filter == "chd":
            df_view = df_view[df_view[TARGET] == 1]
        elif chd_filter == "no_chd":
            df_view = df_view[df_view[TARGET] == 0]
        elif chd_filter == "missing":
            df_view = df_view[df_view.isna().any(axis=1)]

        q = search.strip().lower()
        if q:
            mask = pd.Series(False, index=df_view.index)
            for col in df_view.columns:
                mask = mask | df_view[col].astype(str).str.lower().str.contains(q, regex=False)
            df_view = df_view[mask]

        valid_cols = {"id", *FEATURES, TARGET}
        if sort_by in valid_cols:
            df_view = df_view.sort_values(sort_by, ascending=(sort_dir != "desc"), na_position="last")

        total_filtered = int(len(df_view))
        total_pages = max(1, int(np.ceil(total_filtered / page_size)))
        page = max(1, min(page, total_pages))
        start = (page - 1) * page_size
        slice_df = df_view.iloc[start : start + page_size]

        # Replace NaN with None for clean JSON serialization
        records = slice_df.astype(object).where(pd.notna(slice_df), None).to_dict(orient="records")
        return {
            "page": page,
            "page_size": page_size,
            "total_records": total_filtered,
            "total_pages": total_pages,
            "columns": ["id", *FEATURES, TARGET],
            "rows": records,
        }


service = ResearchPlatformService()

"""Pydantic request and response schemas for the Heart Disease Research API."""
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class PatientRiskInput(BaseModel):
    """Validated clinical inputs for the 5-feature Cardiovascular Risk model."""

    male: Literal[0, 1] = Field(..., description="Biological sex: 1 = Male, 0 = Female")
    age: float = Field(..., ge=30, le=85, description="Age in years (study range 32-70; accepted 30-85)")
    cigsPerDay: float = Field(..., ge=0, le=80, description="Cigarettes smoked per day (0-80)")
    sysBP: float = Field(..., ge=70, le=300, description="Systolic blood pressure in mmHg (70-300)")
    glucose: float = Field(..., ge=35, le=450, description="Blood glucose in mg/dL (35-450)")
    previous_stroke: bool = Field(
        default=False,
        description="Optional clinical safety flag: prior stroke history requires medical evaluation regardless of score.",
    )


class FeatureContribution(BaseModel):
    feature: str
    label: str
    value: float
    unit: str
    shap_log_odds: float
    direction: Literal["increases_risk", "decreases_risk", "neutral"]


class PredictionResponse(BaseModel):
    probability: float
    probability_pct: float
    classification: Literal["High Risk", "Low Risk"]
    threshold: float
    threshold_pct: float
    risk_band: Literal["Low", "Elevated", "High"]
    base_log_odds: float
    total_log_odds: float
    base_probability: float
    contributions: list[FeatureContribution]
    stroke_alert: Optional[str] = None
    disclaimer: str


class SimulationRequest(BaseModel):
    original: PatientRiskInput
    modified: PatientRiskInput


class SimulationResponse(BaseModel):
    original: PredictionResponse
    modified: PredictionResponse
    absolute_diff_pct_points: float
    relative_change_pct: Optional[float]
    classification_changed: bool
    simulation_disclaimer: str


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_name: str
    features: list[str]
    threshold: float
    research_files_loaded: list[str]
    dataset_rows: int

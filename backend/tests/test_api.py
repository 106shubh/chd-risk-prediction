"""Automated integration tests for the FastAPI backend and saved model pipeline."""
import math
from fastapi.testclient import TestClient

from backend.main import app


def test_health_and_research_endpoints():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        body = r.json()
        assert body["status"] == "ok"
        assert body["model_loaded"] is True
        assert body["features"] == ["male", "age", "cigsPerDay", "sysBP", "glucose"]
        assert body["dataset_rows"] == 4240

        for ep in [
            "/api/dataset/summary",
            "/api/dataset/features",
            "/api/research/preprocessing",
            "/api/research/feature-selection",
            "/api/research/statistics",
            "/api/models/comparison",
            "/api/models/evaluation",
            "/api/explainability/global",
            "/api/research/summary",
            "/api/downloads/list",
        ]:
            resp = client.get(ep)
            assert resp.status_code == 200, f"{ep} failed: {resp.text}"


def test_dataset_preview_pagination_search_filter():
    with TestClient(app) as client:
        r = client.get("/api/dataset/preview?page=2&page_size=10&chd_filter=chd&sort_by=age&sort_dir=desc")
        assert r.status_code == 200
        data = r.json()
        assert data["total_records"] == 644
        assert len(data["rows"]) == 10
        assert all(row["TenYearCHD"] == 1 for row in data["rows"])
        ages = [row["age"] for row in data["rows"]]
        assert ages == sorted(ages, reverse=True)


def test_predict_explain_and_shap_additivity():
    payload = {"male": 1, "age": 61, "cigsPerDay": 20, "sysBP": 164, "glucose": 132, "previous_stroke": True}
    with TestClient(app) as client:
        r = client.post("/api/predict", json=payload)
        assert r.status_code == 200
        res = r.json()
        assert 0.0 < res["probability"] < 1.0
        assert res["classification"] == "High Risk"
        assert res["stroke_alert"] is not None

        # Verify exact log-odds additivity: base + sum(SHAP) == total_log_odds
        shap_sum = sum(c["shap_log_odds"] for c in res["contributions"])
        assert math.isclose(res["base_log_odds"] + shap_sum, res["total_log_odds"], abs_tol=1e-4)
        expected_prob = 1.0 / (1.0 + math.exp(-res["total_log_odds"]))
        assert math.isclose(res["probability"], expected_prob, abs_tol=1e-4)


def test_what_if_simulation_and_validation():
    orig = {"male": 1, "age": 60, "cigsPerDay": 25, "sysBP": 165, "glucose": 120, "previous_stroke": False}
    mod = {"male": 1, "age": 60, "cigsPerDay": 0, "sysBP": 120, "glucose": 85, "previous_stroke": False}
    with TestClient(app) as client:
        r = client.post("/api/simulate", json={"original": orig, "modified": mod})
        assert r.status_code == 200
        sim = r.json()
        assert sim["modified"]["probability"] < sim["original"]["probability"]
        assert sim["absolute_diff_pct_points"] < 0

        # Invalid physiological inputs must be rejected (422)
        bad = {"male": 2, "age": 12, "cigsPerDay": -5, "sysBP": 400, "glucose": 10}
        r_bad = client.post("/api/predict", json=bad)
        assert r_bad.status_code == 422


def test_downloads_exist():
    with TestClient(app) as client:
        dl = client.get("/api/downloads/list").json()
        keys = [item["key"] for item in dl["items"]]
        assert "notebook" in keys
        assert "final_model" in keys
        assert "research_results_bundle" in keys
        r_model = client.get("/api/downloads/final_model")
        assert r_model.status_code == 200
        assert len(r_model.content) > 1000

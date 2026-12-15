# Heart Disease Prediction: Research Summary & Academic Defense Guide

**Project Title:** Heart Disease Prediction — Cardiovascular Risk Research Platform  
**Academic Session:** 2024–28  
**Dataset:** Framingham Heart Study (`dataset/framingham.csv`)  
**Target Variable:** `TenYearCHD` (10-year occurrence of Coronary Heart Disease)

---

## 1. Dataset Overview & Data Quality Findings

- **Cohort Size:** `4,240` baseline records × `15` original candidate predictors (`0` duplicate records).
- **Class Distribution:** `644` positive CHD cases (**15.19%**) vs `3,596` negative No-CHD cases (**84.81%**).
- **Missing Data (`13.73%` of rows):** `582` rows contain at least one missing value (`glucose`: `388` / `9.15%`, `education`: `105` / `2.48%`, `BPMeds`: `53` / `1.25%`, `totChol`: `50` / `1.18%`, `cigsPerDay`: `29` / `0.68%`, `BMI`: `19` / `0.45%`). Missingness is **not MCAR** (glucose & cholesterol missing more often in women, `p < 0.001`; BPMeds missing more often in older adults, `p = 0.002`). Deleting incomplete rows discards `87` CHD cases.
- **Leakage-Free Split:** Stratified 80:20 split performed before any preprocessing or feature selection:
  - **Training Set (80%):** `3,392` rows (`515` CHD cases, `15.18%`)
  - **Independent Hold-Out Test Set (20%):** `848` rows (`129` CHD cases, `15.21%`) — opened once at final evaluation.

---

## 2. Preprocessing & Class Imbalance Decisions

- **Missing-Value Imputation:** Selected **`ClinicalImputer`** (assigns `0` cigarettes to non-smokers, smoker median for missing smokers, median for continuous, mode for categorical/ordinal). In 5×2 CV, it matched KNN (`k=15`) and MICE (`LR ROC-AUC ~0.731`) without needing the full training matrix at inference time or requiring `currentSmoker` when using the 5-feature model.
- **Outliers & Scaling:** Retained all extreme physiological values (`sysBP` up to `295 mmHg`, `glucose` up to `394 mg/dL`) because IQR-flagged patients exhibit 2×–3× higher CHD rates (`42.2%` and `31.1%`). Deleting IQR outliers discards `12.2%` of rows and `23.1%` of CHD cases. Features are standardized inside the CV pipeline via `StandardScaler`.
- **Oversampling Rejected:** In-fold comparison of `SMOTE`, `SMOTE-NC`, `RandomOverSampler`, `RandomUnderSampler`, `SMOTE+ENN`, and balanced class weights showed **no ranking gain** (`ROC-AUC ~0.73`, lower `PR-AUC` than no resampling) while inflating average predicted risk from **`15.2%` to `37%–55%`**. Reproducing the common error of applying SMOTE before splitting inflated RF ROC-AUC from `0.704` (valid) to `0.972` (data leakage).
- **Threshold Policy:** Preserved natural `15.2%` prevalence and applied a cost-based cutoff **`0.1667`** (`1 / (1 + 5)`, assuming a missed CHD event is 5× costlier than a false alarm).

---

## 3. Research Objectives — Experimental Summary

| Objective | Methodology | Verified Experimental Evidence | Key Finding |
|---|---|---|---|
| **Objective 1: Optimal Risk Factor Selection** | Exhaustive `32,767`-subset BIC search + 9-method consensus + 25× bootstrap (`819,175` models) + in-fold `k=1…15` CV | Reduced `15 → 5` features (**66.67% reduction**); `84%–100%` BIC stability (`age 100%`, `cigsPerDay 96%`, `male 92%`, `glucose 88%`, `sysBP 84%`) vs `≤28%` for excluded; 5-feat vs 15-feat CV AUC: `0.7323` vs `0.7320` (`p = 0.90`) | **Selected:** `age`, `sysBP`, `male`, `cigsPerDay`, `glucose`. Excluded 10 redundant or sparse variables (`prevalentStroke` has `n=22` training cases and triggers an independent clinical safety alert). |
| **Objective 2: Statistical Relationships** | Mann-Whitney U, Chi-square, Fisher exact (BH-FDR) + Spearman/VIF + Multivariable Adjusted Logistic Regression | `13/15` univariately significant; `7` retain independent adjusted association; smokers are `~3.7` years younger (`negative confounding` hides crude smoking risk) | Adjusted ORs (1 SD / Yes vs No): **Age 1.78**, **Male 1.56**, **SysBP 1.36**, **Cigs/day 1.31**, **Glucose 1.18**; everyday units: +10 yrs Age OR `1.96`, +20 mmHg SysBP OR `1.32`, +10 cigs/day OR `1.25`. |
| **Objective 3: Machine Learning Classification** | Nested 5×5 CV (`Logistic Regression`, `Random Forest`, `XGBoost`) across 5 & 15 features + single-pass test set evaluation (`n=848`) | **LR (5 features):** CV ROC-AUC `0.7318` (Nested `0.7323`), Test ROC-AUC **`0.7041`** (`95% CI 0.656–0.749`), Test PR-AUC `0.2990`, Brier `0.1207`, OOF calibration slope `1.0086`, overfit gap `0.0025` (vs RF `0.0692`, XGB `0.0306`). | **Selected Logistic Regression (L2, C=0.1)**: matches or outperforms tree ensembles with superior probability calibration, lowest overfitting, and direct clinical interpretability. |
| **Objective 4: Explainable AI (SHAP)** | Exact deterministic `shap.LinearExplainer` in log-odds space on all `848` test patients + RF SHAP & LIME stability checks | Exact log-odds additivity verified; global shares: **Age 38.5%**, **SysBP 23.0%**, **Male 16.1%**, **Cigs/day 15.7%**, **Glucose 6.7%**; LR–RF SHAP Spearman `0.86–0.96` (glucose `0.18`). | SHAP explanations converge with multivariable statistics and highlight ~45% influence from modifiable risk factors (`sysBP`, `cigsPerDay`, `glucose`). |

---

## 4. Deployable Linear Risk Equation

$$\text{log-odds} = -8.6813 + 0.4287 \cdot \text{male} + 0.0678 \cdot \text{age} + 0.0205 \cdot \text{cigsPerDay} + 0.0177 \cdot \text{sysBP} + 0.0076 \cdot \text{glucose}$$

$$P(\text{TenYearCHD} = 1) = \frac{1}{1 + e^{-\text{log-odds}}}$$

---

## 5. Key Limitations & Ethical Guardrails

1. **Screening Aid, Not Diagnosis:** Test ROC-AUC `0.7041` (`56.6%` sensitivity, `72.9%` specificity, `90.3%` NPV at `0.167` threshold) supports risk stratification, not clinical diagnosis.
2. **Low Sensitivity in Young Adults (32–45 yrs):** Because age dominates absolute 10-year risk (`6%` baseline incidence in 32–45 yrs), most younger future CHD events fall below `0.167`.
3. **Cohort Generalizability:** Historical Framingham cohort requires external validation and recalibration before clinical use in contemporary or non-Western populations (e.g., India).
4. **Association ≠ Causation:** Observational odds ratios and SHAP values describe statistical model contributions, not guaranteed clinical outcomes from risk modification.

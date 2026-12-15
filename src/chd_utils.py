"""Shared code for the Heart Disease Prediction notebooks.

Kept in one module so every notebook uses the same split, the same imputation
rule and the same chart style, and so the saved model can be loaded later by an
API or pipeline (joblib needs these classes to be importable).
"""
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.model_selection import RepeatedStratifiedKFold, train_test_split

ROOT = Path(__file__).resolve().parents[1]
RAW_CSV = ROOT / "dataset" / "framingham.csv"
PROCESSED = ROOT / "dataset" / "processed"
ARTIFACTS = ROOT / "artifacts"

SEED = 42
TARGET = "TenYearCHD"

CONTINUOUS = ["age", "cigsPerDay", "totChol", "sysBP", "diaBP", "BMI", "heartRate", "glucose"]
BINARY = ["male", "currentSmoker", "BPMeds", "prevalentStroke", "prevalentHyp", "diabetes"]
ORDINAL = ["education"]
FEATURES = ["male", "age", "education", "currentSmoker", "cigsPerDay", "BPMeds",
            "prevalentStroke", "prevalentHyp", "diabetes", "totChol", "sysBP",
            "diaBP", "BMI", "heartRate", "glucose"]

LABELS = {
    "male": "Male sex", "age": "Age", "education": "Education level",
    "currentSmoker": "Current smoker", "cigsPerDay": "Cigarettes per day",
    "BPMeds": "On BP medication", "prevalentStroke": "Previous stroke",
    "prevalentHyp": "Hypertension", "diabetes": "Diabetes",
    "totChol": "Total cholesterol", "sysBP": "Systolic BP", "diaBP": "Diastolic BP",
    "BMI": "BMI", "heartRate": "Heart rate", "glucose": "Glucose",
}


# ---------------------------------------------------------------- data access
def load_raw():
    return pd.read_csv(RAW_CSV)


def make_split(df):
    """80/20 split, stratified on the outcome, always with the same seed."""
    return train_test_split(df, test_size=0.20, stratify=df[TARGET], random_state=SEED)


def load_split(name):
    """Load 'train' or 'test' as (X, y). Notebook 01 writes these files."""
    df = pd.read_csv(PROCESSED / f"{name}.csv")
    return df[FEATURES], df[TARGET]


def repeated_cv(n_splits=5, n_repeats=5):
    return RepeatedStratifiedKFold(n_splits=n_splits, n_repeats=n_repeats, random_state=SEED)


# -------------------------------------------------------------- preprocessing
class ClinicalImputer(BaseEstimator, TransformerMixin):
    """Fill missing values using statistics learned from the training data only.

    cigsPerDay -> 0 for known non-smokers, otherwise the median among smokers
                  (every missing value in this dataset belongs to a smoker)
    continuous -> median
    binary / education -> most frequent value
    """

    def fit(self, X, y=None):
        self.columns_ = list(X.columns)
        self.fill_ = {}
        for c in self.columns_:
            if c == "cigsPerDay":
                self.fill_[c] = float(X.loc[X[c] > 0, c].median())
            elif c in CONTINUOUS:
                self.fill_[c] = float(X[c].median())
            else:
                self.fill_[c] = float(X[c].mode().iloc[0])
        return self

    def transform(self, X):
        X = X[self.columns_].astype(float).copy()
        if "cigsPerDay" in X and "currentSmoker" in X:
            X.loc[X["cigsPerDay"].isna() & (X["currentSmoker"] == 0), "cigsPerDay"] = 0.0
        return X.fillna(self.fill_)

    def get_feature_names_out(self, input_features=None):
        return np.array(self.columns_, dtype=object)


class ColumnSelector(BaseEstimator, TransformerMixin):
    """Keep only the named columns."""

    def __init__(self, columns):
        self.columns = columns

    def fit(self, X, y=None):
        self.n_features_in_ = X.shape[1]
        return self

    def transform(self, X):
        return X[list(self.columns)]

    def get_feature_names_out(self, input_features=None):
        return np.array(self.columns, dtype=object)


# ----------------------------------------------------------------- statistics
def corrected_paired_ttest(a, b, n_splits):
    """Nadeau-Bengio corrected t-test for two models scored on the same CV folds.

    An ordinary paired t-test assumes independent folds. CV training sets
    overlap, so it reports differences as significant far too often.
    """
    from scipy import stats
    d = np.asarray(a) - np.asarray(b)
    k = len(d)
    if np.allclose(d, 0):
        return 0.0, 1.0
    se = np.sqrt(d.var(ddof=1) * (1 / k + 1 / (n_splits - 1)))
    return d.mean(), 2 * stats.t.sf(abs(d.mean() / se), df=k - 1)


# ---------------------------------------------------------------- chart style
BLUE, ORANGE, AQUA, RED = "#257de0", "#f47230", "#00b894", "#ec4647"
INK, MUTED, GRID = "#191919", "#666666", "#e6e6e6"


def set_style():
    plt.rcParams.update({
        "figure.dpi": 100, "figure.facecolor": "white", "axes.facecolor": "white",
        "axes.spines.top": False, "axes.spines.right": False,
        "axes.edgecolor": "#bdbdbd", "axes.labelcolor": MUTED, "text.color": INK,
        "axes.titlelocation": "left", "axes.titlesize": 11, "axes.titleweight": "bold",
        "axes.grid": True, "axes.axisbelow": True, "grid.color": GRID, "grid.linewidth": 0.8,
        "xtick.color": MUTED, "ytick.color": MUTED, "font.size": 9.5,
        "legend.frameon": False, "lines.linewidth": 2,
        "axes.prop_cycle": plt.cycler(color=[BLUE, ORANGE, AQUA]),
    })
    pd.set_option("display.max_columns", 50, "display.width", 160, "display.max_colwidth", 120)


# ------------------------------------------------------- exhaustive selection
def _subset_nll(subsets, Z, y):
    """Negative log-likelihood of a logistic regression for each column subset."""
    from threadpoolctl import threadpool_limits
    out = []
    with threadpool_limits(1):
        for s in subsets:
            A = Z[:, (0,) + s]                       # column 0 is the intercept
            b = np.zeros(A.shape[1])
            b[0] = np.log(y.mean() / (1 - y.mean()))
            for _ in range(10):                      # Newton steps
                p = 1 / (1 + np.exp(-A @ b))
                step = np.linalg.solve((A * (p * (1 - p))[:, None]).T @ A, A.T @ (y - p))
                b += step
                if np.abs(step).max() < 1e-5:
                    break
            eta = A @ b
            out.append(np.logaddexp(0, eta).sum() - y @ eta)
    return out


def best_subset_search(X, y, parallel, n_chunks=24):
    """Fit logistic regression on EVERY non-empty subset of the columns of X.

    Returns one row per subset: features (tuple), k, deviance, AIC, BIC.
    With 15 columns this is 32,767 models, so the optimum is exact.
    """
    from itertools import combinations
    from joblib import delayed
    names = list(X.columns)
    sd = X.std().replace(0, 1.0)
    Z = np.c_[np.ones(len(X)), ((X - X.mean()) / sd).to_numpy()]
    y = np.asarray(y, float)
    subsets = [s for k in range(1, len(names) + 1) for s in combinations(range(1, len(names) + 1), k)]
    parts = parallel(delayed(_subset_nll)(subsets[i::n_chunks], Z, y) for i in range(n_chunks))
    nll = np.empty(len(subsets))
    for i, part in enumerate(parts):
        nll[i::n_chunks] = part
    k = np.array([len(s) for s in subsets])
    return pd.DataFrame({"features": [tuple(names[j - 1] for j in s) for s in subsets], "k": k,
                         "deviance": 2 * nll, "AIC": 2 * nll + 2 * (k + 1), "BIC": 2 * nll + np.log(len(y)) * (k + 1)})

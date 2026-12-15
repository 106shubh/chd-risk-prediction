import React, { useEffect, useState } from "react";
import { Award, CheckCircle2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { fmtNum } from "@/lib/utils";
import PlotlyChart from "@/components/charts/PlotlyChart";
import {
  Badge,
  Callout,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  PageLoading,
  SegmentedTabs,
} from "@/components/ui/Primitives";

const MODELS = ["Logistic Regression", "Random Forest", "XGBoost"];
const MODEL_COLORS = {
  "Logistic Regression": "#0F766E",
  "Random Forest": "#D97706",
  XGBoost: "#2563EB",
};

export default function ModelEvaluation() {
  const [evalData, setEvalData] = useState(null);
  const [prepData, setPrepData] = useState(null);
  const [featureSet, setFeatureSet] = useState("optimized_5");
  const [selectedModel, setSelectedModel] = useState("Logistic Regression");
  const [metricChoice, setMetricChoice] = useState("ROC-AUC");
  const [evalScope, setEvalScope] = useState("cv");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([api.modelsEvaluation(), api.preprocessing()])
      .then(([ev, pr]) => {
        if (alive) {
          setEvalData(ev);
          setPrepData(pr);
        }
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">{error}</div>;
  if (!evalData || !prepData) return <PageLoading title="Loading ML model evaluation laboratory..." />;

  const cvRows = evalData.cv_leaderboard[featureSet].filter((r) => r.model !== "Dummy Baseline");
  const testMap = evalData.test_evaluation[featureSet];

  // Comparison bar data across the 3 priority models
  const comparisonChartData = MODELS.map((m) => {
    const cvRow = cvRows.find((r) => r.model === m) || {};
    const teRow = testMap[m] || {};
    return {
      model: m,
      "CV Score": evalScope === "cv" ? cvRow[metricChoice] : teRow[metricChoice],
      "Train AUC": cvRow["Train AUC"],
      "CV AUC": cvRow["ROC-AUC"],
      "Overfit Gap": cvRow["Overfit gap"],
    };
  });

  const activeTest = testMap[selectedModel];
  const cmMatrix = [
    [activeTest.TN, activeTest.FP],
    [activeTest.FN, activeTest.TP],
  ];

  // ROC & PR curve Plotly traces
  const rocTraces = MODELS.map((m) => {
    const pts = evalData.test_curves[featureSet][m].roc;
    const aucVal = testMap[m]["ROC-AUC"];
    return {
      type: "scatter",
      mode: "lines",
      name: `${m} (AUC=${aucVal.toFixed(3)})`,
      x: pts.map((p) => p.fpr),
      y: pts.map((p) => p.tpr),
      line: { color: MODEL_COLORS[m], width: m === selectedModel ? 3 : 1.8 },
    };
  });
  rocTraces.push({
    type: "scatter",
    mode: "lines",
    name: "Random (0.50)",
    x: [0, 1],
    y: [0, 1],
    line: { color: "#94A3B8", width: 1.2, dash: "dash" },
  });

  const prTraces = MODELS.map((m) => {
    const pts = evalData.test_curves[featureSet][m].pr;
    const prVal = testMap[m]["PR-AUC"];
    return {
      type: "scatter",
      mode: "lines",
      name: `${m} (PR=${prVal.toFixed(3)})`,
      x: pts.map((p) => p.recall),
      y: pts.map((p) => p.precision),
      line: { color: MODEL_COLORS[m], width: m === selectedModel ? 3 : 1.8 },
    };
  });

  // Calibration curve data
  const calData = evalData.calibration.oof_bins.map((b, i) => ({
    bin: `D${i + 1}`,
    oof_pred: Number((b.pred * 100).toFixed(1)),
    oof_obs: Number((b.real * 100).toFixed(1)),
    test_obs: evalData.calibration.test_bins[i] ? Number((evalData.calibration.test_bins[i].real * 100).toFixed(1)) : null,
  }));

  // CV variability box plot
  const foldTraces = MODELS.map((m) => ({
    type: "box",
    name: m,
    y: evalData.cv_fold_aucs[featureSet][m],
    marker: { color: MODEL_COLORS[m] },
    boxmean: true,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        objective="Research Objective 3 — Machine Learning Classification"
        title="Model Evaluation Laboratory"
        description="Controlled Nested 5×5 CV and single-pass untouched test evaluation (n = 848) comparing Logistic Regression, Random Forest, and XGBoost across 15 vs 5 features."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs
              value={featureSet}
              onChange={setFeatureSet}
              options={[
                { value: "optimized_5", label: "Optimized 5 Features" },
                { value: "all_15", label: "All 15 Features" },
              ]}
            />
            <SegmentedTabs
              value={selectedModel}
              onChange={setSelectedModel}
              options={MODELS.map((m) => ({ value: m, label: m }))}
            />
          </div>
        }
      />

      {/* Selected Final Model Justification Banner */}
      <Card className="border-l-4 border-l-teal-600">
        <CardContent className="flex flex-col gap-3 pt-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-teal" />
              <span className="text-xs font-semibold uppercase tracking-wider text-teal-800">Final Selected Model</span>
              <Badge variant="teal">Logistic Regression (L2, C = {evalData.final_model.C})</Badge>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Selected over Random Forest and XGBoost based on highest CV ROC-AUC ({evalData.final_model.cv_metrics["ROC-AUC"].toFixed(4)}), highest PR-AUC ({evalData.final_model.cv_metrics["PR-AUC"].toFixed(4)}), lowest Brier calibration error ({evalData.final_model.cv_metrics.Brier.toFixed(4)}, slope {evalData.calibration.oof_slope}), near-zero overfitting gap (0.002 vs 0.03–0.05), and exact interpretability.
            </p>
          </div>
          <div className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-[11px] text-navy">
            <p className="font-sans text-[10px] font-semibold uppercase text-slate-400">Untouched Test Set (n=848)</p>
            <p>ROC-AUC: <strong>{evalData.final_model.test_metrics["ROC-AUC"].toFixed(4)}</strong></p>
            <p>95% CI: {evalData.final_model.test_metrics_ci_low["ROC-AUC"].toFixed(3)}–{evalData.final_model.test_metrics_ci_high["ROC-AUC"].toFixed(3)}</p>
          </div>
        </CardContent>
      </Card>

      {/* CV vs Test Comparison Table + Interactive Metric Bar Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Cross-Validation vs Untouched Test Leaderboard</CardTitle>
              <CardDescription>
                {featureSet === "optimized_5" ? "5 Optimized Features" : "All 15 Features"} • Cost-based threshold 0.167 (FN:FP = 5:1)
              </CardDescription>
            </div>
            <SegmentedTabs
              value={evalScope}
              onChange={setEvalScope}
              options={[
                { value: "cv", label: "Nested 5×5 CV" },
                { value: "test", label: "Test Set (n=848)" },
              ]}
            />
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">Model</th>
                    <th className="py-2 pr-2">ROC-AUC</th>
                    <th className="py-2 pr-2">PR-AUC</th>
                    <th className="py-2 pr-2">Brier</th>
                    <th className="py-2 pr-2">Recall</th>
                    <th className="py-2 pr-2">Spec.</th>
                    <th className="py-2 pr-2">Prec.</th>
                    <th className="py-2 pr-2">F1</th>
                    {evalScope === "cv" && <th className="py-2">Overfit Gap</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {MODELS.map((m) => {
                    const row = evalScope === "cv" ? cvRows.find((r) => r.model === m) : testMap[m];
                    const active = m === selectedModel;
                    return (
                      <tr
                        key={m}
                        onClick={() => setSelectedModel(m)}
                        className={`cursor-pointer ${active ? "bg-teal-50/70 font-semibold text-navy" : "hover:bg-slate-50"}`}
                      >
                        <td className="py-2 pr-2 font-sans">
                          <span className="inline-flex items-center gap-1.5">
                            {m === "Logistic Regression" && featureSet === "optimized_5" && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-teal" />
                            )}
                            {m}
                          </span>
                        </td>
                        <td className="py-2 pr-2">{fmtNum(row?.["ROC-AUC"], 4)}</td>
                        <td className="py-2 pr-2">{fmtNum(row?.["PR-AUC"], 4)}</td>
                        <td className="py-2 pr-2">{fmtNum(row?.Brier, 4)}</td>
                        <td className="py-2 pr-2">{fmtNum(row?.Recall, 3)}</td>
                        <td className="py-2 pr-2">{fmtNum(row?.Specificity, 3)}</td>
                        <td className="py-2 pr-2">{fmtNum(row?.Precision, 3)}</td>
                        <td className="py-2 pr-2">{fmtNum(row?.["F1-score"], 3)}</td>
                        {evalScope === "cv" && <td className="py-2">{fmtNum(row?.["Overfit gap"], 4)}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <span className="text-xs font-medium text-slate-600">Switch Bar Chart Metric:</span>
              <SegmentedTabs
                value={metricChoice}
                onChange={setMetricChoice}
                options={[
                  { value: "ROC-AUC", label: "ROC-AUC" },
                  { value: "PR-AUC", label: "PR-AUC" },
                  { value: "Recall", label: "Recall" },
                  { value: "Specificity", label: "Specificity" },
                  { value: "F1-score", label: "F1" },
                  { value: "Brier", label: "Brier" },
                ]}
              />
            </div>

            <div className="mt-3 h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="model" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <RechartsTooltip formatter={(v) => Number(v).toFixed(4)} contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                  <Bar
                    dataKey="CV Score"
                    name={`${evalScope === "cv" ? "CV" : "Test"} ${metricChoice}`}
                    fill="#0F766E"
                    radius={[4, 4, 0, 0]}
                    animationDuration={350}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Confusion Matrix + Overfitting Gap */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Confusion Matrix ({selectedModel} • Test Set @ 0.167)</CardTitle>
            <CardDescription>
              848 independent test patients (129 actual CHD, 719 actual No CHD)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 text-center">
              {[
                { label: "True Negative (Cleared)", val: cmMatrix[0][0], tone: "bg-slate-50 border-slate-200 text-navy" },
                { label: "False Positive (False Alarm)", val: cmMatrix[0][1], tone: "bg-amber-50/70 border-amber-200 text-amber-950" },
                { label: "False Negative (Missed CHD)", val: cmMatrix[1][0], tone: "bg-red-50/70 border-red-200 text-red-950" },
                { label: "True Positive (Found CHD)", val: cmMatrix[1][1], tone: "bg-teal-50/80 border-teal-200 text-teal-950" },
              ].map((cell) => (
                <div key={cell.label} className={`rounded-lg border p-3 ${cell.tone}`}>
                  <p className="font-mono text-2xl font-semibold">{cell.val}</p>
                  <p className="mt-0.5 text-[11px] font-medium">{cell.label}</p>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="mb-1 text-xs font-semibold text-navy">Train AUC vs CV AUC (Overfitting Comparison)</p>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="model" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0.68, 0.85]} tick={{ fontSize: 10 }} />
                    <RechartsTooltip formatter={(v) => Number(v).toFixed(4)} contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="Train AUC" fill="#D97706" radius={[4, 4, 0, 0]} animationDuration={350} />
                    <Bar dataKey="CV AUC" fill="#0F766E" radius={[4, 4, 0, 0]} animationDuration={350} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ROC, PR, Calibration, and CV Variability */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Test Set ROC Curves ({featureSet === "optimized_5" ? "5 Features" : "15 Features"})</CardTitle>
            <CardDescription>Discrimination across all classification thresholds</CardDescription>
          </CardHeader>
          <CardContent>
            <PlotlyChart
              style={{ height: 280 }}
              data={rocTraces}
              layout={{
                margin: { t: 10, r: 16, b: 44, l: 48 },
                xaxis: { title: "False Positive Rate (1 − Specificity)", range: [0, 1] },
                yaxis: { title: "True Positive Rate (Recall)", range: [0, 1.02] },
                legend: { x: 0.42, y: 0.05, font: { size: 10 } },
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Test Set Precision–Recall Curves</CardTitle>
            <CardDescription>Performance focused on the minority CHD class (baseline prevalence = 0.152)</CardDescription>
          </CardHeader>
          <CardContent>
            <PlotlyChart
              style={{ height: 280 }}
              data={prTraces}
              layout={{
                margin: { t: 10, r: 16, b: 44, l: 48 },
                xaxis: { title: "Recall (Sensitivity)", range: [0, 1] },
                yaxis: { title: "Precision (PPV)", range: [0, 1.02] },
                legend: { x: 0.45, y: 0.96, font: { size: 10 } },
                shapes: [{ type: "line", x0: 0, x1: 1, y0: 0.152, y1: 0.152, line: { color: "#94A3B8", dash: "dash", width: 1.2 } }],
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Probability Calibration Curve (Deciles)</CardTitle>
            <CardDescription>
              OOF calibration slope = {evalData.calibration.oof_slope} (ideal = 1.00)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={calData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="oof_pred" unit="%" tick={{ fontSize: 10 }} label={{ value: "Predicted 10-year CHD risk (%)", position: "insideBottom", offset: -2, fontSize: 11 }} />
                  <YAxis unit="%" tick={{ fontSize: 10 }} domain={[0, 50]} />
                  <RechartsTooltip formatter={(v) => `${v}%`} contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 45, y: 45 }]} stroke="#94A3B8" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="oof_obs" name="OOF Train Observed %" stroke="#0F766E" strokeWidth={2.5} dot={{ r: 4 }} animationDuration={400} />
                  <Line type="monotone" dataKey="test_obs" name="Test Set Observed %" stroke="#D97706" strokeWidth={2} strokeDasharray="4 3" dot={{ r: 3.5 }} animationDuration={400} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cross-Validation Fold Variability (25 Folds)</CardTitle>
            <CardDescription>Spread of ROC-AUC across 5×5 repeated stratified folds</CardDescription>
          </CardHeader>
          <CardContent>
            <PlotlyChart
              style={{ height: 260 }}
              data={foldTraces}
              layout={{
                margin: { t: 10, r: 16, b: 36, l: 48 },
                yaxis: { title: "Fold ROC-AUC" },
                showlegend: false,
              }}
            />
          </CardContent>
        </Card>
      </div>

      {/* Exploratory Threshold Analysis (OOF Training Derived) + Oversampling Summary */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Decision Threshold Exploration (Exploratory — Validation OOF Derived)</CardTitle>
              <CardDescription>Derived from training out-of-fold probabilities only; the test set was never used to tune thresholds</CardDescription>
            </div>
            <Badge variant="amber">Exploratory (OOF Training Set)</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Policy</th>
                  <th className="py-2 pr-3">Cutoff</th>
                  <th className="py-2 pr-3">Recall</th>
                  <th className="py-2 pr-3">Specificity</th>
                  <th className="py-2 pr-3">Precision</th>
                  <th className="py-2 pr-3">NPV</th>
                  <th className="py-2 pr-3">% Flagged</th>
                  <th className="py-2">Missed CHD / False Alarms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {prepData.threshold_exploration_oof.map((t) => {
                  const chosen = t.Policy.includes("Selected");
                  return (
                    <tr key={t.Policy} className={chosen ? "bg-teal-50/80 font-semibold text-navy" : ""}>
                      <td className="py-1.5 pr-3 font-sans">{t.Policy}</td>
                      <td className="py-1.5 pr-3">{t.Threshold.toFixed(3)}</td>
                      <td className="py-1.5 pr-3">{(t.Recall * 100).toFixed(1)}%</td>
                      <td className="py-1.5 pr-3">{(t.Specificity * 100).toFixed(1)}%</td>
                      <td className="py-1.5 pr-3">{(t.Precision * 100).toFixed(1)}%</td>
                      <td className="py-1.5 pr-3">{(t.NPV * 100).toFixed(1)}%</td>
                      <td className="py-1.5 pr-3">{t.pct_flagged.toFixed(1)}%</td>
                      <td className="py-1.5">{t.FN} / {t.FP}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Callout tone="info">
            Because 10-year CHD baseline prevalence is 15.2%, the default 0.500 cutoff captures only 7.6% of CHD cases. Setting threshold = 0.167 (cost 5:1) recovers <strong>63.5%</strong> of OOF CHD cases while preserving calibrated risk probabilities.
          </Callout>
        </CardContent>
      </Card>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowUpDown, CheckCircle2, Search, XCircle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { fmtNum, fmtPValue } from "@/lib/utils";
import PlotlyChart from "@/components/charts/PlotlyChart";
import {
  Badge,
  Button,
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

export default function DatasetExplorer() {
  const [summary, setSummary] = useState(null);
  const [prep, setPrep] = useState(null);
  const [selectedFeature, setSelectedFeature] = useState("age");
  const [activePanel, setActivePanel] = useState("distributions");
  const [preview, setPreview] = useState(null);
  const [previewParams, setPreviewParams] = useState({
    page: 1,
    page_size: 10,
    search: "",
    sort_by: "id",
    sort_dir: "asc",
    chd_filter: "all",
  });
  const [searchDraft, setSearchDraft] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([api.datasetSummary(), api.preprocessing()])
      .then(([ds, pr]) => {
        if (alive) {
          setSummary(ds);
          setPrep(pr);
        }
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    api
      .datasetPreview(previewParams)
      .then((res) => alive && setPreview(res))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [previewParams]);

  const featureObj = useMemo(() => {
    if (!summary) return null;
    return summary.features.find((f) => f.col === selectedFeature) || summary.features[0];
  }, [summary, selectedFeature]);

  if (error) {
    return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">{error}</div>;
  }
  if (!summary || !prep) return <PageLoading title="Loading Framingham dataset diagnostics..." />;

  const ov = summary.overview;
  const missingFeatures = summary.features.filter((f) => f.missing > 0).sort((a, b) => b.missing - a.missing);

  const toggleSort = (col) => {
    setPreviewParams((p) => ({
      ...p,
      page: 1,
      sort_by: col,
      sort_dir: p.sort_by === col && p.sort_dir === "asc" ? "desc" : "asc",
    }));
  };

  // Imbalance before/after chart data
  const balData = [
    {
      stage: "Original Train (Natural)",
      "No CHD": prep.class_balance_before_after.original_train.no_chd,
      CHD: prep.class_balance_before_after.original_train.chd,
    },
    {
      stage: "SMOTE Resampled (Rejected)",
      "No CHD": prep.class_balance_before_after.smote_simulated_train.no_chd,
      CHD: prep.class_balance_before_after.smote_simulated_train.chd,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        objective="Exploratory Data Analysis & Preprocessing"
        title="Dataset Explorer"
        description="Inspect all 4,240 Framingham baseline records, feature distributions, outlier behavior, MAR missingness diagnostics, imputation benchmarks, and class imbalance experiments."
      />

      {/* Top Quality Facts */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">10-Year CHD Prevalence</p>
            <p className="mt-1 text-xl font-semibold text-navy">{ov.chd_rate_pct}% ({ov.chd_cases})</p>
            <p className="text-[11px] text-slate-500">{ov.no_chd_cases.toLocaleString()} negative ({ov.no_chd_rate_pct}%)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Incomplete Records</p>
            <p className="mt-1 text-xl font-semibold text-amber">{ov.rows_with_missing_pct}% ({ov.rows_with_missing})</p>
            <p className="text-[11px] text-slate-500">Contains {ov.chd_in_missing_rows} of {ov.chd_cases} CHD cases</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Duplicate Records</p>
            <p className="mt-1 text-xl font-semibold text-teal-800">{ov.duplicate_records}</p>
            <p className="text-[11px] text-slate-500">Zero physiological contradictions</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Stratified Split</p>
            <p className="mt-1 text-xl font-semibold text-navy">80 / 20</p>
            <p className="text-[11px] text-slate-500">{ov.train_rows.toLocaleString()} train • {ov.test_rows} untouched test</p>
          </CardContent>
        </Card>
      </div>

      {/* Feature Inspector */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Interactive Feature Dictionary & Distribution Inspector</CardTitle>
            <CardDescription>Select any of the 15 original features to inspect summary statistics, distributions, outliers, and CHD rates</CardDescription>
          </div>
          <SegmentedTabs
            value={activePanel}
            onChange={setActivePanel}
            options={[
              { value: "distributions", label: "Feature Inspector" },
              { value: "missingness", label: "Missingness & MAR" },
              { value: "correlation", label: "Correlation Heatmap" },
            ]}
          />
        </CardHeader>
        <CardContent>
          {activePanel === "distributions" && featureObj && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Feature selector list */}
              <div className="lg:col-span-4 space-y-1.5 max-h-[430px] overflow-y-auto pr-1">
                {summary.features.map((f) => {
                  const active = f.col === selectedFeature;
                  return (
                    <button
                      key={f.col}
                      type="button"
                      onClick={() => setSelectedFeature(f.col)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        active
                          ? "border-teal-300 bg-teal-50/80 text-navy"
                          : "border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <div>
                        <span className="font-semibold">{f.label}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-slate-400">({f.col})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {f.selected && <Badge variant="teal">Selected</Badge>}
                        {f.missing > 0 && <Badge variant="amber">{f.missing_pct}% NA</Badge>}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Feature details + charts */}
              <div className="lg:col-span-8 space-y-4">
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-base font-semibold text-navy">
                        {featureObj.label} <span className="font-mono text-xs text-slate-500">({featureObj.col})</span>
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-600">{featureObj.description}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="neutral">Type: {featureObj.type}</Badge>
                      <Badge variant="neutral">Unit: {featureObj.unit}</Badge>
                      <Badge variant={featureObj.selected ? "teal" : "neutral"}>
                        {featureObj.selected ? "Selected (Top 5)" : "Excluded"}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6 text-xs">
                    {[
                      ["Missing", `${featureObj.missing} (${featureObj.missing_pct}%)`],
                      ["Mean (All)", fmtNum(featureObj.mean, 2)],
                      ["Std Dev", fmtNum(featureObj.std, 2)],
                      ["Median", fmtNum(featureObj.median, 2)],
                      ["Min / Max", `${featureObj.min} / ${featureObj.max}`],
                      ["CHD vs No-CHD", `${fmtNum(featureObj.mean_chd, 2)} vs ${fmtNum(featureObj.mean_no_chd, 2)}`],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-md border border-slate-200/70 bg-white px-2.5 py-1.5">
                        <p className="text-[10px] text-slate-400">{k}</p>
                        <p className="mt-0.5 font-mono font-medium text-navy">{v}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {featureObj.histogram ? (
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-navy">Distribution by CHD Outcome</p>
                      <div className="h-56 w-full rounded-lg border border-slate-200/80 p-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={featureObj.histogram}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey="mid" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} />
                            <RechartsTooltip contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                            <Legend wrapperStyle={{ fontSize: "11px" }} />
                            <Bar dataKey="no_chd" name="No CHD" fill="#94A3B8" stackId="a" animationDuration={350} />
                            <Bar dataKey="chd" name="CHD" fill="#0F766E" stackId="a" animationDuration={350} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-navy">
                        Outlier Box Summary (IQR bounds: {featureObj.boxplot.iqr_low} to {featureObj.boxplot.iqr_high})
                      </p>
                      <div className="rounded-lg border border-slate-200/80 p-2">
                        <PlotlyChart
                          style={{ height: 212 }}
                          data={[
                            {
                              type: "box",
                              name: "No CHD",
                              q1: [featureObj.boxplot.no_chd.q1],
                              median: [featureObj.boxplot.no_chd.median],
                              q3: [featureObj.boxplot.no_chd.q3],
                              lowerfence: [featureObj.boxplot.no_chd.min],
                              upperfence: [featureObj.boxplot.no_chd.max],
                              marker: { color: "#64748B" },
                              fillcolor: "#E2E8F0",
                            },
                            {
                              type: "box",
                              name: "CHD",
                              q1: [featureObj.boxplot.chd.q1],
                              median: [featureObj.boxplot.chd.median],
                              q3: [featureObj.boxplot.chd.q3],
                              lowerfence: [featureObj.boxplot.chd.min],
                              upperfence: [featureObj.boxplot.chd.max],
                              marker: { color: "#0F766E" },
                              fillcolor: "#CCFBF1",
                            },
                          ]}
                          layout={{
                            margin: { t: 10, r: 16, b: 32, l: 48 },
                            yaxis: { title: featureObj.unit },
                            showlegend: false,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-navy">Category Breakdown & 10-Year CHD Rate (%)</p>
                    <div className="h-56 w-full rounded-lg border border-slate-200/80 p-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={featureObj.categories}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="value" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 10 }} unit="%" />
                          <RechartsTooltip
                            formatter={(val, name) => [name === "chd_rate_pct" ? `${val}%` : val, name === "chd_rate_pct" ? "CHD Rate" : "Count"]}
                            contentStyle={{ fontSize: "11px", borderRadius: "8px" }}
                          />
                          <Bar dataKey="chd_rate_pct" name="CHD Rate (%)" fill="#0F766E" radius={[4, 4, 0, 0]} animationDuration={350} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activePanel === "missingness" && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="mb-2 text-xs font-semibold text-navy">Missing Values Across Features</p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={missingFeatures} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis type="number" tick={{ fontSize: 10 }} />
                      <YAxis dataKey="label" type="category" width={115} tick={{ fontSize: 11 }} />
                      <RechartsTooltip
                        formatter={(v, _, p) => [`${v} rows (${p.payload.missing_pct}%)`, "Missing"]}
                        contentStyle={{ fontSize: "11px", borderRadius: "8px" }}
                      />
                      <Bar dataKey="missing" fill="#B45309" radius={[0, 4, 4, 0]} animationDuration={350} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="lg:col-span-7 overflow-x-auto">
                <p className="mb-2 text-xs font-semibold text-navy">MAR Diagnostic (Missingness vs Age, Sex, and CHD)</p>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Column</th>
                      <th className="py-2 pr-3">Missing</th>
                      <th className="py-2 pr-3">% Male (Miss vs Pres)</th>
                      <th className="py-2 pr-3">p (Sex)</th>
                      <th className="py-2 pr-3">p (Age)</th>
                      <th className="py-2">p (CHD)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {summary.mar_diagnostics.map((r) => (
                      <tr key={r.Column}>
                        <td className="py-2 pr-3 font-sans font-medium text-navy">{r.Column}</td>
                        <td className="py-2 pr-3">{r["Missing n"]} ({r["Missing %"].toFixed(1)}%)</td>
                        <td className="py-2 pr-3">{r["% male (missing)"].toFixed(1)}% vs {r["% male (present)"].toFixed(1)}%</td>
                        <td className={`py-2 pr-3 ${r["p (sex)"] < 0.05 ? "font-semibold text-amber" : ""}`}>{fmtPValue(r["p (sex)"])}</td>
                        <td className={`py-2 pr-3 ${r["p (age)"] < 0.05 ? "font-semibold text-amber" : ""}`}>{fmtPValue(r["p (age)"])}</td>
                        <td className={`py-2 ${r["p (CHD)"] < 0.05 ? "font-semibold text-riskred" : ""}`}>{fmtPValue(r["p (CHD)"])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Callout tone="amber" className="mt-3" title="Conclusion: Data is NOT Missing Completely at Random (MCAR)">
                  Glucose and total cholesterol are missing significantly more often in women (p &lt; 0.001), and BP medication status is missing more often in older adults (p = 0.002). Deleting incomplete rows would bias demographics and discard 87 CHD cases.
                </Callout>
              </div>
            </div>
          )}

          {activePanel === "correlation" && (
            <div>
              <PlotlyChart
                style={{ height: 500 }}
                data={[
                  {
                    type: "heatmap",
                    z: summary.correlation_matrix.values,
                    x: summary.correlation_matrix.labels,
                    y: summary.correlation_matrix.labels,
                    zmin: -1,
                    zmax: 1,
                    colorscale: [
                      [0, "#1D4ED8"],
                      [0.5, "#F8FAFC"],
                      [1, "#B91C1C"],
                    ],
                    hovertemplate: "%{y} × %{x}<br>Spearman ρ = %{z:.3f}<extra></extra>",
                  },
                ]}
                layout={{
                  margin: { t: 16, r: 24, b: 105, l: 125 },
                  xaxis: { tickangle: -35 },
                  yaxis: { autorange: "reversed" },
                }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preprocessing & Class Imbalance Experiments */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Preprocessing Benchmark (5×5 Stratified CV on Training Set)</CardTitle>
            <CardDescription>Actual experimental comparison of imputation and outlier treatments</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">Imputation Strategy</th>
                    <th className="py-2 pr-2">LR ROC-AUC</th>
                    <th className="py-2 pr-2">LR PR-AUC</th>
                    <th className="py-2 pr-2">Brier</th>
                    <th className="py-2">RF ROC-AUC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px]">
                  {prep.imputation_cv.map((row) => {
                    const selected = row.method.includes("ClinicalImputer");
                    return (
                      <tr key={row.method} className={selected ? "bg-teal-50/70 font-medium text-navy" : ""}>
                        <td className="py-2 pr-2">{row.method}</td>
                        <td className="py-2 pr-2 font-mono">{row["LR ROC-AUC"].toFixed(4)}</td>
                        <td className="py-2 pr-2 font-mono">{row["LR PR-AUC"].toFixed(4)}</td>
                        <td className="py-2 pr-2 font-mono">{row["LR Brier"].toFixed(4)}</td>
                        <td className="py-2 font-mono">{row["RF ROC-AUC"].toFixed(4)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto border-t border-slate-100 pt-3">
              <p className="mb-1.5 text-xs font-semibold text-navy">Outlier & Scaling Treatments</p>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">Outlier Treatment</th>
                    <th className="py-2 pr-2">LR ROC-AUC</th>
                    <th className="py-2 pr-2">LR PR-AUC</th>
                    <th className="py-2">LR Brier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px]">
                  {prep.outlier_cv.map((row) => {
                    const selected = row.method.includes("(selected)");
                    return (
                      <tr key={row.method} className={selected ? "bg-teal-50/70 font-medium text-navy" : ""}>
                        <td className="py-2 pr-2">{row.method}</td>
                        <td className="py-2 pr-2 font-mono">{row["LR ROC-AUC"].toFixed(4)}</td>
                        <td className="py-2 pr-2 font-mono">{row["LR PR-AUC"].toFixed(4)}</td>
                        <td className="py-2 font-mono">{row["LR Brier"].toFixed(4)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-slate-500">
                Deleting IQR outliers removes {prep.outlier_deletion_loss.rows_pct}% of rows and <strong>{prep.outlier_deletion_loss.chd_pct}% of all CHD cases</strong>, causing the worst discrimination and calibration.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Class Imbalance & Oversampling Verdict */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle>Class Imbalance & Oversampling Decision</CardTitle>
                <CardDescription>In-fold training comparison vs SMOTE leakage trap</CardDescription>
              </div>
              <Badge variant="red">
                <XCircle className="h-3 w-3" /> SMOTE Rejected
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={balData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis dataKey="stage" type="category" width={150} tick={{ fontSize: 11 }} />
                  <RechartsTooltip contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="No CHD" stackId="a" fill="#94A3B8" animationDuration={350} />
                  <Bar dataKey="CHD" stackId="a" fill="#0F766E" animationDuration={350} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-1.5 pr-2">Strategy (Training Folds)</th>
                    <th className="py-1.5 pr-2">ROC-AUC</th>
                    <th className="py-1.5 pr-2">PR-AUC</th>
                    <th className="py-1.5 pr-2">Brier</th>
                    <th className="py-1.5">Mean Pred Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px]">
                  {prep.imbalance_lr_comparison.map((r) => {
                    const sel = r.method.includes("Selected");
                    return (
                      <tr key={r.method} className={sel ? "bg-teal-50/70 font-medium text-navy" : ""}>
                        <td className="py-1.5 pr-2">{r.method}</td>
                        <td className="py-1.5 pr-2 font-mono">{r["ROC-AUC"].toFixed(3)}</td>
                        <td className="py-1.5 pr-2 font-mono">{r["PR-AUC"].toFixed(3)}</td>
                        <td className="py-1.5 pr-2 font-mono">{r.Brier.toFixed(3)}</td>
                        <td className={`py-1.5 font-mono ${r["Mean pred risk"] > 0.25 ? "text-riskred font-semibold" : "text-teal-800 font-semibold"}`}>
                          {(r["Mean pred risk"] * 100).toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Callout tone="amber" title="Why SMOTE & Class Weighting Were Rejected (plus Leakage Warning)">
              In-fold SMOTE, SMOTE-NC, and class weighting do not improve ROC-AUC or PR-AUC, while inflating predicted probabilities from <strong>15.2%</strong> to <strong>43.6%–55.0%</strong>. Furthermore, applying SMOTE <em>before</em> splitting creates data leakage (inflating RF ROC-AUC from <strong>{prep.smote_leakage_demo[1]["ROC-AUC"].toFixed(3)}</strong> valid to <strong>{prep.smote_leakage_demo[0]["ROC-AUC"].toFixed(3)}</strong> invalid).
            </Callout>
          </CardContent>
        </Card>
      </div>

      {/* Searchable, Sortable, Paginated Raw Dataset Preview */}
      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Framingham Cohort Records Preview</CardTitle>
            <CardDescription>
              Search, filter, sort, and paginate all {ov.total_records.toLocaleString()} raw participant baseline exams
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs
              value={previewParams.chd_filter}
              onChange={(val) => setPreviewParams((p) => ({ ...p, page: 1, chd_filter: val }))}
              options={[
                { value: "all", label: "All (4,240)" },
                { value: "chd", label: "CHD (644)" },
                { value: "no_chd", label: "No CHD (3,596)" },
                { value: "missing", label: "Incomplete (582)" },
              ]}
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPreviewParams((p) => ({ ...p, page: 1, search: searchDraft }));
              }}
              className="flex items-center gap-1.5"
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Search value..."
                  className="h-8 w-36 rounded-lg border border-slate-200 pl-8 pr-2 text-xs focus:border-teal focus:outline-none"
                />
              </div>
              <Button type="submit" size="sm" variant="outline">
                Filter
              </Button>
            </form>
          </div>
        </CardHeader>
        <CardContent>
          {preview && (
            <>
              <div className="overflow-x-auto rounded-lg border border-slate-200/80">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      {preview.columns.map((col) => (
                        <th key={col} className="whitespace-nowrap border-b border-slate-200 px-2.5 py-2 font-medium">
                          <button
                            type="button"
                            onClick={() => toggleSort(col)}
                            className="inline-flex items-center gap-1 hover:text-navy"
                          >
                            {col}
                            <ArrowUpDown className="h-3 w-3 text-slate-400" />
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {preview.rows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80">
                        {preview.columns.map((col) => {
                          const val = row[col];
                          if (col === "TenYearCHD") {
                            return (
                              <td key={col} className="px-2.5 py-1.5">
                                <Badge variant={val === 1 ? "red" : "neutral"}>{val === 1 ? "CHD (1)" : "0"}</Badge>
                              </td>
                            );
                          }
                          return (
                            <td key={col} className="whitespace-nowrap px-2.5 py-1.5 text-slate-700">
                              {val === null ? <span className="text-amber font-semibold">NA</span> : val}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Showing page <strong>{preview.page}</strong> of <strong>{preview.total_pages}</strong> ({preview.total_records.toLocaleString()} matching records)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={preview.page <= 1}
                    onClick={() => setPreviewParams((p) => ({ ...p, page: p.page - 1 }))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={preview.page >= preview.total_pages}
                    onClick={() => setPreviewParams((p) => ({ ...p, page: p.page + 1 }))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Search, ShieldAlert, XCircle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { fmtNum, fmtPValue } from "@/lib/utils";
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

export default function FeatureSelection() {
  const [fsData, setFsData] = useState(null);
  const [selectedCol, setSelectedCol] = useState("age");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("all_15");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api
      .featureSelection()
      .then((d) => alive && setFsData(d))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  const filteredFeatures = useMemo(() => {
    if (!fsData) return [];
    return fsData.features.filter((f) => {
      if (statusFilter !== "all" && f.status !== statusFilter) return false;
      if (viewMode === "optimized_5" && f.status !== "selected") return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return f.label.toLowerCase().includes(q) || f.col.toLowerCase().includes(q);
      }
      return true;
    });
  }, [fsData, statusFilter, viewMode, query]);

  const activeFeature = useMemo(() => {
    if (!fsData) return null;
    return fsData.features.find((f) => f.col === selectedCol) || fsData.features[0];
  }, [fsData, selectedCol]);

  if (error) return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">{error}</div>;
  if (!fsData) return <PageLoading title="Loading exhaustive 32,767-subset feature selection..." />;

  const k5 = fsData.k_curve.find((r) => r.k === 5);

  return (
    <div className="space-y-6">
      <PageHeader
        objective="Research Objective 1 — Optimal Feature Selection"
        title="Statistical Feature Selection"
        description={`Exhaustive best-subset search over all ${fsData.subsets_tested.toLocaleString()} non-empty subsets (BIC), 9-method multi-family consensus, 25× bootstrap stability (819,175 models), and in-fold k=1…15 cross-validation.`}
        right={
          <SegmentedTabs
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: "all_15", label: "All 15 Risk Factors" },
              { value: "optimized_5", label: `Optimized 5 (${fsData.reduction_pct}% reduction)` },
            ]}
          />
        }
      />

      {/* Animated Feature Transition Strip */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Original 15 → Optimal 5 Risk Factor Transition</CardTitle>
              <CardDescription>Click any risk factor pill or table row to inspect statistical evidence and inclusion/exclusion reasoning</CardDescription>
            </div>
            <Badge variant="teal">66.67% Dimensionality Reduction (15 → 5)</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {fsData.features.map((f) => {
              const isSelected = f.status === "selected";
              const dimmed = viewMode === "optimized_5" && !isSelected;
              const isInspected = activeFeature?.col === f.col;
              return (
                <motion.button
                  key={f.col}
                  layout
                  animate={{ opacity: dimmed ? 0.25 : 1, scale: isInspected ? 1.03 : 1 }}
                  transition={{ duration: 0.2 }}
                  type="button"
                  onClick={() => setSelectedCol(f.col)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isSelected
                      ? "border-teal-300 bg-teal-50 text-teal-900"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  } ${isInspected ? "ring-2 ring-navy/30" : ""}`}
                >
                  {isSelected ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  <span>{f.label}</span>
                  <span className="font-mono text-[10px] opacity-75">{f.bootstrap_bic_pct}%</span>
                </motion.button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Two-Panel Feature Ranking & Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Panel: Searchable Feature Ranking Table */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Feature Statistical Ranking & Consensus</CardTitle>
              <CardDescription>9-method vote, FDR p-value, effect size, adjusted OR, and BIC stability</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedTabs
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: "all", label: "All (15)" },
                  { value: "selected", label: "Selected (5)" },
                  { value: "excluded", label: "Excluded (10)" },
                ]}
              />
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search factor..."
                  className="h-8 w-36 rounded-lg border border-slate-200 pl-8 pr-2 text-xs focus:border-teal focus:outline-none"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">Feature</th>
                    <th className="py-2 pr-2">FDR p</th>
                    <th className="py-2 pr-2">Effect</th>
                    <th className="py-2 pr-2">Adj OR (p)</th>
                    <th className="py-2 pr-2">Votes</th>
                    <th className="py-2 pr-2">BIC Stab.</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px]">
                  {filteredFeatures.map((f) => {
                    const active = activeFeature?.col === f.col;
                    return (
                      <tr
                        key={f.col}
                        onClick={() => setSelectedCol(f.col)}
                        className={`cursor-pointer transition-colors ${
                          active ? "bg-teal-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-2 pr-2">
                          <div className="font-semibold text-navy">{f.label}</div>
                          <div className="font-mono text-[10px] text-slate-400">{f.col}</div>
                        </td>
                        <td className="py-2 pr-2 font-mono">{fmtPValue(f.p_univariate_fdr)}</td>
                        <td className="py-2 pr-2 font-mono">
                          {fmtNum(f.effect_size, 2)} <span className="text-[10px] text-slate-400">{f.effect_metric === "Cohen's d" ? "d" : "V"}</span>
                        </td>
                        <td className="py-2 pr-2 font-mono">
                          {fmtNum(f.adjusted_or, 2)}{" "}
                          <span className={f.p_adjusted < 0.05 ? "text-teal-800 font-semibold" : "text-slate-400"}>
                            ({fmtPValue(f.p_adjusted)})
                          </span>
                        </td>
                        <td className="py-2 pr-2 font-mono font-semibold text-navy">{f.votes}/9</td>
                        <td className="py-2 pr-2 font-mono">{f.bootstrap_bic_pct.toFixed(0)}%</td>
                        <td className="py-2">
                          <Badge variant={f.status === "selected" ? "teal" : "neutral"}>
                            {f.status === "selected" ? "Selected" : "Excluded"}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Right Panel: Selected Feature Evidence & Redundancy */}
        {activeFeature && (
          <Card className="lg:col-span-5">
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle>{activeFeature.label} ({activeFeature.col})</CardTitle>
                  <CardDescription>
                    {activeFeature.type} • {activeFeature.unit} • {activeFeature.univariate_test}
                  </CardDescription>
                </div>
                <Badge variant={activeFeature.status === "selected" ? "teal" : "amber"}>
                  {activeFeature.status === "selected" ? "Selected in Optimal 5" : "Excluded"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="font-semibold text-navy">Scientific Justification</p>
                <p className="mt-1 text-slate-700 leading-relaxed">{activeFeature.justification}</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-slate-200/80 p-2.5">
                  <p className="text-[10px] text-slate-400">Univariate ({activeFeature.effect_metric})</p>
                  <p className="mt-0.5 font-mono font-semibold text-navy">
                    {fmtNum(activeFeature.effect_size, 3)} (FDR p = {fmtPValue(activeFeature.p_univariate_fdr)})
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200/80 p-2.5">
                  <p className="text-[10px] text-slate-400">Fully Adjusted OR (95% CI)</p>
                  <p className="mt-0.5 font-mono font-semibold text-navy">
                    {fmtNum(activeFeature.adjusted_or, 2)} ({fmtNum(activeFeature.adjusted_ci_low, 2)}–{fmtNum(activeFeature.adjusted_ci_high, 2)})
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200/80 p-2.5">
                  <p className="text-[10px] text-slate-400">Strongest Correlation Partner</p>
                  <p className="mt-0.5 font-medium text-navy">
                    {activeFeature.max_corr_partner} (<span className="font-mono">ρ = {activeFeature.max_corr_r}</span>)
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200/80 p-2.5">
                  <p className="text-[10px] text-slate-400">VIF & Bootstrap BIC Stability</p>
                  <p className="mt-0.5 font-mono font-semibold text-navy">
                    VIF {activeFeature.vif} • {activeFeature.bootstrap_bic_pct}%
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-semibold text-navy">9-Method Selection Breakdown ({activeFeature.votes}/9 votes)</p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(activeFeature.vote_breakdown).map(([method, voted]) => (
                    <Badge key={method} variant={voted ? "teal" : "neutral"}>
                      {voted ? "✓" : "·"} {method}
                    </Badge>
                  ))}
                </div>
              </div>

              {activeFeature.col === "prevalentStroke" && (
                <Callout tone="amber" title="Important Clinical Safeguard">
                  Although excluded from the 5-feature ML model due to sparse training cases (n=22, 37% stability), patients with prior stroke history carry a 50% CHD rate in this cohort and require immediate clinical assessment outside the score.
                </Callout>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Feature Count vs CV ROC-AUC & 15-vs-5 Controlled Comparison */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>In-Fold Feature Count (k) vs Cross-Validated ROC-AUC</CardTitle>
            <CardDescription>Subset selection repeated inside every CV fold to prevent selection bias</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={fsData.k_curve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="k" tick={{ fontSize: 11 }} label={{ value: "Number of features (k)", position: "insideBottom", offset: -2, fontSize: 11 }} />
                  <YAxis domain={[0.67, 0.75]} tick={{ fontSize: 11 }} tickFormatter={(v) => v.toFixed(2)} />
                  <RechartsTooltip
                    formatter={(val, name) => [Number(val).toFixed(4), name === "auc_mean" ? "CV ROC-AUC" : "CV PR-AUC"]}
                    labelFormatter={(k) => `Subset size k = ${k}`}
                    contentStyle={{ fontSize: "11px", borderRadius: "8px" }}
                  />
                  <Line type="monotone" dataKey="auc_mean" name="CV ROC-AUC" stroke="#0F766E" strokeWidth={2.5} dot={{ r: 3.5 }} animationDuration={450} />
                  {k5 && <ReferenceDot x={5} y={k5.auc_mean} r={7} fill="#D97706" stroke="#FFFFFF" strokeWidth={2} />}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Performance rises sharply from k=1 ({fsData.k_curve[0]?.auc_mean.toFixed(3)}) to k=5 (<strong>{k5?.auc_mean.toFixed(4)}</strong>), then plateaus completely up to k=15 ({fsData.k_curve[14]?.auc_mean.toFixed(4)}).
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>All 15 vs Optimized 5 Features (Controlled Models)</CardTitle>
            <CardDescription>Identical 5×5 CV splits with Nadeau-Bengio corrected paired t-test</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fsData.comparison_15_vs_5}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="Model" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0.68, 0.76]} tick={{ fontSize: 10 }} />
                  <RechartsTooltip formatter={(v) => Number(v).toFixed(4)} contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="15-feat CV AUC" fill="#94A3B8" radius={[4, 4, 0, 0]} animationDuration={350} />
                  <Bar dataKey="5-feat CV AUC" fill="#0F766E" radius={[4, 4, 0, 0]} animationDuration={350} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-1.5 pr-2">Model</th>
                    <th className="py-1.5 pr-2">15-Feat AUC</th>
                    <th className="py-1.5 pr-2">5-Feat AUC</th>
                    <th className="py-1.5 pr-2">Δ (5 - 15)</th>
                    <th className="py-1.5">Corrected p</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {fsData.comparison_15_vs_5.map((r) => (
                    <tr key={r.Model}>
                      <td className="py-1.5 pr-2 font-sans font-medium text-navy">{r.Model}</td>
                      <td className="py-1.5 pr-2">{r["15-feat CV AUC"].toFixed(4)}</td>
                      <td className="py-1.5 pr-2 font-semibold text-teal-800">{r["5-feat CV AUC"].toFixed(4)}</td>
                      <td className="py-1.5 pr-2">{r["AUC diff (5 - 15)"] >= 0 ? "+" : ""}{r["AUC diff (5 - 15)"].toFixed(4)}</td>
                      <td className="py-1.5">{r["p (corrected)"].toFixed(3)} (NS)</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Explicit Viva Q&A Summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          ["Why not use all 15 features?", "10 features add collinear redundancy (BP group r=0.70–0.78, smoking group r=0.93) and require extra lab tests without improving CV ROC-AUC (p > 0.41 across all 3 models)."],
          ["Why these 5 features?", "Age, Systolic BP, Male Sex, Cigarettes/day, and Glucose maximize BIC across 32,767 subsets, achieve 84%–100% bootstrap stability, and win 7–9/9 selection votes."],
          ["Why were the 10 excluded?", "Redundant twins (diaBP, prevalentHyp, currentSmoker, diabetes) are absorbed; BMI/education/heartRate have no independent adjusted effect (p > 0.54); stroke is too sparse (n=22)."],
          ["Are excluded features unimportant?", "No. High BMI, diabetes, hypertension, and prior stroke remain clinically critical. Statistical exclusion reflects predictive redundancy or sample sparsity, not medical irrelevance."],
        ].map(([q, a]) => (
          <Card key={q}>
            <CardContent className="pt-4">
              <p className="text-xs font-semibold text-navy">{q}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{a}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

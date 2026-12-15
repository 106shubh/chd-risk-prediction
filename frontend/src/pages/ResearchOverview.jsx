import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Database, Filter, BarChart3, Sparkles, TrendingUp, GitBranch } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";
import { api } from "@/lib/api";
import {
  AnimatedCounter,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  PageLoading,
} from "@/components/ui/Primitives";

const OBJECTIVE_ICONS = [Filter, TrendingUp, BarChart3, Sparkles];
const OBJECTIVE_LINKS = ["/feature-selection", "/statistics", "/models", "/explainability"];
const OBJECTIVE_ACCENTS = [
  "border-t-teal-600",
  "border-t-navy",
  "border-t-sky-600",
  "border-t-amber-600",
];

const METHODOLOGY_STEPS = [
  { step: "01", title: "Stratified 80:20 Split", detail: "3,392 train / 848 untouched test before any preprocessing" },
  { step: "02", title: "Clinical Preprocessing", detail: "ClinicalImputer + StandardScaler; outliers & natural 15.2% rate kept" },
  { step: "03", title: "Statistical Analysis", detail: "FDR tests, Spearman/VIF, crude vs adjusted ORs (Obj 2)" },
  { step: "04", title: "Exhaustive Feature Selection", detail: "32,767 subsets (BIC), 9-method vote, 100x bootstrap → 5 features (Obj 1)" },
  { step: "05", title: "ML & SHAP Evaluation", detail: "Nested 5x5 CV + test evaluation + exact log-odds SHAP (Obj 3 & 4)" },
];

export default function ResearchOverview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([api.datasetSummary(), api.researchSummary(), api.modelsEvaluation()])
      .then(([ds, summary, evalData]) => {
        if (alive) setData({ ds, summary, evalData });
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
        Failed to load overview metrics: {error}
      </div>
    );
  }
  if (!data) return <PageLoading title="Loading research command center..." />;

  const { ds, summary, evalData } = data;
  const ov = ds.overview;
  const fm = evalData.final_model;

  const classPie = [
    { name: "No CHD (Negative)", value: ov.no_chd_cases, pct: ov.no_chd_rate_pct, color: "#CBD5E1" },
    { name: "10-Year CHD (Positive)", value: ov.chd_cases, pct: ov.chd_rate_pct, color: "#0F766E" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        objective="Research Command Center • Academic Session 2024–28"
        title="Heart Disease Prediction — Cardiovascular Risk Research Platform"
        description="Leakage-free statistical risk factor discovery, exhaustive 32,767-subset optimization, calibrated machine learning classification, and exact SHAP explainability on the Framingham Heart Study cohort."
        right={
          <Link
            to="/predict"
            className="inline-flex items-center gap-2 rounded-lg bg-navy px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-700"
          >
            Open Live Risk Calculator <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="pt-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Cohort Records</p>
            <p className="mt-1.5 text-2xl font-semibold text-navy">
              <AnimatedCounter value={ov.total_records} decimals={0} />
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {ov.train_rows.toLocaleString()} train / {ov.test_rows.toLocaleString()} test • {ov.duplicate_records} duplicates
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Feature Reduction</p>
            <p className="mt-1.5 text-2xl font-semibold text-teal-800">
              <AnimatedCounter value={ov.feature_reduction_pct} decimals={2} suffix="%" />
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {ov.original_features} original → {ov.selected_features_count} optimal predictors
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Selected Classifier</p>
            <p className="mt-1.5 text-lg font-semibold text-navy leading-snug">{fm.model}</p>
            <p className="mt-1 text-xs text-slate-500">
              L2 penalty C = {fm.C} • Threshold {(fm.threshold * 100).toFixed(1)}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Verified CV ROC-AUC</p>
            <p className="mt-1.5 text-2xl font-semibold text-navy">
              <AnimatedCounter value={fm.cv_metrics["ROC-AUC"]} decimals={4} />
            </p>
            <p className="mt-1 text-xs text-slate-500">
              5×5 Repeated Stratified CV (train)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Verified Test ROC-AUC</p>
            <p className="mt-1.5 text-2xl font-semibold text-teal-800">
              <AnimatedCounter value={fm.test_metrics["ROC-AUC"]} decimals={4} />
            </p>
            <p className="mt-1 text-xs text-slate-500">
              95% CI {fm.test_metrics_ci_low["ROC-AUC"].toFixed(3)}–{fm.test_metrics_ci_high["ROC-AUC"].toFixed(3)} (n={fm.n_test})
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Dataset Class Distribution + Methodology Flowchart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Framingham Outcome Distribution</CardTitle>
                <CardDescription>Target: TenYearCHD (10-year Coronary Heart Disease)</CardDescription>
              </div>
              <Badge variant="neutral">
                <Database className="h-3 w-3" /> {ov.total_records.toLocaleString()} rows
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={classPie}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={2}
                      animationDuration={450}
                    >
                      {classPie.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val, name, p) => [`${val.toLocaleString()} (${p.payload.pct}%)`, name]}
                      contentStyle={{ fontSize: "12px", borderRadius: "8px", borderColor: "#E2E8F0" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-3 text-xs">
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-medium text-navy">
                      <span className="h-2.5 w-2.5 rounded-full bg-teal" /> CHD Positive
                    </span>
                    <span className="font-mono font-semibold text-navy">{ov.chd_cases} ({ov.chd_rate_pct}%)</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="flex items-center gap-2 font-medium text-slate-600">
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> No CHD
                    </span>
                    <span className="font-mono font-semibold text-slate-700">{ov.no_chd_cases.toLocaleString()} ({ov.no_chd_rate_pct}%)</span>
                  </div>
                </div>

                <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 text-[11px] text-amber-950">
                  <strong>Missing Data Distinction:</strong> {ov.rows_with_missing} records ({ov.rows_with_missing_pct}%) have ≥1 missing value — distinct from the {ov.chd_rate_pct}% CHD outcome rate.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Leakage-Free Research Methodology</CardTitle>
                <CardDescription>End-to-end experimental flow from raw cohort to explainable deployment</CardDescription>
              </div>
              <Badge variant="teal">
                <GitBranch className="h-3 w-3" /> SEED = 42
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
              {METHODOLOGY_STEPS.map((st) => (
                <div
                  key={st.step}
                  className="flex flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/60 p-3"
                >
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-teal-800">{st.step}</span>
                    <p className="mt-1 text-xs font-semibold text-navy leading-snug">{st.title}</p>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{st.detail}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <span className="text-[11px] font-medium text-slate-500">Validated 5-Feature Core:</span>
              {fm.features.map((f) => (
                <Badge key={f} variant="teal">
                  <CheckCircle2 className="h-3 w-3" /> {fm.feature_labels[f]} ({f})
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Four Mandatory Research Objective Cards */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-navy">Mandatory Research Objectives</h2>
          <span className="text-xs text-slate-500">Click any objective to inspect its experimental evidence</span>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {summary.objectives_matrix.map((obj, idx) => {
            const Icon = OBJECTIVE_ICONS[idx] || Sparkles;
            const link = OBJECTIVE_LINKS[idx] || "/";
            return (
              <Card
                key={obj.objective}
                className={`border-t-2 ${OBJECTIVE_ACCENTS[idx]} transition-shadow duration-200 hover:shadow-elevated`}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-navy">
                        <Icon className="h-4 w-4 text-teal" />
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                          Objective {idx + 1}
                        </span>
                        <CardTitle className="text-sm">{obj.objective.replace(/^Objective \d+:\s*/, "")}</CardTitle>
                      </div>
                    </div>
                    <Link
                      to={link}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-navy hover:bg-slate-50"
                    >
                      Explore <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700">Methodology: </span>
                    <span className="text-slate-600">{obj.methodology}</span>
                  </div>
                  <div className="rounded-md bg-slate-50 px-3 py-2 font-mono text-[11px] text-navy">
                    {obj.evidence}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    <strong className="text-navy">Verified Finding: </strong>
                    {obj.finding}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

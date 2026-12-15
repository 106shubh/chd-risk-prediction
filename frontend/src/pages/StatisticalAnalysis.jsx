import React, { useEffect, useMemo, useState } from "react";
import { Info } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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

const SELECTED_COLS = new Set(["male", "age", "cigsPerDay", "sysBP", "glucose"]);

export default function StatisticalAnalysis() {
  const [stats, setStats] = useState(null);
  const [orMode, setOrMode] = useState("adjusted");
  const [featureScope, setFeatureScope] = useState("all");
  const [sigFilter, setSigFilter] = useState("all");
  const [activeCol, setActiveCol] = useState("age");
  const [doseCol, setDoseCol] = useState("age");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api
      .statistics()
      .then((d) => alive && setStats(d))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  const filteredOrs = useMemo(() => {
    if (!stats) return [];
    return stats.odds_ratios
      .filter((r) => {
        if (featureScope === "selected" && !SELECTED_COLS.has(r.col)) return false;
        const pVal = orMode === "adjusted" ? r["p (adjusted)"] : r["p (crude)"];
        if (sigFilter === "significant" && pVal >= 0.05) return false;
        if (sigFilter === "nonsignificant" && pVal < 0.05) return false;
        return true;
      })
      .sort((a, b) =>
        (orMode === "adjusted" ? a["Adjusted OR"] : a["Crude OR"]) -
        (orMode === "adjusted" ? b["Adjusted OR"] : b["Crude OR"])
      );
  }, [stats, featureScope, sigFilter, orMode]);

  const activeRow = useMemo(() => {
    if (!stats) return null;
    return stats.odds_ratios.find((r) => r.col === activeCol) || stats.odds_ratios[0];
  }, [stats, activeCol]);

  if (error) return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">{error}</div>;
  if (!stats) return <PageLoading title="Loading multivariable statistical analysis..." />;

  const forestY = filteredOrs.map((r) => r.Factor);
  const forestOr = filteredOrs.map((r) => (orMode === "adjusted" ? r["Adjusted OR"] : r["Crude OR"]));
  const forestErrPlus = filteredOrs.map((r) =>
    orMode === "adjusted" ? r["95% CI high"] - r["Adjusted OR"] : r["Crude CI high"] - r["Crude OR"]
  );
  const forestErrMinus = filteredOrs.map((r) =>
    orMode === "adjusted" ? r["Adjusted OR"] - r["95% CI low"] : r["Crude OR"] - r["Crude CI low"]
  );

  const doseSeries = stats.dose_response[doseCol] || [];

  return (
    <div className="space-y-6">
      <PageHeader
        objective="Research Objective 2 — Statistical Relationships"
        title="Statistical Risk Factor Analysis"
        description="Unadjusted vs multivariable-adjusted odds ratios (training cohort, n = 3,392), 95% confidence intervals, confounding diagnostics, dose-response curves, and multicollinearity analysis."
      />

      {/* Forest Plot + Selected Feature Interpretation */}
      <Card>
        <CardHeader className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <CardTitle>Interactive Odds Ratio Forest Plot (Reference Line OR = 1.0)</CardTitle>
            <CardDescription>
              Standardized units (per 1 SD for continuous/ordinal, Yes vs No for binary). Click any factor below to inspect statistical interpretation.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs
              value={orMode}
              onChange={setOrMode}
              options={[
                { value: "adjusted", label: "Adjusted (All 15)" },
                { value: "crude", label: "Unadjusted (Crude)" },
              ]}
            />
            <SegmentedTabs
              value={featureScope}
              onChange={setFeatureScope}
              options={[
                { value: "all", label: "All 15" },
                { value: "selected", label: "Selected 5" },
              ]}
            />
            <SegmentedTabs
              value={sigFilter}
              onChange={setSigFilter}
              options={[
                { value: "all", label: "All" },
                { value: "significant", label: "p < 0.05" },
                { value: "nonsignificant", label: "p ≥ 0.05" },
              ]}
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <PlotlyChart
                style={{ height: Math.max(260, filteredOrs.length * 29 + 60) }}
                data={[
                  {
                    type: "scatter",
                    mode: "markers",
                    x: forestOr,
                    y: forestY,
                    error_x: {
                      type: "data",
                      symmetric: false,
                      array: forestErrPlus,
                      arrayminus: forestErrMinus,
                      color: "#0F766E",
                      thickness: 2,
                      width: 4,
                    },
                    marker: {
                      size: 9,
                      color: filteredOrs.map((r) => {
                        const p = orMode === "adjusted" ? r["p (adjusted)"] : r["p (crude)"];
                        return p < 0.05 ? "#0F766E" : "#94A3B8";
                      }),
                    },
                    hovertemplate: "%{y}<br>OR: %{x:.3f}<extra></extra>",
                  },
                ]}
                layout={{
                  margin: { t: 10, r: 24, b: 44, l: 140 },
                  xaxis: {
                    type: "log",
                    title: "Odds Ratio for 10-Year CHD (log scale)",
                    tickvals: [0.5, 0.75, 1, 1.5, 2, 3, 5, 8],
                    ticktext: ["0.5", "0.75", "1.0", "1.5", "2.0", "3.0", "5.0", "8.0"],
                  },
                  shapes: [
                    {
                      type: "line",
                      x0: 1,
                      x1: 1,
                      y0: -0.5,
                      y1: Math.max(0.5, forestY.length - 0.5),
                      line: { color: "#B91C1C", width: 1.5, dash: "dash" },
                    },
                  ],
                }}
              />
            </div>

            {/* Detail Inspector */}
            {activeRow && (
              <div className="lg:col-span-4 space-y-3">
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-navy">Select Factor to Inspect</p>
                  <select
                    value={activeCol}
                    onChange={(e) => setActiveCol(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-navy focus:border-teal focus:outline-none"
                  >
                    {stats.odds_ratios.map((r) => (
                      <option key={r.col} value={r.col}>
                        {r.Factor} ({r.col})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-navy">{activeRow.Factor}</span>
                    <Badge variant={activeRow["p (adjusted)"] < 0.05 ? "teal" : "neutral"}>
                      {activeRow["p (adjusted)"] < 0.05 ? "Independent Association" : "Attenuated / NS"}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <div className="rounded border border-slate-200 bg-white p-2">
                      <p className="font-sans text-[10px] text-slate-400">Crude OR</p>
                      <p className="font-semibold text-navy">{activeRow["Crude OR"].toFixed(3)}</p>
                      <p className="text-[10px] text-slate-500">p = {fmtPValue(activeRow["p (crude)"])}</p>
                    </div>
                    <div className="rounded border border-slate-200 bg-white p-2">
                      <p className="font-sans text-[10px] text-slate-400">Adjusted OR</p>
                      <p className="font-semibold text-teal-800">{activeRow["Adjusted OR"].toFixed(3)}</p>
                      <p className="text-[10px] text-slate-500">p = {fmtPValue(activeRow["p (adjusted)"])}</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    <strong>Unit:</strong> {activeRow["Unit of change"]} • <strong>95% CI:</strong>{" "}
                    <span className="font-mono">{activeRow["95% CI low"].toFixed(2)}–{activeRow["95% CI high"].toFixed(2)}</span> •{" "}
                    <strong>VIF:</strong> <span className="font-mono">{activeRow.VIF.toFixed(2)}</span>
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-700">
                    {activeRow["Adjusted OR"] > 1.05 && activeRow["p (adjusted)"] < 0.05
                      ? `Each ${activeRow["Unit of change"].toLowerCase()} increase in ${activeRow.Factor} is independently associated with ${((activeRow["Adjusted OR"] - 1) * 100).toFixed(0)}% higher 10-year CHD odds after controlling for all other 14 factors.`
                      : `Once correlated risk factors (such as age, systolic BP, and glucose) are included simultaneously, ${activeRow.Factor} shows no independent association (p = ${fmtPValue(activeRow["p (adjusted)"])}).`}
                  </p>
                </div>

                {/* Everyday Clinical Units */}
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="mb-2 text-xs font-semibold text-navy">Adjusted Odds Ratios in Everyday Units</p>
                  <div className="space-y-1.5 text-[11px]">
                    {stats.everyday_units.map((u) => (
                      <div key={u.Change} className="flex items-center justify-between border-b border-slate-100 pb-1 last:border-0">
                        <span className="text-slate-700">{u.Change}</span>
                        <span className="font-mono font-semibold text-navy">
                          OR {u.OR.toFixed(2)} <span className="text-[10px] text-slate-400">({u["95% CI low"].toFixed(2)}–{u["95% CI high"].toFixed(2)})</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Smoking Paradox + Dose-Response */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>The Smoking Paradox (Negative Confounding by Age)</CardTitle>
            <CardDescription>
              Smokers average {stats.smoking_paradox.smoker_mean_age} yrs vs {stats.smoking_paradox.nonsmoker_mean_age} yrs for non-smokers, hiding smoking risk in crude totals
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.smoking_paradox.by_age_group}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="age_group" tick={{ fontSize: 11 }} />
                  <YAxis unit="%" tick={{ fontSize: 11 }} />
                  <RechartsTooltip formatter={(v) => `${v}%`} contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="non_smoker_pct" name="Non-Smoker CHD %" fill="#94A3B8" radius={[4, 4, 0, 0]} animationDuration={350} />
                  <Bar dataKey="smoker_pct" name="Smoker CHD %" fill="#B45309" radius={[4, 4, 0, 0]} animationDuration={350} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <Callout tone="info">
              Within <strong>every single age bracket</strong>, smokers experience higher 10-year CHD incidence. Adjusting for age shifts Cigarettes/day OR from 1.14 (crude) up to <strong>1.31</strong> (adjusted, p = 0.0006).
            </Callout>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Dose-Response Risk Climb</CardTitle>
              <CardDescription>Observed 10-year CHD rate across quintiles / clinical tiers</CardDescription>
            </div>
            <select
              value={doseCol}
              onChange={(e) => setDoseCol(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-navy focus:border-teal focus:outline-none"
            >
              {["age", "sysBP", "cigsPerDay", "glucose", "totChol", "BMI"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={doseSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="bin" tick={{ fontSize: 11 }} />
                  <YAxis unit="%" tick={{ fontSize: 11 }} />
                  <RechartsTooltip
                    formatter={(v, _, p) => [`${Number(v).toFixed(1)}% (95% CI ${p.payload.ci_low.toFixed(1)}–${p.payload.ci_high.toFixed(1)}%, n=${p.payload.n})`, "CHD Rate"]}
                    contentStyle={{ fontSize: "11px", borderRadius: "8px" }}
                  />
                  <Line type="monotone" dataKey="rate_pct" stroke="#0F766E" strokeWidth={2.5} dot={{ r: 4 }} animationDuration={400} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <Callout tone="amber" title="Association ≠ Causation">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Framingham is an observational cohort. Elevated adjusted odds ratios indicate statistical association with 10-year CHD incidence, not proof that modifying a single variable causes a proportional risk reduction.
                </span>
              </div>
            </Callout>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

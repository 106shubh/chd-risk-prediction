import React, { useEffect, useMemo, useState } from "react";
import { Info } from "lucide-react";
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

export default function ExplainableAI() {
  const [xai, setXai] = useState(null);
  const [tab, setTab] = useState("global");
  const [depFeature, setDepFeature] = useState("age");
  const [pdpFeature, setPdpFeature] = useState("age");
  const [caseIdx, setCaseIdx] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api
      .explainabilityGlobal()
      .then((d) => alive && setXai(d))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  const beeswarmTraces = useMemo(() => {
    if (!xai) return [];
    const order = [...xai.global_importance].reverse().map((g) => g.col);
    const labelMap = Object.fromEntries(xai.global_importance.map((g) => [g.col, g.Factor]));

    return order.map((col, rowIdx) => {
      const pts = xai.beeswarm_points.filter((p) => p.feature === col);
      // Deterministic jitter based on index so plot never jumps
      const yVals = pts.map((_, i) => rowIdx + (((i * 37) % 100) / 100 - 0.5) * 0.42);
      return {
        type: "scattergl",
        mode: "markers",
        name: labelMap[col],
        x: pts.map((p) => p.shap),
        y: yVals,
        text: pts.map(
          (p) =>
            `${p.label}: ${p.value}<br>SHAP: ${p.shap >= 0 ? "+" : ""}${p.shap.toFixed(3)} log-odds<br>Pred risk: ${(p.pred_risk * 100).toFixed(1)}%`
        ),
        hovertemplate: "%{text}<extra></extra>",
        marker: {
          size: 5,
          opacity: 0.78,
          color: pts.map((p) => p.norm),
          colorscale: [
            [0, "#2563EB"],
            [0.5, "#94A3B8"],
            [1, "#DC2626"],
          ],
          cmin: 0,
          cmax: 1,
          showscale: rowIdx === order.length - 1,
          colorbar: rowIdx === order.length - 1 ? { title: "Feature<br>Value", tickvals: [0, 1], ticktext: ["Low", "High"], thickness: 12 } : undefined,
        },
      };
    });
  }, [xai]);

  const depPoints = useMemo(() => {
    if (!xai) return [];
    return xai.beeswarm_points.filter((p) => p.feature === depFeature);
  }, [xai, depFeature]);

  if (error) return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">{error}</div>;
  if (!xai) return <PageLoading title="Loading exact SHAP explanations (848 test patients)..." />;

  const rep = xai.representative_patients[caseIdx] || xai.representative_patients[0];
  const repSorted = [...rep.contributions].sort((a, b) => Math.abs(b.shap_log_odds) - Math.abs(a.shap_log_odds));
  const repMin = Math.min(0, ...repSorted.map((c) => c.shap_log_odds));
  const repMax = Math.max(0, ...repSorted.map((c) => c.shap_log_odds));
  const repSpan = Math.max(0.2, repMax - repMin);
  const orderLabels = [...xai.global_importance].reverse().map((g) => g.Factor);
  const pdpObj = xai.pdp_curves[pdpFeature];

  return (
    <div className="space-y-6">
      <PageHeader
        objective="Research Objective 4 — Explainable AI (SHAP)"
        title="Explainable AI Studio"
        description="Exact, deterministic SHAP attributions computed from the trained Logistic Regression pipeline in log-odds space across all 848 hold-out test patients."
        right={
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: "global", label: "Global SHAP & Beeswarm" },
              { value: "dependence", label: "Dependence & PDP" },
              { value: "individual", label: "Individual Waterfalls" },
            ]}
          />
        }
      />

      <Callout tone="info" title="Explanation Scale & Causal Caution">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal" />
          <span>
            All SHAP values are expressed in <strong>log-odds space</strong> relative to the cohort reference base log-odds ({xai.base_log_odds.toFixed(3)}, equivalent to{" "}
            <strong>{(xai.base_probability * 100).toFixed(1)}%</strong> average baseline risk). Positive SHAP pushes risk upward; negative SHAP lowers it. SHAP quantifies model contribution, <strong>not causal medical effect</strong>.
          </span>
        </div>
      </Callout>

      {tab === "global" && (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Global Importance Bar */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Global Feature Importance (mean |SHAP|)</CardTitle>
                <CardDescription>Average absolute contribution in log-odds across 848 test patients</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={xai.global_importance} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis type="number" tick={{ fontSize: 10 }} />
                      <YAxis dataKey="Factor" type="category" width={115} tick={{ fontSize: 11 }} />
                      <RechartsTooltip
                        formatter={(v, _, p) => [`${Number(v).toFixed(3)} log-odds (${p.payload["SHAP share (%)"].toFixed(1)}%)`, "mean |SHAP|"]}
                        contentStyle={{ fontSize: "11px", borderRadius: "8px" }}
                      />
                      <Bar dataKey="mean |SHAP| (log-odds)" fill="#0F766E" radius={[0, 4, 4, 0]} animationDuration={350} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Interactive Beeswarm */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>SHAP Beeswarm Plot (All 848 Test Patients)</CardTitle>
                <CardDescription>Hover over any dot to inspect patient feature value, SHAP log-odds contribution, and predicted risk</CardDescription>
              </CardHeader>
              <CardContent>
                <PlotlyChart
                  style={{ height: 270 }}
                  data={beeswarmTraces}
                  layout={{
                    margin: { t: 8, r: 50, b: 42, l: 120 },
                    showlegend: false,
                    xaxis: { title: "SHAP value (log-odds): ← lowers risk | raises risk →", zeroline: true, zerolinecolor: "#64748B" },
                    yaxis: { tickvals: [0, 1, 2, 3, 4], ticktext: orderLabels },
                  }}
                />
              </CardContent>
            </Card>
          </div>

          {/* Statistical Findings vs SHAP vs Random Forest Comparison */}
          <Card>
            <CardHeader>
              <CardTitle>Convergence: Multivariable Statistics vs Logistic SHAP vs Random Forest SHAP</CardTitle>
              <CardDescription>Cross-checking model explanations against Notebook 2 odds ratios and a non-linear Random Forest</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Risk Factor</th>
                      <th className="py-2 pr-3">mean |SHAP|</th>
                      <th className="py-2 pr-3">LR SHAP Share</th>
                      <th className="py-2 pr-3">RF SHAP Share</th>
                      <th className="py-2 pr-3">LR–RF Spearman</th>
                      <th className="py-2 pr-3">Perm. AUC Loss</th>
                      <th className="py-2 pr-3">Final Model OR</th>
                      <th className="py-2">15-Var Adj OR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {xai.global_importance.map((row) => (
                      <tr key={row.col}>
                        <td className="py-2 pr-3 font-sans font-semibold text-navy">{row.Factor}</td>
                        <td className="py-2 pr-3">{row["mean |SHAP| (log-odds)"].toFixed(3)}</td>
                        <td className="py-2 pr-3 text-teal-800 font-semibold">{row["SHAP share (%)"].toFixed(1)}%</td>
                        <td className="py-2 pr-3">{row["RF SHAP share (%)"].toFixed(1)}%</td>
                        <td className="py-2 pr-3">{row["LR-RF Spearman"].toFixed(2)}</td>
                        <td className="py-2 pr-3">{row["Permutation AUC loss"].toFixed(3)}</td>
                        <td className="py-2 pr-3">{row["Final Model OR (1 SD / male)"].toFixed(2)}</td>
                        <td className="py-2">{row["15-var Adjusted OR"].toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-600">
                Both Logistic Regression SHAP and Random Forest SHAP rank <strong>Age</strong> first and <strong>Systolic BP</strong> second, with 0.86–0.96 per-patient Spearman agreement on four features. Glucose has lower per-patient agreement (0.18) because the forest mainly responds to elevated diabetic glucose rather than minor fluctuations in the normal range.
              </p>
            </CardContent>
          </Card>
        </>
      )}

      {tab === "dependence" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>SHAP Dependence Scatter (Log-Odds)</CardTitle>
                <CardDescription>Exact SHAP contribution vs feature value across 848 test patients</CardDescription>
              </div>
              <select
                value={depFeature}
                onChange={(e) => setDepFeature(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-navy focus:border-teal focus:outline-none"
              >
                {xai.global_importance.map((g) => (
                  <option key={g.col} value={g.col}>{g.Factor}</option>
                ))}
              </select>
            </CardHeader>
            <CardContent>
              <PlotlyChart
                style={{ height: 310 }}
                data={[
                  {
                    type: "scattergl",
                    mode: "markers",
                    x: depPoints.map((p) => p.value),
                    y: depPoints.map((p) => p.shap),
                    text: depPoints.map((p) => `Value: ${p.value}<br>SHAP: ${p.shap >= 0 ? "+" : ""}${p.shap.toFixed(3)}<br>Pred: ${(p.pred_risk * 100).toFixed(1)}%`),
                    hovertemplate: "%{text}<extra></extra>",
                    marker: {
                      size: 6,
                      color: depPoints.map((p) => (p.actual_chd === 1 ? "#B91C1C" : "#0F766E")),
                      opacity: 0.7,
                    },
                  },
                ]}
                layout={{
                  margin: { t: 10, r: 16, b: 44, l: 54 },
                  xaxis: { title: depPoints[0]?.label || depFeature },
                  yaxis: { title: "SHAP value (log-odds)", zeroline: true, zerolinecolor: "#94A3B8" },
                }}
              />
              <p className="mt-2 text-[11px] text-slate-500">
                Teal dots = No CHD outcome • Red dots = Observed CHD outcome in test cohort.
              </p>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Partial Dependence by Biological Sex</CardTitle>
                <CardDescription>Average predicted 10-year CHD probability across cohort population</CardDescription>
              </div>
              <select
                value={pdpFeature}
                onChange={(e) => setPdpFeature(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-navy focus:border-teal focus:outline-none"
              >
                {Object.keys(xai.pdp_curves).map((c) => (
                  <option key={c} value={c}>{xai.pdp_curves[c].label}</option>
                ))}
              </select>
            </CardHeader>
            <CardContent>
              <div className="h-[310px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={pdpObj.points}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="x" tick={{ fontSize: 10 }} label={{ value: `${pdpObj.label} (${pdpObj.unit})`, position: "insideBottom", offset: -2, fontSize: 11 }} />
                    <YAxis unit="%" tick={{ fontSize: 10 }} domain={[0, "auto"]} />
                    <RechartsTooltip formatter={(v) => `${v}%`} contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <ReferenceLine y={16.67} stroke="#D97706" strokeDasharray="4 4" label={{ value: "Threshold 16.7%", position: "right", fontSize: 10, fill: "#B45309" }} />
                    <Line type="monotone" dataKey="men_pct" name="Men (male=1)" stroke="#0F766E" strokeWidth={2.5} dot={false} animationDuration={350} />
                    <Line type="monotone" dataKey="women_pct" name="Women (male=0)" stroke="#64748B" strokeWidth={2.5} dot={false} animationDuration={350} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "individual" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>Representative Test Patients</CardTitle>
              <CardDescription>Median predicted case from each confusion matrix outcome group</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {xai.representative_patients.map((p, idx) => (
                <button
                  key={p.case}
                  type="button"
                  onClick={() => setCaseIdx(idx)}
                  className={`w-full rounded-lg border p-3 text-left text-xs transition-colors ${
                    idx === caseIdx ? "border-teal-300 bg-teal-50/70" : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold text-navy">
                    <span>{p.case}</span>
                    <Badge variant={p.predicted_risk >= 0.1667 ? "red" : "teal"}>
                      {(p.predicted_risk * 100).toFixed(1)}%
                    </Badge>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    {p.inputs.male === 1 ? "Male" : "Female"}, Age {p.inputs.age}, {p.inputs.cigsPerDay} cigs/d, BP {p.inputs.sysBP}, Gluc {p.inputs.glucose}
                  </p>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>SHAP Waterfall Decomposition — {rep.case}</CardTitle>
                  <CardDescription>
                    Base log-odds {rep.base_log_odds.toFixed(3)} + sum(SHAP) = {rep.total_log_odds.toFixed(3)} → Predicted risk{" "}
                    <strong>{(rep.predicted_risk * 100).toFixed(1)}%</strong>
                  </CardDescription>
                </div>
                <Badge variant={rep.actual_chd === 1 ? "red" : "neutral"}>
                  Actual Outcome: {rep.actual_chd === 1 ? "CHD Event" : "No CHD"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <PlotlyChart
                style={{ height: 290 }}
                data={[
                  {
                    type: "bar",
                    orientation: "h",
                    y: [...repSorted].reverse().map((c) => `${c.label} = ${c.feature === "male" ? (c.value === 1 ? "Male" : "Female") : c.value}`),
                    x: [...repSorted].reverse().map((c) => c.shap_log_odds),
                    marker: {
                      color: [...repSorted].reverse().map((c) => (c.shap_log_odds >= 0 ? "#B91C1C" : "#0F766E")),
                    },
                    text: [...repSorted].reverse().map((c) => `${c.shap_log_odds >= 0 ? "+" : ""}${c.shap_log_odds.toFixed(3)}`),
                    textposition: "outside",
                    hovertemplate: "%{y}<br>SHAP: %{x:+.4f} log-odds<extra></extra>",
                  },
                ]}
                layout={{
                  margin: { t: 10, r: 72, b: 42, l: 170 },
                  xaxis: {
                    title: "SHAP Contribution (log-odds): Negative lowers risk | Positive raises risk",
                    zeroline: true,
                    zerolinecolor: "#0F1E36",
                    range: [repMin - repSpan * 0.25, repMax + repSpan * 0.25],
                    automargin: true,
                  },
                  yaxis: { automargin: true },
                }}
              />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

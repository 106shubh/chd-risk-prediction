import React, { useEffect, useState } from "react";
import { AlertTriangle, RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import PlotlyChart from "@/components/charts/PlotlyChart";
import {
  AnimatedCounter,
  Badge,
  Button,
  Callout,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  SegmentedTabs,
} from "@/components/ui/Primitives";

const DEFAULT_INPUT = {
  male: 1,
  age: 52,
  cigsPerDay: 10,
  sysBP: 138,
  glucose: 88,
  previous_stroke: false,
};

const VALIDATION_RULES = {
  age: { min: 30, max: 85, label: "Age (years)" },
  cigsPerDay: { min: 0, max: 80, label: "Cigarettes per day" },
  sysBP: { min: 70, max: 300, label: "Systolic BP (mmHg)" },
  glucose: { min: 35, max: 450, label: "Glucose (mg/dL)" },
};

export default function RiskPrediction() {
  const [form, setForm] = useState(DEFAULT_INPUT);
  const [profiles, setProfiles] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  // What-If simulation state
  const [simInputs, setSimInputs] = useState({
    cigsPerDay: 0,
    sysBP: 120,
    glucose: 85,
  });
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  useEffect(() => {
    api
      .explainabilityGlobal()
      .then((d) => setProfiles(d.example_profiles || []))
      .catch(() => {});
    runPrediction(DEFAULT_INPUT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validate = (vals) => {
    const errs = {};
    for (const [k, rule] of Object.entries(VALIDATION_RULES)) {
      const n = Number(vals[k]);
      if (vals[k] === "" || Number.isNaN(n)) {
        errs[k] = `${rule.label} is required.`;
      } else if (n < rule.min || n > rule.max) {
        errs[k] = `Must be between ${rule.min} and ${rule.max}.`;
      }
    }
    return errs;
  };

  const runPrediction = async (payload) => {
    const errs = validate(payload);
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    setApiError("");
    try {
      const clean = {
        male: Number(payload.male),
        age: Number(payload.age),
        cigsPerDay: Number(payload.cigsPerDay),
        sysBP: Number(payload.sysBP),
        glucose: Number(payload.glucose),
        previous_stroke: Boolean(payload.previous_stroke),
      };
      const res = await api.predict(clean);
      setResult(res);
      setSimInputs({
        cigsPerDay: Math.min(clean.cigsPerDay, 0),
        sysBP: Math.min(clean.sysBP, 120),
        glucose: Math.min(clean.glucose, 85),
      });
      setSimResult(null);
    } catch (err) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runSimulation = async (customMod = simInputs) => {
    const errs = validate(form);
    if (Object.keys(errs).length > 0) return;
    setSimLoading(true);
    setApiError("");
    try {
      const orig = {
        male: Number(form.male),
        age: Number(form.age),
        cigsPerDay: Number(form.cigsPerDay),
        sysBP: Number(form.sysBP),
        glucose: Number(form.glucose),
        previous_stroke: Boolean(form.previous_stroke),
      };
      const mod = {
        ...orig,
        cigsPerDay: Number(customMod.cigsPerDay),
        sysBP: Number(customMod.sysBP),
        glucose: Number(customMod.glucose),
      };
      const res = await api.simulate(orig, mod);
      setSimResult(res);
    } catch (err) {
      setApiError(err.message);
    } finally {
      setSimLoading(false);
    }
  };

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const applyProfile = (prof) => {
    const next = { ...prof.inputs, previous_stroke: false };
    setForm(next);
    runPrediction(next);
  };

  const handleReset = () => {
    setForm(DEFAULT_INPUT);
    setFieldErrors({});
    runPrediction(DEFAULT_INPUT);
  };

  const sortedContrib = result ? [...result.contributions].reverse() : [];
  const shapMin = sortedContrib.length ? Math.min(0, ...sortedContrib.map((c) => c.shap_log_odds)) : -0.5;
  const shapMax = sortedContrib.length ? Math.max(0, ...sortedContrib.map((c) => c.shap_log_odds)) : 0.5;
  const shapSpan = Math.max(0.2, shapMax - shapMin);
  const gaugePct = result ? Math.min(100, Math.max(0, result.probability_pct)) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        objective="Live Inference & SHAP Explanation"
        title="10-Year CHD Risk Prediction"
        description="Real-time prediction powered by the saved Logistic Regression pipeline (final_chd_model.joblib) with deterministic SHAP log-odds decomposition and hypothetical What-If simulation."
      />

      {apiError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <strong>Validation / API Error:</strong> {apiError}
        </div>
      )}

      {/* Balanced Two-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Patient Risk Factor Inputs */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Patient Risk Factor Inputs</CardTitle>
                <CardDescription>Validated 5-feature clinical predictor set</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Research Example Profiles */}
            {profiles.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Research Example Profiles
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {profiles.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyProfile(p)}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-left text-[11px] transition-colors hover:border-teal-300 hover:bg-teal-50/50"
                    >
                      <p className="font-semibold text-navy">{p.name}</p>
                      <p className="truncate text-[10px] text-slate-500">{p.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Biological Sex */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-navy">Biological Sex (male)</label>
              <SegmentedTabs
                className="w-full grid grid-cols-2"
                value={Number(form.male)}
                onChange={(v) => updateField("male", v)}
                options={[
                  { value: 0, label: "Female (0)" },
                  { value: 1, label: "Male (1)" },
                ]}
              />
              <p className="mt-1 text-[11px] text-slate-500">Baseline biological sex recorded at clinical exam.</p>
            </div>

            {/* Age */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="age-input" className="text-xs font-semibold text-navy">Age (years)</label>
                <input
                  id="age-input"
                  type="number"
                  min={30}
                  max={85}
                  value={form.age}
                  onChange={(e) => updateField("age", e.target.value)}
                  className="h-8 w-20 rounded-md border border-slate-200 px-2 text-right font-mono text-xs focus:border-teal focus:outline-none"
                />
              </div>
              <input
                type="range"
                min={32}
                max={75}
                value={Number(form.age) || 32}
                onChange={(e) => updateField("age", Number(e.target.value))}
                className="w-full accent-teal"
              />
              {fieldErrors.age && <p className="mt-0.5 text-[11px] text-riskred">{fieldErrors.age}</p>}
              <p className="text-[11px] text-slate-500">Study cohort range: 32–70 years (strongest non-modifiable driver).</p>
            </div>

            {/* Cigarettes per day */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="cigs-input" className="text-xs font-semibold text-navy">Cigarettes per Day</label>
                <input
                  id="cigs-input"
                  type="number"
                  min={0}
                  max={80}
                  value={form.cigsPerDay}
                  onChange={(e) => updateField("cigsPerDay", e.target.value)}
                  className="h-8 w-20 rounded-md border border-slate-200 px-2 text-right font-mono text-xs focus:border-teal focus:outline-none"
                />
              </div>
              <input
                type="range"
                min={0}
                max={60}
                value={Number(form.cigsPerDay) || 0}
                onChange={(e) => updateField("cigsPerDay", Number(e.target.value))}
                className="w-full accent-teal"
              />
              {fieldErrors.cigsPerDay && <p className="mt-0.5 text-[11px] text-riskred">{fieldErrors.cigsPerDay}</p>}
              <p className="text-[11px] text-slate-500">Enter 0 for non-smokers. Captures smoking dose-response.</p>
            </div>

            {/* Systolic BP */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="sysbp-input" className="text-xs font-semibold text-navy">Systolic Blood Pressure (mmHg)</label>
                <div className="flex items-center gap-1">
                  <input
                    id="sysbp-input"
                    type="number"
                    min={70}
                    max={300}
                    step={0.5}
                    value={form.sysBP}
                    onChange={(e) => updateField("sysBP", e.target.value)}
                    className="h-8 w-20 rounded-md border border-slate-200 px-2 text-right font-mono text-xs focus:border-teal focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-500">mmHg</span>
                </div>
              </div>
              {fieldErrors.sysBP && <p className="mt-0.5 text-[11px] text-riskred">{fieldErrors.sysBP}</p>}
              <p className="text-[11px] text-slate-500">Normal &lt;120 mmHg; elevated ≥140 mmHg (study range 83.5–295).</p>
            </div>

            {/* Glucose */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="glucose-input" className="text-xs font-semibold text-navy">Blood Glucose (mg/dL)</label>
                <div className="flex items-center gap-1">
                  <input
                    id="glucose-input"
                    type="number"
                    min={35}
                    max={450}
                    value={form.glucose}
                    onChange={(e) => updateField("glucose", e.target.value)}
                    className="h-8 w-20 rounded-md border border-slate-200 px-2 text-right font-mono text-xs focus:border-teal focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-500">mg/dL</span>
                </div>
              </div>
              {fieldErrors.glucose && <p className="mt-0.5 text-[11px] text-riskred">{fieldErrors.glucose}</p>}
              <p className="text-[11px] text-slate-500">Typical fasting 70–99 mg/dL; study range 40–394 mg/dL.</p>
            </div>

            {/* Clinical Stroke Safety Flag */}
            <label className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.previous_stroke)}
                onChange={(e) => updateField("previous_stroke", e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-teal focus:ring-teal"
              />
              <div>
                <span className="font-semibold text-navy">Prior Stroke History (Clinical Safeguard)</span>
                <p className="text-[11px] text-slate-500">
                  Excluded from the 5-feature ML score due to sparse training cases (n=22); triggers mandatory medical review alert.
                </p>
              </div>
            </label>

            <Button
              variant="teal"
              size="lg"
              className="w-full"
              disabled={loading}
              onClick={() => runPrediction(form)}
            >
              {loading ? "Calculating via FastAPI Model..." : "Predict 10-Year CHD Risk"}
            </Button>
          </CardContent>
        </Card>

        {/* RIGHT COLUMN: Prediction Results + SHAP + What-If */}
        <div className="lg:col-span-7 space-y-5">
          {result && (
            <>
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>Predicted 10-Year CHD Risk Probability</CardTitle>
                      <CardDescription>
                        Calibrated Logistic Regression probability evaluated against validated threshold ({result.threshold_pct.toFixed(1)}%)
                      </CardDescription>
                    </div>
                    <Badge variant={result.classification === "High Risk" ? "red" : "teal"}>
                      {result.classification}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
                    <div className="sm:col-span-5 rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 text-center">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">10-Year CHD Risk</p>
                      <p
                        className={`mt-1 text-4xl font-bold tracking-tight ${
                          result.classification === "High Risk" ? "text-riskred" : "text-teal-800"
                        }`}
                      >
                        <AnimatedCounter value={result.probability_pct} decimals={1} suffix="%" />
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-slate-500">
                        Log-odds: {result.total_log_odds >= 0 ? "+" : ""}{result.total_log_odds.toFixed(3)}
                      </p>
                    </div>

                    <div className="sm:col-span-7 space-y-2.5 text-xs">
                      <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${gaugePct}%` }}
                          transition={{ duration: 0.45, ease: "easeOut" }}
                          className={`h-full rounded-full ${
                            result.classification === "High Risk" ? "bg-riskred" : "bg-teal"
                          }`}
                        />
                        {/* Threshold marker at 16.67% */}
                        <div
                          style={{ left: `${result.threshold_pct}%` }}
                          className="absolute top-0 bottom-0 w-0.5 bg-navy"
                          title={`Decision threshold: ${result.threshold_pct}%`}
                        />
                      </div>
                      <div className="flex justify-between font-mono text-[10px] text-slate-500">
                        <span>0%</span>
                        <span className="font-semibold text-navy">Threshold {result.threshold_pct.toFixed(1)}%</span>
                        <span>50%</span>
                        <span>100%</span>
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        <strong>Threshold Explanation:</strong> A cutoff of <strong>{result.threshold_pct.toFixed(1)}%</strong> reflects the research assumption that missing a future CHD event is 5× costlier than a false alarm (cost ratio 1 / (1 + 5)).
                      </p>
                    </div>
                  </div>

                  {result.stroke_alert && (
                    <Callout tone="red" title="Prior Stroke Clinical Alert">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{result.stroke_alert}</span>
                      </div>
                    </Callout>
                  )}

                  {/* Individual SHAP Waterfall Chart */}
                  <div className="border-t border-slate-100 pt-3">
                    <div className="mb-1 flex items-center justify-between">
                      <p className="text-xs font-semibold text-navy flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-teal" /> Individual SHAP Feature Contributions (Log-Odds)
                      </p>
                      <span className="font-mono text-[10px] text-slate-500">
                        Base {(result.base_probability * 100).toFixed(1)}% ({result.base_log_odds.toFixed(3)})
                      </span>
                    </div>
                    <PlotlyChart
                      style={{ height: 220 }}
                      data={[
                        {
                          type: "bar",
                          orientation: "h",
                          y: sortedContrib.map(
                            (c) => `${c.label} (${c.feature === "male" ? (c.value === 1 ? "Male" : "Female") : c.value})`
                          ),
                          x: sortedContrib.map((c) => c.shap_log_odds),
                          marker: {
                            color: sortedContrib.map((c) => (c.shap_log_odds >= 0 ? "#B91C1C" : "#0F766E")),
                          },
                          text: sortedContrib.map((c) => `${c.shap_log_odds >= 0 ? "+" : ""}${c.shap_log_odds.toFixed(3)}`),
                          textposition: "outside",
                          hovertemplate: "%{y}<br>SHAP: %{x:+.4f} log-odds<extra></extra>",
                        },
                      ]}
                      layout={{
                        margin: { t: 8, r: 72, b: 36, l: 155 },
                        xaxis: {
                          title: "SHAP value (log-odds)",
                          zeroline: true,
                          zerolinecolor: "#0F1E36",
                          range: [shapMin - shapSpan * 0.22, shapMax + shapSpan * 0.22],
                          automargin: true,
                        },
                        yaxis: { automargin: true },
                      }}
                    />
                  </div>

                  <Callout tone="info">
                    <strong>Model Confidence & Limitations:</strong> Test-set ROC-AUC is 0.704 (95% CI 0.656–0.749) with NPV 0.903. Note that sensitivity in adults aged 32–45 under a single 16.7% absolute cutoff is low (~12%); this tool is a <strong>research screening aid</strong>, not a confirmed medical diagnosis.
                  </Callout>
                </CardContent>
              </Card>

              {/* Compact What-If Simulation */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <SlidersHorizontal className="h-4 w-4 text-teal" /> What-If Simulation (Modifiable Factors)
                      </CardTitle>
                      <CardDescription>
                        Modify cigarettes/day, systolic BP, or glucose while holding age and sex fixed to inspect model sensitivity
                      </CardDescription>
                    </div>
                    <Button size="sm" variant="primary" disabled={simLoading} onClick={() => runSimulation()}>
                      {simLoading ? "Simulating..." : "Run Simulation"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-[11px] font-medium text-slate-600">Target Cigarettes/day</label>
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={simInputs.cigsPerDay}
                        onChange={(e) => setSimInputs((s) => ({ ...s, cigsPerDay: Number(e.target.value) }))}
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 px-2.5 font-mono text-xs focus:border-teal focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600">Target Systolic BP (mmHg)</label>
                      <input
                        type="number"
                        min={70}
                        max={300}
                        value={simInputs.sysBP}
                        onChange={(e) => setSimInputs((s) => ({ ...s, sysBP: Number(e.target.value) }))}
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 px-2.5 font-mono text-xs focus:border-teal focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600">Target Glucose (mg/dL)</label>
                      <input
                        type="number"
                        min={35}
                        max={450}
                        value={simInputs.glucose}
                        onChange={(e) => setSimInputs((s) => ({ ...s, glucose: Number(e.target.value) }))}
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 px-2.5 font-mono text-xs focus:border-teal focus:outline-none"
                      />
                    </div>
                  </div>

                  {simResult && (
                    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-center">
                        <div className="rounded-md border border-slate-200 bg-white p-2.5">
                          <p className="text-[10px] uppercase text-slate-400">Original Risk</p>
                          <p className="mt-0.5 font-mono text-lg font-semibold text-navy">
                            {simResult.original.probability_pct.toFixed(2)}%
                          </p>
                          <p className="text-[10px] text-slate-500">{simResult.original.classification}</p>
                        </div>
                        <div className="rounded-md border border-slate-200 bg-white p-2.5">
                          <p className="text-[10px] uppercase text-slate-400">Hypothetical Risk</p>
                          <p className="mt-0.5 font-mono text-lg font-semibold text-teal-800">
                            {simResult.modified.probability_pct.toFixed(2)}%
                          </p>
                          <p className="text-[10px] text-slate-500">{simResult.modified.classification}</p>
                        </div>
                        <div className="rounded-md border border-slate-200 bg-white p-2.5">
                          <p className="text-[10px] uppercase text-slate-400">Absolute Change</p>
                          <p
                            className={`mt-0.5 font-mono text-lg font-semibold ${
                              simResult.absolute_diff_pct_points <= 0 ? "text-teal-800" : "text-riskred"
                            }`}
                          >
                            {simResult.absolute_diff_pct_points >= 0 ? "+" : ""}
                            {simResult.absolute_diff_pct_points.toFixed(2)} pp
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {simResult.classification_changed ? "Classification shifted" : "Same risk band"}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1 text-[11px]">
                        <p className="font-semibold text-navy">Updated Feature Contributions (Hypothetical vs Original):</p>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {simResult.modified.contributions.map((mc) => {
                            const oc = simResult.original.contributions.find((x) => x.feature === mc.feature);
                            return (
                              <div key={mc.feature} className="flex items-center justify-between rounded bg-white px-2.5 py-1 border border-slate-200/70">
                                <span className="text-slate-700">{mc.label}</span>
                                <span className="font-mono text-navy">
                                  {oc ? `${oc.shap_log_odds >= 0 ? "+" : ""}${oc.shap_log_odds.toFixed(2)}` : "—"} →{" "}
                                  <strong>{mc.shap_log_odds >= 0 ? "+" : ""}{mc.shap_log_odds.toFixed(2)}</strong>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <p className="text-[11px] text-amber-900">
                        <strong>Disclaimer:</strong> {simResult.simulation_disclaimer}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

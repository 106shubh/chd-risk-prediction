import React, { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, Download, FileCode2, FileText, Image as ImageIcon, Package } from "lucide-react";
import { api } from "@/lib/api";
import { fmtBytes } from "@/lib/utils";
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
} from "@/components/ui/Primitives";

const ICON_FOR_KEY = {
  research_summary: FileText,
  notebook: FileCode2,
  final_model: Package,
  model_metadata: FileText,
  research_results_bundle: FileText,
  figures_bundle: ImageIcon,
};

export default function ResearchFindings() {
  const [summary, setSummary] = useState(null);
  const [downloads, setDownloads] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([api.researchSummary(), api.downloadsList()])
      .then(([s, d]) => {
        if (alive) {
          setSummary(s);
          setDownloads(d);
        }
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">{error}</div>;
  if (!summary || !downloads) return <PageLoading title="Loading research summary & deliverables..." />;

  const fm = summary.final_model;

  return (
    <div className="space-y-6">
      <PageHeader
        objective="Presentation & Viva Summary"
        title="Research Findings & Verified Deliverables"
        description="Complete synthesis of the Framingham 10-year CHD study, objective-to-evidence mapping, clinical limitations, references, and verified artifact downloads."
      />

      {/* Objective Mapping Table */}
      <Card>
        <CardHeader>
          <CardTitle>Research Objective Mapping Matrix</CardTitle>
          <CardDescription>Objective → Methodology → Experimental Evidence → Finding</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Research Objective</th>
                  <th className="py-2.5 pr-4">Methodology</th>
                  <th className="py-2.5 pr-4">Experimental Evidence</th>
                  <th className="py-2.5">Verified Finding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.objectives_matrix.map((row) => (
                  <tr key={row.objective} className="align-top">
                    <td className="py-3 pr-4 font-semibold text-navy whitespace-nowrap">{row.objective}</td>
                    <td className="py-3 pr-4 text-slate-600">{row.methodology}</td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-teal-900">{row.evidence}</td>
                    <td className="py-3 text-slate-700">{row.finding}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Final Model Formula + Limitations & Future Scope */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Final Deployable Risk Equation</CardTitle>
            <CardDescription>Exact linear form of {fm.model} (C = {fm.C})</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg border border-slate-200 bg-slate-900 p-4 font-mono text-[11px] leading-relaxed text-slate-100">
              <p className="text-teal-300">log-odds = {fm.equation_intercept.toFixed(4)}</p>
              {Object.entries(fm.equation_coefficients_original).map(([feat, coef]) => (
                <p key={feat} className="pl-4">
                  {coef >= 0 ? "+" : ""}{coef.toFixed(4)} × {feat}
                </p>
              ))}
              <p className="mt-2 text-slate-300">P(TenYearCHD) = 1 / (1 + exp(−log-odds))</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-slate-200 p-2.5">
                <p className="text-[10px] text-slate-400">CV ROC-AUC / PR-AUC</p>
                <p className="font-mono font-semibold text-navy">
                  {fm.cv_metrics["ROC-AUC"].toFixed(4)} / {fm.cv_metrics["PR-AUC"].toFixed(4)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-2.5">
                <p className="text-[10px] text-slate-400">Test ROC-AUC / PR-AUC</p>
                <p className="font-mono font-semibold text-teal-800">
                  {fm.test_metrics["ROC-AUC"].toFixed(4)} / {fm.test_metrics["PR-AUC"].toFixed(4)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Research Limitations & Future Scope</CardTitle>
            <CardDescription>Transparent methodological boundaries for academic defense</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div>
              <p className="mb-2 font-semibold text-navy">Study Limitations</p>
              <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                {summary.limitations.map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 font-semibold text-navy">Future Research Scope</p>
              <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                {summary.future_scope.map((fut) => (
                  <li key={fut}>{fut}</li>
                ))}
              </ul>
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
                <p className="mb-1 flex items-center gap-1.5 font-semibold text-navy">
                  <BookOpen className="h-3.5 w-3.5 text-teal" /> Key Literature References
                </p>
                <ul className="space-y-1 text-[11px] text-slate-600">
                  {summary.references.map((ref) => (
                    <li key={ref}>• {ref}</li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Verified Artifact Downloads */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Download Verified Research Artifacts</CardTitle>
              <CardDescription>All downloadable files are verified directly against existing workspace artifacts</CardDescription>
            </div>
            <Badge variant="teal">
              <CheckCircle2 className="h-3 w-3" /> {downloads.items.length} Bundles + {downloads.figures.length} Figures
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {downloads.items.map((item) => {
              const Icon = ICON_FOR_KEY[item.key] || Download;
              return (
                <a
                  key={item.key}
                  href={api.downloadUrl(item.key)}
                  download={item.filename}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3.5 transition-all hover:border-teal-300 hover:bg-teal-50/40"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-teal">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-navy">{item.label}</p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {item.filename} • {fmtBytes(item.size_bytes)}
                      </p>
                    </div>
                  </div>
                  <Download className="h-4 w-4 shrink-0 text-slate-400" />
                </a>
              );
            })}
          </div>

          {downloads.figures.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-xs font-semibold text-navy">Individual Research Plots (PNG, 180 DPI)</p>
              <div className="flex flex-wrap gap-2">
                {downloads.figures.map((fig) => (
                  <a
                    key={fig.key}
                    href={api.downloadUrl(fig.key)}
                    download={fig.filename}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-navy hover:border-teal-300 hover:bg-teal-50/60"
                  >
                    <Download className="h-3 w-3 text-teal" />
                    {fig.label}
                  </a>
                ))}
              </div>
            </div>
          )}

          <Callout tone="amber">
            <strong>Academic Use Notice:</strong> This platform demonstrates statistical epidemiology, ML classification, and XAI on the Framingham Heart Study teaching dataset for academic research (Session 2024–28). It does not constitute clinical medical advice.
          </Callout>
        </CardContent>
      </Card>
    </div>
  );
}

import React, { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { api } from "@/lib/api";
import AppShell from "@/components/layout/AppShell";
import ResearchOverview from "@/pages/ResearchOverview";
import DatasetExplorer from "@/pages/DatasetExplorer";
import FeatureSelection from "@/pages/FeatureSelection";
import StatisticalAnalysis from "@/pages/StatisticalAnalysis";
import ModelEvaluation from "@/pages/ModelEvaluation";
import ExplainableAI from "@/pages/ExplainableAI";
import RiskPrediction from "@/pages/RiskPrediction";
import ResearchFindings from "@/pages/ResearchFindings";

export default function App() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api
      .health()
      .then((h) => setHealth(h))
      .catch(() => {});
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppShell health={health}>
          <Routes>
            <Route path="/" element={<ResearchOverview />} />
            <Route path="/dataset" element={<DatasetExplorer />} />
            <Route path="/feature-selection" element={<FeatureSelection />} />
            <Route path="/statistics" element={<StatisticalAnalysis />} />
            <Route path="/models" element={<ModelEvaluation />} />
            <Route path="/explainability" element={<ExplainableAI />} />
            <Route path="/predict" element={<RiskPrediction />} />
            <Route path="/findings" element={<ResearchFindings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </MotionConfig>
  );
}

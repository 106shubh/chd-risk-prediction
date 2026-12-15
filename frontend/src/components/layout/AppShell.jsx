import React, { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Database,
  FileText,
  Filter,
  HeartPulse,
  LayoutDashboard,
  Menu,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/Primitives";

export const NAV_ITEMS = [
  { path: "/", label: "Research Overview", short: "Overview", icon: LayoutDashboard, objective: "Command Center" },
  { path: "/dataset", label: "Dataset Explorer", short: "Dataset", icon: Database, objective: "Framingham EDA" },
  { path: "/feature-selection", label: "Feature Selection", short: "Features", icon: Filter, objective: "Objective 1" },
  { path: "/statistics", label: "Statistical Analysis", short: "Statistics", icon: TrendingUp, objective: "Objective 2" },
  { path: "/models", label: "Model Evaluation", short: "Models", icon: BarChart3, objective: "Objective 3" },
  { path: "/explainability", label: "Explainable AI", short: "XAI (SHAP)", icon: Sparkles, objective: "Objective 4" },
  { path: "/predict", label: "Risk Prediction", short: "Live Risk", icon: HeartPulse, objective: "Inference & What-If" },
  { path: "/findings", label: "Research Findings", short: "Findings", icon: FileText, objective: "Viva & Exports" },
];

export default function AppShell({ health, children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const currentItem = NAV_ITEMS.find((item) => item.path === location.pathname) || NAV_ITEMS[0];

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand */}
        <div className={cn("flex items-center border-b border-slate-200/80 px-4 py-4", collapsed && !isMobile ? "justify-center" : "justify-between")}>
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy text-white">
              <Activity className="h-4 w-4 text-teal-300" />
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold tracking-tight text-navy">CHD Research</p>
                <p className="truncate text-[10px] text-slate-500">Framingham 2024–28</p>
              </div>
            )}
          </div>
          {!isMobile && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-navy lg:inline-flex"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation links */}
        <nav className="space-y-1 p-2.5" aria-label="Research Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                onClick={() => isMobile && setMobileOpen(false)}
                title={collapsed && !isMobile ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    "group flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150",
                    isActive
                      ? "bg-teal-50 text-teal-900 ring-1 ring-teal-200/80"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-navy",
                    collapsed && !isMobile && "justify-center px-2"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        isActive ? "text-teal" : "text-slate-400 group-hover:text-navy"
                      )}
                    />
                    {(!collapsed || isMobile) && (
                      <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                        <span className="truncate">{item.label}</span>
                        {item.objective.startsWith("Objective") && (
                          <span
                            className={cn(
                              "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium",
                              isActive ? "bg-teal-100 text-teal-900" : "bg-slate-100 text-slate-500"
                            )}
                          >
                            {item.objective.replace("Objective ", "Obj ")}
                          </span>
                        )}
                      </div>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer status */}
      {(!collapsed || isMobile) && (
        <div className="border-t border-slate-200/80 p-3.5">
          <div className="rounded-lg border border-slate-200/70 bg-slate-50/70 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-navy">Inference Pipeline</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-teal-700">
                <span className={cn("h-1.5 w-1.5 rounded-full", health?.model_loaded ? "bg-teal-500" : "bg-amber-500")} />
                {health?.model_loaded ? "Ready" : "Checking"}
              </span>
            </div>
            <p className="mt-1 truncate font-mono text-[10px] text-slate-500">
              {health?.model_name || "LogisticRegression (L2)"}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400">
              5 features • Threshold {health ? (health.threshold * 100).toFixed(1) : "16.7"}%
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-navy">
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 68 : 252 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="sticky top-0 hidden h-screen shrink-0 border-r border-slate-200/90 bg-white lg:block"
      >
        <SidebarContent />
      </motion.aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-navy/30 backdrop-blur-[1px] lg:hidden"
            />
            <motion.aside
              initial={{ x: -264 }}
              animate={{ x: 0 }}
              exit={{ x: -264 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-y-0 left-0 z-50 w-64 border-r border-slate-200 bg-white lg:hidden"
            >
              <SidebarContent isMobile />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
              <span className="hidden font-medium text-navy sm:inline">Heart Disease Prediction</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="truncate font-medium text-teal-800">{currentItem.label}</span>
              <Badge variant="neutral" className="hidden md:inline-flex">
                {currentItem.objective}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden text-[11px] text-slate-500 xl:inline">
              Cardiovascular Risk Research Platform • Framingham Dataset (N=4,240)
            </span>
            <NavLink
              to="/predict"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-teal-600"
            >
              <HeartPulse className="h-3.5 w-3.5" />
              <span>Predict Risk</span>
            </NavLink>
          </div>
        </header>

        {/* Page body */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

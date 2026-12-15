import React, { useEffect, useRef } from "react";
import Plotly from "plotly.js-dist-min";

export default function PlotlyChart({ data, layout = {}, config = {}, className = "", style = {} }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const mergedLayout = {
      font: { family: "Inter, system-ui, sans-serif", size: 11.5, color: "#0F1E36" },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "#FFFFFF",
      margin: { t: 24, r: 18, b: 44, l: 56 },
      hoverlabel: {
        bgcolor: "#0F1E36",
        bordercolor: "#0F1E36",
        font: { family: "Inter, sans-serif", size: 11, color: "#FFFFFF" },
      },
      ...layout,
    };

    const mergedConfig = {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d"],
      ...config,
    };

    Plotly.react(el, data, mergedLayout, mergedConfig);

    const ro = new ResizeObserver(() => {
      if (el && el.isConnected && el.offsetParent !== null && el.clientWidth > 0 && el.clientHeight > 0) {
        Promise.resolve(Plotly.Plots.resize(el)).catch(() => {});
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
    };
  }, [data, layout, config]);

  useEffect(() => {
    const el = containerRef.current;
    return () => {
      if (el) Plotly.purge(el);
    };
  }, []);

  return <div ref={containerRef} className={className} style={{ width: "100%", ...style }} />;
}

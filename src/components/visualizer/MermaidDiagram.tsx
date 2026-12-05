"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";

interface MermaidDiagramProps {
  chart: string;
}

export function MermaidDiagram({ chart }: MermaidDiagramProps) {
  const reactId = useId().replace(/:/g, "");
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [renderFailed, setRenderFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDark, setIsDark] = useState(false);

  const draggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  useEffect(() => {
    const checkTheme = () => {
      const theme = document.documentElement.getAttribute("data-theme");
      setIsDark(theme === "dark");
    };
    checkTheme();
    window.addEventListener("flora-theme-change", checkTheme);
    return () => window.removeEventListener("flora-theme-change", checkTheme);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const renderChart = async () => {
      const cleaned = chart.trim();
      if (!cleaned) {
        setRenderFailed(true);
        return;
      }

      try {
        const mermaidModule = await import("mermaid");
        const mermaid = mermaidModule.default;

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
          themeVariables: isDark
            ? {
                background: "#221F26",
                primaryColor: "#322B3D",
                primaryTextColor: "#F3EFEA",
                primaryBorderColor: "#9F88C4",
                lineColor: "#B8A6D9",
                secondaryColor: "#201D24",
                tertiaryColor: "#3B2932",
                textColor: "#F3EFEA",
                nodeBkg: "#322B3D",
                mainBkg: "#322B3D",
                clusterBkg: "#201D24",
                clusterBorder: "#332E38",
                edgeLabelBackground: "#221F26",
              }
            : {
                background: "#FFFFFF",
                primaryColor: "#E9E1F3",
                primaryTextColor: "#302D35",
                primaryBorderColor: "#A995C9",
                lineColor: "#806A9E",
                secondaryColor: "#F8F5F0",
                tertiaryColor: "#F6E2EA",
                textColor: "#302D35",
                nodeBkg: "#E9E1F3",
                mainBkg: "#E9E1F3",
                clusterBkg: "#F8F5F0",
                clusterBorder: "#E9E3E0",
                edgeLabelBackground: "#FFFFFF",
              },
        });

        await mermaid.parse(cleaned);
        const renderId = `flora-mermaid-${reactId}-${Date.now()}`;
        const { svg } = await mermaid.render(renderId, cleaned);

        // Clean up any detached temporary render element mermaid may leave behind
        const stray = document.getElementById(`d${renderId}`);
        stray?.remove();

        if (!cancelled) {
          setSvgMarkup(svg);
          setRenderFailed(false);
        }
      } catch {
        // Remove any error SVG injected into document.body by mermaid
        document
          .querySelectorAll('[id^="dflora-mermaid-"]')
          .forEach((el) => el.remove());

        if (!cancelled) {
          setSvgMarkup(null);
          setRenderFailed(true);
        }
      }
    };

    void renderChart();
    return () => {
      cancelled = true;
    };
  }, [chart, isDark, reactId]);

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  /** Keyboard-based pan/zoom so the diagram is operable without a pointer. */
  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = 24;
    switch (e.key) {
      case "ArrowUp":
        e.preventDefault();
        setPan((p) => ({ ...p, y: p.y + step }));
        break;
      case "ArrowDown":
        e.preventDefault();
        setPan((p) => ({ ...p, y: p.y - step }));
        break;
      case "ArrowLeft":
        e.preventDefault();
        setPan((p) => ({ ...p, x: p.x + step }));
        break;
      case "ArrowRight":
        e.preventDefault();
        setPan((p) => ({ ...p, x: p.x - step }));
        break;
      case "+":
      case "=":
        e.preventDefault();
        setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))));
        break;
      case "-":
        e.preventDefault();
        setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))));
        break;
      case "0":
        e.preventDefault();
        handleResetView();
        break;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    setPan({
      x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
  };

  if (renderFailed) {
    return (
      <div className="my-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-4 py-3 text-[13px] text-[var(--text-muted)]">
        This visual diagram couldn&apos;t be rendered cleanly. Continue asking
        or request a step-by-step text explanation.
      </div>
    );
  }

  return (
    <div className="my-3 overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)]">
      {/* Compact diagram controls */}
      <div className="flex items-center justify-between border-b border-[var(--border-soft)] bg-[var(--bg-canvas)]/70 px-3 py-1.5 text-[11.5px] text-[var(--text-muted)]">
        <span className="font-medium">Diagram · drag to pan</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
            aria-label="Zoom out diagram"
            title="Zoom out"
            className="rounded-md p-1 hover:bg-[var(--bg-selected)]/60 hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[38px] text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
            aria-label="Zoom in diagram"
            title="Zoom in"
            className="rounded-md p-1 hover:bg-[var(--bg-selected)]/60 hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset diagram view"
            title="Fit & reset"
            className="rounded-md p-1 hover:bg-[var(--bg-selected)]/60 hover:text-[var(--text-primary)] cursor-pointer"
          >
            {zoom === 1 && pan.x === 0 && pan.y === 0 ? (
              <Maximize2 className="h-3.5 w-3.5" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive pan/zoom canvas */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleCanvasKeyDown}
        role="application"
        aria-label="Diagram canvas. Use arrow keys to pan, + or - to zoom, 0 to reset."
        tabIndex={0}
        className="relative flex min-h-[160px] max-h-[420px] w-full items-center justify-center overflow-hidden p-4 touch-none select-none cursor-grab active:cursor-grabbing"
      >
        {!svgMarkup ? (
          <span className="text-[12.5px] text-[var(--text-muted)]">
            Preparing diagram...
          </span>
        ) : (
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "center center",
            }}
            className="max-w-full transition-transform duration-75 [&_svg]:max-w-full [&_svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        )}
      </div>
    </div>
  );
}

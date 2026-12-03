import { useEffect, useRef } from 'react';
import {
  Chart,
  ChartConfiguration,
  ChartType,
  Plugin,
  registerables,
} from 'chart.js';
import { useTheme } from '../context/ThemeContext';

Chart.register(...registerables);

interface ChartCardProps<TType extends ChartType = ChartType> {
  title: string;
  subtitle: string;
  config: ChartConfiguration<TType>;
  heightClass?: string;
  centerLabel?: { value: string; caption: string };
}

export function ChartCard<TType extends ChartType>({
  title,
  subtitle,
  config,
  heightClass = 'h-72',
  centerLabel,
}: ChartCardProps<TType>) {
  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart<TType> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    const isDark = theme === 'dark';
    const centerTextPlugin: Plugin<TType> | null = centerLabel
      ? {
          id: 'doughnutCenterLabel',
          afterDatasetsDraw(chart) {
            const { ctx, chartArea } = chart;
            if (!chartArea) return;
            const centerX = (chartArea.left + chartArea.right) / 2;
            const centerY = (chartArea.top + chartArea.bottom) / 2;

            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            ctx.font = '600 24px "JetBrains Mono", monospace';
            ctx.fillStyle = isDark ? '#F1F5F9' : '#0F172A';
            ctx.fillText(centerLabel.value, centerX, centerY - 8);

            ctx.font = '500 11px "Public Sans", sans-serif';
            ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
            ctx.fillText(centerLabel.caption, centerX, centerY + 13);
            ctx.restore();
          },
        }
      : null;

    const mergedConfig: ChartConfiguration<TType> = {
      ...config,
      plugins: [
        ...(config.plugins ?? []),
        ...(centerTextPlugin ? [centerTextPlugin] : []),
      ],
    };

    chartInstanceRef.current = new Chart(canvas, mergedConfig);

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [config, centerLabel, theme]);

  return (
    <section className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
          {title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {subtitle}
        </p>
      </div>
      <div className={`relative w-full min-w-0 ${heightClass}`}>
        <canvas ref={canvasRef} />
      </div>
    </section>
  );
}

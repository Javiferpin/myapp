import { Chart, LineController, BarController, LineElement, BarElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler } from 'chart.js';

Chart.register(LineController, BarController, LineElement, BarElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler);
Chart.defaults.color = '#8b95a5';
Chart.defaults.font.family = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
Chart.defaults.font.size = 11;
Chart.defaults.locale = 'es-ES';

const charts = new Map();

export function destroyCharts() { charts.forEach((c) => c.destroy()); charts.clear(); }

export function lineChart(canvas, labels, data, { color = '#4ade80', unit = '', fill = true } = {}) {
  const c = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets: [{ data, borderColor: color, backgroundColor: color + '22', fill, tension: 0.3, pointRadius: 3, pointHoverRadius: 6, borderWidth: 2 }] },
    options: baseOptions(unit)
  });
  charts.set(canvas, c);
  return c;
}

export function barChart(canvas, labels, data, { color = '#60a5fa', unit = '' } = {}) {
  const c = new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets: [{ data, backgroundColor: color, borderRadius: 4, maxBarThickness: 22 }] },
    options: baseOptions(unit)
  });
  charts.set(canvas, c);
  return c;
}

function baseOptions(unit) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (ctx) => ` ${Number(ctx.parsed.y).toLocaleString('es-ES', { maximumFractionDigits: 1 })}${unit}` } }
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } },
      y: { grid: { color: '#ffffff10' }, beginAtZero: false, ticks: { maxTicksLimit: 5 } }
    }
  };
}

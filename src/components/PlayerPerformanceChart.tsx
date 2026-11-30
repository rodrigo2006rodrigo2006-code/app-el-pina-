import { ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Player } from '../types';
import {
  PlayerChartMetricItem,
  calculatePlayerEfficiency,
  normalizePlayerPosition,
} from '../utils/clubLogic';
import { PlayerAvatar } from './PlayerAvatar';

interface TooltipPayloadEntry {
  payload?: PlayerChartMetricItem;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  playerName: string;
}

function CompactMetricTooltip({ active, payload, playerName }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const metric = payload[0].payload;
  return (
    <div className="bg-[#0B0C0E] border border-[#D4AF37]/40 rounded-lg px-3 py-2 shadow-xl text-xs space-y-1 pointer-events-none">
      <p className="font-semibold text-[#F4F2EC]">
        {playerName} · {metric.fullLabel}
      </p>
      <p className="font-mono font-bold text-[#D4AF37] tabular-nums">
        {metric.value} {metric.unitLabel}
      </p>
      <p className="text-[11px] text-[#A3A6AE] font-mono tabular-nums">
        Média plantel: {metric.squadAvg} · Máx: {metric.squadMax}
      </p>
    </div>
  );
}

interface CustomBarLabelProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  value?: string | number | boolean | null;
}

function renderBarValueLabel({ x, y, width, height, value }: CustomBarLabelProps) {
  if (value === undefined || value === null || value === false || value === '') return null;
  const numX = Number(x ?? 0);
  const numY = Number(y ?? 0);
  const numW = Number(width ?? 0);
  const numH = Number(height ?? 11);
  if (!Number.isFinite(numX) || !Number.isFinite(numY)) return null;

  const isZero = String(value) === '0' || String(value) === "0'";

  return (
    <text
      x={numX + Math.max(0, numW) + 8}
      y={numY + numH / 2}
      dy={4}
      fill={isZero ? '#6B707B' : '#F4F2EC'}
      fontSize={11}
      fontFamily="JetBrains Mono, monospace"
      fontWeight={600}
      textAnchor="start"
    >
      {value}
    </text>
  );
}

interface CustomBarShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
}

function renderMetricBarShape({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  fill,
}: CustomBarShapeProps) {
  if (width <= 0 || height <= 0) {
    return <g />;
  }
  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      fill={fill}
      radius={[0, 4, 4, 0]}
    />
  );
}

interface PlayerPerformanceChartProps {
  playerId: string;
  playerName: string;
  data: PlayerChartMetricItem[];
  efficiencyNote?: string;
  headerAction?: ReactNode;
}

export function PlayerPerformanceChart({
  playerId,
  playerName,
  data,
  efficiencyNote,
  headerAction,
}: PlayerPerformanceChartProps) {
  return (
    <div
      data-testid={`player-chart-${playerId}`}
      className="pt-3 border-t border-white/10 space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
          <span className="font-medium text-[#A3A6AE] whitespace-nowrap">Desempenho</span>
          <span aria-hidden="true" className="text-[#6B707B]">·</span>
          <span className="text-[#A3A6AE] font-mono tabular-nums truncate">
            {efficiencyNote || 'Escala vs. líder'}
          </span>
        </div>
        {headerAction}
      </div>

      <div className="w-full h-[116px]">
        <ResponsiveContainer
          width="100%"
          height={116}
          minWidth={0}
          initialDimension={{ width: 320, height: 116 }}
        >
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 2, right: 44, left: 0, bottom: 2 }}
            barCategoryGap={5}
          >
            <XAxis type="number" domain={[0, 100]} hide />
            <YAxis
              type="category"
              dataKey="label"
              width={52}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#A3A6AE', fontSize: 11, fontWeight: 500 }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              content={<CompactMetricTooltip playerName={playerName} />}
            />
            <Bar
              dataKey="normalizedValue"
              shape={renderMetricBarShape}
              barSize={11}
              isAnimationActive={false}
              background={{ fill: 'rgba(255,255,255,0.06)', radius: 4 }}
            >
              {data.map((entry) => (
                <Cell key={entry.key} fill={entry.color} />
              ))}
              <LabelList
                dataKey="displayValue"
                content={renderBarValueLabel}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface ComparisonTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  playerName: string;
}

function ComparisonChartTooltip({ active, payload, playerName }: ComparisonTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const metric = payload[0].payload;
  return (
    <div className="bg-[#0B0C0E] border border-[#D4AF37]/40 rounded-lg px-3.5 py-2.5 shadow-xl text-xs space-y-1">
      <p className="font-semibold text-[#F4F2EC]">{metric.fullLabel}</p>
      <p className="font-mono font-bold text-[#D4AF37] tabular-nums">
        {playerName}: {metric.value} {metric.unitLabel} ({metric.normalizedValue}%)
      </p>
      <p className="font-mono text-[#A3A6AE] tabular-nums">
        Média do plantel: {metric.squadAvg} {metric.unitLabel} · Líder: {metric.squadMax}
      </p>
    </div>
  );
}

interface PlayerPerformanceModalProps {
  player: Player | null;
  data: PlayerChartMetricItem[];
  onClose: () => void;
}

export function PlayerPerformanceModal({
  player,
  data,
  onClose,
}: PlayerPerformanceModalProps) {
  useEffect(() => {
    if (!player) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, player]);

  if (!player) return null;

  const efficiency = calculatePlayerEfficiency(player);
  const positionLabel = normalizePlayerPosition(player.position);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-modal-title"
      data-testid="player-performance-modal"
    >
      <div className="bg-[#14161B] border border-white/15 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <PlayerAvatar player={player} size="lg" />
            <div className="min-w-0 space-y-1">
              <p className="text-xs text-[#D4AF37] font-medium">
                {player.number > 0 ? `#${player.number} · ` : ''}
                {positionLabel}
                {player.neighborhood ? ` · ${player.neighborhood}` : ''}
              </p>
              <h2
                id="player-modal-title"
                className="font-display text-2xl sm:text-3xl font-bold text-[#F4F2EC] truncate"
              >
                {player.name}
              </h2>
              {player.nickname ? (
                <p className="text-xs text-[#A3A6AE]">&ldquo;{player.nickname}&rdquo;</p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar análise individual"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0B0C0E] border border-white/10 hover:border-[#D4AF37] text-[#A3A6AE] hover:text-[#F4F2EC] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Efficiency KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-3 space-y-0.5">
            <p className="text-[11px] text-[#A3A6AE]">Minutos / Jogo</p>
            <p className="font-mono text-lg font-bold text-[#F4F2EC] tabular-nums">
              {efficiency.minutesPerGame}&apos;
            </p>
          </div>
          <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-3 space-y-0.5">
            <p className="text-[11px] text-[#A3A6AE]">Golos + Assist.</p>
            <p className="font-mono text-lg font-bold text-[#D4AF37] tabular-nums">
              {efficiency.goalContributions}
            </p>
          </div>
          <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-3 space-y-0.5">
            <p className="text-[11px] text-[#A3A6AE]">Golos / Jogo</p>
            <p className="font-mono text-lg font-bold text-[#F4F2EC] tabular-nums">
              {efficiency.goalsPerMatch.toFixed(2)}
            </p>
          </div>
          <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-3 space-y-0.5">
            <p className="text-[11px] text-[#A3A6AE]">Min / G+A</p>
            <p className="font-mono text-lg font-bold text-[#D4AF37] tabular-nums">
              {efficiency.minutesPerGoalContribution !== null
                ? `${efficiency.minutesPerGoalContribution}'`
                : '—'}
            </p>
          </div>
        </div>

        {/* Recharts Comparison Chart: Player vs Squad Average */}
        <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-[#F4F2EC]">
              Desempenho vs. Média do Plantel
            </h3>
            <span className="text-[11px] text-[#A3A6AE] font-mono">
              Índice % face ao líder de cada métrica
            </span>
          </div>

          <div className="w-full h-[220px]">
            <ResponsiveContainer
              width="100%"
              height={220}
              minWidth={0}
              initialDimension={{ width: 520, height: 220 }}
            >
              <BarChart
                data={data}
                margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                barGap={6}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.08)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#F4F2EC', fontSize: 12, fontWeight: 500 }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#A3A6AE', fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  content={<ComparisonChartTooltip playerName={player.name} />}
                />
                <Legend
                  wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                  formatter={(value) => (
                    <span className="text-[#A3A6AE]">{value}</span>
                  )}
                />
                <Bar
                  name={player.name}
                  dataKey="normalizedValue"
                  fill="#D4AF37"
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                  isAnimationActive={false}
                />
                <Bar
                  name="Média do Plantel"
                  dataKey="avgNormalizedValue"
                  fill="#475569"
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Exact Tabular Breakdown */}
        <div className="bg-[#0B0C0E] border border-white/10 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#A3A6AE]">
                <th className="py-2.5 px-3 font-medium">Métrica</th>
                <th className="py-2.5 px-3 text-right font-medium">Atleta</th>
                <th className="py-2.5 px-3 text-right font-medium">Média Plantel</th>
                <th className="py-2.5 px-3 text-right font-medium">Líder Plantel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {data.map((row) => (
                <tr key={row.key}>
                  <td className="py-2.5 px-3 font-medium text-[#F4F2EC]">{row.fullLabel}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-[#D4AF37] tabular-nums">
                    {row.displayValue}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-[#A3A6AE] tabular-nums">
                    {row.key === 'minutes' ? `${row.squadAvg}'` : row.squadAvg}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-[#F4F2EC] tabular-nums">
                    {row.key === 'minutes' ? `${row.squadMax}'` : row.squadMax}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

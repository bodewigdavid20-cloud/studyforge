import React, { useMemo, useState } from 'react';
import { Sliders, RotateCcw } from 'lucide-react';
import type { InteractiveWidgetConfig } from '../types';

/* ============================================================================
 * Sicherer mathematischer Ausdrucks-Parser (kein eval!) für formula-explorer
 * Unterstützt: +, -, *, /, ^, (), unäres +/-, Variablen, pi, e,
 *              sin, cos, tan, exp, ln, log10, sqrt, abs
 * ========================================================================== */
function evalMathExpr(expr: string, vars: Record<string, number>): number {
  const tokens: string[] = [];
  const re = /\s*([0-9]+(?:\.[0-9]+)?|[a-zA-Z_][a-zA-Z0-9_]*|[+\-*/^()])\s*/g;
  let m: RegExpExecArray | null;
  let lastEnd = 0;
  while ((m = re.exec(expr)) !== null) {
    if (m.index !== lastEnd) return NaN;
    tokens.push(m[1]);
    lastEnd = re.lastIndex;
  }
  if (lastEnd !== expr.length) return NaN;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseUnary();
      left = op === '*' ? left * right : left / right;
    }
    return left;
  };

  const parseUnary = (): number => {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePower();
  };

  const parsePower = (): number => {
    const base = parsePrimary();
    if (peek() === '^') {
      consume();
      const exp = parseUnary();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parsePrimary = (): number => {
    const t = peek();
    if (t === undefined) return NaN;
    if (t === '(') {
      consume();
      const val = parseExpr();
      if (peek() === ')') consume();
      return val;
    }
    if (/^[0-9]/.test(t)) {
      consume();
      return Number(t);
    }
    if (/^[a-zA-Z_]/.test(t)) {
      consume();
      if (peek() === '(') {
        consume();
        const arg = parseExpr();
        if (peek() === ')') consume();
        switch (t) {
          case 'sin': return Math.sin(arg);
          case 'cos': return Math.cos(arg);
          case 'tan': return Math.tan(arg);
          case 'asin': return Math.asin(arg);
          case 'acos': return Math.acos(arg);
          case 'atan': return Math.atan(arg);
          case 'exp': return Math.exp(arg);
          case 'ln': return Math.log(arg);
          case 'log10': return Math.log10(arg);
          case 'sqrt': return Math.sqrt(arg);
          case 'abs': return Math.abs(arg);
          default: return NaN;
        }
      }
      if (t === 'pi') return Math.PI;
      if (t === 'e') return Math.E;
      return t in vars ? vars[t] : NaN;
    }
    return NaN;
  };

  const result = parseExpr();
  return Number.isFinite(result) ? result : NaN;
}

const fmt = (val: number, dec = 2) =>
  Number.isFinite(val) ? val.toFixed(dec).replace('.', ',') : '—';

/* ============================================================================
 * 1) OHMSCHES GESETZ (U = R * I, G = 1/R, P = U * I & I(U)-Kennlinie)
 * ========================================================================== */
const OhmsLawWidget: React.FC = () => {
  const [voltage, setVoltage] = useState(12); // V
  const [resistance, setResistance] = useState(6); // Ohm

  const current = voltage / resistance; // A
  const conductanceMs = (1 / resistance) * 1000; // mS
  const power = voltage * current; // W

  // SVG-Plot I(U) für U in [0, 24] V, I in [0, 6] A
  const W = 440;
  const H = 220;
  const padL = 46;
  const padR = 18;
  const padT = 16;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const maxU = 24;
  const maxI = 6;
  const xOf = (u: number) => padL + (u / maxU) * innerW;
  const yOf = (i: number) => padT + innerH - (Math.min(maxI, Math.max(0, i)) / maxI) * innerH;

  // Linie für aktuelles R bis an den Plotrand
  const endU = Math.min(maxU, maxI * resistance);
  const endI = endU / resistance;
  const clampedI = Math.min(maxI, current);

  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-slate-950/90 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sliders className="h-4 w-4 text-indigo-400" />
          Interaktiv: Ohmsches Gesetz (U = R · I) &amp; I(U)-Kennlinie
        </div>
        <button
          type="button"
          onClick={() => {
            setVoltage(12);
            setResistance(6);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-400 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      {/* Slider */}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Spannung U</span>
            <span className="font-mono font-bold text-amber-300">{fmt(voltage, 1)} V</span>
          </div>
          <input
            type="range"
            min={0}
            max={24}
            step={0.5}
            value={voltage}
            onChange={(e) => setVoltage(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            <span>0 V</span>
            <span>12 V</span>
            <span>24 V</span>
          </div>
        </label>

        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Widerstand R</span>
            <span className="font-mono font-bold text-indigo-300">{fmt(resistance, 1)} Ω</span>
          </div>
          <input
            type="range"
            min={1}
            max={50}
            step={0.5}
            value={resistance}
            onChange={(e) => setResistance(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            <span>1 Ω (steil)</span>
            <span>25 Ω</span>
            <span>50 Ω (flach)</span>
          </div>
        </label>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
          <div className="text-[11px] text-slate-400">Strom I = U / R</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-emerald-400">
            {current >= 1 ? `${fmt(current, 2)} A` : `${fmt(current * 1000, 0)} mA`}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
          <div className="text-[11px] text-slate-400">Leistung P = U · I</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-rose-400">{fmt(power, 1)} W</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
          <div className="text-[11px] text-slate-400">Leitwert G = 1 / R</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-sky-400">
            {fmt(conductanceMs, 1)} mS
          </div>
        </div>
      </div>

      {/* SVG Kennlinie + Schaltkreis */}
      <div className="grid gap-4 md:grid-cols-12 items-center">
        <div className="md:col-span-8 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
            {/* Gitter */}
            {[0, 2, 4, 6].map((iv) => (
              <g key={`i-${iv}`}>
                <line x1={padL} y1={yOf(iv)} x2={W - padR} y2={yOf(iv)} stroke="#1e293b" strokeWidth="1" />
                <text x={padL - 8} y={yOf(iv) + 4} textAnchor="end" className="fill-slate-400 text-[10px]">
                  {iv} A
                </text>
              </g>
            ))}
            {[0, 6, 12, 18, 24].map((uv) => (
              <g key={`u-${uv}`}>
                <line x1={xOf(uv)} y1={padT} x2={xOf(uv)} y2={H - padB} stroke="#1e293b" strokeWidth="1" />
                <text x={xOf(uv)} y={H - padB + 15} textAnchor="middle" className="fill-slate-400 text-[10px]">
                  {uv} V
                </text>
              </g>
            ))}

            {/* Referenzgeraden */}
            {[4, 10, 24].map((refR) => {
              const ru = Math.min(maxU, maxI * refR);
              return (
                <line
                  key={refR}
                  x1={xOf(0)}
                  y1={yOf(0)}
                  x2={xOf(ru)}
                  y2={yOf(ru / refR)}
                  stroke="#334155"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
              );
            })}

            {/* Leistungsfläche P = U * I */}
            <rect
              x={xOf(0)}
              y={yOf(clampedI)}
              width={Math.max(0, xOf(voltage) - xOf(0))}
              height={Math.max(0, yOf(0) - yOf(clampedI))}
              fill="rgba(244, 63, 94, 0.14)"
              stroke="rgba(244, 63, 94, 0.4)"
              strokeDasharray="3 3"
            />

            {/* Aktuelle Kennlinie I = U / R */}
            <line
              x1={xOf(0)}
              y1={yOf(0)}
              x2={xOf(endU)}
              y2={yOf(endI)}
              stroke="#818cf8"
              strokeWidth="2.8"
            />

            {/* Arbeitspunkt */}
            <circle
              cx={xOf(voltage)}
              cy={yOf(clampedI)}
              r={6}
              fill={current > maxI ? '#f43f5e' : '#34d399'}
              stroke="#0f172a"
              strokeWidth="2"
            />
            <text
              x={Math.min(W - 95, xOf(voltage) + 10)}
              y={Math.max(padT + 14, yOf(clampedI) - 8)}
              className="fill-emerald-300 text-[11px] font-mono font-semibold"
            >
              ({fmt(voltage, 1)} V | {fmt(current, 2)} A)
            </text>

            {/* Achsenbeschriftung */}
            <text x={W / 2 + 12} y={H - 4} textAnchor="middle" className="fill-slate-400 text-[11px]">
              Spannung U (V) — Steigung der Geraden = G = 1/R
            </text>
          </svg>
        </div>

        {/* Mini-Schaltbild */}
        <div className="md:col-span-4 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <svg viewBox="0 0 180 180" className="w-full">
            {/* Leitungsrahmen */}
            <rect x="34" y="30" width="112" height="120" rx="4" fill="none" stroke="#64748b" strokeWidth="2" />
            {/* Spannungsquelle links */}
            <circle cx="34" cy="90" r="18" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.2" />
            <line x1="34" y1="72" x2="34" y2="108" stroke="#f59e0b" strokeWidth="1.8" />
            <text x="10" y="94" className="fill-amber-300 text-[11px] font-mono">
              U
            </text>
            <text x="34" y="124" textAnchor="middle" className="fill-amber-200 text-[10px] font-mono">
              {fmt(voltage, 1)}V
            </text>

            {/* Widerstand rechts */}
            <rect
              x="136"
              y="66"
              width="20"
              height="48"
              rx="3"
              fill={power > 40 ? 'rgba(244,63,94,0.35)' : 'rgba(99,102,241,0.22)'}
              stroke={power > 40 ? '#fb7185' : '#818cf8'}
              strokeWidth="2.2"
            />
            <text x="146" y="130" textAnchor="middle" className="fill-indigo-200 text-[10px] font-mono">
              {fmt(resistance, 1)}Ω
            </text>

            {/* Dynamischer Strompfeil oben */}
            <line
              x1="64"
              y1="30"
              x2="112"
              y2="30"
              stroke="#34d399"
              strokeWidth={Math.min(6, Math.max(1.8, 1.5 + current * 0.9))}
            />
            <polygon points="118,30 108,24 108,36" fill="#34d399" />
            <text x="90" y="20" textAnchor="middle" className="fill-emerald-300 text-[11px] font-mono font-bold">
              I = {fmt(current, 2)} A
            </text>

            <text x="90" y="168" textAnchor="middle" className="fill-rose-300 text-[11px] font-mono">
              P = {fmt(power, 1)} W
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2) BELASTETER SPANNUNGSTEILER / POTENTIOMETER-KENNLINIE U2(k)
 * ========================================================================== */
const VoltageDividerWidget: React.FC = () => {
  const [u0, setU0] = useState(30); // V
  const [rGes, setRGes] = useState(10); // kOhm
  const [k, setK] = useState(0.4); // 0..1
  const [rB, setRB] = useState(10); // kOhm
  const [unloaded, setUnloaded] = useState(false);

  const calcU2 = (pos: number) => {
    if (pos <= 0) return 0;
    if (pos >= 1) return u0;
    if (unloaded) return pos * u0;
    return (u0 * pos * rB) / (rB + pos * (1 - pos) * rGes);
  };

  const u2 = calcU2(k);
  const u2Ideal = k * u0;
  const deltaU = u2Ideal - u2;
  const r2 = k * rGes;
  const r1 = (1 - k) * rGes;

  // Ströme in mA (da U in V und R in kOhm!)
  const iB = unloaded ? 0 : u2 / rB;
  const i2 = r2 > 1e-6 ? u2 / r2 : 0;
  const i1 = r1 > 1e-6 ? (u0 - u2) / r1 : i2 + iB;

  // SVG-Plot U2(k) für k in [0, 1]
  const W = 440;
  const H = 220;
  const padL = 46;
  const padR = 18;
  const padT = 16;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const xOf = (kv: number) => padL + kv * innerW;
  const yOf = (uv: number) => padT + innerH - (uv / u0) * innerH;

  const curvePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const kv = i / 40;
      const uv = unloaded ? kv * u0 : (u0 * kv * rB) / (rB + kv * (1 - kv) * rGes);
      pts.push(`${i === 0 ? 'M' : 'L'} ${xOf(kv).toFixed(1)} ${yOf(uv).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [u0, rGes, rB, unloaded]);

  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-slate-950/90 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sliders className="h-4 w-4 text-indigo-400" />
          Interaktiv: Kennlinie U₂(k) des belasteten Spannungsteilers
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUnloaded((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              unloaded
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
            }`}
          >
            {unloaded ? 'Leerlauf aktiv (R_B → ∞)' : 'Leerlauf simulieren'}
          </button>
          <button
            type="button"
            onClick={() => {
              setU0(30);
              setRGes(10);
              setK(0.4);
              setRB(10);
              setUnloaded(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" /> Übung Aufg. 9
          </button>
        </div>
      </div>

      {/* 4 Slider */}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Eingangsspannung U₀</span>
            <span className="font-mono font-bold text-amber-300">{fmt(u0, 0)} V</span>
          </div>
          <input type="range" min={5} max={30} step={1} value={u0} onChange={(e) => setU0(Number(e.target.value))} className="w-full accent-amber-400" />
        </label>

        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Potentiometer R = R₁ + R₂</span>
            <span className="font-mono font-bold text-indigo-300">{fmt(rGes, 1)} kΩ</span>
          </div>
          <input type="range" min={1} max={20} step={0.5} value={rGes} onChange={(e) => setRGes(Number(e.target.value))} className="w-full accent-indigo-500" />
        </label>

        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Schleiferstellung k = x/L</span>
            <span className="font-mono font-bold text-cyan-300">{fmt(k, 2)} ({Math.round(k * 100)} %)</span>
          </div>
          <input type="range" min={0} max={1} step={0.02} value={k} onChange={(e) => setK(Number(e.target.value))} className="w-full accent-cyan-400" />
        </label>

        <label className={`block rounded-xl border border-slate-800 bg-slate-900/70 p-3 ${unloaded ? 'opacity-45' : ''}`}>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Lastwiderstand R_B</span>
            <span className="font-mono font-bold text-rose-300">
              {unloaded ? '∞ (offen)' : `${fmt(rB, 1)} kΩ`}
            </span>
          </div>
          <input
            type="range"
            min={0.5}
            max={50}
            step={0.5}
            disabled={unloaded}
            value={rB}
            onChange={(e) => setRB(Number(e.target.value))}
            className="w-full accent-rose-400"
          />
        </label>
      </div>

      {/* Live-Kennwerte */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="text-[11px] text-slate-400">Ausgang U₂</div>
          <div className="font-mono text-base font-bold text-cyan-300">{fmt(u2, 2)} V</div>
          <div className="text-[10px] text-slate-500">Leerlauf: {fmt(u2Ideal, 2)} V</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="text-[11px] text-slate-400">Einbruch ΔU</div>
          <div className={`font-mono text-base font-bold ${deltaU > 1 ? 'text-rose-400' : 'text-emerald-400'}`}>
            -{fmt(deltaU, 2)} V
          </div>
          <div className="text-[10px] text-slate-500">
            R₁={fmt(r1, 1)} / R₂={fmt(r2, 1)} kΩ
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="text-[11px] text-slate-400">Gesamtstrom I₁</div>
          <div className="font-mono text-base font-bold text-amber-300">{fmt(i1, 2)} mA</div>
          <div className="text-[10px] text-slate-500">Knoten: I₁ = I₂ + I_B</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="text-[11px] text-slate-400">Quer- / Laststrom</div>
          <div className="font-mono text-xs font-bold text-emerald-300 mt-1">
            I₂={fmt(i2, 2)} · I_B={fmt(iB, 2)} mA
          </div>
          <div className="text-[10px] text-slate-500">R_B / R = {unloaded ? '∞' : fmt(rB / rGes, 2)}</div>
        </div>
      </div>

      {/* Kennlinie SVG */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>Belastungskennlinie U₂(k)</span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-4 border-t border-dashed border-slate-400" /> Leerlauf (ideal)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-4 bg-cyan-400" /> Belastet (R_B)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-400" /> Spannungsabfall ΔU
            </span>
          </div>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const uv = frac * u0;
            return (
              <g key={`y-${frac}`}>
                <line x1={padL} y1={yOf(uv)} x2={W - padR} y2={yOf(uv)} stroke="#1e293b" strokeWidth="1" />
                <text x={padL - 8} y={yOf(uv) + 4} textAnchor="end" className="fill-slate-400 text-[10px]">
                  {fmt(uv, 0)} V
                </text>
              </g>
            );
          })}
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map((kv) => (
            <g key={`x-${kv}`}>
              <line x1={xOf(kv)} y1={padT} x2={xOf(kv)} y2={H - padB} stroke="#1e293b" strokeWidth="1" />
              <text x={xOf(kv)} y={H - padB + 15} textAnchor="middle" className="fill-slate-400 text-[10px]">
                {fmt(kv, 1)}
              </text>
            </g>
          ))}

          {/* Ideale Leerlaufgerade */}
          <line
            x1={xOf(0)}
            y1={yOf(0)}
            x2={xOf(1)}
            y2={yOf(u0)}
            stroke="#94a3b8"
            strokeDasharray="5 4"
            strokeWidth="1.5"
          />

          {/* Belastete Kurve */}
          <path d={curvePath} fill="none" stroke="#22d3ee" strokeWidth="2.8" />

          {/* Belastungsfehler ΔU bei aktuellem k */}
          {deltaU > 0.05 && (
            <line
              x1={xOf(k)}
              y1={yOf(u2Ideal)}
              x2={xOf(k)}
              y2={yOf(u2)}
              stroke="#fb7185"
              strokeWidth="3"
            />
          )}

          {/* Arbeitspunkte */}
          <circle cx={xOf(k)} cy={yOf(u2Ideal)} r={4} fill="#94a3b8" />
          <circle cx={xOf(k)} cy={yOf(u2)} r={6} fill="#22d3ee" stroke="#0f172a" strokeWidth="2" />

          <text x={W / 2 + 10} y={H - 4} textAnchor="middle" className="fill-slate-400 text-[11px]">
            Schleiferstellung k = R₂ / (R₁ + R₂)
          </text>
        </svg>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3) PLATTENKONDENSATOR & DIELEKTRIKUM (U = konst. vs Q = konst.)
 * ========================================================================== */
const CapacitorDielectricWidget: React.FC = () => {
  const [connected, setConnected] = useState(false); // false = Quelle abgetrennt (Q = konst.)
  const [epsR, setEpsR] = useState(4);
  const [distMm, setDistMm] = useState(1.0);
  const [uStart, setUStart] = useState(100);

  // Ausgangszustand: eps_r0 = 1, d0 = 1 mm, A = 0.01 m² (100 cm²)
  const eps0 = 8.854e-12;
  const area = 0.01;
  const c0 = (eps0 * area) / 1e-3; // 88.54 pF
  const q0 = c0 * uStart;
  const d0Field = q0 / area;
  const e0 = uStart / 1e-3;
  const w0 = 0.5 * c0 * uStart * uStart;

  const cNow = (eps0 * epsR * area) / (distMm * 1e-3);
  const uNow = connected ? uStart : q0 / cNow;
  const qNow = connected ? cNow * uStart : q0;
  const dField = qNow / area;
  const eNow = uNow / (distMm * 1e-3);
  const wNow = 0.5 * cNow * uNow * uNow;

  const trend = (now: number, base: number) => {
    const ratio = now / base;
    if (Math.abs(ratio - 1) < 0.01) return { label: '= konstant', cls: 'text-slate-300 bg-slate-800' };
    if (ratio > 1) return { label: `↑ ${fmt(ratio, 2)}×`, cls: 'text-emerald-300 bg-emerald-500/15' };
    return { label: `↓ ${fmt(ratio, 2)}×`, cls: 'text-amber-300 bg-amber-500/15' };
  };

  const gapPx = 28 + distMm * 18;
  const topY = 85 - gapPx / 2;
  const botY = 85 + gapPx / 2;
  const lineCount = Math.max(3, Math.min(11, Math.round(5 * (eNow / e0))));

  const cards = [
    { name: 'Kapazität C', val: `${fmt(cNow * 1e12, 0)} pF`, tr: trend(cNow, c0) },
    { name: 'Spannung U', val: `${fmt(uNow, 1)} V`, tr: trend(uNow, uStart) },
    { name: 'Ladung Q', val: `${fmt(qNow * 1e9, 2)} nC`, tr: trend(qNow, q0) },
    { name: 'Flussdichte D', val: `${fmt(dField * 1e6, 2)} µC/m²`, tr: trend(dField, d0Field) },
    { name: 'Feldstärke E', val: `${fmt(eNow / 1000, 1)} kV/m`, tr: trend(eNow, e0) },
    { name: 'Energie W', val: `${fmt(wNow * 1e6, 2)} µJ`, tr: trend(wNow, w0) },
  ];

  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-slate-950/90 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sliders className="h-4 w-4 text-indigo-400" />
          Interaktiv: Plattenkondensator &amp; Dielektrikum
        </div>
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
          <button
            type="button"
            onClick={() => setConnected(false)}
            className={`rounded-lg px-3 py-1 font-semibold transition ${
              !connected ? 'bg-indigo-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Quelle getrennt (Q = konst.)
          </button>
          <button
            type="button"
            onClick={() => setConnected(true)}
            className={`rounded-lg px-3 py-1 font-semibold transition ${
              connected ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Quelle dran (U = konst.)
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Dielektrikum ε_r</span>
            <span className="font-mono font-bold text-cyan-300">{fmt(epsR, 1)}</span>
          </div>
          <input type="range" min={1} max={8} step={0.5} value={epsR} onChange={(e) => setEpsR(Number(e.target.value))} className="w-full accent-cyan-400" />
        </label>
        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Abstand d</span>
            <span className="font-mono font-bold text-indigo-300">{fmt(distMm, 1)} mm</span>
          </div>
          <input type="range" min={0.5} max={3.0} step={0.1} value={distMm} onChange={(e) => setDistMm(Number(e.target.value))} className="w-full accent-indigo-500" />
        </label>
        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Ladespannung U₀</span>
            <span className="font-mono font-bold text-amber-300">{uStart} V</span>
          </div>
          <input type="range" min={20} max={200} step={10} value={uStart} onChange={(e) => setUStart(Number(e.target.value))} className="w-full accent-amber-400" />
        </label>
      </div>

      {/* Platten-SVG */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <svg viewBox="0 0 420 170" className="w-full max-h-44">
          {/* Dielektrikum */}
          {epsR > 1 && (
            <rect
              x="120"
              y={topY + 8}
              width="180"
              height={Math.max(8, botY - topY - 12)}
              rx="4"
              fill={`rgba(34, 211, 238, ${Math.min(0.45, 0.08 + epsR * 0.045)})`}
              stroke="rgba(34, 211, 238, 0.5)"
              strokeDasharray="4 3"
            />
          )}
          {/* Feldlinien */}
          {Array.from({ length: lineCount }).map((_, idx) => {
            const x = 135 + (idx / Math.max(1, lineCount - 1)) * 150;
            return (
              <g key={idx}>
                <line x1={x} y1={topY + 8} x2={x} y2={botY - 6} stroke="#818cf8" strokeWidth="1.5" />
                <polygon points={`${x},${botY - 3} ${x - 3.5},${botY - 10} ${x + 3.5},${botY - 10}`} fill="#818cf8" />
              </g>
            );
          })}
          {/* Obere und untere Platte */}
          <rect x="110" y={topY} width="200" height="8" rx="3" fill="#f59e0b" />
          <rect x="110" y={botY} width="200" height="8" rx="3" fill="#38bdf8" />
          <text x="102" y={topY + 7} textAnchor="end" className="fill-amber-300 text-[11px] font-mono">
            +Q
          </text>
          <text x="102" y={botY + 7} textAnchor="end" className="fill-sky-300 text-[11px] font-mono">
            -Q
          </text>
          {/* Quellen-Status */}
          <text x="330" y="75" className="fill-slate-300 text-[11px] font-semibold">
            {connected ? 'Quelle verbunden' : 'Quelle abgetrennt'}
          </text>
          <text x="330" y="92" className="fill-slate-400 text-[10px]">
            {connected ? 'Ladung fließt nach' : 'Ladung eingesperrt'}
          </text>
          <text x="210" y="160" textAnchor="middle" className="fill-slate-400 text-[10px]">
            Vergleich immer relativ zum Vakuum-Startzustand (ε_r = 1, d = 1,0 mm)
          </text>
        </svg>
      </div>

      {/* 6 Kennwerte */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {cards.map((c) => (
          <div key={c.name} className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] text-slate-400">{c.name}</span>
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono font-semibold ${c.tr.cls}`}>
                {c.tr.label}
              </span>
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-white">{c.val}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
 * 4) GAUSSSCHE ZAHLENEBENE & POLARFORM (Mathe 1)
 * ========================================================================== */
const ComplexPlaneWidget: React.FC = () => {
  const [a, setA] = useState(-1);
  const [b, setB] = useState(1);

  const r = Math.hypot(a, b);
  const phi = a === 0 && b === 0 ? 0 : Math.atan2(b, a); // exakt in (-pi, pi]
  const deg = (phi * 180) / Math.PI;

  const quadrantRule =
    a > 0
      ? '1. / 4. Quadrant (a > 0): φ = arctan(b / a) — keine Korrektur nötig!'
      : a < 0 && b >= 0
      ? '2. Quadrant (a < 0, b ≥ 0): φ = arctan(b / a) + π (Korrektur +180°!)'
      : a < 0 && b < 0
      ? '3. Quadrant (a < 0, b < 0): φ = arctan(b / a) − π (Korrektur −180°!)'
      : b > 0
      ? 'Positive Imaginärachse (a = 0, b > 0): φ = +π/2 (+90°)'
      : b < 0
      ? 'Negative Imaginärachse (a = 0, b < 0): φ = −π/2 (−90°)'
      : 'Ursprung (z = 0): r = 0, φ = 0';

  const S = 260;
  const cx = S / 2;
  const cy = S / 2;
  const scale = 22; // 5 Einheiten = 110 px
  const px = cx + a * scale;
  const py = cy - b * scale;
  const conjY = cy + b * scale;

  // Winkelbogen
  const arcR = Math.min(34, r * scale * 0.6);
  const arcEndX = cx + arcR * Math.cos(phi);
  const arcEndY = cy - arcR * Math.sin(phi);
  const largeArc = Math.abs(phi) > Math.PI ? 1 : 0;
  const sweep = phi >= 0 ? 0 : 1;

  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-slate-950/90 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sliders className="h-4 w-4 text-indigo-400" />
          Interaktiv: Gaußsche Ebene &amp; Polarform
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {[
            { label: '-1 + i', a: -1, b: 1 },
            { label: '1 - i', a: 1, b: -1 },
            { label: '-2 - 2i', a: -2, b: -2 },
            { label: '3i', a: 0, b: 3 },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setA(p.a);
                setB(p.b);
              }}
              className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 font-mono text-slate-300 hover:border-indigo-500/50 hover:text-white"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-12 items-center">
        <div className="md:col-span-5 flex justify-center rounded-xl border border-slate-800 bg-slate-900/60 p-2">
          <svg viewBox={`0 0 ${S} ${S}`} className="w-full max-w-[260px]">
            {/* Gitter */}
            {[-4, -2, 2, 4].map((v) => (
              <g key={v}>
                <line x1={cx + v * scale} y1={14} x2={cx + v * scale} y2={S - 14} stroke="#1e293b" strokeWidth="1" />
                <line x1={14} y1={cy - v * scale} x2={S - 14} y2={cy - v * scale} stroke="#1e293b" strokeWidth="1" />
              </g>
            ))}
            {/* Achsen */}
            <line x1={12} y1={cy} x2={S - 12} y2={cy} stroke="#64748b" strokeWidth="1.5" />
            <line x1={cx} y1={12} x2={cx} y2={S - 12} stroke="#64748b" strokeWidth="1.5" />
            <text x={S - 14} y={cy - 6} textAnchor="end" className="fill-slate-400 text-[10px]">
              Re
            </text>
            <text x={cx + 6} y={22} className="fill-slate-400 text-[10px]">
              Im
            </text>

            {/* Kreis mit Radius r */}
            {r > 0 && (
              <circle cx={cx} cy={cy} r={r * scale} fill="none" stroke="#334155" strokeDasharray="3 3" strokeWidth="1" />
            )}

            {/* Winkelbogen */}
            {r > 0.2 && Math.abs(phi) > 0.02 && (
              <path
                d={`M ${cx + arcR} ${cy} A ${arcR} ${arcR} 0 ${largeArc} ${sweep} ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)}`}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.2"
              />
            )}

            {/* Konjugierte Zahl z_bar */}
            {b !== 0 && (
              <g opacity="0.55">
                <line x1={cx} y1={cy} x2={px} y2={conjY} stroke="#38bdf8" strokeDasharray="4 3" strokeWidth="1.8" />
                <circle cx={px} cy={conjY} r={4} fill="#38bdf8" />
                <text x={px + 6} y={conjY + 4} className="fill-sky-300 text-[10px] font-mono">
                  z̄
                </text>
              </g>
            )}

            {/* Zeiger z */}
            <line x1={cx} y1={cy} x2={px} y2={py} stroke="#818cf8" strokeWidth="2.8" />
            <circle cx={px} cy={py} r={5.5} fill="#818cf8" stroke="#0f172a" strokeWidth="2" />
            <text x={Math.min(S - 24, px + 8)} y={Math.max(18, py - 6)} className="fill-white text-[11px] font-mono font-bold">
              z
            </text>
          </svg>
        </div>

        <div className="md:col-span-7 space-y-3">
          <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-300">Realteil a = Re(z)</span>
              <span className="font-mono font-bold text-indigo-300">{fmt(a, 1)}</span>
            </div>
            <input type="range" min={-5} max={5} step={0.5} value={a} onChange={(e) => setA(Number(e.target.value))} className="w-full accent-indigo-500" />
          </label>

          <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-300">Imaginärteil b = Im(z)</span>
              <span className="font-mono font-bold text-cyan-300">{fmt(b, 1)}</span>
            </div>
            <input type="range" min={-5} max={5} step={0.5} value={b} onChange={(e) => setB(Number(e.target.value))} className="w-full accent-cyan-400" />
          </label>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <div className="text-slate-400">Kartesisch &amp; Betrag</div>
              <div className="mt-1 font-mono font-bold text-white">
                z = {fmt(a, 1)} {b >= 0 ? '+' : '−'} {fmt(Math.abs(b), 1)}i
              </div>
              <div className="font-mono text-emerald-300">r = |z| = {fmt(r, 3)}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <div className="text-slate-400">Hauptwinkel φ ∈ (-π, π]</div>
              <div className="mt-1 font-mono font-bold text-amber-300">
                {fmt(phi, 3)} rad ({fmt(deg, 1)}°)
              </div>
              <div className="font-mono text-slate-300">
                ≈ {fmt(phi / Math.PI, 2)}·π
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {quadrantRule}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5) PYTHON FLOOR-DIVISION (// vs / vs int() vs %) AUF DEM ZAHLENSTRAHL
 * ========================================================================== */
const PythonFloorDivWidget: React.FC = () => {
  const [a, setA] = useState(-7);
  const [b, setB] = useState(2);

  const exact = a / b;
  const floorDiv = Math.floor(exact);
  const mod = a - floorDiv * b;
  const truncInt = Math.trunc(exact);

  // Zahlenstrahl um exact
  const minTick = Math.floor(exact) - 2;
  const maxTick = Math.ceil(exact) + 2;
  const span = Math.max(1, maxTick - minTick);
  const W = 440;
  const pad = 28;
  const xOf = (v: number) => pad + ((v - minTick) / span) * (W - 2 * pad);

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-slate-950/90 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sliders className="h-4 w-4 text-emerald-400" />
          Interaktiv: Python-Zahlenstrahl für <code className="text-emerald-300">//</code>, <code className="text-amber-300">int()</code> &amp; <code className="text-cyan-300">%</code>
        </div>
        <div className="flex gap-1.5 text-[11px]">
          {[
            [-7, 2],
            [7, 2],
            [-10, 3],
            [-1, 4],
          ].map(([pa, pb]) => (
            <button
              key={`${pa}/${pb}`}
              type="button"
              onClick={() => {
                setA(pa);
                setB(pb);
              }}
              className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 font-mono text-slate-300 hover:border-emerald-500/50 hover:text-white"
            >
              {pa} // {pb}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Dividend a</span>
            <span className="font-mono font-bold text-white">{a}</span>
          </div>
          <input type="range" min={-15} max={15} step={1} value={a} onChange={(e) => setA(Number(e.target.value))} className="w-full accent-emerald-400" />
        </label>
        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Divisor b</span>
            <span className="font-mono font-bold text-white">{b}</span>
          </div>
          <input type="range" min={1} max={7} step={1} value={b} onChange={(e) => setB(Number(e.target.value))} className="w-full accent-indigo-400" />
        </label>
      </div>

      {/* Zahlenstrahl SVG */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <svg viewBox={`0 0 ${W} 105`} className="w-full">
          <line x1={pad - 12} y1="56" x2={W - pad + 12} y2="56" stroke="#64748b" strokeWidth="2" />
          <polygon points={`${pad - 16},56 ${pad - 8},51 ${pad - 8},61`} fill="#64748b" />
          <polygon points={`${W - pad + 16},56 ${W - pad + 8},51 ${W - pad + 8},61`} fill="#64748b" />

          {Array.from({ length: span + 1 }).map((_, idx) => {
            const val = minTick + idx;
            const x = xOf(val);
            return (
              <g key={val}>
                <line x1={x} y1="49" x2={x} y2="63" stroke="#94a3b8" strokeWidth="1.5" />
                <text x={x} y="79" textAnchor="middle" className="fill-slate-400 text-[11px] font-mono">
                  {val}
                </text>
              </g>
            );
          })}

          {/* Pfeil von exact nach floorDiv (nach links!) */}
          {exact !== floorDiv && (
            <path
              d={`M ${xOf(exact)} 46 Q ${(xOf(exact) + xOf(floorDiv)) / 2} 22 ${xOf(floorDiv) + 4} 46`}
              fill="none"
              stroke="#34d399"
              strokeWidth="2.2"
              strokeDasharray="4 2"
            />
          )}

          {/* Marker int(a/b) */}
          <circle cx={xOf(truncInt)} cy="56" r={6} fill="#f59e0b" opacity="0.85" />
          {/* Marker a // b */}
          <circle cx={xOf(floorDiv)} cy="56" r={7} fill="#34d399" stroke="#0f172a" strokeWidth="2" />
          {/* Marker exact a / b */}
          <circle cx={xOf(exact)} cy="56" r={5} fill="#818cf8" stroke="#0f172a" strokeWidth="1.5" />

          <text x={xOf(floorDiv)} y="20" textAnchor="middle" className="fill-emerald-300 text-[11px] font-mono font-bold">
            // → {floorDiv}
          </text>
          {truncInt !== floorDiv && (
            <text x={xOf(truncInt)} y="97" textAnchor="middle" className="fill-amber-300 text-[10px] font-mono">
              int() → {truncInt}
            </text>
          )}
        </svg>
      </div>

      {/* Live-Ergebnisse */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono text-xs">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="text-slate-400">{a} / {b}</div>
          <div className="mt-1 text-base font-bold text-indigo-300">{fmt(exact, 2)}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5">
          <div className="text-emerald-200">{a} // {b}</div>
          <div className="mt-1 text-base font-bold text-emerald-300">{floorDiv}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="text-slate-400">{a} % {b}</div>
          <div className="mt-1 text-base font-bold text-cyan-300">{mod}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="text-slate-400">int({a} / {b})</div>
          <div className="mt-1 text-base font-bold text-amber-300">{truncInt}</div>
        </div>
      </div>
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-center font-mono text-xs text-slate-300">
        Probe: ({floorDiv}) * {b} + ({mod}) == <strong className="text-emerald-300">{floorDiv * b + mod}</strong> (== a)
      </div>
    </div>
  );
};

/* ============================================================================
 * 6) GENERISCHER FORMULA-EXPLORER (rein über guides.json konfigurierbar!)
 * ========================================================================== */
const FormulaExplorerWidget: React.FC<{ config: InteractiveWidgetConfig }> = ({ config }) => {
  const sliders = config.sliders ?? [];
  const outputs = config.outputs ?? [];
  const plot = config.plot;

  const [values, setValues] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const s of sliders) init[s.id] = s.default;
    return init;
  });

  const reset = () => {
    const init: Record<string, number> = {};
    for (const s of sliders) init[s.id] = s.default;
    setValues(init);
  };

  const plotData = useMemo(() => {
    if (!plot) return null;
    const steps = 60;
    const pts: { x: number; y: number }[] = [];
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i <= steps; i++) {
      const x = plot.xMin + (i / steps) * (plot.xMax - plot.xMin);
      const y = evalMathExpr(plot.expr, { ...values, [plot.xVar]: x });
      if (Number.isFinite(y)) {
        pts.push({ x, y });
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    const refVal = plot.refExpr ? evalMathExpr(plot.refExpr, values) : NaN;
    if (Number.isFinite(refVal)) {
      minY = Math.min(minY, refVal);
      maxY = Math.max(maxY, refVal);
    }
    if (!Number.isFinite(minY) || !Number.isFinite(maxY)) return null;
    const yLo = Math.min(0, minY);
    const yHi = maxY === yLo ? yLo + 1 : maxY * 1.1;
    return { pts, refVal, yLo, yHi };
  }, [plot, values]);

  const W = 440;
  const H = 205;
  const padL = 50;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-slate-950/90 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sliders className="h-4 w-4 text-indigo-400" />
            {config.title || 'Interaktiver Formel-Explorer'}
          </div>
          {config.description && <p className="mt-0.5 text-xs text-slate-400">{config.description}</p>}
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-400 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      {/* Slider */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sliders.map((s) => (
          <label key={s.id} className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-300">{s.label}</span>
              <span className="font-mono font-bold text-indigo-300">
                {fmt(values[s.id] ?? s.default, s.step < 1 ? 2 : 0)}
                {s.unit ? ` ${s.unit}` : ''}
              </span>
            </div>
            <input
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={values[s.id] ?? s.default}
              onChange={(e) => setValues((prev) => ({ ...prev, [s.id]: Number(e.target.value) }))}
              className="w-full accent-indigo-500"
            />
          </label>
        ))}
      </div>

      {/* Outputs */}
      {outputs.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          {outputs.map((o) => {
            const val = evalMathExpr(o.expr, values);
            return (
              <div key={o.label} className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                <div className="text-[11px] text-slate-400">{o.label}</div>
                <div className="mt-0.5 font-mono text-base font-bold text-emerald-300">
                  {fmt(val, o.decimals ?? 2)}
                  {o.unit ? ` ${o.unit}` : ''}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Plot */}
      {plot && plotData && (() => {
        const xOf = (x: number) => padL + ((x - plot.xMin) / (plot.xMax - plot.xMin)) * innerW;
        const yOf = (y: number) => padT + innerH - ((y - plotData.yLo) / (plotData.yHi - plotData.yLo)) * innerH;
        const dPath = plotData.pts
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.x).toFixed(1)} ${yOf(p.y).toFixed(1)}`)
          .join(' ');
        const hlX = plot.highlightX && plot.highlightX in values ? values[plot.highlightX] : NaN;
        const hlY = Number.isFinite(hlX) ? evalMathExpr(plot.expr, { ...values, [plot.xVar]: hlX }) : NaN;

        return (
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
              {[0, 0.5, 1].map((frac) => {
                const yv = plotData.yLo + frac * (plotData.yHi - plotData.yLo);
                return (
                  <g key={frac}>
                    <line x1={padL} y1={yOf(yv)} x2={W - padR} y2={yOf(yv)} stroke="#1e293b" strokeWidth="1" />
                    <text x={padL - 8} y={yOf(yv) + 4} textAnchor="end" className="fill-slate-400 text-[10px]">
                      {yv >= 1000 ? `${(yv / 1000).toFixed(1)}k` : fmt(yv, 1)}
                    </text>
                  </g>
                );
              })}

              {Number.isFinite(plotData.refVal) && (
                <g>
                  <line
                    x1={padL}
                    y1={yOf(plotData.refVal)}
                    x2={W - padR}
                    y2={yOf(plotData.refVal)}
                    stroke="#34d399"
                    strokeDasharray="5 4"
                    strokeWidth="1.5"
                  />
                  {plot.refLabel && (
                    <text
                      x={W - padR - 4}
                      y={yOf(plotData.refVal) - 5}
                      textAnchor="end"
                      className="fill-emerald-300 text-[10px]"
                    >
                      {plot.refLabel}
                    </text>
                  )}
                </g>
              )}

              <path d={dPath} fill="none" stroke="#818cf8" strokeWidth="2.6" />

              {Number.isFinite(hlX) && Number.isFinite(hlY) && (
                <g>
                  <line
                    x1={xOf(hlX)}
                    y1={yOf(hlY)}
                    x2={xOf(hlX)}
                    y2={H - padB}
                    stroke="#f59e0b"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                  <circle cx={xOf(hlX)} cy={yOf(hlY)} r={5.5} fill="#f59e0b" stroke="#0f172a" strokeWidth="2" />
                </g>
              )}

              <text x={padL} y={H - padB + 15} className="fill-slate-400 text-[10px]">
                {plot.xMin}
              </text>
              <text x={W - padR} y={H - padB + 15} textAnchor="end" className="fill-slate-400 text-[10px]">
                {plot.xMax}
              </text>
              <text x={W / 2 + 12} y={H - 4} textAnchor="middle" className="fill-slate-400 text-[11px]">
                {plot.xLabel} → {plot.yLabel}
              </text>
            </svg>
          </div>
        );
      })()}
    </div>
  );
};

/* ============================================================================
 * 7) GRENZFLÄCHE ZWEIER MEDIEN (JSON-konfigurierbar: κ/J/E, εᵣ/D/E, μᵣ/B/H)
 * ========================================================================== */
const CurrentBoundaryWidget: React.FC<{ config?: InteractiveWidgetConfig }> = ({ config }) => {
  const bc = config?.boundaryConfig;
  const title = bc?.title || config?.title || 'Interaktiv: Grenzfläche zweier Leiter (κ₁ ≠ κ₂)';
  const matSym = bc?.materialSymbol ?? 'κ';
  const matUnit = bc?.materialUnit ?? 'S/m';
  const matUnitStr = matUnit ? ` ${matUnit}` : '';
  const matMin = bc?.materialMin ?? 1;
  const matMax = bc?.materialMax ?? 50;
  const matStep = bc?.materialStep ?? 1;
  const defM1 = bc?.defaultM1 ?? 5;
  const defM2 = bc?.defaultM2 ?? 20;
  const defA1 = bc?.defaultAlpha1 ?? 30;
  const fluxSym = bc?.fluxSymbol ?? 'J';
  const fluxLabel = bc?.fluxLabel ?? 'Stromdichte';
  const fluxUnit = bc?.fluxUnit ?? 'A/m²';
  const fieldSym = bc?.fieldSymbol ?? 'E';
  const fieldLabel = bc?.fieldLabel ?? 'Feldstärke';
  const fieldUnit = bc?.fieldUnit ?? 'V/m';
  const betterLabel = bc?.betterLabel ?? 'besserer Leiter';
  const worseLabel = bc?.worseLabel ?? 'schlechterer Leiter';
  const presets = bc?.presets ?? [
    { label: `Schlecht → Gut (${matSym}₂ > ${matSym}₁)`, m1: 5, m2: 20, alpha1: 30 },
    { label: `Gut → Schlecht (${matSym}₂ < ${matSym}₁)`, m1: 20, m2: 5, alpha1: 55 },
    { label: 'Senkrecht (α₁ = 0°)', m1: 5, m2: 25, alpha1: 0 },
    { label: `Gleich (${matSym}₁ = ${matSym}₂)`, m1: 15, m2: 15, alpha1: 35 },
  ];

  const [kappa1, setKappa1] = useState(defM1);
  const [kappa2, setKappa2] = useState(defM2);
  const [alpha1Deg, setAlpha1Deg] = useState(defA1); // Grad zum Lot
  const [mode, setMode] = useState<'J' | 'E'>('J');
  const [showComponents, setShowComponents] = useState(true);
  const [showFieldLines, setShowFieldLines] = useState(true);

  // Normierte einfallende Flussdichte |J1| = 10
  const J1Mag = 10;
  const a1 = (alpha1Deg * Math.PI) / 180;

  // Medium 1 Komponenten
  const J1n = J1Mag * Math.cos(a1);
  const J1t = J1Mag * Math.sin(a1);
  const E1n = J1n / kappa1;
  const E1t = J1t / kappa1;
  const E1Mag = J1Mag / kappa1;

  // Stetigkeitsbedingungen an der Grenzfläche: J2n = J1n und E2t = E1t
  const J2n = J1n;
  const E2t = E1t;
  const J2t = kappa2 * E2t;
  const E2n = J2n / kappa2;
  const J2Mag = Math.hypot(J2n, J2t);
  const E2Mag = Math.hypot(E2n, E2t);

  // Brechungswinkel alpha2 zum Lot: tan(a2) = (m2 / m1) * tan(a1)
  const a2 = alpha1Deg === 0 ? 0 : Math.atan((kappa2 / kappa1) * Math.tan(a1));
  const alpha2Deg = (a2 * 180) / Math.PI;
  const ratioK21 = kappa2 / kappa1;

  // SVG-Geometrie
  const W = 580;
  const H = 310;
  const cx = 290;
  const cy = 165;
  const boxX = 16;
  const boxY = 16;
  const boxW = W - 32;
  const boxH = H - 32;

  // Gemeinsame Skalierung für Medium 1 & 2, damit die stetige Komponente pixelgenau gleich lang ist!
  const v1n = mode === 'J' ? J1n : E1n;
  const v1t = mode === 'J' ? J1t : E1t;
  const v2n = mode === 'J' ? J2n : E2n;
  const v2t = mode === 'J' ? J2t : E2t;

  const maxN = Math.max(v1n, v2n, 1e-6);
  const maxT = Math.max(v1t, v2t, 1e-6);
  const maxHalfX = 210;
  const maxHalfY = 112;
  const scale = Math.min(maxHalfX / maxN, maxHalfY / maxT);

  const dx1 = v1n * scale;
  const dy1 = v1t * scale;
  const dx2 = v2n * scale;
  const dy2 = v2t * scale;

  // Startpunkt Medium 1 (einfallend nach (cx, cy)) & Endpunkt Medium 2 (ausfallend ab (cx, cy))
  const p1x = cx - dx1;
  const p1y = cy + dy1;
  const p2x = cx + dx2;
  const p2y = cy - dy2;

  // Helper für scharfe Pfeilspitzen
  const arrowPoints = (x1: number, y1: number, x2: number, y2: number, size = 10) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 1) return '';
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    const px = -uy;
    const py = ux;
    const bx = x2 - ux * size;
    const by = y2 - uy * size;
    const halfW = size * 0.42;
    return `${x2.toFixed(1)},${y2.toFixed(1)} ${(bx + px * halfW).toFixed(1)},${(by + py * halfW).toFixed(1)} ${(bx - px * halfW).toFixed(1)},${(by - py * halfW).toFixed(1)}`;
  };

  // Winkelbögen (Radius adaptiv, damit sie nicht über den Vektor hinausragen)
  const len1 = Math.hypot(dx1, dy1);
  const len2 = Math.hypot(dx2, dy2);
  const arcR1 = Math.min(46, Math.max(22, len1 * 0.55));
  const arcR2 = Math.min(46, Math.max(22, len2 * 0.55));

  // Parallele Hintergrund-Feldlinien
  const fieldLineOffsets = [-82, -41, 41, 82];
  const rayLen = 360;

  // Hintergrund-Intensität passend zum Materialwert
  const op1 = 0.06 + ((kappa1 - matMin) / Math.max(matMax - matMin, 1)) * 0.16;
  const op2 = 0.06 + ((kappa2 - matMin) / Math.max(matMax - matMin, 1)) * 0.16;

  // Dynamische Erklärung
  const statusText =
    alpha1Deg === 0
      ? `Senkrechter Einfall (α₁ = 0°): Es gibt keine Tangentialkomponente (${fluxSym}_t = ${fieldSym}_t = 0) – die Feldlinien gehen ungeknickt durch. Nur ${fieldSym}_n springt um den Faktor ${matSym}₁/${matSym}₂.`
      : kappa2 > kappa1
      ? `Medium 2 hat ein ${fmt(ratioK21, 1)}× größeres ${matSym} als Medium 1 → die Feldlinien knicken vom Lot weg (α₂ = ${fmt(alpha2Deg, 1)}° > α₁ = ${alpha1Deg}°). In Medium 2 wird ${fieldSym}_n kleiner, während ${fluxSym}_t ansteigt.`
      : kappa2 < kappa1
      ? `Medium 2 hat ein kleineres ${matSym} als Medium 1 (Faktor ${fmt(ratioK21, 2)}) → die Feldlinien knicken zum Lot hin (α₂ = ${fmt(alpha2Deg, 1)}° < α₁ = ${alpha1Deg}°). In Medium 2 steigt ${fieldSym}_n an, während ${fluxSym}_t sinkt.`
      : `Beide Medien haben denselben Wert (${matSym}₁ = ${matSym}₂ = ${kappa1}${matUnitStr}) → kein Knick (α₂ = α₁ = ${alpha1Deg}°) und kein Sprung bei ${fluxSym} oder ${fieldSym}.`;

  const applyPreset = (k1: number, k2: number, ang: number) => {
    setKappa1(k1);
    setKappa2(k2);
    setAlpha1Deg(ang);
  };

  return (
    <div className="rounded-2xl border border-cyan-500/30 bg-slate-950/90 p-4 sm:p-5 space-y-4">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold uppercase tracking-wider">
          <Sliders className="h-4 w-4" />
          {title}
        </div>
        <button
          type="button"
          onClick={() => {
            applyPreset(defM1, defM2, defA1);
            setMode('J');
            setShowComponents(true);
            setShowFieldLines(true);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
        >
          <RotateCcw className="h-3 w-3" /> Zurücksetzen
        </button>
      </div>

      {/* Modus-Umschalter + Optionen */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => setMode('J')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'J'
                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {fluxLabel} {fluxSym} ({fluxSym}₁ₙ = {fluxSym}₂ₙ)
          </button>
          <button
            type="button"
            onClick={() => setMode('E')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'E'
                ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {fieldLabel} {fieldSym} ({fieldSym}₁ₜ = {fieldSym}₂ₜ)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={showComponents}
              onChange={(e) => setShowComponents(e.target.checked)}
              className="accent-cyan-400"
            />
            Komponenten (n, t)
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={showFieldLines}
              onChange={(e) => setShowFieldLines(e.target.checked)}
              className="accent-cyan-400"
            />
            Feldlinien
          </label>
        </div>
      </div>

      {/* Schnell-Presets */}
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {presets.map((p, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => applyPreset(p.m1, p.m2, p.alpha1)}
            className="rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* 3 Slider */}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Medium 1 ({matSym}₁, links)</span>
            <span className="font-mono font-bold text-amber-300">
              {kappa1}{matUnitStr}
            </span>
          </div>
          <input
            type="range"
            min={matMin}
            max={matMax}
            step={matStep}
            value={kappa1}
            onChange={(e) => setKappa1(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>

        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Medium 2 ({matSym}₂, rechts)</span>
            <span className="font-mono font-bold text-cyan-300">
              {kappa2}{matUnitStr}
            </span>
          </div>
          <input
            type="range"
            min={matMin}
            max={matMax}
            step={matStep}
            value={kappa2}
            onChange={(e) => setKappa2(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </label>

        <label className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Einfallswinkel α₁</span>
            <span className="font-mono font-bold text-emerald-300">{alpha1Deg}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={75}
            step={1}
            value={alpha1Deg}
            onChange={(e) => setAlpha1Deg(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </label>
      </div>

      {/* Interaktive SVG-Visualisierung */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2 sm:p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          <defs>
            <clipPath id="boundary-clip-left">
              <rect x={boxX} y={boxY} width={cx - boxX} height={boxH} />
            </clipPath>
            <clipPath id="boundary-clip-right">
              <rect x={cx} y={boxY} width={boxX + boxW - cx} height={boxH} />
            </clipPath>
          </defs>

          {/* Rahmen */}
          <rect x={boxX} y={boxY} width={boxW} height={boxH} rx={10} fill="#0f172a" stroke="#1e293b" strokeWidth="1.2" />

          {/* Medium 1 (links) & Medium 2 (rechts) */}
          <rect
            x={boxX}
            y={boxY}
            width={cx - boxX}
            height={boxH}
            fill={kappa1 >= kappa2 ? '#0ea5e9' : '#f59e0b'}
            fillOpacity={op1}
          />
          <rect
            x={cx}
            y={boxY}
            width={boxX + boxW - cx}
            height={boxH}
            fill={kappa2 >= kappa1 ? '#0ea5e9' : '#f59e0b'}
            fillOpacity={op2}
          />

          {/* Parallele Hintergrund-Feldlinien */}
          {showFieldLines && (
            <g opacity={0.32}>
              {fieldLineOffsets.map((off) => {
                const yMid = cy + off;
                const x1 = cx - rayLen * Math.cos(a1);
                const y1 = yMid + rayLen * Math.sin(a1);
                const x2 = cx + rayLen * Math.cos(a2);
                const y2 = yMid - rayLen * Math.sin(a2);
                return (
                  <g key={`fl-${off}`}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={cx}
                      y2={yMid}
                      stroke="#38bdf8"
                      strokeWidth="1.3"
                      clipPath="url(#boundary-clip-left)"
                    />
                    <line
                      x1={cx}
                      y1={yMid}
                      x2={x2}
                      y2={y2}
                      stroke="#38bdf8"
                      strokeWidth="1.3"
                      clipPath="url(#boundary-clip-right)"
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Grenzfläche & Lot */}
          <line x1={cx} y1={boxY} x2={cx} y2={boxY + boxH} stroke="#e2e8f0" strokeWidth="2.2" />
          <text x={cx} y={boxY + 14} textAnchor="middle" className="fill-slate-200 text-[10.5px] font-semibold">
            Grenzfläche
          </text>

          <line
            x1={boxX + 12}
            y1={cy}
            x2={boxX + boxW - 12}
            y2={cy}
            stroke="#64748b"
            strokeWidth="1.3"
            strokeDasharray="5 4"
          />
          <text x={boxX + boxW - 16} y={cy + 14} textAnchor="end" className="fill-slate-400 text-[10.5px]">
            Lot (n)
          </text>

          {/* Medien-Labels */}
          <text x={boxX + 12} y={boxY + 20} className="fill-amber-300 text-[12px] font-bold">
            Medium 1 ({matSym}₁ = {kappa1}{matUnitStr})
          </text>
          <text x={boxX + 12} y={boxY + 34} className="fill-slate-400 text-[10px]">
            {kappa1 > kappa2 ? betterLabel : kappa1 < kappa2 ? worseLabel : `gleiches ${matSym}`}
          </text>

          <text x={boxX + boxW - 12} y={boxY + 20} textAnchor="end" className="fill-cyan-300 text-[12px] font-bold">
            Medium 2 ({matSym}₂ = {kappa2}{matUnitStr})
          </text>
          <text x={boxX + boxW - 12} y={boxY + 34} textAnchor="end" className="fill-slate-400 text-[10px]">
            {kappa2 > kappa1 ? betterLabel : kappa2 < kappa1 ? worseLabel : `gleiches ${matSym}`}
          </text>

          {/* Winkelbögen α1 und α2 */}
          {alpha1Deg > 1 && (
            <g>
              <path
                d={`M ${(cx - arcR1).toFixed(1)} ${cy} A ${arcR1} ${arcR1} 0 0 0 ${(cx - arcR1 * Math.cos(a1)).toFixed(1)} ${(cy + arcR1 * Math.sin(a1)).toFixed(1)}`}
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2"
              />
              <text
                x={cx - (arcR1 + 14) * Math.cos(a1 / 2)}
                y={cy + (arcR1 + 14) * Math.sin(a1 / 2) + 4}
                textAnchor="middle"
                className="fill-amber-300 text-[11px] font-bold"
              >
                α₁
              </text>
            </g>
          )}

          {alpha2Deg > 1 && (
            <g>
              <path
                d={`M ${(cx + arcR2).toFixed(1)} ${cy} A ${arcR2} ${arcR2} 0 0 0 ${(cx + arcR2 * Math.cos(a2)).toFixed(1)} ${(cy - arcR2 * Math.sin(a2)).toFixed(1)}`}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <text
                x={cx + (arcR2 + 15) * Math.cos(a2 / 2)}
                y={cy - (arcR2 + 15) * Math.sin(a2 / 2) + 4}
                textAnchor="middle"
                className="fill-cyan-300 text-[11px] font-bold"
              >
                α₂
              </text>
            </g>
          )}

          {/* Komponentenzerlegung (n & t) */}
          {showComponents && (
            <g>
              {dy1 > 2 && (
                <line x1={p1x} y1={p1y} x2={p1x} y2={cy} stroke="#475569" strokeDasharray="3 3" strokeWidth="1" />
              )}
              {dy2 > 2 && (
                <line x1={p2x} y1={p2y} x2={p2x} y2={cy} stroke="#475569" strokeDasharray="3 3" strokeWidth="1" />
              )}

              {/* Normalkomponenten */}
              <line
                x1={p1x}
                y1={cy}
                x2={cx - 4}
                y2={cy}
                stroke={mode === 'J' ? '#34d399' : '#fb7185'}
                strokeWidth="2.4"
              />
              <polygon
                points={arrowPoints(p1x, cy, cx - 1, cy, 8)}
                fill={mode === 'J' ? '#34d399' : '#fb7185'}
              />
              <text
                x={(p1x + cx) / 2}
                y={cy - 8}
                textAnchor="middle"
                className={`text-[10.5px] font-bold ${mode === 'J' ? 'fill-emerald-300' : 'fill-rose-300'}`}
              >
                {mode === 'J' ? `${fluxSym}₁ₙ` : `${fieldSym}₁ₙ`}
              </text>

              <line
                x1={cx + 2}
                y1={cy}
                x2={p2x - 4}
                y2={cy}
                stroke={mode === 'J' ? '#34d399' : '#fb7185'}
                strokeWidth="2.4"
              />
              <polygon
                points={arrowPoints(cx, cy, p2x, cy, 8)}
                fill={mode === 'J' ? '#34d399' : '#fb7185'}
              />
              <text
                x={(cx + p2x) / 2}
                y={cy + 16}
                textAnchor="middle"
                className={`text-[10.5px] font-bold ${mode === 'J' ? 'fill-emerald-300' : 'fill-rose-300'}`}
              >
                {mode === 'J' ? `${fluxSym}₂ₙ (= ${fluxSym}₁ₙ)` : `${fieldSym}₂ₙ`}
              </text>

              {/* Tangentialkomponenten */}
              {dy1 > 6 && (
                <g>
                  <line
                    x1={p1x}
                    y1={p1y}
                    x2={p1x}
                    y2={cy + 5}
                    stroke={mode === 'E' ? '#34d399' : '#fbbf24'}
                    strokeWidth="2.2"
                  />
                  <polygon
                    points={arrowPoints(p1x, p1y, p1x, cy + 1, 7.5)}
                    fill={mode === 'E' ? '#34d399' : '#fbbf24'}
                  />
                  <text
                    x={p1x - 8}
                    y={(p1y + cy) / 2 + 4}
                    textAnchor="end"
                    className={`text-[10.5px] font-bold ${mode === 'E' ? 'fill-emerald-300' : 'fill-amber-300'}`}
                  >
                    {mode === 'J' ? `${fluxSym}₁ₜ` : `${fieldSym}₁ₜ`}
                  </text>
                </g>
              )}

              {dy2 > 6 && (
                <g>
                  <line
                    x1={p2x}
                    y1={cy}
                    x2={p2x}
                    y2={p2y + 5}
                    stroke={mode === 'E' ? '#34d399' : '#fbbf24'}
                    strokeWidth="2.2"
                  />
                  <polygon
                    points={arrowPoints(p2x, cy, p2x, p2y + 1, 7.5)}
                    fill={mode === 'E' ? '#34d399' : '#fbbf24'}
                  />
                  <text
                    x={p2x + 8}
                    y={(cy + p2y) / 2 + 4}
                    textAnchor="start"
                    className={`text-[10.5px] font-bold ${mode === 'E' ? 'fill-emerald-300' : 'fill-amber-300'}`}
                  >
                    {mode === 'J' ? `${fluxSym}₂ₜ` : `${fieldSym}₂ₜ (= ${fieldSym}₁ₜ)`}
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Hauptvektor 1 (einfallend) */}
          <line
            x1={p1x}
            y1={p1y}
            x2={cx - (dx1 / Math.max(len1, 1)) * 6}
            y2={cy + (dy1 / Math.max(len1, 1)) * 6}
            stroke={mode === 'J' ? '#22d3ee' : '#f59e0b'}
            strokeWidth="3.2"
          />
          <polygon
            points={arrowPoints(p1x, p1y, cx, cy, 11)}
            fill={mode === 'J' ? '#22d3ee' : '#f59e0b'}
          />
          <text
            x={p1x + dx1 * 0.45}
            y={p1y - dy1 * 0.45 + 18}
            textAnchor="middle"
            className={`text-[13px] font-extrabold ${mode === 'J' ? 'fill-cyan-300' : 'fill-amber-300'}`}
          >
            {mode === 'J' ? `${fluxSym}₁` : `${fieldSym}₁`}
          </text>

          {/* Hauptvektor 2 (gebrochen) */}
          <line
            x1={cx}
            y1={cy}
            x2={p2x - (dx2 / Math.max(len2, 1)) * 6}
            y2={p2y + (dy2 / Math.max(len2, 1)) * 6}
            stroke={mode === 'J' ? '#22d3ee' : '#f59e0b'}
            strokeWidth="3.2"
          />
          <polygon
            points={arrowPoints(cx, cy, p2x, p2y, 11)}
            fill={mode === 'J' ? '#22d3ee' : '#f59e0b'}
          />
          <text
            x={cx + dx2 * 0.52 - 12}
            y={cy - dy2 * 0.52 - 10}
            textAnchor="middle"
            className={`text-[13px] font-extrabold ${mode === 'J' ? 'fill-cyan-300' : 'fill-amber-300'}`}
          >
            {mode === 'J' ? `${fluxSym}₂` : `${fieldSym}₂`}
          </text>

          {/* Durchstoßpunkt */}
          <circle cx={cx} cy={cy} r={3.8} fill="#f8fafc" />

          {/* Stetigkeits-Hinweis im SVG unten */}
          <rect
            x={boxX + 12}
            y={boxY + boxH - 30}
            width={250}
            height={22}
            rx={6}
            fill="#020617"
            fillOpacity={0.85}
            stroke={mode === 'J' ? '#34d399' : '#334155'}
            strokeWidth="1.2"
          />
          <text
            x={boxX + 137}
            y={boxY + boxH - 15.5}
            textAnchor="middle"
            className={`text-[10.5px] font-semibold ${mode === 'J' ? 'fill-emerald-300' : 'fill-slate-400'}`}
          >
            Normal stetig: {fluxSym}₁ₙ = {fluxSym}₂ₙ ({fmt(J1n, 2)} {fluxUnit})
          </text>

          <rect
            x={boxX + boxW - 262}
            y={boxY + boxH - 30}
            width={250}
            height={22}
            rx={6}
            fill="#020617"
            fillOpacity={0.85}
            stroke={mode === 'E' ? '#34d399' : '#334155'}
            strokeWidth="1.2"
          />
          <text
            x={boxX + boxW - 137}
            y={boxY + boxH - 15.5}
            textAnchor="middle"
            className={`text-[10.5px] font-semibold ${mode === 'E' ? 'fill-emerald-300' : 'fill-slate-400'}`}
          >
            Tangential stetig: {fieldSym}₁ₜ = {fieldSym}₂ₜ ({fmt(E1t, 2)} {fieldUnit})
          </text>
        </svg>
      </div>

      {/* Live-Kennwerte */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="text-[11px] text-slate-400">Brechungswinkel α₂</div>
          <div className="font-mono text-base font-bold text-cyan-300">{fmt(alpha2Deg, 1)}°</div>
          <div className="text-[10px] text-slate-500">
            tan(α₁)/tan(α₂) = {fmt(kappa1 / kappa2, 2)}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-2.5">
          <div className="text-[11px] text-emerald-300">{fluxSym}₁ₙ = {fluxSym}₂ₙ (stetig)</div>
          <div className="font-mono text-base font-bold text-emerald-300">{fmt(J1n, 2)} {fluxUnit}</div>
          <div className="text-[10px] text-slate-400">|{fluxSym}₁|={fmt(J1Mag, 1)} → |{fluxSym}₂|={fmt(J2Mag, 1)}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-2.5">
          <div className="text-[11px] text-emerald-300">{fieldSym}₁ₜ = {fieldSym}₂ₜ (stetig)</div>
          <div className="font-mono text-base font-bold text-emerald-300">{fmt(E1t, 2)} {fieldUnit}</div>
          <div className="text-[10px] text-slate-400">|{fieldSym}₁|={fmt(E1Mag, 2)} → |{fieldSym}₂|={fmt(E2Mag, 2)}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
          <div className="text-[11px] text-slate-400">Sprung an Grenze</div>
          <div className="font-mono text-xs font-bold text-amber-300 mt-1">
            {fluxSym}ₜ: {fmt(J1t, 1)} → {fmt(J2t, 1)}
          </div>
          <div className="font-mono text-xs font-bold text-rose-300">
            {fieldSym}ₙ: {fmt(E1n, 2)} → {fmt(E2n, 2)}
          </div>
        </div>
      </div>

      {/* Dynamische Einordnung */}
      <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-100">
        {statusText}
      </div>
    </div>
  );
};

/* ============================================================================
 * DISPATCHER
 * ========================================================================== */
export const InteractiveWidget: React.FC<{ config: InteractiveWidgetConfig }> = ({ config }) => {
  switch (config.type) {
    case 'ohms-law':
      return <OhmsLawWidget />;
    case 'voltage-divider':
      return <VoltageDividerWidget />;
    case 'capacitor-dielectric':
      return <CapacitorDielectricWidget />;
    case 'current-boundary':
      return <CurrentBoundaryWidget config={config} />;
    case 'complex-plane':
      return <ComplexPlaneWidget />;
    case 'python-floor-div':
      return <PythonFloorDivWidget />;
    case 'formula-explorer':
      return <FormulaExplorerWidget config={config} />;
    default:
      return null;
  }
};

'use client';

import React, { useEffect, useMemo, useState } from 'react';

type Bound = {
  id: number;
  name: string;
  symbol: string;
  gr: string;
};

type CalculationResult = {
  mb: string;
  initial: string;
  initialCb: string;
  compassErrorDisplay: string;
  cb: string;
  distance: string;
  paces: string;
};

type BoundWithCalculation = Bound & CalculationResult;

type CompassErrorInputProps = {
  value: number;
  onChange: (value: number) => void;
};

const MAGNETIC_VARIATION = 2;
const DEFAULT_COMPASS_ERROR = 0;
const PACES_PER_100M = 120;

const DEFAULT_BOUNDS: Bound[] = [
  { id: 1, name: 'BOUND 1', symbol: '', gr: '' },
  { id: 2, name: 'BOUND 2', symbol: '', gr: '' },
  { id: 3, name: 'BOUND 3', symbol: '', gr: '' },
  { id: 4, name: 'BOUND 4', symbol: '', gr: '' },
];

function parseGR(gr: string) {
  const clean = gr.trim();
  if (!/^\d{6}$/.test(clean)) return null;

  return {
    east: Number(clean.slice(0, 3)),
    north: Number(clean.slice(3, 6)),
  };
}

function isValidGR(gr: string) {
  return /^\d{6}$/.test(gr.trim());
}

function wrap360(val: number) {
  return ((val % 360) + 360) % 360;
}

function formatBearing(val: number) {
  return `${Math.round(wrap360(val))}°`;
}

function calculate(from: string, to: string, compassError: number): CalculationResult {
  const a = parseGR(from);
  const b = parseGR(to);

  if (!a || !b) {
    return {
      mb: '---',
      initial: `${MAGNETIC_VARIATION}°`,
      initialCb: '---',
      compassErrorDisplay: `${compassError}°`,
      cb: '---',
      distance: '---',
      paces: '---',
    };
  }

  const dx = (b.east - a.east) * 100;
  const dy = (b.north - a.north) * 100;
  const distanceValue = Math.sqrt(dx * dx + dy * dy);
  const mbValue = wrap360((Math.atan2(dx, dy) * 180) / Math.PI);
  const initialCbValue = wrap360(mbValue + MAGNETIC_VARIATION);
  const cbValue = wrap360(initialCbValue - compassError);
  const pacesValue = (distanceValue / 100) * PACES_PER_100M;

  return {
    mb: formatBearing(mbValue),
    initial: `${MAGNETIC_VARIATION}°`,
    initialCb: formatBearing(initialCbValue),
    compassErrorDisplay: `${compassError}°`,
    cb: formatBearing(cbValue),
    distance: `${Math.round(distanceValue)} m`,
    paces: `${Math.round(pacesValue)}`,
  };
}

function formatObjectName(symbol: string) {
  return symbol.trim().toUpperCase() || '-';
}

function CompassErrorInput({ value, onChange }: CompassErrorInputProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '+') {
      setDraft(String(value));
      return;
    }

    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }

    onChange(parsed);
  };

  return (
    <div className="mt-2 flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        className="rounded-lg border border-cyan-500/40 bg-slate-950 px-3 py-1 text-sm font-bold text-cyan-200 hover:bg-slate-900"
      >
        -
      </button>
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
        className="w-24 rounded-lg border border-cyan-500/40 bg-slate-950 px-3 py-1.5 text-center text-white outline-none focus:border-cyan-300"
      />
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        className="rounded-lg border border-cyan-500/40 bg-slate-950 px-3 py-1 text-sm font-bold text-cyan-200 hover:bg-slate-900"
      >
        +
      </button>
    </div>
  );
}

function runSelfTests() {
  console.assert(parseGR('928442')?.east === 928, 'parseGR should parse easting');
  console.assert(parseGR('928442')?.north === 442, 'parseGR should parse northing');
  console.assert(parseGR('92844') === null, 'parseGR should reject short GR');
  console.assert(parseGR('92844A') === null, 'parseGR should reject non numeric GR');
  console.assert(isValidGR('928442') === true, 'isValidGR should accept 6 digits');
  console.assert(isValidGR('92844') === false, 'isValidGR should reject invalid GR');
  console.assert(wrap360(-10) === 350, 'wrap360 should wrap negatives');
  console.assert(formatBearing(362) === '2°', 'formatBearing should wrap');

  const eastLeg = calculate('928442', '929442', 0);
  console.assert(eastLeg.mb === '90°', 'east MB should be 90');
  console.assert(eastLeg.initialCb === '92°', 'initial CB should include magnetic variation');
  console.assert(eastLeg.cb === '92°', 'final CB should match initial CB when compass error is zero');
  console.assert(eastLeg.distance === '100 m', 'distance should be 100 m');
  console.assert(eastLeg.paces === '120', 'paces should be 120');

  const eastLegWithError = calculate('928442', '929442', 3);
  console.assert(eastLegWithError.initialCb === '92°', 'initial CB should stay before compass error');
  console.assert(eastLegWithError.cb === '89°', 'compass error should be subtracted from initial CB');

  const invalid = calculate('bad', '929442', 0);
  console.assert(invalid.initialCb === '---', 'invalid GR should show placeholder initial CB');
  console.assert(invalid.cb === '---', 'invalid GR should show placeholders');
}

runSelfTests();

export default function DigitalNIMarchChartFrontend() {
  const [startPoint, setStartPoint] = useState('');
  const [compassError, setCompassError] = useState(DEFAULT_COMPASS_ERROR);
  const [bounds, setBounds] = useState<Bound[]>(DEFAULT_BOUNDS);

  const results = useMemo<BoundWithCalculation[]>(() => {
    return bounds.map((bound, index) => {
      const prev = index === 0 ? startPoint : bounds[index - 1].gr;
      return { ...bound, ...calculate(prev, bound.gr, compassError) };
    });
  }, [bounds, startPoint, compassError]);

  const updateBound = (id: number, patch: Partial<Bound>) => {
    setBounds((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleSaveAsPdf = () => {
    window.print();
  };

  const addBound = () => {
    setBounds((prev) => {
      const newId = prev.length + 1;
      return [...prev, { id: newId, name: `BOUND ${newId}`, symbol: '', gr: '' }];
    });
  };

  const removeBound = (id: number) => {
    setBounds((prev) =>
      prev
        .filter((b) => b.id !== id)
        .map((b, index) => ({ ...b, id: index + 1, name: `BOUND ${index + 1}` }))
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-sky-950 to-cyan-950 p-6 text-white print:bg-white">
      <style>{`
        @page {
          size: 4in 6in;
          margin: 0;
        }
        @media print {
          body {
            margin: 0;
            padding: 0;
            background: white;
          }
          .print-hide {
            display: none !important;
          }
          .print-card {
            width: 4in !important;
            height: 6in !important;
            margin: 0 auto !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-7xl space-y-6">
        <div className="print-hide rounded-3xl border border-cyan-400/25 bg-slate-950/60 p-6 shadow-2xl backdrop-blur-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-cyan-300">
                Tactical Rng Card and Ni March Chart Generator
              </p>
              <h1 className="mt-2 text-3xl font-bold">Digital NI March Chart Generator</h1>
              <p className="mt-2 text-sm text-slate-300">5 Signal Battalion</p>
            </div>
            <button
              onClick={handleSaveAsPdf}
              className="rounded-xl border border-lime-400/40 bg-lime-400/10 px-4 py-2 text-sm font-semibold text-lime-300 hover:bg-lime-400/20"
            >
              Save as PDF
            </button>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <section className="space-y-6 print-hide">
            <div className="rounded-3xl border border-cyan-400/20 bg-slate-950/55 p-6 shadow-xl backdrop-blur-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Input Fields</h2>
                  <p className="text-sm text-slate-300">Enter start pt and bound GR.</p>
                </div>
                <div className="rounded-full bg-lime-400/10 px-3 py-1 text-xs font-semibold text-lime-300">
                  Fixed: Night March
                </div>
              </div>

              <div className="mb-5 grid gap-4 md:grid-cols-2">
                
                
                <div className="rounded-2xl border border-cyan-400/15 bg-slate-950/50 p-4">
                  <p className="text-xs text-slate-400">Compass Error</p>
                  <CompassErrorInput value={compassError} onChange={setCompassError} />
                </div>
                
              </div>

              <div className="mb-4 flex items-center justify-between text-sm font-semibold uppercase tracking-wide text-slate-300">
                <span>Bounds</span>
                <button
                  onClick={addBound}
                  className="rounded-lg border border-lime-400/40 bg-lime-400/10 px-3 py-1 text-xs text-lime-300 hover:bg-lime-400/20"
                >
                  + Add Bound
                </button>
              </div>

              <div className="mb-3 grid gap-3 rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-4 md:grid-cols-[1fr_1fr]">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-cyan-200">Start Point GR</label>
                  <input
                    value={startPoint}
                    onChange={(e) => setStartPoint(e.target.value)}
                    className={`w-full rounded-2xl border px-4 py-3 outline-none ${
                      startPoint === '' || isValidGR(startPoint)
                        ? 'border-cyan-400/30 bg-slate-950/70 text-white'
                        : 'border-red-500 bg-slate-950/70 text-white'
                    }`}
                    placeholder="Put 6 digit GR"
                  />
                  {startPoint !== '' && !isValidGR(startPoint) && (
                    <p className="mt-2 text-sm text-red-400">Invalid GR (must be 6 digits)</p>
                  )}
                </div>
                <div className="flex items-end">
                  <div className="w-full rounded-2xl border border-cyan-400/20 bg-slate-950/60 px-4 py-3 text-sm text-cyan-100">
                    Used as the From GR for Bound 1.
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {bounds.map((bound) => (
                  <div
                    key={bound.id}
                    className="relative rounded-2xl border border-cyan-400/15 bg-slate-950/45 p-4"
                  >
                    <button
                      onClick={() => removeBound(bound.id)}
                      className="absolute right-3 top-3 rounded-lg border border-red-500/50 px-3 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                    >
                      Remove
                    </button>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      {bound.name}
                    </div>
                    <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
                      <input
                        value={bound.symbol}
                        onChange={(e) => updateBound(bound.id, { symbol: e.target.value })}
                        className="rounded-2xl border border-cyan-400/30 bg-slate-950/70 px-4 py-3 text-white outline-none"
                        placeholder="Object Type"
                      />

                      <div>
                        <input
                          value={bound.gr}
                          onChange={(e) => updateBound(bound.id, { gr: e.target.value })}
                          className={`w-full rounded-2xl border px-4 py-3 outline-none ${
                            bound.gr === '' || isValidGR(bound.gr)
                              ? 'border-cyan-400/30 bg-slate-950/70 text-white'
                              : 'border-red-500 bg-slate-950/70 text-white'
                          }`}
                          placeholder="Put 6 digit GR"
                        />
                        {bound.gr !== '' && !isValidGR(bound.gr) && (
                          <p className="mt-2 text-sm text-red-400">Invalid GR (6 digits reqr)</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <div className="print-hide rounded-3xl border border-cyan-400/20 bg-slate-950/55 p-6 shadow-xl backdrop-blur-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Detail Calculations</h2>
                </div>
                <div className="rounded-full bg-lime-400/10 px-3 py-1 text-xs font-semibold text-lime-300">
                  Auto Mode ON
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-cyan-400/15">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-950/90 text-cyan-200">
                    <tr>
                      <th className="py-3 pl-4 pr-2">Frm</th>
                      <th className="px-2 py-3">To</th>
                      <th className="px-2 py-3">MB</th>
                      <th className="px-2 py-3">Initial CB</th>
                      <th className="px-2 py-3">CE</th>
                      <th className="px-2 py-3">CB</th>
                      <th className="px-2 py-3">Dstn</th>
                      <th className="px-4 py-3">Paces</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r, i) => (
                      <tr key={r.id} className="border-t border-cyan-400/10 bg-slate-950/30">
                        <td className="py-2 pl-4 pr-2">{i === 0 ? startPoint : bounds[i - 1].gr}</td>
                        <td className="px-2 py-2">{r.gr}</td>
                        <td className="px-2 py-2">{r.mb}</td>
                        <td className="px-2 py-2">{r.initialCb}</td>
                        <td className="px-2 py-2">{r.compassErrorDisplay}</td>
                        <td className="px-2 py-2 font-semibold text-lime-300">{r.cb}</td>
                        <td className="px-2 py-2">{r.distance}</td>
                        <td className="px-4 py-2">{r.paces}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 flex justify-center print:mt-0">
              <div className="print-card h-[6in] w-[4in] rounded-xl border-2 border-zinc-300 bg-white p-3 text-black shadow-2xl print:border-0 print:shadow-none">
                <div className="h-full border-2 border-black">
                  <div className="border-b-2 border-black py-1 text-center text-base font-extrabold tracking-wide">
                    NI MARCH CHART
                  </div>

                  <table className="w-full border-collapse text-center text-sm">
                    <thead>
                      <tr>
                        <th className="border-b-2 border-r-2 border-black py-1">OBJ</th>
                        <th className="border-b-2 border-r-2 border-black py-1">CB</th>
                        <th className="border-b-2 border-black py-1">PACES</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((r) => (
                        <tr key={r.id}>
                          <td className="border-b-2 border-r-2 border-black py-1 font-bold">
                            {formatObjectName(r.symbol)}
                          </td>
                          <td className="border-b-2 border-r-2 border-black py-1 font-bold">
                            {r.cb}
                          </td>
                          <td className="border-b-2 border-black py-1 font-bold">{r.paces}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="py-2 text-center text-base font-extrabold">SP: {startPoint || '-'}</div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
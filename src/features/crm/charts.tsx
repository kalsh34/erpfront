import { ReactNode } from 'react';
import { short, useL } from './crm';

/** Chart pieces. One axis, one colour for size, a table with the exact numbers under every chart. */
export const BLUE = 'bg-[#2563eb] dark:bg-[#3987e5]'; export const ORANGE = 'bg-[#eb6834] dark:bg-[#d95926]';
/** A clean number at or above the largest value, so gridlines read 0 / half / top. */
export const top = (n: number) => { if (n <= 0) return 1; const p = 10 ** Math.floor(Math.log10(n)); return [1, 2, 4, 5, 8, 10].map((m) => m * p).find((x) => x >= n)!; };
export function Plot({ max, children, target }: { max: number; children: ReactNode; target?: { value: number; label: string } }) {
  return <div className="relative h-48 ml-12 mt-6">{[0, 0.5, 1].map((f) => <div key={f} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${f * 100}%` }}><span className="absolute right-full mr-2 -translate-y-1/2 text-[11px] text-muted tabular-nums">{short(max * f)}</span></div>)}<div className="absolute inset-0 flex items-end">{children}</div>
    {target && target.value <= max && <div className="absolute inset-x-0 border-t-[1.5px] border-dashed border-muted pointer-events-none" style={{ bottom: `${(target.value / max) * 100}%` }}><span className="absolute right-0 bottom-0.5 text-[11px] text-muted bg-surface px-1">{target.label}</span></div>}</div>;
}
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-xs text-muted border-b border-line">{head.map((h, i) => <th key={h || i} scope="col" className={`py-2 font-medium ${i ? 'text-right pl-3' : 'text-left'}`}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line last:border-0">{r.map((c, j) => <td key={j} className={`py-2 text-ink ${j ? 'text-right pl-3 tabular-nums' : ''}`}>{c}</td>)}</tr>)}</tbody></table></div>;
}
export function Numbers({ children }: { children: ReactNode }) { const L = useL(); return <details className="mt-4"><summary className="text-xs text-muted cursor-pointer hover:text-ink">{L('Show the numbers', 'ቁጥሮቹን አሳይ')}</summary><div className="mt-2">{children}</div></details>; }

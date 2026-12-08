import { useId } from "react";

import type { SizeChart, Specs } from "~/lib/specs";

/** The theme's product-specs snippet. Draws nothing for a product with no specs. */
export function ProductSpecs({ specs }: { specs: Specs | null }) {
  const headingId = useId();
  if (!specs) return null;

  return (
    <section
      aria-labelledby={headingId}
      className="border-border flex flex-col gap-4 border-t pt-4"
      data-testid="product-specs"
    >
      <h2 id={headingId} className="type-heading-sm text-on-surface">
        Specs
      </h2>
      {specs.rows.length > 0 ? (
        <dl className="grid gap-3 text-sm">
          {specs.rows.map((row) => (
            <div key={row.label} className="grid grid-cols-[minmax(8rem,1fr)_2fr] gap-4">
              <dt className="text-on-surface font-medium">{row.label}</dt>
              <dd className="text-on-surface-secondary min-w-0 wrap-anywhere">
                {typeof row.value === "string" ? row.value : <WordList words={row.value} />}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {specs.sizeChart ? <SizeChartTable chart={specs.sizeChart} /> : null}
    </section>
  );
}

function WordList({ words }: { words: string[] }) {
  return (
    <ul role="list">
      {words.map((word, index) => (
        <li key={index}>{word}</li>
      ))}
    </ul>
  );
}

function SizeChartTable({ chart }: { chart: SizeChart }) {
  const cellClass = "border-border border-b px-3 py-2 text-start whitespace-nowrap";

  return (
    <div className="flex min-w-0 flex-col gap-2 text-sm">
      <h3 className="text-on-surface font-medium">Size chart</h3>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse tabular-nums">
          {chart.title ? (
            <caption className="text-on-surface-secondary pb-2 text-start">{chart.title}</caption>
          ) : null}
          {chart.columns.length > 0 ? (
            <thead>
              <tr>
                {chart.columns.map((column, index) => (
                  <th key={index} scope="col" className={cellClass}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {chart.rows.map(([heading, ...cells], rowIndex) => (
              <tr key={rowIndex}>
                <th scope="row" className={cellClass}>
                  {heading}
                </th>
                {cells.map((cell, index) => (
                  <td key={index} className={cellClass}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {chart.note ? <p className="text-on-surface-secondary">{chart.note}</p> : null}
    </div>
  );
}

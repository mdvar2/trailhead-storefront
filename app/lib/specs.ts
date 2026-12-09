// Reads a product's specs from its metafields, by the same rules as the Liquid theme's
// product-specs and weight snippets, so both storefronts say the same thing:
//
//   - a spec the product doesn't have is left out;
//   - a product with no specs at all gets null, and the page shows nothing;
//   - the rows, their order, their labels and their units are the theme's.
//
// The Storefront API gives every metafield's value as a string. A value that can't be
// read counts as missing: better no row than a wrong one.
//
// No React and no Shopify in here, so the tests run without either.

type Value = { value: string | null } | null | undefined;

export type SpecSource = {
  weight?: Value;
  waterproofRating?: Value;
  materials?: Value;
  sizeChart?: {
    reference?: {
      __typename?: string;
      title?: Value;
      columns?: Value;
      rows?: Value;
      note?: Value;
    } | null;
  } | null;
};

export type SpecRow = { label: string; value: string | string[] };

export type SizeChart = {
  title: string | null;
  columns: string[];
  rows: string[][];
  note: string | null;
};

export type Specs = { rows: SpecRow[]; sizeChart: SizeChart | null };

const GRAMS_PER_UNIT = new Map([
  ["grams", 1],
  ["g", 1],
  ["kilograms", 1000],
  ["kg", 1000],
  ["ounces", 28.349523125],
  ["oz", 28.349523125],
  ["pounds", 453.59237],
  ["lb", 453.59237],
]);

export function readSpecs(source: SpecSource): Specs | null {
  const weight = readWeight(source.weight);
  const waterproofRating = readText(source.waterproofRating);
  const materials = readList(source.materials);

  const rows: SpecRow[] = [];
  if (weight) rows.push({ label: "Weight", value: weight });
  if (waterproofRating) rows.push({ label: "Waterproof rating", value: waterproofRating });
  if (materials.length > 0) rows.push({ label: "Materials", value: materials });

  const sizeChart = readSizeChart(source.sizeChart);
  return rows.length > 0 || sizeChart ? { rows, sizeChart } : null;
}

// '{"value":1.6,"unit":"KILOGRAMS"}' is "1.6 kg"; 420 g is "420 g". Rounded to whole
// grams before choosing the unit, so 999.6 g is "1 kg" and not "1000 g".
function readWeight(field: Value): string | null {
  const weight = parseJson(field);
  if (typeof weight !== "object" || weight === null) return null;
  if (!("value" in weight) || !("unit" in weight)) return null;

  const { value, unit } = weight;
  if (typeof value !== "number" || !Number.isFinite(value) || typeof unit !== "string") return null;

  const gramsPerUnit = GRAMS_PER_UNIT.get(unit.toLowerCase());
  if (gramsPerUnit === undefined) return null;

  const grams = Math.round(value * gramsPerUnit);
  return grams < 1000 ? `${grams} g` : `${Math.round(grams / 100) / 10} kg`;
}

function readSizeChart(field: SpecSource["sizeChart"]): SizeChart | null {
  // A draft chart, or one that was deleted, has no reference.
  const chart = field?.reference;
  if (!chart) return null;

  const rows = readList(chart.rows).map(readCells);
  if (rows.length === 0) return null;

  return {
    title: readText(chart.title),
    columns: readList(chart.columns),
    rows,
    note: readText(chart.note),
  };
}

// "M | 96–102 | 82–88" is three cells. Like Liquid's split, empty cells at the end don't count.
function readCells(row: string): string[] {
  const cells = row.split("|").map((cell) => cell.trim());
  while (cells.length > 1 && cells.at(-1) === "") cells.pop();
  return cells;
}

function readText(field: Value): string | null {
  return field?.value?.trim() || null;
}

function readList(field: Value): string[] {
  const list = parseJson(field);
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

function parseJson(field: Value): unknown {
  if (!field?.value) return null;
  try {
    return JSON.parse(field.value);
  } catch {
    return null;
  }
}

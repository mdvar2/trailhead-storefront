import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { readSpecs } from "../app/lib/specs.ts";

const field = (value: string) => ({ value });
const json = (value: unknown) => field(JSON.stringify(value));
const weight = (value: unknown, unit: unknown) => json({ value, unit });

/** The weight the page would show, or undefined when it would show no weight. */
function shownWeight(source: { value: string } | null) {
  return readSpecs({ weight: source })?.rows[0]?.value;
}

const chart = {
  title: field("Jackets"),
  columns: json(["Size", "Chest (cm)"]),
  rows: json(["S | 88–94", "M | 96–102"]),
  note: field("Measure over a light base layer."),
};

describe("a product with every spec", () => {
  test("has the theme's rows, in the theme's order, with the theme's labels", () => {
    const specs = readSpecs({
      // As the Storefront API returns them: every value a string.
      weight: field('{"value":420.0,"unit":"GRAMS"}'),
      waterproofRating: field("Any words the merchant chose"),
      materials: field('["3-layer nylon shell","PU membrane"]'),
      sizeChart: { reference: chart },
    });

    assert.deepEqual(specs, {
      rows: [
        { label: "Weight", value: "420 g" },
        { label: "Waterproof rating", value: "Any words the merchant chose" },
        { label: "Materials", value: ["3-layer nylon shell", "PU membrane"] },
      ],
      sizeChart: {
        title: "Jackets",
        columns: ["Size", "Chest (cm)"],
        rows: [
          ["S", "88–94"],
          ["M", "96–102"],
        ],
        note: "Measure over a light base layer.",
      },
    });
  });
});

describe("a product with specs missing", () => {
  test("none at all: null, so the page shows no heading and no box", () => {
    assert.equal(readSpecs({}), null);
    assert.equal(
      readSpecs({ weight: null, waterproofRating: null, materials: null, sizeChart: null }),
      null,
    );
  });

  test("some: only the ones it has, still in order", () => {
    const specs = readSpecs({ weight: weight(350, "GRAMS"), materials: json(["Wool"]) });
    assert.deepEqual(
      specs?.rows.map((row) => row.label),
      ["Weight", "Materials"],
    );
    assert.equal(specs?.sizeChart, null);
  });

  test("only a size chart: the chart, and no rows", () => {
    const specs = readSpecs({ sizeChart: { reference: chart } });
    assert.deepEqual(specs?.rows, []);
    assert.equal(specs?.sizeChart?.title, "Jackets");
  });
});

describe("weight", () => {
  const cases: Array<[number, string, string]> = [
    [420, "GRAMS", "420 g"],
    [1.6, "KILOGRAMS", "1.6 kg"],
    [0.42, "KILOGRAMS", "420 g"],
    [1600, "GRAMS", "1.6 kg"],
    [2, "KILOGRAMS", "2 kg"],
    [999, "GRAMS", "999 g"],
    [999.6, "GRAMS", "1 kg"],
    [1000, "GRAMS", "1 kg"],
    [1250, "GRAMS", "1.3 kg"],
    [16, "OUNCES", "454 g"],
    [5, "POUNDS", "2.3 kg"],
    [1.6, "kg", "1.6 kg"],
  ];
  for (const [value, unit, expected] of cases) {
    test(`${value} ${unit} is shown as "${expected}", never as JSON`, () => {
      assert.equal(shownWeight(weight(value, unit)), expected);
    });
  }

  const bad: Array<[string, string]> = [
    ["an empty value", ""],
    ["text that isn't JSON", "420 g"],
    ["JSON cut short", '{"value":420'],
    ["JSON null", "null"],
    ["a bare number", "420"],
    ["a list", "[420]"],
    ["no number", '{"unit":"GRAMS"}'],
    ["a number in quotes", '{"value":"420","unit":"GRAMS"}'],
    ["no unit", '{"value":420}'],
    ["a unit that isn't a weight", '{"value":420,"unit":"METERS"}'],
    ["a unit named like an object's own property", '{"value":420,"unit":"constructor"}'],
    ["a number too big to hold", '{"value":1e999,"unit":"GRAMS"}'],
  ];
  for (const [name, value] of bad) {
    test(`${name}: no weight`, () => {
      assert.equal(shownWeight(field(value)), undefined);
    });
  }

  test("a bad weight doesn't hide the other specs", () => {
    const specs = readSpecs({ weight: field("{"), materials: json(["Wool"]) });
    assert.deepEqual(specs?.rows, [{ label: "Materials", value: ["Wool"] }]);
  });
});

describe("waterproof rating", () => {
  test("is the merchant's words, without spaces around them", () => {
    assert.equal(readSpecs({ waterproofRating: field("  Some rating ") })?.rows[0]?.value, "Some rating");
  });
  test("blank: no rating", () => {
    assert.equal(readSpecs({ waterproofRating: field("") }), null);
    assert.equal(readSpecs({ waterproofRating: field("   ") }), null);
  });
});

describe("materials", () => {
  test("is a list of words: blanks and anything that isn't text are left out", () => {
    const specs = readSpecs({ materials: json(["Nylon", "", "  ", null, 7, " Down "]) });
    assert.deepEqual(specs?.rows[0]?.value, ["Nylon", "Down"]);
  });

  const bad: Array<[string, string]> = [
    ["an empty list", "[]"],
    ["only blanks", '[""," "]'],
    ["text that isn't JSON", "Nylon, Down"],
    ["JSON cut short", '["Nylon"'],
    ["an object", '{"0":"Nylon"}'],
    ["one piece of text", '"Nylon"'],
  ];
  for (const [name, value] of bad) {
    test(`${name}: no materials`, () => {
      assert.equal(readSpecs({ materials: field(value) }), null);
    });
  }
});

describe("size chart", () => {
  test("a draft or deleted chart has no reference: no chart", () => {
    assert.equal(readSpecs({ sizeChart: { reference: null } }), null);
  });
  test("no rows, or rows that can't be read: no chart", () => {
    for (const rows of [null, json([]), json(["", " "]), field("S | 88")]) {
      assert.equal(readSpecs({ sizeChart: { reference: { ...chart, rows } } }), null);
    }
  });
  test("cells are trimmed; an empty cell keeps its place, except at the end of a row", () => {
    const rows = json(["S |  | 74 |  "]);
    const specs = readSpecs({ sizeChart: { reference: { ...chart, rows } } });
    assert.deepEqual(specs?.sizeChart?.rows, [["S", "", "74"]]);
  });
  test("a field the merchant left empty has a null value: left out, the rows still shown", () => {
    const empty = { value: null };
    const reference = { ...chart, title: empty, columns: empty, note: empty };
    const sizeChart = readSpecs({ sizeChart: { reference } })?.sizeChart;
    assert.equal(sizeChart?.title, null);
    assert.equal(sizeChart?.note, null);
    assert.deepEqual(sizeChart?.columns, []);
    assert.equal(sizeChart?.rows.length, 2);
  });
  test("no title, headings or note: the rows alone", () => {
    const specs = readSpecs({ sizeChart: { reference: { rows: chart.rows } } });
    assert.deepEqual(specs?.sizeChart, {
      title: null,
      columns: [],
      rows: [
        ["S", "88–94"],
        ["M", "96–102"],
      ],
      note: null,
    });
  });
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { highlights } from "../../../../data/highlights.js";
import { layout } from "./layout.js";

const tall = { width: 3, height: 4 };
const wide = { width: 4, height: 3 };
const entry = (when, images, title = "A trip") => ({ when, title, body: "", images });
const shape = (items) => layout(items).map((row) => row.map((e) => e.place).join("+"));
const breaks = (images) => layout([entry("2020", images)])[0][0].prints.findIndex((p) => p.start);

test("every entry and print of the real data is laid out once, in order", () => {
  const entries = layout(highlights).flat();
  assert.deepEqual(entries.map((e) => e.item), highlights);
  for (const e of entries)
    assert.equal(e.prints.length, (e.item.images?.length ?? 0) + (e.item.videos?.length ?? 0));
});

test("short neighbours share a row, wide ones do not", () => {
  assert.deepEqual(shape([entry("2020", [wide, tall]), entry("2020", [tall, tall])]), ["beside+beside"]);
  assert.deepEqual(shape([entry("2020", [tall, tall, tall, tall]), entry("2020", [wide, tall])]), ["full", "beside"]);
  // Different years only when neither has another entry to leave behind.
  assert.deepEqual(shape([entry("2020", [tall, tall]), entry("2019", [tall, tall])]), ["beside+beside"]);
  assert.deepEqual(
    shape([entry("2020", [tall, tall]), entry("2019", [tall, tall, tall, tall]), entry("2019", [tall, tall])]),
    ["beside", "full", "beside"],
  );
});

test("an entry without photos stands alone as text", () => {
  assert.deepEqual(shape([entry("2020", undefined), entry("2020", [wide])]), ["bare", "beside"]);
});

test("the year is printed once, and not repeated as a title", () => {
  const [a, b, c] = layout([entry("2020", [wide]), entry("2020", [wide]), entry("Childhood", [wide], "Childhood.")]).flat();
  assert.deepEqual([a.when, b.when, c.when, c.title], ["2020", null, "Childhood", null]);
  // A second one must keep its title, or it has no heading at all.
  const twice = layout([entry("Childhood", [wide], "Childhood"), entry("Childhood", [wide], "Childhood")]).flat();
  assert.deepEqual(twice.map((e) => e.when ?? e.title), ["Childhood", "Childhood"]);
});

test("on phones big sets break into two even rows", () => {
  assert.equal(breaks([tall, tall, tall, tall]), 2);
  assert.equal(breaks([wide, tall, tall]), 1);
  assert.equal(breaks([wide, tall, { width: 16, height: 9 }]), 2);
  assert.equal(breaks([wide, tall]), -1);
});

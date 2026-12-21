import {test} from "node:test";
import assert from "node:assert/strict";
import {prepare, findRecords} from "../web/records-search.mjs";

const planets = prepare([
  ["HD 10 b", "hd-10-b", "", ["mass"]],
  ["HD 1 b", "hd-1-b", "HD 1", ["minimum-mass"]],
  ["TRAPPIST-1 b", "trappist-1-b", "TRAPPIST-1", ["radius", "mass"]],
  ["TRAPPIST-1 e", "trappist-1-e", "TRAPPIST-1", ["radius", "orbital-period"]],
  ["A b", "a-b--abcd", "Étoile", ["orbital-period"]]
]);

test("directory matches space, dash and host variants with exact systems first", () => {
  assert.equal(findRecords(planets, "TRAPPIST 1e")[0].slug, "trappist-1-e");
  assert.equal(findRecords(planets, "trappist‑1")[0].slug, "trappist-1-b");
  assert.equal(findRecords(planets, "HD 1")[0].slug, "hd-1-b");
  assert.equal(findRecords(planets, "etoile")[0].slug, "a-b--abcd");
  assert.deepEqual(findRecords(planets, "unknown"), []);
});

test("each directory match qualifies for the selected measurement", () => {
  assert.deepEqual(findRecords(planets, "HD", "mass").map(p=>p.slug), ["hd-10-b"]);
  assert.deepEqual(findRecords(planets, "TRAPPIST-1", "minimum-mass"), []);
  assert.equal(findRecords(planets, "", "orbital-period").length, 2);
  assert.throws(() => prepare([["B c", "../unsafe", "", ["mass"]]]), /Unknown profile/);
});

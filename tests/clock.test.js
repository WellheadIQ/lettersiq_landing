import test from "node:test";
import assert from "node:assert/strict";
import { briefingClock } from "../src/scripts/clock.js";

test("the field countdown rolls forward at seven Central", () => {
  assert.equal(briefingClock(new Date("2026-12-14T12:59:59.880Z")).digits, "00:00:01");
  assert.equal(briefingClock(new Date("2026-12-14T13:00:00Z")).digits, "24:00:00");
  assert.equal(briefingClock(new Date("2026-07-14T11:30:00Z")).digits, "00:30:00");
});

test("the clock includes changes in Central daylight time overnight", () => {
  assert.equal(briefingClock(new Date("2026-03-07T13:00:00Z")).digits, "23:00:00");
  assert.equal(briefingClock(new Date("2026-10-31T12:00:00Z")).digits, "25:00:00");
});

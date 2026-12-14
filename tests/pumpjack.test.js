import test from "node:test";
import assert from "node:assert/strict";
import { fieldLinkage, solvePumpjack } from "../src/lib/pumpjackKinematics.js";

test("the field rig maintains its linkage through a full stroke", () => {
  const { C, r, L, P } = fieldLinkage;
  let minAngle = Infinity;
  let maxAngle = -Infinity;
  for (let i = 0; i <= 360; i++) {
    const { phi, K, E, carrierY } = solvePumpjack((i * Math.PI) / 180, fieldLinkage);
    assert.ok(Math.abs(Math.hypot(K[0] - C[0], K[1] - C[1]) - r) < 1e-6);
    assert.ok(Math.abs(Math.hypot(E[0] - K[0], E[1] - K[1]) - L) < 1e-6);
    assert.ok(carrierY > P[1] && carrierY < -1.5, "carrier clears wellhead and pivot");
    minAngle = Math.min(minAngle, phi);
    maxAngle = Math.max(maxAngle, phi);
  }
  assert.ok(minAngle < 0 && maxAngle > 0);
});

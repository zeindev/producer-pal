// Producer Pal
// Copyright (C) 2026 Adam Murray
// AI assistance: Claude (Anthropic)
// SPDX-License-Identifier: GPL-3.0-or-later

// Split from update-device-param-setters.test.ts (line limit) — covers the
// bare-numeric (non-string) str_for_value label case specifically.

import { beforeEach, describe, expect, it } from "vitest";
import {
  type RegisteredMockObject,
  children,
  expectValueSet,
  livePath,
  registerMockObject,
  updateDevice,
} from "../update-device-test-helpers.ts";

describe("binary search with a bare-numeric (non-string) label", () => {
  let param: RegisteredMockObject;

  beforeEach(() => {
    registerMockObject("dev1", {
      path: livePath.track(0).device(0),
      type: "Device",
      properties: { parameters: children("cutoff-param") },
    });
    // Reproduces Analog's real "F1 Freq": a log-scaled 30-22000 Hz cutoff
    // whose str_for_value returns a bare JS *number* (not a string) for any
    // display value with no unit suffix — i.e. everything under 1kHz, which
    // includes the 0.5 raw midpoint (~834). A `typeof label === "string"`
    // guard in the label parser used to reject that midpoint label outright,
    // making the search return the unconverged midpoint on its first
    // iteration for every target, regardless of value.
    param = registerMockObject("cutoff-param", {
      properties: {
        name: "F1 Freq",
        original_name: "F1 Freq",
        is_quantized: 0,
        value: 1,
        min: 0,
        max: 1,
      },
      methods: {
        str_for_value: (v: unknown) => {
          const hz = 30 * Math.pow(22000 / 30, Number(v));
          const rounded =
            hz >= 1000 ? Math.round(hz / 100) / 10 : Math.round(hz);

          return hz >= 1000 ? `${rounded}k` : rounded;
        },
      },
    });
  });

  it("converges instead of sticking at the raw midpoint", () => {
    updateDevice({
      ids: "dev1",
      params: [{ name: "F1 Freq", value: "5000" }],
    });

    const raw = expectValueSet(param);

    expect(raw).not.toBeCloseTo(0.5, 2);

    const displayValue = 30 * Math.pow(22000 / 30, raw);

    expect(displayValue).toBeCloseTo(5000, -2);
  });

  it("converges for a sub-1kHz target whose own label is also numeric", () => {
    updateDevice({
      ids: "dev1",
      params: [{ name: "F1 Freq", value: "200" }],
    });

    const displayValue = 30 * Math.pow(22000 / 30, expectValueSet(param));

    expect(displayValue).toBeCloseTo(200, -1);
  });
});

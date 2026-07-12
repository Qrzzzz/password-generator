import { describe, expect, it } from "vitest";

import {
  assertRandomResult,
  randomInt,
  secureRandomInt,
  shuffleWithRandom,
  type RandomSource,
  type RandomValuesSource,
} from "../src/core";

class SequenceValues implements RandomValuesSource {
  readonly values: number[];
  calls = 0;

  constructor(values: number[]) {
    this.values = [...values];
  }

  getRandomValues(array: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer> {
    const value = this.values[this.calls];
    if (value === undefined) throw new Error("test source exhausted");
    this.calls += 1;
    array[0] = value;
    return array;
  }
}

describe("secureRandomInt", () => {
  it.each([0, -1, 1.5, Number.NaN, 0x1_0000_0001])("rejects invalid range %s", (range) => {
    expect(() => secureRandomInt(range, new SequenceValues([0]))).toThrow(RangeError);
  });

  it("uses rejection sampling instead of modulo-biased values", () => {
    const source = new SequenceValues([0xffff_ffff, 27]);
    expect(secureRandomInt(10, source)).toBe(7);
    expect(source.calls).toBe(2);
  });

  it("supports the full uint32 range", () => {
    const source = new SequenceValues([0xffff_ffff]);
    expect(secureRandomInt(0x1_0000_0000, source)).toBe(0xffff_ffff);
  });

  it("never asks the entropy source when the range is invalid", () => {
    const source = new SequenceValues([4]);
    expect(() => secureRandomInt(0, source)).toThrow();
    expect(source.calls).toBe(0);
  });
});

describe("injectable random helpers", () => {
  it("validates injected RandomSource output", () => {
    expect(() => assertRandomResult(-1, 4)).toThrow(RangeError);
    expect(() => assertRandomResult(4, 4)).toThrow(RangeError);
    expect(() => assertRandomResult(1.2, 4)).toThrow(RangeError);
    expect(assertRandomResult(3, 4)).toBe(3);
  });

  it("routes integer selection through the injected source", () => {
    const calls: number[] = [];
    const source: RandomSource = {
      nextInt(maxExclusive) {
        calls.push(maxExclusive);
        return maxExclusive - 1;
      },
    };
    expect(randomInt(source, 9)).toBe(8);
    expect(calls).toEqual([9]);
  });

  it("shuffles without mutating the input", () => {
    const input = [1, 2, 3, 4];
    const source: RandomSource = { nextInt: () => 0 };
    expect(shuffleWithRandom(input, source)).toEqual([2, 3, 4, 1]);
    expect(input).toEqual([1, 2, 3, 4]);
  });
});

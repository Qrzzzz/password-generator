import type { RandomSource, RandomValuesSource } from "./types";

const UINT32_RANGE = 0x1_0000_0000;

function currentCrypto(): RandomValuesSource | undefined {
  const candidate = globalThis.crypto;
  if (candidate === undefined || typeof candidate.getRandomValues !== "function") {
    return undefined;
  }
  return {
    getRandomValues(array: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer> {
      return candidate.getRandomValues(array);
    },
  };
}

export function isSecureRandomAvailable(): boolean {
  return currentCrypto() !== undefined;
}

export function secureRandomInt(
  maxExclusive: number,
  source: RandomValuesSource | undefined = currentCrypto(),
): number {
  if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > UINT32_RANGE) {
    throw new RangeError("Invalid random range");
  }
  if (source === undefined) {
    throw new Error("当前浏览器不支持所需的安全随机源，因此无法生成密码。");
  }

  const acceptedLimit = UINT32_RANGE - (UINT32_RANGE % maxExclusive);
  const buffer = new Uint32Array(1);

  while (true) {
    source.getRandomValues(buffer);
    const value = buffer[0];
    if (value !== undefined && value < acceptedLimit) {
      return value % maxExclusive;
    }
  }
}

export function createCryptoRandomSource(
  source: RandomValuesSource | undefined = currentCrypto(),
): RandomSource {
  if (source === undefined) {
    throw new Error("当前浏览器不支持所需的安全随机源，因此无法生成密码。");
  }
  return {
    nextInt(maxExclusive: number): number {
      return secureRandomInt(maxExclusive, source);
    },
  };
}

export function assertRandomResult(value: number, maxExclusive: number): number {
  if (!Number.isSafeInteger(value) || value < 0 || value >= maxExclusive) {
    throw new RangeError(
      `RandomSource returned ${String(value)} for range [0, ${String(maxExclusive)}).`,
    );
  }
  return value;
}

export function randomInt(random: RandomSource, maxExclusive: number): number {
  if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1) {
    throw new RangeError("Invalid random range");
  }
  return assertRandomResult(random.nextInt(maxExclusive), maxExclusive);
}

export function shuffleWithRandom<T>(values: readonly T[], random: RandomSource): T[] {
  const output = [...values];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(random, index + 1);
    [output[index], output[swapIndex]] = [output[swapIndex]!, output[index]!];
  }
  return output;
}

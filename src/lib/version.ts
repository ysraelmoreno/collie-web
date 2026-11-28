/** A major release: `X.0.0` with X ≥ 1 (1.0.0, 2.0.0…). 0.x and patch/minor versions are not. */
export const isMajor = (v: string) => /^[1-9]\d*\.0\.0$/.test(v);

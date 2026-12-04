// Money is handled in integer cents to avoid floating point drift.
const toCents = (v) => Math.round(Number(v) * 100);
const fromCents = (c) => (Math.round(c) / 100).toFixed(2);
const round2 = (v) => fromCents(toCents(v));
module.exports = { toCents, fromCents, round2 };

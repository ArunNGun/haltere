/**
 * @haltere/engine
 *
 * The Haltere training engine. Apache-2.0.
 *
 * No DOM, no I/O, no runtime dependencies. Runs unchanged in Node, a browser main thread and a
 * worker. Every constant is registered with an evidence tier; call `registry()` to enumerate what
 * the engine knows versus what it is assuming.
 *
 * The thesis, in two equations:
 *
 *   g(s)     = 1.836 * (sqrt(s+1) - 1)     expected % muscle size change at s weekly sets
 *   dg/ds    = 0.918 / sqrt(s+1)           what the next set is worth
 *
 * Divide the second by the minutes a set costs and every programming decision becomes arithmetic.
 */

export * from './evidence.js';
export * from './types.js';
export * from './doseResponse.js';
export * from './e1rm.js';
export * from './repCurve.js';
export * from './calibration.js';
export * from './estimator.js';
export * from './rounding.js';
export * from './allocator.js';
export * from './prescriber.js';
export * from './recovery.js';
export * from './ledger.js';

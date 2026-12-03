// Whole numbers from the environment, so the runner VM can take more programs at once without a code change.
const fromEnv = (name, fallback, max) => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= 1 && value <= max ? value : fallback;
};

export const LIMITS = {
  compileTimeoutMs: 10_000,
  runTimeoutMs: 3_000,
  interactiveTimeoutMs: 30_000,
  memoryMb: 128,
  maxOutputBytes: 64 * 1024,
  maxCompileOutputBytes: 8 * 1024,
  maxPids: 32,
  maxFileSizeKb: 1024,
  maxConcurrent: fromEnv('RUNNER_MAX_CONCURRENT', 2, 64),
  maxQueued: fromEnv('RUNNER_MAX_QUEUED', 10, 500),
};

export const MAX_CODE_LENGTH = 20_000;
export const MAX_STDIN_LENGTH = 5_000;

// retry.js
// LehighValleyLive and District XI sometimes don't answer GitHub's servers
// (timeouts, empty pages). Try a few times, pausing between tries, before giving up.

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Runs `attempt()` up to `tries` times. A thrown error or a falsy result counts as a miss.
async function withRetry(attempt, { tries = 3, waitMs = [5000, 20000] } = {}) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      return await attempt();
    } catch (err) {
      lastErr = err;
      if (err.noRetry) throw err;
    }
    if (i < tries - 1) await sleep(waitMs[Math.min(i, waitMs.length - 1)]);
  }
  throw lastErr;
}

// Prints a yellow warning in the GitHub Actions run (a plain line when run on the Mac).
function warn(msg) {
  console.log(process.env.GITHUB_ACTIONS ? `::warning::${msg}` : `Warning: ${msg}`);
}

module.exports = { withRetry, warn };

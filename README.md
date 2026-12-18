# Reserve missing-price regression

Fix commit `1af4136bd3ebd9e10ebf4a1baf1b952cc5a3f1a5`.

The production Reserve adapter awaits price requests with Promise.allSettled and values rejected or missing responses as zero. The replay demonstrates that positive ProtocolFeePaid and FolioFeePaid events become false zero fees/revenue when their price request fails.

The same hour, 17 December 2026 00:00–01:00 UTC, is held constant. A simulated $2 price values fee events at $30 fees, $20 revenue and $10 supply-side revenue on both versions. Rejected, absent and zero prices return false zeroes before the patch and reject afterward. A non-numeric price gets an explicit error afterward. Inactive folios, zero-valued events and a successful retry are also covered.

The script uses the production adapter and SDK Balances, with simulated event logs and API responses. It does not measure the impact on stored production history.

```sh
TS_NODE_PROJECT="$REPO/tsconfig.json" node replay.cjs "$REPO" before
# Apply the patch.
TS_NODE_PROJECT="$REPO/tsconfig.json" node replay.cjs "$REPO" after
pnpm run ts-check
pnpm run ts-check-cli
```

Both TypeScript checks and git diff --check passed. The screenshot displays a report of the controlled replay results.

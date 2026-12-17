# Upshift vault failure propagation

Base `d6872b7`. Fix `b21bd2f545e2680796f2c538349132f4b906dda4`.

The production adapter ignored every rejection from Promise.allSettled. The fix uses the existing PromisePool dependency and propagates a collected error before returning balances.

The regression script uses the production adapter and SDK Balances. Two simulated vaults produce 200 base units of fees, 20 of revenue and 180 of supplier revenue. With one simulated RPC failure the base adapter returns 100 in fees. With both vaults failing it returns zero. The fix rejects both failed runs. Successful retries and chain filtering pass.

```sh
TS_NODE_PROJECT="$REPO/tsconfig.json" node replay.cjs "$REPO" before
# Apply the fix.
TS_NODE_PROJECT="$REPO/tsconfig.json" node replay.cjs "$REPO" after
```

The independent healthy control captures public API metadata from https://api.upshift.finance/v1/tokenized_vaults on 17 December 2026, keeping the fields used by the adapter for its 10 Stellar vaults. Both versions replay this same snapshot over 16 December UTC. The exact USD metrics match before and after, with dailyFees 36953.57292547921 and dailyRevenue 486.44964890493384.

For the snapshot replay, run the following from the repository root, adjusting the evidence path.

```sh
node -r ts-node/register/transpile-only -r "$EVIDENCE/snapshot-preload.cjs" cli/testAdapter.ts fees upshift 2026-12-17 stellar
node -r ts-node/register/transpile-only "$EVIDENCE/measure-stellar.cjs" after
pnpm run ts-check
pnpm run ts-check-cli
```

The normal `pnpm test fees upshift 2026-12-17 stellar` command also passed against the live public API. Faults and RPC yields in replay.cjs are simulated. The screenshot is a report of these test results. A failed production day and its historical dollar undercount have yet to be established.

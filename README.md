# N1 normalized-volume attribution regression

Issue https://github.com/DefiLlama/dimension-adapters/issues/11747

The public normalized-volume overview currently assigns the `01` market source to module `o1-exchange`, listing 7214, o1.exchange Trading Terminal. The fix changes the factory key to `n1-exchange`, the existing N1 Exchange adapter slug.

The public source responses were captured on 9 December 2026 from the following endpoints.

- https://api.llama.fi/overview/normalized-volume?dataType=dailyNormalizedVolume
- https://api.llama.fi/overview/normalized-volume?dataType=dailyActiveLiquidity

The check replays published aggregate values through a local HTTP fixture in the format consumed by the factory's history parser. It tests identity resolution and metric preservation. Internal market credentials were unavailable. Segment-level data and an independent recalculation of normalized volume remain unverified.

140 complete days, 22 July through 8 December 2026, were checked before and after. Each run makes 280 metric assertions. Daily values are identical, with total normalized volume of $363,280,619. On 8 December the normalized volume is $1,081,353 and active liquidity is $1,802,252.

```sh
TS_NODE_PROJECT="$REPO/tsconfig.json" node check.cjs "$REPO" before cli
# Apply the one-line factory key change.
TS_NODE_PROJECT="$REPO/tsconfig.json" node check.cjs "$REPO" after cli
```

The script checks the real factory resolver and calls the normal CLI test against the fixture for 8 December. `pnpm run ts-check`, `pnpm run ts-check-cli`, `pnpm run build`, and `git diff --check` passed.

Historical series migration and server listing wiring require maintainer access. The code preserves the existing 6 May 2026 start. The requested handling of 01-era history is documented in the PR.

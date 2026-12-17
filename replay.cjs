const path = require('node:path')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const repo = process.argv[2]
const phase = process.argv[3]
require(path.join(repo, 'node_modules/ts-node/register/transpile-only'))
const { Balances } = require(path.join(repo, 'node_modules/@defillama/sdk'))
const helper = require(path.join(repo, 'helpers/erc4626'))
const token = '0x0000000000000000000000000000000000000001'
const options = {
  chain: 'ethereum',
  fromTimestamp: Date.parse('2026-12-16T00:00:00Z') / 1000,
  toTimestamp: Date.parse('2026-12-17T00:00:00Z') / 1000,
  createBalances: () => new Balances({ chain: 'ethereum' }),
  api: { call: async ({ abi }) => abi === 'address:asset' ? token : '1000' },
  preFetchedResults: ['vault-a', 'vault-b'].map(address => ({ address, chain: 1, internal_type: 'tokenizedVault', weekly_performance_fee_bps: 10 })),
}
let failures = new Set()
helper.getERC4626VaultsYield = async ({ vaults }) => {
  if (failures.has(vaults[0])) throw new Error(`RPC unavailable for ${vaults[0]}`)
  const balances = new Balances({ chain: 'ethereum' })
  balances.add(token, 90)
  return balances
}
const adapter = require(path.join(repo, 'fees/upshift')).default
const totals = result => Object.fromEntries(['dailyFees','dailyRevenue','dailySupplySideRevenue'].map(metric => [metric, Number(Object.values(result[metric]._balances)[0] ?? 0)]))
async function main() {
  const results = []
  failures = new Set()
  const healthy = totals(await adapter.fetch(options))
  assert.deepEqual(healthy, { dailyFees: 200, dailyRevenue: 20.000000000000007, dailySupplySideRevenue: 180 })
  results.push({ case: 'two healthy vaults', result: healthy })
  for (const failed of [['vault-b'], ['vault-a', 'vault-b']]) {
    failures = new Set(failed)
    if (phase === 'before') {
      const published = totals(await adapter.fetch(options))
      results.push({ case: `${failed.length} failed vault(s)`, result: published, outcome: 'incorrect partial/zero result returned' })
    } else {
      await assert.rejects(() => adapter.fetch(options), /RPC unavailable/)
      results.push({ case: `${failed.length} failed vault(s)`, outcome: 'error propagated, no result returned' })
    }
  }
  failures = new Set()
  const retry = totals(await adapter.fetch(options))
  assert.deepEqual(retry, healthy)
  results.push({ case: 'successful retry', result: retry })
  const otherChain = await adapter.fetch({ ...options, chain: 'base' })
  assert.equal(Object.keys(otherChain.dailyFees._balances).length, 0)
  results.push({ case: 'vaults from other chains excluded', outcome: 'PASS' })
  fs.writeFileSync(path.join(__dirname, `${phase}.json`), JSON.stringify(results, null, 2))
  console.log(JSON.stringify({ phase, window: '2026-12-16 UTC', unit: 'fixture underlying token base units', results }, null, 2))
  console.log('Production adapter and SDK Balances. Vault metadata, RPC yields, and failures are simulated.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })

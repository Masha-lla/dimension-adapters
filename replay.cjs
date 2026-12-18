const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const repo = process.argv[2]
const phase = process.argv[3]
require(path.join(repo, 'node_modules/ts-node/register/transpile-only'))
const { Balances } = require(path.join(repo, 'node_modules/@defillama/sdk'))
const fetchModule = require(path.join(repo, 'utils/fetchURL'))
let mode = 'healthy'
fetchModule.default = async () => {
  if (mode === 'rejected') throw new Error('Price API unavailable')
  if (mode === 'missing') return {}
  return { price: mode === 'zero' ? 0 : mode === 'invalid' ? 'bad' : 2 }
}
const adapter = require(path.join(repo, 'fees/reserve')).default
let active = true
let zeroAmounts = false
const options = {
  chain: 'bsc', fromTimestamp: 1797465600, toTimestamp: 1797469200,
  createBalances: () => new Balances({ chain: 'bsc' }),
  getLogs: async ({ eventAbi }) => {
    if (eventAbi.includes('FolioDeployed')) return [{ folio: '0x0000000000000000000000000000000000000001' }]
    if (eventAbi.includes('ProtocolFeePaid')) return [active ? [{ amount: zeroAmounts ? '0' : '10000000000000000000' }] : []]
    if (eventAbi.includes('FolioFeePaid')) return [active ? [{ amount: zeroAmounts ? '0' : '5000000000000000000' }] : []]
    return []
  },
  fromApi: { multiCall: async () => [] },
  toApi: { multiCall: async () => [] },
  api: { multiCall: async () => [] },
}
const measure = async () => {
  const result = await adapter.fetch(options)
  const out = {}
  for (const key of ['dailyFees','dailyRevenue','dailyHoldersRevenue','dailySupplySideRevenue']) out[key] = await result[key].getUSDValue()
  return out
}
async function main() {
  const results = []
  const healthy = await measure()
  assert.deepEqual(healthy, { dailyFees: 30, dailyRevenue: 20, dailyHoldersRevenue: 20, dailySupplySideRevenue: 10 })
  results.push({ case: 'healthy price', result: healthy })
  for (const failure of ['rejected','missing','zero','invalid']) {
    mode = failure
    if (phase === 'after') {
      await assert.rejects(measure, /Missing or invalid Reserve price/)
      results.push({ case: failure, result: 'rejects incomplete valuation' })
    } else {
      try { results.push({ case: failure, result: await measure() }) }
      catch (error) { results.push({ case: failure, error: error.message }) }
    }
  }
  active = false
  mode = 'rejected'
  assert.equal((await measure()).dailyFees, 0)
  results.push({ case: 'inactive folio and unavailable price', result: 'zero fees preserved' })
  active = true
  zeroAmounts = true
  assert.equal((await measure()).dailyFees, 0)
  results.push({ case: 'zero-valued fee events and unavailable price', result: 'zero fees preserved' })
  zeroAmounts = false
  mode = 'healthy'
  assert.deepEqual(await measure(), healthy)
  results.push({ case: 'successful retry', result: healthy })
  fs.writeFileSync(path.join(__dirname, `${phase}.json`), JSON.stringify(results, null, 2))
  console.log(JSON.stringify({ window: '2026-12-17 00:00–01:00 UTC', phase, results }, null, 2))
  console.log('Production adapter and SDK Balances with simulated fee events and price API responses. Historical production impact is unmeasured.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })

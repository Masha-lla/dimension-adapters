const fs = require('node:fs')
const path = require('node:path')
const { Balances } = require(path.join(process.cwd(), 'node_modules/@defillama/sdk'))
const adapter = require(path.join(process.cwd(), 'fees/upshift')).default
async function main() {
  const result = await adapter.fetch({
    chain: 'stellar',
    fromTimestamp: Date.parse('2026-12-16T00:00:00Z') / 1000,
    toTimestamp: Date.parse('2026-12-17T00:00:00Z') / 1000 - 1,
    preFetchedResults: JSON.parse(fs.readFileSync(path.join(__dirname, 'stellar-snapshot.json'))),
    createBalances: () => new Balances({ chain: 'stellar' }),
  })
  const output = {}
  for (const key of ['dailyFees','dailyRevenue','dailyProtocolRevenue','dailySupplySideRevenue']) output[key] = await result[key].getUSDValue()
  console.log(JSON.stringify(output, null, 2))
  fs.writeFileSync(path.join(__dirname, `stellar-${process.argv[2]}.json`), JSON.stringify(output, null, 2))
}
main().catch(error => { console.error(error); process.exitCode = 1 })

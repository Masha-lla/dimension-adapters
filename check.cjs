const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const repo = process.argv[2]
const phase = process.argv[3]
require(path.join(repo, 'node_modules/ts-node/register/transpile-only'))
const source = JSON.parse(fs.readFileSync(path.join(__dirname, 'overview.json')))
const liquidity = JSON.parse(fs.readFileSync(path.join(__dirname, 'liquidity-overview.json')))
const name = 'o1.exchange Trading Terminal'
const cutoff = Date.parse('2026-12-09T00:00:00Z') / 1000
const liquidityByDay = new Map(liquidity.totalDataChartBreakdown.map(([day, values]) => [day, values[name]]))
const rows = source.totalDataChartBreakdown.filter(([day, values]) => day < cutoff && typeof values[name] === 'number' && typeof liquidityByDay.get(day) === 'number')
const fixture = {
  days: rows.map(([day]) => day),
  key: ['linear_perp_normalized_volume', 'linear_perp_active_liquidity'],
  series: [rows.map(([, values]) => values[name]), rows.map(([day]) => liquidityByDay.get(day))],
  freshness: { first_day: rows[0][0], last_day: rows.at(-1)[0] },
}
const server = http.createServer((request, response) => {
  assert.equal(request.url, '/fixture/local-test/01/series/all.json')
  response.setHeader('Content-Type', 'application/json')
  response.end(JSON.stringify(fixture))
})
async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  process.env.INTERNAL_API_KEY = 'local-test'
  process.env.MARKETS_API = `http://127.0.0.1:${server.address().port}/fixture/{key}`
  const { getAdapter, protocolList } = require(path.join(repo, 'factory/normalizedVolume'))
  const { importAdapter } = require(path.join(repo, 'adapters/utils/importAdapter'))
  const slug = phase === 'before' ? 'o1-exchange' : 'n1-exchange'
  assert.equal(!!getAdapter('n1-exchange'), phase === 'after')
  assert.equal(!!getAdapter('o1-exchange'), phase === 'before')
  assert.equal(protocolList.length, 30)
  const { adapter, source: adapterSource } = await importAdapter('normalized-volume', slug, path.join(repo, 'normalized-volume', slug))
  assert.equal(adapterSource, 'factory')
  assert.equal(adapter.adapter.off_chain.start, '2026-05-06')
  const results = []
  for (const [day, values] of rows) {
    const result = await adapter.adapter.off_chain.fetch({ startOfDay: day, endTimestamp: day + 86400, dateString: new Date(day * 1000).toISOString().slice(0, 10) })
    assert.equal(result.dailyNormalizedVolume, values[name])
    assert.equal(result.dailyActiveLiquidity, liquidityByDay.get(day))
    results.push({ day, ...result })
  }
  fs.writeFileSync(path.join(__dirname, `${phase}-results.json`), JSON.stringify({ slug, results }, null, 2))
  console.log(JSON.stringify({ phase, slug, days: results.length, firstDay: new Date(rows[0][0]*1000).toISOString().slice(0,10), lastDay: new Date(rows.at(-1)[0]*1000).toISOString().slice(0,10), totalNormalizedVolume: results.reduce((total, row) => total + row.dailyNormalizedVolume, 0), latest: results.at(-1), factoryResolution: 'PASS', metricAssertions: results.length * 2 }, null, 2))
  if (process.argv[4] === 'cli') {
    const child = spawn('pnpm', ['test', 'normalized-volume', slug, '2026-12-09'], { cwd: repo, env: process.env })
    const output = fs.createWriteStream(path.join(__dirname, `${phase}-cli.log`))
    child.stdout.pipe(output)
    child.stderr.pipe(output)
    const code = await new Promise(resolve => child.on('close', resolve))
    assert.equal(code, 0)
    console.log('Normal CLI entry point passed for 2026-12-08 UTC.')
  }
  console.log('Source is a local replay of published aggregate metrics. Internal markets API and segment-level data remain unverified.')
}
main().catch(error => { console.error(error); process.exitCode = 1 }).finally(() => server.close())

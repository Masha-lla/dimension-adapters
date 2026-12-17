const path = require('node:path')
const fs = require('node:fs')
const repo = process.cwd()
const cache = require(path.join(repo, 'helpers/cache'))
const original = cache.getConfig
const snapshot = JSON.parse(fs.readFileSync(path.join(__dirname, 'stellar-snapshot.json')))
cache.getConfig = (project, ...args) => project === 'upshift-vaults' ? Promise.resolve(snapshot) : original(project, ...args)
console.log('Replaying captured public Upshift Stellar metadata, 17 December 2026.')

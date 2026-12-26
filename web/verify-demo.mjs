import assert from 'node:assert/strict'
import { date, left, paid, late, done, pendingClose, validate } from './src/book.ts'
import { demoLoans } from './src/demoLoans.ts'
import { load, save, latest, BookChanged } from './src/demoStore.ts'

const rows = demoLoans()
validate(rows)
assert.equal(rows.length, 14)
assert(rows.every(row => row.date <= date()))
assert.equal(rows.filter(l => late(l)).length, 2)
assert.equal(rows.filter(done).length, 3)
assert.equal(rows.filter(pendingClose).length, 1)
const sample = rows.find(l => l.name === '云朵')
assert.equal(sample.sources.length, 2)
assert.equal(paid(sample), 258500)
assert.equal(left(sample), 1610000)
assert.equal(rows.find(l => l.plan === '月结').instalments.length, 3)
const a = await latest()
const next = a.book.loans.slice(1)
assert.equal((await load()).loans.length, 14)
await save(next)
assert.equal((await load()).loans.length, 13)
await assert.rejects(save(next, [], false, undefined, a.version), BookChanged)
const another = await import('./src/demoStore.ts?another-tab')
assert.equal((await another.load()).loans.length, 14)
console.log('PASS synthetic ledger, repayments, isolated writes and fresh page')

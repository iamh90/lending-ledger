// The demo build substitutes this module for store.ts. No IndexedDB, native bridge or cross-tab state.
import { parseBook, serializeBook, type Catalog, type Loan } from './book.ts'
import { demoLoans } from './demoLoans.ts'

export const mobile = false
export const nativeBook = null
export class BookChanged extends Error {}
let current = serializeBook(demoLoans())
let rev = 0

export async function latest() {
  return { version: { rev, format: current.format }, book: parseBook(current.bytes).book }
}

export async function load() {
  return (await latest()).book
}

export async function save(rows: Loan[], review: string[] = [], _snapshot = false, catalog?: Catalog,
                           expected = {rev, format:current.format}) {
  if (expected.rev !== rev) throw new BookChanged()
  current = serializeBook(rows, review, catalog)
  rev++
}

export async function snapshots(): Promise<string[]> { return [] }
export async function snapshotBook(): Promise<never> { throw new Error('体验版不读取本地副本') }

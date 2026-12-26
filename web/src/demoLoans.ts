import { date, fresh, type Loan, type Pay, type Source } from './book.ts'
import { generate } from './monthly.ts'

// All examples are invented. Offsets keep the demo useful across calendar years.
export function demoLoans(): Loan[] {
  function receipt(day: number, principal: number, interest = 0): Pay {
    return {
      id: crypto.randomUUID(), date: date(day), amount: (principal + interest) * 100,
      principal: principal * 100, note: '', kind: interest ? (principal ? '本息都有' : '利息') : '本金'
    }
  }
  function own(yuan: number): Source {
    return { name: '自有资金', amount: yuan * 100, state: '无需归还' }
  }
  function loan(name: string, type: string, day: number, yuan: number, fee: number, due: number,
                pays: Pay[] = [], closed?: number): Loan {
    return { ...fresh(), name, type, date: date(day), due: date(due),
      amount: yuan * 100, total: (yuan + fee) * 100, pays,
      sources: [own(yuan)], closed: closed == null ? '' : date(closed) }
  }
  const first = loan('云朵', '经营贷', -8, 18500, 185, 22, [receipt(-4, 2500), receipt(-1, 0, 85)])
  first.sources = [own(11500), {name:'银行借款', amount:700000, state:'部分归还', repaid:150000}]
  first.note = '样例 · 工作室采购'
  const monthly = loan('松果', '经营贷', -48, 24000, 360, 48)
  const start = date(-17)
  monthly.plan = '月结'
  monthly.instalments = generate({first:start, day:start.slice(-2), fee:'120', count:'3', byDate:false, end:''}, monthly.amount)
  monthly.due = monthly.instalments[2].date
  monthly.pays = [{...receipt(-17, 0, 120), allocation:{[monthly.instalments[0].id!]:12000}}]
  return [
    loan('小满', '消费贷', -1, 3600, 18, 29),
    loan('星桥', '私人借款', -3, 7500, 0, 12, [receipt(-1, 1500)]),
    loan('竹青', '经营贷', -5, 12600, 63, 25),
    first,
    loan('可乐', '消费贷', -10, 2350, 0, -1, [receipt(-2, 2350)], -2),
    loan('阿橙', '私人借款', -13, 4200, 0, 15),
    loan('梨子', '经营贷', -16, 31200, 156, 14, [receipt(-6, 6200)]),
    loan('南风', '消费贷', -21, 1600, 0, -3, [receipt(-7, 800)]),
    loan('纸鸢', '经营贷', -24, 9600, 48, 6, [receipt(-3, 9600, 48)]),
    loan('豆包', '私人借款', -27, 2700, 0, -5, [receipt(-6, 2700)], -6),
    loan('向日葵', '消费贷', -34, 6350, 32, -4, [receipt(-12, 2000)]),
    monthly,
    loan('晴空', '私人借款', -58, 5300, 0, 2, [receipt(-21, 1300)]),
    loan('风铃', '经营贷', -66, 15800, 158, -6, [receipt(-7, 15800, 158)], -7)
  ]
}

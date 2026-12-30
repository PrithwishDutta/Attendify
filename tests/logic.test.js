import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summarize, toCsv, lateAfter, dateKey, eachDate, hoursWorked } from '../src/lib/attendance.js'

const workDays = [1, 2, 3, 4, 5]
const rec = (date, status, extra = {}) => ({ date, status, checkIn: null, checkOut: null, ...extra })
// 2026-03-02 is a Monday.
const base = { from: '2026-03-01', to: '2026-03-08', today: '2026-03-20', joined: '2026-01-01', workDays }

test('counts statuses, absences and percentage', () => {
  const s = summarize([rec('2026-03-02', 'present'), rec('2026-03-03', 'late'), rec('2026-03-04', 'leave'), rec('2026-03-05', 'absent')], base)
  assert.deepEqual([s.present, s.late, s.leave, s.absent, s.expected, s.attended, s.percent], [1, 1, 1, 2, 4, 2, 50])
})
test('ignores days before joining and after today', () => {
  assert.equal(summarize([], { ...base, joined: '2026-03-05' }).absent, 2)
  assert.equal(summarize([], { ...base, today: '2026-03-04' }).absent, 2) // today itself is not absent yet
})
test('a backdated record before joining is still counted', () => {
  const s = summarize([rec('2026-03-02', 'present')], { ...base, joined: '2026-03-05' })
  assert.deepEqual([s.present, s.attended, s.expected], [1, 1, 5])
})
test('weekend work adds hours but does not push the percentage over 100', () => {
  const s = summarize([rec('2026-03-07', 'present', { checkIn: new Date(2026, 2, 7, 9), checkOut: new Date(2026, 2, 7, 13, 30) })],
    { ...base, from: '2026-03-07' })
  assert.deepEqual([s.present, s.hours, s.expected, s.percent], [1, 4.5, 0, null])
})
test('dates are local and ranges cross months and leap days', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 0, 10)), '2026-01-05')
  assert.deepEqual(eachDate('2028-02-28', '2028-03-01'), ['2028-02-28', '2028-02-29', '2028-03-01'])
})
test('late cut-off includes the grace period', () => {
  const cut = lateAfter('2026-03-02', { startTime: '09:50', graceMinutes: 15 })
  assert.deepEqual([cut.getHours(), cut.getMinutes()], [10, 5])
})
test('no hours without a check-out', () => assert.equal(hoursWorked({ checkIn: new Date(), checkOut: null }), 0))
test('CSV escapes quotes and blocks formulas', () => {
  assert.equal(toCsv([['a"b', '=1+1', 'x,y']]), '"a""b","\'=1+1","x,y"')
})

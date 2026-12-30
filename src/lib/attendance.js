// Pure attendance logic: no Firebase and no React, so it is easy to test.
export const QR_PREFIX = 'ATTENDIFY:'
export const DEFAULT_SETTINGS = { startTime: '09:30', graceMinutes: 15, workDays: [1, 2, 3, 4, 5] }

const pad = (n) => String(n).padStart(2, '0')

// Local calendar date as YYYY-MM-DD (toISOString would give the UTC date instead).
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const parseDateKey = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const atTime = (key, hhmm) => {
  const d = parseDateKey(key)
  const [h, m] = hhmm.split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return d
}

export const lateAfter = (key, settings) =>
  new Date(atTime(key, settings.startTime).getTime() + settings.graceMinutes * 60000)

export const formatTime = (d) => (d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—')

export function hoursWorked(record) {
  if (!record.checkIn || !record.checkOut) return 0
  return Math.max(0, (record.checkOut - record.checkIn) / 3600000)
}

export function eachDate(from, to) {
  const out = []
  for (const d = parseDateKey(from); dateKey(d) <= to; d.setDate(d.getDate() + 1)) out.push(dateKey(d))
  return out
}

/*
 * Summary for one employee between `from` and `to` (inclusive).
 * - Days before they joined or after today are ignored.
 * - A working day with no record counts as absent, except today (they may still arrive).
 * - Approved leave is left out of the attendance percentage.
 */
export function summarize(records, { from, to, joined, today = dateKey(), workDays }) {
  const byDate = new Map(records.filter((r) => r.date >= from && r.date <= to).map((r) => [r.date, r]))
  const firstRecord = [...byDate.keys()].sort()[0]
  let start = joined && joined > from ? joined : from
  if (firstRecord && firstRecord < start) start = firstRecord
  const end = to < today ? to : today

  const s = { present: 0, late: 0, leave: 0, absent: 0, hours: 0, expected: 0, attended: 0, percent: null }
  for (const r of byDate.values()) {
    if (r.status === 'present') s.present++
    if (r.status === 'late') s.late++
    if (r.status === 'leave') s.leave++
    s.hours += hoursWorked(r)
  }
  if (start > end) return s
  for (const date of eachDate(start, end)) {
    const record = byDate.get(date)
    const isWorkDay = workDays.includes(parseDateKey(date).getDay())
    if (!isWorkDay) {
      // An explicit "absent" mark still counts, even on a day off.
      if (record?.status === 'absent') s.absent++
      continue
    }
    if (record?.status === 'leave') continue
    if (!record && date === today) continue
    s.expected++
    if (record && record.status !== 'absent') s.attended++
    else s.absent++
  }
  if (s.expected) s.percent = Math.round((s.attended / s.expected) * 100)
  return s
}

export function toCsv(rows) {
  const cell = (value) => {
    let text = String(value ?? '')
    // Stop spreadsheet apps from running a name such as "=1+1" as a formula.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
    return `"${text.replace(/"/g, '""')}"`
  }
  return rows.map((row) => row.map(cell).join(',')).join('\r\n')
}

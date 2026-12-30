import { useState } from 'react'
import * as api from '../api.js'
import { useLive, Message, Stats } from '../ui.jsx'
import { dateKey, summarize, toCsv } from '../lib/attendance.js'

export default function Reports({ employees, settings }) {
  const today = dateKey()
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`)
  const [to, setTo] = useState(today)
  const records = useLive((n, e) => api.watchRecords(from, to, n, e), [from, to], [])

  const rows = employees
    .map((user) => ({
      user,
      s: summarize(records.data.filter((r) => r.uid === user.id), {
        from, to, today, workDays: settings.workDays, joined: user.createdAt ? dateKey(user.createdAt) : today,
      }),
      has: records.data.some((r) => r.uid === user.id),
    }))
    .filter((row) => row.user.active || row.has)

  const total = (key) => rows.reduce((sum, row) => sum + row.s[key], 0)
  const overall = total('expected') ? `${Math.round((total('attended') / total('expected')) * 100)}%` : '—'

  const download = () => {
    const csv = toCsv([
      ['Name', 'Email', 'From', 'To', 'On time', 'Late', 'Leave', 'Absent', 'Hours', 'Attendance %'],
      ...rows.map(({ user, s }) => [user.name, user.email, from, to, s.present, s.late, s.leave, s.absent, s.hours.toFixed(2), s.percent ?? '']),
    ])
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    link.download = `attendance_${from}_to_${to}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  return (
    <section className="card">
      <div className="row">
        <h2>Reports</h2>
        <label>From<input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} min={from} max={today} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
        <button disabled={records.loading || !rows.length} onClick={download}>Export CSV</button>
      </div>
      <Message error={records.error || (from > to ? 'The start date is after the end date.' : '')} />
      <Stats items={[['Attendance', overall], ['On time', total('present')], ['Late', total('late')], ['Absent', total('absent')], ['Hours', total('hours').toFixed(1)]]} />
      <div className="scroll">
        <table>
          <thead><tr><th>Name</th><th>On time</th><th>Late</th><th>Leave</th><th>Absent</th><th>Hours</th><th>Attendance</th></tr></thead>
          <tbody>
            {rows.map(({ user, s }) => (
              <tr key={user.id}>
                <td>{user.name}</td><td>{s.present}</td><td>{s.late}</td><td>{s.leave}</td><td>{s.absent}</td><td>{s.hours.toFixed(1)}</td>
                <td>
                  {s.percent === null ? '—' : (
                    <div className="meter"><div><i style={{ width: `${s.percent}%` }} /></div>{s.percent}%</div>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="7" className="muted">No approved employees yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  )
}

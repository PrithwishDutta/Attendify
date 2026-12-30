import { useState } from 'react'
import * as api from '../api.js'
import { errorText, useLive, Message, Badge, Stats } from '../ui.jsx'
import { dateKey, formatTime, hoursWorked, summarize, DEFAULT_SETTINGS } from '../lib/attendance.js'
import Scanner from './Scanner.jsx'

export default function Employee({ profile }) {
  const records = useLive((n, e) => api.watchMyRecords(profile.id, n, e), [profile.id], [])
  const settings = useLive(api.watchSettings, [], DEFAULT_SETTINGS)
  const [scanning, setScanning] = useState(false)
  const [pending, setPending] = useState(null) // a scanned check-out waiting for confirmation
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const today = dateKey()
  const todays = records.data.find((r) => r.date === today)
  const month = summarize(records.data, {
    from: `${today.slice(0, 8)}01`, to: today, today,
    joined: profile.createdAt ? dateKey(profile.createdAt) : today, workDays: settings.data.workDays,
  })

  const run = async (action) => {
    setBusy(true); setError(''); setOk('')
    try { await action() } catch (e) { setError(errorText(e)) }
    setBusy(false)
  }
  const onScan = (text) => {
    setScanning(false)
    run(async () => {
      const code = await api.readCode(profile.id, text)
      if (code.action === 'in') {
        const status = await api.checkIn(profile, code)
        setOk(status === 'late' ? 'Checked in (late).' : 'Checked in. Have a good day!')
      } else if (code.action === 'out') setPending(code)
      else setOk('Your attendance for today is already complete.')
    })
  }
  const confirmOut = () => run(async () => {
    const code = pending
    setPending(null)
    await api.checkOut(profile.id, code)
    setOk('Checked out. See you next time!')
  })

  return (
    <>
      <section className="card">
        <h2>Today</h2>
        {todays ? (
          <p><Badge status={todays.status} /> In {formatTime(todays.checkIn)} · Out {formatTime(todays.checkOut)}</p>
        ) : <p className="muted">You have not checked in yet.</p>}
        <Message error={error || records.error || settings.error} ok={ok} />
        {pending ? (
          <div className="row">
            <p>You checked in at {formatTime(pending.record.checkIn)}. Check out now?</p>
            <button onClick={confirmOut}>Check out</button>
            <button className="ghost" onClick={() => setPending(null)}>Cancel</button>
          </div>
        ) : scanning ? (
          <>
            <Scanner onScan={onScan} onError={(m) => { setScanning(false); setError(m) }} />
            <button className="ghost" onClick={() => setScanning(false)}>Cancel</button>
          </>
        ) : (
          <button disabled={busy || records.loading} onClick={() => { setError(''); setOk(''); setScanning(true) }}>
            {busy ? 'Please wait…' : 'Scan office QR code'}
          </button>
        )}
      </section>
      <section className="card">
        <h2>This month</h2>
        <Stats items={[['On time', month.present], ['Late', month.late], ['Leave', month.leave], ['Absent', month.absent],
          ['Hours', month.hours.toFixed(1)], ['Attendance', month.percent === null ? '—' : `${month.percent}%`]]} />
      </section>
      <section className="card">
        <h2>History</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Hours</th></tr></thead>
            <tbody>
              {[...records.data].sort((a, b) => b.date.localeCompare(a.date)).map((r) => (
                <tr key={r.id}>
                  <td>{r.date}</td><td><Badge status={r.status} /></td><td>{formatTime(r.checkIn)}</td>
                  <td>{formatTime(r.checkOut)}</td><td>{hoursWorked(r).toFixed(1)}</td>
                </tr>
              ))}
              {!records.data.length && <tr><td colSpan="5" className="muted">No records yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

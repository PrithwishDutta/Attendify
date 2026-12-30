import { useState } from 'react'
import * as api from '../api.js'
import { errorText, useLive, Message, Badge, Stats } from '../ui.jsx'
import { atTime, dateKey, formatTime } from '../lib/attendance.js'

const hhmm = (d) => (d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '')

export default function Today({ employees }) {
  const [date, setDate] = useState(dateKey())
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const records = useLive((n, e) => api.watchRecords(date, date, n, e), [date], [])
  const byUser = new Map(records.data.map((r) => [r.uid, r]))
  const active = employees.filter((u) => u.active || byUser.has(u.id))
  const count = (status) => active.filter((u) => byUser.get(u.id)?.status === status).length

  const attempt = async (action) => {
    setError('')
    try { await action() } catch (e) { setError(errorText(e)) }
  }
  const close = () => { setEditing(null); setError('') }
  const edit = (user) => {
    setError('')
    const r = byUser.get(user.id)
    setEditing({ user, status: r?.status || 'present', in: hhmm(r?.checkIn), out: hhmm(r?.checkOut) })
  }
  const save = (event) => {
    event.preventDefault()
    const { user, status } = editing
    const worked = status === 'present' || status === 'late'
    const checkIn = worked && editing.in ? atTime(date, editing.in) : null
    const checkOut = worked && editing.out ? atTime(date, editing.out) : null
    if (checkOut && (!checkIn || checkOut < checkIn)) return setError('Check-out needs an earlier check-in time.')
    attempt(async () => {
      await api.saveManualRecord(user, date, { status, checkIn, checkOut })
      close()
    })
  }

  return (
    <section className="card">
      <div className="row">
        <h2>Attendance</h2>
        <input type="date" value={date} max={dateKey()} onChange={(e) => { if (e.target.value) { setDate(e.target.value); close() } }} />
      </div>
      <Stats items={[['Employees', active.length], ['On time', count('present')], ['Late', count('late')], ['Leave', count('leave')],
        [date === dateKey() ? 'Not in yet' : 'No record', active.filter((u) => !byUser.has(u.id)).length]]} />
      <Message error={error || records.error} />
      {editing && (
        <form className="row panel" onSubmit={save}>
          <b>{editing.user.name}</b>
          <label>Status
            <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
              {['present', 'late', 'leave', 'absent'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>In<input type="time" value={editing.in} onChange={(e) => setEditing({ ...editing, in: e.target.value })} /></label>
          <label>Out<input type="time" value={editing.out} onChange={(e) => setEditing({ ...editing, out: e.target.value })} /></label>
          <button>Save</button>
          <button type="button" className="ghost" onClick={close}>Cancel</button>
        </form>
      )}
      <div className="scroll">
        <table>
          <thead><tr><th>Name</th><th>Status</th><th>In</th><th>Out</th><th>Source</th><th></th></tr></thead>
          <tbody>
            {active.map((user) => {
              const r = byUser.get(user.id)
              return (
                <tr key={user.id}>
                  <td>{user.name}</td><td>{r ? <Badge status={r.status} /> : <span className="muted">—</span>}</td>
                  <td>{formatTime(r?.checkIn)}</td><td>{formatTime(r?.checkOut)}</td><td>{r?.source || '—'}</td>
                  <td className="actions">
                    <button className="link" onClick={() => edit(user)}>Edit</button>
                    {r && <button className="link danger" onClick={() => window.confirm(`Delete ${user.name}'s record for ${date}?`) && attempt(() => api.deleteRecord(r.id))}>Delete</button>}
                  </td>
                </tr>
              )
            })}
            {!active.length && <tr><td colSpan="6" className="muted">No approved employees yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  )
}

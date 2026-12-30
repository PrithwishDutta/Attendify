import { useState } from 'react'
import * as api from '../api.js'
import { errorText, Message } from '../ui.jsx'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function Settings({ settings }) {
  const [form, setForm] = useState(settings)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const toggle = (day) => setForm({
    ...form,
    workDays: form.workDays.includes(day) ? form.workDays.filter((d) => d !== day) : [...form.workDays, day].sort(),
  })
  const save = async (event) => {
    event.preventDefault()
    setError(''); setOk('')
    if (!form.workDays.length) return setError('Choose at least one working day.')
    try {
      await api.saveSettings({ startTime: form.startTime, graceMinutes: Number(form.graceMinutes), workDays: form.workDays })
      setOk('Saved.')
    } catch (e) { setError(errorText(e)) }
  }
  return (
    <form className="card narrow" onSubmit={save}>
      <h2>Office settings</h2>
      <label>Office starts at<input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></label>
      <label>Grace period (minutes)<input type="number" min="0" max="240" step="1" required value={form.graceMinutes} onChange={(e) => setForm({ ...form, graceMinutes: e.target.value })} /></label>
      <fieldset>
        <legend>Working days</legend>
        {DAYS.map((name, day) => (
          <label key={name} className="check"><input type="checkbox" checked={form.workDays.includes(day)} onChange={() => toggle(day)} />{name}</label>
        ))}
      </fieldset>
      <Message error={error} ok={ok} />
      <button>Save</button>
    </form>
  )
}

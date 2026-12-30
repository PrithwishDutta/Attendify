import { useState } from 'react'
import * as api from '../api.js'
import { errorText, Message } from '../ui.jsx'

export default function Login() {
  const [isNew, setIsNew] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const run = async (action, success = '') => {
    setError(''); setOk(''); setBusy(true)
    try { await action(); setOk(success) } catch (e) { setError(errorText(e)) }
    setBusy(false)
  }
  const submit = (event) => {
    event.preventDefault()
    run(() => (isNew ? api.signUp(form.name, form.email, form.password) : api.signIn(form.email, form.password)))
  }

  return (
    <form className="card narrow" onSubmit={submit}>
      <h1>Attendify</h1>
      <p className="muted">{isNew ? 'Create your employee account' : 'Sign in to continue'}</p>
      {isNew && <label>Full name<input value={form.name} onChange={set('name')} required pattern=".*\S.*" maxLength={60} /></label>}
      <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
      <label>Password<input type="password" value={form.password} onChange={set('password')} required minLength={6} /></label>
      <Message error={error} ok={ok} />
      <button disabled={busy}>{isNew ? 'Create account' : 'Sign in'}</button>
      <button type="button" className="ghost" onClick={() => { setIsNew(!isNew); setError(''); setOk('') }}>
        {isNew ? 'I already have an account' : 'Create an account'}
      </button>
      {!isNew && (
        <button type="button" className="link" disabled={busy} onClick={() => (form.email
          ? run(() => api.resetPassword(form.email), 'If that account exists, a reset email has been sent.')
          : setError('Type your email first.'))}>Forgot password?</button>
      )}
    </form>
  )
}

import { useEffect, useState } from 'react'
import * as api from './api.js'
import { errorText, useLive, Message } from './ui.jsx'
import Login from './pages/Login.jsx'
import Employee from './pages/Employee.jsx'
import Admin from './pages/Admin.jsx'

export default function App() {
  const [user, setUser] = useState(undefined)
  useEffect(() => (api.isConfigured ? api.watchAuth(setUser) : undefined), [])

  if (!api.isConfigured) {
    return (
      <div className="card narrow">
        <h1>Almost there</h1>
        <p>Add your Firebase project settings to <code>src/firebaseConfig.js</code>, then start the app again. The steps are in <code>README.md</code>.</p>
      </div>
    )
  }
  if (user === undefined) return <p className="center">Loading…</p>
  if (!user) return <Login />
  return <Signed user={user} key={user.uid} />
}

function Signed({ user }) {
  const { data: profile, loading, error } = useLive((n, e) => api.watchProfile(user.uid, n, e), [user.uid], null)

  if (loading) return <p className="center">Loading…</p>
  if (!profile) return <FinishProfile user={user} loadError={error} />

  return (
    <>
      <header>
        <b>Attendify</b>
        <span>{profile.name} · {profile.role}</span>
        <button className="ghost" onClick={api.logOut}>Sign out</button>
      </header>
      <main>
        {!profile.active ? (
          <div className="card narrow">
            <h2>Waiting for approval</h2>
            <p>Ask your administrator to approve your account. This screen updates by itself.</p>
          </div>
        ) : profile.role === 'admin' ? <Admin me={profile} /> : <Employee profile={profile} />}
      </main>
    </>
  )
}

// Shown if the account exists but its profile was never saved (for example, rules not deployed yet).
function FinishProfile({ user, loadError }) {
  const [name, setName] = useState(user.displayName || '')
  const [error, setError] = useState('')
  const submit = async (event) => {
    event.preventDefault()
    setError('')
    try { await api.createProfile(user, name) } catch (e) { setError(errorText(e)) }
  }
  return (
    <form className="card narrow" onSubmit={submit}>
      <h2>Finish your profile</h2>
      <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} required pattern=".*\S.*" maxLength={60} /></label>
      <Message error={error || loadError} />
      <button>Save</button>
      <button type="button" className="ghost" onClick={api.logOut}>Sign out</button>
    </form>
  )
}

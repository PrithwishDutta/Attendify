import { useState } from 'react'
import * as api from '../api.js'
import { errorText, Message } from '../ui.jsx'

export default function Employees({ me, users }) {
  const [error, setError] = useState('')
  const change = async (user, changes) => {
    setError('')
    try { await api.updateUser(user.id, changes) } catch (e) { setError(errorText(e)) }
  }
  const sorted = [...users].sort((a, b) => a.active - b.active || a.name.localeCompare(b.name))

  return (
    <section className="card">
      <h2>Employees</h2>
      <Message error={error} />
      <div className="scroll">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th><th></th></tr></thead>
          <tbody>
            {sorted.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.active ? 'Approved' : 'Blocked / pending'}</td>
                <td className="actions">
                  {u.id === me.id ? <span className="muted">You</span> : (
                    <>
                      <button className="link" onClick={() => change(u, { active: !u.active })}>{u.active ? 'Block' : 'Approve'}</button>
                      <button className="link" onClick={() => window.confirm(`Change ${u.name}'s role?`) && change(u, { role: u.role === 'admin' ? 'employee' : 'admin' })}>
                        {u.role === 'admin' ? 'Make employee' : 'Make admin'}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

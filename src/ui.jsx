import { useEffect, useState } from 'react'

export function errorText(error) {
  const known = {
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/weak-password': 'Use a password of at least 6 characters.',
    'auth/invalid-email': 'That email address is not valid.',
    'auth/too-many-requests': 'Too many attempts. Wait a little and try again.',
    'auth/network-request-failed': 'No internet connection.',
    'permission-denied': 'Not allowed. The QR code may have expired: scan again.',
    unavailable: 'No internet connection.',
  }
  return known[error?.code] || error?.message || 'Something went wrong.'
}

// Subscribes to live data. `subscribe(next, error)` must return an unsubscribe function.
export function useLive(subscribe, deps, initial) {
  const [state, setState] = useState({ data: initial, loading: true, error: '' })
  useEffect(() => {
    setState({ data: initial, loading: true, error: '' })
    return subscribe(
      (data) => setState({ data, loading: false, error: '' }),
      (error) => setState({ data: initial, loading: false, error: errorText(error) }),
    )
  }, deps) // eslint-disable-line
  return state
}

export const Message = ({ error, ok }) => (
  <>
    {error && <p className="msg error" role="alert">{error}</p>}
    {ok && <p className="msg ok" role="status">{ok}</p>}
  </>
)

export const Badge = ({ status }) => <span className={`badge ${status}`}>{status}</span>

export const Stats = ({ items }) => (
  <div className="stats">
    {items.map(([label, value]) => (
      <div className="stat" key={label}><strong>{value}</strong><span>{label}</span></div>
    ))}
  </div>
)

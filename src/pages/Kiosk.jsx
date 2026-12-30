import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import * as api from '../api.js'
import { errorText } from '../ui.jsx'
import { formatTime, lateAfter, dateKey } from '../lib/attendance.js'

const REFRESH_MS = 30000
const LIFETIME_MS = 55000 // the rules reject a code 60 seconds after it was made

export default function Kiosk({ settings }) {
  const [code, setCode] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let stopped = false
    let expiry
    const made = []
    const refresh = async () => {
      const started = Date.now()
      try {
        const token = await api.createQrToken(settings)
        made.push(token.id)
        const image = await QRCode.toDataURL(token.text, { width: 360, margin: 2 })
        if (stopped) return
        setCode({ image, text: token.text })
        setError('')
        clearTimeout(expiry)
        // Never leave a dead code on screen (for example when the internet drops).
        expiry = setTimeout(() => setCode(null), LIFETIME_MS - (Date.now() - started))
        while (made.length > 2) api.deleteQrToken(made.shift()).catch(() => {})
      } catch (e) {
        if (!stopped) { setCode(null); setError(errorText(e)) }
      }
    }
    refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    return () => {
      stopped = true
      clearInterval(timer)
      clearTimeout(expiry)
      made.forEach((id) => api.deleteQrToken(id).catch(() => {}))
    }
  }, [settings.startTime, settings.graceMinutes]) // eslint-disable-line

  return (
    <section className="card center">
      <h2>Scan to check in or out</h2>
      {code ? <img src={code.image} alt="Attendance QR code" data-code={code.text} className="qr" />
        : <p className="qr placeholder">{error || 'Waiting for a new code… check your internet connection.'}</p>}
      <p className="muted">The code changes every 30 seconds. Late after {formatTime(lateAfter(dateKey(), settings))}.</p>
    </section>
  )
}

import { useState } from 'react'
import * as api from '../api.js'
import { useLive } from '../ui.jsx'
import { DEFAULT_SETTINGS } from '../lib/attendance.js'
import Kiosk from './Kiosk.jsx'
import Today from './Today.jsx'
import Employees from './Employees.jsx'
import Reports from './Reports.jsx'
import Settings from './Settings.jsx'

const TABS = ['QR code', 'Attendance', 'Employees', 'Reports', 'Settings']

export default function Admin({ me }) {
  const [tab, setTab] = useState(TABS[0])
  const settings = useLive(api.watchSettings, [], DEFAULT_SETTINGS)
  const users = useLive(api.watchUsers, [], [])
  const employees = users.data.filter((u) => u.role === 'employee').sort((a, b) => a.name.localeCompare(b.name))
  const waiting = users.data.filter((u) => !u.active).length
  const loadError = settings.error || users.error

  return (
    <>
      <nav>
        {TABS.map((t) => (
          <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>
            {t}{t === 'Employees' && waiting > 0 ? ` (${waiting} new)` : ''}
          </button>
        ))}
      </nav>
      {loadError && <p className="msg error">{loadError}</p>}
      {settings.loading || users.loading ? <p className="center">Loading…</p> : (
        <>
          {tab === 'QR code' && <Kiosk settings={settings.data} />}
          {tab === 'Attendance' && <Today employees={employees} />}
          {tab === 'Employees' && <Employees me={me} users={users.data} />}
          {tab === 'Reports' && <Reports employees={employees} settings={settings.data} />}
          {tab === 'Settings' && <Settings settings={settings.data} />}
        </>
      )}
    </>
  )
}

# Attendify

QR code attendance for an office. The PC app (admin) shows a QR code that changes every 30 seconds.
Employees scan it to check in, and scan again to check out.

**Built with:** React, Vite, Electron, Firebase Authentication, Cloud Firestore.

## Setup (about 15 minutes, free Firebase plan)

### 1. Install
Install Node.js LTS (22.12 or newer) from https://nodejs.org. Unzip this folder, open a terminal in it and run:

    npm install

### 2. Create the Firebase project (https://console.firebase.google.com)
1. **Add project** (any name; Analytics is not needed).
2. **Authentication > Sign-in method**: enable **Email/Password**.
3. **Firestore Database > Create database**: choose a nearby location (India: asia-south1) and **production mode**.
4. **Project settings > Your apps > Web (`</>`)**: register an app and copy the values into `src/firebaseConfig.js`.

### 3. Publish the security rules and the phone page
Replace YOUR_PROJECT_ID with your project id:

    npx firebase login
    npm run deploy -- --project YOUR_PROJECT_ID

This prints a link such as `https://YOUR_PROJECT_ID.web.app`. Employees open it on their phones.
**The app will not work until the rules are published.** Run this again after changing the code or rules.

### 4. Run the PC app

    npm start

To make an installer (on Windows this creates a Setup `.exe` in the `release` folder):

    npm run dist

### 5. Make yourself the admin (once)
1. In the app, choose **Create an account** and register.
2. In the Firebase console open **Firestore Database > users >** your document.
3. Change `role` to `admin` (string) and `active` to `true` (boolean).

The app switches to the admin screens by itself.

## Daily use
- **Admin:** set office hours in **Settings**, approve new people in **Employees**, leave **QR code** open at the entrance.
- **Employee:** open the web link on a phone, sign in, tap **Scan office QR code**.
- **Corrections and leave:** **Attendance** tab > pick a date > **Edit**.
- **Reports:** choose a date range; **Export CSV** opens in Excel.

## Tests

    npm test              # attendance calculations
    npm run test:rules    # security rules; needs Java 21 or newer

## How it works
| Data | Contents |
|---|---|
| `users/{uid}` | name, email, role, active |
| `settings/office` | start time, grace period, working days |
| `qrTokens/{random id}` | date, late cut-off, creation time |
| `attendance/{uid_date}` | status, check-in, check-out, source |

- `firestore.rules` enforces everything. Check-in times and the 60 second code expiry use Firebase server time, so changing a phone's clock does not help.
- One record per person per day, because the record id is `uid_date`.
- `src/api.js` holds all Firebase calls; `src/lib/attendance.js` holds the report calculations.

## Limitations
- Someone could photograph the code and send it to a colleague who uses it within 60 seconds. Preventing that needs a location or office Wi-Fi check.
- The PC showing the code is signed in as admin, so keep it where staff cannot use its mouse and keyboard.
- There is no holiday calendar: a holiday on a working day counts as absent unless you mark it as leave.
- Times are shown in the device's time zone; this assumes one office.

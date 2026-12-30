// Every Firebase call lives here.
import { initializeApp } from 'firebase/app'
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, sendPasswordResetEmail, updateProfile,
} from 'firebase/auth'
import {
  getFirestore, doc, getDocFromServer, setDoc, updateDoc, deleteDoc, onSnapshot, collection,
  query, where, serverTimestamp, Timestamp,
} from 'firebase/firestore'
import { firebaseConfig } from './firebaseConfig.js'
import { DEFAULT_SETTINGS, QR_PREFIX, lateAfter, dateKey } from './lib/attendance.js'

export const isConfigured = !Object.values(firebaseConfig).some((v) => v.includes('PASTE_'))

const app = isConfigured ? initializeApp(firebaseConfig) : null
const auth = app && getAuth(app)
const db = app && getFirestore(app)

const toDate = (t) => (t ? t.toDate() : null)
const fromDoc = (snap) => {
  // 'estimate' fills in server timestamps that are still on their way.
  const data = snap.data({ serverTimestamps: 'estimate' })
  return { ...data, id: snap.id, checkIn: toDate(data.checkIn), checkOut: toDate(data.checkOut), createdAt: toDate(data.createdAt) }
}
const list = (q, next, error) => onSnapshot(q, (snap) => next(snap.docs.map(fromDoc)), error)

// --- Accounts ---
export const watchAuth = (next) => onAuthStateChanged(auth, next)
export const signIn = (email, password) => signInWithEmailAndPassword(auth, email, password)
export const resetPassword = (email) => sendPasswordResetEmail(auth, email)
export const logOut = () => signOut(auth)

export async function createProfile(user, name) {
  await setDoc(doc(db, 'users', user.uid), {
    name: name.trim(), email: user.email, role: 'employee', active: false, createdAt: serverTimestamp(),
  })
}

export async function signUp(name, email, password) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password)
  await updateProfile(user, { displayName: name.trim() })
  await createProfile(user, name)
}

export const watchProfile = (uid, next, error) =>
  onSnapshot(doc(db, 'users', uid), (snap) => next(snap.exists() ? fromDoc(snap) : null), error)

// --- Office settings ---
export const watchSettings = (next, error) =>
  onSnapshot(doc(db, 'settings', 'office'), (snap) => next({ ...DEFAULT_SETTINGS, ...snap.data() }), error)
export const saveSettings = (settings) => setDoc(doc(db, 'settings', 'office'), settings)

// --- Employee ---
export const watchMyRecords = (uid, next, error) =>
  list(query(collection(db, 'attendance'), where('uid', '==', uid)), next, error)

// Reads a scanned code and says what it would do. Nothing is written yet.
export async function readCode(uid, text) {
  if (!text.startsWith(QR_PREFIX)) throw new Error('This is not an Attendify QR code.')
  const tokenId = text.slice(QR_PREFIX.length)
  if (!/^[A-Za-z0-9]{32}$/.test(tokenId)) throw new Error('This is not an Attendify QR code.')
  const token = await getDocFromServer(doc(db, 'qrTokens', tokenId))
  if (!token.exists()) throw new Error('This code has expired. Scan the one on screen now.')
  const { date, lateAfter: cutoff } = token.data()
  const snap = await getDocFromServer(doc(db, 'attendance', `${uid}_${date}`))
  const record = snap.exists() ? fromDoc(snap) : null
  const action = !record ? 'in' : record.checkIn && !record.checkOut ? 'out' : 'done'
  return { action, tokenId, date, cutoff: cutoff.toDate(), record }
}

export async function checkIn(profile, code) {
  const ref = doc(db, 'attendance', `${profile.id}_${code.date}`)
  const write = (status) => setDoc(ref, {
    uid: profile.id, name: profile.name, date: code.date, status, source: 'qr',
    token: code.tokenId, checkIn: serverTimestamp(), checkOut: null,
  })
  // The rules decide late/present using server time. The phone clock is only a first guess,
  // so if it is slightly wrong near the cut-off, the other value is the one accepted.
  const guess = new Date() > code.cutoff ? 'late' : 'present'
  try {
    await write(guess)
    return guess
  } catch (error) {
    if (error.code !== 'permission-denied') throw error
    const other = guess === 'late' ? 'present' : 'late'
    await write(other)
    return other
  }
}

export const checkOut = (uid, code) =>
  updateDoc(doc(db, 'attendance', `${uid}_${code.date}`), { checkOut: serverTimestamp(), outToken: code.tokenId })

// --- Admin ---
export async function createQrToken(settings) {
  const id = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => 'abcdefghijklmnopqrstuvwxyz012345'[b % 32]).join('')
  const tokenRef = doc(db, 'qrTokens', id)
  const date = dateKey()
  await setDoc(tokenRef, { date, lateAfter: Timestamp.fromDate(lateAfter(date, settings)), createdAt: serverTimestamp() })
  return { id: tokenRef.id, text: QR_PREFIX + tokenRef.id }
}
export const deleteQrToken = (id) => deleteDoc(doc(db, 'qrTokens', id))

export const watchUsers = (next, error) => list(collection(db, 'users'), next, error)
export const updateUser = (uid, changes) => updateDoc(doc(db, 'users', uid), changes)

export const watchRecords = (from, to, next, error) =>
  list(query(collection(db, 'attendance'), where('date', '>=', from), where('date', '<=', to)), next, error)

export const saveManualRecord = (user, date, { status, checkIn: inAt, checkOut: outAt }) =>
  setDoc(doc(db, 'attendance', `${user.id}_${date}`), {
    uid: user.id, name: user.name, date, status, source: 'manual',
    checkIn: inAt ? Timestamp.fromDate(inAt) : null,
    checkOut: outAt ? Timestamp.fromDate(outAt) : null,
  })
export const deleteRecord = (id) => deleteDoc(doc(db, 'attendance', id))

// Run with: npm run test:rules   (needs Java 21 or newer)
import { test, before, after, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, getDoc, getDocs, setDoc, updateDoc, collection, query, where, serverTimestamp, Timestamp } from 'firebase/firestore'

let env
const DATE = '2026-03-02'
const FUTURE = Timestamp.fromDate(new Date('2099-01-01'))
const PAST = Timestamp.fromDate(new Date('2000-01-01'))
const as = (uid) => env.authenticatedContext(uid, { email: `${uid}@x.com` }).firestore()
const person = (name, role, active) => ({ name, email: `${name}@x.com`, role, active, createdAt: Timestamp.now() })
const scan = (uid, extra = {}) => ({
  uid, name: uid, date: DATE, status: 'present', source: 'qr', token: 'live', checkIn: serverTimestamp(), checkOut: null, ...extra,
})

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-attendify', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
after(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'users/boss'), person('boss', 'admin', true))
    await setDoc(doc(db, 'users/ann'), person('ann', 'employee', true))
    await setDoc(doc(db, 'users/bob'), person('bob', 'employee', true))
    await setDoc(doc(db, 'users/new'), person('new', 'employee', false))
    await setDoc(doc(db, 'qrTokens/live'), { date: DATE, lateAfter: FUTURE, createdAt: Timestamp.now() })
    await setDoc(doc(db, 'qrTokens/lateone'), { date: DATE, lateAfter: PAST, createdAt: Timestamp.now() })
    await setDoc(doc(db, 'qrTokens/old'), { date: DATE, lateAfter: FUTURE, createdAt: PAST })
  })
})

test('sign-up cannot grant itself admin or approval', async () => {
  const base = { name: 'eve', email: 'eve@x.com', role: 'employee', active: false, createdAt: serverTimestamp() }
  await assertFails(setDoc(doc(as('eve'), 'users/eve'), { ...base, role: 'admin' }))
  await assertFails(setDoc(doc(as('eve'), 'users/eve'), { ...base, active: true }))
  await assertSucceeds(setDoc(doc(as('eve'), 'users/eve'), base))
  await assertFails(updateDoc(doc(as('eve'), 'users/eve'), { active: true }))
})
test('approved employee checks in with a fresh code', async () => {
  await assertSucceeds(getDoc(doc(as('ann'), `attendance/ann_${DATE}`)))
  await assertSucceeds(setDoc(doc(as('ann'), `attendance/ann_${DATE}`), scan('ann')))
})
test('check-in is refused when unapproved, expired, forged or for someone else', async () => {
  await assertFails(setDoc(doc(as('new'), `attendance/new_${DATE}`), scan('new')))
  const ref = doc(as('ann'), `attendance/ann_${DATE}`)
  await assertFails(setDoc(ref, scan('ann', { token: 'old' })))
  await assertFails(setDoc(ref, scan('ann', { token: 'nope' })))
  await assertFails(setDoc(ref, scan('ann', { name: 'bob' })))
  await assertFails(setDoc(ref, scan('ann', { checkIn: PAST })))
  await assertFails(setDoc(doc(as('ann'), `attendance/bob_${DATE}`), scan('bob')))
})
test('late status is decided by the server', async () => {
  const ref = doc(as('ann'), `attendance/ann_${DATE}`)
  await assertFails(setDoc(ref, scan('ann', { token: 'lateone' })))
  await assertSucceeds(setDoc(ref, scan('ann', { token: 'lateone', status: 'late' })))
})
test('check-out works once and needs a fresh code', async () => {
  const ref = doc(as('ann'), `attendance/ann_${DATE}`)
  await setDoc(ref, scan('ann'))
  await assertFails(updateDoc(ref, { checkOut: serverTimestamp(), outToken: 'old' }))
  await assertFails(updateDoc(ref, { status: 'present', checkIn: PAST }))
  await assertSucceeds(updateDoc(ref, { checkOut: serverTimestamp(), outToken: 'live' }))
  await assertFails(updateDoc(ref, { checkOut: serverTimestamp(), outToken: 'live' }))
})
test('privacy: employees see only their own data and cannot list codes', async () => {
  await setDoc(doc(as('bob'), `attendance/bob_${DATE}`), scan('bob'))
  await assertFails(getDoc(doc(as('ann'), `attendance/bob_${DATE}`)))
  await assertFails(getDocs(collection(as('ann'), 'attendance')))
  await assertSucceeds(getDocs(query(collection(as('ann'), 'attendance'), where('uid', '==', 'ann'))))
  await assertFails(getDocs(collection(as('ann'), 'users')))
  await assertFails(getDocs(collection(as('ann'), 'qrTokens')))
  await assertFails(setDoc(doc(as('ann'), 'qrTokens/mine'), { date: DATE, lateAfter: FUTURE, createdAt: serverTimestamp() }))
})
test('admin approves, lists, corrects, but cannot lock themselves out', async () => {
  await assertSucceeds(updateDoc(doc(as('boss'), 'users/new'), { active: true }))
  await assertFails(updateDoc(doc(as('boss'), 'users/boss'), { active: false }))
  await assertSucceeds(getDocs(query(collection(as('boss'), 'attendance'), where('date', '>=', DATE), where('date', '<=', DATE))))
  await assertSucceeds(setDoc(doc(as('boss'), `attendance/ann_${DATE}`),
    { uid: 'ann', name: 'ann', date: DATE, status: 'leave', source: 'manual', checkIn: null, checkOut: null }))
})

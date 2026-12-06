import assert from 'node:assert/strict'
import test from 'node:test'
import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, setDoc, terminate } from 'firebase/firestore'
import { OutfitConflict, importAccountOutfits, observeAccountOutfits, saveAccountOutfits } from '../src/outfit/outfitFirestore.ts'
import { deleteRecordCommand } from '../src/outfit/outfitRecordCommand.ts'

const projectId = 'demo-won'
const password = 'test-password-only'
const date = '2026-12-07'
const empty = { outfits: [], records: {}, favorites: [] }
const record = { title: '겨울 산책', style: 'daily', pieces: { top: ['니트', '네이비'] }, photo: '', outfitId: 'coat' }

function createClient(label) {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST
  assert.ok(authHost && firestoreHost, 'Run with the Firebase Auth and Firestore emulators.')
  const [host, port] = firestoreHost.split(':')
  const app = initializeApp({ projectId, apiKey: 'demo-key' }, label)
  const auth = getAuth(app)
  const db = getFirestore(app)
  connectAuthEmulator(auth, `http://${authHost}`, { disableWarnings: true })
  connectFirestoreEmulator(db, host, Number(port))
  return { app, auth, db }
}

async function observed(db, uid, isExpected) {
  let stop
  let timer
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Account snapshot did not arrive')), 5000)
      stop = observeAccountOutfits(db, uid, (value) => {
        if (isExpected(value)) resolve(value)
      }, reject)
    })
  } finally {
    clearTimeout(timer)
    stop?.()
  }
}

test('account data is private, observable across sessions, undoable, and imported without replacing duplicates', { timeout: 45_000 }, async () => {
  const suffix = Date.now()
  const owner = createClient('owner')
  const other = createClient('other')
  const guest = createClient('guest')
  const secondDevice = createClient('second-device')
  const clients = [owner, other, guest, secondDevice]
  try {
    const email = `owner-${suffix}@example.test`
    const { user } = await createUserWithEmailAndPassword(owner.auth, email, password)
    await createUserWithEmailAndPassword(other.auth, `other-${suffix}@example.test`, password)
    await signInWithEmailAndPassword(secondDevice.auth, email, password)
    const uid = user.uid
    assert.deepEqual(await observed(owner.db, uid, () => true), empty)

    const { outfitId, ...card } = record
    const next = { outfits: [{ ...card, id: outfitId }], records: { [date]: record }, favorites: [outfitId] }
    const secondView = observed(secondDevice.db, uid, (state) => Boolean(state.records[date] && state.outfits.length))
    await saveAccountOutfits(owner.db, uid, empty, next)
    const saved = await secondView
    assert.deepEqual(saved.records, next.records)
    assert.deepEqual(saved.favorites, next.favorites)
    assert.deepEqual(saved.outfits, next.outfits)

    for (const client of [guest, other]) {
      for (const [kind, id] of [['records', date], ['outfits', outfitId]]) {
        const ref = doc(client.db, 'users', uid, kind, id)
        await assert.rejects(getDocFromServer(ref), { code: 'permission-denied' })
        await assert.rejects(setDoc(ref, record), { code: 'permission-denied' })
      }
    }

    const edited = { ...saved, records: { [date]: { ...record, title: '수정 기록' } } }
    await saveAccountOutfits(secondDevice.db, uid, saved, edited)
    const command = deleteRecordCommand(date, saved.records[date])
    await assert.rejects(saveAccountOutfits(owner.db, uid, saved, command.execute(saved)), OutfitConflict)

    const remove = deleteRecordCommand(date, edited.records[date])
    const deleted = remove.execute(edited)
    await saveAccountOutfits(owner.db, uid, edited, deleted)
    assert.equal((await getDocFromServer(doc(owner.db, 'users', uid, 'records', date))).exists(), false)
    await saveAccountOutfits(owner.db, uid, deleted, remove.undo(deleted))
    const restored = await observed(secondDevice.db, uid, (state) => state.records[date]?.title === '수정 기록')
    assert.deepEqual(restored.records[date], edited.records[date])

    const imported = { ...next, records: { [date]: record, '2026-12-08': record } }
    assert.equal(await importAccountOutfits(owner.db, uid, imported), 1)
    assert.equal(await importAccountOutfits(owner.db, uid, imported), 0)
    const merged = await observed(secondDevice.db, uid, (state) => Boolean(state.records['2026-12-08']))
    assert.equal(merged.records[date].title, '수정 기록')
    assert.equal(merged.outfits.length, 1)
  } finally {
    await Promise.all(clients.map(async ({ app, db }) => {
      await terminate(db)
      await deleteApp(app)
    }))
  }
})

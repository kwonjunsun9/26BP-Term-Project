import { deleteUser } from 'firebase/auth'
import type { Auth, User } from 'firebase/auth'
import { collection, doc, getDocsFromServer, limit, query, runTransaction, serverTimestamp, Timestamp } from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'

const batchSize = 100
const lockDuration = 3 * 60 * 60 * 1_000

export async function withdrawAccount(auth: Auth, db: Firestore, user: User) {
  function checkAccount() {
    if (auth.currentUser?.uid !== user.uid) throw new Error('Account changed')
  }

  checkAccount()
  await user.getIdToken(true)
  checkAccount()
  // While deletion is in progress, Security Rules prevent other tabs from creating new data.
  const lock = doc(db, 'accountDeletions', user.uid)
  await runTransaction(db, async transaction => {
    checkAccount()
    transaction.set(lock, {
      startedAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + lockDuration),
    })
  })

  for (const kind of ['records', 'outfits']) {
    const page = query(collection(db, 'users', user.uid, kind), limit(batchSize))
    for (;;) {
      checkAccount()
      const snapshot = await getDocsFromServer(page)
      if (snapshot.empty) break
      await runTransaction(db, async transaction => {
        checkAccount()
        snapshot.docs.forEach(entry => transaction.delete(entry.ref))
      })
    }
  }

  checkAccount()
  await deleteUser(user)
}

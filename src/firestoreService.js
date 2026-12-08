import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from './firebase'

const collectionNames = ['volunteers', 'courses', 'tasks', 'transactions']
const seedMarker = doc(db, 'appMetadata', 'initial-data')
let seedPromise

export function createSharedRecordId(section) {
  return doc(collection(db, section)).id
}

export function seedSharedDataIfEmpty(initialData) {
  if (!seedPromise) {
    seedPromise = initializeSharedData(initialData).catch((error) => {
      seedPromise = undefined
      throw error
    })
  }
  return seedPromise
}

async function initializeSharedData(initialData) {
  const marker = await getDoc(seedMarker)
  if (marker.exists()) return false

  const snapshots = await Promise.all(collectionNames.map((name) => getDocs(collection(db, name))))
  const shouldSeed = snapshots.every((snapshot) => snapshot.empty)
  const batch = writeBatch(db)

  if (shouldSeed) {
    collectionNames.forEach((name) => {
      initialData[name].forEach((record) => {
        const { id, ...fields } = record
        batch.set(doc(db, name, String(id)), fields)
      })
    })
  }

  batch.set(seedMarker, {
    initialized: true,
    seeded: shouldSeed,
    initializedAt: serverTimestamp(),
  })
  await batch.commit()
  return shouldSeed
}

export function subscribeToSharedData(onData, onError) {
  const data = {}
  const received = new Set()
  const unsubscribe = collectionNames.map((name) => onSnapshot(
    collection(db, name),
    (snapshot) => {
      data[name] = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }))
      received.add(name)
      if (received.size === collectionNames.length) onData({ ...data })
    },
    (error) => onError(error, name),
  ))

  return () => unsubscribe.forEach((stop) => stop())
}

export function saveSharedRecord(section, record, isEditing) {
  const { id, ...fields } = record
  const reference = doc(db, section, String(id))
  return isEditing ? updateDoc(reference, fields) : setDoc(reference, fields)
}

export function updateSharedRecord(section, id, fields) {
  return updateDoc(doc(db, section, String(id)), fields)
}

export function deleteSharedRecord(section, id) {
  return deleteDoc(doc(db, section, String(id)))
}

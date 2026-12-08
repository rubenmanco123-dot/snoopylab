import { getAnalytics, isSupported } from 'firebase/analytics'
import { getApp, getApps, initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyAlMvKw1uuSSc5pHBeOtugeYAqT4Zyl0cc',
  authDomain: 'snoopylab-6c67f.firebaseapp.com',
  projectId: 'snoopylab-6c67f',
  storageBucket: 'snoopylab-6c67f.firebasestorage.app',
  messagingSenderId: '941161127765',
  appId: '1:941161127765:web:24fc9874caf3dd03a419dc',
  measurementId: 'G-W74VZL7ZE4',
}

const app = getApps().some((instance) => instance.name === '[DEFAULT]')
  ? getApp()
  : initializeApp(firebaseConfig)
export const db = getFirestore(app)

export const analyticsReady = typeof window === 'undefined'
  ? Promise.resolve(null)
  : isSupported()
    .then((supported) => supported ? getAnalytics(app) : null)
    .catch((error) => {
      console.info('Firebase Analytics no está disponible en este navegador.', error)
      return null
    })

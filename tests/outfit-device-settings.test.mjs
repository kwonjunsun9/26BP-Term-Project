import assert from 'node:assert/strict'
import test from 'node:test'
import { deviceSettingsKey, readDeviceSettings, writeDeviceSettings } from '../src/outfit/outfitStore.ts'

test('retains legacy device preferences and stores no outfit data with new settings', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const legacyKey = 'today-outfit.outfits'
  const settings = { colors: ['navy'], gender: 'women', recommendations: false, pickerPreferences: { gender: 'men', recommendations: true } }
  const legacy = JSON.stringify({ ...settings, outfits: [{ id: 'old' }], records: { '2026-12-07': {} }, favorites: ['old'] })
  const entries = new Map([[legacyKey, legacy]])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
    },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })

  assert.deepEqual(readDeviceSettings(), settings)
  const updated = { ...settings, recommendations: true }
  assert.equal(writeDeviceSettings({ ...updated, outfits: [{ id: 'account' }], records: {}, favorites: ['account'] }), true)
  assert.deepEqual(JSON.parse(entries.get(deviceSettingsKey)), updated)
  assert.equal(entries.get(legacyKey), legacy)
  assert.deepEqual(readDeviceSettings(), updated)
})

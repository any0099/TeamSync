import { test } from 'node:test'
import assert from 'node:assert/strict'
import { account } from '../src/lib/accounts.js'

test('Регистрация, повторный вход и разделение локальных профилей', async (t) => {
  const values = new Map()
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  })
  const form = new FormData()
  form.set('email', 'Test@example.org')
  form.set('name', '   ')
  form.set('password', 'example-test-password')
  await assert.rejects(account(form, true), /Укажите имя/)
  form.set('name', '  Тест  ')
  const first = await account(form, true)
  assert.equal(first.name, 'Тест')
  assert.ok(first.scope)
  assert.ok(![...values.values()][0].includes(form.get('password')))
  form.set('email', 'test@example.org')
  await assert.rejects(account(form, true), /уже зарегистрирован/)
  assert.deepEqual(await account(form, false), first)
  form.set('password', 'incorrect-password')
  await assert.rejects(account(form, false), /Неверная почта/)
  form.set('email', 'second@example.org')
  const second = await account(form, true)
  assert.notEqual(first.scope, second.scope)
})

// Проверка версии и запись выполняются в одной транзакции IndexedDB.
// Старые базы без ключа revision начинаются с версии 0.
export class StaleData extends Error {}

function transaction(mode, action, scope = '') {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('devpoint-teamflow-6' + scope, 1)
    open.onupgradeneeded = () => open.result.createObjectStore('local')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction('local', mode)
        const store = tx.objectStore('local')
        const version = store.get('revision')
        let result, failure
        version.onsuccess = () => {
          try {
            result = action(store, version.result ?? 0)
          } catch (error) {
            failure = error
            tx.abort()
          }
        }
        tx.oncomplete = () => resolve(result())
        tx.onabort = () => reject(failure || tx.error)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}
export const load = (scope) =>
  transaction(
    'readonly',
    (store, revision) => {
      const request = store.get('teams')
      return () => ({ data: request.result, revision })
    },
    scope,
  )
export const save = (data, expected, scope) =>
  transaction(
    'readwrite',
    (store, revision) => {
      if (revision !== expected) throw new StaleData()
      store.put(data, 'teams')
      store.put(revision + 1, 'revision')
      return () => revision + 1
    },
    scope,
  )

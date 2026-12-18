import { writeFile } from 'node:fs/promises'
import { collect } from './src/lib/github.js'

const data = await collect(process.argv[2] || '')
const file = 'activity-' + Date.now() + '.json'
await writeFile(file, JSON.stringify(data, null, 2))
console.log(file, data.entries.length, 'записей')

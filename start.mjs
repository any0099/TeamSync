import { execFile } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { createInterface } from 'node:readline/promises'
import { createServer } from 'node:net'
import { existsSync } from 'node:fs'

async function localAddress() {
  const available = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    list
      .filter(
        (x) =>
          !x.internal &&
          x.family === 'IPv4' &&
          /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address),
      )
      .map((x) => ({ name, address: x.address })),
  )
  if (!available.length) throw Error('Connect to a private Wi-Fi network first.')
  console.log('Private networks only. HTTP is not encrypted. Use test data and passwords.')
  available.forEach((v, i) => console.log(i + 1, v.name, v.address))
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const n = await prompt.question(
      'Select Wi-Fi / Ethernet number to share TeamSync (Enter to cancel): ',
    )
    const choice = available[Number(n) - 1]
    if (!choice) throw Error('Cancelled.')
    return choice.address
  } finally {
    prompt.close()
  }
}

async function start() {
  const host = process.argv.includes('--lan') ? await localAddress() : '127.0.0.1'
  if (!existsSync(new URL('./site/index.html', import.meta.url)))
    throw Error('Build the site first.')
  // Prevent a local and a LAN instance writing to the same classroom at once.
  const lock = createServer((socket) => socket.end())
  await new Promise((resolve, reject) =>
    lock.once('error', reject).listen(5189, '127.0.0.1', resolve),
  )
  try {
    const { launch } = await import('./mock-server/server.js')
    const server = launch(5188, host)
    await new Promise((resolve, reject) => server.once('error', reject).once('listening', resolve))
    const url = 'http://' + host + ':5188/login'
    console.log('TeamSync | ' + url + '\nKeep this window open. Press Ctrl+C to stop.')
    if (process.platform === 'win32') execFile('explorer.exe', [url], () => {})
  } catch (e) {
    lock.close()
    throw e
  }
}
start().catch((e) => {
  console.error(e.code === 'EADDRINUSE' ? 'Close the previous TeamSync window first.' : e.message)
  process.exitCode = 1
})

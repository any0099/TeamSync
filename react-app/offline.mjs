import { build } from 'vite'
import { writeFile } from 'node:fs/promises'

const result = await build({
  base: './',
  build: {
    assetsInlineLimit: 1000000,
    write: false,
    modulePreload: false,
  },
})
const files = (Array.isArray(result) ? result[0] : result).output
const script = files.find((f) => f.type === 'chunk').code
const styles = files.find((f) => f.fileName.endsWith('.css')).source
const html = files
  .find((f) => f.fileName === 'index.html')
  .source.replace('<head>', '<head><meta name="offline" content="true">')
  .replace(/<script [^>]+><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + styles + '</style>')
  .replace(
    '</body>',
    () =>
      '<script type="module">' + script.replaceAll('</script', '<\\/script') + '</script></body>',
  )
await writeFile('../TeamSync.html', html)

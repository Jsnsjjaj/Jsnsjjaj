import { copyFileSync, mkdirSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The engine must be served as-is (its .js loads the .wasm sitting next to it), so copy it rather than bundle it.
mkdirSync('public/engine', { recursive: true })
for (const ext of ['js', 'wasm']) {
  copyFileSync(`node_modules/stockfish/bin/stockfish-19-lite-single.${ext}`, `public/engine/stockfish-19-lite-single.${ext}`)
}
copyFileSync('node_modules/stockfish/Copying.txt', 'public/engine/COPYING.txt')

// Relative base: works at a domain root and under a GitHub Pages sub-path.
export default defineConfig({ base: './', plugins: [react()] })

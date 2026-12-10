// Auto-generated pine script exports for BacktestLab
// Uses Vite's import.meta.glob to load all .txt files eagerly

const pineModules = import.meta.glob('./*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export const pineScripts: Record<string, string> = {}

for (const [path, content] of Object.entries(pineModules)) {
  const name = path.replace('./', '').replace('.txt', '')
  pineScripts[`${name}.txt`] = content
}
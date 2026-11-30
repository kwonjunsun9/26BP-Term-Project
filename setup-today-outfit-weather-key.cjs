// 오늘뭐입지? Windows 개발 서버의 기상청 인증키 설정
const { spawnSync } = require('node:child_process')
const { appendFileSync, existsSync, lstatSync, readFileSync, realpathSync } = require('node:fs')
const { join, resolve } = require('node:path')
const { createInterface } = require('node:readline/promises')
const { Writable } = require('node:stream')
const { parseEnv } = require('node:util')

const foldersOnWindows = [
  String.raw`C:\Users\KwonJunSung\Desktop\Develop\kjs_git\Univ_Assignment\2026-3-2\Base-Project\Term-project`,
  String.raw`C:\Users\KwonJunSung\Desktop\Develop\kjs_git\2026-git\Base-Project\26BP-Term-Project`,
]
const variable = 'KMA_SERVICE_KEY'
const envFiles = ['.env', '.env.local', '.env.development', '.env.development.local']

function isLiteralKey(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9+/=%_-]+$/.test(value.trim())
}

function readPastedKey(value) {
  const input = value.trim()
  const assignment = /^(?:export\s+)?KMA_SERVICE_KEY\s*=/.test(input)
  const key = assignment ? parseEnv(input)[variable] : input.replace(/^(["'])(.*)\1$/, '$2')
  return isLiteralKey(key) ? key.trim() : undefined
}

function readEnvFile(filename) {
  const file = lstatSync(filename, { throwIfNoEntry: false })
  if (!file) return ''
  if (!file.isFile()) throw new Error(`일반 설정 파일이 필요합니다. ${filename}`)
  return readFileSync(filename, 'utf8')
}

function inspect(folder) {
  if (!existsSync(join(folder, 'vite.config.ts')) || !existsSync(join(folder, 'server', 'weatherProxy.mjs'))) {
    throw new Error(`날씨가 연동된 프로젝트 폴더가 필요합니다. ${folder}`)
  }
  const settings = envFiles.map((name) => {
    const path = join(folder, name)
    const contents = readEnvFile(path)
    const value = parseEnv(contents.replace(/^\uFEFF/, ''))[variable]
    return { name, path, contents, value }
  })
  const effective = settings.findLast(({ value }) => value !== undefined)
  const local = settings.find(({ name }) => name === '.env.local')
  if (isLiteralKey(effective?.value)) {
    return { folder, configuredKey: effective.value.trim(), local }
  }
  if (effective?.name.startsWith('.env.development')) {
    throw new Error(`개발 서버가 우선 읽는 파일의 ${variable} 값이 비어 있거나 올바르지 않습니다. ${effective.path}`)
  }

  const ignored = spawnSync('git', ['check-ignore', '-q', '--', '.env.local'], { cwd: folder, windowsHide: true })
  if (ignored.error) throw ignored.error
  if (ignored.status !== 0) throw new Error(`Git에서 무시되는 .env.local 파일이 필요합니다. ${folder}`)
  return { folder, local }
}

async function askKey() {
  if (!process.stdin.isTTY) throw new Error('인증키를 입력하려면 CMD에서 실행하세요.')
  const silent = new Writable({ write(_chunk, _encoding, done) { done() } })
  const reader = createInterface({ input: process.stdin, output: silent, terminal: true })
  const cancel = new AbortController()
  reader.once('SIGINT', () => cancel.abort())
  console.log('공공데이터포털의 단기예보 활용 상세에서 일반 인증키를 복사해 붙여넣고 Enter를 누르세요.')
  console.log('입력 내용은 표시되지 않습니다. CMD에서 붙여넣기가 안 되면 창을 우클릭해 붙여넣으세요.')
  try {
    for (;;) {
      const input = await reader.question('', { signal: cancel.signal })
      const key = readPastedKey(input)
      if (key) return key

      console.log(input.trim() ? '복사한 내용의 형식을 확인해 주세요. 일반 인증키를 다시 붙여넣으세요.'
        : '입력이 비어 있습니다. 일반 인증키를 붙여넣은 뒤 Enter를 누르세요.')
      console.log('종료하려면 Ctrl+C를 누르세요.')
    }
  } finally {
    reader.close()
  }
}

async function main() {
  const given = process.argv.slice(2)
  if ((given.length === 0 && process.platform !== 'win32') || (given.length !== 0 && given.length !== 2)) {
    throw new Error('Windows CMD에서 실행하세요. 경로를 지정할 때는 두 프로젝트 폴더를 함께 입력하세요.')
  }
  const folders = (given.length ? given : foldersOnWindows).map((folder) => realpathSync(resolve(folder)))
  const unique = new Set(process.platform === 'win32' ? folders.map((folder) => folder.toLowerCase()) : folders)
  if (unique.size !== 2) throw new Error('서로 다른 프로젝트 폴더가 필요합니다.')
  const projects = folders.map(inspect)
  const missing = projects.filter(({ configuredKey }) => !configuredKey)

  if (missing.length) {
    const processKey = process.env[variable]
    const existing = projects.find(({ configuredKey }) => configuredKey)?.configuredKey
    const key = existing ?? (isLiteralKey(processKey) ? processKey.trim() : await askKey())
    for (const { local } of missing) {
      if (readEnvFile(local.path) !== local.contents) {
        throw new Error(`실행 중 설정 파일이 바뀌었습니다. 다시 실행하세요. ${local.path}`)
      }
    }
    for (const { local } of missing) {
      const newline = local.contents.includes('\r\n') ? '\r\n' : '\n'
      const separator = local.contents && !local.contents.endsWith('\n') ? newline : ''
      appendFileSync(local.path, `${separator}${variable}=${key}${newline}`, { mode: 0o600 })
      console.log(`인증키를 저장했습니다. ${local.path}`)
    }
  } else {
    console.log('두 폴더에 인증키 설정이 있습니다.')
  }
  console.log('실행 중인 개발 서버를 Ctrl+C로 종료하고 새 CMD에서 npm run dev로 다시 실행하세요.')
}

main().catch((error) => {
  console.error(error.name === 'AbortError' ? '인증키 설정을 취소했습니다.' : error.message)
  process.exitCode = 1
})

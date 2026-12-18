import { describe, it, expect } from 'vitest'
import { generateExportConfig, buildAuthArgs, sourceFlag } from './exportConfig'

const base = { apiUrl: 'https://x.test/spec.json', name: 'x', authArgs: [] as string[] }

describe('sourceFlag', () => {
  it.each([
    ['openapi-2', '--openapi'],
    ['openapi-3', '--openapi'],
    ['graphql', '--graphql'],
    ['raw-url', '--api'],
    ['manual', '--api'],
    [undefined, '--api'],
  ])('maps %s to %s', (format, flag) => {
    expect(sourceFlag(format)).toBe(flag)
  })
})

describe('generateExportConfig', () => {
  it('passes the spec flag in client configs', () => {
    const json = generateExportConfig({ ...base, format: 'claude-desktop', specFormat: 'openapi-3' })
    expect(JSON.parse(json).x.args.slice(1, 3)).toEqual(['--openapi', base.apiUrl])
  })

  it('shell-quotes values in the CLI command', () => {
    const cmd = generateExportConfig({
      format: 'cli',
      apiUrl: 'https://x.test/a?b=1&c=2',
      specFormat: undefined,
      name: 'x',
      authArgs: ['--header', "X-Key: it's"],
    })
    expect(cmd).toContain("--api 'https://x.test/a?b=1&c=2'")
    expect(cmd).toContain("--header 'X-Key: it'\\''s'")
  })
})

describe('buildAuthArgs', () => {
  it('keeps basic and cookie credentials', () => {
    expect(buildAuthArgs({ type: 'basic', label: '', username: 'a', password: 'b' }))
      .toEqual(['--header', 'Authorization: Basic YTpi'])
    expect(buildAuthArgs({ type: 'cookie', label: '', cookieName: 's', value: '1' }))
      .toEqual(['--cookie', 's=1'])
  })
})

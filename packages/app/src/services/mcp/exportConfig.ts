/**
 * Builds the MCP client config / CLI command shown in the export dialog.
 */

import { SpecFormat } from '@api2aux/semantic-analysis'
import type { Credential } from '../../types/auth'

export type ExportFormat = 'claude-desktop' | 'claude-code' | 'cli'

/**
 * Pick the mcp-server source flag. `--api` exposes a single generic fetch tool,
 * so specs must use their own flag to get one tool per operation.
 */
export function sourceFlag(specFormat: string | undefined): '--openapi' | '--graphql' | '--api' {
  if (specFormat === SpecFormat.OPENAPI_2 || specFormat === SpecFormat.OPENAPI_3) return '--openapi'
  if (specFormat === SpecFormat.GRAPHQL) return '--graphql'
  return '--api'
}

export function buildAuthArgs(cred: Credential | null): string[] {
  if (!cred) return []
  switch (cred.type) {
    case 'bearer':
      return ['--token', cred.token]
    case 'basic': {
      const bytes = new TextEncoder().encode(`${cred.username}:${cred.password}`)
      return ['--header', `Authorization: Basic ${btoa(String.fromCharCode(...bytes))}`]
    }
    case 'apiKey':
      return ['--header', `${cred.headerName}: ${cred.value}`]
    case 'queryParam':
      return ['--api-key', `${cred.paramName}=${cred.value}`]
    case 'cookie':
      return ['--cookie', `${cred.cookieName}=${cred.value}`]
  }
}

/** Quote a value for a POSIX shell, leaving plainly safe ones untouched. */
function shellQuote(value: string): string {
  if (/^[A-Za-z0-9_@%+=:,./-]+$/.test(value)) return value
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function getMcpCommand(): { command: string; pkg: string } {
  if (import.meta.env.DEV) {
    return { command: 'node', pkg: 'packages/mcp-server/dist/cli.js' }
  }
  return { command: 'npx', pkg: '@api2aux/mcp-server' }
}

export function generateExportConfig(options: {
  format: ExportFormat
  apiUrl: string
  specFormat: string | undefined
  name: string
  authArgs: string[]
}): string {
  const { format, apiUrl, specFormat, name, authArgs } = options
  const { command, pkg } = getMcpCommand()
  const args = [pkg, sourceFlag(specFormat), apiUrl, '--name', name, ...authArgs]

  if (format === 'cli') {
    return [command, ...args].map(shellQuote).join(' ')
  }

  return JSON.stringify({ [name]: { command, args } }, null, 2)
}

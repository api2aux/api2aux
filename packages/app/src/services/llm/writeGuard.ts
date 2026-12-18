/**
 * Decides which chat tool calls change data and therefore need user approval.
 */

import { SpecFormat } from '@api2aux/semantic-analysis'
import type { Operation } from '@api2aux/semantic-analysis'

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function isWriteOperation(operation: Operation, specFormat: string | undefined): boolean {
  // GraphQL sends queries over POST too; the parser tags each with its operation type.
  if (specFormat === SpecFormat.GRAPHQL) return !operation.tags.includes('query')
  return !READ_METHODS.has(operation.method.toUpperCase())
}

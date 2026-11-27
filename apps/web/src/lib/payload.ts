import { config } from '@agency/cms'
import type { Payload } from 'payload'
import { getPayload } from 'payload'

let payloadPromise: Promise<Payload> | undefined

/** Reuse one Payload instance per Astro server process. */
export function getCMS(): Promise<Payload> {
  payloadPromise ??= getPayload({ config })
  return payloadPromise
}

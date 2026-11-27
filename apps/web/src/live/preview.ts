import { ready, subscribe, unsubscribe } from '@payloadcms/live-preview'

import { renderBlocks } from '../lib/render-blocks'

/** Subscribes the Astro page body to Payload's postMessage stream. */
export function mountLivePreview(): void {
  const root = document.getElementById('preview-root')
  const dataNode = document.getElementById('preview-data')

  if (!(root instanceof HTMLElement) || !dataNode) return

  let initialData: Record<string, unknown> = {}
  try {
    initialData = JSON.parse(dataNode.textContent || '{}') as Record<string, unknown>
  } catch {
    return
  }

  const configuredServerURL = root.dataset.serverUrl
  if (!configuredServerURL) return

  // The admin may be opened as localhost or 127.0.0.1. Use whichever origin
  // actually embedded us so postMessage filtering and image URLs stay correct.
  let serverURL = configuredServerURL
  try {
    const configured = new URL(configuredServerURL)
    const candidates = new Set([configured.origin])
    if (configured.hostname === 'localhost') {
      candidates.add(configured.origin.replace('localhost', '127.0.0.1'))
    }
    if (configured.hostname === '127.0.0.1') {
      candidates.add(configured.origin.replace('127.0.0.1', 'localhost'))
    }
    const referrerOrigin = document.referrer ? new URL(document.referrer).origin : ''
    if (referrerOrigin && candidates.has(referrerOrigin)) serverURL = referrerOrigin
  } catch {
    // Keep the configured URL when referrer information is unavailable.
  }

  const depth = Number(root.dataset.depth || '1')
  const listener = subscribe({
    callback: (data) => {
      void renderBlocks(data.layout, serverURL).then((html) => {
        root.innerHTML = html
      })
    },
    depth,
    initialData,
    serverURL,
  })

  // The admin only starts streaming form state after it sees this message. Send it
  // more than once because the iframe can finish loading before the admin attaches
  // its message listener.
  const announceReady = () => ready({ serverURL })
  announceReady()
  window.addEventListener('load', announceReady, { once: true })
  const readyRetry = window.setTimeout(announceReady, 300)

  window.addEventListener(
    'pagehide',
    () => {
      window.clearTimeout(readyRetry)
      unsubscribe(listener)
    },
    { once: true },
  )
}

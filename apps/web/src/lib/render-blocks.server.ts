import { render } from 'svelte/server'

// Compiled from the dependency's Button.svelte by scripts/compile-wacss-button.ts.
import Button from 'wacss/src/components/Button/Button.server.js'

import {
  renderBlocks,
  renderWacssButtonFallback,
  wacssButtonProps,
  type Block,
} from './render-blocks'

/** Server-only renderer that uses the real wacss Button component for SSR. */
function renderWacssButton(block: Block): string {
  try {
    return render(Button, { props: wacssButtonProps(block) }).body
  } catch {
    return renderWacssButtonFallback(block)
  }
}

export function renderBlocksForServer(blocks: unknown, serverURL = ''): Promise<string> {
  return renderBlocks(blocks, serverURL, renderWacssButton)
}

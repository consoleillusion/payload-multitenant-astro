/**
 * Isomorphic block renderer. Non-wacss blocks stay as plain HTML strings so the
 * browser live-preview callback can mirror SSR exactly. The server renderer in
 * render-blocks.server.ts swaps in the real wacss Button component; this module
 * keeps a matching DOM-string fallback for the browser preview.
 */

type Button = { href?: unknown; label?: unknown } | null | undefined
type ImageValue = { alt?: unknown; url?: unknown } | number | string | null | undefined
export type Block = Record<string, unknown> & { blockType?: unknown }
export type WacssButtonRenderer = (block: Block) => string | Promise<string>

type WacssButtonProps = {
  class?: string
  disabled: boolean
  href?: string
  id?: string
  label: string
  loading: boolean
  type: 'button' | 'reset' | 'submit'
  variant: 'danger' | 'primary' | 'secondary' | 'tertiary'
}

export function escapeHtml(value: unknown): string {
  const string = value === null || value === undefined ? '' : String(value)
  return string
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function safeHref(value: unknown): string {
  const href = typeof value === 'string' ? value.trim() : ''
  if (!href || href.startsWith('javascript:')) return ''
  return href
}

// These values mirror wacss's Button schema.enum entries. The Payload form is
// generated from that same schema in apps/cms/src/wacss/schema.ts.
const buttonVariants = new Set(['secondary', 'primary', 'tertiary', 'danger'])
const buttonTypes = new Set(['button', 'submit', 'reset'])

export function wacssButtonProps(block: Block): WacssButtonProps {
  const rawVariant = typeof block.variant === 'string' ? block.variant : 'secondary'
  const variant = buttonVariants.has(rawVariant)
    ? (rawVariant as WacssButtonProps['variant'])
    : 'secondary'
  const rawType = typeof block.type === 'string' ? block.type : 'button'
  const type = buttonTypes.has(rawType) ? (rawType as WacssButtonProps['type']) : 'button'
  const label = typeof block.label === 'string' && block.label ? block.label : 'Button'
  const href = safeHref(block.href)
  const customClass = typeof block.class === 'string' ? block.class.trim() : ''
  const id = typeof block.id === 'string' && /^[A-Za-z][\w:.-]*$/.test(block.id) ? block.id : ''

  // The real wacss Button adds the variant class itself; only pass custom classes.
  return {
    label,
    variant,
    type,
    href: href || undefined,
    disabled: block.disabled === true || block.loading === true,
    loading: block.loading === true,
    class: customClass || undefined,
    id: id || undefined,
  }
}

export function renderWacssButtonFallback(block: Block): string {
  const props = wacssButtonProps(block)
  const className = [props.variant === 'secondary' ? '' : props.variant, props.class].filter(Boolean).join(' ')
  const classAttribute = className ? ` class="${escapeHtml(className)}"` : ''
  const idAttribute = props.id ? ` id="${escapeHtml(props.id)}"` : ''
  const busyAttribute = props.loading ? ' aria-busy="true"' : ''
  const shared = ` data-button-root=""${classAttribute}${idAttribute}${busyAttribute}`

  if (props.href) {
    const disabledAttributes = props.disabled
      ? ` aria-disabled="true" role="link" tabindex="-1"`
      : ' tabindex="0"'
    const href = props.disabled ? '' : ` href="${escapeHtml(props.href)}"`
    return `<a${href}${shared}${disabledAttributes}>${escapeHtml(props.label)}</a>`
  }

  const disabledAttribute = props.disabled ? ' disabled' : ''
  return `<button type="${props.type}"${shared}${disabledAttribute} tabindex="0">${escapeHtml(props.label)}</button>`
}

function renderButton(button: Button): string {
  if (!button || typeof button !== 'object' || !button.label) return ''
  return `<a class="button" href="${escapeHtml(safeHref(button.href) || '#')}">${escapeHtml(button.label)}</a>`
}

function renderImage(image: ImageValue, serverURL: string): string {
  if (!image || typeof image !== 'object') return ''
  const url = typeof image.url === 'string' ? image.url : ''
  if (!url) return ''
  const src = url.startsWith('/') && serverURL ? `${serverURL}${url}` : url
  const alt = typeof image.alt === 'string' ? image.alt : ''
  return `<img class="hero-image" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />`
}

async function renderBlock(
  block: Block,
  serverURL: string,
  renderWacssButton: WacssButtonRenderer,
): Promise<string> {
  switch (block.blockType) {
    case 'hero': {
      const button = block.button && typeof block.button === 'object' ? block.button : null
      return `<section class="block hero">
  <div class="hero-copy">
    <p class="eyebrow">Live Preview demo</p>
    <h1>${escapeHtml(block.heading || 'Untitled hero')}</h1>
    ${block.subheading ? `<p class="lead">${escapeHtml(block.subheading)}</p>` : ''}
    ${renderButton(button as Button)}
  </div>
  ${renderImage(block.image as ImageValue, serverURL)}
</section>`
    }

    case 'content': {
      const body = escapeHtml(block.body || '').replaceAll('\n', '<br />')
      return `<section class="block content">
  ${block.heading ? `<h2>${escapeHtml(block.heading)}</h2>` : ''}
  ${body ? `<div class="prose">${body}</div>` : ''}
</section>`
    }

    case 'featureGrid': {
      const items = Array.isArray(block.items) ? block.items : []
      const cards = items
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .map(
          (item) => `<article class="card">
    <h3>${escapeHtml(item.title || 'Feature')}</h3>
    ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ''}
  </article>`,
        )
        .join('')
      return `<section class="block features">
  ${block.heading ? `<h2>${escapeHtml(block.heading)}</h2>` : ''}
  <div class="card-grid">${cards}</div>
</section>`
    }

    case 'callToAction': {
      const button = block.button && typeof block.button === 'object' ? block.button : null
      return `<section class="block cta">
  <h2>${escapeHtml(block.heading || 'Get in touch')}</h2>
  ${block.body ? `<p>${escapeHtml(block.body)}</p>` : ''}
  ${renderButton(button as Button)}
</section>`
    }

    case 'wacssButton':
      return renderWacssButton(block)

    default:
      return ''
  }
}

export async function renderBlocks(
  blocks: unknown,
  serverURL = '',
  renderWacssButton: WacssButtonRenderer = renderWacssButtonFallback,
): Promise<string> {
  if (!Array.isArray(blocks)) return ''
  const rendered = await Promise.all(
    blocks
      .filter((block): block is Block => Boolean(block) && typeof block === 'object')
      .map((block) => renderBlock(block, serverURL, renderWacssButton)),
  )
  return rendered.join('')
}

import type { Block } from 'payload'

import { wacssFields, wacssSchema } from '../wacss/schema'

const schema = wacssSchema('Button')

/**
 * Proof of concept: the editor form is generated from the Button component's own
 * wacss schema, so there is no hand-maintained duplicate of its props here.
 */
export const WacssButton: Block = {
  slug: 'wacssButton',
  labels: { singular: `wacss ${schema.title}`, plural: `wacss ${schema.title}s` },
  fields: wacssFields('Button'),
}

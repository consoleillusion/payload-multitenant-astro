import type { Block } from 'payload'

export const Content: Block = {
  slug: 'content',
  labels: { singular: 'Content', plural: 'Content sections' },
  fields: [
    { name: 'heading', type: 'text' },
    {
      name: 'body',
      type: 'textarea',
      admin: { rows: 6 },
    },
  ],
}

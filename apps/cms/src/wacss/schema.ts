import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Field } from 'payload'

type JSONValue = string | number | boolean | null | JSONValue[] | { [key: string]: JSONValue }

type WacssProperty = {
  default?: JSONValue
  description?: string
  enum?: JSONValue[]
  format?: string
  maxLength?: number
  maximum?: number
  minLength?: number
  minimum?: number
  pattern?: string
  title?: string
  type?: string | string[]
}

type WacssComponent = {
  arguments?: Record<string, WacssProperty>
  description?: string
  required?: string[]
  title?: string
  type?: string
}

type WacssTokens = { components?: Record<string, WacssComponent> }

export type WacssSchema = {
  $schema: string
  description?: string
  properties: Record<string, WacssProperty>
  required: string[]
  title: string
  type: 'object'
}

const here = path.dirname(fileURLToPath(import.meta.url))
const cmsRoot = path.resolve(here, '../..')
const repoRoot = path.resolve(cmsRoot, '../..')

function loadTokens(): WacssTokens {
  const paths = [
    path.join(repoRoot, 'node_modules', 'wacss', 'dist', 'tokens.json'),
    path.join(cmsRoot, 'node_modules', 'wacss', 'dist', 'tokens.json'),
  ]
  const tokensPath = paths.find((candidate) => existsSync(candidate))
  if (!tokensPath) {
    throw new Error('wacss tokens are missing. Run `bun run wacss:prepare` from the repo root.')
  }
  return JSON.parse(readFileSync(tokensPath, 'utf8')) as WacssTokens
}

const tokens = loadTokens()

/** Turns a wacss component schema into the JSON Schema shape its Form component consumes. */
export function wacssSchema(name: string): WacssSchema {
  const component = tokens.components?.[name]
  if (!component) {
    throw new Error(`Unknown wacss component "${name}". Run \`bun run wacss:prepare\`.`)
  }
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: component.title ?? name,
    description: component.description,
    type: 'object',
    properties: component.arguments ?? {},
    required: component.required ?? [],
  }
}

function humanize(value: string): string {
  return value
    .replaceAll(/[-_]/g, ' ')
    .replaceAll(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/^./, (letter) => letter.toUpperCase())
}

function primaryType(property: WacssProperty): string | undefined {
  if (Array.isArray(property.type)) return property.type.find((type) => type !== 'null')
  return property.type
}

function fieldBase(name: string, property: WacssProperty, required: boolean) {
  return {
    name,
    label: property.title ?? humanize(name),
    required,
    admin: property.description ? { description: property.description } : undefined,
  }
}

/**
 * Mirrors the type-to-field mapping in wacss's Form.astro so the Payload admin can
 * edit a component directly from its own schema without a hand-maintained field list.
 */
function fieldFromProperty(name: string, property: WacssProperty, required: boolean): Field | null {
  const base = fieldBase(name, property, required)
  const type = primaryType(property)
  const defaultValue = 'default' in property ? property.default : undefined

  if (property.enum?.length) {
    return {
      ...base,
      type: 'select',
      options: property.enum.map((value) => ({ label: humanize(String(value)), value: String(value) })),
      defaultValue: typeof defaultValue === 'string' ? defaultValue : undefined,
    } as Field
  }

  if (type === 'boolean') {
    return { ...base, type: 'checkbox', defaultValue: defaultValue === true } as Field
  }

  if (type === 'number' || type === 'integer') {
    return {
      ...base,
      type: 'number',
      min: property.minimum,
      max: property.maximum,
      defaultValue: typeof defaultValue === 'number' ? defaultValue : undefined,
    } as Field
  }

  if (type !== 'string') return null

  if (property.format === 'date' || property.format === 'time' || property.format === 'date-time') {
    return {
      ...base,
      type: 'date',
      defaultValue: typeof defaultValue === 'string' ? defaultValue : undefined,
    } as Field
  }

  if (property.format === 'textarea' || (property.maxLength ?? 0) > 200) {
    return {
      ...base,
      type: 'textarea',
      minLength: property.minLength,
      maxLength: property.maxLength,
      defaultValue: typeof defaultValue === 'string' ? defaultValue : undefined,
    } as Field
  }

  if (property.format === 'email') {
    return {
      ...base,
      type: 'email',
      defaultValue: typeof defaultValue === 'string' ? defaultValue : undefined,
    } as Field
  }

  return {
    ...base,
    type: 'text',
    minLength: property.minLength,
    maxLength: property.maxLength,
    defaultValue: typeof defaultValue === 'string' ? defaultValue : undefined,
  } as Field
}

export function wacssFields(name: string): Field[] {
  const schema = wacssSchema(name)
  const required = new Set(schema.required)

  return Object.entries(schema.properties)
    .map(([propertyName, property]) => fieldFromProperty(propertyName, property, required.has(propertyName)))
    .filter((field): field is Field => field !== null)
    .map((field) => {
      const namedField = field as Field & { name?: string }
      // The Button schema says `type` is ignored when `href` is set.
      if (namedField.name === 'type' && 'href' in schema.properties) {
        return {
          ...namedField,
          admin: {
            ...namedField.admin,
            condition: (_: unknown, siblingData: Record<string, unknown> | undefined) => !siblingData?.href,
          },
        } as Field
      }
      return field
    })
}

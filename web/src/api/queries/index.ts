/**
 * The hooks that read and change the data of the panel, one file for each module of the API. The screens import from
 * `api/queries`, which is this file. A hook goes in the file of its module; only a new module adds a line here.
 */
export { keys } from './shared'
export * from './account'
export * from './admin'
export * from './areas'
export * from './audit'
export * from './conversations'
export * from './documents'
export * from './finance'
export * from './info'
export * from './notices'
export * from './obligations'
export * from './people'
export * from './polls'
export * from './service'
export * from './tickets'
export * from './units'

import type { Environment } from '@inkdropapp/types'

let captured: Environment | undefined

/**
 * Stores the `Environment` handed to `activate()` for the plugin's other modules.
 *
 * @param env - The environment of the running app
 */
export function setEnv(env: Environment): void {
  captured = env
}

/**
 * Returns the `Environment` stored by {@link setEnv}.
 *
 * @returns The environment of the running app
 * @throws If called before the plugin is activated
 */
export function getEnv(): Environment {
  if (!captured) {
    throw new Error('The environment instance accessed before activate()')
  }
  return captured
}

const TRUTHY_ENV_VALUES = new Set(['1', 'true', 'yes', 'on']);

import {
  LEGACY_PLUGIN_DISABLE_ENV,
  PLUGIN_DISABLE_ENV,
} from '../config/identity';

export { LEGACY_PLUGIN_DISABLE_ENV, PLUGIN_DISABLE_ENV };

export function isTruthyEnvValue(value: string | undefined): boolean {
  return TRUTHY_ENV_VALUES.has(value?.trim().toLowerCase() ?? '');
}

export function isPluginDisabledByEnv(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return isTruthyEnvValue(
    env[PLUGIN_DISABLE_ENV] ?? env[LEGACY_PLUGIN_DISABLE_ENV],
  );
}

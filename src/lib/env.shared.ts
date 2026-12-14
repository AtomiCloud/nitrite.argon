/** Airwallex environment names: shared by the server setting and the client card form (no secrets here). */
export type AirwallexEnv = 'demo' | 'prod' | 'fake';

/** The env value the Airwallex SDK understands (`fake` never loads the SDK, so it maps to the sandbox). */
export function sdkEnv(env: AirwallexEnv): 'demo' | 'prod' {
  return env === 'prod' ? 'prod' : 'demo';
}

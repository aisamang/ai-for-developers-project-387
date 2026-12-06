// Tests render times in the browser time zone; pin it so results do not depend on the machine (UTC on CI).
export function setup() {
  process.env.TZ = 'Etc/GMT-5'
}

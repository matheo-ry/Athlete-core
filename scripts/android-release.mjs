// Funciones puras del paquete de Android para Google Play (PR 4.6,
// D-fase4-15). Viven aparte de android-bundle.mjs para poder probarlas sin
// ejecutar Gradle: android-release.test.mjs.

/** Las 4 variables de la firma de publicación. Gradle las lee del entorno. */
export const SIGNING_VARS = [
  'ANDROID_KEYSTORE_PATH',
  'ANDROID_KEYSTORE_PASSWORD',
  'ANDROID_KEY_ALIAS',
  'ANDROID_KEY_PASSWORD',
];

// Google Play admite como mucho 2.100.000.000. Con la fórmula, eso da un
// máximo de 210000 para la versión mayor: no es un límite real.
const MAX_VERSION_CODE = 2_100_000_000;

/**
 * versionCode = mayor × 10000 + menor × 100 + parche (D-fase4-15).
 * Así crece solo cuando sube la versión de package.json y nadie tiene que
 * acordarse de subirlo a mano. Menor y parche no pueden pasar de 99: si no,
 * dos versiones distintas darían el mismo número (1.0.100 = 1.1.0).
 *
 * @param {string} version versión semántica (`1.2.3`); sin sufijos.
 * @returns {number}
 */
export function versionCodeFromVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (match === null) {
    throw new Error(`La versión "${version}" no tiene el formato mayor.menor.parche (1.2.3).`);
  }
  const [major, minor, patch] = match.slice(1).map(Number);
  if (minor > 99 || patch > 99) {
    throw new Error(`En "${version}", la versión menor y el parche no pueden pasar de 99.`);
  }
  const code = major * 10000 + minor * 100 + patch;
  if (code < 1) {
    // Google Play no acepta un versionCode 0.
    throw new Error(`La versión "${version}" da un versionCode 0. Súbela (por ejemplo, a 0.1.0).`);
  }
  if (code > MAX_VERSION_CODE) {
    throw new Error(`La versión "${version}" da un versionCode mayor del que admite Google Play.`);
  }
  return code;
}

/**
 * Lee un archivo `clave=valor` (como android/keystore.properties). Ignora las
 * líneas vacías y los comentarios (`#` o `!`). No interpreta escapes: las rutas
 * de Windows se escriben con `/` (C:/claves/athlete-core.jks).
 *
 * @param {string} text
 * @returns {Record<string, string>}
 */
export function parseProperties(text) {
  /** @type {Record<string, string>} */
  const result = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#') || line.startsWith('!')) continue;
    const separator = line.indexOf('=');
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (key !== '') result[key] = value;
  }
  return result;
}

/**
 * Junta la firma: manda lo que haya en el entorno y, lo que falte, sale del
 * archivo ignorado por Git. Devuelve las variables que siguen faltando.
 *
 * @param {Record<string, string | undefined>} env
 * @param {Record<string, string>} fileValues
 * @returns {{ signing: Record<string, string>, missing: string[] }}
 */
export function resolveSigning(env, fileValues) {
  /** @type {Record<string, string>} */
  const signing = {};
  /** @type {string[]} */
  const missing = [];
  for (const name of SIGNING_VARS) {
    const value = env[name] ?? fileValues[name];
    if (value === undefined || value.trim() === '') {
      missing.push(name);
    } else {
      signing[name] = value;
    }
  }
  return { signing, missing };
}

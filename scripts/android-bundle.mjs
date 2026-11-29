// Genera el paquete de Android que se sube a Google Play (AAB firmado).
// PR 4.6, D-fase4-15. Guía: docs/referencia/guia-google-play.md.
//
// Uso: npm run android:bundle
//      npm run android:bundle -- --mode production   (cuando exista producción)
//
// Pasos: comprueba la firma y la versión ANTES de compilar nada (para que un
// olvido no cueste minutos), compila la web, la copia a android/ (cap sync) y
// ejecuta `gradlew bundleRelease`. El resultado queda en
// build/athlete-core-<versión>.aab (build/ no se sube a Git).
//
// La firma sale de 4 variables de entorno o, las que falten, de
// android/keystore.properties (ignorado por Git). La clave nunca entra en Git.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { parseProperties, resolveSigning, versionCodeFromVersion } from './android-release.mjs';
import { ANDROID, fail, GRADLEW, gradleEnvironment, ROOT, run } from './android-tools.mjs';

const KEYSTORE_PROPERTIES = join(ANDROID, 'keystore.properties');
const AAB_BUILT = join(ANDROID, 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');

// Mientras no exista el proyecto de producción de Supabase, la app de las
// tiendas apunta a staging, como la web (D-fase4-13, D-4.6-2).
const modeIndex = process.argv.indexOf('--mode');
const mode = modeIndex === -1 ? 'staging' : process.argv[modeIndex + 1];
if (mode === undefined || !/^[a-z]+$/.test(mode)) {
  fail('Uso: npm run android:bundle [-- --mode staging|production]');
}

// 1. Firma.
const fileValues = existsSync(KEYSTORE_PROPERTIES)
  ? parseProperties(readFileSync(KEYSTORE_PROPERTIES, 'utf8'))
  : {};
const { signing, missing } = resolveSigning(process.env, fileValues);
if (missing.length > 0) {
  fail(
    `Falta la firma de publicación. No están definidas:\n${missing.map((name) => `  - ${name}`).join('\n')}\n\n` +
      '  Ponlas como variables de entorno o en android/keystore.properties (ignorado por Git).\n' +
      '  Cómo crear la clave: docs/referencia/guia-google-play.md, paso 1.',
  );
}
// Ruta absoluta: Gradle resolvería una relativa desde android/app.
signing.ANDROID_KEYSTORE_PATH = resolve(signing.ANDROID_KEYSTORE_PATH);
if (!existsSync(signing.ANDROID_KEYSTORE_PATH)) {
  fail(
    `ANDROID_KEYSTORE_PATH apunta a un archivo que no existe:\n  ${signing.ANDROID_KEYSTORE_PATH}`,
  );
}

// 2. Versión.
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
let versionCode;
try {
  versionCode = versionCodeFromVersion(version);
} catch (error) {
  fail(`${error instanceof Error ? error.message : String(error)}\n  Cámbiala en package.json.`);
}

// 3. Variables de la web para ese entorno.
const envFile = `.env.${mode}.local`;
if (!existsSync(join(ROOT, envFile))) {
  fail(
    `Falta ${envFile}, con la dirección y la clave pública de Supabase de ${mode}.\n` +
      '  Cómo crearlo: supabase/README.md, "Guía: poner en marcha staging".',
  );
}

const gradleEnv = gradleEnvironment(signing);

console.log(`\nVersión ${version} (versionCode ${versionCode}), web contra ${mode}.`);
run(`Compilando la app contra ${mode}`, `npx vite build --mode ${mode}`, { cwd: ROOT });
run('Copiando la app al proyecto de Android', 'npx cap sync android', { cwd: ROOT });
run(
  'Empaquetando el AAB firmado (la primera vez tarda varios minutos)',
  `"${GRADLEW}" bundleRelease -PathleteVersionCode=${versionCode} -PathleteVersionName=${version}`,
  { cwd: ANDROID, env: gradleEnv },
);

if (!existsSync(AAB_BUILT)) {
  fail(`Gradle ha terminado, pero no encuentro ${AAB_BUILT}.`);
}
const aabOut = join(ROOT, 'build', `athlete-core-${version}.aab`);
mkdirSync(join(ROOT, 'build'), { recursive: true });
copyFileSync(AAB_BUILT, aabOut);
console.log(`\n✔ Listo. El paquete para Google Play está en:\n  ${aabOut}\n`);

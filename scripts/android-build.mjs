// Genera el archivo de la app de Android para pruebas (APK de pruebas), que
// apunta a STAGING. Guía para el propietario: android/README.md.
//
// Uso: npm run android:build
//
// Pasos: compila la web con los valores de .env.staging.local, la copia al
// proyecto android/ (npx cap sync) y la empaqueta con Gradle. El resultado
// queda en build/athlete-core-staging.apk (build/ no se sube a Git).
//
// Se hace en Node para que funcione igual en Windows, macOS y Linux, y para
// encontrar solo el Java que trae Android Studio (android-tools.mjs).
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { ANDROID, fail, GRADLEW, gradleEnvironment, ROOT, run } from './android-tools.mjs';

const APK_BUILT = join(ANDROID, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const APK_OUT = join(ROOT, 'build', 'athlete-core-staging.apk');

if (!existsSync(join(ROOT, '.env.staging.local'))) {
  fail(
    'Falta .env.staging.local, con la dirección y la clave pública de staging.\n' +
      '  Cómo crearlo: supabase/README.md, "Guía: poner en marcha staging".',
  );
}

const gradleEnv = gradleEnvironment();

run('Compilando la app contra staging', 'npx vite build --mode staging', { cwd: ROOT });
run('Copiando la app al proyecto de Android', 'npx cap sync android', { cwd: ROOT });
run(
  'Empaquetando el APK (la primera vez tarda varios minutos)',
  // Con la ruta completa: Windows no siempre busca programas en la carpeta actual.
  `"${GRADLEW}" assembleDebug`,
  { cwd: ANDROID, env: gradleEnv },
);

if (!existsSync(APK_BUILT)) {
  fail(`Gradle ha terminado, pero no encuentro ${APK_BUILT}.`);
}
mkdirSync(join(ROOT, 'build'), { recursive: true });
copyFileSync(APK_BUILT, APK_OUT);
console.log(`\n✔ Listo. El archivo de la app está en:\n  ${APK_OUT}\n`);

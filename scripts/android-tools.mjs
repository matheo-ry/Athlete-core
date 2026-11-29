// Lo común de los scripts de Android (android-build.mjs, APK de pruebas, y
// android-bundle.mjs, paquete de Google Play): encontrar Java y las
// herramientas de Android, y ejecutar pasos parando con un mensaje claro.
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const ANDROID = join(ROOT, 'android');
export const GRADLEW = join(ANDROID, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');

/** Para el script con un mensaje para personas, sin traza. */
export function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function firstExisting(paths) {
  return paths.find((path) => path !== undefined && existsSync(path));
}

/** El Java de Android Studio, si no hay JAVA_HOME. */
export function findJavaHome() {
  return firstExisting([
    process.env.JAVA_HOME,
    'C:\\Program Files\\Android\\Android Studio\\jbr',
    '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
    '/opt/android-studio/jbr',
  ]);
}

/** Las herramientas de Android que instala Android Studio la primera vez que se abre. */
export function findAndroidSdk() {
  return firstExisting([
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
    join(homedir(), 'Library', 'Android', 'sdk'),
    join(homedir(), 'Android', 'Sdk'),
  ]);
}

/** El entorno que necesita Gradle, o para con lo que falte instalar. */
export function gradleEnvironment(extra = {}) {
  const javaHome = findJavaHome();
  if (javaHome === undefined) {
    fail(
      'No encuentro Java. Instala Android Studio (android/README.md, paso 1) y vuelve a probar.',
    );
  }
  const androidSdk = findAndroidSdk();
  if (androidSdk === undefined) {
    fail(
      'No encuentro las herramientas de Android. Abre Android Studio una vez y deja que\n' +
        '  termine de instalar lo que propone (android/README.md, paso 1).',
    );
  }
  return { ...process.env, ...extra, JAVA_HOME: javaHome, ANDROID_HOME: androidSdk };
}

export function run(title, command, options = {}) {
  console.log(`\n▶ ${title}`);
  try {
    execSync(command, { stdio: 'inherit', ...options });
  } catch {
    fail(`Ha fallado: ${title}. Mira el mensaje de arriba (guía, apartado "Si algo falla").`);
  }
}

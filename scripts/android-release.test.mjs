import { describe, expect, it } from 'vitest';

import {
  parseProperties,
  resolveSigning,
  SIGNING_VARS,
  versionCodeFromVersion,
} from './android-release.mjs';

describe('versionCodeFromVersion', () => {
  it('aplica mayor × 10000 + menor × 100 + parche (D-fase4-15)', () => {
    expect(versionCodeFromVersion('1.2.3')).toBe(10203);
    expect(versionCodeFromVersion('0.1.0')).toBe(100);
    expect(versionCodeFromVersion('2.0.0')).toBe(20000);
    expect(versionCodeFromVersion('0.0.1')).toBe(1);
  });

  it('crece siempre que sube la versión', () => {
    const ordered = ['0.1.0', '0.1.1', '0.2.0', '0.99.99', '1.0.0', '1.0.1'];
    const codes = ordered.map(versionCodeFromVersion);
    expect([...codes].sort((a, b) => a - b)).toEqual(codes);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('rechaza la versión 0.0.0, que daría un versionCode 0', () => {
    expect(() => versionCodeFromVersion('0.0.0')).toThrow(/versionCode 0/);
  });

  it('rechaza menor o parche por encima de 99', () => {
    expect(() => versionCodeFromVersion('1.100.0')).toThrow(/99/);
    expect(() => versionCodeFromVersion('1.0.100')).toThrow(/99/);
  });

  it('rechaza lo que no es mayor.menor.parche', () => {
    for (const bad of ['1.2', '1.2.3-beta', 'v1.2.3', '', 'a.b.c']) {
      expect(() => versionCodeFromVersion(bad)).toThrow(/formato/);
    }
  });
});

describe('parseProperties', () => {
  it('lee clave=valor e ignora comentarios y líneas vacías', () => {
    const text = [
      '# firma',
      '! también comentario',
      '',
      'ANDROID_KEY_ALIAS = upload ',
      'ANDROID_KEYSTORE_PATH=C:/claves/inventada.jks',
      'sin-igual',
      'ANDROID_KEY_PASSWORD=a=b',
    ].join('\r\n');
    expect(parseProperties(text)).toEqual({
      ANDROID_KEY_ALIAS: 'upload',
      ANDROID_KEYSTORE_PATH: 'C:/claves/inventada.jks',
      ANDROID_KEY_PASSWORD: 'a=b',
    });
  });
});

describe('resolveSigning', () => {
  const all = Object.fromEntries(SIGNING_VARS.map((name) => [name, `valor-${name}`]));

  it('dice las 4 variables que faltan si no hay nada', () => {
    expect(resolveSigning({}, {})).toEqual({ signing: {}, missing: SIGNING_VARS });
  });

  it('completa con el archivo lo que no está en el entorno; el entorno manda', () => {
    const env = { ANDROID_KEY_ALIAS: 'del-entorno' };
    const { signing, missing } = resolveSigning(env, all);
    expect(missing).toEqual([]);
    expect(signing.ANDROID_KEY_ALIAS).toBe('del-entorno');
    expect(signing.ANDROID_KEYSTORE_PATH).toBe('valor-ANDROID_KEYSTORE_PATH');
  });

  it('trata un valor vacío como si faltara', () => {
    const { missing } = resolveSigning({ ...all, ANDROID_KEY_PASSWORD: '  ' }, {});
    expect(missing).toEqual(['ANDROID_KEY_PASSWORD']);
  });
});

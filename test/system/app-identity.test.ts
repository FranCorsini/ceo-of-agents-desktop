import path from 'node:path';
import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { appManifest } from '../../scripts/app-manifest.mjs';
import { APP_NAME, TEST_APP_NAME, appIdentity } from '../../src/main/system/app-identity';

const normal = { name: APP_NAME, testPackage: false };
const reading = (text: string) => appIdentity('/app', () => text);

describe('appIdentity', () => {
  it('reads the package.json of the app folder', () => {
    const files: string[] = [];
    appIdentity('/x/Resources/app', (file) => {
      files.push(file);
      return '{}';
    });
    expect(files).toEqual([path.join('/x/Resources/app', 'package.json')]);
  });

  it('is the test app only with the marker set to true', () => {
    expect(reading('{"testPackage": true}')).toEqual({ name: TEST_APP_NAME, testPackage: true });
    for (const text of ['{}', '{"testPackage": false}', '{"testPackage": "true"}', '{"testPackage": 1}', `{"productName": "${TEST_APP_NAME}"}`]) {
      expect(reading(text)).toEqual(normal);
    }
  });

  it('is the normal app when the file is missing or unreadable', () => {
    expect(appIdentity(path.join(__dirname, 'no-such-folder'))).toEqual(normal);
    for (const text of ['', 'not json', 'null', '[]']) expect(reading(text)).toEqual(normal);
  });

  it('keeps the normal name equal to the product name, so the data folder does not move', () => {
    expect(APP_NAME).toBe(pkg.productName);
    expect(TEST_APP_NAME).not.toBe(APP_NAME);
    expect(appIdentity(path.join(__dirname, '..', '..'))).toEqual(normal);
  });
});

describe('the package.json of a packaged app', () => {
  it('is unchanged in a normal package', () => {
    const text = appManifest(pkg, { appName: APP_NAME, test: false });
    expect(text).toBe(JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, main: pkg.main }, null, 2) + '\n');
    expect(reading(text)).toEqual(normal);
  });

  it('marks a test package, which the app then recognises', () => {
    const text = appManifest(pkg, { appName: TEST_APP_NAME, test: true });
    expect(JSON.parse(text)).toMatchObject({ productName: TEST_APP_NAME, testPackage: true });
    expect(reading(text)).toEqual({ name: TEST_APP_NAME, testPackage: true });
  });
});

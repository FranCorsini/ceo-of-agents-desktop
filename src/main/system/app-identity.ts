// Which app this is: a local test package (`npm run package:mac -- --test`) carries `testPackage: true` in the package.json
// inside its own bundle and takes its own name. The name decides the data folder, the logs folder and the macOS keychain
// entry of Chromium, so a test package shares none of them with the installed app.
import fs from 'node:fs';
import path from 'node:path';

export const APP_NAME = 'CEO of Agents';
export const TEST_APP_NAME = 'CEO of Agents Test';

export interface AppIdentity {
  name: string;
  testPackage: boolean;
}

/**
 * Pure (file read injected): the identity from the package.json of `appPath` (`app.getAppPath()`), never from the
 * environment. A missing or unreadable file is the normal app.
 */
export function appIdentity(appPath: string, read: (file: string) => string = (file) => fs.readFileSync(file, 'utf8')): AppIdentity {
  let testPackage = false;
  try {
    testPackage = (JSON.parse(read(path.join(appPath, 'package.json'))) as { testPackage?: unknown } | null)?.testPackage === true;
  } catch {
    // the normal app
  }
  return { name: testPackage ? TEST_APP_NAME : APP_NAME, testPackage };
}

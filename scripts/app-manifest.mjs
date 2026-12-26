// The package.json written into a packaged Mac app (scripts/package-mac.mjs).
/**
 * `testPackage` marks a `--test` build: the app reads it at start and takes its own name, data folder and no self-update
 * (src/main/system/app-identity.ts). A normal build has no such key.
 */
export function appManifest(pkg, { appName, test }) {
  const manifest = { name: pkg.name, productName: test ? appName : (pkg.productName ?? appName), version: pkg.version, main: pkg.main };
  return JSON.stringify(test ? { ...manifest, testPackage: true } : manifest, null, 2) + '\n';
}

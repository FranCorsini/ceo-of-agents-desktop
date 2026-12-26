// Imported first by index.ts: esbuild runs imports before the body of the file that names them, so what must be in
// place from the start lives in a module of its own.
import { app, dialog } from 'electron';
import path from 'node:path';
import { APP_VERSION, DEV } from '../config';
import { appIdentity } from './app-identity';
import { createErrorLog, ignoreStreamErrors, SafetyNet, setReporter } from './unexpected-errors';

ignoreStreamErrors([process.stdout, process.stderr]);

export const identity = appIdentity(app.getAppPath());

// Both decide the data folder, so they come before anything writes there.
if (DEV.userData) app.setPath('userData', DEV.userData);
// The data folder is derived from this name: for the normal app it is package.json productName and must not move.
app.setName(identity.name);

export const safetyNet = new SafetyNet({
  log: createErrorLog({ file: () => path.join(app.getPath('userData'), 'errors.log'), version: () => APP_VERSION }),
  showStartupError: (text) => dialog.showErrorBox(identity.name, text),
  stopChildren: () => undefined,
  exit: (code) => app.exit(code),
  notice: () => undefined,
  askQuit: () => Promise.resolve(false),
  quit: () => app.quit(),
});
setReporter((source, error) => safetyNet.report(source, error));

/** The full error for someone running from a terminal; it is not written to any file. */
function print(label: string, error: unknown): void {
  try {
    console.error(label, error);
  } catch {
    // an error that cannot even be printed is still logged
  }
}

process.on('uncaughtException', (error) => {
  print('uncaught exception', error);
  safetyNet.uncaught(error);
});
process.on('unhandledRejection', (reason) => {
  print('unhandled rejection', reason);
  safetyNet.rejection(reason);
});

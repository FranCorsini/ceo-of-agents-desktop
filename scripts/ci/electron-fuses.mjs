// Reads the one Electron fuse the quiet start-up check depends on. The fuses are a run of bytes in the Electron Framework:
// a fixed sentinel, the wire version, the number of fuses, then one byte each ('0' off, '1' on, 'r' removed).
const SENTINEL = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX';
/** Fuse 2 of wire version 1: EnableNodeOptionsEnvironmentVariable. */
const NODE_OPTIONS_FUSE = 2;

/** True or false as the fuse is set in `binary` (a Buffer), null when it cannot be read. */
export function nodeOptionsFuse(binary) {
  const at = binary.indexOf(SENTINEL);
  if (at < 0) return null;
  const wire = at + SENTINEL.length;
  if (binary[wire] !== 1 || binary[wire + 1] <= NODE_OPTIONS_FUSE) return null;
  const state = String.fromCharCode(binary[wire + 2 + NODE_OPTIONS_FUSE]);
  return state === '1' ? true : state === '0' ? false : null;
}

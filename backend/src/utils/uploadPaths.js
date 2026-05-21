const path = require('path');
const fs = require('fs');

/** Backend project root (…/backend) */
const BACKEND_ROOT = path.join(__dirname, '../..');

const UPLOAD_SUBDIRS = [
  'uploads/proposals',
  'uploads/agreements',
  'uploads/applications',
  'uploads/evidence',
  'uploads/investor-docs',
];

function ensureUploadDirs() {
  for (const sub of UPLOAD_SUBDIRS) {
    fs.mkdirSync(path.join(BACKEND_ROOT, sub), { recursive: true });
  }
}

/**
 * Resolve a DB-stored path (relative or absolute) to an absolute path under backend.
 */
function resolveUploadPath(storedPath) {
  if (!storedPath || typeof storedPath !== 'string') return null;
  const trimmed = storedPath.trim();
  if (!trimmed) return null;
  if (path.isAbsolute(trimmed)) return trimmed;
  return path.join(BACKEND_ROOT, trimmed.replace(/^[/\\]+/, ''));
}

function fileExistsOnDisk(storedPath) {
  const abs = resolveUploadPath(storedPath);
  return abs ? fs.existsSync(abs) : false;
}

module.exports = {
  BACKEND_ROOT,
  UPLOAD_SUBDIRS,
  ensureUploadDirs,
  resolveUploadPath,
  fileExistsOnDisk,
};

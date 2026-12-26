'use strict';
// Makes the download for the computer it runs on: npm run package. The result is in dist/.
// It takes config.json and messages.json along as they are, so run it on a fresh copy, without your passwords.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { version } = require('../package.json');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const NAME = 'Hollywood Guide';
const { platform, arch } = process;

// what the running guide needs; everything else stays out
const FILES = ['assets', 'examples', 'lib', 'renderer', 'web', 'node_modules', 'scripts/make-sample.js',
  'main.js', 'preload.js', 'preload-capture.js', 'package.json', 'config.json', 'messages.json', 'LICENSE', 'THIRD_PARTY_NOTICES.md'];
// of the two large packages, only the files that are served
const PARTS = {
  bootstrap: ['package.json', 'LICENSE', 'dist/css/bootstrap.min.css', 'dist/js/bootstrap.bundle.min.js'],
  'hls.js': ['package.json', 'LICENSE', 'dist/hls.min.js'],
};
/** Is `file` one of `list`, inside one, or a folder on the way to one? */
const within = (file, list) => list.some((f) => file === f || file.startsWith(`${f}/`) || f.startsWith(`${file}/`));

function ignore(file) {
  const name = file.replace(/^\//, '');
  if (!name) return false;
  if (!within(name, FILES)) return true;
  const [, pkg, rest] = /^node_modules\/([^/]+)\/?(.*)$/.exec(name) || [];
  // Linux uses the system's ffmpeg (see lib/video.js)
  if (pkg === 'ffmpeg-static' && platform === 'linux') return true;
  return !!(PARTS[pkg] && rest && !within(rest, PARTS[pkg]));
}

async function run() {
  const { packager } = await import('@electron/packager');
  fs.rmSync(DIST, { recursive: true, force: true });
  const [folder] = await packager({
    dir: ROOT, out: DIST, name: NAME, platform, arch, ignore, quiet: true,
    executableName: platform === 'linux' ? 'hollywood-guide' : NAME,
    appBundleId: 'io.github.miceoroni.slopwood',
    asar: false, // ffmpeg has to be a real file, and themes are easier to copy from
    extendInfo: { NSLocalNetworkUsageDescription: 'The guide receives video from your network and shares its settings page on it.' },
  });
  const system = { win32: 'windows', darwin: 'macos', linux: 'linux' }[platform];
  const base = `hollywood-guide-${version}-${system}-${arch}`;
  const made = path.join(DIST, base);
  fs.renameSync(folder, made);
  if (platform !== 'linux' && !fs.readdirSync(path.join(made, platform === 'darwin' ? `${NAME}.app/Contents/Resources` : 'resources', 'app/node_modules/ffmpeg-static')).some((f) => /^ffmpeg(\.exe)?$/.test(f))) {
    throw new Error('ffmpeg is missing: run npm ci with its install scripts on');
  }

  let archive;
  if (platform === 'darwin') {
    // Apple's chips refuse a program whose signature no longer fits; "-" signs it without a certificate
    execFileSync('codesign', ['--force', '--deep', '--sign', '-', path.join(made, `${NAME}.app`)], { stdio: 'inherit' });
    archive = `${base}.zip`;
    execFileSync('ditto', ['-c', '-k', '--keepParent', made, path.join(DIST, archive)]);
  } else if (platform === 'win32') {
    archive = `${base}.zip`;
    // Windows' own tar writes zip files; another tar first in PATH may not
    execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', archive, base], { cwd: DIST });
  } else {
    archive = `${base}.tar.gz`;
    execFileSync('tar', ['--owner=0', '--group=0', '-czf', archive, base], { cwd: DIST });
  }
  console.log(`Made dist/${archive} (${(fs.statSync(path.join(DIST, archive)).size / 1e6).toFixed(0)} MB)`);
}

run().catch((err) => { console.error(err); process.exit(1); });

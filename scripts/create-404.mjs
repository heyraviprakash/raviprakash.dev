/**
 * Turns Angular's empty app shell into 404.html. Most static hosts serve that
 * file with a real "404 Not Found" status for addresses that do not exist, and
 * the app then shows its own not-found page.
 */
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.join(process.cwd(), 'dist/browser');
const shell = path.join(DIST, 'index.csr.html');

if (!fs.existsSync(shell)) {
  throw new Error('dist/browser/index.csr.html is missing. Run "ng build" first.');
}

const html = fs
  .readFileSync(shell, 'utf8')
  .replace(/<title>[\s\S]*?<\/title>/, '<title>Page Not Found | Ravi Prakash</title>')
  .replace(/<link rel="canonical"[^>]*>\s*/, '')
  .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, nofollow">');

if (!html.includes('noindex') || html.includes('rel="canonical"')) {
  throw new Error('Could not prepare 404.html: the head of src/index.html has changed.');
}

fs.writeFileSync(path.join(DIST, '404.html'), html, 'utf8');
fs.rmSync(shell);
console.log('Generated dist/browser/404.html');

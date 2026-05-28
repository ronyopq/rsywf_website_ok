const git = require('isomorphic-git');
const http = require('isomorphic-git/http/node');
const fs = require('fs');
const path = require('path');
const https = require('https');

const DIR = 'C:\\Users\\ronyo\\OneDrive\\Desktop(1)\\RSYWF_Website';
const GITHUB_USER = 'ronyopq';
const GITHUB_REPO = 'rsywf_website';
const REMOTE_URL = `https://github.com/${GITHUB_USER}/${GITHUB_REPO}.git`;

async function main() {
  const token = process.argv[2];
  if (!token) {
    console.log('Usage: node setup_git.js <GITHUB_TOKEN>');
    process.exit(1);
  }

  console.log('1. Initializing git repository...');
  await git.init({ fs, dir: DIR });

  console.log('2. Adding all files (excluding ignored)...');
  const ignoreList = ['node_modules', '.git', '.env', 'Thumbs.db', '.DS_Store', 'package-lock.json'];
  
  function walkDir(dir) {
    const files = fs.readdirSync(dir);
    const results = [];
    for (const f of files) {
      if (ignoreList.includes(f)) continue;
      if (f === 'uploads' && dir.endsWith('public')) continue;
      if (f === 'users.json' && dir.endsWith('data')) continue;
      const fp = path.join(dir, f);
      const stat = fs.statSync(fp);
      if (stat.isDirectory()) {
        results.push(...walkDir(fp));
      } else {
        results.push(path.relative(DIR, fp));
      }
    }
    return results;
  }

  const allFiles = walkDir(DIR);
  for (const file of allFiles) {
    try {
      await git.add({ fs, dir: DIR, filepath: file.replace(/\\/g, '/') });
    } catch (e) {}
  }
  console.log(`   Added ${allFiles.length} files`);

  // Check if there's anything to commit
  const status = await git.statusMatrix({ fs, dir: DIR });
  const changes = status.filter(s => s[1] !== s[2]);
  if (changes.length === 0) {
    console.log('   No changes detected, creating initial file...');
    fs.writeFileSync(path.join(DIR, 'README.md'), '# RSYWF Website\n\nNGO management system with admin panel.');
    await git.add({ fs, dir: DIR, filepath: 'README.md' });
  }

  console.log('3. Creating commit...');
  const sha = await git.commit({
    fs,
    dir: DIR,
    author: { name: 'ronyopq', email: 'ronyopq@users.noreply.github.com' },
    message: 'Initial commit - RSYWF Website full admin + API + analytics'
  });
  console.log(`   Commit: ${sha}`);

  console.log('4. Setting up remote...');
  try { await git.deleteRemote({ fs, dir: DIR, remote: 'origin' }); } catch (e) {}
  await git.addRemote({ fs, dir: DIR, remote: 'origin', url: REMOTE_URL });

  console.log('5. Creating GitHub repository...');
  const repoRes = await new Promise((resolve, reject) => {
    const data = JSON.stringify({ name: GITHUB_REPO, private: false, description: 'RSYWF Website - NGO management with admin panel, API, analytics' });
    const req = https.request(`https://api.github.com/user/repos`, {
      method: 'POST',
      headers: {
        'User-Agent': 'setup-git',
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept': 'application/vnd.github.v3+json'
      }
    }, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(d) }));
    });
    req.write(data);
    req.end();
  });
  
  if (repoRes.status === 201) {
    console.log(`   Repo created: ${repoRes.body.html_url}`);
  } else if (repoRes.body.errors?.[0]?.message?.includes('already exists')) {
    console.log('   Repo already exists');
  } else {
    console.log(`   Repo status: ${repoRes.status} - ${repoRes.body.message || 'OK'}`);
  }

  console.log('6. Pushing to GitHub...');
  try {
    const pushResult = await git.push({
      fs,
      http,
      dir: DIR,
      remote: 'origin',
      ref: 'main',
      onAuth: () => ({ username: token, password: 'x-oauth-basic' }),
    });
    console.log(`   Push: ${pushResult.ok ? 'SUCCESS' : 'FAILED'}`);
    if (pushResult.error) console.log(`   Error: ${pushResult.error}`);
  } catch (e) {
    console.log(`   Push error: ${e.message}`);
    // Try with swapped auth
    console.log('   Retrying with different auth...');
    const pushResult = await git.push({
      fs,
      http,
      dir: DIR,
      remote: 'origin',
      ref: 'main',
      onAuth: () => ({ username: 'token', password: token }),
    });
    console.log(`   Push: ${pushResult.ok ? 'SUCCESS' : 'FAILED'}`);
    if (pushResult.error) console.log(`   Error: ${pushResult.error}`);
  }

  console.log('\n✓ Process complete!');
}

main().catch(e => console.error('ERROR:', e.message, e.stack));

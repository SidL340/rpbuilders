#!/usr/bin/env node
/**
 * R.P. Builders ERP — Cloud Build Pipeline
 * Builds frontend with Vite and synchronizes production assets into backend static folder.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const clientDir = path.join(rootDir, 'rp-builders-client');
const serverDir = path.join(rootDir, 'rp-builders-server');
const clientDist = path.join(clientDir, 'dist');
const serverPublic = path.join(serverDir, 'public');

console.log('🚀 [HOSTINGER BUILD] Starting R.P. Builders All-in-One Build Pipeline (Website + CMS + ERP)...');
console.log(`📁 Client Dir: ${clientDir}`);
console.log(`📁 Server Dir: ${serverDir}`);

// 1. Install Client Dependencies & Build with Vite
console.log('\n📦 Step 1: Preparing and building React Vite Frontend...');
try {
  if (!fs.existsSync(path.join(clientDir, 'node_modules')) || !fs.existsSync(path.join(clientDir, 'node_modules', '.bin', 'vite'))) {
    console.log('Installing client dependencies (including Vite, skipping Electron binary)...');
    execSync('npm install --include=dev --no-audit --no-fund', {
      cwd: clientDir,
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'development', ELECTRON_SKIP_BINARY_DOWNLOAD: '1' }
    });
  }

  console.log('Compiling React Vite production bundle...');
  execSync('npm run build', {
    cwd: clientDir,
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production' }
  });
  console.log('✅ React frontend built successfully!');
} catch (err) {
  console.error('❌ Frontend build failed:', err.message);
  process.exit(1);
}

// 2. Synchronize dist to server/public
console.log('\n📂 Step 2: Syncing build assets to Express static directory...');
try {
  if (!fs.existsSync(serverPublic)) {
    fs.mkdirSync(serverPublic, { recursive: true });
  }

  // Remove stale hashed asset chunks before copying fresh Vite dist
  const assetsDir = path.join(serverPublic, 'assets');
  if (fs.existsSync(assetsDir)) {
    fs.rmSync(assetsDir, { recursive: true, force: true });
  }

  // Copy dist directory contents to server/public
  fs.cpSync(clientDist, serverPublic, { recursive: true, force: true });
  fs.mkdirSync(path.join(serverDir, 'uploads', 'cms'), { recursive: true });
  console.log(`✅ Static frontend synchronized to: ${serverPublic}`);
} catch (err) {
  console.error('❌ Failed to copy static build assets:', err.message);
  process.exit(1);
}

// 3. Ensure server dependencies are installed
console.log('\n🛠️ Step 3: Verifying backend server dependencies...');
try {
  const needsInstall = !fs.existsSync(path.join(serverDir, 'node_modules')) ||
    !fs.existsSync(path.join(serverDir, 'node_modules', 'express')) ||
    !fs.existsSync(path.join(serverDir, 'node_modules', 'mysql2'));
  if (needsInstall || process.env.NODE_ENV === 'production') {
    console.log('Installing server production dependencies in rp-builders-server...');
    execSync('npm install --omit=dev --no-audit --no-fund', {
      cwd: serverDir,
      stdio: 'inherit',
      env: { ...process.env, npm_config_optional: 'false' }
    });
  }
  console.log('✅ Server environment ready!');
} catch (err) {
  console.error('❌ Server dependency check failed:', err.message);
  process.exit(1);
}

console.log('\n🎉 [HOSTINGER BUILD COMPLETE] R.P. Builders Website + CMS + ERP is ready for Hostinger deployment!');

const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');

const backendDir = path.join(__dirname, 'backend');
const frontendDir = path.join(__dirname, 'frontend');

function ensureDependencies(folderPath, name) {
  const modulesPath = path.join(folderPath, 'node_modules');
  if (!fs.existsSync(modulesPath)) {
    console.log(`📦 ${name} node_modules not found. Installing automatically...`);
    execSync('npm install', { cwd: folderPath, stdio: 'inherit' });
    console.log(`✅ ${name} dependencies installed!\n`);
  }
}

// 1. Automatically install node_modules if missing
ensureDependencies(backendDir, 'Backend');
ensureDependencies(frontendDir, 'Frontend');

// 2. Warn if backend/.env hasn't been created yet on the new laptop
if (!fs.existsSync(path.join(backendDir, '.env'))) {
  console.warn('⚠️  Warning: backend/.env is missing! Create it with MONGO_URI and JWT_SECRET before logging in.\n');
}

// 3. Start both Backend and Frontend together
console.log('🚀 Starting CinePulse Backend & Frontend...\n');

const backend = spawn('node', ['server.js'], {
  cwd: backendDir,
  stdio: 'inherit',
  shell: true,
});

const frontend = spawn('npm', ['run', 'dev'], {
  cwd: frontendDir,
  stdio: 'inherit',
  shell: true,
});

process.on('SIGINT', () => {
  backend.kill();
  frontend.kill();
  process.exit();
});
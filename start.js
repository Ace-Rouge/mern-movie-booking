const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { execSync, spawn } = require('child_process');

const backendDir = path.join(__dirname, 'backend');
const frontendDir = path.join(__dirname, 'frontend');
const envPath = path.join(backendDir, '.env');

function askQuestion(rl, query) {
  return new Promise((resolve) => rl.question(query, (ans) => resolve(ans.trim())));
}

async function ensureEnvFile() {
  if (fs.existsSync(envPath)) return;

  console.log('🔐 backend/.env not found. Let’s create it automatically:\n');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const mongoUri = await askQuestion(rl, '1. Paste your MONGO_URI: ');
  const jwtInput = await askQuestion(
    rl,
    '2. Enter JWT_SECRET (or press Enter for default): '
  );
  const emailUser = await askQuestion(
    rl,
    '3. Enter EMAIL_USER for OTP (or press Enter to skip): '
  );
  const emailPass = emailUser
    ? await askQuestion(rl, '4. Enter Gmail App Password (EMAIL_PASS): ')
    : '';

  rl.close();

  const envContent = [
    'PORT=5000',
    `MONGO_URI=${mongoUri}`,
    `JWT_SECRET=${jwtInput || 'my_super_secret_booking_key_123'}`,
    ...(emailUser ? [`EMAIL_USER=${emailUser}`, `EMAIL_PASS=${emailPass}`] : []),
  ].join('\n');

  fs.writeFileSync(envPath, envContent + '\n', 'utf8');
  console.log('\n✅ backend/.env created automatically!\n');
}

function ensureDependencies(folderPath, name) {
  const modulesPath = path.join(folderPath, 'node_modules');
  if (!fs.existsSync(modulesPath)) {
    console.log(`📦 ${name} node_modules not found. Installing automatically...`);
    execSync('npm install', { cwd: folderPath, stdio: 'inherit' });
    console.log(`✅ ${name} dependencies installed!\n`);
  }
}

async function main() {
  // 1. Auto-create backend/.env if missing
  await ensureEnvFile();

  // 2. Auto-install node_modules if missing
  ensureDependencies(backendDir, 'Backend');
  ensureDependencies(frontendDir, 'Frontend');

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
}

main();
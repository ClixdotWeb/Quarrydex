const { spawn } = require('child_process');
const path = require('path');

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';
const isProd = process.argv.includes('--prod');

console.log('\x1b[32m%s\x1b[0m', '================================================');
console.log('\x1b[32m%s\x1b[0m', '   QUARRYDEX - Modern Quarry Operating System   ');
console.log('\x1b[32m%s\x1b[0m', '================================================');
console.log(`Starting in ${isProd ? 'PRODUCTION' : 'DEVELOPMENT'} mode...\n`);

const processes = [];

function startProcess(name, color, command, args, cwd) {
  const prefix = `${color}[${name}]\x1b[0m`;
  console.log(`${prefix} Starting in ${cwd}...`);

  const proc = spawn(command, args, {
    cwd,
    shell: true,
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  proc.stdout.on('data', (data) => {
    const lines = data.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim().length > 0) {
        console.log(`${prefix} ${line}`);
      }
    }
  });

  proc.stderr.on('data', (data) => {
    const lines = data.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim().length > 0) {
        console.error(`${prefix} \x1b[31m${line}\x1b[0m`);
      }
    }
  });

  proc.on('close', (code) => {
    console.log(`${prefix} Process exited with code ${code}`);
  });

  processes.push(proc);
  return proc;
}

// 1. Start Backend
const backendCwd = path.join(__dirname, 'backend');
const backendArgs = isProd ? ['run', 'start:prod'] : ['run', 'start:dev'];
startProcess('Backend', '\x1b[36m', npmCmd, backendArgs, backendCwd);

// 2. Start Frontend
const frontendCwd = path.join(__dirname, 'frontend');
const frontendArgs = isProd ? ['run', 'start'] : ['run', 'dev'];
startProcess('Frontend', '\x1b[35m', npmCmd, frontendArgs, frontendCwd);

function cleanup() {
  console.log('\nShutting down QUARRYDEX services...');
  for (const proc of processes) {
    try {
      if (isWindows) {
        spawn('taskkill', ['/pid', proc.pid, '/f', '/t']);
      } else {
        proc.kill('SIGINT');
      }
    } catch (e) {
      // ignore
    }
  }
  process.exit();
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

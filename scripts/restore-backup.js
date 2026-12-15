const fs = require('fs');
const readline = require('readline');
const { spawn } = require('child_process');
const path = require('path');

const psqlPath = 'C:\\Users\\ADMIN\\AppData\\Local\\Programs\\pgsql\\bin\\psql.exe';
const backupFile = path.join(__dirname, '..', 'databackup', 'dytopup_prod_backup.sql');

if (!fs.existsSync(backupFile)) {
  console.error(`Backup file not found: ${backupFile}`);
  process.exit(1);
}

console.log(`Starting restore from: ${backupFile}`);
console.log('Target database: dytopup_local');

// Spawn psql process
const psql = spawn(psqlPath, ['-U', 'postgres', '-h', '127.0.0.1', '-p', '5432'], {
  stdio: ['pipe', 'inherit', 'inherit'],
  env: { ...process.env, PGPASSWORD: process.env.PGPASSWORD || 'postgres' },
});

const fileStream = fs.createReadStream(backupFile, { encoding: 'utf8' });
const rl = readline.createInterface({
  input: fileStream,
  crlfDelay: Infinity,
});

let lineCount = 0;
let lastLog = Date.now();

// Disconnect other users from dytopup_local before dropping
psql.stdin.write(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'dytopup_local' AND pid <> pg_backend_pid();\n`);

rl.on('line', (line) => {
  lineCount++;
  if (Date.now() - lastLog > 5000) {
    console.log(`Processed ${lineCount} lines...`);
    lastLog = Date.now();
  }

  // Comment out restrict / unrestrict meta commands
  if (line.startsWith('\\restrict') || line.startsWith('\\unrestrict')) {
    psql.stdin.write(`-- ${line}\n`);
    return;
  }

  // Adjust database name and remove unsupported Windows libc locale
  if (line.includes('CREATE DATABASE dytopup_prod')) {
    psql.stdin.write(`CREATE DATABASE dytopup_local WITH TEMPLATE = template0 ENCODING = 'UTF8';\n`);
    return;
  }

  if (line.includes('DROP DATABASE IF EXISTS dytopup_prod')) {
    psql.stdin.write(`DROP DATABASE IF EXISTS dytopup_local WITH (FORCE);\n`);
    return;
  }

  if (line.includes('ALTER DATABASE dytopup_prod')) {
    psql.stdin.write(`ALTER DATABASE dytopup_local OWNER TO dytopup_user;\n`);
    return;
  }

  if (line.trim() === '\\connect dytopup_prod') {
    psql.stdin.write(`\\connect dytopup_local\n`);
    return;
  }

  psql.stdin.write(line + '\n');
});

rl.on('close', () => {
  console.log(`Finished streaming ${lineCount} lines to psql. Waiting for database to commit...`);
  psql.stdin.end();
});

psql.on('close', (code) => {
  if (code === 0) {
    console.log('✅ Database restore completed successfully!');
  } else {
    console.error(`❌ psql exited with code ${code}`);
  }
  process.exit(code);
});

psql.on('error', (err) => {
  console.error('Failed to start psql:', err);
  process.exit(1);
});

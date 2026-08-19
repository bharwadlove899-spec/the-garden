const { spawn } = require('child_process');

const SUBDOMAIN = 'thegardencafe2026';
const PORT = 3000;

function startTunnel() {
  console.log(`[${new Date().toISOString()}] Launching persistent tunnel...`);
  
  const child = spawn('npx', ['-y', 'localtunnel', '--port', String(PORT), '--subdomain', SUBDOMAIN], {
    shell: true,
    stdio: 'inherit'
  });

  child.on('close', (code) => {
    console.log(`[${new Date().toISOString()}] Tunnel exited with code ${code}. Restarting in 3 seconds...`);
    setTimeout(startTunnel, 3000);
  });

  child.on('error', (err) => {
    console.error(`[${new Date().toISOString()}] Tunnel process error:`, err);
    setTimeout(startTunnel, 3000);
  });
}

startTunnel();

const { spawn } = require('child_process');

function startServeo() {
  console.log(`[${new Date().toISOString()}] Launching Serveo tunnel...`);
  
  const child = spawn('ssh', ['-o', 'StrictHostKeyChecking=no', '-o', 'ServerAliveInterval=30', '-o', 'TCPKeepAlive=yes', '-R', '80:127.0.0.1:3000', 'serveo.net'], {
    shell: true
  });

  child.stdout.on('data', (data) => {
    process.stdout.write(data);
  });

  child.stderr.on('data', (data) => {
    process.stderr.write(data);
  });

  child.on('close', (code) => {
    console.log(`[${new Date().toISOString()}] Serveo exited with code ${code}. Reconnecting in 2 seconds...`);
    setTimeout(startServeo, 2000);
  });
}

startServeo();

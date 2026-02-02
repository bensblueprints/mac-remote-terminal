const WebSocket = require('ws');
const pty = require('node-pty');
const os = require('os');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Configuration
const PORT = process.env.PORT || 8765;
const CONFIG_FILE = path.join(os.homedir(), '.mac-remote-terminal.json');

// Generate or load authentication token
function getOrCreateToken() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      return config.token;
    }
  } catch (e) {
    console.log('Creating new configuration...');
  }

  const token = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ token }, null, 2));
  return token;
}

const AUTH_TOKEN = getOrCreateToken();

console.log('\n========================================');
console.log('   Mac Remote Terminal Server');
console.log('========================================\n');
console.log(`Server starting on port ${PORT}`);
console.log(`\nAuthentication Token (enter this in the app):`);
console.log(`\n  ${AUTH_TOKEN}\n`);
console.log('========================================\n');

// Get local IP addresses
const interfaces = os.networkInterfaces();
const addresses = [];
for (const name of Object.keys(interfaces)) {
  for (const iface of interfaces[name]) {
    if (iface.family === 'IPv4' && !iface.internal) {
      addresses.push({ name, address: iface.address });
    }
  }
}

console.log('Available IP addresses:');
addresses.forEach(({ name, address }) => {
  console.log(`  ${name}: ${address}:${PORT}`);
});
console.log('\n========================================\n');

// Create WebSocket server
const wss = new WebSocket.Server({ port: PORT });

// Store active sessions
const sessions = new Map();

wss.on('connection', (ws, req) => {
  const clientIP = req.socket.remoteAddress;
  console.log(`New connection from ${clientIP}`);

  let authenticated = false;
  let sessionId = null;
  let terminal = null;

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);

      // Handle authentication
      if (data.type === 'auth') {
        if (data.token === AUTH_TOKEN) {
          authenticated = true;
          sessionId = uuidv4();

          // Create PTY terminal
          const shell = process.env.SHELL || '/bin/zsh';
          terminal = pty.spawn(shell, [], {
            name: 'xterm-256color',
            cols: data.cols || 80,
            rows: data.rows || 24,
            cwd: os.homedir(),
            env: {
              ...process.env,
              TERM: 'xterm-256color'
            }
          });

          sessions.set(sessionId, { terminal, ws });

          // Send terminal output to client
          terminal.onData((output) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: 'output',
                data: output
              }));
            }
          });

          terminal.onExit(({ exitCode }) => {
            ws.send(JSON.stringify({
              type: 'exit',
              code: exitCode
            }));
          });

          ws.send(JSON.stringify({
            type: 'auth',
            success: true,
            sessionId: sessionId,
            hostname: os.hostname(),
            user: os.userInfo().username
          }));

          console.log(`Client ${clientIP} authenticated. Session: ${sessionId}`);
        } else {
          ws.send(JSON.stringify({
            type: 'auth',
            success: false,
            error: 'Invalid authentication token'
          }));
          console.log(`Authentication failed for ${clientIP}`);
        }
        return;
      }

      // Require authentication for all other commands
      if (!authenticated) {
        ws.send(JSON.stringify({
          type: 'error',
          error: 'Not authenticated'
        }));
        return;
      }

      // Handle terminal input
      if (data.type === 'input' && terminal) {
        terminal.write(data.data);
      }

      // Handle terminal resize
      if (data.type === 'resize' && terminal) {
        terminal.resize(data.cols, data.rows);
      }

      // Handle ping
      if (data.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
      }

    } catch (error) {
      console.error('Error processing message:', error);
      ws.send(JSON.stringify({
        type: 'error',
        error: 'Invalid message format'
      }));
    }
  });

  ws.on('close', () => {
    console.log(`Connection closed: ${clientIP}`);
    if (terminal) {
      terminal.kill();
    }
    if (sessionId) {
      sessions.delete(sessionId);
    }
  });

  ws.on('error', (error) => {
    console.error(`WebSocket error for ${clientIP}:`, error.message);
  });
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server...');
  sessions.forEach(({ terminal }) => {
    if (terminal) terminal.kill();
  });
  wss.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});

console.log(`WebSocket server is running on ws://0.0.0.0:${PORT}`);

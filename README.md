# Mac Remote Terminal

A mobile application that allows you to connect to your Mac and run terminal commands from your Android device.

## Features

- Connect to your Mac from anywhere (local network or via Tailscale)
- Full terminal emulation with PTY support
- Special key support (Tab, Ctrl+C, Ctrl+D, Ctrl+Z, Ctrl+L)
- Command history navigation
- Secure token-based authentication
- Dark theme optimized for terminal use

## Components

### 1. Mac Server (Node.js)
A WebSocket server that runs on your Mac and handles terminal commands.

### 2. Android App (React Native/Expo)
A mobile app that connects to the server and provides a terminal interface.

## Quick Start

### Step 1: Start the Server on Your Mac

```bash
cd server
npm install
npm start
```

The server will display:
- Your authentication token (copy this for the app)
- Available IP addresses to connect to

### Step 2: Install the Android App

Download the APK from the releases or build it yourself:

```bash
cd mobile/MacRemoteTerminal
npm install
npx eas build --platform android --profile preview --local
```

### Step 3: Connect

1. Open the app on your Android device
2. Enter your Mac's IP address (shown in server output)
3. Enter the authentication token
4. Tap Connect

## Server Configuration

The server runs on port `8765` by default. You can change this:

```bash
PORT=9000 npm start
```

The authentication token is stored in `~/.mac-remote-terminal.json` and persists across restarts.

## Security Notes

- The server uses token-based authentication
- Tokens are auto-generated and stored locally
- For remote access, use Tailscale or another secure tunnel
- Never expose the server directly to the internet without proper security

## Network Setup

### Local Network
Use your Mac's local IP address (e.g., `192.168.1.x`)

### Via Tailscale
Use your Mac's Tailscale IP address (e.g., `100.x.x.x`)

## Troubleshooting

### Connection Issues
- Ensure the server is running on your Mac
- Check that you're on the same network (or connected via Tailscale)
- Verify the IP address and port are correct
- Make sure no firewall is blocking port 8765

### Authentication Failed
- Copy the token exactly as shown in the server output
- The token is case-sensitive

## Building the APK

```bash
cd mobile/MacRemoteTerminal

# Install dependencies
npm install

# Install EAS CLI
npm install -g eas-cli

# Build APK locally
npx eas build --platform android --profile preview --local
```

The APK will be saved to your current directory.

## Tech Stack

- **Server**: Node.js, WebSocket (ws), node-pty
- **Mobile App**: React Native, Expo, TypeScript

## License

MIT

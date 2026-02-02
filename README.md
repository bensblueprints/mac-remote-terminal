# Mac Remote Terminal

A mobile application that allows you to connect to your Mac and run terminal commands from your Android device.

## Features

- Connect to your Mac from anywhere (local network or via Tailscale)
- Full terminal emulation with PTY support
- Special key support (Tab, Ctrl+C, Ctrl+D, Ctrl+Z, Ctrl+L)
- Command history navigation
- Secure token-based authentication
- Dark theme optimized for terminal use

## Download APK

**Easiest method**: Download the pre-built APK from [GitHub Releases](../../releases)

The APK is automatically built whenever code is pushed to the main branch.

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

Example output:
```
========================================
   Mac Remote Terminal Server
========================================

Server starting on port 8765

Authentication Token (enter this in the app):

  a1b2c3d4e5f6g7h8i9j0...

========================================

Available IP addresses:
  en0: 192.168.1.100:8765

========================================
```

### Step 2: Install the Android App

**Option A: Download from Releases (Recommended)**
1. Go to [GitHub Releases](../../releases)
2. Download the latest `app-release.apk`
3. Transfer to your Android device and install

**Option B: Build Locally**
See [Building the APK](#building-the-apk) section below.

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
- Tokens are auto-generated (64-character hex) and stored locally
- For remote access, use Tailscale or another secure tunnel
- Never expose the server directly to the internet without proper security
- The WebSocket connection is unencrypted - use only on trusted networks or via VPN

## Network Setup

### Local Network
Use your Mac's local IP address (e.g., `192.168.1.x`)

### Via Tailscale
Use your Mac's Tailscale IP address (e.g., `100.x.x.x`)

Your Tailscale setup:
- Tailscale URL: `https://100.122.165.61:5001/`

## App Features

### Special Keys Bar
The app includes a special keys bar with:
- **Tab**: Autocomplete commands
- **Ctrl+C**: Interrupt running process
- **Ctrl+D**: End of file / logout
- **Ctrl+Z**: Suspend process
- **Ctrl+L**: Clear screen
- **Up/Down**: Navigate command history

### Command History
Commands are saved and you can navigate through them using the Up/Down buttons.

## Troubleshooting

### Connection Issues
- Ensure the server is running on your Mac
- Check that you're on the same network (or connected via Tailscale)
- Verify the IP address and port are correct
- Make sure no firewall is blocking port 8765

### Authentication Failed
- Copy the token exactly as shown in the server output
- The token is case-sensitive
- Check `~/.mac-remote-terminal.json` on your Mac for the current token

### App Won't Install
- Enable "Install from unknown sources" in Android settings
- On newer Android versions: Settings > Security > Install unknown apps

## Building the APK

### Method 1: GitHub Actions (Automatic)
The APK is automatically built when you push to the main branch. Check the [Releases](../../releases) page.

### Method 2: Local Build with Android Studio

```bash
cd mobile/MacRemoteTerminal

# Install dependencies
npm install

# Generate native Android project
npx expo prebuild --platform android --clean

# Build with Gradle
cd android
./gradlew assembleRelease
```

APK will be at: `android/app/build/outputs/apk/release/app-release.apk`

**Requirements:**
- Node.js 18+
- Java JDK 17
- Android SDK

### Method 3: EAS Build (Cloud)

```bash
cd mobile/MacRemoteTerminal
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```

## Running the Server as a Background Service

### Using launchd (macOS)

Create `~/Library/LaunchAgents/com.macremoteterminal.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.macremoteterminal</string>
    <key>ProgramArguments</key>
    <array>
        <string>/usr/local/bin/node</string>
        <string>/path/to/mac-remote-terminal/server/server.js</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
</dict>
</plist>
```

Load it with:
```bash
launchctl load ~/Library/LaunchAgents/com.macremoteterminal.plist
```

## Tech Stack

- **Server**: Node.js, WebSocket (ws), node-pty
- **Mobile App**: React Native, Expo, TypeScript
- **Build**: GitHub Actions, Gradle

## License

MIT

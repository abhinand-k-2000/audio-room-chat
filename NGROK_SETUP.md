# Testing with ngrok - Quick Guide

## Step-by-Step Instructions

### 1. Install ngrok

**Windows:**
- Download ngrok from: https://ngrok.com/download
- Extract the ZIP file (e.g., to `C:\ngrok\`)
- Add ngrok to your PATH or use the full path when running commands

**Quick install with Chocolatey (if you have it):**
```bash
choco install ngrok
```

### 2. Sign Up and Get Auth Token

1. Go to https://dashboard.ngrok.com/signup
2. Sign up for a free account
3. Copy your authtoken from the dashboard

### 3. Authenticate ngrok

Open PowerShell or Command Prompt and run:
```bash
ngrok config add-authtoken YOUR_AUTH_TOKEN_HERE
```

### 4. Start Your Application

**Terminal 1 - Start the server:**
```bash
cd C:\Users\HP\OneDrive\Desktop\wrtc
pnpm install  # Only needed first time
pnpm start
```

You should see:
```
Server running on http://localhost:3000
```

### 5. Start ngrok Tunnel

**Terminal 2 - Start ngrok (keep Terminal 1 running):**
```bash
ngrok http 3000
```

You'll see output like:
```
ngrok                                                                      
                                                                          
Session Status                online
Account                       Your Name (Plan: Free)
Version                       3.x.x
Region                        United States (us)
Latency                       -
Web Interface                 http://127.0.0.1:4040
Forwarding                    https://abc123def456.ngrok-free.app -> http://localhost:3000

Connections                   ttl     opn     rt1     rt5     p50     p90
                              0       0       0.00    0.00    0.00    0.00
```

### 6. Use the ngrok URL

Copy the HTTPS URL (e.g., `https://abc123def456.ngrok-free.app`) and:
- Open it in your browser
- Share it with others to test
- The app will work over HTTPS automatically!

### 7. Test the Application

1. **On your computer:**
   - Open the ngrok HTTPS URL
   - Enter your name and create a room
   - Copy the room link

2. **On another device/computer:**
   - Open the ngrok HTTPS URL
   - Enter a name and join the same room
   - Test audio connection

3. **On mobile:**
   - Open the ngrok HTTPS URL in your mobile browser
   - Join the room
   - Allow microphone access when prompted

## Tips

### ngrok Web Interface
Access `http://127.0.0.1:4040` to see:
- All incoming requests
- WebSocket connections
- Request/response details
- Debug information

### Persistent URLs (Paid Feature)
- Free ngrok URLs change every time you restart ngrok
- Paid plans offer static domains
- For testing, just share the new URL when it changes

### Troubleshooting

**ngrok command not found:**
- Make sure ngrok is in your PATH, or use full path:
  ```bash
  C:\ngrok\ngrok.exe http 3000
  ```

**Connection refused:**
- Make sure your local server is running on port 3000
- Check if port 3000 is already in use

**WebRTC not working:**
- ngrok provides HTTPS automatically, which is required for WebRTC
- Make sure you're using the HTTPS URL (not HTTP)
- Check browser console for errors

**Socket.IO connection issues:**
- The app is configured to accept connections from any origin
- ngrok should work automatically
- Check the ngrok web interface at `http://127.0.0.1:4040` for connection logs

## Example Usage Flow

1. **Start server:** `pnpm start` (Terminal 1)
2. **Start ngrok:** `ngrok http 3000` (Terminal 2)
3. **Copy ngrok URL:** `https://abc123.ngrok-free.app`
4. **Open in browser:** Use the ngrok URL
5. **Create room:** Enter name, create/join room
6. **Share link:** Use the "Copy Link" button in the app
7. **Join from other device:** Open the shared link on another device

## Stopping ngrok

- Press `Ctrl+C` in the ngrok terminal to stop the tunnel
- Your local server can keep running
- Just restart ngrok when needed with the same command


# WebRTC Audio Call Application

A low-latency WebRTC audio call application that allows users to create rooms and share links for group audio calls with up to 10 participants.

## Features

- 🎤 **Audio-only calls** - Optimized for voice communication
- 🏠 **Room-based system** - Create rooms with custom names
- 🔗 **Shareable links** - Easy room sharing via URL
- 👥 **Multi-participant** - Support for up to 10 people per room
- ⚡ **Low latency** - Optimized WebRTC configuration for real-time audio
- 🎛️ **Audio controls** - Mute/unmute functionality
- 📱 **Responsive design** - Works on desktop and mobile devices

## Prerequisites

- Node.js (v14 or higher)
- pnpm (package manager)
- Modern web browser with WebRTC support

## Installation

1. Install dependencies:
```bash
pnpm install
```

## Running the Application

### Local Development

1. Start the server:
```bash
pnpm start
```

2. Open your browser and navigate to:
```
http://localhost:3000
```

The server will run on port 3000 by default. You can change this by setting the `PORT` environment variable.

### Testing with ngrok (for remote access)

To test with others over the internet or on mobile devices, use ngrok to create a public tunnel:

1. **Install ngrok:**
   - Download from [ngrok.com](https://ngrok.com/download)
   - Extract and add to your PATH, or run from the extracted folder
   - Sign up for a free account at [dashboard.ngrok.com](https://dashboard.ngrok.com)

2. **Authenticate ngrok:**
   ```bash
   ngrok config add-authtoken YOUR_AUTH_TOKEN
   ```
   (Get your auth token from the ngrok dashboard)

3. **Start your local server:**
   ```bash
   pnpm start
   ```
   Keep this terminal window open.

4. **In a new terminal, start ngrok:**
   ```bash
   ngrok http 3000
   ```

5. **Copy the HTTPS URL:**
   ngrok will display something like:
   ```
   Forwarding  https://abc123.ngrok-free.app -> http://localhost:3000
   ```
   Copy the `https://abc123.ngrok-free.app` URL.

6. **Access your app:**
   - Open the ngrok HTTPS URL in your browser
   - Share this URL with others to test together
   - The app will work over HTTPS automatically!

**Note:** Free ngrok URLs change each time you restart ngrok. For a persistent URL, upgrade to a paid plan.

**ngrok Web Interface:** Access `http://127.0.0.1:4040` to see request logs and debug.

## Usage

### Creating a Room

1. Enter your name in the input field
2. Enter a room name (or leave empty for auto-generated name)
3. Click "Create New Room" or "Join Room"
4. Allow microphone access when prompted

### Joining a Room

1. Enter your name
2. Enter the room name you want to join
3. Click "Join Room"
4. Allow microphone access when prompted

### Sharing a Room

1. Once in a room, click the "📋 Copy Link" button
2. Share the link with others
3. Participants can click the link and enter their name to join

### During a Call

- **Mute/Unmute**: Click the mute button to toggle your microphone
- **Leave Room**: Click "Leave Room" to exit the call
- **View Participants**: See all participants in the room (up to 10)

## Technical Details

### Architecture

- **Backend**: Node.js with Express and Socket.IO for signaling
- **Frontend**: Vanilla JavaScript with WebRTC API
- **Signaling**: Socket.IO for WebRTC signaling (offer/answer/ICE candidates)
- **Media**: Audio-only with echo cancellation and noise suppression

### WebRTC Configuration

The application uses:
- Google STUN servers for NAT traversal
- Audio codec optimization for low latency
- Peer-to-peer mesh topology (each participant connects to all others)

### Room Management

- Rooms are created dynamically when first user joins
- Rooms are deleted when empty
- Maximum 10 participants per room
- Participants are notified when others join/leave

## Browser Support

- Chrome/Edge (recommended)
- Firefox
- Safari (may have limited WebRTC support)
- Opera

## Security Notes

- This is a development application
- For production use, consider:
  - Adding authentication
  - Using HTTPS (required for WebRTC in production)
  - Implementing TURN servers for better connectivity
  - Adding rate limiting
  - Implementing proper error handling and reconnection logic

## Troubleshooting

### Microphone not working
- Check browser permissions
- Ensure microphone is not being used by another application
- Try refreshing the page

### Can't connect to other participants
- Check firewall settings
- Ensure both users are on the same network (or have proper STUN/TURN servers)
- Check browser console for errors

### Room is full
- Maximum 10 participants per room
- Create a new room if needed

## License

ISC


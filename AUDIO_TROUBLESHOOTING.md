# Audio Troubleshooting Guide

## How WebRTC Audio Works with ngrok

**Important**: ngrok **DOES allow audio**, but in a specific way:

### The Two-Part System:

1. **Signaling (via ngrok)**: 
   - Socket.IO messages (offers, answers, ICE candidates)
   - Goes through ngrok tunnel ✅
   - This works fine!

2. **Audio Streams (Peer-to-Peer)**:
   - Actual audio data is **NOT** sent through ngrok
   - WebRTC creates a **direct connection** between browsers
   - This bypasses the server entirely ⚡

### Why This Matters:

- ✅ ngrok tunnel is only used for initial connection setup
- ✅ Once connected, audio flows directly between peers
- ⚠️ If peers can't establish direct connection, you won't hear audio
- ⚠️ Firewalls/NAT can block direct peer-to-peer connections

## Common Issues and Solutions

### Issue 1: No Audio at All

**Symptoms:**
- Participants join but you can't hear them
- Connection shows "connected" but no sound

**Debug Steps:**

1. **Open Browser Console (F12)** and check:
   ```
   - Look for "Received remote stream from [peerId]"
   - Look for "Audio playing successfully for [peerId]"
   - Look for any error messages
   ```

2. **Click "🔊 Test Audio" button** in the app
   - This shows detailed debug information
   - Check if audio elements are created
   - Check if they're playing

3. **Check System Audio:**
   - Make sure speakers/headphones aren't muted
   - Check Windows volume mixer
   - Test with another app (YouTube, etc.)

4. **Check Browser Tab:**
   - Some browsers mute tabs automatically
   - Look for mute icon in browser tab
   - Click to unmute if needed

### Issue 2: Browser Autoplay Policy

**Problem:**
Browsers block autoplay until user interacts with the page.

**Solution:**
1. Click anywhere on the page after joining
2. The app now automatically tries to play audio after first click
3. Check console for "User interaction detected - enabling audio playback"

### Issue 3: WebRTC Connection Fails

**Symptoms:**
- Connection state shows "failed"
- No remote streams received

**Solutions:**

1. **Check Network:**
   - Both users need to be able to reach STUN servers
   - Try from same network first (same WiFi/house)
   - Then try from different networks

2. **Firewall Issues:**
   - Corporate firewalls often block WebRTC
   - Try from home network instead
   - Check if UDP ports are blocked

3. **NAT Traversal:**
   - STUN servers help with NAT traversal
   - Some networks need TURN servers (not included in free version)
   - Try from different networks if one doesn't work

### Issue 4: One-Way Audio

**Symptoms:**
- You can hear them, but they can't hear you (or vice versa)

**Debug Steps:**

1. **Check Microphone:**
   - Test microphone in another app
   - Check browser permissions
   - Look for microphone icon in browser tab

2. **Check Mute State:**
   - Make sure you're not muted in the app
   - Check the mute button state

3. **Check Console:**
   - Look for "Local audio tracks" in Test Audio output
   - Verify tracks are enabled

### Issue 5: Audio Quality Issues

**Symptoms:**
- Audio is choppy, delayed, or distorted

**Solutions:**
1. **Check Network Speed:**
   - WebRTC needs good bandwidth
   - Close other bandwidth-heavy apps
   - Use wired connection if possible

2. **Check System Resources:**
   - Close unnecessary apps
   - Check CPU usage
   - Restart browser if needed

3. **Try Different Browser:**
   - Chrome/Edge usually work best
   - Firefox may have different behavior

## Step-by-Step Debugging

### Step 1: Verify Connection
1. Join room with two browsers/tabs
2. Check console for "Successfully connected to [peerId]"
3. If not connected, see WebRTC Connection Fails above

### Step 2: Verify Stream Reception
1. Check console for "Received remote stream from [peerId]"
2. Click "Test Audio" button
3. Look for audio elements in the debug output

### Step 3: Verify Audio Playback
1. Check console for "✅ Audio playing successfully"
2. If paused, check why (browser policy, etc.)
3. Click on page to enable autoplay

### Step 4: Test on Different Networks
1. Try from same network (local WiFi) first
2. Then try from different networks
3. If local works but remote doesn't, it's likely firewall/NAT issue

## Testing Checklist

- [ ] Browser console open (F12)
- [ ] Microphone permission granted
- [ ] Speakers/headphones not muted
- [ ] Browser tab not muted
- [ ] Connection state shows "connected"
- [ ] Console shows "Received remote stream"
- [ ] Test Audio button shows audio elements
- [ ] Clicked on page to enable autoplay
- [ ] Tried from same network first
- [ ] Tried from different networks

## Advanced: Network Configuration

### STUN Servers (Current Setup)
- Used for NAT traversal
- Free Google STUN servers
- Works for most home networks

### TURN Servers (Not Included)
- Needed for restrictive networks
- Requires paid service or self-hosting
- Would be added if STUN doesn't work

### How to Add TURN Server (if needed):
```javascript
const rtcConfig = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { 
            urls: 'turn:your-turn-server.com:3478',
            username: 'your-username',
            credential: 'your-password'
        }
    ]
};
```

## Quick Test Procedure

1. **Start Server**: `pnpm start`
2. **Start ngrok**: `ngrok http 3000`
3. **Open Browser Tab 1**: Use ngrok HTTPS URL
4. **Join Room**: Enter name, create/join room
5. **Open Browser Tab 2**: Use same ngrok URL
6. **Join Same Room**: Different name, same room
7. **Check Console**: Should see connection established
8. **Click Test Audio**: Verify audio elements exist
9. **Click Page**: Enable autoplay
10. **Speak**: Should hear each other

## Still Not Working?

1. Share browser console logs
2. Share Test Audio output
3. Share connection states
4. Note if local network or remote network
5. Check if firewall is blocking WebRTC



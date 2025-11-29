# Troubleshooting Guide

## Common Errors and Solutions

### "Could not establish connection. Receiving end does not exist."

**What it means:**
This error is **NOT from your WebRTC application**. It's a harmless warning from a browser extension (usually Chrome/Edge extensions) that's trying to communicate with a script that doesn't exist.

**Why it happens:**
- Browser extensions inject scripts into web pages
- Some extensions try to send messages but don't find a receiver
- This is a browser/extension issue, not your code

**Is it a problem?**
❌ **No, it's harmless** - Your WebRTC application will work fine despite this warning.

**How to fix it (optional):**
1. **Ignore it** - It doesn't affect functionality
2. **Disable extensions** - Test in incognito/private mode (extensions are usually disabled)
3. **Identify the extension** - Check which extensions you have installed (Ad blockers, password managers, etc.)
4. **Update extensions** - Make sure your browser extensions are up to date

**To test without extensions:**
- Chrome: Open in Incognito mode (Ctrl+Shift+N)
- Edge: Open in InPrivate mode (Ctrl+Shift+P)
- Firefox: Open in Private window (Ctrl+Shift+P)

### WebRTC Connection Issues

**Symptoms:**
- Can't hear other participants
- Participants disconnect immediately
- Connection state shows "failed"

**Solutions:**
1. **Check browser console** - Look for WebRTC-specific errors
2. **Check microphone permissions** - Ensure browser has access
3. **Test with ngrok** - Use HTTPS (required for WebRTC in production-like scenarios)
4. **Check firewall** - WebRTC uses UDP, ensure ports aren't blocked
5. **Try different browser** - Chrome/Edge work best for WebRTC

### Audio Not Playing

**Symptoms:**
- Other participants join but you can't hear them
- Your microphone works but no incoming audio

**Solutions:**
1. **Check system volume** - Ensure speakers/headphones aren't muted
2. **Check browser tab** - Some browsers mute tabs automatically
3. **Check audio permissions** - Ensure browser has audio permissions
4. **Test audio element** - Open browser console and check if audio elements are created
5. **Browser autoplay** - Click anywhere on the page to allow autoplay

### Connection State Stuck on "Connecting"

**Symptoms:**
- Participants show "Connecting..." but never connect
- ICE candidates are queued but connection never establishes

**Solutions:**
1. **Check STUN servers** - Ensure Google STUN servers are accessible
2. **Firewall issues** - Corporate firewalls may block WebRTC
3. **NAT traversal** - Some network configurations need TURN servers
4. **Check console logs** - Look for ICE connection failures

### "Room is full" Error

**Maximum 10 participants per room** - This is by design. Create a new room if needed.

### Socket.IO Connection Issues

**Symptoms:**
- Can't join rooms
- "Disconnected from server" messages
- Room not found errors

**Solutions:**
1. **Check server is running** - Ensure `pnpm start` is active
2. **Check ngrok** - If using ngrok, ensure tunnel is active
3. **Check network** - Ensure you can reach the server
4. **Check CORS** - Server should accept connections from any origin

### Browser Console Errors

**Common errors and meanings:**
- `getUserMedia error` - Microphone permission denied or unavailable
- `RTCPeerConnection error` - WebRTC setup issue
- `Socket.IO error` - Connection to signaling server failed
- `ICE candidate error` - Network connectivity issue (usually harmless if some candidates work)

## Debugging Tips

### Enable Detailed Logging
The application already includes detailed console logging. Open browser DevTools (F12) and check:
- Console tab for errors and connection logs
- Network tab for WebSocket connections
- Media tab (Chrome) to see active media streams

### Test Locally First
1. Open two browser tabs on the same computer
2. Join the same room from both tabs
3. This tests basic functionality without network issues

### Test with ngrok
1. Start server: `pnpm start`
2. Start ngrok: `ngrok http 3000`
3. Share ngrok HTTPS URL with others
4. Test from different networks/devices

### Check Connection States
In browser console, you should see:
- `Connected to server` - Socket.IO connected
- `Room joined` - Successfully joined room
- `Connection state with [peerId]: connected` - WebRTC peer connected
- `Received remote stream from [peerId]` - Audio stream received

## Still Having Issues?

1. **Check all console errors** - Copy and review them
2. **Test in incognito mode** - Rules out extension issues
3. **Try different browser** - Chrome/Edge recommended
4. **Check network setup** - Corporate networks may block WebRTC
5. **Verify server is accessible** - Test with ngrok or localhost

## Performance Tips

- **Close unnecessary tabs** - Each tab uses resources
- **Use wired connection** - Wi-Fi can add latency
- **Close other apps** - Free up system resources
- **Use headphones** - Reduces echo and feedback



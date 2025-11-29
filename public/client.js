// Socket.IO connection
const socket = io();

// State
let currentRoom = null;
let userName = null;
let localStream = null;
let peers = new Map();
let isMuted = false;
let audioElements = new Map(); // Store audio elements for remote streams
let mySocketId = null; // Store our socket ID

// DOM Elements
const joinScreen = document.getElementById('joinScreen');
const roomScreen = document.getElementById('roomScreen');
const userNameInput = document.getElementById('userNameInput');
const roomNameInput = document.getElementById('roomNameInput');
const joinRoomBtn = document.getElementById('joinRoomBtn');
const createRoomBtn = document.getElementById('createRoomBtn');
const roomNameDisplay = document.getElementById('roomNameDisplay');
const participantCount = document.getElementById('participantCount');
const participantsContainer = document.getElementById('participantsContainer');
const leaveRoomBtn = document.getElementById('leaveRoomBtn');
const copyLinkBtn = document.getElementById('copyLinkBtn');
const muteBtn = document.getElementById('muteBtn');
const unmuteBtn = document.getElementById('unmuteBtn');
const testAudioBtn = document.getElementById('testAudioBtn');
const errorMessage = document.getElementById('errorMessage');

// WebRTC Configuration for low latency
const rtcConfig = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ],
    iceTransportPolicy: 'all',
    rtcpMuxPolicy: 'require'
};

// Initialize audio
async function initAudio() {
    try {
        localStream = await navigator.mediaDevices.getUserMedia({
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                sampleRate: 48000,
                channelCount: 1
            },
            video: false
        });
        console.log('Audio initialized');
        return true;
    } catch (error) {
        console.error('Error accessing microphone:', error);
        showError('Failed to access microphone. Please check permissions.');
        return false;
    }
}

// Join room handler
async function joinRoom(roomName, name) {
    if (!name || name.trim() === '') {
        showError('Please enter your name');
        return;
    }

    if (!roomName || roomName.trim() === '') {
        showError('Please enter a room name');
        return;
    }

    userName = name.trim();
    currentRoom = roomName.trim();

    // Initialize audio before joining
    const audioReady = await initAudio();
    if (!audioReady) {
        return;
    }

    // Join room via socket
    socket.emit('join-room', currentRoom, userName);
}

// Create room handler
function createRoom() {
    const name = userNameInput.value.trim();
    if (!name) {
        showError('Please enter your name');
        return;
    }

    // Generate a random room name if not provided
    const roomName = roomNameInput.value.trim() || generateRoomName();
    roomNameInput.value = roomName;
    joinRoom(roomName, name);
}

// Generate random room name
function generateRoomName() {
    const adjectives = ['Cool', 'Amazing', 'Super', 'Great', 'Awesome', 'Epic'];
    const nouns = ['Room', 'Space', 'Zone', 'Place', 'Hub', 'Area'];
    const num = Math.floor(Math.random() * 1000);
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    return `${adj}${noun}${num}`;
}

// Create WebRTC peer connection
function createPeerConnection(peerId) {
    const pc = new RTCPeerConnection(rtcConfig);

    // Add local stream tracks
    if (localStream) {
        localStream.getTracks().forEach(track => {
            pc.addTrack(track, localStream);
        });
    }

    // Handle remote stream
    pc.ontrack = (event) => {
        console.log('Received remote stream from', peerId, event);
        const remoteStream = event.streams[0];
        
        // Verify we have audio tracks
        if (!remoteStream || remoteStream.getAudioTracks().length === 0) {
            console.error('Remote stream has no audio tracks for', peerId);
            return;
        }
        
        const audioTrack = remoteStream.getAudioTracks()[0];
        console.log('Remote audio track info:', {
            peerId,
            label: audioTrack.label,
            enabled: audioTrack.enabled,
            readyState: audioTrack.readyState,
            muted: audioTrack.muted
        });
        
        // Create audio element for remote stream
        const audioElement = document.createElement('audio');
        audioElement.autoplay = true;
        audioElement.playsInline = true;
        audioElement.setAttribute('playsinline', 'true');
        audioElement.volume = 1.0; // Full volume
        audioElement.srcObject = remoteStream;
        
        // Add to DOM (some browsers require this)
        audioElement.style.display = 'none';
        document.body.appendChild(audioElement);
        
        // Function to attempt playing audio
        const attemptPlay = () => {
            const playPromise = audioElement.play();
            if (playPromise !== undefined) {
                playPromise
                    .then(() => {
                        console.log('✅ Audio playing successfully for', peerId);
                        console.log('Audio element state:', {
                            paused: audioElement.paused,
                            readyState: audioElement.readyState,
                            volume: audioElement.volume,
                            muted: audioElement.muted
                        });
                    })
                    .catch(err => {
                        console.warn('⚠️ Play failed for', peerId, ':', err.message);
                        console.log('Audio element state:', {
                            paused: audioElement.paused,
                            readyState: audioElement.readyState,
                            srcObject: audioElement.srcObject !== null
                        });
                    });
            }
        };
        
        // Handle audio element events
        audioElement.onloadedmetadata = () => {
            console.log('Remote audio metadata loaded for', peerId);
            attemptPlay();
        };
        
        audioElement.oncanplay = () => {
            console.log('Audio can play for', peerId);
            attemptPlay();
        };
        
        audioElement.onplay = () => {
            console.log('✅ Audio started playing for', peerId);
        };
        
        audioElement.onerror = (err) => {
            console.error('❌ Audio element error for', peerId, ':', err);
        };
        
        // Monitor track state changes
        audioTrack.onended = () => {
            console.log('Audio track ended for', peerId);
        };
        
        audioTrack.onmute = () => {
            console.warn('⚠️ Audio track muted for', peerId);
        };
        
        audioTrack.onunmute = () => {
            console.log('Audio track unmuted for', peerId);
        };

        // Try to play immediately
        attemptPlay();
        
        // Also try after a short delay
        setTimeout(() => {
            if (audioElement.paused) {
                console.log('Retrying play for', peerId, 'after delay');
                attemptPlay();
            }
        }, 500);
        
        // Store audio element
        audioElements.set(peerId, audioElement);
        
        // Store remote stream and update peer info
        const peer = peers.get(peerId);
        if (peer) {
            peer.stream = remoteStream;
        } else {
            peers.set(peerId, { pc, stream: remoteStream, iceQueue: [] });
        }
        updateParticipantsList();
    };

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('ice-candidate', {
                target: peerId,
                candidate: event.candidate
            });
        }
    };

    // Handle connection state changes
    pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        console.log(`Connection state with ${peerId}:`, state);
        
        // Only remove on 'failed' state. 'disconnected' can recover during ICE negotiation
        if (state === 'failed') {
            console.warn(`Connection failed with ${peerId}, removing peer`);
            removePeer(peerId);
            updateParticipantsList();
        } else if (state === 'connected') {
            console.log(`Successfully connected to ${peerId}`);
            updateParticipantsList();
        }
        
        // Log other state changes for debugging
        if (state === 'connecting' || state === 'disconnected') {
            console.log(`Connection ${state} with ${peerId} (this is normal during negotiation)`);
        }
    };

    return pc;
}

// Process queued ICE candidates
async function processIceQueue(peerId) {
    const peer = peers.get(peerId);
    if (!peer || !peer.iceQueue) {
        return;
    }

    const pc = peer.pc;
    if (!pc || pc.remoteDescription === null) {
        return;
    }

    console.log(`Processing ${peer.iceQueue.length} queued ICE candidates for ${peerId}`);
    
    while (peer.iceQueue.length > 0) {
        const candidate = peer.iceQueue.shift();
        try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (error) {
            console.error('Error adding queued ICE candidate:', error);
        }
    }
}

// Determine if we should create the offer (prevent both peers from creating offers)
function shouldCreateOffer(peerId) {
    // Only create offer if our socket ID is lexicographically smaller
    // This ensures only one peer initiates the connection
    if (!mySocketId) {
        return true; // If we don't know our ID yet, proceed (will be set soon)
    }
    return mySocketId < peerId;
}

// Establish connection with a peer
async function connectToPeer(peerId) {
    if (peers.has(peerId)) {
        console.log('Already connecting/connected to', peerId);
        return; // Already connected
    }

    // Check if we should create the offer or wait for the other peer
    if (!shouldCreateOffer(peerId)) {
        console.log(`Waiting for ${peerId} to initiate connection (their ID is smaller)`);
        // Just create the peer connection structure, but wait for offer
        const pc = createPeerConnection(peerId);
        peers.set(peerId, { pc, stream: null, iceQueue: [] });
        return;
    }

    console.log('Connecting to peer:', peerId, '(we will create offer)');
    const pc = createPeerConnection(peerId);
    
    try {
        // Initialize peer with ICE queue before creating offer
        peers.set(peerId, { pc, stream: null, iceQueue: [] });
        
        // Create offer
        console.log('Creating offer for', peerId);
        const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: false
        });
        
        await pc.setLocalDescription(offer);
        console.log('Local description set, sending offer to', peerId);
        
        socket.emit('offer', {
            target: peerId,
            offer: offer
        });
    } catch (error) {
        console.error('Error creating offer for', peerId, ':', error);
        // Clean up on error
        if (peers.has(peerId)) {
            removePeer(peerId);
        }
    }
}

// Handle offer from another peer
async function handleOffer(data) {
    const { offer, sender } = data;
    
    if (peers.has(sender)) {
        const peer = peers.get(sender);
        // Check if we're waiting for their offer (we were about to create one)
        if (peer.pc && peer.pc.localDescription === null) {
            console.log('Received offer from', sender, 'while we were waiting, handling it');
            // Continue with handling the offer
        } else {
            console.log('Already have connection to', sender, ', ignoring duplicate offer');
            return; // Already connected/connecting
        }
    }

    console.log('Received offer from:', sender);
    
    // Create peer connection if it doesn't exist
    let pc;
    if (peers.has(sender)) {
        pc = peers.get(sender).pc;
    } else {
        pc = createPeerConnection(sender);
        peers.set(sender, { pc, stream: null, iceQueue: [] });
    }
    
    try {
        console.log('Setting remote description for', sender);
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        
        // Process any queued ICE candidates
        await processIceQueue(sender);
        
        console.log('Creating answer for', sender);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        
        console.log('Sending answer to', sender);
        socket.emit('answer', {
            target: sender,
            answer: answer
        });
    } catch (error) {
        console.error('Error handling offer:', error);
        // Don't remove peer immediately, let connection state handle it
    }
}

// Handle answer from another peer
async function handleAnswer(data) {
    const { answer, sender } = data;
    const peer = peers.get(sender);
    
    if (!peer) {
        console.log('Received answer from unknown peer:', sender);
        return;
    }

    try {
        console.log('Setting remote description (answer) for', sender);
        await peer.pc.setRemoteDescription(new RTCSessionDescription(answer));
        
        // Process any queued ICE candidates after setting remote description
        await processIceQueue(sender);
        console.log('Answer processed successfully for', sender);
    } catch (error) {
        console.error('Error handling answer:', error);
        // Don't remove peer immediately, let connection state handle it
    }
}

// Handle ICE candidate
async function handleIceCandidate(data) {
    const { candidate, sender } = data;
    const peer = peers.get(sender);
    
    if (!peer || !peer.pc) {
        console.log('ICE candidate received but peer not found:', sender);
        return;
    }

    // Check if remote description is set
    if (peer.pc.remoteDescription === null) {
        // Queue the candidate for later processing
        console.log('Queuing ICE candidate (remote description not set yet):', sender);
        if (!peer.iceQueue) {
            peer.iceQueue = [];
        }
        peer.iceQueue.push(candidate);
        return;
    }

    // Remote description is set, add the candidate immediately
    try {
        await peer.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
        // If it still fails, try to queue it
        if (error.name === 'InvalidStateError') {
            console.log('Queueing ICE candidate due to InvalidStateError:', sender);
            if (!peer.iceQueue) {
                peer.iceQueue = [];
            }
            peer.iceQueue.push(candidate);
        } else {
            console.error('Error adding ICE candidate:', error);
        }
    }
}

// Remove peer
function removePeer(peerId) {
    // Remove audio element
    if (audioElements.has(peerId)) {
        const audioElement = audioElements.get(peerId);
        audioElement.pause();
        audioElement.srcObject = null;
        audioElement.remove();
        audioElements.delete(peerId);
    }
    
    // Remove peer connection
    if (peers.has(peerId)) {
        const peer = peers.get(peerId);
        peer.pc.close();
        peers.delete(peerId);
        updateParticipantsList();
    }
}

// Update participants list UI
function updateParticipantsList() {
    const participantsList = participantsContainer.querySelector('.participants-list');
    const totalParticipants = peers.size + 1; // +1 for self
    
    participantCount.textContent = `Participants: ${totalParticipants}/10`;

    // Clear existing list
    participantsList.innerHTML = '';

    // Add self
    const selfCard = document.createElement('div');
    selfCard.className = 'participant-card self';
    selfCard.innerHTML = `
        <div class="participant-name">${userName} (You)</div>
        <div class="participant-status ${isMuted ? 'muted' : ''}">
            ${isMuted ? '🔇 Muted' : '🔊 Speaking'}
        </div>
    `;
    participantsList.appendChild(selfCard);

    // Add other participants
    peers.forEach((peer, peerId) => {
        const card = document.createElement('div');
        card.className = 'participant-card';
        
        // Check connection state
        let statusText = '🔊 Connected';
        let statusClass = '';
        if (peer.pc) {
            const state = peer.pc.connectionState;
            if (state === 'connected') {
                statusText = '🔊 Connected';
            } else if (state === 'connecting') {
                statusText = '⏳ Connecting...';
            } else if (state === 'disconnected') {
                statusText = '⚠️ Disconnected';
            } else if (state === 'failed') {
                statusText = '❌ Failed';
            }
        }
        
        // Check if audio is playing
        const hasAudio = audioElements.has(peerId) && 
                        audioElements.get(peerId) && 
                        peer.stream && 
                        peer.stream.getAudioTracks().length > 0;
        
        card.innerHTML = `
            <div class="participant-name">Peer ${peerId.substring(0, 8)}</div>
            <div class="participant-status ${statusClass}">${statusText}</div>
            ${hasAudio ? '<div class="audio-indicator active"></div>' : ''}
        `;
        participantsList.appendChild(card);
    });

    if (totalParticipants === 1) {
        participantsList.innerHTML = '<p class="empty-message">Waiting for participants to join...</p>';
    }
}

// Leave room
function leaveRoom() {
    // Remove all audio elements
    audioElements.forEach((audioElement, peerId) => {
        audioElement.pause();
        audioElement.srcObject = null;
        audioElement.remove();
    });
    audioElements.clear();

    // Close all peer connections
    peers.forEach((peer) => {
        peer.pc.close();
    });
    peers.clear();

    // Stop local stream
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }

    // Leave socket room
    if (currentRoom) {
        socket.emit('leave-room');
    }

    // Reset UI
    currentRoom = null;
    userName = null;
    isMuted = false;
    
    joinScreen.classList.add('active');
    roomScreen.classList.remove('active');
    hideError();
}

// Toggle mute
function toggleMute() {
    if (!localStream) return;

    isMuted = !isMuted;
    localStream.getAudioTracks().forEach(track => {
        track.enabled = !isMuted;
    });

    muteBtn.style.display = isMuted ? 'none' : 'inline-block';
    unmuteBtn.style.display = isMuted ? 'inline-block' : 'none';
    updateParticipantsList();
}

// Copy room link
function copyRoomLink() {
    const url = `${window.location.origin}?room=${encodeURIComponent(currentRoom)}`;
    navigator.clipboard.writeText(url).then(() => {
        // Visual feedback
        const originalText = copyLinkBtn.textContent;
        copyLinkBtn.textContent = '✅ Copied!';
        setTimeout(() => {
            copyLinkBtn.textContent = originalText;
        }, 2000);
    }).catch(err => {
        // Ignore extension-related errors (harmless)
        if (err.message && err.message.includes('runtime.lastError')) {
            // This is a browser extension error, not our problem
            console.log('Clipboard operation may have been intercepted by extension (harmless)');
            // Still show success since the copy likely worked
            const originalText = copyLinkBtn.textContent;
            copyLinkBtn.textContent = '✅ Copied!';
            setTimeout(() => {
                copyLinkBtn.textContent = originalText;
            }, 2000);
        } else {
            console.error('Failed to copy link:', err);
            showError('Failed to copy link. Please copy manually: ' + url);
        }
    });
}

// Show error
function showError(message, type = 'error') {
    errorMessage.textContent = message;
    errorMessage.className = 'error-message show';
    if (type === 'success') {
        errorMessage.style.background = '#d4edda';
        errorMessage.style.color = '#155724';
    } else {
        errorMessage.style.background = '#fee';
        errorMessage.style.color = '#c33';
    }
    setTimeout(() => {
        hideError();
    }, 5000);
}

// Hide error
function hideError() {
    errorMessage.classList.remove('show');
}

// Socket event handlers
socket.on('room-joined', (data) => {
    console.log('Room joined:', data);
    currentRoom = data.roomName;
    mySocketId = data.yourId; // Store our socket ID from server
    console.log('My socket ID (from server):', mySocketId);
    roomNameDisplay.textContent = `Room: ${data.roomName}`;
    
    // Switch to room screen
    joinScreen.classList.remove('active');
    roomScreen.classList.add('active');
    hideError();

    // Connect to existing participants
    data.participants.forEach(participant => {
        connectToPeer(participant.id);
    });

    updateParticipantsList();
});

socket.on('room-full', (data) => {
    showError(`Room is full! Maximum ${data.maxParticipants} participants allowed.`);
});

socket.on('user-joined', (data) => {
    console.log('User joined:', data);
    connectToPeer(data.id);
    updateParticipantsList();
});

socket.on('user-left', (peerId) => {
    console.log('Server notified: User left:', peerId);
    // Only remove if we have this peer, and verify the connection is actually dead
    if (peers.has(peerId)) {
        const peer = peers.get(peerId);
        // Check connection state before removing
        if (peer.pc && (peer.pc.connectionState === 'closed' || peer.pc.connectionState === 'failed')) {
            console.log(`Removing peer ${peerId} - connection is ${peer.pc.connectionState}`);
            removePeer(peerId);
        } else {
            // Connection might still be active, wait a bit or check again
            console.log(`Peer ${peerId} reported as left but connection state is:`, 
                       peer.pc ? peer.pc.connectionState : 'no connection');
            // Give it a moment in case it's a false positive
            setTimeout(() => {
                if (peers.has(peerId)) {
                    const checkPeer = peers.get(peerId);
                    if (!checkPeer.pc || checkPeer.pc.connectionState === 'closed' || 
                        checkPeer.pc.connectionState === 'failed') {
                        console.log(`Removing peer ${peerId} after timeout`);
                        removePeer(peerId);
                        updateParticipantsList();
                    }
                }
            }, 2000);
        }
        updateParticipantsList();
    }
});

socket.on('offer', handleOffer);
socket.on('answer', handleAnswer);
socket.on('ice-candidate', handleIceCandidate);

socket.on('connect', () => {
    console.log('Connected to server');
    mySocketId = socket.id;
    console.log('My socket ID:', mySocketId);
});

socket.on('disconnect', () => {
    console.log('Disconnected from server');
    showError('Connection lost. Please refresh the page.');
});

// Event listeners
joinRoomBtn.addEventListener('click', () => {
    joinRoom(roomNameInput.value.trim(), userNameInput.value.trim());
});

createRoomBtn.addEventListener('click', createRoom);

// Allow Enter key to join
roomNameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        joinRoom(roomNameInput.value.trim(), userNameInput.value.trim());
    }
});

userNameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        roomNameInput.focus();
    }
});

leaveRoomBtn.addEventListener('click', leaveRoom);
copyLinkBtn.addEventListener('click', copyRoomLink);
muteBtn.addEventListener('click', toggleMute);
unmuteBtn.addEventListener('click', toggleMute);
testAudioBtn.addEventListener('click', testAudioPlayback);

// Suppress harmless browser extension errors
window.addEventListener('error', (event) => {
    // Suppress Chrome extension errors (harmless)
    if (event.message && (
        event.message.includes('runtime.lastError') ||
        event.message.includes('Receiving end does not exist') ||
        event.message.includes('Extension context invalidated')
    )) {
        event.preventDefault(); // Suppress the error
        return false;
    }
});

// Add global click handler to enable audio (browser autoplay policy)
let audioEnabled = false;
document.addEventListener('click', () => {
    if (!audioEnabled) {
        audioEnabled = true;
        console.log('User interaction detected - enabling audio playback');
        // Try to play all paused audio elements
        audioElements.forEach((audioElement, peerId) => {
            if (audioElement && audioElement.paused) {
                audioElement.play().catch(err => {
                    console.log('Play attempt failed for', peerId, ':', err.message);
                });
            }
        });
    }
}, { once: true });

// Check for room parameter in URL
window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');
    if (roomParam) {
        roomNameInput.value = roomParam;
        roomNameInput.focus();
    } else {
        userNameInput.focus();
    }
});


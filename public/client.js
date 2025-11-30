// Socket.IO connection
const socket = io();

// State
let currentRoom = null;
let userName = null;
let localStream = null;
let peers = new Map();
let peerNames = new Map(); // Store peer names by peerId
let isMuted = false;
let audioElements = new Map(); // Store audio elements for remote streams
let mySocketId = null; // Store our socket ID

// DOM Elements
const joinScreen = document.getElementById("joinScreen");
const roomScreen = document.getElementById("roomScreen");
const userNameInput = document.getElementById("userNameInput");
const roomNameInput = document.getElementById("roomNameInput");
const joinRoomBtn = document.getElementById("joinRoomBtn");
const createRoomBtn = document.getElementById("createRoomBtn");
const roomNameDisplay = document.getElementById("roomNameDisplay");
const participantCount = document.getElementById("participantCount");
const participantsContainer = document.getElementById("participantsContainer");
const leaveRoomBtn = document.getElementById("leaveRoomBtn");
const copyLinkBtn = document.getElementById("copyLinkBtn");
const muteBtn = document.getElementById("muteBtn");
const unmuteBtn = document.getElementById("unmuteBtn");
const errorMessage = document.getElementById("errorMessage");

// WebRTC Configuration for low latency
const rtcConfig = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    {
      urls: "turn:65.0.87.140:3478",
      username: "turnuser",
      credential: "LSmBE+nX2eaH15FwkbXUS8sf",
    },
  ],
  iceTransportPolicy: "all",
  rtcpMuxPolicy: "require",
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
        channelCount: 1,
      },
      video: false,
    });
    return true;
  } catch (error) {
    showError("Failed to access microphone. Please check permissions.");
    return false;
  }
}

// Join room handler
async function joinRoom(roomName, name) {
  if (!name || name.trim() === "") {
    showError("Please enter your name");
    return;
  }

  if (!roomName || roomName.trim() === "") {
    showError("Please enter a room name");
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
  socket.emit("join-room", currentRoom, userName);
}

// Create room handler
function createRoom() {
  const name = userNameInput.value.trim();
  if (!name) {
    showError("Please enter your name");
    return;
  }

  // Generate a random room name if not provided
  const roomName = roomNameInput.value.trim() || generateRoomName();
  roomNameInput.value = roomName;
  joinRoom(roomName, name);
}

// Generate random room name
function generateRoomName() {
  const adjectives = ["Cool", "Amazing", "Super", "Great", "Awesome", "Epic"];
  const nouns = ["Room", "Space", "Zone", "Place", "Hub", "Area"];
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
    localStream.getTracks().forEach((track) => {
      pc.addTrack(track, localStream);
    });
  }

  // Handle remote stream
  pc.ontrack = (event) => {
    const remoteStream = event.streams[0];

    // Verify we have audio tracks
    if (!remoteStream || remoteStream.getAudioTracks().length === 0) {
      return;
    }

    const audioTrack = remoteStream.getAudioTracks()[0];

    // Create audio element for remote stream
    const audioElement = document.createElement("audio");
    audioElement.autoplay = true;
    audioElement.playsInline = true;
    audioElement.setAttribute("playsinline", "true");
    audioElement.volume = 1.0; // Full volume
    audioElement.srcObject = remoteStream;

    // Add to DOM (some browsers require this)
    audioElement.style.display = "none";
    document.body.appendChild(audioElement);

    // Function to attempt playing audio
    const attemptPlay = () => {
      const playPromise = audioElement.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Silently handle autoplay errors
        });
      }
    };

    // Handle audio element events
    audioElement.onloadedmetadata = () => {
      attemptPlay();
    };

    audioElement.oncanplay = () => {
      attemptPlay();
    };

    // Try to play immediately
    attemptPlay();

    // Also try after a short delay
    setTimeout(() => {
      if (audioElement.paused) {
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
      socket.emit("ice-candidate", {
        target: peerId,
        candidate: event.candidate,
      });
    }
  };

  // Handle connection state changes
  pc.onconnectionstatechange = () => {
    const state = pc.connectionState;

    // Only remove on 'failed' state. 'disconnected' can recover during ICE negotiation
    if (state === "failed") {
      console.warn(`Connection failed with ${peerId}, removing peer`);
      removePeer(peerId);
      updateParticipantsList();
    } else if (state === "connected") {
      console.log(`Successfully connected to ${peerId}`);
      updateParticipantsList();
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

  while (peer.iceQueue.length > 0) {
    const candidate = peer.iceQueue.shift();
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
      console.error("Error adding queued ICE candidate:", error);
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
    return; // Already connected
  }

  // Check if we should create the offer or wait for the other peer
  if (!shouldCreateOffer(peerId)) {
    // Just create the peer connection structure, but wait for offer
    const pc = createPeerConnection(peerId);
    peers.set(peerId, { pc, stream: null, iceQueue: [] });
    return;
  }

  const pc = createPeerConnection(peerId);

  try {
    // Initialize peer with ICE queue before creating offer
    peers.set(peerId, { pc, stream: null, iceQueue: [] });

    // Create offer
    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: false,
    });

    await pc.setLocalDescription(offer);

    socket.emit("offer", {
      target: peerId,
      offer: offer,
    });
  } catch (error) {
    // Clean up on error
    if (peers.has(peerId)) {
      removePeer(peerId);
    }
  }
}

// Handle offer from another peer
async function handleOffer(data) {
  const { offer, sender, senderName } = data;
  
  // Store peer name if provided
  if (senderName) {
    peerNames.set(sender, senderName);
  }

  if (peers.has(sender)) {
    const peer = peers.get(sender);
    // Check if we're waiting for their offer (we were about to create one)
    if (peer.pc && peer.pc.localDescription === null) {
      console.log(
        "Received offer from",
        sender,
        "while we were waiting, handling it"
      );
      // Continue with handling the offer
    } else {
      console.log(
        "Already have connection to",
        sender,
        ", ignoring duplicate offer"
      );
      return; // Already connected/connecting
    }
  }

  // Create peer connection if it doesn't exist
  let pc;
  if (peers.has(sender)) {
    pc = peers.get(sender).pc;
  } else {
    pc = createPeerConnection(sender);
    peers.set(sender, { pc, stream: null, iceQueue: [] });
  }

  try {
    await pc.setRemoteDescription(new RTCSessionDescription(offer));

    // Process any queued ICE candidates
    await processIceQueue(sender);

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    socket.emit("answer", {
      target: sender,
      answer: answer,
    });
  } catch (error) {
    console.error("Error handling offer:", error);
    // Don't remove peer immediately, let connection state handle it
  }
}

// Handle answer from another peer
async function handleAnswer(data) {
  const { answer, sender } = data;
  const peer = peers.get(sender);

  if (!peer) {
    console.log("Received answer from unknown peer:", sender);
    return;
  }

  try {
    await peer.pc.setRemoteDescription(new RTCSessionDescription(answer));

    // Process any queued ICE candidates after setting remote description
    await processIceQueue(sender);
  } catch (error) {
    console.error("Error handling answer:", error);
    // Don't remove peer immediately, let connection state handle it
  }
}

// Handle ICE candidate
async function handleIceCandidate(data) {
  const { candidate, sender } = data;
  const peer = peers.get(sender);

  if (!peer || !peer.pc) {
    return;
  }

  // Check if remote description is set
  if (peer.pc.remoteDescription === null) {
    // Queue the candidate for later processing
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
    if (error.name === "InvalidStateError") {
      if (!peer.iceQueue) {
        peer.iceQueue = [];
      }
      peer.iceQueue.push(candidate);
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
    peerNames.delete(peerId);
    updateParticipantsList();
  }
}

// Update participants list UI
function updateParticipantsList() {
  const participantsList =
    participantsContainer.querySelector(".participants-list");
  const totalParticipants = peers.size + 1; // +1 for self

  participantCount.textContent = `Participants: ${totalParticipants}`;

  // Clear existing list
  participantsList.innerHTML = "";

  // Add self
  const selfCard = document.createElement("div");
  selfCard.className = "participant-card self";
  selfCard.innerHTML = `
        <div class="participant-name">${userName} (You)</div>
        <div class="participant-status ${isMuted ? "muted" : ""}">
            ${isMuted ? "🔇 Muted" : "🔊 Speaking"}
        </div>
    `;
  participantsList.appendChild(selfCard);

  // Add other participants
  peers.forEach((peer, peerId) => {
    const card = document.createElement("div");
    card.className = "participant-card";

    // Check connection state
    let statusText = "🔊 Connected";
    let statusClass = "";
    if (peer.pc) {
      const state = peer.pc.connectionState;
      if (state === "connected") {
        statusText = "🔊 Connected";
      } else if (state === "connecting") {
        statusText = "⏳ Connecting...";
      } else if (state === "disconnected") {
        statusText = "⚠️ Disconnected";
      } else if (state === "failed") {
        statusText = "❌ Failed";
      }
    }

    // Check if audio is playing
    const hasAudio =
      audioElements.has(peerId) &&
      audioElements.get(peerId) &&
      peer.stream &&
      peer.stream.getAudioTracks().length > 0;

    const peerName = peerNames.get(peerId) || `User ${peerId.substring(0, 8)}`;
    card.innerHTML = `
            <div class="participant-name">${peerName}</div>
            <div class="participant-status ${statusClass}">${statusText}</div>
            ${hasAudio ? '<div class="audio-indicator active"></div>' : ""}
        `;
    participantsList.appendChild(card);
  });

  if (totalParticipants === 1) {
    participantsList.innerHTML =
      '<p class="empty-message">Waiting for participants to join...</p>';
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
    localStream.getTracks().forEach((track) => track.stop());
    localStream = null;
  }

  // Leave socket room
  if (currentRoom) {
    socket.emit("leave-room");
  }

  // Reset UI
  currentRoom = null;
  userName = null;
  isMuted = false;

  joinScreen.classList.add("active");
  roomScreen.classList.remove("active");
  hideError();
}

// Toggle mute
function toggleMute() {
  if (!localStream) return;

  isMuted = !isMuted;
  localStream.getAudioTracks().forEach((track) => {
    track.enabled = !isMuted;
  });

  muteBtn.style.display = isMuted ? "none" : "inline-block";
  unmuteBtn.style.display = isMuted ? "inline-block" : "none";
  updateParticipantsList();
}

// Copy room link
function copyRoomLink() {
  const url = `${window.location.origin}?room=${encodeURIComponent(
    currentRoom
  )}`;
  navigator.clipboard
    .writeText(url)
    .then(() => {
      // Visual feedback
      const originalText = copyLinkBtn.textContent;
      copyLinkBtn.textContent = "✅ Copied!";
      setTimeout(() => {
        copyLinkBtn.textContent = originalText;
      }, 2000);
    })
    .catch((err) => {
      // Ignore extension-related errors (harmless)
      if (err.message && err.message.includes("runtime.lastError")) {
        // This is a browser extension error, not our problem
        // Still show success since the copy likely worked
        const originalText = copyLinkBtn.textContent;
        copyLinkBtn.textContent = "✅ Copied!";
        setTimeout(() => {
          copyLinkBtn.textContent = originalText;
        }, 2000);
      } else {
        showError("Failed to copy link. Please copy manually: " + url);
      }
    });
}

// Show error
function showError(message, type = "error") {
  errorMessage.textContent = message;
  errorMessage.className = "error-message show";
  if (type === "success") {
    errorMessage.style.background = "#d4edda";
    errorMessage.style.color = "#155724";
  } else {
    errorMessage.style.background = "#fee";
    errorMessage.style.color = "#c33";
  }
  setTimeout(() => {
    hideError();
  }, 5000);
}

// Hide error
function hideError() {
  errorMessage.classList.remove("show");
}

// Socket event handlers
socket.on("room-joined", (data) => {
  currentRoom = data.roomName;
  mySocketId = data.yourId; // Store our socket ID from server
  roomNameDisplay.textContent = `Room: ${data.roomName}`;

  // Switch to room screen
  joinScreen.classList.remove("active");
  roomScreen.classList.add("active");
  hideError();

  // Connect to existing participants and store their names
  data.participants.forEach((participant) => {
    peerNames.set(participant.id, participant.name);
    connectToPeer(participant.id);
  });

  updateParticipantsList();
});

socket.on("room-full", (data) => {
  showError(
    `Room is full! Maximum ${data.maxParticipants} participants allowed.`
  );
});

socket.on("user-joined", (data) => {
  peerNames.set(data.id, data.name);
  connectToPeer(data.id);
  updateParticipantsList();
});

socket.on("user-left", (peerId) => {
  // Only remove if we have this peer, and verify the connection is actually dead
  if (peers.has(peerId)) {
    const peer = peers.get(peerId);
    // Check connection state before removing
    if (
      peer.pc &&
      (peer.pc.connectionState === "closed" ||
        peer.pc.connectionState === "failed")
    ) {
      removePeer(peerId);
    } else {
      // Connection might still be active, wait a bit or check again
      setTimeout(() => {
        if (peers.has(peerId)) {
          const checkPeer = peers.get(peerId);
          if (
            !checkPeer.pc ||
            checkPeer.pc.connectionState === "closed" ||
            checkPeer.pc.connectionState === "failed"
          ) {
            removePeer(peerId);
            updateParticipantsList();
          }
        }
      }, 2000);
    }
    updateParticipantsList();
  }
});

socket.on("offer", handleOffer);
socket.on("answer", handleAnswer);
socket.on("ice-candidate", handleIceCandidate);

socket.on("connect", () => {
  mySocketId = socket.id;
});

socket.on("disconnect", () => {
  showError("Connection lost. Please refresh the page.");
});

// Event listeners
joinRoomBtn.addEventListener("click", () => {
  joinRoom(roomNameInput.value.trim(), userNameInput.value.trim());
});

createRoomBtn.addEventListener("click", createRoom);

// Allow Enter key to join
roomNameInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    joinRoom(roomNameInput.value.trim(), userNameInput.value.trim());
  }
});

userNameInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    roomNameInput.focus();
  }
});

leaveRoomBtn.addEventListener("click", leaveRoom);
copyLinkBtn.addEventListener("click", copyRoomLink);
muteBtn.addEventListener("click", toggleMute);
unmuteBtn.addEventListener("click", toggleMute);

// Suppress harmless browser extension errors
window.addEventListener("error", (event) => {
  // Suppress Chrome extension errors (harmless)
  if (
    event.message &&
    (event.message.includes("runtime.lastError") ||
      event.message.includes("Receiving end does not exist") ||
      event.message.includes("Extension context invalidated"))
  ) {
    event.preventDefault(); // Suppress the error
    return false;
  }
});

// Add global click handler to enable audio (browser autoplay policy)
let audioEnabled = false;
document.addEventListener(
  "click",
  () => {
    if (!audioEnabled) {
      audioEnabled = true;
      // Try to play all paused audio elements
      audioElements.forEach((audioElement) => {
        if (audioElement && audioElement.paused) {
          audioElement.play().catch(() => {
            // Silently handle autoplay errors
          });
        }
      });
    }
  },
  { once: true }
);

// Check for room parameter in URL
window.addEventListener("DOMContentLoaded", () => {
  const urlParams = new URLSearchParams(window.location.search);
  const roomParam = urlParams.get("room");
  if (roomParam) {
    roomNameInput.value = roomParam;
    roomNameInput.focus();
  } else {
    userNameInput.focus();
  }
});

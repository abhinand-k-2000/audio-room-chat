const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Store rooms and their participants
const rooms = new Map();

// Maximum participants per room
const MAX_PARTICIPANTS = 10;

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join a room
  socket.on('join-room', (roomName, userName) => {
    // Check if room exists and has capacity
    if (!rooms.has(roomName)) {
      rooms.set(roomName, new Map());
    }

    const room = rooms.get(roomName);
    
    // Check room capacity
    if (room.size >= MAX_PARTICIPANTS) {
      socket.emit('room-full', { roomName, maxParticipants: MAX_PARTICIPANTS });
      return;
    }

    // Leave previous room if any
    if (socket.roomName) {
      socket.leave(socket.roomName);
      const prevRoom = rooms.get(socket.roomName);
      if (prevRoom) {
        prevRoom.delete(socket.id);
        if (prevRoom.size === 0) {
          rooms.delete(socket.roomName);
        } else {
          io.to(socket.roomName).emit('user-left', socket.id);
        }
      }
    }

    // Join new room
    socket.join(roomName);
    socket.roomName = roomName;
    socket.userName = userName;
    
    room.set(socket.id, {
      id: socket.id,
      name: userName,
      joinedAt: Date.now()
    });

    console.log(`User ${userName} (${socket.id}) joined room: ${roomName}`);
    
    // Get list of existing participants
    const participants = Array.from(room.values());
    
    // Notify the user of successful join
    socket.emit('room-joined', {
      roomName,
      participants: participants.filter(p => p.id !== socket.id),
      yourId: socket.id
    });

    // Notify others in the room about new participant
    socket.to(roomName).emit('user-joined', {
      id: socket.id,
      name: userName
    });
  });

  // WebRTC signaling - offer
  socket.on('offer', (data) => {
    socket.to(data.target).emit('offer', {
      offer: data.offer,
      sender: socket.id,
      senderName: socket.userName
    });
  });

  // WebRTC signaling - answer
  socket.on('answer', (data) => {
    socket.to(data.target).emit('answer', {
      answer: data.answer,
      sender: socket.id
    });
  });

  // WebRTC signaling - ICE candidate
  socket.on('ice-candidate', (data) => {
    socket.to(data.target).emit('ice-candidate', {
      candidate: data.candidate,
      sender: socket.id
    });
  });

  // Leave room
  socket.on('leave-room', () => {
    if (socket.roomName) {
      const room = rooms.get(socket.roomName);
      if (room) {
        room.delete(socket.id);
        
        // Notify others
        socket.to(socket.roomName).emit('user-left', socket.id);
        
        // Delete room if empty
        if (room.size === 0) {
          rooms.delete(socket.roomName);
          console.log(`Room ${socket.roomName} deleted (empty)`);
        }
      }
      
      socket.leave(socket.roomName);
      console.log(`User ${socket.userName} (${socket.id}) left room: ${socket.roomName}`);
      socket.roomName = null;
      socket.userName = null;
    }
  });

  // Get room info
  socket.on('get-room-info', (roomName) => {
    if (rooms.has(roomName)) {
      const room = rooms.get(roomName);
      socket.emit('room-info', {
        roomName,
        participantCount: room.size,
        maxParticipants: MAX_PARTICIPANTS,
        participants: Array.from(room.values())
      });
    } else {
      socket.emit('room-not-found', { roomName });
    }
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    
    if (socket.roomName) {
      const room = rooms.get(socket.roomName);
      if (room) {
        room.delete(socket.id);
        
        // Notify others in the room
        socket.to(socket.roomName).emit('user-left', socket.id);
        
        // Delete room if empty
        if (room.size === 0) {
          rooms.delete(socket.roomName);
          console.log(`Room ${socket.roomName} deleted (empty)`);
        }
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});


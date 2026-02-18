require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const http = require('http');
const socketIO = require('socket.io');

const authRoutes = require('./routes/auth');
const bookRoutes = require('./routes/books');
const readingRoutes = require('./routes/reading');
const shopRoutes = require('./routes/shop');
const adminRoutes = require('./routes/admin');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
  }
});

// Optional Redis connection
let redisClient;
try {
  const Redis = require('ioredis');
  redisClient = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD,
    retryStrategy: () => null
  });
  
  redisClient.on('connect', () => console.log('Connected to Redis'));
  redisClient.on('error', (err) => console.log('Redis not available:', err.message));
} catch (error) {
  console.log('Redis not installed, running without Redis');
}

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/readingquest', {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log('Connected to MongoDB'))
.catch(err => console.error('MongoDB connection error:', err));

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Make redis available to routes
app.use((req, res, next) => {
  req.redis = redisClient;
  next();
});

// Routes (without rate limiting initially)
app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/reading', readingRoutes);
app.use('/api/shop', shopRoutes);
app.use('/api/admin', adminRoutes);

// WebSocket for real-time anti-cheat monitoring
io.on('connection', (socket) => {
  console.log('New client connected');
  
  socket.on('join-session', (sessionId) => {
    socket.join(`session-${sessionId}`);
  });
  
  socket.on('reading-activity', async (data) => {
    // Basic validation
    if (data && data.sessionId) {
      io.to(`session-${data.sessionId}`).emit('activity-received', { status: 'ok' });
    }
  });
  
  socket.on('disconnect', () => {
    console.log('Client disconnected');
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
const rateLimit = require('express-rate-limit');

// Try to use Redis, fallback to memory store
let RedisStore;
try {
    RedisStore = require('rate-limit-redis');
} catch (error) {
    console.log('Redis store not available, using memory store');
}

let redisClient;
try {
    const Redis = require('ioredis');
    redisClient = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD,
        retryStrategy: () => null // Don't retry on failure
    });
    
    redisClient.on('error', (err) => {
        console.log('Redis connection failed, using memory store');
        redisClient = null;
    });
} catch (error) {
    console.log('Redis not available, using memory store');
    redisClient = null;
}

// Create store configuration
const getStore = () => {
    if (redisClient && RedisStore) {
        try {
            return new RedisStore({
                client: redisClient,
                prefix: 'rl:'
            });
        } catch (error) {
            console.log('Failed to create Redis store, using memory store');
            return undefined;
        }
    }
    return undefined; // Use memory store
};

// General API rate limiter
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: { error: 'Too many requests from this IP, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
    store: getStore()
});

// Stricter limiter for auth endpoints
const authLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // limit each IP to 5 login attempts per hour
    skipSuccessfulRequests: true,
    message: { error: 'Too many login attempts, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
    store: getStore()
});

// Reading session limiter
const readingLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 60, // 60 requests per minute (1 per second)
    message: { error: 'Reading progress updates too frequent' },
    standardHeaders: true,
    legacyHeaders: false,
    store: getStore()
});

// Shop purchase limiter
const purchaseLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10, // max 10 purchases per hour
    message: { error: 'Too many purchases, please slow down' },
    standardHeaders: true,
    legacyHeaders: false,
    store: getStore()
});

// Book download limiter
const downloadLimiter = rateLimit({
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
    max: 5, // max 5 downloads per day
    message: { error: 'Daily download limit reached' },
    standardHeaders: true,
    legacyHeaders: false,
    store: getStore()
});

module.exports = {
    apiLimiter,
    authLimiter,
    readingLimiter,
    purchaseLimiter,
    downloadLimiter
};
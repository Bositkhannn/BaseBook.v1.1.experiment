const crypto = require('crypto-js');
const jwt = require('jsonwebtoken');

// Encryption configuration
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'your-encryption-key-here';
const IV_LENGTH = 16;

// Encrypt content with AES-256
const encryptContent = (text, userId) => {
    try {
        // Generate a random IV
        const iv = crypto.lib.WordArray.random(IV_LENGTH);
        
        // Create key from user ID and master key
        const key = crypto.SHA256(userId + ENCRYPTION_KEY).toString();
        
        // Encrypt
        const encrypted = crypto.AES.encrypt(text, key, {
            iv: iv,
            mode: crypto.mode.CBC,
            padding: crypto.pad.Pkcs7
        });
        
        // Combine IV and encrypted data
        const result = iv.toString() + ':' + encrypted.toString();
        
        return result;
    } catch (error) {
        console.error('Encryption error:', error);
        throw new Error('Failed to encrypt content');
    }
};

// Decrypt content
const decryptContent = (encryptedText, userId) => {
    try {
        // Split IV and encrypted data
        const [ivString, encryptedData] = encryptedText.split(':');
        
        const iv = crypto.enc.Hex.parse(ivString);
        const key = crypto.SHA256(userId + ENCRYPTION_KEY).toString();
        
        // Decrypt
        const decrypted = crypto.AES.decrypt(encryptedData, key, {
            iv: iv,
            mode: crypto.mode.CBC,
            padding: crypto.pad.Pkcs7
        });
        
        return decrypted.toString(crypto.enc.Utf8);
    } catch (error) {
        console.error('Decryption error:', error);
        throw new Error('Failed to decrypt content');
    }
};

// Generate session token for reading
const generateSessionToken = (userId, bookId, duration = 3600) => {
    try {
        const payload = {
            userId,
            bookId,
            type: 'reading-session',
            exp: Math.floor(Date.now() / 1000) + duration
        };
        
        return jwt.sign(payload, ENCRYPTION_KEY);
    } catch (error) {
        console.error('Token generation error:', error);
        throw new Error('Failed to generate session token');
    }
};

// Verify session token
const verifySessionToken = (token) => {
    try {
        return jwt.verify(token, ENCRYPTION_KEY);
    } catch (error) {
        console.error('Token verification error:', error);
        return null;
    }
};

// Hash user data for watermarking
const hashUserData = (userId, username, email) => {
    const data = `${userId}:${username}:${email}:${Date.now()}`;
    return crypto.SHA256(data).toString();
};

module.exports = {
    encryptContent,
    decryptContent,
    generateSessionToken,
    verifySessionToken,
    hashUserData
};
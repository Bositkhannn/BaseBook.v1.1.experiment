const crypto = require('crypto');
const encryption = require('./encryption');
const watermark = require('./watermark');

class DRMManager {
    constructor() {
        this.licenseTypes = {
            PURCHASE: 'purchase',
            RENTAL: 'rental',
            SUBSCRIPTION: 'subscription',
            PREVIEW: 'preview'
        };
    }

    // Create DRM-protected content package
    async createDRMPackage(content, bookId, userData, licenseType) {
        try {
            // Generate unique content ID
            const contentId = crypto.randomBytes(16).toString('hex');
            
            // Create license
            const license = this.createLicense(bookId, userData, licenseType);
            
            // Apply watermarks
            const watermarks = [
                watermark.generateVisibleWatermark(userData),
                watermark.generateInvisibleWatermark(userData, content),
                watermark.generateForensicWatermark(userData, bookId)
            ];
            
            // Apply watermarks to content
            const watermarkedContent = watermark.applyWatermarks(content, watermarks);
            
            // Encrypt content
            const encryptedContent = encryption.encryptContent(watermarkedContent, userData.userId);
            
            // Create content package
            const drmPackage = {
                contentId,
                bookId,
                encryptedContent,
                license,
                watermarks: watermarks.map(w => ({ type: w.type, metadata: w.metadata })),
                createdAt: new Date().toISOString(),
                expiresAt: license.expiresAt
            };
            
            return drmPackage;
        } catch (error) {
            console.error('DRM package creation error:', error);
            throw new Error('Failed to create DRM package');
        }
    }

    // Create license
    createLicense(bookId, userData, licenseType) {
        const licenseId = crypto.randomBytes(16).toString('hex');
        const now = new Date();
        let expiresAt = null;
        
        switch (licenseType) {
            case this.licenseTypes.RENTAL:
                expiresAt = new Date(now.setDate(now.getDate() + 30)); // 30 days
                break;
            case this.licenseTypes.SUBSCRIPTION:
                expiresAt = new Date(now.setMonth(now.getMonth() + 1)); // 1 month
                break;
            case this.licenseTypes.PREVIEW:
                expiresAt = new Date(now.setHours(now.getHours() + 24)); // 24 hours
                break;
            default:
                expiresAt = null; // Permanent
        }
        
        const license = {
            licenseId,
            bookId,
            userId: userData.userId,
            username: userData.username,
            email: userData.email,
            type: licenseType,
            issuedAt: new Date().toISOString(),
            expiresAt: expiresAt?.toISOString(),
            rights: {
                print: licenseType !== this.licenseTypes.PREVIEW,
                copy: false,
                share: false,
                offline: licenseType !== this.licenseTypes.RENTAL,
                maxDevices: 3
            },
            signature: this.signLicense(bookId, userData.userId, licenseType)
        };
        
        return license;
    }

    // Sign license
    signLicense(bookId, userId, licenseType) {
        const data = `${bookId}:${userId}:${licenseType}:${process.env.DRM_SECRET}`;
        return crypto.createHash('sha256').update(data).digest('hex');
    }

    // Verify license
    verifyLicense(license, userData) {
        try {
            // Check expiration
            if (license.expiresAt) {
                const expiresAt = new Date(license.expiresAt);
                if (expiresAt < new Date()) {
                    return { valid: false, reason: 'License expired' };
                }
            }
            
            // Check user match
            if (license.userId !== userData.userId || 
                license.email !== userData.email) {
                return { valid: false, reason: 'User mismatch' };
            }
            
            // Verify signature
            const expectedSignature = this.signLicense(
                license.bookId,
                license.userId,
                license.type
            );
            
            if (license.signature !== expectedSignature) {
                return { valid: false, reason: 'Invalid license signature' };
            }
            
            return { valid: true, rights: license.rights };
        } catch (error) {
            console.error('License verification error:', error);
            return { valid: false, reason: 'License verification failed' };
        }
    }

    // Decrypt and serve content
    async serveContent(drmPackage, userData) {
        try {
            // Verify license
            const verification = this.verifyLicense(drmPackage.license, userData);
            
            if (!verification.valid) {
                throw new Error(verification.reason);
            }
            
            // Decrypt content
            const decrypted = encryption.decryptContent(
                drmPackage.encryptedContent,
                userData.userId
            );
            
            // Check for watermarks (for forensic tracking)
            const detectedWatermark = watermark.detectWatermark(decrypted);
            
            // Log access for audit
            this.logAccess(drmPackage.bookId, userData.userId, 'access');
            
            return {
                content: decrypted,
                license: drmPackage.license,
                watermarks: detectedWatermark,
                rights: verification.rights
            };
        } catch (error) {
            console.error('Content serving error:', error);
            throw new Error('Failed to serve content: ' + error.message);
        }
    }

    // Generate secure URL for content streaming
    generateSecureUrl(bookId, userData, duration = 3600) {
        const token = encryption.generateSessionToken(
            userData.userId,
            bookId,
            duration
        );
        
        const secureUrl = `/api/books/stream/${bookId}?token=${token}`;
        
        return {
            url: secureUrl,
            expiresIn: duration,
            token
        };
    }

    // Log access for audit trail
    logAccess(bookId, userId, action) {
        const logEntry = {
            timestamp: new Date().toISOString(),
            bookId,
            userId,
            action,
            ipAddress: global.currentIP || 'unknown',
            userAgent: global.currentUserAgent || 'unknown',
            sessionId: crypto.randomBytes(16).toString('hex')
        };
        
        // In production, save to database
        console.log('DRM Access Log:', logEntry);
        
        return logEntry;
    }

    // Check for piracy
    async checkPiracy(bookId, content) {
        // Detect watermarks
        const watermarks = watermark.detectWatermark(content);
        
        if (watermarks) {
            // Log piracy attempt
            this.logAccess(bookId, watermarks.data?.userId || 'unknown', 'piracy_attempt');
            
            return {
                isPirated: true,
                userId: watermarks.data?.userId,
                timestamp: watermarks.data?.timestamp
            };
        }
        
        return { isPirated: false };
    }

    // Revoke license
    revokeLicense(licenseId, userId, reason) {
        // In production, update database
        console.log(`License ${licenseId} revoked for user ${userId}: ${reason}`);
        
        return {
            revoked: true,
            licenseId,
            userId,
            reason,
            timestamp: new Date().toISOString()
        };
    }
}

module.exports = new DRMManager();
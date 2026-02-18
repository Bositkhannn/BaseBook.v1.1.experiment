const crypto = require('crypto');

class WatermarkGenerator {
    constructor() {
        this.watermarkTypes = {
            VISIBLE: 'visible',
            INVISIBLE: 'invisible',
            DIGITAL: 'digital',
            FORENSIC: 'forensic'
        };
    }

    // Generate visible watermark for PDF/text
    generateVisibleWatermark(userData) {
        const timestamp = new Date().toISOString();
        const watermark = {
            text: `ReadingQuest - ${userData.username} (ID: ${userData.userId}) - ${timestamp}`,
            position: 'diagonal',
            opacity: 0.3,
            fontSize: 24,
            color: '#CCCCCC',
            userId: userData.userId,
            sessionId: crypto.randomBytes(16).toString('hex')
        };
        
        // Create a pattern that repeats throughout the document
        const pattern = [];
        for (let i = 0; i < 10; i++) {
            pattern.push({
                text: watermark.text,
                x: 100 + (i * 200),
                y: 100 + (i * 200),
                rotation: -45
            });
        }
        
        return {
            type: this.watermarkTypes.VISIBLE,
            pattern,
            metadata: watermark
        };
    }

    // Generate invisible watermark (steganography)
    generateInvisibleWatermark(userData, content) {
        const watermark = {
            userId: userData.userId,
            username: userData.username,
            email: userData.email,
            timestamp: Date.now(),
            sessionId: crypto.randomBytes(16).toString('hex'),
            checksum: this.calculateChecksum(userData)
        };
        
        // Encode watermark into text using zero-width characters
        const encoded = this.encodeToZeroWidth(JSON.stringify(watermark));
        
        return {
            type: this.watermarkTypes.INVISIBLE,
            encoded,
            metadata: watermark
        };
    }

    // Generate forensic watermark (for tracking leaks)
    generateForensicWatermark(userData, bookId) {
        const forensicData = {
            userId: userData.userId,
            username: userData.username,
            bookId: bookId,
            ipAddress: userData.ipAddress || 'unknown',
            userAgent: userData.userAgent || 'unknown',
            timestamp: Date.now(),
            uniqueId: crypto.randomBytes(32).toString('hex')
        };
        
        // Create a unique pattern based on user data
        const pattern = this.createForensicPattern(forensicData);
        
        return {
            type: this.watermarkTypes.FORENSIC,
            pattern,
            data: forensicData,
            hash: crypto.createHash('sha256').update(JSON.stringify(forensicData)).digest('hex')
        };
    }

    // Apply watermarks to content
    applyWatermarks(content, watermarks) {
        let watermarkedContent = content;
        
        watermarks.forEach(watermark => {
            switch (watermark.type) {
                case this.watermarkTypes.VISIBLE:
                    watermarkedContent = this.applyVisibleWatermark(watermarkedContent, watermark);
                    break;
                case this.watermarkTypes.INVISIBLE:
                    watermarkedContent = this.applyInvisibleWatermark(watermarkedContent, watermark);
                    break;
                case this.watermarkTypes.DIGITAL:
                    watermarkedContent = this.applyDigitalWatermark(watermarkedContent, watermark);
                    break;
            }
        });
        
        return watermarkedContent;
    }

    // Apply visible watermark to text
    applyVisibleWatermark(content, watermark) {
        const lines = content.split('\n');
        const watermarkedLines = [];
        
        lines.forEach((line, index) => {
            watermarkedLines.push(line);
            // Insert watermark every 50 lines
            if (index > 0 && index % 50 === 0) {
                watermark.pattern.forEach(w => {
                    watermarkedLines.push(`\n<!-- WATERMARK: ${w.text} -->\n`);
                });
            }
        });
        
        return watermarkedLines.join('\n');
    }

    // Apply invisible watermark using zero-width characters
    applyInvisibleWatermark(content, watermark) {
        // Zero-width characters for encoding
        const zwc = {
            '0': '\u200B', // zero-width space
            '1': '\u200C', // zero-width non-joiner
            '2': '\u200D', // zero-width joiner
            '3': '\uFEFF'  // zero-width no-break space
        };
        
        // Encode watermark as binary
        let binaryString = '';
        for (let i = 0; i < watermark.encoded.length; i++) {
            binaryString += watermark.encoded.charCodeAt(i).toString(2).padStart(8, '0');
        }
        
        // Insert zero-width characters at the end
        let encoded = '';
        for (let i = 0; i < binaryString.length; i += 2) {
            const bits = binaryString.substr(i, 2);
            encoded += zwc[bits] || zwc['0'];
        }
        
        return content + encoded;
    }

    // Apply digital watermark (for images/PDF)
    applyDigitalWatermark(content, watermark) {
        // For PDFs, we'll add metadata
        if (typeof content === 'object') {
            content.metadata = {
                ...content.metadata,
                watermark: watermark.metadata,
                timestamp: Date.now()
            };
        }
        return content;
    }

    // Encode data to zero-width characters
    encodeToZeroWidth(data) {
        const binary = Buffer.from(data).toString('binary');
        let encoded = '';
        
        for (let i = 0; i < binary.length; i++) {
            const charCode = binary.charCodeAt(i);
            const binaryStr = charCode.toString(2).padStart(8, '0');
            
            for (let j = 0; j < binaryStr.length; j++) {
                if (binaryStr[j] === '1') {
                    encoded += '\u200B'; // zero-width space
                } else {
                    encoded += '\u200C'; // zero-width non-joiner
                }
            }
            encoded += '\u200D'; // separator
        }
        
        return encoded;
    }

    // Decode from zero-width characters
    decodeFromZeroWidth(encoded) {
        const parts = encoded.split('\u200D');
        let binaryStr = '';
        
        parts.forEach(part => {
            for (let i = 0; i < part.length; i++) {
                if (part[i] === '\u200B') binaryStr += '1';
                if (part[i] === '\u200C') binaryStr += '0';
            }
        });
        
        // Convert binary to string
        let result = '';
        for (let i = 0; i < binaryStr.length; i += 8) {
            const byte = binaryStr.substr(i, 8);
            if (byte.length === 8) {
                result += String.fromCharCode(parseInt(byte, 2));
            }
        }
        
        return result;
    }

    // Calculate checksum
    calculateChecksum(data) {
        return crypto
            .createHash('sha256')
            .update(JSON.stringify(data) + process.env.WATERMARK_SECRET)
            .digest('hex');
    }

    // Create forensic pattern
    createForensicPattern(data) {
        const hash = crypto.createHash('sha256')
            .update(JSON.stringify(data))
            .digest('hex');
        
        // Create a pattern of dots/marks
        const pattern = [];
        for (let i = 0; i < 100; i++) {
            if (parseInt(hash[i % hash.length], 16) > 8) {
                pattern.push({
                    position: i,
                    value: 1
                });
            }
        }
        
        return pattern;
    }

    // Detect and extract watermark
    detectWatermark(content) {
        // Check for visible watermark
        const visibleMatch = content.match(/<!-- WATERMARK: (.*?) -->/g);
        if (visibleMatch) {
            return {
                type: this.watermarkTypes.VISIBLE,
                data: visibleMatch
            };
        }
        
        // Check for invisible watermark
        const invisibleMatch = content.match(/[\u200B-\u200D\uFEFF]/g);
        if (invisibleMatch && invisibleMatch.length > 10) {
            try {
                const decoded = this.decodeFromZeroWidth(invisibleMatch.join(''));
                return {
                    type: this.watermarkTypes.INVISIBLE,
                    data: JSON.parse(decoded)
                };
            } catch (e) {
                console.error('Failed to decode invisible watermark:', e);
            }
        }
        
        return null;
    }
}

module.exports = new WatermarkGenerator();
// Reads the pixel dimensions of a JPEG, PNG or WebP straight out of its
// header. Build-time Node code -- it never reaches the browser.
//
// Why this exists: every <img> the build writes carries width and height so
// the browser can reserve the right box before the bytes arrive (no layout
// shift). Hard-coding those numbers is how an attribute drifts away from the
// file it describes -- a 600x450 cover declared 400x400 reserves the wrong
// shape -- so the build measures the file instead of being told.
//
// Throws on a file it cannot parse. Callers turn that into a build problem
// rather than guessing a size.

const fs = require('fs');

function jpeg(buf) {
  let off = 2;                                  // past SOI
  while (off < buf.length) {
    if (buf[off] !== 0xFF) { off++; continue; } // resync on padding
    const marker = buf[off + 1];
    // Start-of-frame markers carry the dimensions. C4 (huffman tables),
    // C8 (JPG extension) and CC (arithmetic coding) look like SOF but are not.
    if (marker >= 0xC0 && marker <= 0xCF &&
        marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
      return { width: buf.readUInt16BE(off + 7), height: buf.readUInt16BE(off + 5) };
    }
    if (marker === 0xD8 || (marker >= 0xD0 && marker <= 0xD9)) { off += 2; continue; }
    off += 2 + buf.readUInt16BE(off + 2);       // skip this segment
  }
  throw new Error('no SOF marker');
}

function png(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function webp(buf) {
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') {
    return {
      width: buf.readUInt16LE(26) & 0x3FFF,
      height: buf.readUInt16LE(28) & 0x3FFF
    };
  }
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return {
      width: (bits & 0x3FFF) + 1,
      height: ((bits >> 14) & 0x3FFF) + 1
    };
  }
  if (chunk === 'VP8X') {
    return {
      width: buf.readUIntLE(24, 3) + 1,
      height: buf.readUIntLE(27, 3) + 1
    };
  }
  throw new Error('unknown WebP chunk "' + chunk + '"');
}

function imageSize(file) {
  const buf = fs.readFileSync(file);
  if (buf.length > 24 && buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP') {
    return webp(buf);
  }
  if (buf.length > 24 && buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') {
    return png(buf);
  }
  if (buf.length > 4 && buf[0] === 0xFF && buf[1] === 0xD8) {
    return jpeg(buf);
  }
  throw new Error('not a JPEG, PNG or WebP: ' + file);
}

module.exports = { imageSize: imageSize };

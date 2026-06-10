// Syncro-Twin Backend: Node.js + Serial + WebSocket
const express = require('express');
const http = require('http');

const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// === CONFIGURE SERIAL PORT ===


const { SerialPort } = require('serialport');
const SERIAL_BAUD = 115200;
let serial;
let SERIAL_PORT = process.env.SERIAL_PORT || 'COM3';

let serialBuffer = '';

async function setupSerial() {
  try {
    if (!process.env.SERIAL_PORT) {
      const ports = await SerialPort.list();
      if (ports.length === 0) {
        console.error('No serial ports found. Please connect your device.');
        return;
      }
      console.log('Available serial ports:', ports.map(p => `${p.path} (${p.friendlyName || p.manufacturer || 'unknown'})`).join(', '));
      // Try to find the Arduino-style port by vendor/product or friendly name
      const arduinoPort = ports.find(p => {
        const name = `${p.friendlyName || ''} ${p.manufacturer || ''}`.toLowerCase();
        return /(arduino|ch340|usb-serial|usb serial|cp210x|ttyusb|ftdi)/.test(name)
          || (p.vendorId && p.productId && p.vendorId.toLowerCase() === '1a86' && p.productId.toLowerCase() === '7523')
          || (p.vendorId && p.productId && p.vendorId.toLowerCase() === '10c4' && p.productId.toLowerCase() === 'ea60');
      });
      SERIAL_PORT = arduinoPort ? arduinoPort.path : ports[0].path;
      console.log('Auto-detected serial port:', SERIAL_PORT);
    }
    serial = new SerialPort({ path: SERIAL_PORT, baudRate: SERIAL_BAUD });
    serial.on('open', () => console.log('Serial port open:', SERIAL_PORT));
    serial.on('error', (err) => console.error('Serial port error:', err.message));
    serial.on('close', () => console.warn('Serial port closed.'));
    serial.on('data', serialDataHandler);
  } catch (err) {
    console.error('Failed to open serial port:', err.message);
  }
}

function serialDataHandler(data) {
  serialBuffer += data.toString();
  const lines = serialBuffer.split(/\r?\n/);
  serialBuffer = lines.pop();
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    console.log('Serial line:', line);
    if (line.startsWith('Temperature:')) {
      const temp = parseFloat(line.split(':')[1]);
      if (!Number.isNaN(temp)) {
        latestStatus.temperature = temp;
      }
    } else if (line.startsWith('LED:')) {
      const led = line.split(':')[1].trim();
      latestStatus.led = led;
    } else if (line.startsWith('FAN:')) {
      const fanState = line.split(':')[1].trim().toUpperCase();
      const fanIsOn = fanState === 'ON';
      if (fanIsOn && !fanOnSince) fanOnSince = Date.now();
      if (!fanIsOn && fanOnSince) {
        energySavedMs += Date.now() - fanOnSince;
        fanOnSince = null;
      }
      latestStatus.fanOn = fanIsOn;
    } else if (line.startsWith('MODE:')) {
      latestStatus.mode = line.split(':')[1].trim();
    } else if (line.startsWith('FIRE:')) {
      const fireState = line.split(':')[1].trim().toUpperCase();
      latestStatus.fireAlarm = fireState === 'DETECTED';
      if (latestStatus.fireAlarm) {
        console.log('🔥 FIRE ALARM - Broadcasting to all clients!');
      } else {
        console.log('✅ Fire alarm cleared');
      }
      broadcastStatus();
      continue;
    } else if (line.startsWith('USER:')) {
      latestStatus.userName = line.split(':')[1].trim();
      broadcastStatus();
      continue;
    } else if (line.startsWith('SOUND:DETECTED')) {
      console.log('🔊 SOUND DETECTED - Broadcasting to all clients!');
      latestStatus.soundDetected = true;
      broadcastStatus();
      // Reset flag after 2 seconds
      setTimeout(() => {
        console.log('Resetting sound detection flag');
        latestStatus.soundDetected = false;
        broadcastStatus();
      }, 2000);
      continue; // Skip the broadcastStatus at the end for sound events
    } else if (line.startsWith('DEBUG:')) {
      console.log('Arduino DEBUG:', line);
    }
    latestStatus.energySaved = Math.round(energySavedMs / 1000); // seconds
    broadcastStatus();
  }
}

setupSerial();

// === STATE ===
let latestStatus = { temperature: null, led: 'off', mode: 'auto', energySaved: 0, soundDetected: false, fireAlarm: false, fanOn: false, userName: 'Guest' };
let fanOnSince = null;
let energySavedMs = 0;


// SERIAL HANDLING is now in serialDataHandler and setupSerial

// === WEBSOCKET HANDLING ===
function broadcastStatus() {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(latestStatus));
    }
  });
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify(latestStatus));
  ws.on('message', (msg) => {
    // Expect: { type: 'set', led: 'red'|'blue'|'off', mode: 'auto'|'manual' }
    try {
      const cmd = JSON.parse(msg);
      if (cmd.type === 'set') {
        if (!serial || !serial.writable) {
          console.warn('Serial port is not available; command ignored:', cmd);
          return;
        }
        if (cmd.led) serial.write(`LED:${cmd.led}\n`);
        if (cmd.mode) serial.write(`MODE:${cmd.mode}\n`);
        if (cmd.user) {
          serial.write(`USER:${cmd.user}\n`);
          latestStatus.userName = cmd.user;
        }
      }
    } catch (e) {
      console.error('Failed to parse WS command:', e.message);
    }
  });
});

// === STATIC FRONTEND ===
app.use(express.static(path.join(__dirname, '../frontend')));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Syncro-Twin backend running on http://localhost:${PORT}`);
});

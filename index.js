const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const express = require('express');
const qrcode = require('qrcode-terminal'); // QR Code පෙන්වීමට
const app = express();
const port = 3000;

let sock;

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    
    sock = makeWASocket({
        auth: state,
        printQRInTerminal: false, // මෙය false කර අපි අතින් QR එක හදමු
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        // QR Code එක ලැබුණු විට එය Terminal එකේ පෙන්වීම
        if (qr) {
            console.log('Scan this QR code:');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error)?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Connection closed. Reconnecting...', shouldReconnect);
            if (shouldReconnect) {
                connectToWhatsApp();
            }
        } else if (connection === 'open') {
            console.log('✅ WhatsApp Connection Opened Successfully!');
        }
    });
}

// --- API Endpoint for Python ---
app.get('/send-otp', async (req, res) => {
    const number = req.query.number;
    const message = req.query.message;

    if (!sock) {
        return res.status(500).send("Bot not connected yet!");
    }

    try {
        // නම්බරය format කිරීම (9476... -> 9476...@s.whatsapp.net)
        const jid = number + "@s.whatsapp.net";
        
        await sock.sendMessage(jid, { text: `Your Shop System Admin OTP is: *${message}*` });
        console.log(`OTP sent to ${number}`);
        res.send("OTP Sent Successfully");
    } catch (error) {
        console.error("Error sending OTP:", error);
        res.status(500).send("Failed to send OTP");
    }
});

// '0.0.0.0' එකතු කරන්න
app.listen(port, '0.0.0.0', () => {
    console.log(`Bot API listening at http://0.0.0.0:${port}`);
});

connectToWhatsApp();

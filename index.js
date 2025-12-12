const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const express = require('express'); // Express ගෙන්වා ගැනීම
const app = express();
const port = 3000; // Python සම්බන්ධ වන Port එක

let sock; // Socket එක ගෝලීයව තබා ගනී

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    
    sock = makeWASocket({
        auth: state,
        printQRInTerminal: true
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error)?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('connection closed due to ', lastDisconnect.error, ', reconnecting ', shouldReconnect);
            if (shouldReconnect) {
                connectToWhatsApp();
            }
        } else if (connection === 'open') {
            console.log('opened connection');
        }
    });
}

// --- API කොටස (Python වලින් එන Request භාර ගැනීමට) ---
app.get('/send-otp', async (req, res) => {
    const number = req.query.number; // Python වලින් එවන නම්බරය
    const message = req.query.message; // Python වලින් එවන OTP එක

    if (!sock) {
        return res.status(500).send("Bot not connected yet!");
    }

    try {
        // නම්බරය format කිරීම (Baileys සඳහා '9476...@s.whatsapp.net' ආකෘතියට)
        const jid = number + "@s.whatsapp.net";
        
        await sock.sendMessage(jid, { text: `Your Shop System Admin OTP is: *${message}*` });
        console.log(`OTP sent to ${number}`);
        res.send("OTP Sent Successfully");
    } catch (error) {
        console.error("Error sending OTP:", error);
        res.status(500).send("Failed to send OTP");
    }
});

// Server එක පණගැන්වීම
app.listen(port, () => {
    console.log(`Bot API listening at http://localhost:${port}`);
});

// බොට් එක Start කිරීම
connectToWhatsApp();

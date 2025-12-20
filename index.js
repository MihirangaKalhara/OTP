const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const express = require('express');
const qrcode = require('qrcode-terminal');
const axios = require('axios'); 
const pino = require('pino');
const app = express();
const port = 3000;

// --- GITHUB CONFIGURATION ---
// වැදගත්: මෙතනට ඔබේ අලුත් Token එක දමන්න
const GITHUB_TOKEN = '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'; 
const OWNER = 'MihirangaKalhara'; 
const REPO = 'wijaya-pos'; 

let sock;

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        logger: pino({ level: 'silent' }),
        browser: ["OTP", "Safari", "20.0.04"],
        connectTimeoutMs: 60000,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('\nSCAN THIS QR CODE:\n');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error)?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Connection closed. Reconnecting...');
            if (shouldReconnect) {
                setTimeout(connectToWhatsApp, 3000);
            }
        } else if (connection === 'open') {
            console.log('✅ WhatsApp Connected Successfully!');
        }
    });
}

// --- API: OTP & Alerts ---
app.get('/send-otp', async (req, res) => {
    const number = req.query.number; 
    const message = req.query.message;
    
    if (!sock) return res.status(500).send("Bot not connected");
    
    try { 
        await sock.sendMessage(number + "@s.whatsapp.net", { text: `🔐 OTP: *${message}*` }); 
        res.send("Sent"); 
    } catch (e) { 
        console.error(e);
        res.status(500).send("Error"); 
    }
});

app.get('/send-alert', async (req, res) => {
    const number = req.query.number; 
    const message = req.query.message;
    
    if (!sock) return res.status(500).send("Bot not connected");
    
    try { 
        await sock.sendMessage(number + "@s.whatsapp.net", { text: message }); 
        res.send("Sent"); 
    } catch (e) { 
        console.error(e);
        res.status(500).send("Error"); 
    }
});

// --- API: UPDATE CHECK (Version එක එවීම) ---
app.get('/update/check', async (req, res) => {
    try {
        const url = `https://api.github.com/repos/${OWNER}/${REPO}/releases/latest`;
        const response = await axios.get(url, {
            headers: { 'Authorization': `token ${GITHUB_TOKEN}`, 'Accept': 'application/vnd.github.v3+json' }
        });
        // Tag name එකෙන් 'v' අකුර අයින් කර යවයි (උදා: v1.8 -> 1.8)
        const latestVersion = response.data.tag_name.replace('v', '');
        res.send(latestVersion);
    } catch (error) {
        console.error("GitHub Check Error:", error.message);
        res.status(500).send("Error checking update");
    }
});

// --- API: DOWNLOAD UPDATE (File එක Proxy කිරීම) ---
app.get('/update/download', async (req, res) => {
    try {
        // 1. Release විස්තර ලබා ගැනීම
        const releaseUrl = `https://api.github.com/repos/${OWNER}/${REPO}/releases/latest`;
        const releaseInfo = await axios.get(releaseUrl, {
            headers: { 'Authorization': `token ${GITHUB_TOKEN}` }
        });

        // 2. 'new_update.exe' නමින් ඇති Asset එක සොයා ගැනීම
        const asset = releaseInfo.data.assets.find(a => a.name === 'new_update.exe');
        
        if (!asset) return res.status(404).send("EXE not found in release");

        // 3. GitHub වෙතින් File එක Download කර කෙලින්ම Client ට යැවීම (Stream)
        const downloadUrl = asset.url; 
        const fileResponse = await axios({
            method: 'get',
            url: downloadUrl,
            responseType: 'stream',
            headers: {
                'Authorization': `token ${GITHUB_TOKEN}`,
                'Accept': 'application/octet-stream' 
            }
        });

        res.setHeader('Content-Disposition', 'attachment; filename="new_update.exe"');
        fileResponse.data.pipe(res);

    } catch (error) {
        console.error("Download Error:", error.message);
        res.status(500).send("Download Failed");
    }
});

app.listen(port, () => {
    console.log(`Server running at http://158.101.4.153:${port}`);
});

connectToWhatsApp();

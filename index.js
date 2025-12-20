const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const express = require('express');
const qrcode = require('qrcode-terminal');
const axios = require('axios'); 
const app = express();
const port = 3000;

// --- GITHUB CONFIGURATION ---
const GITHUB_TOKEN = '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'; 
const OWNER = 'MihirangaKalhara'; 
const REPO = 'wijaya-pos'; 

let sock;

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    sock = makeWASocket({ auth: state, printQRInTerminal: false });
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) qrcode.generate(qr, { small: true });
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error)?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) connectToWhatsApp();
        } else if (connection === 'open') console.log('✅ WhatsApp Connected!');
    });
}

app.get('/send-otp', async (req, res) => {
    const number = req.query.number; const message = req.query.message;
    if (!sock) return res.status(500).send("Bot not connected");
    try { await sock.sendMessage(number + "@s.whatsapp.net", { text: `🔐 OTP: *${message}*` }); res.send("Sent"); } 
    catch (e) { res.status(500).send("Error"); }
});

app.get('/send-alert', async (req, res) => {
    const number = req.query.number; const message = req.query.message;
    if (!sock) return res.status(500).send("Bot not connected");
    try { await sock.sendMessage(number + "@s.whatsapp.net", { text: message }); res.send("Sent"); } 
    catch (e) { res.status(500).send("Error"); }
});

app.get('/update/check', async (req, res) => {
    try {
        const url = `https://api.github.com/repos/${OWNER}/${REPO}/releases/latest`;
        const response = await axios.get(url, {
            headers: { 'Authorization': `token ${GITHUB_TOKEN}`, 'Accept': 'application/vnd.github.v3+json' }
        });
        const latestVersion = response.data.tag_name.replace('v', '');
        res.send(latestVersion);
    } catch (error) {
        console.error("GitHub Check Error:", error.message);
        res.status(500).send("Error checking update");
    }
});
app.get('/update/download', async (req, res) => {
    try {
        const releaseUrl = `https://api.github.com/repos/${OWNER}/${REPO}/releases/latest`;
        const releaseInfo = await axios.get(releaseUrl, {
            headers: { 'Authorization': `token ${GITHUB_TOKEN}` }
        });
        const asset = releaseInfo.data.assets.find(a => a.name === 'new_update.exe');
        
        if (!asset) return res.status(404).send("EXE not found in release");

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

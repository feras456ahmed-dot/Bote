//### دوال الإرسال ###
let sock, adminGroupId, requestsGroupId;

function setSock(s) { sock = s; }
function setAdminGroup(id) { adminGroupId = id; }
function setRequestsGroup(id) { requestsGroupId = id; }

async function sendToAdminGroup(text, imageBuffer = null) {
    if (adminGroupId && sock) {
        try { if (imageBuffer) await sock.sendMessage(adminGroupId, { image: imageBuffer, caption: text }); else await sock.sendMessage(adminGroupId, { text: text }); } catch(e) {}
    }
}
async function sendToRequestsGroup(text, imageBuffer = null) {
    if (requestsGroupId && sock) {
        try { if (imageBuffer) await sock.sendMessage(requestsGroupId, { image: imageBuffer, caption: text }); else await sock.sendMessage(requestsGroupId, { text: text }); } catch(e) {}
    }
}
async function notifyUser(jid, text) { if (sock) { try { await sock.sendMessage(jid, { text: text }); } catch(e) {} } }
async function sendCard(jid, userData, senderId, sock, calculatePower, getUserRankNumber, fs, path) {
    let power = calculatePower(getUserRankNumber(userData.rank), userData.balance);
    let caption = `╭━⊱ **B A R C O D E** ⊰━╮\n┃ 👤 **اللقب:** ${userData.lname}\n┃ 👑 **الرتبة:** ${userData.rank}\n┃ 🛡️ **النقابة:** ${userData.guild}\n┃ 💰 **الرصيد:** ${userData.balance}\n┃ 💪 **القوة:** ${power}/100\n┃ 🗝️ **المعرف:** ${senderId.split('@')[0]}\n┃ 🏦 **الحساب:** ${userData.accountNumber || senderId.split('@')[0]}\n╰━━━━━━━━━━━━╯`;
    if (userData.profileImage && fs.existsSync(userData.profileImage)) {
        try { const imageBuffer = fs.readFileSync(userData.profileImage); await sock.sendMessage(jid, { image: imageBuffer, caption: caption }); } catch(e) { await sock.sendMessage(jid, { text: caption }); }
    } else { await sock.sendMessage(jid, { text: caption }); }
}
module.exports = { setSock, setAdminGroup, setRequestsGroup, sendToAdminGroup, sendToRequestsGroup, notifyUser, sendCard };

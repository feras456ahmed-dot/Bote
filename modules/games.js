//### نظام الفعاليات ###
const { loadData, saveData } = require('./database.js');

async function processGame(msg, jid, senderId, text, sock, sendToAdminGroup) {
    let data = loadData();
    
    if (text === '#حجر') {
        let mentionedJids = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        if (mentionedJids.length < 2) { await sock.sendMessage(jid, { text: "⚠️ استخدم: #حجر @منشن1 @منشن2" }); return true; }
        let p1 = mentionedJids[0], p2 = mentionedJids[1];
        await sock.sendMessage(p1, { text: "🎮 اختر:\n1️⃣ حجر\n2️⃣ ورقة\n3️⃣ مقص" });
        await sock.sendMessage(p2, { text: "🎮 اختر:\n1️⃣ حجر\n2️⃣ ورقة\n3️⃣ مقص" });
        data.pendingGame = { p1, p2, step: "awaiting_p1" }; saveData(data);
        await sock.sendMessage(jid, { text: "🎲 تم إرسال الطلب للاعبين" });
        return true;
    }
    if (data.pendingGame) {
        let game = data.pendingGame;
        if (senderId === game.p1 && !game.p1Choice) {
            game.p1Choice = text; game.step = "awaiting_p2"; saveData(data);
            await sock.sendMessage(game.p2, { text: "🎮 دورك الآن!" });
            return true;
        }
        if (senderId === game.p2 && !game.p2Choice && game.p1Choice) {
            game.p2Choice = text;
            let choices = { "1": "حجر", "2": "ورقة", "3": "مقص" };
            let p1c = choices[game.p1Choice] || game.p1Choice;
            let p2c = choices[game.p2Choice] || game.p2Choice;
            let winner = p1c === p2c ? "🤝 تعادل" : ((p1c === "حجر" && p2c === "مقص") || (p1c === "مقص" && p2c === "ورقة") || (p1c === "ورقة" && p2c === "حجر")) ? "🏆 اللاعب الأول" : "🏆 اللاعب الثاني";
            await sock.sendMessage(jid, { text: "🎮 *النتيجة*\n" + p1c + " vs " + p2c + "\n✨ " + winner + " ✨" });
            delete data.pendingGame; saveData(data);
            return true;
        }
    }
    return false;
}
module.exports = { processGame };

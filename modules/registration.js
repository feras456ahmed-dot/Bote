//### نظام التسجيل ###
const { loadData, saveData } = require('./database.js');
const { getUserRankNumber, RANKS } = require('./helpers.js');
const GUILDS = ["ريتز", "ريجين", "ريجين/ريتز"];
const VIP_RANK_LIMIT = 11;
const SECRET_CODE = "967784493479";

async function processRegistration(msg, jid, senderId, text, isImage, sock, downloadMediaMessage, fs, path, sendToAdminGroup, sendCard) {
    let data = loadData();
    let reg = data.pendingRegistrations[senderId];
    if (!reg) return false;
    if (reg.step === "awaiting_lname") {
        reg.lname = text; reg.step = "awaiting_rank"; saveData(data);
        let rankList = "📜 **قائمة الرتب المتاحة (اختر الرقم):**\n";
        RANKS.forEach((rank, idx) => { rankList += `*${idx+1}* - ${rank}\n`; });
        await sock.sendMessage(jid, { text: rankList });
        return true;
    }
    else if (reg.step === "awaiting_rank") {
        let rankNum = parseInt(text);
        if (isNaN(rankNum) || rankNum < 1 || rankNum > 21) { await sock.sendMessage(jid, { text: "❌ رقم غير صالح" }); return true; }
        if (rankNum <= VIP_RANK_LIMIT) { reg.tempRank = rankNum; reg.step = "awaiting_code"; saveData(data); await sock.sendMessage(jid, { text: "🔐 هذه الرتبة تتطلب رمز دخول. أرسل الرمز:" }); }
        else { reg.rank = RANKS[rankNum - 1]; reg.step = "awaiting_guild"; saveData(data); await sock.sendMessage(jid, { text: "🛡️ **اختر رقم نقابتك:**\n1 - ريتز\n2 - ريجين\n3 - ريجين/ريتز" }); }
        return true;
    }
    else if (reg.step === "awaiting_code") {
        if (text !== SECRET_CODE) { await sock.sendMessage(jid, { text: "❌ رمز خاطئ! سيتم تسجيلك كـ 'عضو'" }); reg.rank = "عضو"; }
        else { reg.rank = RANKS[reg.tempRank - 1]; await sock.sendMessage(jid, { text: "✅ رمز صحيح!" }); }
        delete reg.tempRank; reg.step = "awaiting_guild"; saveData(data);
        await sock.sendMessage(jid, { text: "🛡️ **اختر رقم نقابتك:**\n1 - ريتز\n2 - ريجين\n3 - ريجين/ريتز" });
        return true;
    }
    else if (reg.step === "awaiting_guild") {
        let guildNum = parseInt(text);
        if (isNaN(guildNum) || guildNum < 1 || guildNum > 3) { await sock.sendMessage(jid, { text: "❌ رقم غير صالح" }); return true; }
        let selectedGuild = GUILDS[guildNum - 1];
        if (guildNum === 3 && getUserRankNumber(reg.rank) > 3) { await sock.sendMessage(jid, { text: "❌ النقابة 3 متاحة فقط لمستشار إمبراطور وفوق" }); return true; }
        reg.guild = selectedGuild; reg.step = "awaiting_image"; saveData(data);
        await sock.sendMessage(jid, { text: "📸 **أرسل صورة بروفايلك الآن:**" });
        return true;
    }
    else if (reg.step === "awaiting_image" && isImage) {
        try {
            const buffer = await downloadMediaMessage(msg, 'buffer', {}, {});
            const imagePath = path.join(__dirname, '..', `temp_${senderId.replace(/[^0-9]/g, '')}.jpg`);
            fs.writeFileSync(imagePath, buffer);
            let userData = { lname: reg.lname, rank: reg.rank, guild: reg.guild, balance: 5000, profileImage: imagePath, accountNumber: senderId.split('@')[0] };
            data.users[senderId] = userData;
            delete data.pendingRegistrations[senderId];
            saveData(data);
            await sendCard(jid, userData, senderId);
            await sock.sendMessage(jid, { text: "✅ تم تسجيلك بنجاح!" });
            await sendToAdminGroup(`🆕 عضو جديد:\nاللقب: ${reg.lname}\nالرتبة: ${reg.rank}\nالنقابة: ${reg.guild}`);
        } catch(e) { await sock.sendMessage(jid, { text: "❌ فشل تحميل الصورة" }); }
        return true;
    }
    return false;
}
module.exports = { processRegistration };

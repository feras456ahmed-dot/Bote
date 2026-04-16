//### نظام المشرفين ###
const { loadData, saveData } = require('./database.js');
const { RANKS } = require('./helpers.js');

async function processAdminAction(msg, jid, senderId, text, sock, sendCard, notifyUser, sendToRequestsGroup) {
    let data = loadData();
    
    if (text === '.اعضاء') {
        if (!data.users[senderId] || !(require('./helpers.js').isAdmin(data.users[senderId].rank))) return await sock.sendMessage(jid, { text: "❌ هذا الأمر للمشرفين فقط" });
        let usersList = Object.entries(data.users).map(([id, u], idx) => `${idx+1}. ${u.lname} (${u.rank})`).join('\n');
        await sock.sendMessage(jid, { text: `👥 **قائمة المسجلين**\n━━━━━━━━━━━━━━\n${usersList}\n━━━━━━━━━━━━━━\nأرسل رقم العضو للتحكم:` });
        data.pendingAdminAction = { adminId: senderId, step: "awaiting_member_number", membersList: Object.keys(data.users) }; saveData(data);
        return true;
    }
    if (data.pendingAdminAction && data.pendingAdminAction.adminId === senderId && data.pendingAdminAction.step === "awaiting_member_number") {
        let memberNum = parseInt(text) - 1;
        let members = data.pendingAdminAction.membersList;
        if (isNaN(memberNum) || memberNum < 0 || memberNum >= members.length) { await sock.sendMessage(jid, { text: "❌ رقم غير صالح" }); delete data.pendingAdminAction; saveData(data); return true; }
        let targetId = members[memberNum];
        let targetData = data.users[targetId];
        await sendCard(jid, targetData, targetId);
        await sock.sendMessage(jid, { text: `📋 **خيارات العضو ${targetData.lname}**\n1- خصم/إيداع\n2- ترقية/إعفاء` });
        data.pendingAdminAction = { adminId: senderId, step: "awaiting_action", targetId: targetId, targetData: targetData, membersList: members }; saveData(data);
        return true;
    }
    if (data.pendingAdminAction && data.pendingAdminAction.adminId === senderId && data.pendingAdminAction.step === "awaiting_action") {
        if (text === '1') {
            data.pendingAdminAction.step = "awaiting_balance_action"; saveData(data);
            await sock.sendMessage(jid, { text: "💰 أرسل: .ايداع 1000 أو .خصم 1000" });
            return true;
        } else if (text === '2') {
            let rankList = "📜 **اختر الرتبة الجديدة:**\n";
            RANKS.forEach((rank, idx) => { rankList += `${idx+1}. ${rank}\n`; });
            await sock.sendMessage(jid, { text: rankList });
            data.pendingAdminAction.step = "awaiting_new_rank"; saveData(data);
            return true;
        } else { await sock.sendMessage(jid, { text: "❌ أرسل 1 أو 2" }); return true; }
    }
    if (data.pendingAdminAction && data.pendingAdminAction.adminId === senderId && data.pendingAdminAction.step === "awaiting_balance_action") {
        if (text.startsWith('.ايداع') || text.startsWith('.خصم')) {
            let parts = text.split(' ');
            let actionType = parts[0];
            let amount = parseInt(parts[1]);
            if (isNaN(amount) || amount <= 0) { await sock.sendMessage(jid, { text: "❌ مبلغ غير صالح" }); return true; }
            let targetId = data.pendingAdminAction.targetId;
            let targetData = data.users[targetId];
            let adminData = data.users[senderId];
            if (actionType === '.ايداع') {
                targetData.balance += amount;
                await notifyUser(targetId, "💵 تم إيداع " + amount + " من قبل المشرف " + adminData.lname);
                await sock.sendMessage(jid, { text: "✅ تم إضافة " + amount + " إلى " + targetData.lname });
            } else {
                if (targetData.balance >= amount) {
                    targetData.balance -= amount;
                    await notifyUser(targetId, "💸 تم خصم " + amount + " من قبل المشرف " + adminData.lname);
                    await sock.sendMessage(jid, { text: "✅ تم خصم " + amount + " من " + targetData.lname });
                } else { await sock.sendMessage(jid, { text: "❌ رصيد غير كافٍ" }); }
            }
            saveData(data);
            delete data.pendingAdminAction; saveData(data);
        }
        return true;
    }
    if (data.pendingAdminAction && data.pendingAdminAction.adminId === senderId && data.pendingAdminAction.step === "awaiting_new_rank") {
        let newRankNum = parseInt(text);
        if (isNaN(newRankNum) || newRankNum < 1 || newRankNum > 21) { await sock.sendMessage(jid, { text: "❌ رقم رتبة غير صالح" }); return true; }
        let targetId = data.pendingAdminAction.targetId;
        let targetData = data.users[targetId];
        let adminData = data.users[senderId];
        let oldRank = targetData.rank;
        let newRank = RANKS[newRankNum - 1];
        targetData.rank = newRank;
        await notifyUser(targetId, "🔼 تم تغيير رتبتك من " + oldRank + " إلى " + newRank + " بواسطة " + adminData.lname);
        await sock.sendMessage(jid, { text: "✅ تم تغيير رتبة " + targetData.lname + " إلى " + newRank });
        saveData(data);
        delete data.pendingAdminAction; saveData(data);
        return true;
    }
    return false;
}
module.exports = { processAdminAction };

//### نظام التحويل ###
const { loadData, saveData } = require('./database.js');

async function processTransfer(msg, jid, senderId, text, sock, notifyUser, sendToRequestsGroup) {
    let data = loadData();
    let transfer = data.pendingTransfers[senderId];
    if (!transfer) return false;
    
    if (transfer.step === "awaiting_member_selection") {
        let memberNum = parseInt(text) - 1;
        let members = Object.keys(data.users);
        if (isNaN(memberNum) || memberNum < 0 || memberNum >= members.length) {
            await sock.sendMessage(jid, { text: "❌ رقم غير صالح" });
            delete data.pendingTransfers[senderId];
            saveData(data);
            return true;
        }
        transfer.targetId = members[memberNum];
        transfer.targetLname = data.users[transfer.targetId].lname;
        transfer.step = "awaiting_amount";
        saveData(data);
        await sock.sendMessage(jid, { text: "💰 أرسل المبلغ المراد تحويله:" });
        return true;
    }
    else if (transfer.step === "awaiting_amount") {
        let amount = parseInt(text);
        if (isNaN(amount) || amount <= 0) {
            await sock.sendMessage(jid, { text: "❌ مبلغ غير صالح" });
            return true;
        }
        let senderData = data.users[senderId];
        if (senderData.balance < amount) {
            await sock.sendMessage(jid, { text: "❌ رصيدك غير كافٍ" });
            delete data.pendingTransfers[senderId];
            saveData(data);
            return true;
        }
        transfer.amount = amount;
        transfer.from = senderId;
        transfer.step = "awaiting_confirm";
        data.pendingTransfers[transfer.targetId] = transfer;
        saveData(data);
        await sock.sendMessage(jid, { text: `✅ طلب تحويل ${amount} إلى ${transfer.targetLname} تم إرساله. بانتظار تأكيد المستلم بأمر .استلام` });
        await notifyUser(transfer.targetId, `📩 لديك طلب تحويل بقيمة ${amount} من ${senderData.lname}\nاكتب .استلام للموافقة`);
        return true;
    }
    return false;
}
module.exports = { processTransfer };

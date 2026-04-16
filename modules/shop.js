//### نظام المتجر ###
const { loadData, saveData } = require('./database.js');
const STORE_ITEMS = [
    { name: "تغيير لقب", price: 10000 },
    { name: "تبديل لقب شخص في الوصف", price: 15000 },
    { name: "إضافة اسم بجانب اسم القروب", price: 20000 },
    { name: "تغيير ايموجي شخص في الوصف", price: 10000 },
    { name: "تغيير شعار القروب", price: 300000 },
    { name: "تغيير صورة القروب", price: 50000 },
    { name: "تثبيت رسالة", price: 25000 },
    { name: "إلغاء تثبيت", price: 15000 },
    { name: "رفع انذار عن عضو", price: 5000 },
    { name: "رفع إنذارات متعددة", price: 10000 },
    { name: "رفع طرد مؤقت عن عضو", price: 20000 },
    { name: "زيارة نقابة", price: 50000 }
];

async function processShop(msg, jid, senderId, text, sock, sendToRequestsGroup) {
    let data = loadData();
    let shop = data.pendingShop[senderId];
    if (!shop) return false;
    if (shop.step === "awaiting_item") {
        let itemNum = parseInt(text);
        if (isNaN(itemNum) || itemNum < 1 || itemNum > STORE_ITEMS.length) { await sock.sendMessage(jid, { text: "❌ رقم سلعة غير صالح" }); return true; }
        let item = STORE_ITEMS[itemNum - 1];
        let userData = data.users[senderId];
        if (userData.balance < item.price) { await sock.sendMessage(jid, { text: `❌ رصيدك غير كافٍ. تحتاج ${item.price}` }); delete data.pendingShop[senderId]; saveData(data); return true; }
        shop.item = item; shop.step = "awaiting_details"; saveData(data);
        await sock.sendMessage(jid, { text: `📝 سلعة: ${item.name}\nالسعر: ${item.price}\nأرسل التفاصيل المطلوبة:` });
        return true;
    }
    else if (shop.step === "awaiting_details") {
        let userData = data.users[senderId];
        let requestText = `🛍️ **استمارة شراء جديدة**\n━━━━━━━━━━━━━━\n👤 المشتري: ${userData.lname}\n🆔 المعرف: ${senderId.split('@')[0]}\n📦 السلعة: ${shop.item.name}\n💰 السعر: ${shop.item.price}\n📝 التفاصيل: ${text}\n━━━━━━━━━━━━━━`;
        await sendToRequestsGroup(requestText);
        await sock.sendMessage(jid, { text: "✅ تم إرسال طلبك لقروب الاستمارات" });
        delete data.pendingShop[senderId]; saveData(data);
        return true;
    }
    return false;
}
module.exports = { processShop, STORE_ITEMS };

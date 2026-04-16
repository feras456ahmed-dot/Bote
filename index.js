//### الملف الرئيسي ###
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadMediaMessage, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const Pino = require('pino');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const { loadData, saveData } = require('./modules/database.js');
const { calculatePower, getUserRankNumber, isAdmin, RANKS } = require('./modules/helpers.js');
const { setSock, setAdminGroup, setRequestsGroup, sendToAdminGroup, sendToRequestsGroup, notifyUser, sendCard } = require('./modules/send.js');
const { processRegistration } = require('./modules/registration.js');
const { processTransfer } = require('./modules/transfer.js');
const { processShop, STORE_ITEMS } = require('./modules/shop.js');
const { processAdminAction } = require('./modules/admin.js');
const { processGame } = require('./modules/games.js');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const question = (text) => new Promise((resolve) => rl.question(text, resolve));

let sock;
const GUILDS = ["ريتز", "ريجين", "ريجين/ريتز"];
const VIP_RANK_LIMIT = 11;
const SECRET_CODE = "967784493479";

async function handleMessage(msg, jid, senderId, text, isImage) {
    let data = loadData();
    
    if (await processRegistration(msg, jid, senderId, text, isImage, sock, downloadMediaMessage, fs, path, sendToAdminGroup, (jid, userData, senderId) => sendCard(jid, userData, senderId, sock, calculatePower, getUserRankNumber, fs, path))) return;
    if (await processTransfer(msg, jid, senderId, text, sock, notifyUser, sendToRequestsGroup)) return;
    if (await processShop(msg, jid, senderId, text, sock, sendToRequestsGroup)) return;
    if (await processAdminAction(msg, jid, senderId, text, sock, (jid, userData, senderId) => sendCard(jid, userData, senderId, sock, calculatePower, getUserRankNumber, fs, path), notifyUser, sendToRequestsGroup)) return;
    if (await processGame(msg, jid, senderId, text, sock, sendToAdminGroup)) return;
    
    if (text === '.بطاقتي' || text === '.معرفي' || text === '.بياناتي') {
        if (!data.users[senderId]) return await sock.sendMessage(jid, { text: "⚠️ سجل أولا .سجلني" });
        return await sendCard(jid, data.users[senderId], senderId, sock, calculatePower, getUserRankNumber, fs, path);
    }
    if (text === '.اقتراح') { data.pendingSuggestion = { userId: senderId, step: "awaiting" }; saveData(data); return await sock.sendMessage(jid, { text: "✏️ اكتب اقتراحك الآن:" }); }
    if (data.pendingSuggestion && data.pendingSuggestion.userId === senderId && data.pendingSuggestion.step === "awaiting") {
        await sendToAdminGroup(`💡 **اقتراح جديد من ${senderId.split('@')[0]}:**\n${text}`);
        await sock.sendMessage(jid, { text: "✅ تم إرسال اقتراحك للإدارة" });
        delete data.pendingSuggestion; saveData(data);
        return;
    }
    if (text === '.سجلني') {
        if (data.users[senderId]) return await sock.sendMessage(jid, { text: "⚠️ انت مسجل بالفعل!" });
        data.pendingRegistrations[senderId] = { step: "awaiting_lname" }; saveData(data);
        return await sock.sendMessage(jid, { text: "✨ مرحباً بك\nيرجى كتابة **لقبك** الذي ترغب به:" });
    }
    if (text === '.تحويل') {
        if (!data.users[senderId]) return await sock.sendMessage(jid, { text: "⚠️ سجل أولا .سجلني" });
        let users = Object.entries(data.users);
        if (users.length === 0) return await sock.sendMessage(jid, { text: "❌ لا يوجد أعضاء مسجلين للتحويل" });
        let usersList = users.map(([id, u], idx) => `${idx+1}. ${u.lname} (${u.rank})`).join('\n');
        await sock.sendMessage(jid, { text: `👥 **قائمة المستخدمين للتحويل**\n━━━━━━━━━━━━━━\n${usersList}\n━━━━━━━━━━━━━━\nأرسل رقم العضو المراد التحويل له:` });
        data.pendingTransfers[senderId] = { step: "awaiting_member_selection" };
        saveData(data);
        return;
    }
    
    if (text === '.استلام') {
        let data = loadData();
        
        if (data.pendingTransfers[senderId] && data.pendingTransfers[senderId].step === "awaiting_confirm") {
            let transfer = data.pendingTransfers[senderId];
            let senderData = data.users[transfer.from];
            let receiverData = data.users[senderId];
            
            if (!senderData || !receiverData) {
                await sock.sendMessage(jid, { text: "❌ خطأ في بيانات المستخدمين" });
                delete data.pendingTransfers[senderId];
                saveData(data);
                return;
            }
            
            if (senderData.balance >= transfer.amount) {
                // خصم من المرسل
                senderData.balance = senderData.balance - transfer.amount;
                // إضافة للمستلم
                receiverData.balance = receiverData.balance + transfer.amount;
                
                // حفظ التغييرات
                data.users[transfer.from] = senderData;
                data.users[senderId] = receiverData;
                
                await notifyUser(transfer.from, "✅ تم خصم " + transfer.amount + " لصالح " + receiverData.lname + "\nالرصيد المتبقي: " + senderData.balance);
                await notifyUser(senderId, "✅ تم إضافة " + transfer.amount + " من " + senderData.lname + " إلى رصيدك\nالرصيد الجديد: " + receiverData.balance);
                await sendToRequestsGroup("💰 تحويل مكتمل\nمن: " + senderData.lname + "\nإلى: " + receiverData.lname + "\nالمبلغ: " + transfer.amount);
                await sock.sendMessage(jid, { text: "✅ تم استلام المبلغ بنجاح\n💰 رصيدك الجديد: " + receiverData.balance });
                await sock.sendMessage(transfer.from, "✅ المستخدم " + receiverData.lname + " استلم التحويل بنجاح");
                
                // حذف طلب التحويل
                delete data.pendingTransfers[senderId];
                if (data.pendingTransfers[transfer.from]) delete data.pendingTransfers[transfer.from];
                saveData(data);
                
            } else {
                await sock.sendMessage(jid, { text: "❌ رصيد المرسل لا يكفي\nرصيده الحالي: " + senderData.balance });
                delete data.pendingTransfers[senderId];
                saveData(data);
            }
        } else {
            await sock.sendMessage(jid, { text: "❌ لا توجد عملية تحويل معلقة لك" });
        }
        return;
    }

    if (text === '.متجر') {
        if (!data.users[senderId]) return await sock.sendMessage(jid, { text: "⚠️ سجل أولا .سجلني" });
        let storeText = "🛒 **المتجر**\n━━━━━━━━━━━━━━\n";
        STORE_ITEMS.forEach((item, idx) => { storeText += `${idx+1}. ${item.name} (${item.price} 💰)\n`; });
        await sock.sendMessage(jid, { text: storeText });
        data.pendingShop[senderId] = { step: "awaiting_item" }; saveData(data);
        return;
    }
    if (text === '.تعيين استمارات') { setRequestsGroup(jid); return await sock.sendMessage(jid, { text: "✅ تم تعيين هذا الجروب كقروب استمارات" }); }
    if (text === '.تعيين إدارة') { setAdminGroup(jid); return await sock.sendMessage(jid, { text: "✅ تم تعيين هذا الجروب كقروب إدارة" }); }
}

async function startBot() {
    console.log("\n\x1b[36m═══════════════════════════════════\x1b[0m");
    console.log("\x1b[35m✨🤖 بوت واتساب - النظام المتكامل ✨🤖\x1b[0m");
    console.log("\x1b[36m═══════════════════════════════════\x1b[0m\n");
    
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const { version } = await fetchLatestBaileysVersion();
    
    sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        logger: Pino({ level: "silent" }),
    });
    setSock(sock);
    
    if (!sock.authState.creds.registered) {
        const phoneNumber = await question('\x1b[32m📱 أدخل رقم هاتفك (مثال: 966512345678): \x1b[0m');
        const code = await sock.requestPairingCode(phoneNumber.trim());
        console.log(`\n\x1b[36m═══════════════════════════════════\x1b[0m`);
        console.log(`\x1b[32m🔐 كود الربط الخاص بك: \x1b[33m${code}\x1b[0m`);
        console.log(`\x1b[36m═══════════════════════════════════\x1b[0m`);
        console.log("\x1b[35m📱 افتح واتساب → الأجهزة المرتبطة → ربط جهاز → الربط برقم الهاتف\x1b[0m\n");
    }
    
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', (update) => {
        const { connection } = update;
        if (connection === 'close') {
            console.log("\x1b[33m🔄 إعادة الاتصال...\x1b[0m");
            startBot();
        } else if (connection === 'open') {
            console.log("\x1b[32m═══════════════════════════════════\x1b[0m");
            console.log("\x1b[35m✅ تم الربط بنجاح! البوت يعمل ✅\x1b[0m");
            console.log("\x1b[32m═══════════════════════════════════\x1b[0m");
            console.log("\n\x1b[36m📋 الأوامر:\x1b[0m");
            console.log("   \x1b[33m.سجلني\x1b[0m - تسجيل");
            console.log("   \x1b[33m.تحويل\x1b[0m - تحويل رصيد");
            console.log("   \x1b[33m.استلام\x1b[0m - تأكيد");
            console.log("   \x1b[33m.متجر\x1b[0m - المتجر");
            console.log("   \x1b[33m.اعضاء\x1b[0m - قائمة الأعضاء");
            console.log("   \x1b[33m.بطاقتي\x1b[0m - بطاقتك");
            console.log("   \x1b[33m.اقتراح\x1b[0m - اقتراح");
            console.log("   \x1b[33m#حجر\x1b[0m - لعبة\n");
        }
    });
    
    sock.ev.on('messages.upsert', async ({ messages }) => {
        let m = messages[0];
        if (!m.message || m.key.fromMe) return;
        let jid = m.key.remoteJid;
        let senderId = m.key.participant || m.key.remoteJid;
        let text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || "";
        let isImage = !!m.message.imageMessage;
        try { await handleMessage(m, jid, senderId, text, isImage); } catch(e) {}
    });
}

startBot();

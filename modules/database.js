//### قاعدة البيانات ###
const fs = require('fs');
const DATA_FILE = './users_db.json';

function loadData() {
    if (!fs.existsSync(DATA_FILE)) return { users: {}, pendingTransfers: {}, pendingRegistrations: {}, pendingShop: {}, pendingAdminAction: {}, pendingSuggestion: {}, pendingGame: {} };
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
}
function saveData(data) { fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2)); }
module.exports = { loadData, saveData };

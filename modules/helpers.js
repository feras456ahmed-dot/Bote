//### الوظائف المساعدة ###
const RANKS = ["امبراطور", "نائب امبراطور", "مستشار امبراطور", "لورد", "نائب لورد", "ملك", "نائب ملك", "مستشار ملك", "دوق", "نائب دوق", "مستشار دوق", "ادميرال", "نائب ادميرال", "يونكو", "عميد", "تشيبوكاي", "ملازم", "حامل بيرق", "حامل راية", "مشرف تدريبي", "عضو"];

function calculatePower(rankNumber, balance) {
    let rankPower = (22 - rankNumber) * 3.5;
    let balancePower = Math.min(balance / 10000, 60);
    return Math.min(100, Math.floor(rankPower + balancePower));
}
function getUserRankNumber(rankName) { return RANKS.indexOf(rankName) + 1; }
function isAdmin(rankName) { return getUserRankNumber(rankName) <= 12; }
module.exports = { calculatePower, getUserRankNumber, isAdmin, RANKS };

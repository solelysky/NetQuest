
// =========================================
// NETQUEST - LEVEL SELECT PAGE
// =========================================

document.addEventListener('DOMContentLoaded', () => {
    const missionCards = document.querySelectorAll('.mission-card');

    const availableCount = document.getElementById('available-count');
    const totalXPDisplay = document.getElementById('total-xp');
    const missionCounter = document.querySelector('.mission-counter');

    let totalXP = 0;

    missionCards.forEach((card) => {
        const rewardText = card.querySelector('.xp-reward strong');

        if (!rewardText) return;

        const reward = parseInt(rewardText.textContent.replace(/\D/g, ''), 10);

        if (!Number.isNaN(reward)) {
            totalXP += reward;
        }
    });

    const missionCount = missionCards.length;

    if (availableCount) {
        availableCount.textContent = String(missionCount).padStart(2, '0');
    }

    if (totalXPDisplay) {
        totalXPDisplay.textContent = `${totalXP} XP`;
    }

    if (missionCounter) {
        missionCounter.textContent =
            `${String(missionCount).padStart(2, '0')} MISSIONS AVAILABLE`;
    }
});

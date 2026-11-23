
document.addEventListener("DOMContentLoaded", () => {

    // =========================================
    // XP SCREEN — REWARD DATA
    // =========================================

    const challengeTitle = document.getElementById("challenge-title");
    const xpEarned = document.getElementById("xp-earned");
    const totalXP = document.getElementById("total-xp");
    const starsEarned = document.getElementById("stars-earned");
    const starsContainer = document.getElementById("stars-container");

    const achievementSection = document.getElementById("achievement-section");
    const achievementList = document.getElementById("achievement-list");

    // =========================================
    // RETRIEVE COMPLETION DATA
    // =========================================

    let rewardData = null;

    try {
        const savedData = sessionStorage.getItem("netquestXpResult");

        if (savedData) {
            rewardData = JSON.parse(savedData);
        }

    } catch (error) {
        console.error("Unable to retrieve XP data:", error);
    }

    // =========================================
    // DISPLAY REWARD DATA
    // =========================================

    if (!rewardData) {

        challengeTitle.textContent = "No challenge results found";
        xpEarned.textContent = "+0 XP";
        totalXP.textContent = "0 XP";
        starsEarned.textContent = "0 / 3 STARS";

        starsContainer.querySelectorAll(".star").forEach(star => {
            star.classList.remove("earned");
        });

        return;
    }

    // Challenge title
    challengeTitle.textContent =
        rewardData.challengeTitle || "Challenge Complete";

    // XP earned
    xpEarned.textContent =
        `+${Number(rewardData.xp) || 0} XP`;

    // Updated total XP
    totalXP.textContent =
        `${Number(rewardData.totalXp) || 0} XP`;

    // Stars
    const earnedStars = Math.max(
        0,
        Math.min(3, Number(rewardData.stars) || 0)
    );

    starsEarned.textContent = `${earnedStars} / 3 STARS`;

    const stars = starsContainer.querySelectorAll(".star");

    stars.forEach((star, index) => {
        star.classList.toggle("earned", index < earnedStars);
    });

    // =========================================
    // NEW ACHIEVEMENTS
    // =========================================

    const achievements = Array.isArray(rewardData.newAchievements)
        ? rewardData.newAchievements
        : [];

    if (achievements.length > 0) {

        achievementSection.hidden = false;
        achievementList.innerHTML = "";

        achievements.forEach(achievement => {

            const item = document.createElement("p");

            item.className = "achievement-item";
            item.textContent = `★ ${achievement}`;

            achievementList.appendChild(item);

        });

    } else {

        achievementSection.hidden = true;

    }

    console.log("XP screen loaded:", rewardData);

});

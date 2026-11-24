
 // =========================
 // NETQUEST - CHALLENGE 1
 // =========================

// Get the input fields
const ipInput = document.getElementById("ip");
const maskInput = document.getElementById("mask");
const gatewayInput = document.getElementById("gateway");

// Get the buttons, feedback area, and XP display
const checkButton = document.getElementById("check-answer");
const resetButton = document.getElementById("reset-answer");
const feedback = document.getElementById("feedback");
const xpDisplay = document.getElementById("xp-display");

// Original configuration
const originalIP = "192.168.1.10";
const originalMask = "255.255.255.0";
const originalGateway = "192.168.1.254";

// XP settings
let currentXP = 100;
const deduction = 10;
const minimumXP = 50;


// =========================
// SUBMIT ATTEMPT TO EXPRESS
// =========================

async function submitAttemptToAPI() {

    const answers = {
        ip: ipInput.value.trim(),
        mask: maskInput.value.trim(),
        gateway: gatewayInput.value.trim()
    };

    const response = await fetch("/api/challenges/1/submit", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify(answers)
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Could not submit your answer.");
    }

    return result;
}


// =========================
// APPLY EXPRESS VALIDATION
// =========================

function applyFieldResults(fieldResults) {

    const fields = [
        { input: ipInput, result: fieldResults.ip },
        { input: maskInput, result: fieldResults.mask },
        { input: gatewayInput, result: fieldResults.gateway }
    ];

    fields.forEach(field => {

        // Skip fields already locked
        if (field.input.disabled) {
            return;
        }

        if (field.result === true) {

            // Correct field
            field.input.style.borderColor = "#00ff88";
            field.input.style.boxShadow =
                "0 0 8px rgba(0, 255, 136, 0.3)";

            field.input.disabled = true;

        } else {

            // Incorrect field
            field.input.style.borderColor = "#ff5555";
            field.input.style.boxShadow =
                "0 0 8px rgba(255, 85, 85, 0.2)";
        }
    });
}


// =========================
// CHECK ANSWER BUTTON
// =========================

checkButton.addEventListener("click", async function () {

    // Prevent repeated submissions while waiting for Express
    checkButton.disabled = true;

    feedback.textContent = "Checking your network configuration...";
    feedback.style.color = "#ffffff";

    try {

        // Express performs the answer checking
        const result = await submitAttemptToAPI();

        // Make sure Express returned the expected field results
        if (
            !result.fieldResults ||
            typeof result.correct !== "boolean"
        ) {
            throw new Error("Invalid validation response from the server.");
        }

        // Apply the server's field-by-field results
        applyFieldResults(result.fieldResults);

        // All fields are correct
if (result.correct) {

    // Save the actual backend reward response
    const xpResult = {
        challengeTitle: "Connection Problem",
        xp: result.xp,
        totalXp: result.totalXp,
        stars: result.stars,
        newAchievements: result.newAchievements || []
    };

    sessionStorage.setItem(
        "netquestXpResult",
        JSON.stringify(xpResult)
    );

    console.log("Challenge 1 submission:", result);
    console.log("XP screen data:", xpResult);

    // Redirect to the dedicated XP screen
    window.location.href = "/xp-screen.html";

    return;
}

        // Deduct XP for an unsuccessful attempt
        currentXP = Math.max(minimumXP, currentXP - deduction);

        // Update XP display
        xpDisplay.textContent = currentXP + " XP";

        // Identify incorrect fields using Express results
        const incorrectFields = [];

        if (result.fieldResults.ip === false) {
            incorrectFields.push("IP Address");
        }

        if (result.fieldResults.mask === false) {
            incorrectFields.push("Subnet Mask");
        }

        if (result.fieldResults.gateway === false) {
            incorrectFields.push("Default Gateway");
        }

        // Show feedback
        feedback.textContent =
            "Incorrect: " +
            incorrectFields.join(", ") +
            ". Try again! Current reward: " +
            currentXP +
            " XP.";

        feedback.style.color = "#ff5555";

        // Allow another attempt
        checkButton.disabled = false;

    } catch (error) {

        console.error("Challenge 1 submission error:", error);

        feedback.textContent =
            error.message || "Something went wrong. Please try again.";

        feedback.style.color = "#ff5555";

        // Allow retry if the request fails
        checkButton.disabled = false;
    }
});


// =========================
// RESET BUTTON
// =========================

resetButton.addEventListener("click", function () {

    // Restore only fields that are not already locked
    if (!ipInput.disabled) {
        ipInput.value = originalIP;
        ipInput.style.borderColor = "";
        ipInput.style.boxShadow = "";
    }

    if (!maskInput.disabled) {
        maskInput.value = originalMask;
        maskInput.style.borderColor = "";
        maskInput.style.boxShadow = "";
    }

    if (!gatewayInput.disabled) {
        gatewayInput.value = originalGateway;
        gatewayInput.style.borderColor = "";
        gatewayInput.style.boxShadow = "";
    }

    // Clear feedback
    feedback.textContent = "";

    // Focus on the first unlocked field
    if (!ipInput.disabled) {
        ipInput.focus();
    } else if (!maskInput.disabled) {
        maskInput.focus();
    } else if (!gatewayInput.disabled) {
        gatewayInput.focus();
    }
});

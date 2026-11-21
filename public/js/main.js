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

// Correct answers
const correctIP = "192.168.1.10";
const correctMask = "255.255.255.0";
const correctGateway = "192.168.1.1";

// Original configuration
const originalIP = "192.168.1.10";
const originalMask = "255.255.255.0";
const originalGateway = "192.168.1.254";

// XP settings
let currentXP = 100;
const deduction = 10;
const minimumXP = 50;


// Check an individual field
function checkField(input, correctAnswer) {
    const enteredAnswer = input.value.trim();

    // Skip fields that are already correct and locked
    if (input.disabled) {
        return true;
    }

    // Correct answer
    if (enteredAnswer === correctAnswer) {
        input.style.borderColor = "#00ff88";
        input.style.boxShadow = "0 0 8px rgba(0, 255, 136, 0.3)";
        input.disabled = true;

        return true;
    }

    // Incorrect answer
    input.style.borderColor = "#ff5555";
    input.style.boxShadow = "0 0 8px rgba(255, 85, 85, 0.2)";

    return false;
}


// Check Answer button
checkButton.addEventListener("click", function () {

    // Check each network configuration field
    const ipCorrect = checkField(ipInput, correctIP);
    const maskCorrect = checkField(maskInput, correctMask);
    const gatewayCorrect = checkField(gatewayInput, correctGateway);

    // All fields are correct
    if (ipCorrect && maskCorrect && gatewayCorrect) {
        feedback.textContent =
            "CONNECTION RESTORED! +" + currentXP + " XP";

        feedback.style.color = "#00ff88";
        checkButton.disabled = true;

        return;
    }

    // Deduct XP for an unsuccessful attempt
    currentXP = Math.max(minimumXP, currentXP - deduction);

    // Update the XP display
    xpDisplay.textContent = currentXP + " XP";

    // Identify incorrect fields
    const incorrectFields = [];

    if (!ipCorrect) {
        incorrectFields.push("IP Address");
    }

    if (!maskCorrect) {
        incorrectFields.push("Subnet Mask");
    }

    if (!gatewayCorrect) {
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
});


// Reset button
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
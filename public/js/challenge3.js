
// ================================
// CHALLENGE 3 - ADDRESS CLASH
// ================================

// Get input fields
const pc3Input = document.getElementById("pc3-ip");
const serverInput = document.getElementById("server-ip");

// Get buttons and display elements
const checkButton = document.getElementById("check-answer");
const resetButton = document.getElementById("reset-answer");

const feedback = document.getElementById("feedback");
const xpDisplay = document.getElementById("xp-display");

const diagnosticResults = document.getElementById("diagnostic-results");

const pc3CurrentIP = document.getElementById("pc3-current-ip");
const serverCurrentIP = document.getElementById("server-current-ip");

const pc3Warning = document.getElementById("pc3-warning");
const serverWarning = document.getElementById("server-warning");

// Starting values
const originalPC3IP = "192.168.5.20";
const originalServerIP = "192.168.5.30";

// XP settings
let currentXP = 150;
const minimumXP = 50;
const xpDeduction = 10;

let challengeCompleted = false;


// ================================
// UPDATE XP DISPLAY
// ================================

function updateXP() {
    xpDisplay.textContent = currentXP + " XP";
}


// ================================
// SUBMIT ATTEMPT TO EXPRESS
// ================================

async function submitAttemptToAPI() {

    const answers = {
        pc3IP: pc3Input.value.trim(),
        serverIP: serverInput.value.trim()
    };

    const response = await fetch("/api/challenges/3/submit", {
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


// ================================
// UPDATE DIAGNOSTIC RESULTS
// ================================

function updateDiagnostics() {

    diagnosticResults.innerHTML = `
        <div class="diagnostic-row success">
            <span>
                ARP inspection: 192.168.5.20 has one assigned device
            </span>
            <strong>CLEAR ✓</strong>
        </div>

        <div class="diagnostic-row success">
            <span>
                ARP inspection: 192.168.5.30 has one assigned device
            </span>
            <strong>CLEAR ✓</strong>
        </div>

        <div class="diagnostic-row success">
            <span>
                PC-3 and Server now have unique IP addresses
            </span>
            <strong>RESOLVED ✓</strong>
        </div>
    `;
}


// ================================
// UPDATE A RESOLVED DEVICE
// ================================

function markDeviceResolved(input, currentIP, warning, deviceIndex, ip) {

    input.disabled = true;
    input.style.borderColor = "#00ff88";
    input.style.boxShadow = "0 0 8px rgba(0, 255, 136, 0.3)";

    currentIP.textContent = ip;
    warning.textContent = "IP address corrected";
    warning.className = "clash-resolved";

    const deviceCards = document.querySelectorAll(".clash-device-card");
    const deviceCard = deviceCards[deviceIndex];

    deviceCard.querySelector("small").textContent = ip;
    deviceCard.querySelector(".device-status").textContent = "RESOLVED";
    deviceCard.querySelector(".device-status").className = "device-status normal";

    deviceCard.classList.remove("problem-device");
}


// ================================
// COMPLETE CHALLENGE
// ================================

function completeChallenge(pc3IP, serverIP) {

    const deviceCards = document.querySelectorAll(".clash-device-card");

    // Update current configuration
    pc3CurrentIP.textContent = pc3IP;
    serverCurrentIP.textContent = serverIP;

    // Update topology addresses
    deviceCards[2].querySelector("small").textContent = pc3IP;
    deviceCards[4].querySelector("small").textContent = serverIP;

    // Update device statuses
    deviceCards[1].querySelector(".device-status").textContent = "NORMAL";
    deviceCards[1].querySelector(".device-status").className = "device-status normal";

    deviceCards[2].querySelector(".device-status").textContent = "RESOLVED";
    deviceCards[2].querySelector(".device-status").className = "device-status normal";

    deviceCards[3].querySelector(".device-status").textContent = "NORMAL";
    deviceCards[3].querySelector(".device-status").className = "device-status normal";

    deviceCards[4].querySelector(".device-status").textContent = "RESOLVED";
    deviceCards[4].querySelector(".device-status").className = "device-status normal";

    // Remove conflict styling
    deviceCards[1].classList.remove("conflict-card");
    deviceCards[2].classList.remove("problem-device");
    deviceCards[3].classList.remove("conflict-card");
    deviceCards[4].classList.remove("problem-device");

    // Update warnings
    pc3Warning.textContent = "IP conflict successfully resolved";
    serverWarning.textContent = "IP conflict successfully resolved";

    pc3Warning.className = "clash-resolved";
    serverWarning.className = "clash-resolved";

    // Update diagnostics
    updateDiagnostics();

    // Lock both fields
    pc3Input.disabled = true;
    serverInput.disabled = true;

    challengeCompleted = true;

    feedback.textContent =
        "Excellent! Both IP conflicts have been resolved. Challenge completed!";

    feedback.className = "success-feedback";

    checkButton.disabled = true;
}


// ================================
// CHECK ANSWER BUTTON
// ================================

checkButton.addEventListener("click", async function () {

    if (challengeCompleted) {
        return;
    }

    // Prevent repeated submissions
    checkButton.disabled = true;

    feedback.textContent = "Checking IP configurations...";
    feedback.className = "";

    try {

        // Express performs the IP validation
        const result = await submitAttemptToAPI();

        // Verify the server response
        if (
            !result.fieldResults ||
            typeof result.correct !== "boolean" ||
            typeof result.fieldResults.pc3IP !== "boolean" ||
            typeof result.fieldResults.serverIP !== "boolean"
        ) {
            throw new Error("Invalid validation response from the server.");
        }

        const pc3IP = pc3Input.value.trim();
        const serverIP = serverInput.value.trim();

        const pc3IsValid = result.fieldResults.pc3IP;
        const serverIsValid = result.fieldResults.serverIP;

        
// Both fields are correct according to Express
if (result.correct) {

    markDeviceResolved(
        pc3Input,
        pc3CurrentIP,
        pc3Warning,
        2,
        pc3IP
    );

    markDeviceResolved(
        serverInput,
        serverCurrentIP,
        serverWarning,
        4,
        serverIP
    );

    completeChallenge(pc3IP, serverIP);

    // Save the actual backend reward response
    const xpResult = {
        challengeTitle: "Address Clash",
        xp: result.xp,
        totalXp: result.totalXp,
        stars: result.stars,
        newAchievements: result.newAchievements || []
    };

    sessionStorage.setItem(
        "netquestXpResult",
        JSON.stringify(xpResult)
    );

    console.log("Challenge 3 submission:", result);
    console.log("XP screen data:", xpResult);

    // Redirect to the dedicated XP screen
    window.location.href = "/xp-screen.html";

    return;
}


        // Deduct XP for an unsuccessful attempt
        currentXP = Math.max(minimumXP, currentXP - xpDeduction);
        updateXP();

        // Lock PC-3 if Express confirms it is correct
        if (pc3IsValid && !pc3Input.disabled) {

            markDeviceResolved(
                pc3Input,
                pc3CurrentIP,
                pc3Warning,
                2,
                pc3IP
            );
        }

        // Lock Server if Express confirms it is correct
        if (serverIsValid && !serverInput.disabled) {

            markDeviceResolved(
                serverInput,
                serverCurrentIP,
                serverWarning,
                4,
                serverIP
            );
        }

        // Show feedback based on Express results
        if (!pc3IsValid && !serverIsValid) {

            feedback.textContent =
                "Both IP addresses are still incorrect or conflict with another device. Check your configurations.";

        } else if (!pc3IsValid) {

            feedback.textContent =
                "Server configuration is correct! PC-3 still needs a valid, unused IP address.";

        } else {

            feedback.textContent =
                "PC-3 configuration is correct! The Server still needs a valid, unused IP address.";
        }

        feedback.className = "error-feedback";

        // Allow another attempt
        checkButton.disabled = false;

    } catch (error) {

        console.error("Challenge 3 submission error:", error);

        feedback.textContent =
            error.message || "Something went wrong. Please try again.";

        feedback.className = "error-feedback";

        // Allow retry if the request fails
        checkButton.disabled = false;
    }
});


// ================================
// RESET BUTTON
// ================================

resetButton.addEventListener("click", function () {

    if (challengeCompleted) {
        return;
    }

    // Restore original input values
    pc3Input.value = originalPC3IP;
    serverInput.value = originalServerIP;

    // Unlock both fields
    pc3Input.disabled = false;
    serverInput.disabled = false;

    // Clear input styling
    pc3Input.style.borderColor = "";
    pc3Input.style.boxShadow = "";

    serverInput.style.borderColor = "";
    serverInput.style.boxShadow = "";

    // Restore configuration display
    pc3CurrentIP.textContent = originalPC3IP;
    serverCurrentIP.textContent = originalServerIP;

    pc3Warning.textContent = "Duplicates PC-2's IP address";
    serverWarning.textContent = "Duplicates PC-4's IP address";

    pc3Warning.className = "clash-warning";
    serverWarning.className = "clash-warning";

    // Restore topology
    const deviceCards = document.querySelectorAll(".clash-device-card");

    deviceCards[1].querySelector(".device-status").textContent = "IP CONFLICT A";
    deviceCards[1].querySelector(".device-status").className = "device-status conflict";

    deviceCards[2].querySelector("small").textContent = originalPC3IP;
    deviceCards[2].querySelector(".device-status").textContent = "IP CONFLICT A";
    deviceCards[2].querySelector(".device-status").className = "device-status conflict";

    deviceCards[3].querySelector(".device-status").textContent = "IP CONFLICT B";
    deviceCards[3].querySelector(".device-status").className = "device-status conflict";

    deviceCards[4].querySelector("small").textContent = originalServerIP;
    deviceCards[4].querySelector(".device-status").textContent = "IP CONFLICT B";
    deviceCards[4].querySelector(".device-status").className = "device-status conflict";

    // Restore conflict styling
    deviceCards[1].classList.add("conflict-card");
    deviceCards[2].classList.add("problem-device");
    deviceCards[3].classList.add("conflict-card");
    deviceCards[4].classList.add("problem-device");

    // Restore diagnostic results
    diagnosticResults.innerHTML = `
        <div class="diagnostic-row failed">
            <span>
                ARP inspection: 192.168.5.20 is associated with multiple MAC addresses
            </span>
            <strong>CONFLICT A ✗</strong>
        </div>

        <div class="diagnostic-row failed">
            <span>
                ARP inspection: 192.168.5.30 is associated with multiple MAC addresses
            </span>
            <strong>CONFLICT B ✗</strong>
        </div>

        <div class="diagnostic-row success">
            <span>
                PC-1 (192.168.5.10): no duplicate address detected
            </span>
            <strong>CLEAR ✓</strong>
        </div>
    `;

    // Clear feedback
    feedback.textContent = "";
    feedback.className = "";

    // XP is intentionally NOT restored.
});


// =============================================
// NETQUEST — CHALLENGE 4
// WRONG NETWORK: VLAN CONFIGURATION
// =============================================


// =============================================
// 1. HTML ELEMENTS
// =============================================

const switchSelect = document.getElementById("switch-select");
const terminalOutput = document.getElementById("terminal-output");
const terminalPrompt = document.getElementById("terminal-prompt");
const commandInput = document.getElementById("command-input");
const executeButton = document.getElementById("execute-command");
const clearButton = document.getElementById("clear-terminal");
const terminalFeedback = document.getElementById("terminal-feedback");

const xpDisplay = document.getElementById("xp-display");
const accessProgress = document.getElementById("access-progress");
const trunkProgress = document.getElementById("trunk-progress");

const checkAnswerButton = document.getElementById("check-answer");
const resetAnswerButton = document.getElementById("reset-answer");
const answerFeedback = document.getElementById("feedback");


// =============================================
// 2. XP AND MISTAKE TRACKING
// =============================================

const MAX_XP = 150;
const MIN_XP = 50;
const XP_PENALTY = 10;

let currentXP = MAX_XP;
let mistakes = 0;
let isSubmitting = false;


function updateXPDisplay() {

    if (xpDisplay) {
        xpDisplay.textContent = `${currentXP} XP`;
    }

}


function recordMistake() {

    mistakes++;

    currentXP = Math.max(
        MIN_XP,
        MAX_XP - (mistakes * XP_PENALTY)
    );

    updateXPDisplay();

}


function isIncorrectConfigurationCommand(message) {

    printToTerminal(message);

    recordMistake();

}


// =============================================
// 3. INITIAL SWITCH STATE
// =============================================

let currentSwitch = "SW1";

const terminalHistory = {
    SW1: [],
    SW2: []
};

const switchModes = {
    SW1: "PRIVILEGED",
    SW2: "PRIVILEGED"
};

const switchContexts = {
    SW1: null,
    SW2: null
};


// =============================================
// 4. INITIAL SWITCH CONFIGURATIONS
// =============================================

const switchConfigs = {

    SW1: {
        vlans: {
            10: { name: "ADMINISTRATION" },
            20: { name: "IT" },
            30: { name: "FINANCE" }
        },

        accessPorts: {
            "Fa0/1": 10,
            "Fa0/2": 10,
            "Fa0/3": 30
        },

        trunk: {
            port: "Gi0/1",
            allowedVlans: [10, 20]
        }
    },

    SW2: {
        vlans: {
            10: { name: "ADMINISTRATION" },
            20: { name: "IT" },
            30: { name: "FINANCE" }
        },

        accessPorts: {
            "Fa0/1": 30,
            "Fa0/2": 20
        },

        trunk: {
            port: "Gi0/1",
            allowedVlans: [10, 20, 30]
        }
    }

};


// Keep a copy of the original faulty configurations.

const originalSwitchConfigs = JSON.parse(
    JSON.stringify(switchConfigs)
);


// =============================================
// 5. CONFIGURATION PROGRESS
// =============================================

function checkConfigurationProgress() {

    const sw1 = switchConfigs.SW1;

    const accessCorrect =
        sw1.accessPorts["Fa0/2"] === 20;

    const trunkCorrect =
        JSON.stringify(sw1.trunk.allowedVlans) ===
        JSON.stringify([10, 20, 30]);

    if (accessProgress) {

        accessProgress.textContent = accessCorrect
            ? "Access VLAN: Fixed"
            : "Access VLAN: Not Fixed";

        accessProgress.classList.toggle(
            "completed",
            accessCorrect
        );

    }

    if (trunkProgress) {

        trunkProgress.textContent = trunkCorrect
            ? "Trunk: Fixed"
            : "Trunk: Not Fixed";

        trunkProgress.classList.toggle(
            "completed",
            trunkCorrect
        );

    }

}


// =============================================
// 6. TERMINAL DISPLAY FUNCTIONS
// =============================================

function renderTerminalLine(message, className = "") {

    const line = document.createElement("p");

    line.textContent = message;

    if (className) {
        line.className = className;
    }

    terminalOutput.appendChild(line);

    terminalOutput.scrollTop = terminalOutput.scrollHeight;
}


function printToTerminal(message, className = "") {

    terminalHistory[currentSwitch].push({
        message: message,
        className: className
    });

    renderTerminalLine(message, className);
}


function updatePrompt() {

    const mode = switchModes[currentSwitch];
    const context = switchContexts[currentSwitch];

    if (mode === "CONFIG" && context) {

        terminalPrompt.textContent =
            `${currentSwitch}(config-if)#`;

    } else if (mode === "CONFIG") {

        terminalPrompt.textContent =
            `${currentSwitch}(config)#`;

    } else {

        terminalPrompt.textContent =
            `${currentSwitch}#`;

    }

}


// =============================================
// 7. SWITCH SELECTION
// =============================================

function switchDevice() {

    currentSwitch = switchSelect.value;

    updatePrompt();

    terminalOutput.innerHTML = "";

    terminalHistory[currentSwitch].forEach(entry => {

        renderTerminalLine(
            entry.message,
            entry.className
        );

    });

    commandInput.value = "";
    commandInput.focus();

    terminalFeedback.textContent = "";

}


// =============================================
// 8. CLEAR TERMINAL
// =============================================

function clearTerminal() {

    terminalHistory[currentSwitch] = [];

    terminalOutput.innerHTML = "";

    terminalFeedback.textContent = "";

    commandInput.value = "";
    commandInput.focus();

}


// =============================================
// 9. DISPLAY VLAN INFORMATION
// =============================================

function showVlans(config) {

    printToTerminal("VLAN Name                             Status    Ports");
    printToTerminal("---- -------------------------------- --------- ----------------");

    Object.entries(config.vlans).forEach(([id, vlan]) => {

        const ports = Object.entries(config.accessPorts)
            .filter(([, assignedVlan]) => assignedVlan === Number(id))
            .map(([port]) => port);

        printToTerminal(
            `${id.padEnd(5)}${vlan.name.padEnd(33)}active    ${ports.join(", ")}`
        );

    });

}


// =============================================
// 10. DISPLAY TRUNK INFORMATION
// =============================================

function showTrunks(config) {

    printToTerminal("Port      Mode         Encapsulation  Status        Native vlan");
    printToTerminal("--------- ------------ -------------- ------------- -----------");

    printToTerminal(
        `${config.trunk.port.padEnd(10)}${"on".padEnd(13)}${"802.1q".padEnd(15)}${"trunking".padEnd(14)}1`
    );

    printToTerminal("");

    printToTerminal("Port      Vlans allowed on trunk");

    printToTerminal(
        `${config.trunk.port.padEnd(10)}${config.trunk.allowedVlans.join(", ")}`
    );

}


// =============================================
// 11. DISPLAY RUNNING CONFIGURATION
// =============================================

function showRunningConfig(config) {

    printToTerminal("Building configuration...");
    printToTerminal("");
    printToTerminal(`Current configuration : ${currentSwitch}`);
    printToTerminal("!");

    Object.entries(config.accessPorts).forEach(([port, vlan]) => {

        printToTerminal(`interface ${port}`);
        printToTerminal(" switchport mode access");
        printToTerminal(` switchport access vlan ${vlan}`);
        printToTerminal("!");

    });

    printToTerminal(`interface ${config.trunk.port}`);
    printToTerminal(" switchport mode trunk");

    printToTerminal(
        ` switchport trunk allowed vlan ${config.trunk.allowedVlans.join(",")}`
    );

    printToTerminal("!");

}


// =============================================
// 12. INTERFACE NAME RECOGNITION
// =============================================

function normalizeInterface(interfaceName) {

    const name = interfaceName
        .toLowerCase()
        .replace(/\s+/g, "");

    const interfaces = {

        "fa0/1": "Fa0/1",
        "fastethernet0/1": "Fa0/1",

        "fa0/2": "Fa0/2",
        "fastethernet0/2": "Fa0/2",

        "fa0/3": "Fa0/3",
        "fastethernet0/3": "Fa0/3",

        "gi0/1": "Gi0/1",
        "gigabitethernet0/1": "Gi0/1"

    };

    return interfaces[name] || null;

}


// =============================================
// 13. CISCO IOS COMMAND PROCESSOR
// =============================================

function processCommand(command) {

    const normalizedCommand = command
        .toLowerCase()
        .trim()
        .replace(/\s+/g, " ");

    const config = switchConfigs[currentSwitch];

    const mode = switchModes[currentSwitch];

    const context = switchContexts[currentSwitch];


    // ENABLE

    if (normalizedCommand === "enable") {

        switchModes[currentSwitch] = "PRIVILEGED";
        switchContexts[currentSwitch] = null;

        updatePrompt();

        printToTerminal("Privileged EXEC mode enabled.");

    }


    // SHOW VLAN BRIEF

    else if (normalizedCommand === "show vlan brief") {

        showVlans(config);

    }


    // SHOW INTERFACES TRUNK

    else if (normalizedCommand === "show interfaces trunk") {

        showTrunks(config);

    }


    // SHOW RUNNING CONFIG

    else if (normalizedCommand === "show running-config") {

        showRunningConfig(config);

    }


    // CONFIGURE TERMINAL

    else if (
        normalizedCommand === "configure terminal" ||
        normalizedCommand === "conf t"
    ) {

        switchModes[currentSwitch] = "CONFIG";
        switchContexts[currentSwitch] = null;

        updatePrompt();

        printToTerminal("Enter configuration commands, one per line.");
        printToTerminal("End with CNTL/Z.");

    }


    // INTERFACE CONFIGURATION

    else if (
        normalizedCommand.startsWith("interface ") ||
        normalizedCommand.startsWith("int ")
    ) {

        if (mode !== "CONFIG") {

            isIncorrectConfigurationCommand(
                "% Enter global configuration mode first."
            );

        } else {

            const interfaceName = normalizedCommand
                .replace(/^interface\s+|^int\s+/, "");

            const selectedInterface =
                normalizeInterface(interfaceName);

            const isValidInterface =
                selectedInterface &&
                (
                    selectedInterface === config.trunk.port ||
                    Object.prototype.hasOwnProperty.call(
                        config.accessPorts,
                        selectedInterface
                    )
                );

            if (isValidInterface) {

                switchContexts[currentSwitch] = selectedInterface;

                updatePrompt();

                printToTerminal(
                    `Configuring interface ${selectedInterface}.`
                );

            } else {

                isIncorrectConfigurationCommand(
                    "% Invalid interface."
                );

            }

        }

    }


    // SWITCHPORT MODE ACCESS

    else if (normalizedCommand === "switchport mode access") {

        if (mode !== "CONFIG" || !context) {

            isIncorrectConfigurationCommand(
                "% Enter interface configuration mode first."
            );

        } else if (context === config.trunk.port) {

            isIncorrectConfigurationCommand(
                "% Cannot configure an access port on this trunk."
            );

        } else {

            printToTerminal("Interface configured as an access port.");

        }

    }


    // SWITCHPORT ACCESS VLAN

    else if (
        normalizedCommand.startsWith("switchport access vlan ")
    ) {

        if (mode !== "CONFIG" || !context) {

            isIncorrectConfigurationCommand(
                "% Enter interface configuration mode first."
            );

        } else if (context === config.trunk.port) {

            isIncorrectConfigurationCommand(
                "% This command is not valid on a trunk interface."
            );

        } else {

            const vlanID = Number(
                normalizedCommand.replace(
                    "switchport access vlan ",
                    ""
                )
            );

            if (!config.vlans[vlanID]) {

                isIncorrectConfigurationCommand(
                    "% VLAN does not exist."
                );

            } else {

                config.accessPorts[context] = vlanID;

                printToTerminal(
                    `Access VLAN set to ${vlanID} on interface ${context}.`
                );

                checkConfigurationProgress();

            }

        }

    }


    // SWITCHPORT TRUNK ALLOWED VLAN ADD

    else if (
        normalizedCommand.startsWith(
            "switchport trunk allowed vlan add "
        )
    ) {

        if (mode !== "CONFIG" || !context) {

            isIncorrectConfigurationCommand(
                "% Enter interface configuration mode first."
            );

        } else if (context !== config.trunk.port) {

            isIncorrectConfigurationCommand(
                "% This command requires a trunk interface."
            );

        } else {

            const vlanID = Number(
                normalizedCommand.replace(
                    "switchport trunk allowed vlan add ",
                    ""
                )
            );

            if (!config.vlans[vlanID]) {

                isIncorrectConfigurationCommand(
                    "% VLAN does not exist."
                );

            } else if (
                config.trunk.allowedVlans.includes(vlanID)
            ) {

                printToTerminal(
                    `VLAN ${vlanID} is already allowed on the trunk.`
                );

            } else {

                config.trunk.allowedVlans.push(vlanID);

                config.trunk.allowedVlans.sort(
                    (a, b) => a - b
                );

                printToTerminal(
                    `VLAN ${vlanID} added to the allowed list on ${context}.`
                );

                checkConfigurationProgress();

            }

        }

    }


    // END

    else if (normalizedCommand === "end") {

        switchModes[currentSwitch] = "PRIVILEGED";
        switchContexts[currentSwitch] = null;

        updatePrompt();

        printToTerminal("Returned to privileged EXEC mode.");

    }


    // EXIT

    else if (normalizedCommand === "exit") {

        if (mode === "CONFIG" && context) {

            switchContexts[currentSwitch] = null;

            updatePrompt();

            printToTerminal("Exited interface configuration mode.");

        } else if (mode === "CONFIG") {

            switchModes[currentSwitch] = "PRIVILEGED";

            updatePrompt();

            printToTerminal("Exited configuration mode.");

        } else {

            isIncorrectConfigurationCommand(
                "Invalid exit operation."
            );

        }

    }


    // UNKNOWN COMMAND

    else {

        isIncorrectConfigurationCommand(
            "% Invalid input detected."
        );

    }

}


// =============================================
// 14. EXECUTE COMMAND
// =============================================

function executeCommand() {

    const command = commandInput.value.trim();

    if (command === "") {
        return;
    }

    printToTerminal(
        `${terminalPrompt.textContent} ${command}`,
        "terminal-command"
    );

    commandInput.value = "";

    processCommand(command);

    commandInput.focus();

}


// =============================================
// 15. CHECK ANSWER — BACKEND INTEGRATION
// =============================================

async function checkAnswer() {

    if (isSubmitting) {
        return;
    }

    const sw1 = switchConfigs.SW1;

    const answers = {

        accessVlan: Number(sw1.accessPorts["Fa0/2"]),

        trunkAllowedVlans: [
            ...sw1.trunk.allowedVlans
        ].map(Number),

        mistakes: mistakes

    };

    isSubmitting = true;

    checkAnswerButton.disabled = true;

    answerFeedback.textContent = "Checking your configuration...";
    answerFeedback.className = "";

    try {

        const response = await fetch(
            "/api/challenges/4/submit",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    answers: answers
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {

            throw new Error(
                result.message || "Unable to check your answer."
            );

        }

      
if (result.correct) {

    answerFeedback.textContent =
        result.feedback ||
        `Challenge completed! Accuracy: ${result.accuracy}%.`;

    answerFeedback.classList.add("success");

    // Prepare XP screen data using the backend response
    const xpResult = {
        challengeTitle: "Wrong Network",
        xp: result.xp,
        totalXp: result.totalXp,
        stars: result.stars,
        newAchievements: result.newAchievements || []
    };

    // Save the result for the XP screen
    sessionStorage.setItem(
        "netquestXpResult",
        JSON.stringify(xpResult)
    );

    console.log("Challenge 4 submission:", result);
    console.log("XP screen data:", xpResult);

    // Redirect to the XP screen
    window.location.href = "/xp-screen.html";

    return;

} else {


            answerFeedback.textContent =
                result.feedback ||
                "Not quite! Check both configurations and try again.";

            answerFeedback.classList.add("error");

        }

        // Show the backend's star result when available.

        if (result.stars !== undefined) {

            answerFeedback.textContent +=
                ` | Stars: ${result.stars}/3`;

        }

        // Log the backend result for testing.

        console.log("Challenge 4 submission:", result);

    } catch (error) {

        console.error("Challenge 4 submission error:", error);

        answerFeedback.textContent =
            "Unable to connect to the server. Please check your connection and try again.";

        answerFeedback.classList.add("error");

    } finally {

        isSubmitting = false;

        checkAnswerButton.disabled = false;

    }

}


// =============================================
// 16. RESET ANSWER
// =============================================

function resetAnswer() {

    // Restore both switches to their original configurations.

    Object.keys(originalSwitchConfigs).forEach(switchName => {

        switchConfigs[switchName] = JSON.parse(
            JSON.stringify(originalSwitchConfigs[switchName])
        );

    });

    // Reset terminal modes and contexts.

    switchModes.SW1 = "PRIVILEGED";
    switchModes.SW2 = "PRIVILEGED";

    switchContexts.SW1 = null;
    switchContexts.SW2 = null;

    // Reset terminal histories.

    terminalHistory.SW1 = [];
    terminalHistory.SW2 = [];

    // IMPORTANT:
    // XP and mistakes are intentionally NOT reset.

    updateXPDisplay();

    checkConfigurationProgress();

    // Return to SW1.

    currentSwitch = "SW1";
    switchSelect.value = "SW1";

    updatePrompt();

    terminalOutput.innerHTML = "";

    commandInput.value = "";

    printToTerminal("NETQUEST CISCO IOS SIMULATOR");
    printToTerminal("Challenge configuration has been reset.");
    printToTerminal("Original network faults have been restored.");

    terminalFeedback.textContent = "";

    if (answerFeedback) {

        answerFeedback.textContent = "";
        answerFeedback.className = "";

    }

    commandInput.focus();

}


// =============================================
// 17. EVENT LISTENERS
// =============================================

switchSelect.addEventListener("change", switchDevice);

executeButton.addEventListener("click", executeCommand);

clearButton.addEventListener("click", clearTerminal);

commandInput.addEventListener("keydown", function(event) {

    if (event.key === "Enter") {

        event.preventDefault();

        executeCommand();

    }

});

if (checkAnswerButton) {

    checkAnswerButton.addEventListener(
        "click",
        checkAnswer
    );

}

if (resetAnswerButton) {

    resetAnswerButton.addEventListener(
        "click",
        resetAnswer
    );

}


// =============================================
// 18. INITIALIZE CHALLENGE
// =============================================

updateXPDisplay();

checkConfigurationProgress();

updatePrompt();

printToTerminal("NETQUEST CISCO IOS SIMULATOR");
printToTerminal("Connection established with SW1.");
printToTerminal("Type a command to begin.");

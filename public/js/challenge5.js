
document.addEventListener("DOMContentLoaded", () => {

    // =========================================
    // CHALLENGE 5 — NO ADDRESS GIVEN
    // DHCP CONFIGURATION
    // =========================================

    // XP SETTINGS
    const STARTING_XP = 200;
    const MINIMUM_XP = 100;
    const XP_PENALTY = 10;

    let currentXP = STARTING_XP;
    let mistakes = 0;
    let challengeCompleted = false;
    let isSubmitting = false;

    // INITIAL DHCP CONFIGURATION (FAULTY)
    const dhcpConfig = {
        poolName: "OFFICE",
        network: "192.168.60.0",
        subnetMask: "255.255.255.0",
        defaultRouter: "192.168.50.254"
    };

    // CORRECT CONFIGURATION
    const correctConfig = {
        network: "192.168.50.0",
        subnetMask: "255.255.255.0",
        defaultRouter: "192.168.50.1"
    };

    // CLIENT INFORMATION
    const clients = {
        "PC-01": { ip: null, gateway: null },
        "PC-02": { ip: null, gateway: null },
        "PC-03": { ip: null, gateway: null }
    };

    // SIMULATED DHCP ADDRESSES
    const availableIPs = {
        "PC-01": "192.168.50.21",
        "PC-02": "192.168.50.22",
        "PC-03": "192.168.50.23"
    };

    // DEVICE AND ROUTER MODES
    let selectedDevice = "R1";
    let routerMode = "user";

    // =========================================
    // HTML ELEMENTS
    // =========================================

    const deviceSelect = document.getElementById("device-select");
    const terminalDeviceName = document.getElementById("terminal-device-name");
    const terminalPrompt = document.getElementById("terminal-prompt");
    const terminalOutput = document.getElementById("terminal-output");
    const commandInput = document.getElementById("command-input");

    const executeButton = document.getElementById("execute-command");
    const clearButton = document.getElementById("clear-terminal");

    const checkAnswerButton = document.getElementById("check-answer");
    const resetAnswerButton = document.getElementById("reset-answer");

    const xpDisplay = document.getElementById("xp-display");
    const terminalFeedback = document.getElementById("terminal-feedback");
    const challengeFeedback = document.getElementById("feedback");

    // =========================================
    // TERMINAL FUNCTIONS
    // =========================================

    function getPrompt() {

        if (selectedDevice !== "R1") {
            return `${selectedDevice}>`;
        }

        switch (routerMode) {
            case "user":
                return "R1>";

            case "privileged":
                return "R1#";

            case "global":
                return "R1(config)#";

            case "dhcp":
                return "R1(dhcp-config)#";

            default:
                return "R1>";
        }
    }

    function updateTerminalDevice() {

        selectedDevice = deviceSelect.value;

        if (selectedDevice === "R1") {
            terminalDeviceName.textContent = "R1 - ROUTER TERMINAL";
        } else {
            terminalDeviceName.textContent =
                `${selectedDevice} - CLIENT TERMINAL`;
        }

        terminalPrompt.textContent = getPrompt();

        commandInput.value = "";
        commandInput.placeholder =
            `Enter command for ${selectedDevice}...`;
    }

    function addTerminalLine(text) {

        const line = document.createElement("p");
        line.textContent = text;

        terminalOutput.appendChild(line);
        terminalOutput.scrollTop = terminalOutput.scrollHeight;
    }

    function showFeedback(message, type = "") {

        terminalFeedback.textContent = message;
        terminalFeedback.className = "terminal-feedback";

        if (type) {
            terminalFeedback.classList.add(type);
        }
    }

    // =========================================
    // XP SYSTEM
    // =========================================

    function updateXP() {
        xpDisplay.textContent = `${currentXP} XP`;
    }

    function deductXP() {

        mistakes++;

        currentXP = Math.max(
            MINIMUM_XP,
            currentXP - XP_PENALTY
        );

        updateXP();

        addTerminalLine(`Incorrect command! -${XP_PENALTY} XP`);
        addTerminalLine(`Remaining XP: ${currentXP}`);
    }

    // =========================================
    // DHCP CONFIGURATION CHECKS
    // =========================================

    function isNetworkCorrect() {

        return (
            dhcpConfig.network === correctConfig.network &&
            dhcpConfig.subnetMask === correctConfig.subnetMask
        );
    }

    function isGatewayCorrect() {

        return (
            dhcpConfig.defaultRouter ===
            correctConfig.defaultRouter
        );
    }

    // =========================================
    // DHCP LEASE SYSTEM
    // =========================================

    function renewLease(device) {

        if (!isNetworkCorrect()) {

            clients[device].ip = null;
            clients[device].gateway = null;

            addTerminalLine("DHCP request failed.");
            addTerminalLine(
                "Unable to obtain an IP address from the DHCP server."
            );

            updateLeaseMonitor();
            return;
        }

        clients[device].ip = availableIPs[device];
        clients[device].gateway = dhcpConfig.defaultRouter;

        addTerminalLine(`DHCP request successful for ${device}.`);
        addTerminalLine(`IPv4 Address: ${clients[device].ip}`);
        addTerminalLine(
            `Default Gateway: ${clients[device].gateway}`
        );

        updateLeaseMonitor();
    }

    function releaseLease(device) {

        clients[device].ip = null;
        clients[device].gateway = null;

        addTerminalLine(
            `${device} successfully released its DHCP lease.`
        );

        updateLeaseMonitor();
    }

    // =========================================
    // DHCP LEASE MONITOR
    // =========================================

    function updateLeaseMonitor() {

        const clientIDs = ["PC-01", "PC-02", "PC-03"];

        let verifiedLeases = 0;

        clientIDs.forEach((device, index) => {

            const number = index + 1;
            const client = clients[device];

            const ipElement =
                document.getElementById(`lease-ip-pc${number}`);

            const gatewayElement =
                document.getElementById(`lease-gateway-pc${number}`);

            const statusElement =
                document.getElementById(`lease-status-pc${number}`);

            const topologyIP =
                document.getElementById(`topology-ip-pc${number}`);

            const topologyStatus =
                document.getElementById(`topology-status-pc${number}`);

            const hasLease = client.ip !== null;

            const hasCorrectGateway =
                client.gateway === correctConfig.defaultRouter;

            const verified = hasLease && hasCorrectGateway;

            if (verified) {
                verifiedLeases++;
            }

            // LEASE TABLE
            ipElement.textContent = client.ip || "---";
            gatewayElement.textContent = client.gateway || "---";

            statusElement.textContent = !hasLease
                ? "NO LEASE"
                : verified
                    ? "VERIFIED"
                    : "GATEWAY ERROR";

            statusElement.className = verified
                ? "lease-status active"
                : "lease-status pending";

            // NETWORK TOPOLOGY
            topologyIP.textContent = client.ip || "No IP Address";

            topologyStatus.textContent = !hasLease
                ? "NO DHCP LEASE"
                : verified
                    ? "CONNECTED"
                    : "GATEWAY ERROR";

            topologyStatus.classList.remove(
                "conflict",
                "success",
                "active"
            );

            topologyStatus.classList.add(
                verified ? "success" : "conflict"
            );
        });

        // DHCP SERVER STATUS
        const serverStatus =
            document.getElementById("dhcp-server-status");

        serverStatus.textContent = isNetworkCorrect()
            ? "DHCP SERVER ACTIVE"
            : "SERVER NOT READY";

        // PROGRESS CARDS
        updateProgressCard(
            "network-progress",
            "network-progress-status",
            isNetworkCorrect()
        );

        updateProgressCard(
            "gateway-progress",
            "gateway-progress-status",
            isGatewayCorrect()
        );

        const leaseProgress =
            document.getElementById("lease-progress-status");

        leaseProgress.textContent =
            `${verifiedLeases} / 3 VERIFIED`;

        const leaseCard =
            document.getElementById("lease-progress");

        leaseCard.classList.toggle(
            "completed",
            verifiedLeases === 3
        );
    }

    function updateProgressCard(cardID, statusID, completed) {

        const card = document.getElementById(cardID);
        const status = document.getElementById(statusID);

        status.textContent = completed ? "FIXED" : "NOT FIXED";

        card.classList.toggle("completed", completed);
    }

    // =========================================
    // CISCO ROUTER COMMANDS
    // =========================================

    function executeRouterCommand(command) {

        // USER EXEC MODE
        if (routerMode === "user") {

            if (command === "enable") {

                routerMode = "privileged";
                addTerminalLine("Entered privileged EXEC mode.");

                return true;
            }

            return false;
        }

        // PRIVILEGED EXEC MODE
        if (routerMode === "privileged") {

            if (
                command === "configure terminal" ||
                command === "conf t"
            ) {

                routerMode = "global";

                addTerminalLine(
                    "Enter configuration commands, one per line."
                );

                return true;
            }

            if (command === "exit") {

                routerMode = "user";
                addTerminalLine("Leaving privileged EXEC mode.");

                return true;
            }

            if (command === "end") {
                return true;
            }

            if (command === "show running-config") {

                addTerminalLine("Building configuration...");
                addTerminalLine("Current configuration:");
                addTerminalLine("!");
                addTerminalLine("hostname R1");
                addTerminalLine("!");
                addTerminalLine("interface GigabitEthernet0/0");
                addTerminalLine(
                    " ip address 192.168.50.1 255.255.255.0"
                );
                addTerminalLine(" no shutdown");
                addTerminalLine("!");
                addTerminalLine(
                    "ip dhcp excluded-address 192.168.50.1 192.168.50.20"
                );
                addTerminalLine("!");
                addTerminalLine("ip dhcp pool OFFICE");
                addTerminalLine(
                    ` network ${dhcpConfig.network} ${dhcpConfig.subnetMask}`
                );
                addTerminalLine(
                    ` default-router ${dhcpConfig.defaultRouter}`
                );
                addTerminalLine("!");

                return true;
            }

            if (command === "show ip dhcp pool") {

                addTerminalLine("Pool OFFICE:");
                addTerminalLine(` Network: ${dhcpConfig.network}`);
                addTerminalLine(` Subnet Mask: ${dhcpConfig.subnetMask}`);
                addTerminalLine(
                    ` Default Router: ${dhcpConfig.defaultRouter}`
                );

                addTerminalLine(
                    ` Address Range: ${isNetworkCorrect()
                        ? "192.168.50.21 - 192.168.50.254"
                        : "Invalid network configuration"}`
                );

                return true;
            }

            if (command === "show ip dhcp binding") {

                addTerminalLine("DHCP Bindings:");

                Object.entries(clients).forEach(([device, client]) => {

                    if (client.ip) {
                        addTerminalLine(
                            `${device}   ${client.ip}   ${client.gateway}`
                        );
                    }
                });

                return true;
            }

            if (command === "show ip interface brief") {

                addTerminalLine(
                    "Interface              IP-Address       Status"
                );

                addTerminalLine(
                    "GigabitEthernet0/0     192.168.50.1     up/up"
                );

                return true;
            }

            return false;
        }

        // GLOBAL CONFIGURATION MODE
        if (routerMode === "global") {

            if (command === "ip dhcp pool office") {

                routerMode = "dhcp";

                addTerminalLine(
                    "Entered DHCP pool OFFICE configuration."
                );

                return true;
            }

            if (command === "exit") {

                routerMode = "privileged";
                return true;
            }

            if (command === "end") {

                routerMode = "privileged";
                return true;
            }

            return false;
        }

        // DHCP POOL CONFIGURATION MODE
        if (routerMode === "dhcp") {

            if (command.startsWith("network ")) {

                const values = command.substring(8).trim().split(/\s+/);

                if (values.length !== 2) {
                    return false;
                }

                dhcpConfig.network = values[0];
                dhcpConfig.subnetMask = values[1];

                addTerminalLine(
                    `DHCP network updated to ${values[0]} ${values[1]}.`
                );

                updateLeaseMonitor();

                return true;
            }

            if (command.startsWith("default-router ")) {

                const gateway = command.substring(15).trim();

                if (!gateway) {
                    return false;
                }

                dhcpConfig.defaultRouter = gateway;

                addTerminalLine(
                    `Default router updated to ${gateway}.`
                );

                updateLeaseMonitor();

                return true;
            }

            if (command === "exit") {

                routerMode = "global";
                return true;
            }

            if (command === "end") {

                routerMode = "privileged";
                return true;
            }

            return false;
        }

        return false;
    }

    // =========================================
    // WINDOWS CLIENT COMMANDS
    // =========================================

    function executePCCommand(command) {

        const client = clients[selectedDevice];

        if (command === "ipconfig") {

            addTerminalLine("Windows IP Configuration");

            addTerminalLine(
                `IPv4 Address: ${client.ip || "No IP Address"}`
            );

            addTerminalLine(
                `Subnet Mask: ${client.ip
                    ? "255.255.255.0"
                    : "---"}`
            );

            addTerminalLine(
                `Default Gateway: ${client.gateway || "---"}`
            );

            return true;
        }

        if (command === "ipconfig /all") {

            addTerminalLine("Windows IP Configuration");
            addTerminalLine(`Host Name: ${selectedDevice}`);
            addTerminalLine("DHCP Enabled: Yes");

            addTerminalLine(
                `IPv4 Address: ${client.ip || "No IP Address"}`
            );

            addTerminalLine(
                `Subnet Mask: ${client.ip
                    ? "255.255.255.0"
                    : "---"}`
            );

            addTerminalLine(
                `Default Gateway: ${client.gateway || "---"}`
            );

            addTerminalLine("DHCP Server: 192.168.50.1");

            return true;
        }

        if (command === "ipconfig /release") {

            releaseLease(selectedDevice);
            return true;
        }

        if (command === "ipconfig /renew") {

            renewLease(selectedDevice);
            return true;
        }

        return false;
    }

    // =========================================
    // COMMAND EXECUTION
    // =========================================

    function executeCommand() {

        if (challengeCompleted) {
            showFeedback(
                "This challenge has already been completed.",
                "error"
            );

            return;
        }

        const command = commandInput.value
            .trim()
            .replace(/\s+/g, " ")
            .toLowerCase();

        if (command === "") {
            return;
        }

        addTerminalLine(`${getPrompt()} ${command}`);

        let validCommand = false;

        if (selectedDevice === "R1") {

            validCommand = executeRouterCommand(command);

        } else {

            validCommand = executePCCommand(command);

        }

        if (!validCommand) {

            addTerminalLine(
                "% Invalid command or incorrect command mode."
            );

            deductXP();

            showFeedback(
                "Invalid command! Check the command and device mode.",
                "error"
            );

        } else {

            showFeedback(
                "Command executed successfully.",
                "success"
            );

        }

        terminalPrompt.textContent = getPrompt();

        commandInput.value = "";
        commandInput.focus();

        updateLeaseMonitor();
    }

    // =========================================
    // CLEAR TERMINAL
    // =========================================

    function clearTerminal() {

        terminalOutput.innerHTML = "";

        addTerminalLine("NetQuest Network Terminal v1.0");
        addTerminalLine(`Device: ${selectedDevice}`);
        addTerminalLine("Terminal cleared.");
        addTerminalLine("--------------------------------");
        addTerminalLine(getPrompt());

        showFeedback("");
    }

    
    // =========================================
    // CHECK ANSWER — BACKEND INTEGRATION
    // =========================================

    async function checkAnswer() {

        if (challengeCompleted || isSubmitting) {

            return;
        }

        // COLLECT CURRENT DHCP CONFIGURATION AND CLIENT LEASES

        const answers = {

            network: dhcpConfig.network,
            subnetMask: dhcpConfig.subnetMask,
            defaultRouter: dhcpConfig.defaultRouter,

            pc1IP: clients["PC-01"].ip || "",
            pc1Gateway: clients["PC-01"].gateway || "",

            pc2IP: clients["PC-02"].ip || "",
            pc2Gateway: clients["PC-02"].gateway || "",

            pc3IP: clients["PC-03"].ip || "",
            pc3Gateway: clients["PC-03"].gateway || "",

            mistakes: mistakes

        };

        isSubmitting = true;
        checkAnswerButton.disabled = true;

        challengeFeedback.textContent =
            "Checking your DHCP configuration...";

        challengeFeedback.className = "";

        try {

            const response = await fetch(
                "/api/challenges/5/submit",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(answers)
                }
            );

            const result = await response.json();

            if (!response.ok) {

                throw new Error(
                    result.message ||
                    "Unable to check your answer."
                );

            }

            // DISPLAY BACKEND VALIDATION RESULTS

            challengeFeedback.innerHTML = "";

            if (!result.correct) {

                const heading = document.createElement("p");

                heading.textContent =
                    "CHALLENGE NOT COMPLETED";

                challengeFeedback.appendChild(heading);

                Object.entries(result.fieldResults).forEach(
                    ([field, correct]) => {

                        const item = document.createElement("p");

                        item.textContent =
                            `${correct ? "✔" : "✖"} ${field}: ${
                                correct ? "Correct" : "Incorrect"
                            }`;

                        challengeFeedback.appendChild(item);

                    }
                );

                challengeFeedback.classList.add("error");

                return;
            }

            // ALL BACKEND VALIDATION CONDITIONS PASSED

            challengeCompleted = true;

            const heading = document.createElement("h3");

            heading.textContent =
                "CHALLENGE COMPLETED!";

            const message = document.createElement("p");

            message.textContent =
                "Excellent work! All DHCP configurations and client leases are correct.";

            const reward = document.createElement("p");

            reward.textContent =
                `Final XP: ${currentXP} XP`;

            const earnedXP = document.createElement("p");

            earnedXP.textContent =
                `XP Earned: ${result.xp}`;

            const stars = document.createElement("p");

            stars.textContent =
                `Stars: ${result.stars}/3`;

            challengeFeedback.appendChild(heading);
            challengeFeedback.appendChild(message);
            challengeFeedback.appendChild(reward);
            challengeFeedback.appendChild(earnedXP);
            challengeFeedback.appendChild(stars);

            // DISPLAY NEW ACHIEVEMENTS

            if (
                Array.isArray(result.newAchievements) &&
                result.newAchievements.length > 0
            ) {

                const achievement = document.createElement("p");

                achievement.textContent =
                    `New Achievements: ${result.newAchievements.join(", ")}`;

                challengeFeedback.appendChild(achievement);

            }

            challengeFeedback.classList.add("success");

            // PREVENT FURTHER SUBMISSIONS AND RESETS

            checkAnswerButton.disabled = true;
            resetAnswerButton.disabled = true;

            showFeedback(
                "All troubleshooting requirements satisfied!",
                "success"
            );

            console.log("Challenge 5 submission:", result);
            console.log("Total XP:", result.totalXp);

const xpResult = {
    challengeTitle: "No Address Given",
    xp: result.xp,
    totalXp: result.totalXp,
    stars: result.stars,
    newAchievements: result.newAchievements || []
};

sessionStorage.setItem(
    "netquestXpResult",
    JSON.stringify(xpResult)
);

console.log("XP screen data:", xpResult);

window.location.href = "/xp-screen.html";
return;

        } catch (error) {

            console.error(
                "Challenge 5 submission error:",
                error
            );

            challengeFeedback.textContent =
                error.message ||
                "Unable to connect to the server. Please try again.";

            challengeFeedback.classList.add("error");

        } finally {

            isSubmitting = false;

            if (!challengeCompleted) {
                checkAnswerButton.disabled = false;
            }

        }

    }

    // =========================================
    // RESET ANSWER
    // =========================================

    function resetAnswer() {

        if (challengeCompleted) {

            showFeedback(
                "This challenge has already been completed.",
                "error"
            );

            return;
        }

        // RESTORE ORIGINAL FAULTY DHCP CONFIGURATION
        dhcpConfig.network = "192.168.60.0";
        dhcpConfig.subnetMask = "255.255.255.0";
        dhcpConfig.defaultRouter = "192.168.50.254";

        // CLEAR ALL CLIENT DHCP LEASES
        Object.values(clients).forEach(client => {
            client.ip = null;
            client.gateway = null;
        });

        // RESET ROUTER MODE
        routerMode = "user";

        // RETURN TO ROUTER
        deviceSelect.value = "R1";
        updateTerminalDevice();

        // RESET TERMINAL DISPLAY
        clearTerminal();

        // CLEAR CHALLENGE FEEDBACK
        challengeFeedback.innerHTML = "";

        // REFRESH DISPLAYED INFORMATION
        updateXP();
        updateLeaseMonitor();

        // XP AND MISTAKES ARE INTENTIONALLY PRESERVED
        showFeedback(
            "Challenge reset successfully. Your XP and mistakes remain unchanged.",
            "success"
        );

        console.log("Challenge 5 reset.");
        console.log("Current XP:", currentXP);
        console.log("Mistakes:", mistakes);
    }

    // =========================================
    // EVENT LISTENERS
    // =========================================

    deviceSelect.addEventListener(
        "change",
        updateTerminalDevice
    );

    executeButton.addEventListener(
        "click",
        executeCommand
    );

    clearButton.addEventListener(
        "click",
        clearTerminal
    );

    checkAnswerButton.addEventListener(
        "click",
        checkAnswer
    );

    resetAnswerButton.addEventListener(
        "click",
        resetAnswer
    );

    commandInput.addEventListener("keydown", event => {

        if (event.key === "Enter") {
            executeCommand();
        }

    });

    // =========================================
    // INITIALIZATION
    // =========================================

    updateXP();
    updateTerminalDevice();
    updateLeaseMonitor();

    console.log("Challenge 5 initialized!");
    console.log("Starting XP:", currentXP);

});

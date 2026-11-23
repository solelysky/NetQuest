
document.addEventListener("DOMContentLoaded", () => {
    // =========================================
    // CHALLENGE 6 — CAN'T FIND WEBSITE
    // DNS CONFIGURATION
    // =========================================

    // XP SETTINGS
    const STARTING_XP = 200;
    const MINIMUM_XP = 100;
    const XP_PENALTY = 10;

    let currentXP = STARTING_XP;
    let mistakes = 0;
    let challengeCompleted = false;
    let isSubmitting = false;

    // INITIAL FAULTY CONFIGURATION
    const dhcpConfig = {
        poolName: "OFFICE",
        dnsServer: "192.168.70.99"
    };

    const correctConfig = {
        dnsServer: "192.168.70.10",
        dnsRecordIP: "192.168.70.20"
    };

    // INITIAL CLIENT INFORMATION
    const initialClients = {
        "PC-01": {
            ip: "192.168.70.21",
            gateway: "192.168.70.1",
            dns: "192.168.70.99",
            resolvedIP: null,
            pingVerified: false
        },
        "PC-02": {
            ip: "192.168.70.22",
            gateway: "192.168.70.1",
            dns: "192.168.70.99",
            resolvedIP: null,
            pingVerified: false
        },
        "PC-03": {
            ip: "192.168.70.23",
            gateway: "192.168.70.1",
            dns: "192.168.70.99",
            resolvedIP: null,
            pingVerified: false
        }
    };

    const clients = {};

    const availableIPs = {
        "PC-01": "192.168.70.21",
        "PC-02": "192.168.70.22",
        "PC-03": "192.168.70.23"
    };

    // DNS-01 HOSTED A RECORD
    let dnsRecordIP = "192.168.70.30";

    // DEVICE MODES
    let selectedDevice = "R1";
    let routerMode = "user";
    let dnsMode = "user";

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
    // INITIAL STATE
    // =========================================

    function restoreInitialClients() {
        Object.keys(initialClients).forEach(device => {
            clients[device] = { ...initialClients[device] };
        });
    }

    // =========================================
    // TERMINAL FUNCTIONS
    // =========================================

    function getPrompt() {

        if (selectedDevice === "R1") {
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

        if (selectedDevice === "DNS-01") {
            switch (dnsMode) {
                case "user":
                    return "DNS-01>";
                case "privileged":
                    return "DNS-01#";
                case "global":
                    return "DNS-01(config)#";
                default:
                    return "DNS-01>";
            }
        }

        return `${selectedDevice}>`;
    }

    function updateTerminalDevice() {

        selectedDevice = deviceSelect.value;

        if (selectedDevice === "R1") {
            terminalDeviceName.textContent = "R1 - ROUTER TERMINAL";
        } else if (selectedDevice === "DNS-01") {
            terminalDeviceName.textContent = "DNS-01 - DNS SERVER TERMINAL";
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
    // CONFIGURATION CHECKS
    // =========================================

    function isRouterDNSCorrect() {
        return dhcpConfig.dnsServer === correctConfig.dnsServer;
    }

    function isDNSRecordCorrect() {
        return dnsRecordIP === correctConfig.dnsRecordIP;
    }

    function isClientDNSCorrect(device) {

        const client = clients[device];

        return Boolean(
            client.ip &&
            client.gateway === "192.168.70.1" &&
            client.dns === correctConfig.dnsServer
        );
    }

    function isClientResolutionVerified(device) {

        const client = clients[device];

        return (
            client.resolvedIP === correctConfig.dnsRecordIP &&
            client.pingVerified
        );
    }

    // =========================================
    // DHCP LEASE SYSTEM
    // =========================================

    function renewLease(device) {

        const client = clients[device];

        client.ip = availableIPs[device];
        client.gateway = "192.168.70.1";
        client.dns = dhcpConfig.dnsServer;
        client.resolvedIP = null;
        client.pingVerified = false;

        addTerminalLine(`DHCP request successful for ${device}.`);
        addTerminalLine(`IPv4 Address: ${client.ip}`);
        addTerminalLine(`Default Gateway: ${client.gateway}`);
        addTerminalLine(`DNS Server: ${client.dns}`);

        if (client.dns !== correctConfig.dnsServer) {
            addTerminalLine(
                "Warning: The assigned DNS server is incorrect."
            );
        }

        updateAllDisplays();
    }

    function releaseLease(device) {

        const client = clients[device];

        client.ip = null;
        client.gateway = null;
        client.dns = null;
        client.resolvedIP = null;
        client.pingVerified = false;

        addTerminalLine(
            `${device} successfully released its DHCP lease.`
        );

        updateAllDisplays();
    }

    // =========================================
    // PROGRESS CARD UPDATES
    // =========================================

    function updateProgressCard(cardID, statusID, completed) {

        const card = document.getElementById(cardID);
        const status = document.getElementById(statusID);

        if (!card || !status) return;

        status.textContent = completed ? "FIXED" : "NOT FIXED";
        card.classList.toggle("completed", completed);
    }

    // =========================================
    // DHCP LEASE MONITOR
    // =========================================

    function updateLeaseMonitor() {

        ["PC-01", "PC-02", "PC-03"].forEach((device, index) => {

            const number = index + 1;
            const client = clients[device];

            const verified = isClientDNSCorrect(device);

            const ipElement =
                document.getElementById(`lease-ip-pc${number}`);

            const dnsElement =
                document.getElementById(`lease-dns-pc${number}`);

            const statusElement =
                document.getElementById(`lease-status-pc${number}`);

            const topologyIP =
                document.getElementById(`topology-ip-pc${number}`);

            const topologyStatus =
                document.getElementById(`topology-status-pc${number}`);

            if (ipElement) {
                ipElement.textContent = client.ip || "---";
            }

            if (dnsElement) {
                dnsElement.textContent = client.dns || "---";
            }

            if (statusElement) {

                statusElement.textContent = !client.ip
                    ? "NO LEASE"
                    : verified
                        ? "VERIFIED"
                        : "DNS ERROR";

                statusElement.className = verified
                    ? "lease-status active"
                    : "lease-status pending";
            }

            if (topologyIP) {
                topologyIP.textContent =
                    client.ip || "No IP Address";
            }

            if (topologyStatus) {

                topologyStatus.textContent = !client.ip
                    ? "NO DHCP LEASE"
                    : verified
                        ? "CONNECTED"
                        : "DNS MISCONFIGURED";

                topologyStatus.classList.remove(
                    "conflict",
                    "success",
                    "active"
                );

                topologyStatus.classList.add(
                    verified ? "success" : "conflict"
                );
            }
        });

        const serverStatus =
            document.getElementById("dhcp-server-status");

        if (serverStatus) {
            serverStatus.textContent = isRouterDNSCorrect()
                ? "DHCP DNS CONFIGURATION CORRECT"
                : "INCORRECT DNS SERVER";
        }

        const verifiedCount = ["PC-01", "PC-02", "PC-03"]
            .filter(isClientDNSCorrect).length;

        const clientStatus =
            document.getElementById("client-progress-status");

        if (clientStatus) {
            clientStatus.textContent = `${verifiedCount} / 3 VERIFIED`;
        }

        const clientCard =
            document.getElementById("client-progress");

        if (clientCard) {
            clientCard.classList.toggle(
                "completed",
                verifiedCount === 3
            );
        }
    }

    // =========================================
    // DNS RECORD MONITOR
    // =========================================

    function updateDNSRecordMonitor() {

        const recordIPElement =
            document.getElementById("dns-record-ip");

        const recordStatusElement =
            document.getElementById("dns-record-entry-status");

        const overallStatusElement =
            document.getElementById("dns-record-status");

        if (recordIPElement) {
            recordIPElement.textContent = dnsRecordIP;
        }

        if (recordStatusElement) {

            recordStatusElement.textContent =
                isDNSRecordCorrect() ? "CORRECT" : "INCORRECT";

            recordStatusElement.className = isDNSRecordCorrect()
                ? "lease-status active"
                : "lease-status pending";
        }

        if (overallStatusElement) {
            overallStatusElement.textContent = isDNSRecordCorrect()
                ? "DNS RECORD VERIFIED"
                : "RECORD MISCONFIGURED";
        }

        updateProgressCard(
            "record-progress",
            "record-progress-status",
            isDNSRecordCorrect()
        );
    }

    // =========================================
    // DNS RESOLUTION PROGRESS
    // =========================================

    function updateResolutionProgress() {

        const verifiedCount = [
            "PC-01",
            "PC-02",
            "PC-03"
        ].filter(isClientResolutionVerified).length;

        const status =
            document.getElementById("resolution-progress-status");

        if (status) {
            status.textContent = `${verifiedCount} / 3 VERIFIED`;
        }

        const card =
            document.getElementById("resolution-progress");

        if (card) {
            card.classList.toggle(
                "completed",
                verifiedCount === 3
            );
        }
    }

    function updateAllDisplays() {

        updateLeaseMonitor();
        updateDNSRecordMonitor();

        updateProgressCard(
            "dhcp-progress",
            "dhcp-progress-status",
            isRouterDNSCorrect()
        );

        updateResolutionProgress();
    }

    // =========================================
    // CISCO ROUTER COMMANDS — R1
    // =========================================

    function executeRouterCommand(command) {

        // USER EXEC MODE
        if (routerMode === "user") {

            if (command === "enable") {

                routerMode = "privileged";

                addTerminalLine(
                    "Entered privileged EXEC mode."
                );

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

                addTerminalLine(
                    "Leaving privileged EXEC mode."
                );

                return true;
            }

            if (command === "show running-config") {

                addTerminalLine("Building configuration...");
                addTerminalLine("Current configuration:");
                addTerminalLine("!");
                addTerminalLine("hostname R1");
                addTerminalLine("interface GigabitEthernet0/0");

                addTerminalLine(
                    " ip address 192.168.70.1 255.255.255.0"
                );

                addTerminalLine(" no shutdown");
                addTerminalLine("!");
                addTerminalLine("ip dhcp pool OFFICE");

                addTerminalLine(
                    ` dns-server ${dhcpConfig.dnsServer}`
                );

                addTerminalLine("!");

                return true;
            }

            if (command === "show ip dhcp pool") {

                addTerminalLine("Pool OFFICE:");
                addTerminalLine(
                    " Network: 192.168.70.0 255.255.255.0"
                );

                addTerminalLine(
                    " Default Router: 192.168.70.1"
                );

                addTerminalLine(
                    ` DNS Server: ${dhcpConfig.dnsServer}`
                );

                addTerminalLine(
                    " Address Range: 192.168.70.21 - 192.168.70.254"
                );

                return true;
            }

            if (command === "show ip dhcp binding") {

                addTerminalLine("DHCP Bindings:");

                Object.entries(clients).forEach(
                    ([device, client]) => {

                        if (client.ip) {
                            addTerminalLine(
                                `${device}  ${client.ip}  DNS: ${client.dns || "---"}`
                            );
                        }
                    }
                );

                return true;
            }

            if (command === "show ip interface brief") {

                addTerminalLine(
                    "Interface              IP-Address       Status"
                );

                addTerminalLine(
                    "GigabitEthernet0/0     192.168.70.1     up/up"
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

            if (
                command === "exit" ||
                command === "end"
            ) {

                routerMode = "privileged";
                return true;
            }

            return false;
        }

        // DHCP POOL CONFIGURATION MODE
        if (routerMode === "dhcp") {

            if (command.startsWith("dns-server ")) {

                const dnsServer =
                    command.substring(11).trim();

                if (!dnsServer) {
                    return false;
                }

                dhcpConfig.dnsServer = dnsServer;

                addTerminalLine(
                    `DHCP DNS server updated to ${dnsServer}.`
                );

                updateAllDisplays();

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
    // DNS SERVER COMMANDS — DNS-01
    // =========================================

    function executeDNSCommand(command) {

        // USER MODE
        if (dnsMode === "user") {

            if (command === "enable") {

                dnsMode = "privileged";

                addTerminalLine(
                    "Entered DNS server administration mode."
                );

                return true;
            }

            if (
                command === "show dns records" ||
                command === "show dns database"
            ) {

                addTerminalLine("DNS Zone: office.local");
                addTerminalLine(
                    "Record Type    Hostname             Address"
                );

                addTerminalLine(
                    `A              www.office.local    ${dnsRecordIP}`
                );

                return true;
            }

            return false;
        }

        // PRIVILEGED MODE
        if (dnsMode === "privileged") {

            if (
                command === "configure terminal" ||
                command === "conf t"
            ) {

                dnsMode = "global";

                addTerminalLine(
                    "DNS configuration mode entered."
                );

                return true;
            }

            if (
                command === "show dns records" ||
                command === "show dns database"
            ) {

                addTerminalLine("DNS Zone: office.local");
                addTerminalLine(
                    "Record Type    Hostname             Address"
                );

                addTerminalLine(
                    `A              www.office.local    ${dnsRecordIP}`
                );

                return true;
            }

            if (command === "exit") {

                dnsMode = "user";
                return true;
            }

            return false;
        }

        // DNS CONFIGURATION MODE
        if (dnsMode === "global") {

            if (command.startsWith("dns record ")) {

                const parts = command.trim().split(/\s+/);

                if (
                    parts.length !== 5 ||
                    parts[1] !== "record" ||
                    parts[2] !== "www.office.local" ||
                    parts[3] !== "a"
                ) {
                    return false;
                }

                dnsRecordIP = parts[4];

                addTerminalLine(
                    `A record updated: www.office.local -> ${dnsRecordIP}`
                );

                updateAllDisplays();

                return true;
            }

            if (
                command === "exit" ||
                command === "end"
            ) {

                dnsMode = "privileged";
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
                `Subnet Mask: ${client.ip ? "255.255.255.0" : "---"}`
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
                `Subnet Mask: ${client.ip ? "255.255.255.0" : "---"}`
            );

            addTerminalLine(
                `Default Gateway: ${client.gateway || "---"}`
            );

            addTerminalLine("DHCP Server: 192.168.70.1");

            addTerminalLine(
                `DNS Servers: ${client.dns || "---"}`
            );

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

        // NSLOOKUP
        if (command === "nslookup www.office.local") {

            addTerminalLine(
                `Server:  ${client.dns || "Unknown"}`
            );

            addTerminalLine(
                `Address: ${client.dns || "---"}`
            );

            if (!client.ip) {

                addTerminalLine(
                    "DNS request failed: No active network connection."
                );

                client.resolvedIP = null;
                client.pingVerified = false;

            } else if (
                client.dns !== correctConfig.dnsServer
            ) {

                addTerminalLine("*** DNS request timed out.");

                addTerminalLine(
                    "The configured DNS server could not be reached."
                );

                client.resolvedIP = null;
                client.pingVerified = false;

            } else {

                client.resolvedIP = dnsRecordIP;

                addTerminalLine("Name:    www.office.local");
                addTerminalLine(`Address: ${dnsRecordIP}`);

                if (!isDNSRecordCorrect()) {
                    addTerminalLine(
                        "Warning: The hostname resolves to an incorrect IP address."
                    );
                }
            }

            updateResolutionProgress();

            return true;
        }

        // PING
        if (command === "ping www.office.local") {

            if (!client.ip) {

                addTerminalLine(
                    "Ping request failed. No active network connection."
                );

                client.pingVerified = false;

            } else if (
                client.dns !== correctConfig.dnsServer
            ) {

                addTerminalLine(
                    "Ping request could not find host www.office.local."
                );

                addTerminalLine(
                    "Please check the name and try again."
                );

                client.pingVerified = false;

            } else {

                addTerminalLine(
                    `Pinging www.office.local [${dnsRecordIP}] with 32 bytes of data:`
                );

                if (isDNSRecordCorrect()) {

                    addTerminalLine(
                        "Reply from 192.168.70.20: bytes=32 time<1ms TTL=64"
                    );

                    addTerminalLine(
                        "Ping statistics: Sent = 1, Received = 1, Lost = 0 (0% loss)"
                    );

                    client.resolvedIP = dnsRecordIP;
                    client.pingVerified = true;

                } else {

                    addTerminalLine("Request timed out.");

                    addTerminalLine(
                        "Ping statistics: Sent = 1, Received = 0, Lost = 1 (100% loss)"
                    );

                    client.resolvedIP = dnsRecordIP;
                    client.pingVerified = false;
                }
            }

            updateResolutionProgress();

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

        } else if (selectedDevice === "DNS-01") {

            validCommand = executeDNSCommand(command);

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

        updateAllDisplays();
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

        const answers = {

            dhcpDnsServer: dhcpConfig.dnsServer,

            pc1Dns: clients["PC-01"].dns || "",
            pc1ResolvedIP: clients["PC-01"].resolvedIP || "",
            pc1PingVerified: clients["PC-01"].pingVerified,

            pc2Dns: clients["PC-02"].dns || "",
            pc2ResolvedIP: clients["PC-02"].resolvedIP || "",
            pc2PingVerified: clients["PC-02"].pingVerified,

            pc3Dns: clients["PC-03"].dns || "",
            pc3ResolvedIP: clients["PC-03"].resolvedIP || "",
            pc3PingVerified: clients["PC-03"].pingVerified,

            dnsRecordIP: dnsRecordIP,

            mistakes: mistakes
        };

        isSubmitting = true;
        checkAnswerButton.disabled = true;

        challengeFeedback.textContent =
            "Checking your DNS configuration...";

        challengeFeedback.className = "";

        try {

            const response = await fetch(
                "/api/challenges/6/submit",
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

            challengeFeedback.innerHTML = "";

            if (!result.correct) {

                const heading = document.createElement("p");

                heading.textContent =
                    "CHALLENGE NOT COMPLETED";

                challengeFeedback.appendChild(heading);

                Object.entries(result.fieldResults || {}).forEach(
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

            // CHALLENGE COMPLETED
            challengeCompleted = true;

            const heading = document.createElement("h3");

            heading.textContent =
                "CHALLENGE COMPLETED!";

            const message = document.createElement("p");

            message.textContent =
                "Excellent work! The DHCP DNS configuration, client leases, DNS record, and website resolution are all correct.";

            const reward = document.createElement("p");

            reward.textContent =
                `Final XP: ${currentXP} XP`;

            const earnedXP = document.createElement("p");

            earnedXP.textContent =
                `XP Earned: ${result.xp}`;

            const stars = document.createElement("p");

            stars.textContent =
                `Stars: ${result.stars}/3`;

            challengeFeedback.append(
                heading,
                message,
                reward,
                earnedXP,
                stars
            );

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

            checkAnswerButton.disabled = true;
            resetAnswerButton.disabled = true;

            showFeedback(
                "All DNS troubleshooting requirements satisfied!",
                "success"
            );

            console.log("Challenge 6 submission:", result);
            console.log("Total XP:", result.totalXp);

        } catch (error) {

            console.error(
                "Challenge 6 submission error:",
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

        // RESTORE ORIGINAL FAULTY CONFIGURATIONS
        dhcpConfig.dnsServer = "192.168.70.99";
        dnsRecordIP = "192.168.70.30";

        // RESTORE INITIAL CLIENT LEASES
        restoreInitialClients();

        // RESET DEVICE MODES
        routerMode = "user";
        dnsMode = "user";

        // RETURN TO ROUTER
        deviceSelect.value = "R1";
        updateTerminalDevice();

        // RESET TERMINAL
        clearTerminal();

        // CLEAR CHALLENGE FEEDBACK
        challengeFeedback.innerHTML = "";

        // REFRESH DISPLAYS
        updateXP();
        updateAllDisplays();

        // XP AND MISTAKES ARE PRESERVED
        showFeedback(
            "Challenge reset successfully. Your XP and mistakes remain unchanged.",
            "success"
        );

        console.log("Challenge 6 reset.");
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

    restoreInitialClients();

    updateXP();
    updateTerminalDevice();
    updateAllDisplays();

    addTerminalLine("NetQuest Network Terminal v1.0");
    addTerminalLine("Challenge 6 — DNS Troubleshooting");
    addTerminalLine("--------------------------------");

    console.log("Challenge 6 initialized!");
    console.log("Starting XP:", currentXP);

});

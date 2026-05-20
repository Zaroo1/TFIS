// CONFIGURATION: Replace with your actual deployment endpoint URL from the Apps Script step
const GOOGLE_API_URL = "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL";

let db = null;
let base64PhotoData = "";

// INITIALIZE INDEXEDDB
const request = indexedDB.open("TFIS_Database_v2", 1);
request.onupgradeneeded = (e) => {
    db = e.target.result;
    if (!db.objectStoreNames.contains("surveys")) {
        db.createObjectStore("surveys", { keyPath: "id", autoIncrement: true });
    }
};
request.onsuccess = (e) => {
    db = e.target.result;
    refreshDashboardView();
};
request.onerror = (e) => console.error("Database initialization fault:", e);

// NETWORK INFRASTRUCTURE MONITOR
function updateNetworkStatus() {
    const badge = document.getElementById("connection-badge");
    if (navigator.onLine) {
        badge.textContent = "System Online";
        badge.className = "badge online";
    } else {
        badge.textContent = "System Offline (Cached Mode)";
        badge.className = "badge offline";
    }
}
window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);
updateNetworkStatus();

// GEOLOCATION MODULE
document.getElementById("gps-btn").addEventListener("click", () => {
    const display = document.getElementById("gps-display");
    display.value = "Acquiring spatial connection locks...";
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => { display.value = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`; },
            () => { display.value = "Error: Timeout/Permission Denied"; }
        );
    } else {
        display.value = "Device missing hardware component.";
    }
});

// MEDIA PROCESSING INTERCEPTOR
document.getElementById("photo-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        base64PhotoData = event.target.result;
        const container = document.getElementById("photo-preview-container");
        container.innerHTML = `<img src="${base64PhotoData}" alt="Captured Household Aspect">`;
    };
    reader.readAsDataURL(file);
});

// CENTRAL ENGINE REFRESH
function refreshDashboardView() {
    if (!db) return;
    const store = db.transaction(["surveys"], "readonly").objectStore("surveys");
    const getAllReq = store.getAll();

    getAllReq.onsuccess = () => {
        const records = getAllReq.result;
        
        // Update Live Counters
        document.getElementById("total-count").textContent = records.length;
        document.getElementById("cached-count").textContent = records.length; // All records in storage are pending sync

        renderRegistryDesk(records);
        runDiagnosticEngine(records);
    };
}

// RENDER INTERACTIVE REVISION DESK
function renderRegistryDesk(records) {
    const container = document.getElementById("registry-container");
    if (records.length === 0) {
        container.innerHTML = `<p class="empty-state">No active household records found in local memory storage.</p>`;
        return;
    }

    container.innerHTML = "";
    records.forEach((record) => {
        const card = document.createElement("div");
        card.className = "queue-item-card";
        card.innerHTML = `
            <div class="queue-meta">
                <span class="queue-status-tag">Unsynced</span>
                <h4>${record.respondent ? record.respondent : "Anonymous Family"}</h4>
                <p><strong>Enumerator:</strong> ${record.enumerator}</p>
                <p><strong>WASH Main Source:</strong> ${record.waterSource}</p>
                <p><strong>Primary Illness:</strong> ${record.commonDisease}</p>
            </div>
            <div class="card-actions">
                <button type="button" class="btn btn-edit-action" onclick="loadRecordIntoForm(${record.id})">Edit Field Data</button>
            </div>
        `;
        container.appendChild(card);
    });
}

// RETRIEVE RECORD AND LOAD INTO ACTIVE VIEW FOR EDITING
window.loadRecordIntoForm = function(id) {
    const transaction = db.transaction(["surveys"], "readonly");
    const store = transaction.objectStore("surveys");
    const getReq = store.get(id);

    getReq.onsuccess = () => {
        const data = getReq.result;
        if (!data) return;

        // Populate form fields with existing data
        document.getElementById("editing-id").value = data.id;
        document.getElementById("enumerator").value = data.enumerator;
        document.getElementById("respondent").value = data.respondent;
        document.getElementById("hhSize").value = data.hhSize;
        document.getElementById("hhHeadGender").value = data.hhHeadGender;
        document.getElementById("incomeLevel").value = data.incomeLevel;
        document.getElementById("waterSource").value = data.waterSource;
        document.getElementById("waterDistance").value = data.waterDistance;
        document.getElementById("hasToilet").value = data.hasToilet;
        document.getElementById("toiletType").value = data.toiletType;
        document.getElementById("wasteDisposal").value = data.wasteDisposal;
        document.getElementById("commonDisease").value = data.commonDisease;
        document.getElementById("healthDistance").value = data.healthDistance;
        document.getElementById("healthType").value = data.healthType;
        document.getElementById("usesNet").value = data.usesNet;
        document.getElementById("childrenSchool").value = data.childrenSchool;
        document.getElementById("schoolAttendance").value = data.schoolAttendance;
        document.getElementById("schoolDistance").value = data.schoolDistance;
        document.getElementById("schoolElectricity").value = data.schoolElectricity;
        document.getElementById("schoolTeachers").value = data.schoolTeachers;
        document.getElementById("hasDropouts").value = data.hasDropouts;
        document.getElementById("mainOccupation").value = data.mainOccupation;
        document.getElementById("cropsGrown").value = data.cropsGrown;
        document.getElementById("hasStorage").value = data.hasStorage;
        document.getElementById("agricChallenges").value = data.agricChallenges;
        document.getElementById("roadCondition").value = data.roadCondition;
        document.getElementById("gridElectricity").value = data.gridElectricity;
        document.getElementById("mobileNetwork").value = data.mobileNetwork;
        document.getElementById("gps-display").value = data.gps;
        
        base64PhotoData = data.photo || "";
        const previewContainer = document.getElementById("photo-preview-container");
        if (base64PhotoData) {
            previewContainer.innerHTML = `<img src="${base64PhotoData}" alt="Captured Household Aspect">`;
        } else {
            previewContainer.innerHTML = "";
        }

        // Alter UI to clearly indicate Edit Mode is active
        const banner = document.getElementById("form-mode-indicator");
        banner.textContent = `CRITICAL EDIT MODE: Modifying Row Registry ID #${data.id}`;
        banner.className = "mode-banner edit-active-mode";

        document.getElementById("submit-btn").textContent = "Save Changes to Database";
        document.getElementById("cancel-edit-btn").classList.remove("hidden");
        
        // Auto-scroll smooth lock back onto the top profile form block
        banner.scrollIntoView({ behavior: "smooth" });
    };
};

// CANCEL EDIT MODE RESTORATION
document.getElementById("cancel-edit-btn").addEventListener("click", clearEditState);

function clearEditState() {
    document.getElementById("editing-id").value = "";
    document.getElementById("survey-form").reset();
    document.getElementById("photo-preview-container").innerHTML = "";
    base64PhotoData = "";

    const banner = document.getElementById("form-mode-indicator");
    banner.textContent = "Active State: Creating New Household Entry";
    banner.className = "mode-banner standard-mode";

    document.getElementById("submit-btn").textContent = "Save Local Field Entry";
    document.getElementById("cancel-edit-btn").classList.add("hidden");
}

// UNIFIED FORM CAPTURE (SAVE NEW OR PUT MODIFIED OVERWRITE)
document.getElementById("survey-form").addEventListener("submit", (e) => {
    e.preventDefault();
    
    const editingIdValue = document.getElementById("editing-id").value;

    const payload = {
        enumerator: document.getElementById("enumerator").value,
        respondent: document.getElementById("respondent").value,
        hhSize: parseInt(document.getElementById("hhSize").value),
        hhHeadGender: document.getElementById("hhHeadGender").value,
        incomeLevel: document.getElementById("incomeLevel").value,
        waterSource: document.getElementById("waterSource").value,
        waterDistance: parseInt(document.getElementById("waterDistance").value),
        hasToilet: document.getElementById("hasToilet").value,
        toiletType: document.getElementById("toiletType").value,
        wasteDisposal: document.getElementById("wasteDisposal").value,
        commonDisease: document.getElementById("commonDisease").value,
        healthDistance: parseFloat(document.getElementById("healthDistance").value),
        healthType: document.getElementById("healthType").value,
        usesNet: document.getElementById("usesNet").value,
        childrenSchool: parseInt(document.getElementById("childrenSchool").value),
        schoolAttendance: document.getElementById("schoolAttendance").value,
        schoolDistance: parseFloat(document.getElementById("schoolDistance").value),
        schoolElectricity: document.getElementById("schoolElectricity").value,
        schoolTeachers: document.getElementById("schoolTeachers").value,
        hasDropouts: document.getElementById("hasDropouts").value,
        mainOccupation: document.getElementById("mainOccupation").value,
        cropsGrown: document.getElementById("cropsGrown").value,
        hasStorage: document.getElementById("hasStorage").value,
        agricChallenges: document.getElementById("agricChallenges").value,
        roadCondition: document.getElementById("roadCondition").value,
        gridElectricity: document.getElementById("gridElectricity").value,
        mobileNetwork: document.getElementById("mobileNetwork").value,
        gps: document.getElementById("gps-display").value || "Not Captured",
        photo: base64PhotoData
    };

    const transaction = db.transaction(["surveys"], "readwrite");
    const store = transaction.objectStore("surveys");

    if (editingIdValue) {
        // Overwrite existing record entry data matching original key location
        payload.id = parseInt(editingIdValue);
        const updateReq = store.put(payload);
        updateReq.onsuccess = () => {
            alert(`Record Target Registration Database ID #${payload.id} updated successfully!`);
            clearEditState();
            refreshDashboardView();
        };
    } else {
        // Create an entirely fresh survey entry row key mapping location
        const addReq = store.add(payload);
        addReq.onsuccess = () => {
            alert("New household record securely added to offline queue database.");
            document.getElementById("survey-form").reset();
            document.getElementById("photo-preview-container").innerHTML = "";
            base64PhotoData = "";
            refreshDashboardView();
        };
    }
});

// MATHEMATICAL COMPILER: ENGINE DIAGNOSTIC CHECKS
function runDiagnosticEngine(data) {
    const container = document.getElementById("insights-container");
    if (data.length === 0) {
        container.innerHTML = `<p class="empty-state">No records cached. Run diagnostic on sync data pool.</p>`;
        return;
    }

    let noToiletCount = 0; let malariaCount = 0; let waterDistanceCount = 0; let dropoutCount = 0;
    data.forEach(item => {
        if (item.hasToilet === "No" || item.toiletType === "None") noToiletCount++;
        if (item.commonDisease === "Malaria") malariaCount++;
        if (item.waterDistance > 30) waterDistanceCount++;
        if (item.hasDropouts === "Yes") dropoutCount++;
    });

    const total = data.length;
    container.innerHTML = "";

    if ((noToiletCount / total) > 0.4) {
        container.innerHTML += `<div class="insight-card"><h4>Critical Sanitation Vulnerability</h4><p>${Math.round((noToiletCount/total)*100)}% of households run high sanitation vulnerabilities.</p></div>`;
    }
    if ((malariaCount / total) > 0.5) {
        container.innerHTML += `<div class="insight-card"><h4>High Malaria Proximity</h4><p>Malaria identified as standard operational health complication in ${Math.round((malariaCount/total)*100)}% of data entries.</p></div>`;
    }
    if ((waterDistanceCount / total) > 0.3) {
        container.innerHTML += `<div class="insight-card"><h4>Water Scarcity Risk</h4><p>${Math.round((waterDistanceCount/total)*100)}% of respondents report high water transit times.</p></div>`;
    }
    if ((dropoutCount / total) > 0.2) {
        container.innerHTML += `<div class="insight-card"><h4>Educational Attrition Risk</h4><p>School dropout vectors tracking across ${Math.round((dropoutCount/total)*100)}% of local targets.</p></div>`;
    }
    if (container.innerHTML === "") {
        container.innerHTML = `<div class="insight-card clear"><h4>Parameters Within Normal Variance</h4><p>No acute crisis sectors found over ${total} field profiles.</p></div>`;
    }
}

// MASTER CLOUD TRANSMISSION ROUTINE
document.getElementById("sync-btn").addEventListener("click", () => {
    if (!navigator.onLine) {
        alert("Action Denied: Cellular network connection or internet service is unavailable.");
        return;
    }
    if (GOOGLE_API_URL === "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL") {
        alert("Configuration Error: Update the GOOGLE_API_URL tracking configuration route inside app.js file.");
        return;
    }

    const btn = document.getElementById("sync-btn");
    btn.disabled = true;
    btn.textContent = "Transmitting Core Data Pool...";

    const store = db.transaction(["surveys"], "readonly").objectStore("surveys");
    const getAllReq = store.getAll();

    getAllReq.onsuccess = async () => {
        const records = getAllReq.result;
        if (records.length === 0) {
            alert("Local storage registry is already synchronized.");
            btn.disabled = false;
            btn.textContent = "Sync Pending to Google Sheets";
            return;
        }

        let successfullySynced = 0;
        for (let record of records) {
            try {
                const cleanRecord = { ...record };
                delete cleanRecord.id; // Strip local db keys before sheet appends

                await fetch(GOOGLE_API_URL, {
                    method: "POST",
                    mode: "no-cors",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(cleanRecord)
                });
                successfullySynced++;
            } catch (err) {
                console.error("Link broken down on active transmission route:", err);
                break;
            }
        }

        if (successfullySynced > 0) {
            const clearTx = db.transaction(["surveys"], "readwrite");
            const clearStore = clearTx.objectStore("surveys");
            for (let i = 0; i < successfullySynced; i++) {
                clearStore.delete(records[i].id);
            }
            clearTx.oncomplete = () => {
                alert(`Data Sync Complete: Successfully migrated ${successfullySynced} forms directly to Google Sheets database.`);
                btn.disabled = false;
                btn.textContent = "Sync Pending to Google Sheets";
                clearEditState();
                refreshDashboardView();
            };
        } else {
            alert("Transmission infrastructure fault. Check deployment connectivity settings.");
            btn.disabled = false;
            btn.textContent = "Sync Pending to Google Sheets";
        }
    };
});

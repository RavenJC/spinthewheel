let wheelPrizes = [];
let wheelNames = [];
let spinHistory = [];
let isSpinning = false;
let spinStage = 'prize';
let selectedPrize = null;
let prizesFinalized = false;
let finalizedPrizeCount = 0;
const SPIN_HISTORY_STORAGE_KEY = 'spinWheelRecentWins';
const WHEEL_DATA_STORAGE_KEY = 'spinWheelData';

const wheelColors = [
    '#ef4444', '#f97316', '#f59e0b', '#84cc16',
    '#10b981', '#06b6d4', '#3b82f6', '#6366f1',
    '#8b5cf6', '#d946ef', '#ec4899', '#14b8a6'
];

function getActivePool() {
    return spinStage === 'prize' ? wheelPrizes : wheelNames;
}

function getEmptyPoolMessage() {
    return spinStage === 'prize' ? 'Add prizes above to start spinning!' : 'Add names above to pick a winner!';
}

function addPrize(event) {
    event.preventDefault();

    const input = document.getElementById('prize-input');
    if (!input) return;

    const prizeText = input.value.trim();
    if (!prizeText) {
        showNotification('Please enter a prize name', 'error');
        return;
    }

    if (wheelPrizes.length >= 12) {
        showNotification('Maximum 12 prizes allowed', 'error');
        return;
    }

    if (wheelPrizes.some(prize => prize.toLowerCase() === prizeText.toLowerCase())) {
        showNotification('This prize already exists', 'error');
        return;
    }

    if (prizesFinalized) {
        showNotification('Prizes are locked. Reload page to redefine prizes.', 'warning');
        return;
    }

    wheelPrizes.push(prizeText);
    input.value = '';
    input.focus();
    updatePrizesList();
    updateNameInputState();
    initializeWheel();
    saveWheelData();
    showNotification('Prize added successfully!', 'success');
}

function addName(event) {
    event.preventDefault();

    const input = document.getElementById('name-input');
    if (!input) return;

    if (!prizesFinalized) {
        showNotification('Click Done Adding Prizes before adding names', 'error');
        return;
    }

    if (wheelNames.length >= finalizedPrizeCount) {
        showNotification('Names limit reached. One name is allowed per prize.', 'error');
        return;
    }

    const nameText = input.value.trim();
    if (!nameText) {
        showNotification('Please enter a winner name', 'error');
        return;
    }

    if (wheelNames.length >= 100) {
        showNotification('Maximum 100 names allowed', 'error');
        return;
    }

    if (wheelNames.some(name => name.toLowerCase() === nameText.toLowerCase())) {
        showNotification('This name already exists', 'error');
        return;
    }

    wheelNames.push(nameText);
    input.value = '';
    input.focus();
    updateNamesList();
    updateNameInputState();
    initializeWheel();
    saveWheelData();
    showNotification('Name added successfully!', 'success');
}

function removePrize(index) {
    if (isSpinning) {
        showNotification('Please wait until the spin finishes', 'warning');
        return;
    }

    const removedPrize = wheelPrizes[index];
    if (!removedPrize) return;

    if (prizesFinalized) {
        showNotification('Prizes are locked after finishing setup', 'warning');
        return;
    }

    if (wheelNames.length > wheelPrizes.length - 1) {
        showNotification('Remove a name first so names do not exceed prizes', 'warning');
        return;
    }

    wheelPrizes.splice(index, 1);

    if (selectedPrize === removedPrize) {
        selectedPrize = null;
        spinStage = 'prize';
        showResultText('');
    }

    updatePrizesList();
    updateNameInputState();
    initializeWheel();
    updateSpinButtonText();
    saveWheelData();
    showNotification(`Removed prize: ${removedPrize}`, 'info');
}

function removeName(index) {
    if (isSpinning) {
        showNotification('Please wait until the spin finishes', 'warning');
        return;
    }

    const removedName = wheelNames[index];
    if (!removedName) return;

    wheelNames.splice(index, 1);
    updateNamesList();
    updateNameInputState();
    initializeWheel();
    updateSpinButtonText();
    saveWheelData();
    showNotification(`Removed name: ${removedName}`, 'info');
}

function updateNameInputState() {
    const input = document.getElementById('name-input');
    const button = document.getElementById('name-add-button');
    if (!input || !button) return;

    const canAddNames = prizesFinalized && finalizedPrizeCount > 0 && wheelNames.length < finalizedPrizeCount;
    input.disabled = !canAddNames;
    button.disabled = !canAddNames;
}

function updateNameFormVisibility() {
    const nameForm = document.getElementById('name-form');
    if (!nameForm) return;

    nameForm.style.display = prizesFinalized ? 'block' : 'none';
    nameForm.setAttribute('aria-hidden', prizesFinalized ? 'false' : 'true');
}

function finalizePrizes() {
    if (isSpinning) {
        showNotification('Please wait until the spin finishes', 'warning');
        return;
    }

    if (wheelPrizes.length === 0) {
        showNotification('Add at least one prize first', 'error');
        return;
    }

    prizesFinalized = true;
    finalizedPrizeCount = wheelPrizes.length;

    const prizeInput = document.getElementById('prize-input');
    const finalizeButton = document.getElementById('finalize-prizes-button');
    const prizeForm = document.getElementById('prize-form');

    if (prizeInput) prizeInput.disabled = true;
    if (finalizeButton) finalizeButton.disabled = true;
    if (prizeForm) {
        const submitButton = prizeForm.querySelector('button[type="submit"]');
        if (submitButton) submitButton.disabled = true;
    }

    updateNameFormVisibility();
    updateNameInputState();
    initializeWheel();
    saveWheelData();
    showNotification(`Prize setup locked. Add ${finalizedPrizeCount} name(s).`, 'success');
}

function resetApp() {
    localStorage.removeItem(WHEEL_DATA_STORAGE_KEY);
    localStorage.removeItem(SPIN_HISTORY_STORAGE_KEY);
    location.reload();
}

function updatePrizesList() {
    const container = document.getElementById('prize-chips');
    const countSpan = document.getElementById('prize-count');

    if (!container || !countSpan) return;

    countSpan.textContent = wheelPrizes.length;

    if (wheelPrizes.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 1rem;">No prizes added yet. Add prizes to start spinning!</p>';
        return;
    }

    container.innerHTML = wheelPrizes.map((prize, index) => `
        <div class="prize-chip" onclick="removePrize(${index})" title="Click to remove prize">
            <span>${escapeHtml(prize)}</span>
            <span class="remove-icon">x</span>
        </div>
    `).join('');
}

function updateNamesList() {
    const container = document.getElementById('name-chips');
    const countSpan = document.getElementById('name-count');

    if (!container || !countSpan) return;

    countSpan.textContent = wheelNames.length;

    if (wheelNames.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 1rem;">No names added yet. Add names to select a winner.</p>';
        return;
    }

    container.innerHTML = wheelNames.map((name, index) => `
        <div class="prize-chip" onclick="removeName(${index})" title="Click to remove name">
            <span>${escapeHtml(name)}</span>
            <span class="remove-icon">x</span>
        </div>
    `).join('');
}

function initializeWheel() {
    const canvas = document.getElementById('wheel-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = 180;

    drawWheel(ctx, centerX, centerY, radius, 0);
    updateSpinButtonText();
}

function drawWheel(ctx, centerX, centerY, radius, rotation) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const activePool = getActivePool();

    if (activePool.length === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(getEmptyPoolMessage(), centerX, centerY);
        return;
    }

    const sliceAngle = (2 * Math.PI) / activePool.length;

    for (let i = 0; i < activePool.length; i++) {
        const angle = rotation + i * sliceAngle;

        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, angle, angle + sliceAngle);
        ctx.closePath();
        ctx.fillStyle = wheelColors[i % wheelColors.length];
        ctx.fill();
        ctx.strokeStyle = '#0a0e27';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(angle + sliceAngle / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px Arial';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 3;

        drawWrappedText(ctx, activePool[i], radius * 0.64, 5, radius * 0.58, 16);
        ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(centerX, centerY, 30, 0, 2 * Math.PI);
    ctx.fillStyle = '#0a0e27';
    ctx.fill();
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 4;
    ctx.stroke();
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let lineY = y;

    for (const word of words) {
        const testLine = line + word + ' ';
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && line !== '') {
            ctx.fillText(line.trim(), x, lineY);
            line = word + ' ';
            lineY += lineHeight;
        } else {
            line = testLine;
        }
    }

    ctx.fillText(line.trim(), x, lineY);
}

function spinWheel() {
    if (isSpinning) return;

    if (spinStage === 'prize' && wheelPrizes.length === 0) {
        showNotification('Add at least one prize to spin!', 'error');
        return;
    }

    if (!prizesFinalized) {
        showNotification('Finish prize setup first by clicking Done Adding Prizes', 'error');
        return;
    }

    if (spinStage === 'prize' && wheelNames.length !== finalizedPrizeCount) {
        showNotification('Add names until total names equals total prizes', 'error');
        return;
    }

    if (spinStage === 'name' && wheelNames.length === 0) {
        showNotification('Add at least one name to spin!', 'error');
        return;
    }

    // Auto-assign if only one prize and one name left
    if (wheelPrizes.length === 1 && wheelNames.length === 1 && spinStage === 'prize') {
        const lastPrize = wheelPrizes[0];
        const lastWinner = wheelNames[0];
        
        showResultText(`${lastPrize} winner ${lastWinner}`);
        addSpinHistory(lastPrize, lastWinner);
        showNotification(`Last prize auto-assigned: ${lastPrize} winner ${lastWinner}!`, 'success');
        
        wheelPrizes.splice(0, 1);
        wheelNames.splice(0, 1);
        finalizedPrizeCount -= 1;
        selectedPrize = null;
        spinStage = 'prize';
        
        updatePrizesList();
        updateNamesList();
        updateNameInputState();
        initializeWheel();
        updateSpinButtonText();
        saveWheelData();
        
        showNotification('All prizes have winners now.', 'info');
        return;
    }

    const canvas = document.getElementById('wheel-canvas');
    const button = document.getElementById('spin-button');
    const resultDiv = document.getElementById('wheel-result');

    if (!canvas || !button || !resultDiv) return;

    const ctx = canvas.getContext('2d');
    isSpinning = true;
    button.disabled = true;
    button.textContent = 'SPINNING...';
    resultDiv.style.display = 'none';

    const activePool = getActivePool();
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = 180;

    const spinTime = 3000;
    const randomExtraTurns = 5 + Math.random() * 4;
    const targetSlice = Math.floor(Math.random() * activePool.length);
    const sliceAngle = (2 * Math.PI) / activePool.length;
    const pointerAngle = Math.PI / 2;
    const targetAngle = targetSlice * sliceAngle + sliceAngle / 2;
    const finalRotation = (randomExtraTurns * 2 * Math.PI) + pointerAngle - targetAngle;
    const startTime = performance.now();

    function animate(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / spinTime, 1);
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const currentRotation = finalRotation * easeOut;

        drawWheel(ctx, centerX, centerY, radius, currentRotation);

        if (progress < 1) {
            requestAnimationFrame(animate);
            return;
        }

        const selectedItem = activePool[targetSlice];

        if (spinStage === 'prize') {
            selectedPrize = selectedItem;
            spinStage = 'name';
            showResultText(`Prize selected: ${selectedPrize}. Spin again to select winner.`);
            showNotification(`Prize selected: ${selectedPrize}. Now spin for winner name.`, 'success');
            initializeWheel();
        } else {
            const selectedWinner = selectedItem;
            showResultText(`${selectedPrize} winner ${selectedWinner}`);
            addSpinHistory(selectedPrize, selectedWinner);
            showNotification(`${selectedPrize} winner ${selectedWinner}!`, 'success');

            const prizeIndex = wheelPrizes.findIndex(prize => prize === selectedPrize);
            if (prizeIndex >= 0) {
                wheelPrizes.splice(prizeIndex, 1);
            }

            const winnerIndex = wheelNames.findIndex(name => name === selectedWinner);
            if (winnerIndex >= 0) {
                wheelNames.splice(winnerIndex, 1);
            }

            finalizedPrizeCount -= 1;

            selectedPrize = null;
            spinStage = 'prize';
            updatePrizesList();
            updateNamesList();
            updateNameInputState();
            initializeWheel();
            saveWheelData();

            if (wheelPrizes.length === 0) {
                showNotification('All prizes have winners now.', 'info');
            }
        }

        isSpinning = false;
        button.disabled = false;
        updateSpinButtonText();
    }

    requestAnimationFrame(animate);
}

function showResultText(text) {
    const resultDiv = document.getElementById('wheel-result');
    const prizeDiv = document.getElementById('result-prize');

    if (!resultDiv || !prizeDiv) return;

    if (!text) {
        resultDiv.style.display = 'none';
        prizeDiv.textContent = '';
        return;
    }

    prizeDiv.textContent = text;
    resultDiv.style.display = 'block';
}

function addSpinHistory(prize, winner) {
    spinHistory.unshift({
        prize,
        winner,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    if (spinHistory.length > 5) spinHistory = spinHistory.slice(0, 5);

    saveSpinHistory();
    renderSpinHistory();
}

function renderSpinHistory() {
    const historyDiv = document.getElementById('spin-history');
    if (!historyDiv) return;

    if (spinHistory.length === 0) {
        historyDiv.innerHTML = '<p style="color: var(--text-muted); text-align: center;">No spins yet</p>';
        return;
    }

    historyDiv.innerHTML = spinHistory.map(item => `
        <div class="history-item">
            <span>${escapeHtml(item.prize)} winner ${escapeHtml(item.winner)}</span>
            <span>${item.time}</span>
        </div>
    `).join('');
}

function saveSpinHistory() {
    try {
        localStorage.setItem(SPIN_HISTORY_STORAGE_KEY, JSON.stringify(spinHistory));
    } catch (error) {
        console.warn('Unable to save spin history:', error);
    }
}

function loadSpinHistory() {
    try {
        const raw = localStorage.getItem(SPIN_HISTORY_STORAGE_KEY);
        if (!raw) {
            spinHistory = [];
            return;
        }

        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
            spinHistory = [];
            return;
        }

        spinHistory = parsed
            .filter(item => item && typeof item.prize === 'string' && typeof item.winner === 'string' && typeof item.time === 'string')
            .slice(0, 5);
    } catch (error) {
        console.warn('Unable to load spin history:', error);
        spinHistory = [];
    }
}

function saveWheelData() {
    try {
        const data = {
            wheelPrizes,
            wheelNames,
            spinStage,
            selectedPrize,
            prizesFinalized,
            finalizedPrizeCount
        };
        localStorage.setItem(WHEEL_DATA_STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
        console.warn('Unable to save wheel data:', error);
    }
}

function loadWheelData() {
    try {
        const raw = localStorage.getItem(WHEEL_DATA_STORAGE_KEY);
        if (!raw) return;

        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object') return;

        if (Array.isArray(data.wheelPrizes)) {
            wheelPrizes = data.wheelPrizes;
        }
        if (Array.isArray(data.wheelNames)) {
            wheelNames = data.wheelNames;
        }
        if (typeof data.spinStage === 'string') {
            spinStage = data.spinStage;
        }
        if (data.selectedPrize !== undefined) {
            selectedPrize = data.selectedPrize;
        }
        if (typeof data.prizesFinalized === 'boolean') {
            prizesFinalized = data.prizesFinalized;
        }
        if (typeof data.finalizedPrizeCount === 'number') {
            finalizedPrizeCount = data.finalizedPrizeCount;
        }

        // Update UI based on loaded state
        const prizeInput = document.getElementById('prize-input');
        const finalizeButton = document.getElementById('finalize-prizes-button');
        const prizeForm = document.getElementById('prize-form');

        if (prizesFinalized) {
            if (prizeInput) prizeInput.disabled = true;
            if (finalizeButton) finalizeButton.disabled = true;
            if (prizeForm) {
                const submitButton = prizeForm.querySelector('button[type="submit"]');
                if (submitButton) submitButton.disabled = true;
            }
        }

        if (selectedPrize) {
            showResultText(`Prize selected: ${selectedPrize}. Spin again to select winner.`);
        }
    } catch (error) {
        console.warn('Unable to load wheel data:', error);
    }
}

function updateSpinButtonText() {
    const button = document.getElementById('spin-button');
    if (!button || isSpinning) return;

    if (spinStage === 'prize') {
        if (!prizesFinalized) {
            button.textContent = 'FINALIZE PRIZES FIRST';
            return;
        }

        button.textContent = wheelPrizes.length > 0 ? 'SPIN FOR PRIZE' : 'ADD PRIZES TO SPIN';
        return;
    }

    button.textContent = wheelNames.length > 0 ? `SPIN WINNER FOR ${selectedPrize}` : 'ADD NAMES TO SPIN';
}

function showNotification(message, type = 'info') {
    const container = document.getElementById('notification-container');
    if (!container) return;

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    container.appendChild(notification);

    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transform = 'translateX(18px)';
        setTimeout(() => notification.remove(), 250);
    }, 2500);
}

function clearSpinHistory() {
    spinHistory = [];
    saveSpinHistory();
    renderSpinHistory();
    showNotification('Recent wins cleared', 'info');
}

function escapeHtml(value) {
    return value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

window.addPrize = addPrize;
window.addName = addName;
window.finalizePrizes = finalizePrizes;
window.resetApp = resetApp;
window.removePrize = removePrize;
window.removeName = removeName;
window.spinWheel = spinWheel;
window.clearSpinHistory = clearSpinHistory;

document.addEventListener('DOMContentLoaded', function () {
    loadSpinHistory();
    loadWheelData();
    updateNameFormVisibility();
    initializeWheel();
    updatePrizesList();
    updateNamesList();
    updateNameInputState();
    renderSpinHistory();
});
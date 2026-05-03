const API_BASE = '';

let gameConfig = {
    mode: 'timed',
    timeLimit: 60,
    wordCount: 100,
    level: 1
};

let gameState = {
    targetText: '',
    startTime: null,
    timerInterval: null,
    elapsedTime: 0,
    isRunning: false,
    isFinished: false,
    errors: 0,
    correctChars: 0,
    totalTyped: 0
};

function getToken() {
    return localStorage.getItem('typingToken');
}

function getUrlParams() {
    const params = new URLSearchParams(window.location.search);
    gameConfig.mode = params.get('mode') || 'timed';
    gameConfig.level = parseInt(params.get('level')) || 1;
    
    if (gameConfig.mode === 'free') {
        gameConfig.timeLimit = parseInt(params.get('time')) || 60;
        gameConfig.wordCount = parseInt(params.get('length')) || 100;
    } else if (gameConfig.mode === 'timed') {
        gameConfig.timeLimit = 60;
        gameConfig.wordCount = 200;
    } else if (gameConfig.mode === 'level') {
        gameConfig.timeLimit = 60;
        gameConfig.wordCount = 50 + (gameConfig.level - 1) * 30;
    }
}

function updateModeDisplay() {
    const modeNames = {
        'timed': '限时模式',
        'level': '闯关模式',
        'free': '自由练习'
    };
    document.getElementById('game-mode').textContent = modeNames[gameConfig.mode];
    
    if (gameConfig.mode === 'level') {
        document.getElementById('game-level').textContent = gameConfig.level;
        document.querySelector('.info-item:nth-child(2)').style.display = 'flex';
    } else {
        document.querySelector('.info-item:nth-child(2)').style.display = 'none';
    }
}

async function loadText() {
    try {
        const response = await fetch(`${API_BASE}/api/text?length=${gameConfig.wordCount}`);
        const data = await response.json();
        gameState.targetText = data.text;
        renderTargetText();
    } catch (error) {
        console.error('加载文本失败:', error);
        gameState.targetText = '先帝创业未半而中道崩殂，今天下三分，益州疲弊，此诚危急存亡之秋也。然侍卫之臣不懈于内，忠志之士忘身于外者，盖追先帝之殊遇，欲报之于陛下也。';
        renderTargetText();
    }
}

function renderTargetText() {
    const container = document.getElementById('target-text');
    const chars = gameState.targetText.split('');
    
    container.innerHTML = chars.map((char, index) => 
        `<span class="char char-pending" data-index="${index}">${char}</span>`
    ).join('');
}

function updateCharDisplay(inputValue) {
    const chars = document.querySelectorAll('.char');
    gameState.errors = 0;
    gameState.correctChars = 0;
    gameState.totalTyped = inputValue.length;
    
    for (let i = 0; i < chars.length; i++) {
        const charEl = chars[i];
        charEl.className = 'char';
        
        if (i < inputValue.length) {
            if (inputValue[i] === gameState.targetText[i]) {
                charEl.classList.add('char-correct');
                gameState.correctChars++;
            } else {
                charEl.classList.add('char-wrong');
                gameState.errors++;
            }
        } else if (i === inputValue.length) {
            charEl.classList.add('char-current');
        } else {
            charEl.classList.add('char-pending');
        }
    }
    
    updateStats();
}

function updateStats() {
    const progress = gameState.totalTyped > 0 
        ? (gameState.correctChars / gameState.totalTyped * 100).toFixed(1) 
        : 0;
    
    let speed = 0;
    if (gameState.elapsedTime > 0 && gameState.isRunning) {
        speed = Math.round((gameState.correctChars / gameState.elapsedTime) * 60);
    }
    
    const progressPercent = gameState.totalTyped > 0 
        ? Math.min(100, (gameState.totalTyped / gameState.targetText.length) * 100).toFixed(1)
        : 0;
    
    document.getElementById('game-speed').textContent = `${speed} 字/分`;
    document.getElementById('game-accuracy').textContent = `${progress}%`;
    document.getElementById('game-errors').textContent = gameState.errors;
    document.getElementById('progress-fill').style.width = `${progressPercent}%`;
    document.getElementById('progress-text').textContent = `${progressPercent}%`;
}

function startTimer() {
    if (gameState.isRunning) return;
    
    gameState.isRunning = true;
    gameState.startTime = Date.now() - gameState.elapsedTime * 1000;
    
    document.getElementById('status-text').textContent = '训练进行中... 加油！';
    document.getElementById('status-bar').style.backgroundColor = 'rgba(16, 185, 129, 0.1)';
    
    gameState.timerInterval = setInterval(() => {
        const now = Date.now();
        gameState.elapsedTime = (now - gameState.startTime) / 1000;
        
        updateTimerDisplay();
        
        if (gameConfig.mode !== 'level' && gameState.elapsedTime >= gameConfig.timeLimit) {
            finishGame();
        }
        
        if (gameState.totalTyped >= gameState.targetText.length) {
            finishGame();
        }
    }, 100);
}

function updateTimerDisplay() {
    const timerEl = document.getElementById('game-timer');
    
    let displayTime;
    if (gameConfig.mode === 'level' || gameConfig.mode === 'timed') {
        const remaining = Math.max(0, gameConfig.timeLimit - gameState.elapsedTime);
        const minutes = Math.floor(remaining / 60);
        const seconds = Math.floor(remaining % 60);
        displayTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        
        timerEl.classList.remove('warning', 'danger');
        if (remaining <= 10 && remaining > 5) {
            timerEl.classList.add('warning');
        } else if (remaining <= 5) {
            timerEl.classList.add('danger');
        }
    } else {
        const minutes = Math.floor(gameState.elapsedTime / 60);
        const seconds = Math.floor(gameState.elapsedTime % 60);
        displayTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        
        if (gameState.elapsedTime >= gameConfig.timeLimit) {
            timerEl.classList.add('warning');
        }
    }
    
    timerEl.textContent = displayTime;
}

function stopTimer() {
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
    }
    gameState.isRunning = false;
}

function calculateGrade(accuracy) {
    if (accuracy >= 95) return 'S';
    if (accuracy >= 80) return 'A';
    if (accuracy >= 70) return 'B';
    return 'C';
}

function finishGame() {
    stopTimer();
    gameState.isFinished = true;
    
    const accuracy = gameState.totalTyped > 0 
        ? (gameState.correctChars / gameState.totalTyped * 100).toFixed(1)
        : 0;
    
    const speed = gameState.elapsedTime > 0 
        ? Math.round((gameState.correctChars / gameState.elapsedTime) * 60)
        : 0;
    
    const grade = calculateGrade(parseFloat(accuracy));
    
    document.getElementById('status-text').textContent = '训练完成！查看你的成绩吧！';
    document.getElementById('status-bar').style.backgroundColor = 'rgba(79, 70, 229, 0.1)';
    
    document.getElementById('user-input').disabled = true;
    document.getElementById('game-actions').style.display = 'flex';
    
    if (gameConfig.mode === 'level' && parseFloat(accuracy) >= 70) {
        document.getElementById('next-level-btn').style.display = 'inline-block';
    }
    
    showResult(speed, parseFloat(accuracy), gameState.errors, grade, gameState.elapsedTime);
    
    saveScore(speed, parseFloat(accuracy), gameState.errors, grade, Math.round(gameState.elapsedTime));
}

function showResult(speed, accuracy, errors, grade, time) {
    const modal = document.getElementById('result-modal');
    const wordsTyped = gameState.totalTyped;
    
    document.getElementById('result-grade').textContent = grade;
    document.getElementById('result-grade').className = `result-grade ${grade}`;
    document.getElementById('result-speed').textContent = `${speed} 字/分`;
    document.getElementById('result-accuracy').textContent = `${accuracy}%`;
    document.getElementById('result-errors').textContent = errors;
    document.getElementById('result-words').textContent = wordsTyped;
    document.getElementById('result-time').textContent = `${Math.round(time)}秒`;
    
    if (gameConfig.mode === 'level') {
        document.getElementById('result-title').textContent = `第${gameConfig.level}关${parseFloat(accuracy) >= 70 ? '通过！' : '失败...'}`;
    } else {
        document.getElementById('result-title').textContent = '训练完成！';
    }
    
    modal.style.display = 'flex';
}

async function saveScore(speed, accuracy, errors, grade, time) {
    const token = getToken();
    if (!token) return;
    
    try {
        await fetch(`${API_BASE}/api/score`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                mode: gameConfig.mode,
                speed,
                accuracy,
                errors,
                grade,
                time,
                wordCount: gameState.totalTyped
            })
        });
    } catch (error) {
        console.error('保存成绩失败:', error);
    }
}

function resetGame() {
    gameState = {
        targetText: gameState.targetText,
        startTime: null,
        timerInterval: null,
        elapsedTime: 0,
        isRunning: false,
        isFinished: false,
        errors: 0,
        correctChars: 0,
        totalTyped: 0
    };
    
    document.getElementById('user-input').value = '';
    document.getElementById('user-input').disabled = false;
    document.getElementById('game-actions').style.display = 'none';
    document.getElementById('next-level-btn').style.display = 'none';
    document.getElementById('result-modal').style.display = 'none';
    
    document.getElementById('game-timer').classList.remove('warning', 'danger');
    document.getElementById('game-timer').textContent = gameConfig.mode === 'free' ? '00:00' : 
        `${String(Math.floor(gameConfig.timeLimit / 60)).padStart(2, '0')}:${String(gameConfig.timeLimit % 60).padStart(2, '0')}`;
    
    document.getElementById('status-text').textContent = '准备好后开始输入第一个字，计时开始！';
    document.getElementById('status-bar').style.backgroundColor = '';
    
    document.getElementById('game-speed').textContent = '0 字/分';
    document.getElementById('game-accuracy').textContent = '0%';
    document.getElementById('game-errors').textContent = '0';
    document.getElementById('progress-fill').style.width = '0%';
    document.getElementById('progress-text').textContent = '0%';
    
    renderTargetText();
    document.getElementById('user-input').focus();
}

function goToNextLevel() {
    gameConfig.level++;
    const params = new URLSearchParams({
        mode: 'level',
        level: gameConfig.level
    });
    window.location.href = `game.html?${params}`;
}

function handleInput(e) {
    if (gameState.isFinished) return;
    
    const input = e.target.value;
    
    if (!gameState.isRunning && input.length === 1) {
        startTimer();
    }
    
    updateCharDisplay(input);
}

function init() {
    getUrlParams();
    updateModeDisplay();
    loadText();
    
    const inputEl = document.getElementById('user-input');
    inputEl.addEventListener('input', handleInput);
    
    document.getElementById('back-btn').addEventListener('click', () => {
        window.location.href = 'index.html';
    });
    
    document.getElementById('restart-btn').addEventListener('click', resetGame);
    document.getElementById('next-level-btn').addEventListener('click', goToNextLevel);
    
    document.getElementById('modal-restart').addEventListener('click', resetGame);
    document.getElementById('modal-home').addEventListener('click', () => {
        window.location.href = 'index.html';
    });
    
    document.getElementById('result-modal').addEventListener('click', (e) => {
        if (e.target.id === 'result-modal') {
            e.stopPropagation();
        }
    });
    
    setTimeout(() => inputEl.focus(), 100);
}

document.addEventListener('DOMContentLoaded', init);

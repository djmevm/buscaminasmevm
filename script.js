// Variables globales del juego
let gameBoard = [];
let minePositions = [];
let flagsPlaced = 0;
let gameOver = false;
let gameStarted = false;
let timer = 0;
let timerInterval = null;
let score = 0;
let totalMines = 10;
let boardSize = 10;
let cellsRevealed = 0;
let totalCells = boardSize * boardSize;
let audioEnabled = true;
let effectsEnabled = true;

// Configuraciones de dificultad
const difficultySettings = {
    easy: { size: 10, mines: 10 },
    medium: { size: 12, mines: 20 },
    hard: { size: 15, mines: 40 }
};

// Inicialización del juego
document.addEventListener('DOMContentLoaded', () => {
    initGame();
    setupEventListeners();
    createParticles();
});

// Inicializar el juego
function initGame() {
    const difficulty = getCurrentDifficulty();
    boardSize = difficultySettings[difficulty].size;
    totalMines = difficultySettings[difficulty].mines;
    totalCells = boardSize * boardSize;
    
    gameBoard = [];
    minePositions = [];
    flagsPlaced = 0;
    gameOver = false;
    gameStarted = false;
    cellsRevealed = 0;
    score = 0;
    timer = 0;
    
    clearInterval(timerInterval);
    
    updateDisplay();
    createBoard();
    updateProgress();
}

// Crear el tablero de juego
function createBoard() {
    const gameBoardElement = document.getElementById('game-board');
    gameBoardElement.innerHTML = '';
    gameBoardElement.style.gridTemplateColumns = `repeat(${boardSize}, 1fr)`;
    
    gameBoard = Array(boardSize).fill().map(() => Array(boardSize).fill({
        isMine: false,
        isRevealed: false,
        isFlagged: false,
        neighborMines: 0
    }));
    
    // Crear celdas
    for (let row = 0; row < boardSize; row++) {
        for (let col = 0; col < boardSize; col++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.row = row;
            cell.dataset.col = col;
            
            // Event listeners para clics
            cell.addEventListener('click', () => handleCellClick(row, col));
            cell.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                handleRightClick(row, col);
            });
            
            gameBoardElement.appendChild(cell);
        }
    }
}

// Colocar minas después del primer clic (para evitar clic en mina al inicio)
function placeMines(firstRow, firstCol) {
    minePositions = [];
    
    // Generar posiciones aleatorias para minas
    while (minePositions.length < totalMines) {
        const row = Math.floor(Math.random() * boardSize);
        const col = Math.floor(Math.random() * boardSize);
        
        // Asegurar que la primera celda clickeada no tenga mina
        if ((row !== firstRow || col !== firstCol) && !minePositions.some(pos => pos.row === row && pos.col === col)) {
            minePositions.push({ row, col });
            gameBoard[row][col].isMine = true;
        }
    }
    
    // Calcular minas vecinas para cada celda
    for (let row = 0; row < boardSize; row++) {
        for (let col = 0; col < boardSize; col++) {
            if (!gameBoard[row][col].isMine) {
                gameBoard[row][col].neighborMines = countNeighborMines(row, col);
            }
        }
    }
}

// Contar minas vecinas
function countNeighborMines(row, col) {
    let count = 0;
    for (let r = Math.max(0, row - 1); r <= Math.min(boardSize - 1, row + 1); r++) {
        for (let c = Math.max(0, col - 1); c <= Math.min(boardSize - 1, col + 1); c++) {
            if (r !== row || c !== col) {
                if (gameBoard[r][c].isMine) count++;
            }
        }
    }
    return count;
}

// Manejar clic en celda
function handleCellClick(row, col) {
    if (gameOver || gameBoard[row][col].isRevealed || gameBoard[row][col].isFlagged) return;
    
    // Si es el primer clic, colocar minas e iniciar timer
    if (!gameStarted) {
        gameStarted = true;
        placeMines(row, col);
        startTimer();
    }
    
    // Revelar celda
    revealCell(row, col);
    
    // Verificar si se ganó
    checkWin();
}

// Manejar clic derecho (bandera)
function handleRightClick(row, col) {
    if (gameOver || gameBoard[row][col].isRevealed) return;
    
    // Alternar bandera
    gameBoard[row][col].isFlagged = !gameBoard[row][col].isFlagged;
    
    // Actualizar contador de banderas
    flagsPlaced += gameBoard[row][col].isFlagged ? 1 : -1;
    
    // Actualizar display y celda
    updateDisplay();
    updateCell(row, col);
    
    // Efecto de sonido
    if (audioEnabled) {
        playSound('flag-sound');
    }
    
    // Efecto visual
    if (effectsEnabled) {
        createFlagEffect(row, col);
    }
}

// Revelar celda
function revealCell(row, col) {
    if (gameBoard[row][col].isRevealed || gameBoard[row][col].isFlagged) return;
    
    // Marcar como revelada
    gameBoard[row][col].isRevealed = true;
    cellsRevealed++;
    
    // Actualizar celda
    updateCell(row, col);
    
    // Si es una mina, fin del juego
    if (gameBoard[row][col].isMine) {
        gameOver = true;
        revealAllMines();
        clearInterval(timerInterval);
        
        // Efectos de sonido y visuales
        if (audioEnabled) {
            playSound('mine-sound');
        }
        
        if (effectsEnabled) {
            createExplosionEffect(row, col);
        }
        
        setTimeout(() => {
            alert('¡BOOM! ¡Has perdido! Inténtalo de nuevo.');
        }, 500);
        
        return;
    }
    
    // Efecto de sonido
    if (audioEnabled) {
        playSound('click-sound');
    }
    
    // Efecto visual
    if (effectsEnabled) {
        createRevealEffect(row, col);
    }
    
    // Si no hay minas vecinas, revelar celdas adyacentes
    if (gameBoard[row][col].neighborMines === 0) {
        for (let r = Math.max(0, row - 1); r <= Math.min(boardSize - 1, row + 1); r++) {
            for (let c = Math.max(0, col - 1); c <= Math.min(boardSize - 1, col + 1); c++) {
                if (r !== row || c !== col) {
                    revealCell(r, c);
                }
            }
        }
    }
    
    // Actualizar puntuación
    updateScore();
    updateProgress();
}

// Revelar todas las minas al perder
function revealAllMines() {
    minePositions.forEach(pos => {
        gameBoard[pos.row][pos.col].isRevealed = true;
        updateCell(pos.row, pos.col);
    });
}

// Actualizar visualización de una celda
function updateCell(row, col) {
    const cellElement = document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
    const cell = gameBoard[row][col];
    
    // Resetear clases
    cellElement.className = 'cell';
    cellElement.classList.remove('revealed', 'mine', 'flagged');
    
    // Agregar clases según estado
    if (cell.isRevealed) {
        cellElement.classList.add('revealed');
        
        if (cell.isMine) {
            cellElement.classList.add('mine');
            cellElement.textContent = '💣';
        } else if (cell.neighborMines > 0) {
            cellElement.textContent = cell.neighborMines;
            cellElement.classList.add(`number-${cell.neighborMines}`);
        }
    } else if (cell.isFlagged) {
        cellElement.classList.add('flagged');
        cellElement.textContent = '🚩';
    } else {
        cellElement.textContent = '';
    }
}

// Verificar si se ganó
function checkWin() {
    // Condición de victoria: todas las celdas no minas reveladas
    const nonMineCells = totalCells - totalMines;
    
    if (cellsRevealed === nonMineCells && !gameOver) {
        gameOver = true;
        clearInterval(timerInterval);
        
        // Bonificación por tiempo
        const timeBonus = Math.max(0, 1000 - timer * 10);
        score += timeBonus;
        
        // Efectos de sonido y visuales
        if (audioEnabled) {
            playSound('win-sound');
        }
        
        if (effectsEnabled) {
            createWinEffect();
        }
        
        setTimeout(() => {
            alert(`¡Felicidades! Has ganado.\nPuntuación final: ${score}`);
        }, 500);
        
        updateDisplay();
    }
}

// Iniciar timer
function startTimer() {
    timerInterval = setInterval(() => {
        timer++;
        document.getElementById('timer').textContent = timer.toString().padStart(3, '0');
    }, 1000);
}

// Actualizar puntuación
function updateScore() {
    // Puntos por cada celda revelada
    const pointsPerCell = 5;
    const newScore = cellsRevealed * pointsPerCell + flagsPlaced * 10;
    
    // Solo actualizar si la puntuación aumentó
    if (newScore > score) {
        score = newScore;
        updateDisplay();
    }
}

// Actualizar progreso
function updateProgress() {
    const nonMineCells = totalCells - totalMines;
    const progress = Math.round((cellsRevealed / nonMineCells) * 100);
    
    document.getElementById('progress-fill').style.width = `${progress}%`;
    document.getElementById('progress-text').textContent = `${progress}% COMPLETADO`;
}

// Actualizar display
function updateDisplay() {
    document.getElementById('mine-count').textContent = (totalMines - flagsPlaced).toString().padStart(2, '0');
    document.getElementById('timer').textContent = timer.toString().padStart(3, '0');
    document.getElementById('score').textContent = score;
}

// Configurar event listeners
function setupEventListeners() {
    // Botón de reinicio
    document.getElementById('reset-btn').addEventListener('click', initGame);
    
    // Selector de dificultad
    document.querySelectorAll('.difficulty-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.difficulty-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            initGame();
        });
    });
    
    // Power-ups
    document.getElementById('reveal-powerup').addEventListener('click', () => usePowerUp('reveal'));
    document.getElementById('flag-powerup').addEventListener('click', () => usePowerUp('flag'));
    document.getElementById('safe-powerup').addEventListener('click', () => usePowerUp('safe'));
    
    // Controles de audio
    document.getElementById('music-toggle').addEventListener('click', toggleAudioSetting);
    document.getElementById('sound-toggle').addEventListener('click', toggleAudioSetting);
    document.getElementById('effects-toggle').addEventListener('click', toggleAudioSetting);
}

// Obtener dificultad actual
function getCurrentDifficulty() {
    const activeBtn = document.querySelector('.difficulty-btn.active');
    return activeBtn ? activeBtn.dataset.difficulty : 'easy';
}

// Usar power-up
function usePowerUp(type) {
    if (gameOver || !gameStarted) return;
    
    const powerUpBtn = document.getElementById(`${type}-powerup`);
    const cost = parseInt(powerUpBtn.dataset.cost);
    
    if (score < cost) {
        alert(`No tienes suficientes puntos. Necesitas ${cost} puntos.`);
        return;
    }
    
    score -= cost;
    updateDisplay();
    
    if (audioEnabled) {
        playSound('powerup-sound');
    }
    
    switch(type) {
        case 'reveal':
            useRevealPowerUp();
            break;
        case 'flag':
            useFlagPowerUp();
            break;
        case 'safe':
            useSafePowerUp();
            break;
    }
    
    // Efecto visual
    if (effectsEnabled) {
        createPowerUpEffect(type);
    }
}

// Power-up: Revelar una celda aleatoria segura
function useRevealPowerUp() {
    // Encontrar celdas no reveladas que no sean minas
    const safeCells = [];
    
    for (let row = 0; row < boardSize; row++) {
        for (let col = 0; col < boardSize; col++) {
            if (!gameBoard[row][col].isRevealed && 
                !gameBoard[row][col].isFlagged && 
                !gameBoard[row][col].isMine) {
                safeCells.push({row, col});
            }
        }
    }
    
    if (safeCells.length > 0) {
        const randomCell = safeCells[Math.floor(Math.random() * safeCells.length)];
        revealCell(randomCell.row, randomCell.col);
    }
}

// Power-up: Colocar banderas automáticamente
function useFlagPowerUp() {
    // Encontrar minas no marcadas
    for (let i = 0; i < 3; i++) {
        const unflaggedMines = minePositions.filter(pos => 
            !gameBoard[pos.row][pos.col].isFlagged
        );
        
        if (unflaggedMines.length > 0) {
            const mine = unflaggedMines[Math.floor(Math.random() * unflaggedMines.length)];
            if (!gameBoard[mine.row][mine.col].isRevealed) {
                gameBoard[mine.row][mine.col].isFlagged = true;
                flagsPlaced++;
                updateCell(mine.row, mine.col);
            }
        }
    }
    
    updateDisplay();
}

// Power-up: Revelar un área segura
function useSafePowerUp() {
    // Encontrar una celda segura y revelar sus alrededores
    const safeCells = [];
    
    for (let row = 0; row < boardSize; row++) {
        for (let col = 0; col < boardSize; col++) {
            if (!gameBoard[row][col].isRevealed && 
                !gameBoard[row][col].isFlagged && 
                !gameBoard[row][col].isMine &&
                gameBoard[row][col].neighborMines === 0) {
                safeCells.push({row, col});
            }
        }
    }
    
    if (safeCells.length > 0) {
        const randomCell = safeCells[Math.floor(Math.random() * safeCells.length)];
        
        // Revelar área 3x3
        for (let r = Math.max(0, randomCell.row - 1); r <= Math.min(boardSize - 1, randomCell.row + 1); r++) {
            for (let c = Math.max(0, randomCell.col - 1); c <= Math.min(boardSize - 1, randomCell.col + 1); c++) {
                if (!gameBoard[r][c].isRevealed && !gameBoard[r][c].isFlagged) {
                    revealCell(r, c);
                }
            }
        }
    }
}

// Alternar configuración de audio
function toggleAudioSetting(e) {
    const button = e.target.closest('.audio-btn');
    button.classList.toggle('active');
    
    const id = button.id;
    
    switch(id) {
        case 'music-toggle':
            // En una implementación real, aquí controlaríamos la música de fondo
            break;
        case 'sound-toggle':
            audioEnabled = button.classList.contains('active');
            break;
        case 'effects-toggle':
            effectsEnabled = button.classList.contains('active');
            break;
    }
}

// Reproducir sonido
function playSound(soundId) {
    const sound = document.getElementById(soundId);
    if (sound) {
        sound.currentTime = 0;
        sound.play().catch(e => console.log("Error reproduciendo sonido:", e));
    }
}

// Crear partículas de fondo
function createParticles() {
    const particlesContainer = document.getElementById('particles-canvas');
    
    for (let i = 0; i < 50; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        
        // Posición aleatoria
        const left = Math.random() * 100;
        const size = Math.random() * 3 + 1;
        const opacity = Math.random() * 0.5 + 0.2;
        const duration = Math.random() * 10 + 5;
        
        particle.style.left = `${left}%`;
        particle.style.width = `${size}px`;
        particle.style.height = `${size}px`;
        particle.style.opacity = opacity;
        particle.style.animationDuration = `${duration}s`;
        particle.style.animationDelay = `${Math.random() * 5}s`;
        
        particlesContainer.appendChild(particle);
    }
}

// Efectos visuales
function createRevealEffect(row, col) {
    const cellElement = document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
    cellElement.classList.add('reveal-animation');
    
    setTimeout(() => {
        cellElement.classList.remove('reveal-animation');
    }, 300);
}

function createFlagEffect(row, col) {
    const cellElement = document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
    
    // Crear partículas de bandera
    for (let i = 0; i < 5; i++) {
        createParticleAtCell(cellElement, '#ffd700');
    }
}

function createExplosionEffect(row, col) {
    const cellElement = document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
    
    // Crear partículas de explosión
    for (let i = 0; i < 15; i++) {
        createParticleAtCell(cellElement, '#ff0000');
    }
}

function createWinEffect() {
    const gameBoardElement = document.getElementById('game-board');
    
    // Crear partículas de celebración
    for (let i = 0; i < 30; i++) {
        setTimeout(() => {
            const x = Math.random() * gameBoardElement.clientWidth;
            const y = Math.random() * gameBoardElement.clientHeight;
            createParticleAtPosition(x, y, '#00ff9d');
        }, i * 50);
    }
}

function createPowerUpEffect(type) {
    const colors = {
        reveal: '#00f3ff',
        flag: '#ffd700',
        safe: '#00ff9d'
    };
    
    const gameBoardElement = document.getElementById('game-board');
    const color = colors[type] || '#ff00ff';
    
    // Crear partículas de power-up
    for (let i = 0; i < 10; i++) {
        setTimeout(() => {
            const x = Math.random() * gameBoardElement.clientWidth;
            const y = Math.random() * gameBoardElement.clientHeight;
            createParticleAtPosition(x, y, color);
        }, i * 50);
    }
}

// Crear partícula en una posición específica
function createParticleAtCell(cellElement, color) {
    const rect = cellElement.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    
    createParticleAtPosition(x, y, color);
}

function createParticleAtPosition(x, y, color) {
    const particle = document.createElement('div');
    particle.style.position = 'fixed';
    particle.style.width = '5px';
    particle.style.height = '5px';
    particle.style.backgroundColor = color;
    particle.style.borderRadius = '50%';
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    particle.style.pointerEvents = 'none';
    particle.style.zIndex = '1000';
    particle.style.boxShadow = `0 0 10px ${color}`;
    
    document.body.appendChild(particle);
    
    // Animación
    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 3;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    
    let opacity = 1;
    const fadeInterval = setInterval(() => {
        opacity -= 0.05;
        particle.style.opacity = opacity;
        
        x += vx;
        y += vy;
        particle.style.left = `${x}px`;
        particle.style.top = `${y}px`;
        
        if (opacity <= 0) {
            clearInterval(fadeInterval);
            particle.remove();
        }
    }, 30);
}
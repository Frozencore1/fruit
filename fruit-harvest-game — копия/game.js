class FruitHarvestGame {
    constructor() {
        // --- 1. Инициализация DOM и Canvas ---
        this.canvas = document.getElementById('game-canvas');
        if (!this.canvas) {
            console.error('Критическая ошибка: HTML-элемент game-canvas не найден.');
            return;
        }
        this.ctx = this.canvas.getContext('2d');
        
        this.width = 800;
        this.height = 600;

        // --- 2. Экраны и UI (Инициализация) ---
        this.screens = {
            'menu': document.getElementById('menu-screen'),
            'game': document.getElementById('game-screen'),
            'pause': document.getElementById('pause-screen'),
            'gameover': document.getElementById('gameover-screen'),
            'howtoplay': document.getElementById('how-to-play-screen') 
        };
        this.ui = {
            score: document.getElementById('score-value'),
            level: document.getElementById('level-value'),
            lives: document.getElementById('lives-value'),
            finalScore: document.getElementById('final-score-value'),
            highScore: document.getElementById('high-score-value'), 
        };

        // --- 3. Переменные игры ---
        this.gameState = 'menu';
        this.keys = {}; 
        this.fallingObjects = [];
        this.particles = [];
        this.basket = {
            x: 0,
            y: 0,
            width: 0,
            height: 0,
            speed: 0
        };
        this.lastSpawnTime = 0;
        
        // Переменные для Slow Motion
        this.slowMotionActive = false;
        this.originalGameSpeed = 3; 
        
        // Переменные для Музыки
        this.musicPlaying = false;
        this.musicNodes = []; 

        // --- 4. Статистика и БАЛАНС ---
        this.score = 0;
        this.level = 1;
        this.lives = 3;

        // КОНСТАНТЫ БАЛАНСА
        this.BASE_GAME_SPEED = 3; 
        this.SCORE_PER_LEVEL = 150; 
        this.SPEED_INCREMENT = 0.3; 
        this.SPAWN_RATE_DECREMENT = 75; 
        // ✅ ИЗМЕНЕНО: Объекты будут спавниться с самой верхней границы (Y=0)
        this.SPAWN_START_Y = 0; 

        this.gameSpeed = this.BASE_GAME_SPEED; 
        this.spawnRate = 1500; 
        this.highScore = 0; 
        
        // --- 5. Эффекты и ресурсы ---
        this.effects = {}; 
        this.images = {}; 
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        // --- 6. Инициализация ---
        this.loadImages();
        this.setupEventListeners();
        this.loadHighScore(); 

        this.gameLoop();
        
        this.showScreen('menu');
        this.updateUI();
    }

    // =======================================================
    // I. Инициализация и Управление
    // =======================================================

    loadImages() {
        const assets = [
            { name: 'basket', src: 'assets/sprites/basket.png' },
            { name: 'apple', src: 'assets/sprites/apple.png' },
            { name: 'rock', src: 'assets/sprites/rock.png' },
            { name: 'orange', src: 'assets/sprites/orange.png' }, 
            { name: 'banana', src: 'assets/sprites/banana.png' },
            { name: 'crystal', src: 'assets/sprites/crystal.png' }, 
            { name: 'background_tree', src: 'assets/sprites/background_tree.png' }, 
        ];

        let loadedCount = 0;
        assets.forEach(asset => {
            const img = new Image();
            img.src = asset.src;
            img.onload = () => {
                this.images[asset.name] = img;
                loadedCount++;
                if (loadedCount === assets.length) {
                    console.log('Все изображения загружены.');
                }
            };
            img.onerror = () => {
                   console.warn(`Ошибка загрузки изображения: ${asset.src}. Будет использован запасной цвет.`);
            };
        });
    }

    setupEventListeners() {
        window.addEventListener('resize', this.resize.bind(this));
        document.addEventListener('keydown', this.handleKeyDown.bind(this));
        document.addEventListener('keyup', this.handleKeyUp.bind(this));
        
        // Кнопки меню
        document.getElementById('start-btn')?.addEventListener('click', () => this.startGame());
        document.getElementById('pause-resume-btn')?.addEventListener('click', () => this.pauseGame());
        document.getElementById('gameover-restart-btn')?.addEventListener('click', () => this.startGame());

        // Кнопки инструкций
        document.getElementById('instructions-btn')?.addEventListener('click', () => this.showScreen('howtoplay'));
        document.getElementById('instructions-back-btn')?.addEventListener('click', () => this.showScreen('menu'));

        // Мобильное управление
        document.getElementById('left-btn')?.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.keys['ArrowLeft'] = true;
        });
        document.getElementById('left-btn')?.addEventListener('touchend', () => {
            this.keys['ArrowLeft'] = false;
        });
        document.getElementById('right-btn')?.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.keys['ArrowRight'] = true;
        });
        document.getElementById('right-btn')?.addEventListener('touchend', () => {
            this.keys['ArrowRight'] = false;
        });
        
        this.resize();
    }

    resize() {
        const container = document.getElementById('game-container');
        
        this.width = container.clientWidth;
        this.canvas.height = container.clientHeight; 
        this.canvas.width = this.width;
        this.height = this.canvas.height;
        
        this.basket.width = this.width * 0.1;
        this.basket.height = this.width * 0.1;
        this.basket.y = this.height - this.basket.height - (this.height * 0.03); 
        this.basket.speed = this.width * 0.015;
        
        if (this.basket.x === 0) { 
             this.basket.x = (this.width / 2) - (this.basket.width / 2);
        }
        
        this.updateUI(); 
    }

    handleKeyDown(e) {
        if (e.code === 'Space' && this.gameState === 'playing') {
            this.pauseGame();
        } else if (e.code === 'Space' && (this.gameState === 'menu' || this.gameState === 'gameover')) {
            this.startGame();
        }
        this.keys[e.code] = true;
    }

    handleKeyUp(e) {
        this.keys[e.code] = false;
    }
    
    // =======================================================
    // II. Игровой цикл и управление состоянием
    // =======================================================

    gameLoop() {
        requestAnimationFrame(this.gameLoop.bind(this));

        if (this.gameState === 'playing') {
            this.update();
            this.draw();
        } else if (this.gameState !== 'menu' && this.gameState !== 'howtoplay') {
            this.drawBackground();
            this.drawObjects(); 
        }
    }

    startGame() {
        this.gameState = 'playing';
        
        this.score = 0;
        this.level = 1;
        this.lives = 3;
        this.gameSpeed = this.BASE_GAME_SPEED; 
        this.spawnRate = 1500;
        this.fallingObjects = [];
        this.particles = [];
        this.effects = {};
        
        this.basket.x = (this.width / 2) - (this.basket.width / 2); 

        this.showScreen('game');
        this.updateUI();
        
        this.playBackgroundMusic(); 
    }

    pauseGame() {
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
            this.showScreen('pause');
        } else if (this.gameState === 'paused') {
            this.gameState = 'playing';
            this.showScreen('game');
        }
    }

    gameOver() {
        this.gameState = 'gameover';
        this.playSound('gameover');
        
        this.musicPlaying = false; 
        
        if (this.score > this.highScore) {
            this.highScore = this.score;
            this.saveHighScore();
        }

        this.showScreen('gameover');
        this.updateUI(); 
    }
    
    showScreen(screenName) {
        Object.values(this.screens).forEach(screen => {
            if (screen) { 
                screen.classList.add('hidden');
            }
        });

        const screen = this.screens[screenName];
        if (screen) {
            screen.classList.remove('hidden');
        }
        
        const gameUi = document.getElementById('game-ui');
        if (gameUi) gameUi.style.display = (screenName !== 'menu' && screenName !== 'howtoplay') ? 'flex' : 'none';
        
        const mobileControls = document.getElementById('mobile-controls');
        const isMobile = window.matchMedia("(max-width: 850px)").matches;
        if (mobileControls) mobileControls.style.display = (screenName === 'playing' && isMobile) ? 'flex' : 'none';
    }

    // =======================================================
    // III. Обновление (Update)
    // =======================================================

    update() {
        this.updateBasketPosition();
        this.updateSpawner();
        this.updateObjects();
        this.updateParticles();
    }

    updateBasketPosition() {
        if (this.keys['ArrowLeft'] || this.keys['KeyA']) {
            this.basket.x -= this.basket.speed;
        }
        if (this.keys['ArrowRight'] || this.keys['KeyD']) {
            this.basket.x += this.basket.speed;
        }
        
        if (this.basket.x < 0) {
            this.basket.x = 0;
        }
        if (this.basket.x + this.basket.width > this.width) {
            this.basket.x = this.width - this.basket.width;
        }
    }

    updateSpawner() {
        const now = Date.now();
        if (now - this.lastSpawnTime > this.spawnRate) {
            this.spawnObject();
            this.lastSpawnTime = now;
        }
    }

    spawnObject() {
        const types = [
            { name: 'apple', score: 10, color: '#8BC34A', isGood: true, type: 'fruit' },
            { name: 'banana', score: 15, color: '#FFE66D', isGood: true, type: 'fruit' },
            { name: 'orange', score: 10, color: '#FFA500', isGood: true, type: 'fruit' },
            { name: 'rock', score: 0, color: '#666666', isGood: false, type: 'bad' },
            { name: 'crystal', score: 0, color: '#00FFFF', isGood: true, type: 'bonus' }
        ];
        
        const bonusChance = Math.random(); 
        let type;

        if (bonusChance < 0.03) { 
            type = types[4];
        } else if (bonusChance < 0.33) { 
            type = types[3];
        } else { 
            const fruitIndex = Math.floor(Math.random() * 3);
            type = types[fruitIndex];
        }
        
        const size = this.width * 0.05 + Math.random() * this.width * 0.03; 
        const x = Math.random() * (this.width - size);
        const speed = Math.random() * 1.5 + 0.5 + (this.level * 0.1); 

        // ИСПОЛЬЗУЕМ НОВУЮ КОНСТАНТУ СПАУНА (Y=0)
        const startY = this.SPAWN_START_Y; 
        
        this.fallingObjects.push({
            x: x,
            // Объект появляется немного выше точки спауна
            y: startY - size, 
            width: size,
            height: size,
            speed: speed,
            angle: Math.random() * 2 * Math.PI, 
            rotationSpeed: (Math.random() - 0.5) * 0.05, 
            ...type
        });
    }

    updateObjects() {
        for (let i = this.fallingObjects.length - 1; i >= 0; i--) {
            const obj = this.fallingObjects[i];

            obj.y += this.gameSpeed; 
            obj.y += obj.speed;      
            
            obj.angle += obj.rotationSpeed; 

            // Проверка столкновения
            const collision = 
                obj.x < this.basket.x + this.basket.width &&
                obj.x + obj.width > this.basket.x &&
                obj.y + obj.height > this.basket.y &&
                obj.y < this.basket.y + this.basket.height; 

            if (collision) {
                this.createParticles(obj.x + obj.width / 2, obj.y + obj.height / 2, obj.color, 10);

                if (obj.isGood) {
                    if (obj.type === 'bonus') { 
                        this.activateSlowMotion(5000); 
                        this.playSound('bonus');
                    } else { 
                        this.score += obj.score;
                        this.playSound('catch');
                        
                        if (this.score >= this.level * this.SCORE_PER_LEVEL) { 
                            this.level++;
                            this.gameSpeed += this.SPEED_INCREMENT; 
                            this.spawnRate = Math.max(500, this.spawnRate - this.SPAWN_RATE_DECREMENT); 
                            this.addEffect('pulse');
                        }
                    }
                    
                } else { 
                    this.lives--;
                    this.addEffect('shake');
                    this.playSound('hit');
                }

                this.fallingObjects.splice(i, 1);
                continue; 
            } 
            
            // Если объект пролетел мимо
            if (obj.y > this.canvas.height) {
                if (obj.isGood && obj.type !== 'bonus') { 
                    this.lives--;
                    this.addEffect('shake');
                    this.playSound('hit');
                }

                this.fallingObjects.splice(i, 1);
            }
        }
        
        if (this.lives <= 0) {
            this.gameOver();
            return; 
        }

        this.updateUI(); 
    }

    updateParticles() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.1; 
            p.life--;

            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }
    
    // =======================================================
    // IV. Отрисовка (Draw)
    // =======================================================

    draw() {
        this.drawBackground();
        this.drawObjects();
        this.drawBasket();
        this.drawParticles();
        this.applyEffects();
    }
    
    drawBackground() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        // 1. Рисуем градиент неба
        const gradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
        gradient.addColorStop(0, '#87CEEB'); 
        gradient.addColorStop(1, '#E0F7FF'); 
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.width, this.height);
        
        // 2. Рисуем спрайт дерева/кустов с сохранением пропорций
        const treeImg = this.images['background_tree'];
        if (treeImg) {
            const aspectRatio = treeImg.width / treeImg.height;
            let newHeight = this.width / aspectRatio; 
            
            this.ctx.drawImage(treeImg, 0, 0, this.width, newHeight);
            
            // ✅ ОВЕРЛЕЙ ДЛЯ КОНТРАСТА (Затемнение)
            this.ctx.save();
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; // Черный цвет с прозрачностью 30%
            this.ctx.fillRect(0, 0, this.width, this.height);
            this.ctx.restore();
        }
    }

    drawBasket() {
        this.ctx.save();
        
        const basketImg = this.images['basket'];
        if (basketImg) {
            this.ctx.drawImage(basketImg, this.basket.x, this.basket.y, this.basket.width, this.basket.height);
        } else {
            this.ctx.fillStyle = '#A0522D';
            this.ctx.fillRect(this.basket.x, this.basket.y, this.basket.width, this.basket.height);
        }
        this.ctx.restore();
    }

    drawObjects() {
        this.fallingObjects.forEach(obj => {
            this.ctx.save();
            
            const centerX = obj.x + obj.width / 2;
            const centerY = obj.y + obj.height / 2;
            
            this.ctx.translate(centerX, centerY);
            
            this.ctx.rotate(obj.angle); 
            
            const img = this.images[obj.name];
            if (img) {
                this.ctx.drawImage(img, -obj.width / 2, -obj.height / 2, obj.width, obj.height);
            } else {
                // Запасная отрисовка (круг)
                this.ctx.beginPath();
                this.ctx.arc(0, 0, obj.width / 2, 0, Math.PI * 2);
                this.ctx.fillStyle = obj.color;
                this.ctx.fill();
            }
            
            this.ctx.restore();
        });
    }

    drawParticles() {
        this.particles.forEach(p => {
            this.ctx.fillStyle = p.color;
            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }
    
    applyEffects() {
        const container = document.getElementById('game-container');
        if (!container) return; 

        if (this.effects['shake']) {
            container.classList.add('shake');
            delete this.effects['shake'];
        } else {
            container.classList.remove('shake');
        }

        if (this.effects['pulse']) {
            container.classList.add('pulse');
            setTimeout(() => container.classList.remove('pulse'), 500); 
            delete this.effects['pulse'];
        }
    }


    // =======================================================
    // V. Вспомогательные функции (Музыка, Звуки, Slow Motion)
    // =======================================================
    
    playBackgroundMusic() {
        if (this.musicPlaying || !this.audioCtx) return;
        this.musicPlaying = true;
        
        const frequencies = [130.81, 196]; 
        const tempo = 60 / 120; 

        let time = this.audioCtx.currentTime;

        this.musicNodes = []; 

        for (let i = 0; i < 4; i++) { 
            frequencies.forEach(freq => {
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();

                osc.type = 'sawtooth'; 
                osc.frequency.setValueAtTime(freq, time);
                
                gain.gain.setValueAtTime(0.0001, time);
                gain.gain.exponentialRampToValueAtTime(0.05, time + 0.1); 
                gain.gain.exponentialRampToValueAtTime(0.0001, time + tempo - 0.05);

                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                
                osc.start(time);
                osc.stop(time + tempo);
                
                this.musicNodes.push(osc);
                time += tempo;
            });
        }

        const loopDuration = time - this.audioCtx.currentTime;
        setTimeout(() => {
            if (this.gameState === 'playing' || this.gameState === 'paused') {
                this.musicPlaying = false; 
                this.playBackgroundMusic(); 
            }
        }, loopDuration * 1000); 
    }

    activateSlowMotion(duration) {
        const container = document.getElementById('game-container');
        const indicator = document.getElementById('bonus-indicator'); 
        
        if (this.slowMotionActive || !container || !indicator) return;

        this.slowMotionActive = true;
        this.originalGameSpeed = this.gameSpeed;
        
        this.gameSpeed = Math.max(1, this.gameSpeed * 0.25);
        
        container.classList.add('slow-motion-active');
        indicator.classList.remove('hidden'); 

        setTimeout(() => {
            this.gameSpeed = this.originalGameSpeed;
            this.slowMotionActive = false;
            
            container.classList.remove('slow-motion-active');
            indicator.classList.add('hidden'); 
        }, duration);
    }

    updateUI() {
        if (this.ui.score) this.ui.score.textContent = this.score;
        if (this.ui.level) this.ui.level.textContent = this.level;
        if (this.ui.lives) this.ui.lives.textContent = '❤️'.repeat(this.lives);
        
        const currentHighScoreElement = document.getElementById('high-score-value');
        if (currentHighScoreElement) currentHighScoreElement.textContent = this.highScore;

        if (this.ui.finalScore) this.ui.finalScore.textContent = this.score;
    }

    createParticles(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 5 + 1;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color: color,
                radius: Math.random() * 3 + 1,
                life: 30
            });
        }
    }
    
    addEffect(name) {
        this.effects[name] = true;
    }

    playSound(type) {
        if (!this.audioCtx) return; 
        
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        
        switch(type) {
            case 'catch':
                osc.frequency.setValueAtTime(880, this.audioCtx.currentTime);
                gain.gain.setValueAtTime(0.5, this.audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.15);
                break;
            case 'hit':
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(150, this.audioCtx.currentTime);
                gain.gain.setValueAtTime(0.7, this.audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.2);
                break;
            case 'bonus': 
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(1000, this.audioCtx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(2000, this.audioCtx.currentTime + 0.1);
                gain.gain.setValueAtTime(0.6, this.audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.3);
                break;
            case 'gameover':
                osc.type = 'square';
                osc.frequency.setValueAtTime(220, this.audioCtx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(110, this.audioCtx.currentTime + 0.5);
                gain.gain.setValueAtTime(0.8, this.audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.6);
                break;
        }

        osc.start();
        osc.stop(this.audioCtx.currentTime + 0.6);
    }
    
    // =======================================================
    // VI. Локальное хранение (Local Storage)
    // =======================================================
    
    loadHighScore() {
        const storedScore = localStorage.getItem('fruitHarvestHighScore');
        this.highScore = storedScore ? parseInt(storedScore) : 0;
    }
    
    saveHighScore() {
        localStorage.setItem('fruitHarvestHighScore', this.highScore.toString());
    }
}

// Запуск игры после загрузки DOM
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        window.game = new FruitHarvestGame();
    }, 0);
});
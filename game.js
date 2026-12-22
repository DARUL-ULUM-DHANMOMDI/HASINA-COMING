/* =========================================================
   শেখের বেটি — Fixed Audio & Smooth Dino-style Runner
   1. পেজ খুললেই start.mp3 অটো-প্লে হওয়ার চেষ্টা করবে।
   2. নগদে চালু না হলে START বাটনে ক্লিক করলেই আগে start.mp3 বাজবে,
      আর শেষ হওয়া মাত্রই অটো bgm.mp3 চালু হবে।
   3. আগে অটো বেজে গিয়ে থাকলে START চাপলে সরাসরি bgm.mp3 চালু হবে।
   4. পুলিশ এলে bgm.mp3 পজ -> police_alert.mp3 -> আবার bgm.mp3
   5. কাঁটাতারে লাগলে bgm বন্ধ -> fence_hit.mp3 -> gameover.mp3
   ========================================================= */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const startScreen    = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const scoreEl        = document.getElementById('score');
const highScoreEl    = document.getElementById('highScore');
const finalScoreEl   = document.getElementById('finalScore');
const bestMsgEl      = document.getElementById('bestMsg');
const startBtn       = document.getElementById('startBtn');
const retryBtn       = document.getElementById('retryBtn');
const muteBtn        = document.getElementById('muteBtn');

/* ================= CHARACTER ================= */
const characterImg = new Image();
characterImg.src = 'character.png';

/* ================= SMART AUDIO SYSTEM (FIXED) ================= */
let isMuted = false;
let audioUnlocked = false;
let startVoicePlayed = false;
let isVoicePlaying = false;

const bgm = new Audio('bgm.mp3');
bgm.loop = true;
bgm.volume = 0.6;
bgm.preload = 'auto';

const sfx = {
    start:    new Audio('start.mp3'),
    police:   new Audio('police_alert.mp3'),
    fenceHit: new Audio('fence_hit.mp3'),
    gameover: new Audio('gameover.mp3')
};

Object.values(sfx).forEach(a => {
    a.preload = 'auto';
    a.volume = 1.0;
});

function unlockAllAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
}

function tryAutoPlayStartVoice() {
    if (startVoicePlayed || isMuted || gameState !== 'start') return;

    sfx.start.currentTime = 0;
    const p = sfx.start.play();
    if (p !== undefined) {
        p.then(() => {
            startVoicePlayed = true;
            audioUnlocked = true;
        }).catch(() => {
            // ব্রাউজার অটো-প্লে আটকে দিলে START বাটনে বা স্ক্রিনে ক্লিক করলে বাজবে
        });
    }
}

window.addEventListener('load', tryAutoPlayStartVoice);
window.addEventListener('DOMContentLoaded', tryAutoPlayStartVoice);

['pointerdown', 'touchstart', 'click', 'keydown'].forEach(evt => {
    document.addEventListener(evt, () => {
        unlockAllAudio();
        if (gameState === 'start' && !startVoicePlayed) {
            tryAutoPlayStartVoice();
        }
    }, { once: true, passive: true });
});

function stopAllVoices() {
    Object.values(sfx).forEach(a => {
        a.pause();
        a.currentTime = 0;
        a.onended = null;
        a.onerror = null;
    });
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    isVoicePlaying = false;
}

function playVoice(audioKey, fallbackText, onComplete) {
    if (isMuted) {
        if (onComplete) onComplete();
        return;
    }

    stopAllVoices();
    isVoicePlaying = true;
    if (!bgm.paused) bgm.pause();

    const audio = sfx[audioKey];
    let finished = false;

    const finish = () => {
        if (finished) return;
        finished = true;
        isVoicePlaying = false;
        if (onComplete) {
            onComplete();
        } else if (gameState === 'playing' && !isMuted) {
            bgm.play().catch(() => {});
        }
    };

    if (audio) {
        audio.currentTime = 0;
        audio.onended = finish;
        audio.onerror = () => speak(fallbackText, finish);
        const p = audio.play();
        if (p !== undefined) {
            p.catch(() => speak(fallbackText, finish));
        }
    } else {
        speak(fallbackText, finish);
    }
}

function speak(text, onComplete) {
    if (isMuted || !('speechSynthesis' in window)) {
        if (onComplete) onComplete();
        return;
    }
    try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const voices = speechSynthesis.getVoices();
        const bnVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('bn'));
        if (bnVoice) u.voice = bnVoice;
        u.lang = 'bn-BD'; u.rate = 1.05; u.pitch = 1.1; u.volume = 1;
        u.onend = () => { if (onComplete) onComplete(); };
        u.onerror = () => { if (onComplete) onComplete(); };
        speechSynthesis.speak(u);
    } catch (e) {
        if (onComplete) onComplete();
    }
}

if ('speechSynthesis' in window) {
    speechSynthesis.getVoices();
    speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();
}

muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
    isMuted = !isMuted;
    muteBtn.textContent = isMuted ? '🔇' : '🔊';
    if (isMuted) {
        bgm.pause();
        stopAllVoices();
    } else if (gameState === 'playing' && !isVoicePlaying) {
        bgm.play().catch(() => {});
    } else if (gameState === 'start') {
        tryAutoPlayStartVoice();
    }
});

/* ================= SVG OBSTACLES ================= */
function svgToImage(svg) {
    const img = new Image();
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
    return img;
}

const kataImg = svgToImage(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120">
  <defs>
    <linearGradient id="spikeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ff5252"/><stop offset="50%" stop-color="#d32f2f"/><stop offset="100%" stop-color="#8b0000"/>
    </linearGradient>
    <linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#bdbdbd"/><stop offset="50%" stop-color="#ffffff"/><stop offset="100%" stop-color="#757575"/>
    </linearGradient>
  </defs>
  <polygon points="10,120 30,10 50,120" fill="url(#spikeGrad)" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
  <polygon points="35,120 55,0 75,120" fill="url(#spikeGrad)" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
  <polygon points="60,120 80,15 95,120" fill="url(#spikeGrad)" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
  <rect x="5" y="100" width="90" height="20" rx="4" fill="url(#metalGrad)" stroke="#000" stroke-width="3"/>
</svg>`);

const wireFenceImg = svgToImage(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70">
  <rect x="60" y="0" width="20" height="14" fill="#555" stroke="#000" stroke-width="2"/>
  <rect x="4" y="12" width="132" height="10" rx="3" fill="#78909c" stroke="#000" stroke-width="3"/>
  <line x1="18" y1="22" x2="18" y2="66" stroke="#37474f" stroke-width="4"/>
  <line x1="46" y1="22" x2="46" y2="66" stroke="#37474f" stroke-width="4"/>
  <line x1="70" y1="22" x2="70" y2="66" stroke="#37474f" stroke-width="4"/>
  <line x1="94" y1="22" x2="94" y2="66" stroke="#37474f" stroke-width="4"/>
  <line x1="122" y1="22" x2="122" y2="66" stroke="#37474f" stroke-width="4"/>
  <circle cx="18" cy="40" r="4" fill="#ff5252" stroke="#000" stroke-width="1.5"/>
  <circle cx="46" cy="50" r="4" fill="#ff5252" stroke="#000" stroke-width="1.5"/>
  <circle cx="70" cy="38" r="4" fill="#ff5252" stroke="#000" stroke-width="1.5"/>
  <circle cx="94" cy="52" r="4" fill="#ff5252" stroke="#000" stroke-width="1.5"/>
  <circle cx="122" cy="42" r="4" fill="#ff5252" stroke="#000" stroke-width="1.5"/>
  <line x1="10" y1="64" x2="130" y2="64" stroke="#37474f" stroke-width="3"/>
</svg>`);

const policeImg = svgToImage(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 190">
  <circle cx="60" cy="34" r="20" fill="#d7a37a" stroke="#000" stroke-width="3"/>
  <path d="M40,28 Q60,4 80,28 L80,36 L40,36 Z" fill="#1a237e" stroke="#000" stroke-width="3"/>
  <rect x="40" y="34" width="40" height="6" fill="#0d134a" stroke="#000" stroke-width="2"/>
  <circle cx="60" cy="22" r="4" fill="#ffd700" stroke="#000" stroke-width="1.5"/>
  <circle cx="53" cy="37" r="2.3" fill="#000"/>
  <circle cx="67" cy="37" r="2.3" fill="#000"/>
  <path d="M53,45 Q60,49 67,45" stroke="#000" stroke-width="2.3" fill="none"/>
  <rect x="38" y="54" width="44" height="68" rx="6" fill="#1e3a8a" stroke="#000" stroke-width="3"/>
  <rect x="38" y="104" width="44" height="8" fill="#000"/>
  <rect x="44" y="122" width="12" height="46" fill="#0d134a" stroke="#000" stroke-width="3"/>
  <rect x="64" y="122" width="12" height="46" fill="#0d134a" stroke="#000" stroke-width="3"/>
  <rect x="78" y="60" width="16" height="10" fill="#1e3a8a" stroke="#000" stroke-width="2"/>
  <rect x="88" y="40" width="8" height="70" fill="#8d6e63" stroke="#000" stroke-width="2"/>
</svg>`);

/* ================= RESPONSIVE ================= */
let W = 0, H = 0, groundY = 0, scale = 1, ceilingY = 0;

function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundY = H * 0.78;
    ceilingY = H * 0.14;
    scale = Math.max(0.65, Math.min(W / 800, 1.2));
}
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 250));

/* ================= GAME STATE ================= */
let gameState = 'start', score = 0;
let highScore = parseInt(localStorage.getItem('bd16HighScore') || '0');
let gameSpeed = 3.5, obstacles = [], obstacleTimer = 0, frameCount = 0;
let scoreTimer = 0, currentLevel = 'easy', levelBanner = 0;

/* ================= PLAYER ================= */
const player = { x: 0, y: 0, width: 56, height: 68, velocityY: 0, jumping: false, flying: false, flyTimer: 0, baseY: 0 };

function resetPlayer() {
    player.x = W * 0.14;
    player.width = 56 * scale; player.height = 68 * scale;
    player.baseY = groundY - player.height; player.y = player.baseY;
    player.velocityY = 0; player.jumping = false; player.flying = false; player.flyTimer = 0;
}

/* ================= SPAWN ================= */
function spawnObstacle() {
    const roll = Math.random();
    if (score < 150) { spawnKata(); return; }
    if (score < 350) { if (roll < 0.65) spawnKata(); else spawnWireFence(); return; }
    if (roll < 0.42) spawnKata(); else if (roll < 0.72) spawnWireFence(); else spawnPolice();
}

function spawnKata() {
    const w = (36 + Math.random() * 16) * scale, h = (46 + Math.random() * 18) * scale;
    obstacles.push({ type: 'kata', img: kataImg, x: W + 20, y: groundY - h, width: w, height: h, passed: false });
}

function spawnWireFence() {
    const w = 110 * scale, h = 55 * scale;
    obstacles.push({ type: 'wireFence', img: wireFenceImg, x: W + 20, y: ceilingY + 20 * scale, width: w, height: h, passed: false });
}

function spawnPolice() {
    const w = 70 * scale, h = 110 * scale;
    obstacles.push({ type: 'police', img: policeImg, x: W + 20, y: groundY - h, width: w, height: h, passed: false });
    playVoice('police', 'সাইড দে! পুলিশ দেইখা থামবো না, দেখার সময় নাই!');
}

/* ================= UPDATE ================= */
function update() {
    frameCount++;
    if (player.flying) {
        player.flyTimer--;
        const targetY = ceilingY + 10 * scale;
        if (player.y > targetY) { player.y -= 8 * scale; if (player.y < targetY) player.y = targetY; }
        if (player.flyTimer <= 0) { player.flying = false; player.velocityY = 0; }
    } else {
        player.velocityY += 0.85 * scale; player.y += player.velocityY;
        if (player.y >= player.baseY) { player.y = player.baseY; player.velocityY = 0; player.jumping = false; }
    }

    obstacleTimer++;
    const baseGap = Math.max(60, 130 - gameSpeed * 6);
    if (obstacleTimer >= baseGap) { spawnObstacle(); obstacleTimer = 0; }

    for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i];
        o.x -= gameSpeed * scale;
        const pad = 8 * scale;
        if (player.x + pad < o.x + o.width - pad && player.x + player.width - pad > o.x + pad &&
            player.y + pad < o.y + o.height - pad && player.y + player.height - pad > o.y + pad) {
            gameOver(o.type); return;
        }
        if (!o.passed && o.x + o.width < player.x) { o.passed = true; score += 10; scoreEl.textContent = Math.floor(score); }
        if (o.x + o.width < -100) obstacles.splice(i, 1);
    }

    scoreTimer++;
    if (scoreTimer >= 40) { score += 1; scoreEl.textContent = Math.floor(score); scoreTimer = 0; }
    gameSpeed += ((3.5 + Math.min(score / 100, 10)) - gameSpeed) * 0.008;

    if (levelBanner > 0) levelBanner--;
    if (score >= 350 && currentLevel !== 'hard') { currentLevel = 'hard'; levelBanner = 120; }
    else if (score >= 150 && score < 350 && currentLevel !== 'medium') { currentLevel = 'medium'; levelBanner = 120; }
}

/* ================= DRAW ================= */
let cloudOffset = 0;
function drawClouds() {
    cloudOffset += gameSpeed * 0.12 * scale;
    if (cloudOffset > W + 200) cloudOffset = -200;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    [{ x: 100, y: H * 0.10, s: 1.0 }, { x: 400, y: H * 0.16, s: 0.8 }, { x: 700, y: H * 0.09, s: 1.1 }].forEach(c => {
        const cx = ((c.x - cloudOffset) % (W + 400) + (W + 400)) % (W + 400) - 100;
        const r = 26 * c.s * scale;
        ctx.beginPath();
        ctx.arc(cx, c.y, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.8, c.y - r * 0.3, r * 0.7, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.8, c.y - r * 0.2, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
    });
}

function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#4caf50'; ctx.fillRect(0, groundY, W, H - groundY);
    ctx.fillStyle = '#2e7d32'; ctx.fillRect(0, groundY, W, 4 * scale);

    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    const dotOffset = (frameCount * gameSpeed * scale) % 60;
    for (let x = -dotOffset; x < W; x += 60) ctx.fillRect(x, groundY + 22 * scale, 18 * scale, 3 * scale);

    drawClouds();

    if (characterImg.complete && characterImg.naturalWidth > 0) {
        ctx.drawImage(characterImg, player.x, player.y, player.width, player.height);
    } else {
        ctx.fillStyle = '#006a4e'; ctx.fillRect(player.x, player.y, player.width, player.height);
    }

    if (player.flying) {
        const fx = player.x + player.width * 0.5, fy = player.y + player.height;
        ctx.fillStyle = 'rgba(255,165,0,0.8)';
        ctx.beginPath();
        ctx.moveTo(fx - 6 * scale, fy);
        ctx.lineTo(fx, fy + 20 * scale + Math.random() * 10 * scale);
        ctx.lineTo(fx + 6 * scale, fy);
        ctx.closePath(); ctx.fill();
    }

    obstacles.forEach(o => {
        if (o.img && o.img.complete && o.img.naturalWidth > 0) ctx.drawImage(o.img, o.x, o.y, o.width, o.height);
    });

    if (levelBanner > 0) {
        const txt = currentLevel === 'medium' ? '⚡ MEDIUM LEVEL ⚡' : '🔥 HARD LEVEL 🔥';
        ctx.save(); ctx.globalAlpha = Math.min(1, levelBanner / 60);
        ctx.font = `bold ${32 * scale}px Segoe UI, sans-serif`;
        ctx.fillStyle = '#ffd700'; ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.textAlign = 'center';
        ctx.strokeText(txt, W / 2, H * 0.28); ctx.fillText(txt, W / 2, H * 0.28); ctx.restore();
    }
}

function loop() { if (gameState === 'playing') update(); draw(); requestAnimationFrame(loop); }

/* ================= CONTROLS ================= */
let lastTapTime = 0;
function handleTap(e) {
    if (e) e.preventDefault();
    if (gameState === 'start' || gameState === 'over') { startGame(); return; }
    if (gameState !== 'playing') return;
    const now = Date.now();
    if (now - lastTapTime < 300) {
        player.flying = true; player.flyTimer = 90; player.jumping = false; lastTapTime = 0;
    } else {
        if (!player.flying && !player.jumping) { player.velocityY = -14 * scale; player.jumping = true; }
        lastTapTime = now;
    }
}

startBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); startGame(); });
retryBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); startGame(); });
document.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; handleTap(e); }, { passive: false });
document.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); handleTap(); } });

/* ================= START / GAME OVER ================= */
function startGame() {
    unlockAllAudio();
    gameState = 'playing';
    score = 0; gameSpeed = 3.5; obstacles = []; obstacleTimer = 0;
    scoreTimer = 0; currentLevel = 'easy'; levelBanner = 0; lastTapTime = 0;
    scoreEl.textContent = '0';

    resetPlayer();
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');

    stopAllVoices();
    bgm.pause();
    bgm.currentTime = 0;

    if (!startVoicePlayed && !isMuted) {
        startVoicePlayed = true;
        playVoice('start', 'এইবার বাংলাদেশে ঢুকেই ছাড়বো!', () => {
            if (gameState === 'playing' && !isMuted) {
                bgm.play().catch(() => {});
            }
        });
    } else if (!isMuted) {
        bgm.play().catch(() => {});
    }
}

function gameOver(hitType) {
    gameState = 'over';
    finalScoreEl.textContent = 'Score: ' + Math.floor(score);
    gameOverScreen.classList.remove('hidden');

    bgm.pause();
    bgm.currentTime = 0;
    stopAllVoices();

    if (hitType === 'kata') {
        playVoice('fenceHit', 'হায় হায় রে! কাঁটাতারে ঢুকায়া দিল রে!', () => {
            if (gameState === 'over' && !isMuted) {
                playVoice('gameover', 'ঢুকতে গেছিলাম বাংলাদেশে, ঢুকায়া দিছে অন্যদিকে! আবার ৩১ ডিসেম্বরে ঢুকবো!', () => {});
            }
        });
    } else {
        playVoice('gameover', 'যারে ঢুকায়া দিছে রে! আবার ৩১ ডিসেম্বরে ঢুকবো!', () => {});
    }

    if (score > highScore) {
        highScore = Math.floor(score);
        localStorage.setItem('bd16HighScore', highScore);
        bestMsgEl.textContent = '🏆 NEW HIGH SCORE!';
    } else {
        bestMsgEl.textContent = '';
    }
    highScoreEl.textContent = highScore;
}

resizeCanvas();
resetPlayer();
highScoreEl.textContent = highScore;
characterImg.onload = () => resetPlayer();
loop();

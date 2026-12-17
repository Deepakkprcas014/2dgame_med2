
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);

let level = 1;
let score = 0;
let health = 3;
let water = 25;
let playing = false;
let gameOver = false;
let waitingForNextLevel = false;
let lastTime = 0;
let elapsed = 0;
let keys = {};

const player = {
    x: 70,
    y: 360,
    w: 28,
    h: 40,
    vx: 0,
    vy: 0,
    grounded: false
};

let platforms = [];
let gears = [];
let targets = [];
let drain = {x: 820, y: 390, open: false};

const gravity = 900;

const levelPalettes = {
    1: {
        sky: ["#83c9c3", "#d7e7a4"],
        clouds: "#f0f5df",
        mountains: ["#829e79", "#638c69", "#477552", "#326548"]
    },
    2: {
        sky: ["#526d75", "#a9aa78"],
        clouds: "#c5d0c0",
        mountains: ["#718b75", "#587561", "#405e4e", "#30483e"]
    },
    3: {
        sky: ["#566a83", "#c18c70"],
        clouds: "#d9c9b0",
        mountains: ["#8b8172", "#716957", "#595845", "#414632"]
    },
    4: {
        sky: ["#334c59", "#738879"],
        clouds: "#75858a",
        mountains: ["#697a73", "#52695e", "#3d584b", "#2d463b"]
    }
};

const levelConfig = {
    1: {
        startWater: 25,
        riseRate: 1.3,
        drainRate: 18,
        safeWater: 15,
        platforms: [
            {x: 0, y: 450, w: 240, h: 50},
            {x: 280, y: 410, w: 170, h: 90},
            {x: 490, y: 365, w: 170, h: 135},
            {x: 700, y: 420, w: 200, h: 80}
        ],
        gears: [{x: 450, y: 300, angle: 0, speed: 0}],
        targets: [{x: 750, y: 200, active: false}],
        objective: "Rotate the gear and aim the laser at the target. Open the drain!"
    },
    2: {
        startWater: 45,
        riseRate: 5,
        drainRate: 18,
        safeWater: 25,
        platforms: [
            {x: 0, y: 450, w: 240, h: 50},
            {x: 280, y: 410, w: 170, h: 90},
            {x: 490, y: 365, w: 170, h: 135},
            {x: 700, y: 420, w: 200, h: 80}
        ],
        gears: [
            {x: 400, y: 290, angle: 0, speed: 0},
            {x: 550, y: 250, angle: 0, speed: 0}
        ],
        targets: [
            {x: 680, y: 145, active: false},
            {x: 810, y: 260, active: false}
        ],
        objective: "Align both laser targets and open the drainage gate before overflow!"
    },
    3: {
        startWater: 55,
        riseRate: 6.5,
        drainRate: 19,
        safeWater: 28,
        platforms: [
            {x: 0, y: 450, w: 240, h: 50},
            {x: 250, y: 390, w: 170, h: 110},
            {x: 460, y: 340, w: 180, h: 160},
            {x: 680, y: 390, w: 220, h: 110}
        ],
        gears: [
            {x: 390, y: 270, angle: 0, speed: 0},
            {x: 570, y: 220, angle: 0, speed: 0}
        ],
        targets: [
            {x: 680, y: 120, active: false},
            {x: 800, y: 230, active: false}
        ],
        objective: "The monsoon is rising faster. Align both beams, then drain the terraces!"
    },
    4: {
        startWater: 65,
        riseRate: 8,
        drainRate: 20,
        safeWater: 35,
        platforms: [
            {x: 0, y: 450, w: 210, h: 50},
            {x: 240, y: 400, w: 150, h: 100},
            {x: 420, y: 350, w: 150, h: 150},
            {x: 600, y: 400, w: 130, h: 100},
            {x: 760, y: 440, w: 140, h: 60}
        ],
        gears: [
            {x: 350, y: 280, angle: 0, speed: 0},
            {x: 510, y: 230, angle: 0, speed: 0},
            {x: 670, y: 290, angle: 0, speed: 0}
        ],
        targets: [
            {x: 530, y: 120, active: false},
            {x: 790, y: 170, active: false},
            {x: 820, y: 310, active: false}
        ],
        objective: "Final challenge: align three beams and manage the sluice before overflow!"
    }
};

function setupLevel() {
    player.x = 70;
    player.y = 360;
    player.vx = 0;
    player.vy = 0;

    const config = levelConfig[level];
    water = config.startWater;
    elapsed = 0;
    drain.open = false;

    platforms = config.platforms.map(platform => ({...platform}));
    gears = config.gears.map(gear => ({...gear}));
    targets = config.targets.map(target => ({...target}));
    $("objective").textContent = config.objective;

    updateHUD();
}

function startGame() {
    level = 1;
    score = 0;
    health = 3;
    gameOver = false;
    waitingForNextLevel = false;
    playing = true;

    $("menu").classList.add("hidden");

    setupLevel();
}

function updateHUD() {
    $("level").textContent = level;
    $("health").textContent = "❤️".repeat(health);
    $("score").textContent = score;
    $("water").textContent = Math.round(water) + "%";
    $("waterBar").style.width = water + "%";
    $("waterBar").setAttribute("aria-valuenow", Math.round(water));
    $("waterBar").classList.toggle("danger", water >= 75);
    $("waterBar").classList.toggle("draining", drain.open);
}

function distance(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
}

function collision(a, b) {
    return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
    );
}

// PLAYER MOVEMENT
function updatePlayer(dt) {
    player.vx = 0;

    if (keys.ArrowLeft || keys.KeyA) {
        player.vx = -210;
    }

    if (keys.ArrowRight || keys.KeyD) {
        player.vx = 210;
    }

    player.x += player.vx * dt;
    player.x = Math.max(0, Math.min(872, player.x));

    player.vy += gravity * dt;
    player.y += player.vy * dt;

    player.grounded = false;

    platforms.forEach(p => {
        if (
            collision(player, p) &&
            player.vy >= 0 &&
            player.y + player.h - player.vy * dt <= p.y + 8
        ) {
            player.y = p.y - player.h;
            player.vy = 0;
            player.grounded = true;
        }
    });

    if (
        (keys.KeyW || keys.ArrowUp || keys.Space) &&
        player.grounded
    ) {
        player.vy = -420;
        player.grounded = false;
    }

    if (player.y > 540) {
        damagePlayer();
    }
}

// ROTATE GEARS
function rotateGear() {
    if (!playing) return;

    let cx = player.x + player.w / 2;
    let cy = player.y + player.h / 2;

    let gear = gears.find(g =>
        distance(cx, cy, g.x, g.y) < 130
    );

    if (!gear) {
        return;
    }

    const index = gears.indexOf(gear);
    gear.angle += 0.18;

    // Coupled gears rotate in opposite directions.
    if (gears[index + 1]) {
        gears[index + 1].angle -= 0.18;
    }

    score += 5;
}

// LASER ALIGNMENT
function checkLaser(gear, target) {
    const angle = gear.angle - Math.PI / 2;

    const desired = Math.atan2(
        target.y - gear.y,
        target.x - gear.x
    );

    let difference = Math.atan2(
        Math.sin(angle - desired),
        Math.cos(angle - desired)
    );

    return Math.abs(difference) < 0.075;
}

// WATER AND DRAIN
function interact() {
    if (!playing) return;

    let cx = player.x + player.w / 2;
    let cy = player.y + player.h / 2;

    const nearDrain =
        distance(cx, cy, drain.x, drain.y) < 120;

    if (nearDrain) {
        if (!targets.every(target => target.active)) {
            $("objective").textContent =
                "Align every laser target before opening the drain.";
            return;
        }

        drain.open = !drain.open;
        if (drain.open) {
            score += 100;
            $("objective").textContent =
                "Drain open! Keep it open until the water reaches a safe level.";
        } else {
            $("objective").textContent =
                "Drain closed. Reopen it to lower the terrace water.";
        }
        return;
    }

    rotateGear();
}

function updateWater(dt) {
    const config = levelConfig[level];
    water += dt * config.riseRate;
    if (drain.open) {
        water -= dt * config.drainRate;
    }

    water = Math.max(0, Math.min(100, water));

    if (water >= 100) {
        water = config.startWater;
        damagePlayer();
    }
}

// HEALTH
function damagePlayer() {
    health--;

    player.x = 70;
    player.y = 350;
    player.vy = 0;

    if (health <= 0) {
        endGame();
    }
}

function endGame() {
    playing = false;
    gameOver = true;

    showMenu(
        "GAME OVER",
        "The monsoon has overflowed the terraces. Try again!",
        "RESTART"
    );
}

// LEVEL COMPLETION
function checkLevelComplete() {
    const completed = targets.every(t => t.active);
    const safeWater = water <= levelConfig[level].safeWater;

    if (completed && drain.open && safeWater) {
        score += 300;

        if (level < Object.keys(levelConfig).length) {
            const completedLevel = level;
            level++;
            playing = false;
            waitingForNextLevel = true;
            showMenu(
                "LEVEL " + completedLevel + " COMPLETE",
                "The terraces are safe. Continue to the next sluice challenge.",
                "CONTINUE"
            );
        } else {
            playing = false;

            showMenu(
                "🏆 VICTORY!",
                "You restored all four hillside paddy sluice systems!",
                "PLAY AGAIN"
            );
        }
    }
}

function showMenu(title, message, buttonText) {
    $("menuTitle").textContent = title;
    $("menuText").textContent = message;
    $("startButton").textContent = buttonText;
    $("menu").classList.remove("hidden");
}

// BACKGROUND
function drawBackground() {
    const palette = levelPalettes[level];
    let sky = ctx.createLinearGradient(0, 0, 0, 500);
    sky.addColorStop(0, palette.sky[0]);
    sky.addColorStop(1, palette.sky[1]);

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 900, 500);

    // Mountains
    for (let i = 0; i < 4; i++) {
        ctx.fillStyle = palette.mountains[i];

        ctx.beginPath();
        ctx.moveTo(0, 280 + i * 35);

        for (let x = 0; x <= 900; x += 60) {
            ctx.lineTo(
                x,
                150 + Math.sin(x * 0.012 + i) * 40 + i * 45
            );
        }

        ctx.lineTo(900, 500);
        ctx.lineTo(0, 500);
        ctx.fill();
    }

    // Paddy terraces
    for (let i = 0; i < 6; i++) {
        const terraceY = 310 + i * 30;
        ctx.fillStyle = i % 2 ? "#5caa53" : "#76bd58";
        ctx.fillRect(0, terraceY, 900, 25);

        ctx.strokeStyle = "rgba(224, 239, 147, 0.6)";
        ctx.lineWidth = 2;
        for (let x = 35; x < 900; x += 90) {
            ctx.beginPath();
            ctx.moveTo(x, terraceY + 22);
            ctx.quadraticCurveTo(x - 5, terraceY + 10, x - 12, terraceY + 8);
            ctx.moveTo(x, terraceY + 22);
            ctx.quadraticCurveTo(x + 5, terraceY + 10, x + 12, terraceY + 8);
            ctx.stroke();
        }
    }

    // Clouds
    ctx.fillStyle = palette.clouds;

    for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(130 + i * 220, 70, 28, 0, Math.PI * 2);
        ctx.arc(160 + i * 220, 65, 35, 0, Math.PI * 2);
        ctx.arc(190 + i * 220, 75, 25, 0, Math.PI * 2);
        ctx.fill();
    }
}

// PLATFORM DRAWING
function drawPlatforms() {
    platforms.forEach(p => {
        ctx.fillStyle = "#795c3b";
        ctx.fillRect(p.x, p.y, p.w, p.h);

        ctx.fillStyle = "#9cbd61";
        ctx.fillRect(p.x, p.y, p.w, 9);

        ctx.fillStyle = "#4c873e";

        for (let x = p.x + 10; x < p.x + p.w; x += 30) {
            ctx.fillRect(x, p.y + 12, 3, 12);
        }
    });
}

// GEAR DRAWING
function drawGear(g) {
    const radius = 37;

    ctx.save();

    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);

    const gearGradient = ctx.createRadialGradient(-12, -12, 4, 0, 0, radius);
    gearGradient.addColorStop(0, "#ffe28a");
    gearGradient.addColorStop(0.65, "#d7a343");
    gearGradient.addColorStop(1, "#8b5c2a");

    ctx.fillStyle = gearGradient;
    ctx.strokeStyle = "#704b25";
    ctx.lineWidth = 5;
    ctx.shadowColor = "rgba(25, 30, 18, 0.45)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.fillRect(-6, -radius - 5, 12, 18);
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#674522";
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// LASER DRAWING
function drawLaser(gear, target) {
    const angle = gear.angle - Math.PI / 2;

    const hit = checkLaser(gear, target);

    let endX = gear.x + Math.cos(angle) * 450;
    let endY = gear.y + Math.sin(angle) * 450;

    if (hit) {
        endX = target.x;
        endY = target.y;

        if (!target.active) {
            target.active = true;
            score += 150;
        }
    }

    ctx.save();

    ctx.strokeStyle = target.active ? "#7cff80" : "#30f4ff";
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(gear.x, gear.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.restore();
}

// TARGETS
function drawTargets() {
    targets.forEach(t => {
        ctx.save();
        ctx.strokeStyle = t.active ? "#65ff78" : "#ffdc68";
        ctx.lineWidth = 5;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = t.active ? 18 : 8;

        ctx.beginPath();
        ctx.arc(t.x, t.y, 22, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = t.active ? "#65ff78" : "#ffdc68";
        ctx.beginPath();
        ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
}

// WATER
function drawWater() {
    const waterY = 470 - water * 1.2;

    const waterGradient = ctx.createLinearGradient(0, waterY, 0, 500);
    waterGradient.addColorStop(0, "rgba(77, 211, 221, 0.72)");
    waterGradient.addColorStop(1, "rgba(13, 104, 151, 0.9)");
    ctx.fillStyle = waterGradient;
    ctx.fillRect(0, waterY, 900, 500 - waterY);

    ctx.strokeStyle = "#8df3ee";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";

    ctx.beginPath();

    for (let x = 0; x <= 900; x += 10) {
        const y = waterY + Math.sin(x * 0.04 + elapsed * 3) * 3;
        if (x === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    }

    ctx.stroke();
}

// DRAIN
function drawDrain() {
    ctx.fillStyle = "#704c2d";
    ctx.fillRect(drain.x - 15, drain.y - 60, 30, 65);

    ctx.fillStyle = drain.open ? "#63d6a4" : "#b58b4e";

    ctx.fillRect(
        drain.x - 10,
        drain.y - 55 + (drain.open ? 35 : 0),
        20,
        55
    );

    ctx.fillStyle = "white";
    ctx.font = "13px Arial";
    ctx.textAlign = "center";
    ctx.fillText(
        drain.open ? "DRAIN OPEN" : "DRAIN (E)",
        drain.x,
        drain.y - 72
    );
}

// PLAYER
function drawPlayer() {
    ctx.fillStyle = "#263e2c";
    ctx.fillRect(player.x + 5, player.y + 13, 18, 25);

    ctx.fillStyle = "#edbc83";
    ctx.beginPath();
    ctx.arc(
        player.x + 14,
        player.y + 10,
        10,
        0,
        Math.PI * 2
    );
    ctx.fill();

    ctx.fillStyle = "#315e3d";
    ctx.fillRect(player.x + 2, player.y + 1, 25, 6);

    ctx.fillStyle = "#e9c36c";
    ctx.fillRect(player.x + 5, player.y + 38, 8, 4);
    ctx.fillRect(player.x + 17, player.y + 38, 8, 4);
}

// COMPLETE DRAWING
function drawGame() {
    drawBackground();
    drawPlatforms();
    drawWater();

    gears.forEach(g => drawGear(g));

    gears.forEach((g, i) => {
        if (targets[i]) {
            drawLaser(g, targets[i]);
        }
    });

    drawTargets();
    drawDrain();
    drawPlayer();

    ctx.fillStyle = "white";
    ctx.font = "16px Arial";
    ctx.textAlign = "left";
    ctx.fillText("HILLSIDE PADDY SLUICES", 20, 30);

    ctx.fillStyle = "#ffe48b";
    ctx.fillText(
        "TARGETS: " +
        targets.filter(t => t.active).length +
        "/" + targets.length,
        20,
        55
    );

    ctx.fillStyle = water <= levelConfig[level].safeWater ? "#9dffb4" : "#ffe48b";
    ctx.fillText(
        "SAFE WATER: " + levelConfig[level].safeWater + "%  |  DRAIN: " +
        (drain.open ? "OPEN" : "CLOSED"),
        20,
        80
    );
}

// GAME LOOP
function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.033);
    lastTime = timestamp;

    if (playing) {
        elapsed += dt;

        updatePlayer(dt);
        updateWater(dt);

        if (playing) {
            checkLevelComplete();
        }

        updateHUD();
    }

    drawGame();
    requestAnimationFrame(gameLoop);
}

// KEYBOARD CONTROLS
window.addEventListener("keydown", e => {
    keys[e.code] = true;

    if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(e.code)) {
        e.preventDefault();
    }

    if (e.code === "KeyE" && !e.repeat) {
        interact();
    }

    if (e.code === "KeyR" && playing) {
        setupLevel();
    }
});

window.addEventListener("keyup", e => {
    keys[e.code] = false;
});

// MOUSE CONTROL
canvas.addEventListener("click", e => {
    if (!playing) return;

    const rect = canvas.getBoundingClientRect();

    const mx = (e.clientX - rect.left) * 900 / rect.width;
    const my = (e.clientY - rect.top) * 500 / rect.height;

    gears.forEach(g => {
        if (distance(mx, my, g.x, g.y) < 65) {
            g.angle += 0.18;
        }
    });
});

// START BUTTON
$("startButton").addEventListener("click", () => {
    if (waitingForNextLevel) {
        waitingForNextLevel = false;
        $("menu").classList.add("hidden");
        setupLevel();
        playing = true;
        return;
    }

    startGame();
});

// INITIAL SCREEN
setupLevel();
playing = false;

requestAnimationFrame(gameLoop);

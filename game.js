// ============================================================
// WINDBORNE - A Whimsical Adventure Game
// Inspired by Zelda: Breath of the Wild
// ============================================================

// ---- UTILITY: Seeded Random & Noise ----
class SeededRandom {
    constructor(seed) { this.seed = seed; }
    next() {
        this.seed = (this.seed * 16807 + 0) % 2147483647;
        return (this.seed - 1) / 2147483646;
    }
}

function hashNoise(x, y, seed) {
    let n = Math.sin(x * 127.1 + y * 311.7 + seed * 43758.5453) * 43758.5453;
    return n - Math.floor(n);
}

function smoothNoise(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hashNoise(ix, iy, seed), b = hashNoise(ix + 1, iy, seed);
    const c = hashNoise(ix, iy + 1, seed), d = hashNoise(ix + 1, iy + 1, seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function perlinNoise(x, y, seed, octaves = 4) {
    let val = 0, amp = 1, freq = 1, max = 0;
    for (let i = 0; i < octaves; i++) {
        val += smoothNoise(x * freq, y * freq, seed + i * 100) * amp;
        max += amp; amp *= 0.5; freq *= 2;
    }
    return val / max;
}

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function dist(x1, y1, x2, y2) { return Math.sqrt((x2-x1)**2 + (y2-y1)**2); }
function randRange(min, max) { return min + Math.random() * (max - min); }
function randInt(min, max) { return Math.floor(randRange(min, max + 1)); }

// ---- CONSTANTS ----
const TILE_SIZE = 32;
const WORLD_W = 200, WORLD_H = 200;
const TILE = { WATER: 0, SAND: 1, GRASS: 2, FLOWERS: 3, FOREST: 4, MOUNTAIN: 5 };
const TILE_COLORS = {
    [TILE.WATER]:   ["#2a6fa8","#3185c4","#276d9e"],
    [TILE.SAND]:    ["#e8d5a3","#dcc48e","#f0deb0"],
    [TILE.GRASS]:   ["#5a9e4b","#4d8e3f","#68ad58"],
    [TILE.FLOWERS]: ["#6aad5b","#5d9e4e","#78bc68"],
    [TILE.FOREST]:  ["#2d5a1e","#3a6b2a","#1e4a12"],
    [TILE.MOUNTAIN]:["#8a8a8a","#7a7a7a","#9a9a9a"]
};

// ---- CANVAS SETUP ----
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let W, H;
function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
window.addEventListener("resize", resize);
resize();

// ---- GAME STATE ----
const keys = {};
let mouseX = 0, mouseY = 0, mouseDown = false, gameStarted = false;
let gameTime = 0, dayTime = 0, weatherTimer = 0, isRaining = false;
let showInventory = false, dialogueText = "", dialogueTimer = 0;
let screenShake = 0;

window.addEventListener("keydown", e => { keys[e.key.toLowerCase()] = true; if(e.key === "Tab") { e.preventDefault(); showInventory = !showInventory; } });
window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });
window.addEventListener("mousemove", e => {
    mouseX = e.clientX; mouseY = e.clientY;
    const cursor = document.getElementById("custom-cursor");
    if(cursor) { cursor.style.left = mouseX + "px"; cursor.style.top = mouseY + "px"; }
});
window.addEventListener("mousedown", () => { mouseDown = true; });
window.addEventListener("mouseup", () => { mouseDown = false; });

// ---- WORLD GENERATION ----
const world = [];
const treeData = [];
const flowerData = [];
const decorData = [];
const WORLD_SEED = 42;

function generateWorld() {
    for (let y = 0; y < WORLD_H; y++) {
        world[y] = [];
        for (let x = 0; x < WORLD_W; x++) {
            const e = perlinNoise(x * 0.02, y * 0.02, WORLD_SEED, 6);
            const m = perlinNoise(x * 0.05, y * 0.05, WORLD_SEED + 500, 4);
            const f = perlinNoise(x * 0.08, y * 0.08, WORLD_SEED + 999, 3);
            let tile;
            if (e < 0.35) tile = TILE.WATER;
            else if (e < 0.40) tile = TILE.SAND;
            else if (e > 0.72) tile = TILE.MOUNTAIN;
            else if (m > 0.58) tile = TILE.FOREST;
            else if (f > 0.62) tile = TILE.FLOWERS;
            else tile = TILE.GRASS;
            world[y][x] = tile;

            const rng = new SeededRandom(x * 1000 + y + WORLD_SEED);
            if (tile === TILE.FOREST && rng.next() > 0.4) {
                treeData.push({ x: x * TILE_SIZE + rng.next() * TILE_SIZE, y: y * TILE_SIZE + rng.next() * TILE_SIZE,
                    r: 12 + rng.next() * 14, h: 20 + rng.next() * 20, shade: rng.next() });
            }
            if (tile === TILE.FLOWERS) {
                for (let i = 0; i < 3; i++) {
                    flowerData.push({ x: x * TILE_SIZE + rng.next() * TILE_SIZE, y: y * TILE_SIZE + rng.next() * TILE_SIZE,
                        color: ["#ff6b8a","#ffd166","#a388ee","#74c7ec","#f9a8d4"][Math.floor(rng.next()*5)],
                        size: 2 + rng.next() * 3, phase: rng.next() * Math.PI * 2 });
                }
            }
            if (tile === TILE.GRASS && rng.next() > 0.85) {
                decorData.push({ x: x * TILE_SIZE + rng.next() * TILE_SIZE, y: y * TILE_SIZE + rng.next() * TILE_SIZE,
                    type: rng.next() > 0.5 ? "bush" : "rock", size: 3 + rng.next() * 5 });
            }
        }
    }
}

function getTile(wx, wy) {
    const tx = Math.floor(wx / TILE_SIZE), ty = Math.floor(wy / TILE_SIZE);
    if (tx < 0 || tx >= WORLD_W || ty < 0 || ty >= WORLD_H) return TILE.WATER;
    return world[ty][tx];
}

function isWalkable(wx, wy) {
    const t = getTile(wx, wy);
    return t !== TILE.WATER && t !== TILE.MOUNTAIN;
}

// ---- CAMERA ----
const camera = { x: 0, y: 0, targetX: 0, targetY: 0 };
function updateCamera(target) {
    camera.targetX = target.x - W / 2;
    camera.targetY = target.y - H / 2;
    camera.x += (camera.targetX - camera.x) * 0.08;
    camera.y += (camera.targetY - camera.y) * 0.08;
}

// ---- PARTICLES ----
const particles = [];
function addParticle(x, y, vx, vy, color, life, size, type = "circle") {
    particles.push({ x, y, vx, vy, color, life, maxLife: life, size, type, alpha: 1 });
}
function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.life -= dt; p.alpha = clamp(p.life / p.maxLife, 0, 1);
        if (p.type === "gravity") p.vy += 200 * dt;
        if (p.life <= 0) particles.splice(i, 1);
    }
}
function drawParticles() {
    for (const p of particles) {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        if (p.type === "circle" || p.type === "gravity") {
            ctx.beginPath(); ctx.arc(p.x - camera.x, p.y - camera.y, p.size * p.alpha, 0, Math.PI * 2); ctx.fill();
        } else if (p.type === "spark") {
            ctx.fillRect(p.x - camera.x - p.size/2, p.y - camera.y - p.size/2, p.size, p.size);
        }
    }
    ctx.globalAlpha = 1;
}

function spawnGrassParticles(x, y) {
    for (let i = 0; i < 2; i++) addParticle(x, y, randRange(-30,30), randRange(-60,-20), "#7ec850", 0.6, 2, "gravity");
}
function spawnDashParticles(x, y) {
    for (let i = 0; i < 5; i++) addParticle(x, y, randRange(-50,50), randRange(-50,50), "#d4c5a0", 0.4, 3, "circle");
}
function spawnDeathParticles(x, y, color) {
    for (let i = 0; i < 15; i++) addParticle(x, y, randRange(-120,120), randRange(-120,120), color, 0.8, randRange(2,5), "spark");
}
function spawnSparkles(x, y) {
    for (let i = 0; i < 10; i++) addParticle(x, y, randRange(-60,60), randRange(-80,-20), "#ffd700", 0.7, randRange(1,3), "spark");
}

// ---- PLAYER ----
const player = {
    x: WORLD_W * TILE_SIZE / 2, y: WORLD_H * TILE_SIZE / 2,
    vx: 0, vy: 0, speed: 180, facing: 0,
    hp: 6, maxHp: 6, gems: 0, swordLevel: 1,
    stamina: 100, maxStamina: 100, staminaRegen: 30,
    invincible: 0, dashCooldown: 0, dashing: false, dashTimer: 0,
    attacking: false, attackTimer: 0, attackAngle: 0,
    walkTimer: 0, inventory: { hearts: 0, staminaFruits: 0, swordUpgrades: 0 }
};

function updatePlayer(dt) {
    if (showInventory) return;
    let mx = 0, my = 0;
    if (keys["w"] || keys["arrowup"]) my = -1;
    if (keys["s"] || keys["arrowdown"]) my = 1;
    if (keys["a"] || keys["arrowleft"]) mx = -1;
    if (keys["d"] || keys["arrowright"]) mx = 1;

    if (mx !== 0 || my !== 0) {
        const len = Math.sqrt(mx*mx + my*my);
        mx /= len; my /= len;
        player.facing = Math.atan2(my, mx);
    }

    const spd = player.dashing ? player.speed * 2.5 : player.speed;
    player.vx += (mx * spd - player.vx) * 8 * dt;
    player.vy += (my * spd - player.vy) * 8 * dt;

    const nx = player.x + player.vx * dt, ny = player.y + player.vy * dt;
    if (isWalkable(nx, player.y)) player.x = nx; else player.vx = 0;
    if (isWalkable(player.x, ny)) player.y = ny; else player.vy = 0;

    player.x = clamp(player.x, TILE_SIZE, (WORLD_W-1)*TILE_SIZE);
    player.y = clamp(player.y, TILE_SIZE, (WORLD_H-1)*TILE_SIZE);

    // Walking particles
    if ((Math.abs(player.vx) > 20 || Math.abs(player.vy) > 20)) {
        player.walkTimer += dt;
        if (player.walkTimer > 0.15) { player.walkTimer = 0; spawnGrassParticles(player.x, player.y + 8); }
    }

    // Dash
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (keys[" "] && player.dashCooldown <= 0 && player.stamina >= 20 && !player.dashing) {
        player.dashing = true; player.dashTimer = 0.2; player.dashCooldown = 0.8;
        player.stamina -= 20; spawnDashParticles(player.x, player.y);
    }
    if (player.dashing) {
        player.dashTimer -= dt;
        if (player.dashTimer <= 0) player.dashing = false;
    }

    // Attack
    if (mouseDown && !player.attacking) {
        player.attacking = true; player.attackTimer = 0.3;
        player.attackAngle = Math.atan2(mouseY - H/2, mouseX - W/2);
    }
    if (player.attacking) {
        player.attackTimer -= dt;
        if (player.attackTimer <= 0) player.attacking = false;
    }

    // Stamina regen
    if (!player.dashing) player.stamina = Math.min(player.maxStamina, player.stamina + player.staminaRegen * dt);

    // Invincibility
    player.invincible = Math.max(0, player.invincible - dt);

    // Screen shake decay
    screenShake = Math.max(0, screenShake - dt * 20);

    // Interact with NPC
    if (keys["e"]) {
        for (const npc of npcs) {
            if (dist(player.x, player.y, npc.x, npc.y) < 50) {
                dialogueText = npc.dialogue[npc.dialogueIndex % npc.dialogue.length];
                npc.dialogueIndex++;
                dialogueTimer = 3;
                keys["e"] = false;
            }
        }
    }
    dialogueTimer = Math.max(0, dialogueTimer - dt);
}

function drawPlayer() {
    const sx = player.x - camera.x, sy = player.y - camera.y;
    const flash = player.invincible > 0 && Math.sin(player.invincible * 30) > 0;
    if (flash) return;

    ctx.save(); ctx.translate(sx, sy);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.beginPath(); ctx.ellipse(0, 10, 10, 5, 0, 0, Math.PI*2); ctx.fill();

    // Sword attack
    if (player.attacking) {
        const prog = 1 - player.attackTimer / 0.3;
        const swingStart = player.attackAngle - 0.8;
        const swingEnd = player.attackAngle + 0.8;
        const currentAngle = lerp(swingStart, swingEnd, prog);
        const swordLen = 20 + player.swordLevel * 5;
        ctx.strokeStyle = "#c0c0c0"; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(currentAngle) * swordLen, Math.sin(currentAngle) * swordLen);
        ctx.stroke();
        // Sword trail
        ctx.strokeStyle = "rgba(200,220,255,0.4)"; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(0, 0, swordLen * 0.8, swingStart, currentAngle); ctx.stroke();
    }

    // Body
    ctx.fillStyle = "#4a8c3f"; ctx.fillRect(-6, -2, 12, 14);
    // Head
    ctx.fillStyle = "#ffd5a3"; ctx.beginPath(); ctx.arc(0, -6, 8, 0, Math.PI * 2); ctx.fill();
    // Eyes
    const ex = Math.cos(player.facing) * 2, ey = Math.sin(player.facing) * 1;
    ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(-3 + ex, -7 + ey, 1.5, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(3 + ex, -7 + ey, 1.5, 0, Math.PI*2); ctx.fill();
    // Hat (Link-style)
    ctx.fillStyle = "#3a7d2e";
    ctx.beginPath(); ctx.moveTo(-9, -10); ctx.lineTo(0, -22); ctx.lineTo(9, -10);
    ctx.closePath(); ctx.fill();
    // Hat tip flopping
    ctx.beginPath(); ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(12 + Math.sin(gameTime * 3) * 4, -20, 8, -12);
    ctx.strokeStyle = "#3a7d2e"; ctx.lineWidth = 5; ctx.stroke();

    ctx.restore();
}

// ---- ENEMIES ----
const enemies = [];
function spawnEnemies() {
    const rng = new SeededRandom(WORLD_SEED + 7777);
    for (let i = 0; i < 120; i++) {
        const ex = rng.next() * WORLD_W * TILE_SIZE;
        const ey = rng.next() * WORLD_H * TILE_SIZE;
        if (!isWalkable(ex, ey)) continue;
        const t = rng.next();
        let type, hp, color, speed, size;
        if (t < 0.5) { type = "slime"; hp = 2; color = ["#4ecdc4","#ff6b6b","#ffe66d","#a388ee"][Math.floor(rng.next()*4)]; speed = 40; size = 10; }
        else if (t < 0.8) { type = "bokoblin"; hp = 4; color = "#c94040"; speed = 55; size = 12; }
        else { type = "bat"; hp = 1; color = "#5a3d6a"; speed = 70; size = 8; }
        enemies.push({ x: ex, y: ey, type, hp, maxHp: hp, color, speed, size,
            baseX: ex, baseY: ey, timer: rng.next() * 10, state: "idle",
            patrolAngle: rng.next() * Math.PI * 2, knockback: 0, kbx: 0, kby: 0 });
    }
}

function updateEnemies(dt) {
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.timer += dt;
        const d = dist(player.x, player.y, e.x, e.y);

        // Knockback
        if (e.knockback > 0) {
            e.x += e.kbx * dt; e.y += e.kby * dt;
            e.knockback -= dt;
            continue;
        }

        if (e.type === "slime") {
            if (d < 200) {
                const a = Math.atan2(player.y - e.y, player.x - e.x);
                const hop = Math.abs(Math.sin(e.timer * 3));
                e.x += Math.cos(a) * e.speed * hop * dt;
                e.y += Math.sin(a) * e.speed * hop * dt;
            }
        } else if (e.type === "bokoblin") {
            if (d < 180) {
                const a = Math.atan2(player.y - e.y, player.x - e.x);
                e.x += Math.cos(a) * e.speed * dt;
                e.y += Math.sin(a) * e.speed * dt;
            } else {
                e.patrolAngle += dt * 0.5;
                e.x = e.baseX + Math.cos(e.patrolAngle) * 40;
                e.y = e.baseY + Math.sin(e.patrolAngle) * 40;
            }
        } else if (e.type === "bat") {
            const swoopDist = 250;
            if (d < swoopDist) {
                const a = Math.atan2(player.y - e.y, player.x - e.x);
                e.x += Math.cos(a) * e.speed * dt;
                e.y += Math.sin(a) * e.speed * dt + Math.sin(e.timer * 5) * 2;
            } else {
                e.x = e.baseX + Math.sin(e.timer * 2) * 50;
                e.y = e.baseY + Math.cos(e.timer * 1.5) * 30;
            }
        }

        // Player attack hit
        if (player.attacking && player.attackTimer > 0.1 && player.attackTimer < 0.25) {
            const swordLen = 20 + player.swordLevel * 5;
            const tipX = player.x + Math.cos(player.attackAngle) * swordLen;
            const tipY = player.y + Math.sin(player.attackAngle) * swordLen;
            if (dist(tipX, tipY, e.x, e.y) < e.size + 15 || dist(player.x, player.y, e.x, e.y) < swordLen + e.size) {
                e.hp -= player.swordLevel;
                const ka = Math.atan2(e.y - player.y, e.x - player.x);
                e.kbx = Math.cos(ka) * 300; e.kby = Math.sin(ka) * 300; e.knockback = 0.15;
                screenShake = 4;
                if (e.hp <= 0) {
                    spawnDeathParticles(e.x, e.y, e.color);
                    dropLoot(e.x, e.y);
                    enemies.splice(i, 1);
                }
            }
        }

        // Contact damage
        if (d < e.size + 10 && player.invincible <= 0) {
            player.hp--;
            player.invincible = 1.5;
            screenShake = 8;
            const ka = Math.atan2(player.y - e.y, player.x - e.x);
            player.vx = Math.cos(ka) * 200; player.vy = Math.sin(ka) * 200;
            if (player.hp <= 0) respawnPlayer();
        }
    }
}

function drawEnemy(e) {
    const sx = e.x - camera.x, sy = e.y - camera.y;
    if (sx < -50 || sx > W+50 || sy < -50 || sy > H+50) return;
    ctx.save(); ctx.translate(sx, sy);

    if (e.type === "slime") {
        const squash = 1 + Math.sin(e.timer * 3) * 0.2;
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.ellipse(0, 0, e.size * squash, e.size / squash, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.beginPath(); ctx.arc(-3, -3, 3, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(-3, -2, 1.5, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(3, -2, 1.5, 0, Math.PI*2); ctx.fill();
    } else if (e.type === "bokoblin") {
        ctx.fillStyle = e.color; ctx.fillRect(-6, -4, 12, 16);
        ctx.fillStyle = "#d95050"; ctx.beginPath(); ctx.arc(0, -8, 8, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-3, -9, 2.5, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(3, -9, 2.5, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(-3, -9, 1.2, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(3, -9, 1.2, 0, Math.PI*2); ctx.fill();
        // Horn
        ctx.fillStyle = "#f0d080";
        ctx.beginPath(); ctx.moveTo(-4, -15); ctx.lineTo(-2, -22); ctx.lineTo(0, -15); ctx.fill();
        ctx.beginPath(); ctx.moveTo(2, -15); ctx.lineTo(4, -22); ctx.lineTo(6, -15); ctx.fill();
    } else if (e.type === "bat") {
        const wingFlap = Math.sin(e.timer * 10) * 0.5;
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(0, 0, e.size, 0, Math.PI*2); ctx.fill();
        // Wings
        ctx.beginPath(); ctx.moveTo(-5, -2);
        ctx.quadraticCurveTo(-15, -10 + wingFlap * 10, -18, 0);
        ctx.quadraticCurveTo(-12, 5, -5, 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(5, -2);
        ctx.quadraticCurveTo(15, -10 + wingFlap * 10, 18, 0);
        ctx.quadraticCurveTo(12, 5, 5, 2); ctx.fill();
        // Eyes
        ctx.fillStyle = "#ff4444"; ctx.beginPath(); ctx.arc(-3, -2, 1.5, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(3, -2, 1.5, 0, Math.PI*2); ctx.fill();
    }

    // HP bar
    if (e.hp < e.maxHp) {
        ctx.fillStyle = "#333"; ctx.fillRect(-12, -e.size - 12, 24, 3);
        ctx.fillStyle = "#4ecdc4"; ctx.fillRect(-12, -e.size - 12, 24 * (e.hp / e.maxHp), 3);
    }
    ctx.restore();
}

// ---- ITEMS / LOOT ----
const items = [];
function dropLoot(x, y) {
    const r = Math.random();
    if (r < 0.3) items.push({ x, y, type: "gem", value: randInt(1, 5), timer: 0 });
    else if (r < 0.5) items.push({ x, y, type: "heart", timer: 0 });
    else if (r < 0.6) items.push({ x, y, type: "staminaFruit", timer: 0 });
}

function updateItems(dt) {
    for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        item.timer += dt;
        if (dist(player.x, player.y, item.x, item.y) < 25) {
            spawnSparkles(item.x, item.y);
            if (item.type === "gem") player.gems += (item.value || 1);
            else if (item.type === "heart") { player.hp = Math.min(player.maxHp, player.hp + 2); player.inventory.hearts++; }
            else if (item.type === "staminaFruit") { player.stamina = player.maxStamina; player.inventory.staminaFruits++; }
            else if (item.type === "swordUpgrade") { player.swordLevel++; player.inventory.swordUpgrades++; }
            items.splice(i, 1);
        }
    }
}

function drawItem(item) {
    const sx = item.x - camera.x, sy = item.y - camera.y + Math.sin(item.timer * 3) * 4;
    if (sx < -30 || sx > W+30 || sy < -30 || sy > H+30) return;
    const glow = 0.3 + Math.sin(item.timer * 4) * 0.15;
    ctx.save(); ctx.translate(sx, sy);

    if (item.type === "gem") {
        ctx.shadowColor = "#4ecdc4"; ctx.shadowBlur = 10;
        ctx.fillStyle = "#4ecdc4";
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 0); ctx.lineTo(0, 8); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(3, 0); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
    } else if (item.type === "heart") {
        ctx.shadowColor = "#ff6b8a"; ctx.shadowBlur = 10;
        ctx.fillStyle = "#ff6b8a";
        ctx.beginPath(); ctx.moveTo(0, 4);
        ctx.bezierCurveTo(-8, -2, -8, -8, 0, -6);
        ctx.bezierCurveTo(8, -8, 8, -2, 0, 4); ctx.fill();
    } else if (item.type === "staminaFruit") {
        ctx.shadowColor = "#ffe66d"; ctx.shadowBlur = 10;
        ctx.fillStyle = "#ffe66d"; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#4a8c3f"; ctx.fillRect(-1, -10, 2, 5);
    } else if (item.type === "swordUpgrade") {
        ctx.shadowColor = "#c0c0ff"; ctx.shadowBlur = 15;
        ctx.strokeStyle = "#c0c0ff"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -10); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(5, 4); ctx.stroke();
    }
    ctx.shadowBlur = 0; ctx.restore();
}

// ---- SHRINES ----
const shrines = [];
function generateShrines() {
    const rng = new SeededRandom(WORLD_SEED + 3333);
    for (let i = 0; i < 8; i++) {
        let sx, sy, attempts = 0;
        do { sx = rng.next() * WORLD_W * TILE_SIZE; sy = rng.next() * WORLD_H * TILE_SIZE; attempts++; }
        while (!isWalkable(sx, sy) && attempts < 100);
        shrines.push({ x: sx, y: sy, discovered: false, glowTimer: rng.next() * Math.PI * 2 });
        items.push({ x: sx + 30, y: sy, type: "swordUpgrade", timer: 0 });
    }
}

function drawShrine(s) {
    const sx = s.x - camera.x, sy = s.y - camera.y;
    if (sx < -60 || sx > W+60 || sy < -60 || sy > H+60) return;
    s.glowTimer += 0.02;
    const glow = 0.5 + Math.sin(s.glowTimer) * 0.3;

    ctx.save(); ctx.translate(sx, sy);
    // Base
    ctx.fillStyle = "#6a7b8a"; ctx.fillRect(-18, -5, 36, 10);
    ctx.fillRect(-14, -15, 28, 12);
    // Doorway
    ctx.fillStyle = "rgba(100,200,255," + glow + ")";
    ctx.fillRect(-8, -14, 16, 18);
    // Glow
    ctx.shadowColor = "#64c8ff"; ctx.shadowBlur = 20 + Math.sin(s.glowTimer) * 10;
    ctx.fillStyle = "rgba(100,200,255," + (glow * 0.3) + ")";
    ctx.beginPath(); ctx.arc(0, -5, 25, 0, Math.PI*2); ctx.fill();
    // Rune symbols
    ctx.fillStyle = "rgba(100,200,255," + glow + ")";
    ctx.font = "8px serif"; ctx.textAlign = "center";
    ctx.fillText("♦", -10, -18); ctx.fillText("♦", 10, -18);
    ctx.shadowBlur = 0; ctx.restore();

    if (dist(player.x, player.y, s.x, s.y) < 40) {
        s.discovered = true;
        ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.font = "14px Georgia"; ctx.textAlign = "center";
        ctx.fillText("Ancient Shrine", sx, sy - 35);
    }
}

// ---- NPCs ----
const npcs = [];
function generateNPCs() {
    const rng = new SeededRandom(WORLD_SEED + 5555);
    const dialogues = [
        ["The wind carries tales of ancient shrines...","Seek the glowing doorways in the wilderness.","May your blade stay sharp, adventurer."],
        ["I once found a gem as big as my head!","The forest hides many secrets...","Watch out for the red creatures."],
        ["Beautiful day for an adventure, isn't it?","I heard there are 8 shrines in this land.","The mountains are impassable, but lovely to look at."],
        ["*yawn* I was just taking a nap...","Have you tried dashing? Press SPACE!","Flowers are lovely this time of year."],
        ["Welcome to the meadows, traveler.","Defeat monsters for gems and hearts.","Upgrade your sword at the shrines!"]
    ];
    for (let i = 0; i < 5; i++) {
        let nx, ny, attempts = 0;
        do { nx = rng.next() * WORLD_W * TILE_SIZE; ny = rng.next() * WORLD_H * TILE_SIZE; attempts++; }
        while (!isWalkable(nx, ny) && attempts < 100);
        npcs.push({ x: nx, y: ny, dialogue: dialogues[i], dialogueIndex: 0, timer: rng.next() * 10,
            color: ["#e8a87c","#c38d9e","#8ac6d1","#ffd166","#a388ee"][i] });
    }
}

function drawNPC(npc) {
    const sx = npc.x - camera.x, sy = npc.y - camera.y;
    if (sx < -50 || sx > W+50 || sy < -50 || sy > H+50) return;
    npc.timer += 0.016;
    ctx.save(); ctx.translate(sx, sy);
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.15)"; ctx.beginPath(); ctx.ellipse(0, 10, 8, 4, 0, 0, Math.PI*2); ctx.fill();
    // Body
    ctx.fillStyle = npc.color; ctx.fillRect(-5, 0, 10, 12);
    // Head
    ctx.fillStyle = "#ffd5a3"; ctx.beginPath(); ctx.arc(0, -5, 7, 0, Math.PI*2); ctx.fill();
    // Eyes (blink)
    const blink = Math.sin(npc.timer * 0.5) > 0.95;
    ctx.fillStyle = "#333";
    if (blink) { ctx.fillRect(-4, -6, 3, 1); ctx.fillRect(1, -6, 3, 1); }
    else { ctx.beginPath(); ctx.arc(-3, -6, 1.2, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(3, -6, 1.2, 0, Math.PI*2); ctx.fill(); }
    // Interact prompt
    if (dist(player.x, player.y, npc.x, npc.y) < 50) {
        ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = "12px Georgia"; ctx.textAlign = "center";
        ctx.fillText("[E] Talk", 0, -22);
    }
    ctx.restore();
}

// ---- AMBIENT: Butterflies, Fireflies, Birds, Clouds ----
const butterflies = [], fireflies = [], clouds = [];
function initAmbient() {
    for (let i = 0; i < 30; i++) butterflies.push({
        x: Math.random() * WORLD_W * TILE_SIZE, y: Math.random() * WORLD_H * TILE_SIZE,
        vx: randRange(-20, 20), vy: randRange(-20, 20), timer: Math.random() * 10,
        color: ["#ffd166","#ff6b8a","#a388ee","#74c7ec"][randInt(0,3)] });
    for (let i = 0; i < 40; i++) fireflies.push({
        x: Math.random() * WORLD_W * TILE_SIZE, y: Math.random() * WORLD_H * TILE_SIZE,
        phase: Math.random() * Math.PI * 2 });
    for (let i = 0; i < 8; i++) clouds.push({
        x: Math.random() * W * 3, y: Math.random() * H, speed: randRange(10, 30), w: randRange(100, 250), h: randRange(40, 80) });
}

function drawButterflies() {
    for (const b of butterflies) {
        b.timer += 0.016; b.x += b.vx * 0.016; b.y += b.vy * 0.016;
        if (Math.random() < 0.02) { b.vx = randRange(-20, 20); b.vy = randRange(-20, 20); }
        const sx = b.x - camera.x, sy = b.y - camera.y;
        if (sx < -20 || sx > W+20 || sy < -20 || sy > H+20) continue;
        const wing = Math.sin(b.timer * 8) * 0.7;
        ctx.fillStyle = b.color; ctx.globalAlpha = 0.7;
        ctx.beginPath(); ctx.ellipse(sx - 3, sy, 3 + wing * 2, 2, -0.3, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(sx + 3, sy, 3 + wing * 2, 2, 0.3, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 1;
    }
}

function drawFireflies() {
    const nightFactor = getNightFactor();
    if (nightFactor < 0.3) return;
    for (const f of fireflies) {
        f.phase += 0.016;
        const sx = f.x + Math.sin(f.phase * 0.7) * 20 - camera.x;
        const sy = f.y + Math.cos(f.phase * 0.5) * 15 - camera.y;
        if (sx < -10 || sx > W+10 || sy < -10 || sy > H+10) continue;
        const bright = (Math.sin(f.phase * 2) + 1) * 0.5 * nightFactor;
        ctx.fillStyle = "rgba(255,240,100," + bright + ")";
        ctx.shadowColor = "#fff060"; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(sx, sy, 2, 0, Math.PI*2); ctx.fill();
        ctx.shadowBlur = 0;
    }
}

function drawClouds() {
    for (const c of clouds) {
        c.x += c.speed * 0.016;
        if (c.x > W + c.w) c.x = -c.w;
        ctx.fillStyle = "rgba(0,0,0,0.04)";
        ctx.beginPath(); ctx.ellipse(c.x, c.y, c.w/2, c.h/2, 0, 0, Math.PI*2); ctx.fill();
    }
}

// ---- RAIN / WEATHER ----
const raindrops = [];
function updateWeather(dt) {
    weatherTimer += dt;
    if (!isRaining && weatherTimer > 60 + Math.random() * 120) { isRaining = true; weatherTimer = 0; }
    if (isRaining && weatherTimer > 15 + Math.random() * 30) { isRaining = false; weatherTimer = 0; }
    if (isRaining) {
        for (let i = 0; i < 8; i++) {
            raindrops.push({ x: camera.x + Math.random() * W, y: camera.y - 10, speed: randRange(400, 700), life: 1 });
        }
    }
    for (let i = raindrops.length - 1; i >= 0; i--) {
        raindrops[i].y += raindrops[i].speed * dt;
        raindrops[i].x += 30 * dt;
        raindrops[i].life -= dt;
        if (raindrops[i].life <= 0 || raindrops[i].y > camera.y + H) raindrops.splice(i, 1);
    }
}

function drawRain() {
    if (!isRaining && raindrops.length === 0) return;
    ctx.strokeStyle = "rgba(180,200,230,0.3)"; ctx.lineWidth = 1;
    for (const r of raindrops) {
        const sx = r.x - camera.x, sy = r.y - camera.y;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 2, sy + 8); ctx.stroke();
    }
    if (isRaining) {
        ctx.fillStyle = "rgba(100,120,150,0.1)"; ctx.fillRect(0, 0, W, H);
    }
}

// ---- DAY/NIGHT CYCLE ----
let cachedNightFactor = 0;
function updateDayNight(dt) {
    dayTime += dt * 0.02;
    const cycle = (Math.sin(dayTime) + 1) / 2;
    cachedNightFactor = 1 - cycle;
}
function getNightFactor() {
    return cachedNightFactor;
}

function drawDayNight() {
    const night = getNightFactor();
    if (night > 0.1) {
        ctx.fillStyle = "rgba(10,10,40," + (night * 0.5) + ")";
        ctx.fillRect(0, 0, W, H);
    }
    // Golden hour
    const golden = Math.max(0, 1 - Math.abs(night - 0.3) * 5);
    if (golden > 0) {
        ctx.fillStyle = "rgba(255,180,50," + (golden * 0.08) + ")";
        ctx.fillRect(0, 0, W, H);
    }
}

// ---- WORLD RENDERING ----
function drawWorld() {
    const startX = Math.floor(camera.x / TILE_SIZE) - 1;
    const startY = Math.floor(camera.y / TILE_SIZE) - 1;
    const endX = startX + Math.ceil(W / TILE_SIZE) + 3;
    const endY = startY + Math.ceil(H / TILE_SIZE) + 3;

    for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
            if (x < 0 || x >= WORLD_W || y < 0 || y >= WORLD_H) continue;
            const tile = world[y][x];
            const sx = x * TILE_SIZE - camera.x, sy = y * TILE_SIZE - camera.y;
            const colorIdx = (x + y * 3) % 3;
            ctx.fillStyle = TILE_COLORS[tile][colorIdx];
            ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);

            // Tile decorations
            if (tile === TILE.WATER) {
                const wave = Math.sin(gameTime * 2 + x * 0.5 + y * 0.3) * 0.15;
                ctx.fillStyle = "rgba(255,255,255," + (0.1 + wave) + ")";
                ctx.fillRect(sx + 4, sy + 8 + Math.sin(gameTime + x) * 3, 12, 2);
            }
            if (tile === TILE.GRASS) {
                // Grass blades
                const rng = new SeededRandom(x * 100 + y);
                if (rng.next() > 0.5) {
                    const gx = sx + rng.next() * TILE_SIZE, gy = sy + rng.next() * TILE_SIZE;
                    const sway = Math.sin(gameTime * 2 + x * 0.3) * 2;
                    ctx.strokeStyle = "#6aad58"; ctx.lineWidth = 1;
                    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + sway, gy - 5); ctx.stroke();
                }
            }
            if (tile === TILE.SAND) {
                const rng = new SeededRandom(x * 100 + y + 50);
                if (rng.next() > 0.7) {
                    ctx.fillStyle = "rgba(180,160,120,0.5)";
                    ctx.beginPath(); ctx.arc(sx + rng.next()*TILE_SIZE, sy + rng.next()*TILE_SIZE, 1.5, 0, Math.PI*2); ctx.fill();
                }
            }
            if (tile === TILE.MOUNTAIN) {
                // Snow cap hint
                const rng = new SeededRandom(x * 100 + y + 99);
                if (rng.next() > 0.4) {
                    ctx.fillStyle = "rgba(240,240,255,0.4)";
                    ctx.beginPath(); ctx.moveTo(sx+TILE_SIZE/2, sy); ctx.lineTo(sx+TILE_SIZE/2+8, sy+10); ctx.lineTo(sx+TILE_SIZE/2-8, sy+10); ctx.fill();
                }
            }
        }
    }

    // Draw flowers
    for (const f of flowerData) {
        const sx = f.x - camera.x, sy = f.y - camera.y;
        if (sx < -10 || sx > W+10 || sy < -10 || sy > H+10) continue;
        const sway = Math.sin(gameTime * 2 + f.phase) * 2;
        ctx.fillStyle = f.color;
        ctx.beginPath(); ctx.arc(sx + sway, sy, f.size, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = "#4a8c3f"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sx, sy + f.size); ctx.lineTo(sx, sy + f.size + 4); ctx.stroke();
    }

    // Draw decorations
    for (const d of decorData) {
        const sx = d.x - camera.x, sy = d.y - camera.y;
        if (sx < -20 || sx > W+20 || sy < -20 || sy > H+20) continue;
        if (d.type === "bush") {
            ctx.fillStyle = "#3a7d2e"; ctx.beginPath(); ctx.arc(sx, sy, d.size, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = "#4a9d3e"; ctx.beginPath(); ctx.arc(sx-2, sy-2, d.size*0.7, 0, Math.PI*2); ctx.fill();
        } else {
            ctx.fillStyle = "#8a8a8a"; ctx.beginPath(); ctx.ellipse(sx, sy, d.size, d.size*0.7, 0, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = "#9a9a9a"; ctx.beginPath(); ctx.ellipse(sx-1, sy-1, d.size*0.6, d.size*0.5, 0, 0, Math.PI*2); ctx.fill();
        }
    }

    // Draw trees (sorted for depth)
    for (const t of treeData) {
        const sx = t.x - camera.x, sy = t.y - camera.y;
        if (sx < -40 || sx > W+40 || sy < -40 || sy > H+40) continue;
        // Trunk
        ctx.fillStyle = "#5a3d2b"; ctx.fillRect(sx - 3, sy - t.h, 6, t.h);
        // Canopy
        const sway = Math.sin(gameTime * 1.5 + t.shade * 10) * 2;
        const green = t.shade > 0.5 ? "#2d7a1e" : "#3a8f28";
        ctx.fillStyle = green; ctx.beginPath(); ctx.arc(sx + sway, sy - t.h, t.r, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "rgba(50,120,40,0.5)"; ctx.beginPath(); ctx.arc(sx + sway - 3, sy - t.h - 3, t.r * 0.7, 0, Math.PI*2); ctx.fill();
    }
}

// ---- HUD ----
function drawHUD() {
    // Hearts
    for (let i = 0; i < player.maxHp / 2; i++) {
        const hx = 30 + i * 28, hy = 30;
        const full = player.hp >= (i + 1) * 2;
        const half = player.hp === i * 2 + 1;
        ctx.save();
        ctx.translate(hx, hy);
        if (full) ctx.fillStyle = "#ff4060";
        else if (half) ctx.fillStyle = "#ff8090";
        else ctx.fillStyle = "#555";
        ctx.beginPath(); ctx.moveTo(0, 4);
        ctx.bezierCurveTo(-10, -4, -10, -12, 0, -8);
        ctx.bezierCurveTo(10, -12, 10, -4, 0, 4);
        ctx.fill();
        if (full) {
            ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.beginPath(); ctx.arc(-3, -6, 2, 0, Math.PI*2); ctx.fill();
        }
        ctx.restore();
    }

    // Stamina bar
    ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(25, 50, 106, 10);
    const staminaColor = player.stamina > 20 ? "#66dd55" : "#dd5555";
    ctx.fillStyle = staminaColor;
    ctx.fillRect(27, 52, (player.stamina / player.maxStamina) * 102, 6);

    // Gems
    ctx.fillStyle = "#4ecdc4";
    ctx.beginPath();
    const gx = 30, gy = 78;
    ctx.moveTo(gx, gy - 6); ctx.lineTo(gx + 5, gy); ctx.lineTo(gx, gy + 6); ctx.lineTo(gx - 5, gy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e8d5b7"; ctx.font = "16px Georgia";
    ctx.fillText(" x " + player.gems, gx + 8, gy + 5);

    // Sword level
    ctx.fillStyle = "#c0c0c0"; ctx.font = "13px Georgia";
    ctx.fillText("Sword Lv." + player.swordLevel, 25, 105);

    // Minimap
    const mmSize = 120, mmX = W - mmSize - 15, mmY = 15;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(mmX, mmY, mmSize, mmSize);
    ctx.strokeStyle = "rgba(232,213,183,0.3)"; ctx.strokeRect(mmX, mmY, mmSize, mmSize);
    const mmScale = mmSize / (WORLD_W * TILE_SIZE);
    const mmColors = { [TILE.WATER]: "#2a6fa8", [TILE.SAND]: "#e8d5a3", [TILE.GRASS]: "#5a9e4b",
        [TILE.FLOWERS]: "#78bc68", [TILE.FOREST]: "#2d5a1e", [TILE.MOUNTAIN]: "#8a8a8a" };
    // Draw minimap tiles (sampled)
    const step = 4;
    for (let y = 0; y < WORLD_H; y += step) {
        for (let x = 0; x < WORLD_W; x += step) {
            ctx.fillStyle = mmColors[world[y][x]];
            ctx.fillRect(mmX + x * mmScale * TILE_SIZE, mmY + y * mmScale * TILE_SIZE,
                step * mmScale * TILE_SIZE + 1, step * mmScale * TILE_SIZE + 1);
        }
    }
    // Player dot
    ctx.fillStyle = "#ff4060";
    ctx.beginPath();
    ctx.arc(mmX + player.x * mmScale, mmY + player.y * mmScale, 3, 0, Math.PI*2);
    ctx.fill();
    // Shrine dots
    for (const s of shrines) {
        ctx.fillStyle = s.discovered ? "#64c8ff" : "rgba(100,200,255,0.4)";
        ctx.beginPath(); ctx.arc(mmX + s.x * mmScale, mmY + s.y * mmScale, 2, 0, Math.PI*2); ctx.fill();
    }

    // Dialogue
    if (dialogueTimer > 0 && dialogueText) {
        const alpha = Math.min(1, dialogueTimer);
        ctx.fillStyle = "rgba(0,0,0," + (alpha * 0.7) + ")";
        const tw = ctx.measureText(dialogueText).width + 40;
        ctx.fillRect(W/2 - tw/2, H - 100, tw, 45);
        ctx.strokeStyle = "rgba(232,213,183," + (alpha * 0.5) + ")";
        ctx.strokeRect(W/2 - tw/2, H - 100, tw, 45);
        ctx.fillStyle = "rgba(232,213,183," + alpha + ")";
        ctx.font = "16px Georgia"; ctx.textAlign = "center";
        ctx.fillText(dialogueText, W/2, H - 72);
        ctx.textAlign = "left";
    }

    // Location text
    const ptx = Math.floor(player.x / TILE_SIZE), pty = Math.floor(player.y / TILE_SIZE);
    if (ptx >= 0 && ptx < WORLD_W && pty >= 0 && pty < WORLD_H) {
        const tileNames = { [TILE.WATER]: "Deep Waters", [TILE.SAND]: "Sandy Shore", [TILE.GRASS]: "Verdant Plains",
            [TILE.FLOWERS]: "Flower Meadow", [TILE.FOREST]: "Whispering Forest", [TILE.MOUNTAIN]: "Stone Heights" };
        ctx.fillStyle = "rgba(232,213,183,0.4)"; ctx.font = "12px Georgia"; ctx.textAlign = "center";
        ctx.fillText(tileNames[world[pty][ptx]], W/2, H - 20);
        ctx.textAlign = "left";
    }
}

// ---- INVENTORY SCREEN ----
function drawInventory() {
    if (!showInventory) return;
    ctx.fillStyle = "rgba(10,10,30,0.85)"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(232,213,183,0.3)";
    const bx = W/2 - 200, by = H/2 - 150;
    ctx.strokeRect(bx, by, 400, 300);
    ctx.fillStyle = "#e8d5b7"; ctx.font = "28px Georgia"; ctx.textAlign = "center";
    ctx.fillText("Inventory", W/2, by + 40);
    ctx.font = "16px Georgia"; ctx.textAlign = "left";
    const items_list = [
        "Sword Level: " + player.swordLevel,
        "Gems: " + player.gems,
        "Hearts Collected: " + player.inventory.hearts,
        "Stamina Fruits: " + player.inventory.staminaFruits,
        "Sword Upgrades: " + player.inventory.swordUpgrades,
        "Shrines Found: " + shrines.filter(s=>s.discovered).length + " / " + shrines.length
    ];
    for (let i = 0; i < items_list.length; i++) {
        ctx.fillStyle = "#e8d5b7"; ctx.fillText(items_list[i], bx + 40, by + 80 + i * 32);
    }
    ctx.fillStyle = "rgba(232,213,183,0.4)"; ctx.font = "13px Georgia"; ctx.textAlign = "center";
    ctx.fillText("Press TAB to close", W/2, by + 280);
    ctx.textAlign = "left";
}

// ---- RESPAWN ----
function respawnPlayer() {
    player.hp = player.maxHp;
    player.stamina = player.maxStamina;
    player.gems = Math.max(0, player.gems - 10);
    player.invincible = 3;
    // Flash effect
    screenShake = 15;
}

// ---- MAIN GAME LOOP ----
let lastTime = 0;
function gameLoop(timestamp) {
    if (!gameStarted) { requestAnimationFrame(gameLoop); return; }
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    gameTime += dt;

    // Update
    updatePlayer(dt);
    updateEnemies(dt);
    updateItems(dt);
    updateParticles(dt);
    updateWeather(dt);
    updateDayNight(dt);
    updateCamera(player);

    // Apply screen shake
    const shakeX = (Math.random() - 0.5) * screenShake;
    const shakeY = (Math.random() - 0.5) * screenShake;

    // Render
    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Sky/background
    const night = getNightFactor();
    const skyR = lerp(135, 15, night), skyG = lerp(200, 15, night), skyB = lerp(235, 50, night);
    ctx.fillStyle = "rgb(" + Math.floor(skyR) + "," + Math.floor(skyG) + "," + Math.floor(skyB) + ")";
    ctx.fillRect(0, 0, W, H);

    drawWorld();
    drawClouds();

    // Draw items
    for (const item of items) drawItem(item);

    // Draw shrines
    for (const s of shrines) drawShrine(s);

    // Draw NPCs
    for (const npc of npcs) drawNPC(npc);

    // Draw enemies
    for (const e of enemies) drawEnemy(e);

    // Draw player
    drawPlayer();

    // Draw particles on top
    drawParticles();
    drawButterflies();
    drawFireflies();
    drawRain();
    drawDayNight();

    ctx.restore();

    // HUD (not affected by camera shake)
    drawHUD();
    drawInventory();

    requestAnimationFrame(gameLoop);
}

// ---- INIT ----
function startGame() {
    document.getElementById("title-screen").classList.add("hidden");
    gameStarted = true;
    generateWorld();
    spawnEnemies();
    generateShrines();
    generateNPCs();
    initAmbient();
    // Find walkable spawn point near center
    const cx = WORLD_W / 2, cy = WORLD_H / 2;
    for (let r = 0; r < 50; r++) {
        for (let a = 0; a < 8; a++) {
            const tx = Math.floor(cx + Math.cos(a * Math.PI/4) * r);
            const ty = Math.floor(cy + Math.sin(a * Math.PI/4) * r);
            if (tx >= 0 && tx < WORLD_W && ty >= 0 && ty < WORLD_H && world[ty][tx] !== TILE.WATER && world[ty][tx] !== TILE.MOUNTAIN) {
                player.x = tx * TILE_SIZE + TILE_SIZE/2;
                player.y = ty * TILE_SIZE + TILE_SIZE/2;
                camera.x = player.x - W/2;
                camera.y = player.y - H/2;
                requestAnimationFrame(gameLoop);
                return;
            }
        }
    }
    requestAnimationFrame(gameLoop);
}

// Start the animation frame loop (title screen)
requestAnimationFrame(gameLoop);

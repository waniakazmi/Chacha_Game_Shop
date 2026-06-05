const canvas = document.getElementById("pittoCanvas");

if (canvas) {
    const ctx = canvas.getContext("2d");

    // Game Control States: "aiming", "active_scramble", "victory", "game_over"
    let gameState = "aiming";
    let gameScore = 0;
    let feedbackText = "AIM AND CLICK TO BREAK THE SEVEN STONES!";
    let feedbackTimer = 120;
    let screenShake = 0;

    // Load Active Avatar Assets from Shop Registry
    let activeGear = { hat: null, shirt: null, accessory: null };
    fetch('/get_avatar')
        .then(res => res.json())
        .then(data => { activeGear = data; })
        .catch(err => console.log("Shop profile sync deferred:", err));

    // Player Object Model
    let player = { x: 120, y: 240, r: 16, speed: 4.5 };
    let keys = {};

    // Physics Engine Ball Model
    let ball = {
        x: 140, y: 240, vx: 0, vy: 0, r: 10, 
        state: "held" // "held", "flying", "ai_hunting"
    };

    // The Central Stack Assembly Array
    let stones = [];
    const stackX = 580;
    const stackBaseY = 320;
    let basePlateRadius = 35;
    let stonesRebuiltCount = 0;

    // AI Opponent Guards Setup
    let defenders = [
        { x: 700, y: 120, vx: 2, vy: 2, r: 15, attackCooldown: 0 },
        { x: 680, y: 360, vx: -2, vy: -1.5, r: 15, attackCooldown: 0 }
    ];

    // Aim Line Properties
    let aimAngle = 0;
    let aimDirection = 1; 

    // Particle FX Storage
    let particles = [];

    // Initialize 7 Layered Stacked Stones Matrix
    function setupStoneStack() {
        stones = [];
        stonesRebuiltCount = 0;
        let widths = [60, 53, 46, 40, 34, 28, 22]; 
        let colors = ["#ff0055", "#ff5500", "#ffcc00", "#33ff00", "#00ffcc", "#0099ff", "#7700ff"];
        
        for (let i = 0; i < 7; i++) {
            let h = 12;
            stones.push({
                id: i,
                x: stackX,
                y: stackBaseY - (i * h),
                w: widths[i],
                h: h,
                color: colors[i],
                isShattered: false,
                isCollected: false,
                vx: 0, vy: 0
            });
        }
    }
    setupStoneStack();

    // Event Listeners Configuration
    window.addEventListener("keydown", e => {
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
        keys[e.code] = true;
    });
    window.addEventListener("keyup", e => keys[e.code] = false);

    canvas.addEventListener("mousemove", e => {
        if (gameState !== "aiming") return;
        let rect = canvas.getBoundingClientRect();
        let mouseY = e.clientY - rect.top;
        aimAngle = (mouseY - player.y) * 0.003;
    });

    canvas.addEventListener("mousedown", () => {
        if (gameState === "aiming") {
            ball.state = "flying";
            ball.vx = Math.cos(aimAngle) * 14;
            ball.vy = Math.sin(aimAngle) * 14;
            gameState = "active_scramble";
        } else if (gameState === "victory" || gameState === "game_over") {
            resetArenaMatch();
        }
    });

    function resetArenaMatch() {
        player.x = 120; player.y = 240;
        ball.x = 140; ball.y = 240;
        ball.vx = 0; ball.vy = 0;
        ball.state = "held";
        defenders.forEach((d, idx) => {
            d.x = 700; d.y = (idx === 0) ? 120 : 360;
            d.attackCooldown = 0;
        });
        setupStoneStack();
        feedbackText = "AIM AND CLICK TO BREAK THE SEVEN STONES!";
        feedbackTimer = 100;
        gameState = "aiming";
    }

    function createExplosion(x, y, color, count=8) {
        for(let i=0; i<count; i++) {
            particles.push({
                x: x, y: y,
                vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 7,
                color: color, radius: Math.random() * 3 + 1.5, alpha: 1
            });
        }
    }

    function update() {
        if (screenShake > 0) screenShake *= 0.88;
        if (feedbackTimer > 0) feedbackTimer--;

        // Update Particle Positions
        for (let i = particles.length - 1; i >= 0; i--) {
            particles[i].x += particles[i].vx;
            particles[i].y += particles[i].vy;
            particles[i].alpha -= 0.025;
            if (particles[i].alpha <= 0) particles.splice(i, 1);
        }

        if (gameState === "aiming") {
            aimAngle += 0.01 * aimDirection;
            if (aimAngle > 0.45) aimDirection = -1;
            if (aimAngle < -0.45) aimDirection = 1;
            ball.y = player.y + Math.sin(aimAngle)*10;
            ball.x = player.x + Math.cos(aimAngle)*10;
            return;
        }

        if (gameState !== "active_scramble") return;

        // --- 1. USER MOVEMENT NAVIGATION ---
        if (keys["ArrowLeft"] && player.x > player.r) player.x -= player.speed;
        if (keys["ArrowRight"] && player.x < canvas.width - player.r) player.x += player.speed;
        if (keys["ArrowUp"] && player.y > 50 + player.r) player.y -= player.speed;
        if (keys["ArrowDown"] && player.y < canvas.height - player.r) player.y += player.speed;

        // --- 2. FLYING BALL PHYSICS & INITIAL CRASH ---
        if (ball.state === "flying") {
            ball.x += ball.vx;
            ball.y += ball.vy;

            if (ball.y < 50 || ball.y > canvas.height) ball.vy *= -1;
            
            if (ball.x + ball.r >= stackX - 30 && ball.x - ball.r <= stackX + 30) {
                stones.forEach(stone => {
                    if (!stone.isShattered) {
                        stone.isShattered = true;
                        screenShake = 12;
                        stone.vx = (Math.random() * 5) + 2;
                        stone.vy = (Math.random() - 0.5) * 8;
                        createExplosion(stone.x, stone.y, stone.color, 6);
                    }
                });
                ball.state = "ai_hunting";
                feedbackText = "STONES BROKEN! RUN AND REBUILD THE STACK!";
                feedbackTimer = 90;
            }

            if (ball.x > canvas.width + 50) ball.state = "ai_hunting";
        }

        // --- 3. BRICK SLIDING & ITEM COLLECTION ---
        stones.forEach(stone => {
            if (stone.isShattered && !stone.isCollected) {
                stone.x += stone.vx;
                stone.y += stone.vy;
                stone.vx *= 0.94; 
                stone.vy *= 0.94;

                if (stone.x < 40) stone.x = 40;
                if (stone.x > canvas.width - 40) stone.x = canvas.width - 40;
                if (stone.y < 70) stone.y = 70;
                if (stone.y > canvas.height - 30) stone.y = canvas.height - 30;

                let distToPlayer = Math.hypot(player.x - stone.x, player.y - stone.y);
                if (distToPlayer < player.r + 15) {
                    stone.isCollected = true;
                    createExplosion(stone.x, stone.y, "#ffffff", 5);
                }
            }
        });

        // --- 4. PILE RESTORATION ASSEMBLY ---
        let distToBasePlate = Math.hypot(player.x - stackX, player.y - stackBaseY);
        let collectedTotal = stones.filter(s => s.isCollected).length;

        if (distToBasePlate < basePlateRadius && collectedTotal > stonesRebuiltCount) {
            let currentTargetStone = stones[stonesRebuiltCount];
            if (currentTargetStone) {
                currentTargetStone.x = stackX;
                currentTargetStone.y = stackBaseY - (stonesRebuiltCount * currentTargetStone.h);
                stonesRebuiltCount++;
                createExplosion(stackX, currentTargetStone.y, "var(--neon-cyan)", 10);
                screenShake = 4;

                if (stonesRebuiltCount === 7) {
                    gameState = "victory";
                    gameScore += 100;
                    feedbackText = "🔥 PITTO VICTORY! STACK FULLY RESTORED!";
                    fetch('/add_reward', {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({ reward: 100 })
                    }).catch(err => console.log("Vault lag:", err));
                }
            }
        }

        // --- 5. RIVAL ATTACK PATTERNS & RETRIEVAL ---
        if (ball.state === "ai_hunting") {
            let primaryChaser = defenders[0];
            let dist1 = Math.hypot(defenders[0].x - ball.x, defenders[0].y - ball.y);
            let dist2 = Math.hypot(defenders[1].x - ball.x, defenders[1].y - ball.y);
            if (dist2 < dist1) primaryChaser = defenders[1];

            defenders.forEach(d => {
                if (d === primaryChaser && Math.hypot(d.x - ball.x, d.y - ball.y) > 15) {
                    let angle = Math.atan2(ball.y - d.y, ball.x - d.x);
                    d.x += Math.cos(angle) * 3.2;
                    d.y += Math.sin(angle) * 3.2;
                } else {
                    d.x += d.vx; d.y += d.vy;
                    if (d.x < 350 || d.x > 760) d.vx *= -1;
                    if (d.y < 70 || d.y > canvas.height - 30) d.vy *= -1;
                }

                if (d.attackCooldown > 0) d.attackCooldown--;

                if (Math.hypot(d.x - ball.x, d.y - ball.y) < 25 && d.attackCooldown <= 0) {
                    d.attackCooldown = 100; 
                    let throwAngle = Math.atan2(player.y - d.y, player.x - d.x);
                    ball.vx = Math.cos(throwAngle) * 7.5;
                    ball.vy = Math.sin(throwAngle) * 7.5;
                }
            });

            ball.x += ball.vx;
            ball.y += ball.vy;
            ball.vx *= 0.98; ball.vy *= 0.98; 

            if (ball.y < 50 || ball.y > canvas.height) ball.vy *= -1;
            if (ball.x < 0 || ball.x > canvas.width) ball.vx *= -1;

            // Collision check against User Character
            let strikeDistance = Math.hypot(ball.x - player.x, ball.y - player.y);
            if (strikeDistance < player.r + ball.r && Math.hypot(ball.vx, ball.vy) > 1.5) {
                gameState = "game_over";
                feedbackText = "💥 OUT! YOU WERE TAGGED BY THE BALL!";
                createExplosion(player.x, player.y, "#ff0000", 25);
                screenShake = 20;
            }
        }
    }

    function drawCustomMannequin(ctx, x, y, shirt, hat, accessory, isAI=false) {
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.beginPath(); ctx.arc(x, y + 16, 14, 0, Math.PI*2); ctx.fill();

        ctx.fillStyle = isAI ? "#8b9bb4" : "#ffcc99";
        ctx.fillRect(x - 10, y - 22, 20, 20); 

        if (shirt === "Cricket Jersey") {
            ctx.fillStyle = "#006633"; ctx.fillRect(x - 14, y, 28, 18);
            ctx.fillStyle = "#ffd700"; ctx.fillRect(x - 2, y + 4, 4, 4);
        } else if (shirt === "Arcade Jacket") {
            ctx.fillStyle = "#ff007f"; ctx.fillRect(x - 14, y, 28, 18);
            ctx.fillStyle = "#00f3ff"; ctx.fillRect(x - 2, y, 4, 18);
        } else if (isAI) {
            ctx.fillStyle = "#ff3333"; ctx.fillRect(x - 12, y, 24, 18); 
        } else {
            ctx.fillStyle = "#4a235a"; ctx.fillRect(x - 12, y, 24, 18);
        }

        ctx.fillStyle = "#000000";
        if (isAI) {
            ctx.fillStyle = "#ff0000"; 
            ctx.fillRect(x - 6, y - 14, 4, 3); ctx.fillRect(x + 2, y - 14, 4, 3);
        } else {
            ctx.fillRect(x - 5, y - 13, 3, 3); ctx.fillRect(x + 3, y - 13, 3, 3);
        }

        if (!isAI && accessory === "Retro Sunglasses") {
            ctx.fillStyle = "#00f3ff";
            ctx.fillRect(x - 7, y - 15, 6, 5); ctx.fillRect(x + 1, y - 15, 6, 5);
        }

        if (!isAI && hat === "Chacha Topi") {
            ctx.fillStyle = "#4a2711"; ctx.fillRect(x - 11, y - 27, 22, 6);
        } else if (!isAI && hat === "Sindhi Cap") {
            ctx.fillStyle = "#990022"; ctx.fillRect(x - 12, y - 27, 24, 6);
        } else if (!isAI && hat === "Golden Cap") {
            ctx.fillStyle = "#ffd700"; ctx.fillRect(x - 12, y - 28, 24, 7);
        }
    }

    function draw() {
        ctx.save();
        if (screenShake > 0) {
            ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Grid Lines
        ctx.strokeStyle = "rgba(0, 243, 255, 0.05)";
        for (let i = 0; i < canvas.width; i += 40) {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
        }
        for (let j = 40; j < canvas.height; j += 40) {
            ctx.beginPath(); ctx.moveTo(0, j); ctx.lineTo(canvas.width, j); ctx.stroke();
        }

        // Base Circle Target Ring
        ctx.strokeStyle = "rgba(0, 243, 255, 0.3)"; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(stackX, stackBaseY + 6, basePlateRadius, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]); ctx.fillStyle = "rgba(0, 243, 255, 0.04)"; ctx.fill();

        // Target Aim Trajectory Line
        if (gameState === "aiming") {
            ctx.strokeStyle = "rgba(255, 0, 127, 0.4)"; ctx.lineWidth = 2; ctx.setLineDash([4, 8]);
            ctx.beginPath(); ctx.moveTo(player.x, player.y);
            ctx.lineTo(player.x + Math.cos(aimAngle) * 450, player.y + Math.sin(aimAngle) * 450);
            ctx.stroke(); ctx.setLineDash([]);
        }

        // Particles
        particles.forEach(p => {
            ctx.save(); ctx.globalAlpha = p.alpha; ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI*2); ctx.fill(); ctx.restore();
        });

        // Stones Rendering
        stones.forEach((stone, index) => {
            if (!stone.isShattered || (stone.isShattered && !stone.isCollected)) {
                ctx.fillStyle = stone.color; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1;
                if (stone.isShattered) {
                    ctx.fillStyle = "rgba(0,0,0,0.3)";
                    ctx.fillRect(stone.x - stone.w/2 + 4, stone.y + 4, stone.w, stone.h);
                    ctx.fillStyle = stone.color;
                }
                ctx.fillRect(stone.x - stone.w / 2, stone.y, stone.w, stone.h);
                ctx.strokeRect(stone.x - stone.w / 2, stone.y, stone.w, stone.h);
                if (!stone.isShattered) {
                    ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.font = "bold 8px Arial";
                    ctx.fillText(7 - index, stone.x - 2, stone.y + 9);
                }
            }
        });

        // Ball Graphics
        ctx.fillStyle = "var(--neon-pink)"; ctx.shadowBlur = 10; ctx.shadowColor = "var(--neon-pink)";
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;

        // Render Actors
        drawCustomMannequin(ctx, player.x, player.y, activeGear.shirt, activeGear.hat, activeGear.accessory, false);
        defenders.forEach(d => drawCustomMannequin(ctx, d.x, d.y, null, null, null, true));

        // Upper Header HUD Element
        ctx.fillStyle = "rgba(8, 4, 18, 0.9)"; ctx.fillRect(0, 0, canvas.width, 50);
        ctx.strokeStyle = "var(--neon-cyan)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 50); ctx.lineTo(canvas.width, 50); ctx.stroke();

        ctx.fillStyle = "#ffffff"; ctx.font = "bold 13px 'Courier New', monospace";
        ctx.fillText(`🎮 MATCH STATE: ${gameState.toUpperCase()}`, 20, 30);
        
        ctx.fillStyle = "#441a66"; ctx.fillRect(260, 18, 140, 14);
        ctx.fillStyle = "var(--neon-green)"; ctx.fillRect(260, 18, (stonesRebuiltCount / 7) * 140, 14);
        ctx.fillStyle = "#fff"; ctx.font = "bold 10px 'Courier New'";
        ctx.fillText(`STACK PROGRESS: ${stonesRebuiltCount}/7`, 272, 29);

        let uncollectedCount = stones.filter(s => s.isShattered && !s.isCollected).length;
        ctx.fillStyle = "var(--neon-pink)"; ctx.fillText(`💎 LOOSE STONES: ${uncollectedCount}`, 430, 30);

        if (feedbackTimer > 0) {
            ctx.fillStyle = "var(--neon-cyan)"; ctx.font = "bold 12px 'Courier New'";
            ctx.fillText(`📢 ${feedbackText}`, 20, 78);
        }

        // Overlay Game States
        if (gameState === "victory" || gameState === "game_over") {
            ctx.fillStyle = "rgba(6, 3, 14, 0.94)"; ctx.fillRect(0, 50, canvas.width, canvas.height - 50);
            ctx.textAlign = "center";
            if (gameState === "victory") {
                ctx.fillStyle = "var(--neon-green)"; ctx.font = "bold 34px 'Courier New'";
                ctx.fillText("✨ SHAABASH! VICTORY! ✨", canvas.width / 2, 180);
                ctx.fillStyle = "#fff"; ctx.font = "18px 'Courier New'";
                ctx.fillText("You successfully restacked all 7 stones before getting hit!", canvas.width / 2, 230);
            } else {
                ctx.fillStyle = "var(--neon-pink)"; ctx.font = "bold 34px 'Courier New'";
                ctx.fillText("💥 CRITICAL HIT! YOU'RE OUT! 💥", canvas.width / 2, 190);
                ctx.fillStyle = "#aaa"; ctx.font = "16px 'Courier New'";
                ctx.fillText("The AI defenders tagged your jersey with a power shot throw.", canvas.width / 2, 240);
            }
            ctx.fillStyle = "#ffffff"; ctx.font = "12px 'Courier New'";
            ctx.fillText("CLICK ANYWHERE INSIDE THE ARENA BOX TO LAUNCH A REMATCH", canvas.width / 2, 340);
            ctx.textAlign = "left";
        }
        ctx.restore();
    }

    function gameLoop() { update(); draw(); requestAnimationFrame(gameLoop); }
    gameLoop();
}
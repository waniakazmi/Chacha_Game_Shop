const canvas = document.getElementById("patangCanvas");

if (canvas) {
    const ctx = canvas.getContext("2d");

    // Game states: "flying", "tangled_battle", "victory", "defeat"
    let gameState = "flying";
    let enemiesDefeated = 0;
    let feedbackText = "INTERSECT RIVAL STRINGS TO ENGAGE THE DUEL!";
    let feedbackTimer = 120;
    let screenShake = 0;

    // Load active cosmetics from avatar shop profile
    let activeGear = { hat: null, shirt: null, accessory: null };
    fetch('/get_avatar')
        .then(res => res.json())
        .then(data => { activeGear = data; })
        .catch(err => console.log("Shop profile sync deferred:", err));

    // Dynamic wind vectors mapping
    let wind = { power: 1.5, angle: 0, time: 0 };

    // Decorative ambient background kites for festival vibe
    let ambientKites = [];
    for(let i = 0; i < 12; i++) {
        ambientKites.push({
            x: Math.random() * canvas.width,
            y: 60 + Math.random() * 180,
            w: 8 + Math.random() * 8,
            h: 8 + Math.random() * 8,
            color: ["#ff5500", "#ffd700", "#9400d3", "#00ff00", "#ff00ff"][Math.floor(Math.random() * 5)],
            driftSpeed: 0.2 + Math.random() * 0.4
        });
    }

    // Player Kite Structure Model (Spawns perfectly visible in center-left sky)
    let playerKite = {
        x: 200, y: 180, 
        w: 38, h: 38, 
        speed: 4.5,
        color: "#00f3ff",
        stringOriginX: 120,
        stringOriginY: 480
    };

    // Enemy AI Kite Configuration (Spawns perfectly visible in center-right sky)
    let enemyKite = {
        x: 550, y: 160,
        w: 38, h: 38,
        speed: 2.5,
        color: "#ff007f",
        stringOriginX: 680,
        stringOriginY: 480,
        vy: 1.8,
        isSliced: false
    };

    // Tug-Of-War Tangle Battle Gauge 
    let battleGauge = 50; 
    let keys = {};
    let particles = [];

    // Setup Keyboard Listeners
    window.addEventListener("keydown", e => {
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
        
        if (e.code === "Space" && gameState === "tangled_battle") {
            battleGauge -= 7; // Pull bar towards player victory
            createExplosion((playerKite.x + enemyKite.x)/2, (playerKite.y + enemyKite.y)/2, "#ffffff", 5);
            screenShake = 4;
        }
        keys[e.code] = true;
    });
    window.addEventListener("keyup", e => keys[e.code] = false);

    function resetEnemyKite() {
        // Enforce strict canvas safe containment padding box on respawn
        enemyKite.x = 450 + Math.random() * 220;
        enemyKite.y = 80 + Math.random() * 160;
        enemyKite.isSliced = false;
        let rivalColors = ["#ff0055", "#ffcc00", "#b500ff", "#33ff00", "#ff5500"];
        enemyKite.color = rivalColors[Math.floor(Math.random() * rivalColors.length)];
        battleGauge = 50;
    }

    function createExplosion(x, y, color, count=10) {
        for(let i=0; i<count; i++) {
            particles.push({
                x: x, y: y,
                vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6,
                color: color, radius: Math.random() * 2.5 + 1, alpha: 1
            });
        }
    }

    function checkLineIntersection(p1, p2, p3, p4) {
        let det = (p2.x - p1.x) * (p4.y - p3.y) - (p4.x - p3.x) * (p2.y - p1.y);
        if (det === 0) return false; 
        let lambda = ((p4.y - p3.y) * (p4.x - p1.x) + (p3.x - p4.x) * (p4.y - p1.y)) / det;
        let gamma = ((p1.y - p2.y) * (p4.x - p1.x) + (p2.x - p1.x) * (p4.y - p1.y)) / det;
        return (0 < lambda && lambda < 1) && (0 < gamma && gamma < 1);
    }

    function update() {
        if (screenShake > 0) screenShake *= 0.85;
        if (feedbackTimer > 0) feedbackTimer--;

        // Update active sparks particles
        for (let i = particles.length - 1; i >= 0; i--) {
            particles[i].x += particles[i].vx;
            particles[i].y += particles[i].vy;
            particles[i].alpha -= 0.025;
            if (particles[i].alpha <= 0) particles.splice(i, 1);
        }

        // Animate ambient festival backdrop decorations
        ambientKites.forEach(ak => {
            ak.x += ak.driftSpeed;
            ak.y += Math.sin(Date.now() * 0.001 + ak.x) * 0.15;
            if (ak.x > canvas.width + 20) ak.x = -20;
        });

        // Calculate dynamic wind shifting vectors
        wind.time += 0.01;
        wind.angle = Math.sin(wind.time) * 0.3;
        let windDriftX = Math.cos(wind.angle) * wind.power;

        if (gameState === "flying") {
            // Player Movement Controls
            if (keys["ArrowLeft"]) playerKite.x -= playerKite.speed;
            if (keys["ArrowRight"]) playerKite.x += playerKite.speed;
            if (keys["ArrowUp"]) playerKite.y -= playerKite.speed;
            if (keys["ArrowDown"]) playerKite.y += playerKite.speed;

            // Apply light wind drift variables
            playerKite.x += windDriftX * 0.3;

            // STRICT BOUNDARIES CHECK: Keep player kite completely on the visible screen
            if (playerKite.x < 40) playerKite.x = 40;
            if (playerKite.x > canvas.width - 40) playerKite.x = canvas.width - 40;
            if (playerKite.y < 70) playerKite.y = 70;
            if (playerKite.y > 320) playerKite.y = 320; // Stay high above the rooftops

            // AI Patrolling Mechanics
            if (!enemyKite.isSliced) {
                enemyKite.y += enemyKite.vy;
                enemyKite.x += windDriftX * 0.4;

                // STRICT BOUNDARIES CHECK: Keep AI within its side's screen boundaries
                if (enemyKite.y < 70 || enemyKite.y > 280) enemyKite.vy *= -1;
                if (enemyKite.x < 420) { enemyKite.x = 420; windDriftX *= -1; }
                if (enemyKite.x > canvas.width - 40) { enemyKite.x = canvas.width - 40; windDriftX *= -1; }

                // Line Collision Intersect Tracing
                let lineIntersect = checkLineIntersection(
                    {x: playerKite.stringOriginX, y: playerKite.stringOriginY}, {x: playerKite.x, y: playerKite.y},
                    {x: enemyKite.stringOriginX, y: enemyKite.stringOriginY}, {x: enemyKite.x, y: enemyKite.y}
                );

                if (lineIntersect) {
                    gameState = "tangled_battle";
                    feedbackText = "⚠️ MANJHA TANGLED! RAPIDLY SMASH SPACEBAR FOR KHEENCH PULLS!";
                    feedbackTimer = 120;
                }
            }
        }

        if (gameState === "tangled_battle") {
            // AI struggle factor scales with score
            battleGauge += 0.50 + (enemiesDefeated * 0.06);

            // Shaking tension effect
            playerKite.x += (Math.random() - 0.5) * 2;
            enemyKite.x += (Math.random() - 0.5) * 2;

            if (battleGauge <= 0) {
                gameState = "flying";
                enemyKite.isSliced = true;
                enemiesDefeated++;
                feedbackText = "🎉 BO KATA!! YOU CUT THE RIVAL KITE!";
                feedbackTimer = 120;
                screenShake = 15;
                createExplosion(enemyKite.x, enemyKite.y, enemyKite.color, 35);
                
                fetch('/add_reward', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({ reward: 50 })
                }).catch(err => console.log("Reward deferred:", err));

                setTimeout(() => { resetEnemyKite(); }, 2000);

            } else if (battleGauge >= 100) {
                gameState = "defeat";
                feedbackText = "💥 DHEEL FAILURE! YOUR MANJHA STRING WAS SEVERED!";
                createExplosion(playerKite.x, playerKite.y, playerKite.color, 40);
                screenShake = 20;
            }
        }

        if (enemyKite.isSliced) {
            enemyKite.y += 4;
            enemyKite.x += 1.5; 
        }
    }

    function drawKiteShape(ctx, x, y, w, h, color) {
        ctx.fillStyle = color;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        ctx.moveTo(x, y - h/2);       
        ctx.lineTo(x + w/2, y);       
        ctx.lineTo(x, y + h/2);       
        ctx.lineTo(x - w/2, y);       
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y - h/2); ctx.lineTo(x, y + h/2);
        ctx.moveTo(x - w/2, y); ctx.lineTo(x + w/2, y);
        ctx.stroke();

        // Decorative Tail
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x, y + h/2);
        ctx.lineTo(x - 10, y + h/2 + 12);
        ctx.lineTo(x + 10, y + h/2 + 12);
        ctx.closePath();
        ctx.fill();
    }

    function draw() {
        ctx.save();
        if (screenShake > 0) {
            ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 🌅 1. RICH VIBRANT SUNSET SKY GRADIENT (Lahore Basant Atmosphere)
        let skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        skyGrad.addColorStop(0, "#0f0c20"); // Deep evening twilight
        skyGrad.addColorStop(0.4, "#2b1055"); // Royal violet purple
        skyGrad.addColorStop(0.75, "#7a1f5c"); // Magenta horizon edge
        skyGrad.addColorStop(1, "#d45b24"); // Warm orange rooftop glow
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // 🪁 2. DRAW DECORATIVE BACKGROUND AMBIENT FESTIVAL KITES
        ambientKites.forEach(ak => {
            ctx.fillStyle = ak.color; ctx.globalAlpha = 0.25;
            ctx.beginPath();
            ctx.moveTo(ak.x, ak.y - ak.h/2); ctx.lineTo(ak.x + ak.w/2, ak.y);
            ctx.lineTo(ak.x, ak.y + ak.h/2); ctx.lineTo(ak.x - ak.w/2, ak.y);
            ctx.closePath(); ctx.fill();
        });
        ctx.globalAlpha = 1.0; // Reset alpha layers

        // 🏮 3. DRAW STRUNG OVERHEAD FAIRY BANNER FESTIVAL LIGHTS
        ctx.strokeStyle = "rgba(255, 255, 255, 0.15)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(400, -350, 420, 0, Math.PI); ctx.stroke();
        for(let l=60; l < canvas.width - 40; l += 55) {
            let ly = 72 + Math.sin(l * 0.003) * 10;
            ctx.fillStyle = l % 2 === 0 ? "#ffd700" : "#ff007f";
            ctx.shadowBlur = 8; ctx.shadowColor = ctx.fillStyle;
            ctx.beginPath(); ctx.arc(l, ly, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.shadowBlur = 0; // Reset glow bloom effects

        // 🏙️ 4. DETAILED OLD CITY ROOFTOP FACADES AND STREET LINES SILHOUETTES
        ctx.fillStyle = "#110924"; // Distant background layer buildings
        ctx.fillRect(20, 360, 90, 120);
        ctx.fillRect(240, 340, 110, 140);
        ctx.fillRect(520, 350, 85, 130);

        ctx.fillStyle = "#070312"; // Foreground structural active layer blocks
        ctx.fillRect(80, 390, 140, 90);      // Left house structure
        ctx.fillRect(380, 380, 120, 100);     // Central block structure
        ctx.fillRect(620, 395, 150, 85);      // Right side structural house

        // Draw lighted windows on the houses to make them look alive
        ctx.fillStyle = "rgba(255, 215, 0, 0.6)";
        ctx.fillRect(110, 420, 15, 22); ctx.fillRect(145, 420, 15, 22);
        ctx.fillRect(410, 415, 18, 22); ctx.fillRect(455, 415, 18, 22);
        ctx.fillRect(660, 425, 16, 20); ctx.fillRect(700, 425, 16, 20);

        // 🧑‍🤝‍🧑 5. CHEERING SPECTATORS AND PEOPLE CROWDS SYNC ON THE ROOFTOPS
        ctx.fillStyle = "#030108";
        function drawPersonSilhouette(px, py) {
            ctx.beginPath(); ctx.arc(px, py - 14, 5, 0, Math.PI*2); ctx.fill(); // Head
            ctx.fillRect(px - 6, py - 9, 12, 10); // Torso body frame
        }
        drawPersonSilhouette(95, 390); drawPersonSilhouette(185, 390); // People on left roof
        drawPersonSilhouette(400, 380); drawPersonSilhouette(465, 380); // People on center roof
        drawPersonSilhouette(640, 395); drawPersonSilhouette(730, 395); // People on right roof

        // --- 6. DRAW ACTIVE INTERCONNECTING MANJHA STRINGS ---
        ctx.strokeStyle = gameState === "tangled_battle" ? "#ffcc00" : "rgba(255, 255, 255, 0.65)";
        ctx.lineWidth = gameState === "tangled_battle" ? 3.0 : 1.5;
        ctx.beginPath();
        ctx.moveTo(playerKite.stringOriginX, playerKite.stringOriginY);
        ctx.lineTo(playerKite.x, playerKite.y);
        ctx.stroke();

        if (!enemyKite.isSliced) {
            ctx.strokeStyle = gameState === "tangled_battle" ? "#ffcc00" : "rgba(255, 90, 140, 0.55)";
            ctx.lineWidth = gameState === "tangled_battle" ? 3.0 : 1.5;
            ctx.beginPath();
            ctx.moveTo(enemyKite.stringOriginX, enemyKite.stringOriginY);
            ctx.lineTo(enemyKite.x, enemyKite.y);
            ctx.stroke();
        }

        // --- 7. DRAW PARTICLE SPARK BURSTS EFFECT PATHS ---
        particles.forEach(p => {
            ctx.save(); ctx.globalAlpha = p.alpha; ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI*2); ctx.fill(); ctx.restore();
        });

        // --- 8. RENDER THE INTERACTIVE KITES (Strictly Framed In Bounds) ---
        drawKiteShape(ctx, playerKite.x, playerKite.y, playerKite.w, playerKite.h, playerKite.color);
        if (enemyKite.y < canvas.height + 60) {
            drawKiteShape(ctx, enemyKite.x, enemyKite.y, enemyKite.w, enemyKite.h, enemyKite.color);
        }

        // --- 9. DISPLAY FIXED HEADER STATS BAR HUD CONTROLS ---
        ctx.fillStyle = "rgba(5, 3, 14, 0.92)";
        ctx.fillRect(0, 0, canvas.width, 50);
        ctx.strokeStyle = "var(--neon-pink)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 50); ctx.lineTo(canvas.width, 50); ctx.stroke();

        ctx.fillStyle = "#ffffff"; ctx.font = "bold 13px 'Courier New', monospace";
        ctx.fillText(`🪁 ARENA DUEL: ${gameState.toUpperCase()}`, 20, 30);
        ctx.fillStyle = "var(--neon-green)";
        ctx.fillText(`✂️ SCORE: ${enemiesDefeated} CUTS`, 260, 30);

        ctx.fillStyle = "#aaa"; ctx.font = "11px 'Courier New'";
        let windDirIcon = Math.cos(wind.angle) > 0 ? "👉" : "👈";
        ctx.fillText(`💨 WIND: ${windDirIcon} ${(wind.power * 12).toFixed(0)} KPH`, 420, 30);

        if (feedbackTimer > 0) {
            ctx.fillStyle = "var(--neon-cyan)";
            ctx.font = "bold 12px 'Courier New'";
            ctx.fillText(`📢 ${feedbackText}`, 20, 78);
        }

        // --- 10. REALTIME COMPETITION POWER SLIDER TANGLE OVERLAY BAR ---
        if (gameState === "tangled_battle") {
            let barX = canvas.width / 2 - 140;
            let barY = 120; let barW = 280; let barH = 18;

            ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(barX, barY, barW, barH);
            ctx.strokeStyle = "#ffffff"; ctx.strokeRect(barX, barY, barW, barH);

            // Left Side Filled segment representation metric gauge indicator
            ctx.fillStyle = "var(--neon-cyan)";
            ctx.fillRect(barX, barY, ((100 - battleGauge) / 100) * barW, barH);

            ctx.strokeStyle = "var(--neon-pink)"; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(barX + (barW * ((100 - battleGauge) / 100)), barY - 4);
            ctx.lineTo(barX + (barW * ((100 - battleGauge) / 100)), barY + barH + 4);
            ctx.stroke();

            ctx.fillStyle = "#fff"; ctx.font = "bold 11px 'Courier New'";
            ctx.fillText("⚡ SPAM SPACEBAR (KHEENCH!)", barX + 50, barY - 10);
        }

        // --- 11. CRITICAL TERMINATION FAILURE LOOPS SCREEN PANELS ---
        if (gameState === "defeat") {
            ctx.fillStyle = "rgba(6, 3, 14, 0.96)";
            ctx.fillRect(0, 50, canvas.width, canvas.height - 50);

            ctx.textAlign = "center";
            ctx.fillStyle = "var(--neon-pink)"; ctx.font = "bold 32px 'Courier New'";
            ctx.fillText("💥 BO KATA! YOU WERE CUT! 💥", canvas.width / 2, 190);
            ctx.fillStyle = "#aaa"; ctx.font = "16px 'Courier New'";
            ctx.fillText(`The rival string cut your line clean. Total score: ${enemiesDefeated} cuts.`, canvas.width / 2, 240);
            
            ctx.fillStyle = "#ffffff"; ctx.font = "12px 'Courier New'";
            ctx.fillText("PRESS F5 ON YOUR KEYBOARD TO LAUNCH BACK INTO LAHORE SKIES", canvas.width / 2, 330);
            ctx.textAlign = "left";
        }
        ctx.restore();
    }

    function gameLoop() {
        update();
        draw();
        requestAnimationFrame(gameLoop);
    }
    gameLoop();
}
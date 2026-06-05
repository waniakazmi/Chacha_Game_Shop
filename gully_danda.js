const canvas = document.getElementById("gullyCanvas");

if (canvas) {
    const ctx = canvas.getContext("2d");

    // Game Core States: "aiming", "swinging", "hit_impact", "flight", "result"
    let gameState = "aiming"; 
    
    // Power & Timing Metagame
    let barX = 200;
    let barSpeed = 7; 
    const barWidth = 400;
    const targetWidth = 35; // Made slightly narrower for a true championship challenge!
    const targetX = barX + (barWidth / 2) - (targetWidth / 2);
    let markerX = barX;

    // Advanced Physics & Camera Tracking
    let gully = { x: 140, y: 335, vx: 0, vy: 0, radius: 6, angle: 0, spin: 0 };
    const gravity = 0.22;
    let groundY = 345;
    let cameraX = 0;
    let targetCameraX = 0;
    let screenShake = 0;
    
    // Character Frame Animations
    let player = { x: 100, y: 285, width: 45, height: 60 };
    let swingFrame = 0; // 0 = Stance, 1 = Wind-up, 2 = Release Swing
    let particles = [];

    // ===========================================================
    // WARDROBE AVATAR DISPATCH SYSTEM
    // ===========================================================
    let activeGear = { hat: null, shirt: null, accessory: null };

    fetch('/get_avatar')
        .then(res => res.json())
        .then(data => { activeGear = data; })
        .catch(err => console.log("Avatar data fetch paused:", err));
    // ===========================================================

    // Scoring & UI Feedback Metrics
    let gullyDist = 0;
    let earnedCoins = 0;
    let feedbackText = "";
    let feedbackColor = "#fff";
    let crowdJumpOffset = 0;

    // Generate Stadium Crowd Spectator Rows
    let crowdRows = [];
    for (let r = 0; r < 3; r++) {
        let rowY = 130 + (r * 35);
        let count = 45;
        for (let i = 0; i < count; i++) {
            crowdRows.push({
                x: i * 22 + (r * 10),
                baseY: rowY,
                color: ["#ff007f", "#00f3ff", "#39ff14", "#ffb700", "#9d00ff"][Math.floor(Math.random() * 5)],
                phase: Math.random() * Math.PI * 2
            });
        }
    }

    // Stadium Boundary Distance Flagpoles
    let distanceMarkers = [
        { x: 500, label: "50 Yds" },
        { x: 1000, label: "100 Yds" },
        { x: 1500, label: "150 Yds" },
        { x: 2000, label: "200 Yds" },
        { x: 2500, label: "SUPER SIXER BOUNDARY" }
    ];

    function resetSimulation() {
        gameState = "aiming";
        markerX = barX;
        cameraX = 0;
        targetCameraX = 0;
        swingFrame = 0;
        gully.x = 140;
        gully.y = 335;
        gully.vx = 0;
        gully.vy = 0;
        gully.angle = 0;
        particles = [];
    }

    function handleStrike() {
        if (gameState === "aiming") {
            gameState = "swinging";
            swingFrame = 1; // Pull danda stick back

            // Process hit calculation half-way through the rapid physical swing animation
            setTimeout(() => {
                swingFrame = 2; // Impact smash frame
                let hitDiff = Math.abs(markerX - (targetX + targetWidth / 2));
                gameState = "hit_impact";
                screenShake = 12; // Shake screen on strike!

                if (hitDiff <= targetWidth / 2) {
                    gully.vx = Math.random() * 3 + 17; 
                    gully.vy = -(Math.random() * 4 + 14);
                    gully.spin = 0.25;
                    feedbackText = "💥 CHAMINOSITY STADIUM SIXER!!";
                    feedbackColor = "#39ff14";
                    earnedCoins = 50;
                } else if (hitDiff <= targetWidth) {
                    gully.vx = Math.random() * 3 + 10;
                    gully.vy = -(Math.random() * 3 + 9);
                    gully.spin = 0.15;
                    feedbackText = "🏏 CRACKING BOUNDARY SHOT!";
                    feedbackColor = "#00f3ff";
                    earnedCoins = 25;
                } else {
                    gully.vx = Math.random() * 2 + 4;
                    gully.vy = -(Math.random() * 2 + 4);
                    gully.spin = 0.05;
                    feedbackText = "🛑 SWEPT EDGE / FIELDER CATCH";
                    feedbackColor = "#ff007f";
                    earnedCoins = 5;
                }

                gullyDist = 0;

                // Spawn neon spark particles on sweet spot impact
                for(let p=0; p<15; p++) {
                    particles.push({
                        x: gully.x, y: gully.y,
                        vx: (Math.random() - 0.2) * 8, vy: (Math.random() - 0.5) * 8,
                        color: feedbackColor, radius: Math.random() * 3 + 2, alpha: 1
                    });
                }

                setTimeout(() => {
                    gameState = "flight";
                }, 300);
            }, 150);

        } else if (gameState === "result") {
            resetSimulation();
        }
    }

    window.addEventListener("keydown", (e) => { if (e.code === "Space") handleStrike(); });
    canvas.addEventListener("mousedown", handleStrike);

    function update() {
        // Animate Screen Shake Dampener
        if (screenShake > 0) screenShake *= 0.9;

        if (gameState === "aiming") {
            markerX += barSpeed;
            if (markerX > barX + barWidth || markerX < barX) {
                barSpeed = -barSpeed;
            }
            // Ambient calm audience breathing movement
            crowdJumpOffset = Math.sin(Date.now() * 0.003) * 2;
        }
        else if (gameState === "flight" || gameState === "hit_impact") {
            // Hyper jumping crowd cheering on active air flight
            crowdJumpOffset = Math.abs(Math.sin(Date.now() * 0.015) * 12);
        }
        else if (gameState === "result") {
            crowdJumpOffset = earnedCoins >= 25 ? Math.abs(Math.sin(Date.now() * 0.01) * 8) : 0;
        }

        if (gameState === "flight") {
            gully.vy += gravity;
            gully.x += gully.vx;
            gully.y += gully.vy;
            gully.angle += gully.spin;

            // Spawn smoke/wind trails behind flying danda
            if (Math.random() < 0.4) {
                particles.push({
                    x: gully.x, y: gully.y,
                    vx: -2, vy: 0, color: "rgba(255,255,255,0.4)",
                    radius: Math.random() * 4 + 2, alpha: 0.8
                });
            }

            // Clean Camera Interpolation
            if (gully.x - cameraX > 300) {
                targetCameraX = gully.x - 300;
            }
            cameraX += (targetCameraX - cameraX) * 0.1;

            gullyDist = Math.floor(gully.x / 6);

            // Ground Bounce & Friction Logic
            if (gully.y >= groundY) {
                gully.y = groundY;
                gully.vx *= 0.5; 
                gully.vy = -gully.vy * 0.35; 
                gully.spin *= 0.4;

                if (Math.abs(gully.vx) < 0.15) {
                    gully.vx = 0;
                    gameState = "result";

                    fetch('/add_reward', {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({ reward: earnedCoins })
                    });
                }
            }
        }

        // Processing active particles
        for(let i=particles.length-1; i>=0; i--) {
            particles[i].x += particles[i].vx;
            particles[i].y += particles[i].vy;
            particles[i].alpha -= 0.02;
            if(particles[i].alpha <= 0) particles.splice(i, 1);
        }
    }

    function drawDynamicAvatar(xPos, yPos) {
        ctx.save();
        
        // Handle physical animations offsets
        if (swingFrame === 1) xPos -= 5; // Wind back
        if (swingFrame === 2) xPos += 8; // Lunge forward

        // 1. Skin Core
        ctx.fillStyle = "#ffcc99"; 
        ctx.fillRect(xPos + 10, yPos + 10, player.width - 20, 20); // Head
        ctx.fillRect(xPos + 6, yPos + 48, 10, 12); // Left Foot
        ctx.fillRect(xPos + player.width - 16, yPos + 48, 10, 12); // Right Foot

        // 2. Active Shirt Customization Layer
        if (activeGear.shirt === "Shalwar Kameez") {
            ctx.fillStyle = "#ffffff"; 
            ctx.fillRect(xPos, yPos + 26, player.width, 24);
        } else if (activeGear.shirt === "Cricket Jersey") {
            ctx.fillStyle = "#006633"; // Pakistan Green kit
            ctx.fillRect(xPos, yPos + 26, player.width, 24);
            ctx.fillStyle = "#ffd700"; // Jersey gold text trims
            ctx.fillRect(xPos + 4, yPos + 30, player.width - 8, 3);
        } else if (activeGear.shirt === "Arcade Jacket") {
            ctx.fillStyle = "#ff007f"; 
            ctx.fillRect(xPos, yPos + 26, player.width, 24);
            ctx.fillStyle = "#00f3ff"; 
            ctx.fillRect(xPos + player.width/2 - 1, yPos + 26, 2, 24);
        } else {
            ctx.fillStyle = "#2a1b40"; 
            ctx.fillRect(xPos + 4, yPos + 26, player.width - 8, 24);
        }

        // Eyes Base
        ctx.fillStyle = "#000000";
        ctx.fillRect(xPos + 16, yPos + 16, 4, 4);
        ctx.fillRect(xPos + 28, yPos + 16, 4, 4);

        // 3. Active Accessories
        if (activeGear.accessory === "Retro Sunglasses") {
            ctx.fillStyle = "#00f3ff";
            ctx.fillRect(xPos + 12, yPos + 14, 10, 6);
            ctx.fillRect(xPos + 26, yPos + 14, 10, 6);
            ctx.strokeStyle = "#fff";
            ctx.beginPath(); ctx.moveTo(xPos+22, yPos+17); ctx.lineTo(xPos+26, yPos+17); ctx.stroke();
        }

        // 4. Active Topi/Hats
        if (activeGear.hat === "Chacha Topi") {
            ctx.fillStyle = "#553311";
            ctx.fillRect(xPos + 8, yPos + 2, player.width - 16, 9);
        } else if (activeGear.hat === "Sindhi Cap") {
            ctx.fillStyle = "#aa1133";
            ctx.fillRect(xPos + 6, yPos + 2, player.width - 12, 9);
            ctx.fillStyle = "#ffcc00";
            ctx.fillRect(xPos + 12, yPos + 4, 3, 3);
            ctx.fillRect(xPos + 28, yPos + 4, 3, 3);
        } else if (activeGear.hat === "Golden Cap") {
            ctx.fillStyle = "#ffd700";
            ctx.fillRect(xPos + 6, yPos, player.width - 12, 11);
        }

        // ======= LIVE ANIMATED STICK (DANDA) PROP SWING ROUTINE =======
        ctx.strokeStyle = "#d4a373";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        
        if (swingFrame === 0) { // Idle Ready Stance
            ctx.moveTo(xPos + 5, yPos + 40);
            ctx.lineTo(xPos - 12, yPos + 15);
        } else if (swingFrame === 1) { // High Wind-up Backlift
            ctx.moveTo(xPos, yPos + 35);
            ctx.lineTo(xPos - 22, yPos + 2);
        } else if (swingFrame === 2) { // Full Extension Power Release
            ctx.moveTo(xPos + player.width - 10, yPos + 32);
            ctx.lineTo(xPos + player.width + 25, yPos + 28);
            // Swing energy wave
            ctx.strokeStyle = "rgba(0, 243, 255, 0.4)";
            ctx.lineWidth = 12;
            ctx.arc(xPos+15, yPos+35, 30, -0.2, 0.4);
        }
        ctx.stroke();

        ctx.restore();
    }

    function draw() {
        ctx.save();
        // Screen shaking displacement mechanics
        if (screenShake > 0) {
            let dx = (Math.random() - 0.5) * screenShake;
            let dy = (Math.random() - 0.5) * screenShake;
            ctx.translate(dx, dy);
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 🏟️ STADIUM ARENA RENDER PIEPLINE
        // Sky Box Gradient Fill
        let skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        skyGrad.addColorStop(0, "#090314");
        skyGrad.addColorStop(0.6, "#150b2b");
        skyGrad.addColorStop(1, "#26154d");
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Glow Floodlight Arcs (Stadium Structural Frames)
        ctx.fillStyle = "rgba(13, 7, 30, 0.9)";
        ctx.fillRect(0, 80, canvas.width, 160);
        ctx.strokeStyle = "rgba(0, 243, 255, 0.15)";
        ctx.lineWidth = 3;
        ctx.strokeRect(-10, 80, canvas.width + 20, 160);

        // Render Animated Stadium Crowds (Spectator Pixels)
        crowdRows.forEach(spectator => {
            // Rows closer to front bounce on a slightly staggered rhythm wave
            let dynamicJump = Math.sin(spectator.phase + (Date.now() * 0.01)) * (gameState !== "aiming" ? crowdJumpOffset : 1.5);
            ctx.fillStyle = spectator.color;
            
            // Draw small pixel dots representing heads inside stadium chairs
            ctx.beginPath();
            ctx.arc(spectator.x - cameraX * 0.15, spectator.baseY + dynamicJump, 4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Massive Overhead Stadium Floodlight Flares
        for (let l = 0; l < 4; l++) {
            let lx = l * 240 + 60;
            ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
            ctx.beginPath();
            ctx.moveTo(lx, 20);
            ctx.lineTo(lx - 60, canvas.height);
            ctx.lineTo(lx + 60, canvas.height);
            ctx.fill();

            // Light Bulbs
            ctx.fillStyle = "#fff";
            ctx.shadowBlur = 15; ctx.shadowColor = "#00f3ff";
            ctx.fillRect(lx - 20, 20, 40, 6);
            ctx.shadowBlur = 0;
        }

        // Draw Field Pitch Yard Goalposts Markers
        distanceMarkers.forEach(m => {
            let mx = m.x - cameraX;
            if (mx > -150 && mx < canvas.width + 150) {
                ctx.strokeStyle = "rgba(57, 255, 20, 0.25)";
                ctx.lineWidth = 2;
                ctx.setLineDash([6, 6]);
                ctx.beginPath(); ctx.moveTo(mx, 220); ctx.lineTo(mx, groundY); ctx.stroke();
                ctx.setLineDash([]); // Reset

                ctx.fillStyle = "#39ff14";
                ctx.font = "bold 11px Courier New";
                ctx.fillText(m.label, mx + 5, 235);
            }
        });

        // Thick Premium Turf Field Grass Overlay
        ctx.fillStyle = "#123a1a";
        ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);
        ctx.fillStyle = "#1a4d25"; // Alternating outfield turf grass strips
        for(let g=0; g<30; g++) {
            let gx = (g * 120) - (cameraX % 120);
            ctx.fillRect(gx, groundY, 60, canvas.height - groundY);
        }

        // Neon Stadium Base Boundary Line Track
        ctx.strokeStyle = "var(--neon-pink)";
        ctx.lineWidth = 4;
        ctx.shadowBlur = 8; ctx.shadowColor = "var(--neon-pink)";
        ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(canvas.width, groundY); ctx.stroke();
        ctx.shadowBlur = 0;

        // Draw Active Particles Trails
        particles.forEach(p => {
            ctx.save();
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x - cameraX, p.y, p.radius, 0, Math.PI*2); ctx.fill();
            ctx.restore();
        });

        // Draw Player Character Batting Asset Model
        drawDynamicAvatar(player.x, player.y);

        // Draw Ground Launch Block Pedestal
        ctx.fillStyle = "#664422";
        ctx.fillRect(135, 340, 12, 6);

        // UI Target Timing Dashboard Gauges
        if (gameState === "aiming") {
            ctx.strokeStyle = "#00f3ff";
            ctx.lineWidth = 3;
            ctx.strokeRect(barX, 45, barWidth, 22);
            ctx.fillStyle = "#39ff14"; // Sweet spot timing window zone
            ctx.fillRect(targetX, 46, targetWidth, 20);
            ctx.fillStyle = "#ff007f"; // Tracking sweeping marker slider
            ctx.fillRect(markerX, 40, 5, 32);

            ctx.fillStyle = "#fff";
            ctx.font = "bold 13px Courier New";
            ctx.textAlign = "center";
            ctx.fillText("⚡ PRESS SPACEBAR / CLICK TO SWING THE DANDA ⚡", canvas.width / 2, 105);
            ctx.textAlign = "left";
        }
        
        if (gameState === "hit_impact") {
            ctx.fillStyle = feedbackColor;
            ctx.font = "bold 24px Courier New";
            ctx.textAlign = "center";
            ctx.fillText(feedbackText, canvas.width / 2, 110);
            ctx.textAlign = "left";
        }

        // Render Flying Danda Physics Object
        if (gameState === "flight" || gameState === "result") {
            ctx.save();
            ctx.translate(gully.x - cameraX, gully.y);
            ctx.rotate(gully.angle);
            ctx.fillStyle = "#ffb700";
            ctx.shadowBlur = 12; ctx.shadowColor = "#ffb700";
            ctx.fillRect(-18, -3, 36, 6); // Danda Stick Vector Shape
            ctx.restore();
            ctx.shadowBlur = 0;

            // Live HUD Score Tracking Panel
            ctx.fillStyle = "rgba(0,0,0,0.5)";
            ctx.fillRect(20, 20, 310, 50);
            ctx.fillStyle = "#fff";
            ctx.font = "bold 15px Courier New";
            ctx.fillText(`🚀 Distance Tracked: ${gullyDist} Yards`, 35, 40);
            ctx.fillText(`🪙 Projected Vault: +${earnedCoins} Coins`, 35, 60);
        }

        // Leaderboard Result Dashboard
        if (gameState === "result") {
            ctx.fillStyle = "rgba(5, 2, 15, 0.75)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            ctx.textAlign = "center";
            ctx.fillStyle = "#39ff14";
            ctx.font = "bold 32px Courier New";
            ctx.fillText(`STADIUM DRIVE: ${gullyDist} YARDS!`, canvas.width / 2, 150);
            ctx.fillStyle = "#00f3ff";
            ctx.font = "20px Courier New";
            ctx.fillText(`🪙 Transferred to Wallet: +${earnedCoins} Coins`, canvas.width / 2, 200);
            
            ctx.fillStyle = "#fff";
            ctx.font = "14px Courier New";
            ctx.fillText("Press Space or Click Anywhere to Strike Again", canvas.width / 2, 260);
            ctx.textAlign = "left";
        }

        ctx.restore(); // Clear screen shaking transformations safely
    }

    function loop() {
        update();
        draw();
        requestAnimationFrame(loop);
    }
    loop();
}
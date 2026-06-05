const canvas = document.getElementById("chupanCanvas");

if (canvas) {
    const ctx = canvas.getContext("2d");

    let gameState = "countdown";
    let countdownTimer = 3;
    let gameTimer = 45; 
    let lastTime = Date.now();

    let seeker = { x: 50, y: 200, width: 36, height: 36, speed: 5 };
    
    let activeGear = { hat: null, shirt: null, accessory: null };
    fetch('/get_avatar')
        .then(res => res.json())
        .then(data => { activeGear = data; })
        .catch(err => console.log("Avatar linkage paused:", err));

    let props = [
        { x: 200, y: 80, w: 90, h: 60, type: "haystack", label: "🌾 Straw Bundle" },
        { x: 500, y: 60, w: 100, h: 70, type: "charpai", label: "🛏️ Wooden Charpai" },
        { x: 150, y: 280, w: 110, h: 80, type: "stall", label: "🍉 Fruit Stall" },
        { x: 550, y: 260, w: 90, h: 90, type: "wall", label: "🧱 Old Brick Wall" },
        { x: 380, y: 180, w: 70, h: 70, type: "boxes", label: "📦 Cargo Crates" }
    ];

    let hiders = [
        { name: "Bablu", propIdx: 0, found: false, shirt: "Cricket Jersey", points: 15, rustleTimer: Math.random() * 3 + 2 },
        { name: "Pappu", propIdx: 2, found: false, shirt: "Default Vest", points: 10, rustleTimer: Math.random() * 3 + 1 },
        { name: "Zain", propIdx: 4, found: false, shirt: "Arcade Jacket", points: 25, rustleTimer: Math.random() * 4 + 3 }
    ];

    let alerts = [];
    let particles = [];
    let feedbackText = "";
    let feedbackTimer = 0;
    let earnedCoins = 0;
    let keys = {};
    let screenShake = 0;

    let countdownInterval = setInterval(() => {
        if (gameState === "countdown") {
            countdownTimer--;
            if (countdownTimer <= 0) {
                gameState = "hunting";
                clearInterval(countdownInterval);
            }
        }
    }, 1000);

    window.addEventListener("keydown", e => {
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
        keys[e.code] = true;
        if (e.code === "Space" && gameState === "hunting") executeDippaShout();
    });
    window.addEventListener("keyup", e => keys[e.code] = false);
    canvas.addEventListener("mousedown", () => { if (gameState === "game_over") resetMatch(); });

    function resetMatch() {
        seeker.x = 50; seeker.y = 200;
        gameTimer = 45;
        earnedCoins = 0;
        feedbackText = "";
        hiders.forEach(h => { h.found = false; h.rustleTimer = Math.random() * 3 + 2; });
        countdownTimer = 3;
        gameState = "countdown";
        countdownInterval = setInterval(() => {
            if (gameState === "countdown") {
                countdownTimer--;
                if (countdownTimer <= 0) {
                    gameState = "hunting";
                    clearInterval(countdownInterval);
                }
            }
        }, 1000);
    }

    function executeDippaShout() {
        let closeToAnyProp = false;
        props.forEach((prop, idx) => {
            let dist = Math.hypot((seeker.x + 18) - (prop.x + prop.w/2), (seeker.y + 18) - (prop.y + prop.h/2));
            if (dist < 110) {
                closeToAnyProp = true;
                let targetHider = hiders.find(h => h.propIdx === idx && !h.found);
                if (targetHider) {
                    targetHider.found = true;
                    screenShake = 10;
                    feedbackText = `🎉 DIPPA! CAUGHT ${targetHider.name.toUpperCase()}!`;
                    feedbackTimer = 90;
                    earnedCoins += targetHider.points;

                    for(let p=0; p<12; p++) {
                        particles.push({
                            x: prop.x + prop.w/2, y: prop.y + prop.h/2,
                            vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6,
                            color: "#39ff14", radius: Math.random() * 4 + 2, alpha: 1
                        });
                    }
                }
            }
        });

        if (!closeToAnyProp) {
            feedbackText = "💨 Empty spot! Clear air...";
            feedbackTimer = 45;
        }

        if (hiders.every(h => h.found)) triggerEndGame(true);
    }

    function update() {
        if (screenShake > 0) screenShake *= 0.9;
        if (feedbackTimer > 0) feedbackTimer--;
        if (gameState !== "hunting") return;

        let now = Date.now();
        if (now - lastTime >= 1000) {
            gameTimer--;
            lastTime = now;
            if (gameTimer <= 0) triggerEndGame(false);
        }

        if (keys["ArrowLeft"] && seeker.x > 10) seeker.x -= seeker.speed;
        if (keys["ArrowRight"] && seeker.x < canvas.width - 45) seeker.x += seeker.speed;
        if (keys["ArrowUp"] && seeker.y > 40) seeker.y -= seeker.speed;
        if (keys["ArrowDown"] && seeker.y < canvas.height - 45) seeker.y += seeker.speed;

        hiders.forEach(h => {
            if (!h.found) {
                h.rustleTimer -= 0.016;
                if (h.rustleTimer <= 0) {
                    let parentProp = props[h.propIdx];
                    alerts.push({ x: parentProp.x + parentProp.w/2, y: parentProp.y - 10, life: 45, text: "❓" });
                    h.rustleTimer = Math.random() * 4 + 3;
                }
            }
        });

        for (let i = alerts.length - 1; i >= 0; i--) {
            alerts[i].y -= 0.3;
            alerts[i].life--;
            if (alerts[i].life <= 0) alerts.splice(i, 1);
        }

        for(let i = particles.length - 1; i >= 0; i--) {
            particles[i].x += particles[i].vx;
            particles[i].y += particles[i].vy;
            particles[i].alpha -= 0.02;
            if(particles[i].alpha <= 0) particles.splice(i, 1);
        }
    }

    function drawCustomMannequin(ctx, x, y, shirt, hat, accessory, isAI=false) {
        ctx.fillStyle = isAI ? "#e0b094" : "#ffcc99";
        ctx.fillRect(x + 6, y, 24, 24); 
        ctx.fillRect(x + 4, y + 24, 28, 12); 

        if (shirt === "Shalwar Kameez") {
            ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y + 16, 36, 20);
        } else if (shirt === "Cricket Jersey") {
            ctx.fillStyle = "#006633"; ctx.fillRect(x, y + 16, 36, 20);
            ctx.fillStyle = "#ffd700"; ctx.fillRect(x + 16, y + 20, 4, 4);
        } else if (shirt === "Arcade Jacket") {
            ctx.fillStyle = "#ff007f"; ctx.fillRect(x, y + 16, 36, 20);
            ctx.fillStyle = "#00f3ff"; ctx.fillRect(x + 16, y + 16, 4, 20);
        } else {
            ctx.fillStyle = "#3c2a5c"; ctx.fillRect(x + 4, y + 16, 28, 20);
        }

        ctx.fillStyle = "#000"; ctx.fillRect(x + 10, y + 8, 4, 4); ctx.fillRect(x + 22, y + 8, 4, 4);

        if (accessory === "Retro Sunglasses") {
            ctx.fillStyle = "#00f3ff"; ctx.fillRect(x + 8, y + 6, 8, 6); ctx.fillRect(x + 20, y + 6, 8, 6);
        }

        if (hat === "Chacha Topi") {
            ctx.fillStyle = "#553311"; ctx.fillRect(x + 6, y - 5, 24, 6);
        } else if (hat === "Sindhi Cap") {
            ctx.fillStyle = "#aa1133"; ctx.fillRect(x + 4, y - 5, 28, 6);
        } else if (hat === "Golden Cap") {
            ctx.fillStyle = "#ffd700"; ctx.fillRect(x + 4, y - 6, 28, 7);
        }
    }

    function triggerEndGame(isVictory) {
        gameState = "game_over";
        feedbackText = isVictory ? `👑 ROUND CLEAR! Found everyone!` : `⏳ TIME OUT! Hiders won!`;
        if (isVictory) earnedCoins += 30;
        
        if (earnedCoins > 0) {
            fetch('/add_reward', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ reward: earnedCoins })
            });
        }
    }

    function draw() {
        ctx.save();
        if (screenShake > 0) ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = "rgba(255, 0, 127, 0.08)";
        for (let i = 0; i < canvas.width; i += 40) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke(); }
        for (let j = 0; j < canvas.height; j += 40) { ctx.beginPath(); ctx.moveTo(0, j); ctx.lineTo(canvas.width, j); ctx.stroke(); }

        props.forEach(prop => {
            ctx.fillStyle = "rgba(28, 14, 54, 0.85)"; ctx.strokeStyle = "#00f3ff"; ctx.lineWidth = 2;
            ctx.fillRect(prop.x, prop.y, prop.w, prop.h); ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
            ctx.fillStyle = "#8a76ab"; ctx.font = "10px Courier New";
            ctx.fillText(prop.label, prop.x + 6, prop.y + 18);
        });

        particles.forEach(p => {
            ctx.save(); ctx.globalAlpha = p.alpha; ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI*2); ctx.fill(); ctx.restore();
        });

        hiders.forEach(h => {
            if (h.found) {
                let p = props[h.propIdx];
                drawCustomMannequin(ctx, p.x + p.w / 2 - 18, p.y + p.h + 8, h.shirt, null, null, true);
                ctx.fillStyle = "#39ff14"; ctx.font = "bold 10px Courier New";
                ctx.fillText(`✔️ COUGHT`, p.x + p.w / 2 - 25, p.y + p.h + 46);
            }
        });

        alerts.forEach(a => { ctx.fillStyle = "#ff007f"; ctx.font = "bold 20px Courier New"; ctx.fillText(a.text, a.x - 10, a.y); });

        if (gameState === "hunting" || gameState === "countdown") {
            drawCustomMannequin(ctx, seeker.x, seeker.y, activeGear.shirt, activeGear.hat, activeGear.accessory, false);
        }

        ctx.fillStyle = "rgba(10, 5, 20, 0.9)"; ctx.fillRect(0, 0, canvas.width, 40);
        ctx.strokeStyle = "#ff007f"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(canvas.width, 40); ctx.stroke();

        ctx.fillStyle = "#fff"; ctx.font = "bold 14px Courier New";
        ctx.fillText(`⏱️ TIMER: ${gameTimer}s`, 20, 25);
        ctx.fillText(`🪙 REWARD STASH: +${earnedCoins}`, 220, 25);
        ctx.fillText(`🙈 SEEN: ${hiders.filter(h => h.found).length}/${hiders.length}`, canvas.width - 160, 25);

        if (feedbackTimer > 0) { ctx.fillStyle = "#00f3ff"; ctx.font = "bold 15px Courier New"; ctx.fillText(feedbackText, 30, 75); }

        if (gameState === "countdown") {
            ctx.fillStyle = "rgba(7, 3, 18, 0.85)"; ctx.fillRect(0, 40, canvas.width, canvas.height - 40);
            ctx.textAlign = "center"; ctx.fillStyle = "#ff007f"; ctx.font = "bold 36px Courier New";
            ctx.fillText("READY OR NOT, HERE I COME!", canvas.width / 2, 190);
            ctx.fillStyle = "#fff"; ctx.font = "16px Courier New";
            ctx.fillText(`Seeking targets in... [${countdownTimer}]`, canvas.width / 2, 240); ctx.textAlign = "left";
        }

        if (gameState === "game_over") {
            ctx.fillStyle = "rgba(7, 3, 18, 0.95)"; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.textAlign = "center"; ctx.fillStyle = "#39ff14"; ctx.font = "bold 32px Courier New";
            ctx.fillText(feedbackText, canvas.width / 2, 170);
            ctx.fillStyle = "#00f3ff"; ctx.font = "20px Courier New";
            ctx.fillText(`Total Pocket Earnings: +${earnedCoins} Coins`, canvas.width / 2, 220);
            ctx.fillStyle = "#ffffff"; ctx.font = "13px Courier New";
            ctx.fillText("Click Inside Frame Canvas Window To Replay Next Round Match", canvas.width / 2, 280); ctx.textAlign = "left";
        }
        ctx.restore();
    }

    function loop() { update(); draw(); requestAnimationFrame(loop); }
    loop();
}
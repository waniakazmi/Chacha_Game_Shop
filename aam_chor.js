const canvas = document.getElementById("aamCanvas");

if (canvas) {
    const ctx = canvas.getContext("2d");

    let player = { x: 380, y: 330, width: 42, height: 42, speed: 9 };
    let chacha = { x: 400, y: 65, width: 50, height: 40, speed: 4, direction: 1 };
    
    // ===========================================================
    // WARDROBE AVATAR DISPATCH SYSTEM
    // ===========================================================
    let activeGear = { hat: null, shirt: null, accessory: null };

    fetch('/get_avatar')
        .then(res => res.json())
        .then(data => { activeGear = data; })
        .catch(err => console.log("Avatar data fetch paused:", err));
    // ===========================================================
    
    let mangoes = [];
    let stones = [];
    let totalScore = 0;
    let lives = 3;
    let gameOver = false;
    let keys = {};

    window.addEventListener("keydown", e => {
        if (["ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
        keys[e.code] = true;
    });
    window.addEventListener("keyup", e => keys[e.code] = false);

    canvas.addEventListener("mousedown", () => { if (gameOver) resetGame(); });

    function resetGame() {
        player.x = 380;
        chacha.x = 400;
        mangoes = [];
        stones = [];
        totalScore = 0;
        lives = 3;
        gameOver = false;
    }

    function update() {
        if (gameOver) return;

        if (keys["ArrowLeft"] && player.x > 0) player.x -= player.speed;
        if (keys["ArrowRight"] && player.x < canvas.width - player.width) player.x += player.speed;

        chacha.x += chacha.speed * chacha.direction;
        if (chacha.x <= 20 || chacha.x >= canvas.width - chacha.width - 20) {
            chacha.direction *= -1; 
        }

        if (Math.random() < 0.025) {
            // FIXED: Speed lowered down slightly for better playability
            mangoes.push({ 
                x: Math.random() * (canvas.width - 40) + 20, 
                y: 80, 
                radius: Math.random() * 5 + 9, 
                speed: Math.random() * 1.5 + 2 
            });
        }

        if (Math.random() < 0.03) {
            stones.push({ 
                x: chacha.x + chacha.width / 2, 
                y: chacha.y + chacha.height, 
                w: 16, h: 16, 
                vx: (player.x - chacha.x) * 0.015, 
                vy: Math.random() * 2 + 5 
            });
        }

        for (let i = mangoes.length - 1; i >= 0; i--) {
            mangoes[i].y += mangoes[i].speed;

            // Updated collision check bounding box for custom organic shapes
            if (
                mangoes[i].y + mangoes[i].radius > player.y &&
                mangoes[i].x > player.x &&
                mangoes[i].x < player.x + player.width
            ) {
                totalScore += mangoes[i].radius > 12 ? 15 : 10;
                mangoes.splice(i, 1);
                continue;
            }
            if (mangoes[i].y > canvas.height) mangoes.splice(i, 1);
        }

        for (let i = stones.length - 1; i >= 0; i--) {
            stones[i].y += stones[i].vy;
            stones[i].x += stones[i].vx; 

            if (
                stones[i].y + stones[i].h > player.y &&
                stones[i].x > player.x - 4 &&
                stones[i].x < player.x + player.width + 4
            ) {
                lives--;
                stones.splice(i, 1);
                if (lives <= 0) triggerGameOver();
                continue;
            }
            if (stones[i].y > canvas.height) stones.splice(i, 1);
        }
    }

    function triggerGameOver() {
        gameOver = true;
        let coinsEarned = Math.floor(totalScore / 2);
        if (coinsEarned > 0) {
            fetch('/add_reward', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ reward: coinsEarned })
            });
        }
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Balcony Wire Railing Layer Vector
        ctx.strokeStyle = "#443366";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 105);
        ctx.lineTo(canvas.width, 105);
        ctx.stroke();

        // Angry Chacha Patrol Guard 
        ctx.fillStyle = "#ff007f";
        ctx.shadowBlur = 12;
        ctx.shadowColor = "#ff007f";
        ctx.fillRect(chacha.x, chacha.y, chacha.width, chacha.height);
        ctx.fillStyle = "#fff";
        ctx.fillRect(chacha.x + 10, chacha.y + 12, 30, 6);
        ctx.shadowBlur = 0;

        // ======= WARDROBE CHARACTER RENDER ENGINE LAYER =======
        ctx.fillStyle = "#ffcc99"; 
        ctx.fillRect(player.x + 8, player.y, player.width - 16, player.height);

        if (activeGear.shirt === "Shalwar Kameez") {
            ctx.fillStyle = "#ffffff"; 
            ctx.fillRect(player.x, player.y + 14, player.width, player.height - 14);
        } else if (activeGear.shirt === "Cricket Jersey") {
            ctx.fillStyle = "#006633"; 
            ctx.fillRect(player.x, player.y + 14, player.width, player.height - 14);
            ctx.fillStyle = "#ffffff"; 
            ctx.fillRect(player.x + player.width/2 - 2, player.y + 20, 4, 4);
        } else if (activeGear.shirt === "Arcade Jacket") {
            ctx.fillStyle = "#ff007f"; 
            ctx.fillRect(player.x, player.y + 14, player.width, player.height - 14);
            ctx.fillStyle = "#00f3ff"; 
            ctx.fillRect(player.x + player.width/2 - 1, player.y + 14, 2, player.height - 14);
        } else {
            ctx.fillStyle = "#221830"; 
            ctx.fillRect(player.x, player.y + 14, player.width, player.height - 14);
        }

        ctx.fillStyle = "#000000"; 
        ctx.fillRect(player.x + 10, player.y + 6, 6, 4);
        ctx.fillRect(player.x + 26, player.y + 6, 6, 4);

        if (activeGear.accessory === "Retro Sunglasses") {
            ctx.fillStyle = "#00f3ff"; 
            ctx.fillRect(player.x + 6, player.y + 4, 12, 6);
            ctx.fillRect(player.x + 22, player.y + 4, 12, 6);
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 1;
            ctx.beginPath(); 
            ctx.moveTo(player.x + 18, player.y + 6);
            ctx.lineTo(player.x + 22, player.y + 6);
            ctx.stroke();
        }

        if (activeGear.hat === "Chacha Topi") {
            ctx.fillStyle = "#553311"; 
            ctx.fillRect(player.x + 6, player.y - 8, player.width - 12, 10);
        } else if (activeGear.hat === "Sindhi Cap") {
            ctx.fillStyle = "#aa1133"; 
            ctx.fillRect(player.x + 4, player.y - 8, player.width - 8, 10);
            ctx.fillStyle = "#ffcc00"; 
            ctx.fillRect(player.x + 10, player.y - 6, 4, 4);
            ctx.fillRect(player.x + 26, player.y - 6, 4, 4);
        } else if (activeGear.hat === "Golden Cap") {
            ctx.fillStyle = "#ffd700"; 
            ctx.shadowBlur = 10;
            ctx.shadowColor = "#ffd700";
            ctx.fillRect(player.x + 4, player.y - 10, player.width - 8, 12);
            ctx.shadowBlur = 0; 
        }
        // ===========================================================

        // ======= FIXED: ORGANIC MANGO VECTOR ELIPSE DRAWING ENGINE =======
        ctx.fillStyle = "#39ff14"; 
        mangoes.forEach(m => {
            ctx.beginPath();
            ctx.ellipse(
                m.x, 
                m.y, 
                m.radius * 1.3, // Stretched horizontal ratio
                m.radius * 0.9, // Compressed vertical boundary
                Math.PI / 6,    // Rotational tilt degree offset
                0, 
                Math.PI * 2
            );
            ctx.fill();

            // Tiny hanging stem details
            ctx.strokeStyle = "#553311";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y - m.radius * 0.8);
            ctx.lineTo(m.x + 3, m.y - m.radius * 1.3);
            ctx.stroke();
        });

        // Render Stones
        ctx.fillStyle = "#ff007f";
        stones.forEach(s => {
            ctx.fillRect(s.x, s.y, s.w, s.h);
        });

        // HUD Text Metrics
        ctx.fillStyle = "#fff";
        ctx.font = "bold 15px Courier New";
        ctx.fillText(`🥭 MANGO STEALTH SCORE: ${totalScore}`, 25, 35);
        
        let structuralHearts = "";
        for(let l=0; l<lives; l++) structuralHearts += "❤️ ";
        ctx.fillText(`EVASION LIVES: ${structuralHearts}`, canvas.width - 240, 35);

        if (gameOver) {
            ctx.fillStyle = "rgba(13, 8, 20, 0.95)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.textAlign = "center";
            ctx.fillStyle = "#ff007f";
            ctx.font = "bold 34px Courier New";
            ctx.fillText("🚨 CHACHA CAUGHT YOU IN THE ACT!", canvas.width / 2, 160);
            
            ctx.fillStyle = "#39ff14";
            ctx.font = "22px Courier New";
            ctx.fillText(`Bazaar Wallet Profit: +${Math.floor(totalScore / 2)} Coins`, canvas.width / 2, 215);
            
            ctx.fillStyle = "#ffffff";
            ctx.font = "14px Courier New";
            ctx.fillText("Click Inside This Area Window To Escape and Try Again", canvas.width / 2, 280);
            ctx.textAlign = "left";
        }
    }

    function loop() {
        update();
        draw();
        requestAnimationFrame(loop);
    }
    loop();
}
-- Active: 1780571475733@@127.0.0.1@3306
CREATE DATABASE IF NOT EXISTS chacha_games;
USE chacha_games;

-- 1. Players Table (Core Identity & Economy)
CREATE TABLE IF NOT EXISTS players (
    player_id INT AUTO_INCREMENT PRIMARY KEY,
    player_name VARCHAR(100) NOT NULL UNIQUE,
    coins INT DEFAULT 500,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Items Shop Table
CREATE TABLE IF NOT EXISTS shop_items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    item_name VARCHAR(100) NOT NULL,
    category ENUM('hat', 'shirt', 'accessory') NOT NULL,
    price INT NOT NULL,
    skin_class VARCHAR(50) NOT NULL
);

-- 3. Player Inventory Table (Track purchases)
CREATE TABLE IF NOT EXISTS inventory (
    player_id INT,
    item_id INT,
    equipped BOOLEAN DEFAULT FALSE,
    PRIMARY KEY (player_id, item_id),
    FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES shop_items(item_id) ON DELETE CASCADE
);
INSERT INTO shop_items (item_name, category, price, skin_class) VALUES
('Chacha Topi', 'hat', 100, 'skin-chacha-topi'),
('Sindhi Cap', 'hat', 250, 'skin-sindhi-cap'),
('Golden Cap', 'hat', 500, 'skin-golden-cap'),
('Shalwar Kameez', 'shirt', 150, 'skin-shalwar-kameez'),
('Cricket Jersey', 'shirt', 300, 'skin-jersey'),
('Arcade Jacket', 'shirt', 600, 'skin-jacket'),
('Retro Sunglasses', 'accessory', 200, 'skin-glasses'),
('Marble Pouch', 'accessory', 100, 'skin-pouch');

INSERT
from flask import Flask, render_template, request, redirect, url_for, session, jsonify
import mysql.connector
from mysql.connector import Error

app = Flask(__name__)
app.secret_key = 'chacha_secret_key_neon_desi_2026'

# ==========================================
# 1. DATABASE CONFIGURATION & HANDSHAKES
# ==========================================
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': '', # Add your MariaDB password here if you have one set up
    'database': 'chacha_game_shop' 
}

def get_db_connection():
    try:
        conn = mysql.connector.connect(**db_config)
        return conn
    except Error as e:
        print(f"Database Connection Error: {e}")
        return None

# ==========================================
# 2. IDENTITY GATEKEEPER ROUTE
# ==========================================
@app.route('/', methods=['GET', 'POST'])
def index():
    if request.method == 'POST':
        username = request.form.get('player_name', '').strip()
        if username:
            conn = get_db_connection()
            if conn:
                cursor = conn.cursor(dictionary=True)
                # Check if user exists inside players table
                cursor.execute("SELECT * FROM players WHERE player_name = %s", (username,))
                player = cursor.fetchone()
                
                if not player:
                    # Insert new record with 500 default coins if brand new account
                    cursor.execute("INSERT INTO players (player_name, coins) VALUES (%s, 500)", (username,))
                    conn.commit()
                    cursor.execute("SELECT * FROM players WHERE player_name = %s", (username,))
                    player = cursor.fetchone()
                
                # Session variables tracking your exact 'id' field column
                session['player_id'] = player['id']
                session['player_name'] = player['player_name']
                
                cursor.close()
                conn.close()
                return redirect(url_for('games_hub'))
    return render_template('index.html')

# ==========================================
# 3. MAIN ARCADE HUB SELECTION BOARD
# ==========================================
@app.route('/games')
def games_hub():
    if 'player_id' not in session: return redirect(url_for('index'))
    
    conn = get_db_connection()
    player_data = None
    if conn:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT coins FROM players WHERE id = %s", (session['player_id'],))
        player_data = cursor.fetchone()
        cursor.close()
        conn.close()
        
    return render_template('games.html', coins=player_data['coins'] if player_data else 0)

# ==========================================
# 4. CHACHA BAZAAR ITEM SHOP SYSTEM
# ==========================================
@app.route('/shop')
def shop():
    if 'player_id' not in session: return redirect(url_for('index'))
    
    conn = get_db_connection()
    items = []
    player_coins = 0
    equipped_items = []
    owned_items = []
    
    if conn:
        cursor = conn.cursor(dictionary=True)
        # Fetch wallet balances
        cursor.execute("SELECT coins FROM players WHERE id = %s", (session['player_id'],))
        player_row = cursor.fetchone()
        player_coins = player_row['coins'] if player_row else 0
        
        # Pull global merchandise list
        cursor.execute("SELECT * FROM shop_items")
        items = cursor.fetchall()
        
        # Track what this specific user owns and has activated
        cursor.execute("SELECT item_id, equipped FROM inventory WHERE player_id = %s", (session['player_id'],))
        inventory_rows = cursor.fetchall()
        owned_items = [row['item_id'] for row in inventory_rows]
        equipped_items = [row['item_id'] for row in inventory_rows if row['equipped']]
        
        cursor.close()
        conn.close()
        
    return render_template('shop.html', items=items, coins=player_coins, owned_items=owned_items, equipped_items=equipped_items)

# ==========================================
# 5. REST TRANSACTION APIS (BUY & EQUIP)
# ==========================================
@app.route('/buy_item/<int:item_id>', methods=['POST'])
def buy_item(item_id):
    if 'player_id' not in session: return jsonify({'status': 'error', 'message': 'Unauthorized'}), 401
    
    conn = get_db_connection()
    if not conn: return jsonify({'status': 'error', 'message': 'Database offline'}), 500
    
    cursor = conn.cursor(dictionary=True)
    player_id = session['player_id']
    
    cursor.execute("SELECT price FROM shop_items WHERE item_id = %s", (item_id,))
    item = cursor.fetchone()
    
    cursor.execute("SELECT coins FROM players WHERE id = %s", (player_id,))
    player = cursor.fetchone()
    
    if item and player:
        if player['coins'] >= item['price']:
            try:
                # Deduct credits from account balance
                cursor.execute("UPDATE players SET coins = coins - %s WHERE id = %s", (item['price'], player_id))
                # Add receipt into inventory mapping database
                cursor.execute("INSERT INTO inventory (player_id, item_id, equipped) VALUES (%s, %s, FALSE)", (player_id, item_id))
                conn.commit()
                return jsonify({'status': 'success', 'new_balance': player['coins'] - item['price']})
            except Error:
                conn.rollback()
                return jsonify({'status': 'error', 'message': 'Item already in inventory!'})
        else:
            return jsonify({'status': 'error', 'message': 'Inadequate coin balances! Go smash some runs in Gully Danda!'})
            
    return jsonify({'status': 'error', 'message': 'Invalid transaction execution.'})

@app.route('/toggle_equip/<int:item_id>', methods=['POST'])
def toggle_equip(item_id):
    if 'player_id' not in session: return jsonify({'status': 'error'}), 401
    
    conn = get_db_connection()
    if not conn: return jsonify({'status': 'error'}), 500
    
    cursor = conn.cursor(dictionary=True)
    player_id = session['player_id']
    
    # Check category grouping type (hat/shirt/accessory)
    cursor.execute("SELECT category FROM shop_items WHERE item_id = %s", (item_id,))
    item = cursor.fetchone()
    
    if item:
        category = item['category']
        
        cursor.execute("SELECT equipped FROM inventory WHERE player_id = %s AND item_id = %s", (player_id, item_id))
        inv_record = cursor.fetchone()
        
        if inv_record:
            if not inv_record['equipped']:
                # AUTOMATIC EXCLUSION SAFETY: Strip out all other equipped status items in this same specific tier
                cursor.execute("""
                    UPDATE inventory i 
                    JOIN shop_items s ON i.item_id = s.item_id 
                    SET i.equipped = FALSE 
                    WHERE i.player_id = %s AND s.category = %s
                """, (player_id, category))
                
                # Active selection item flag toggle
                cursor.execute("UPDATE inventory SET equipped = TRUE WHERE player_id = %s AND item_id = %s", (player_id, item_id))
                status = "equipped"
            else:
                # Turn off item if clicked while already active
                cursor.execute("UPDATE inventory SET equipped = FALSE WHERE player_id = %s AND item_id = %s", (player_id, item_id))
                status = "unequipped"
                
            conn.commit()
            cursor.close()
            conn.close()
            return jsonify({'status': 'success', 'action': status})
            
    return jsonify({'status': 'error', 'message': 'Equipment modification process failure.'})

# Endpoint loaded by Game engines to render wardrobe visual overlays
@app.route('/get_avatar')
def get_avatar():
    if 'player_id' not in session: return jsonify({'hat': None, 'shirt': None, 'accessory': None})
    
    conn = get_db_connection()
    avatar_gear = {'hat': None, 'shirt': None, 'accessory': None}
    
    if conn:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT s.item_name, s.category FROM inventory i
            JOIN shop_items s ON i.item_id = s.item_id
            WHERE i.player_id = %s AND i.equipped = TRUE
        """, (session['player_id'],))
        
        for row in cursor.fetchall():
            avatar_gear[row['category']] = row['item_name']
            
        cursor.close()
        conn.close()
        
    return jsonify(avatar_gear)

# ==========================================
# 6. ECONOMY REWARDS & SCORE RANKINGS
# ==========================================
@app.route('/add_reward', methods=['POST'])
def add_reward():
    if 'player_id' not in session: return jsonify({'status': 'error'}), 401
    
    data = request.get_json()
    reward = int(data.get('reward', 0))
    
    conn = get_db_connection()
    if conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE players SET coins = coins + %s WHERE id = %s", (reward, session['player_id']))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'status': 'success', 'added': reward})
    return jsonify({'status': 'error'}), 500

@app.route('/leaderboard')
def leaderboard():
    conn = get_db_connection()
    rankings = []
    if conn:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT player_name, coins FROM players ORDER BY coins DESC LIMIT 10")
        rankings = cursor.fetchall()
        cursor.close()
        conn.close()
    return render_template('leaderboard.html', rankings=rankings)

# ==========================================
# 7. MINIGAME CANVAS MOUNT LOADERS
# ==========================================
@app.route('/gully_danda')
def gully_danda():
    if 'player_id' not in session: return redirect(url_for('index'))
    return render_template('games/gully_danda.html')

@app.route('/aam_chor')
def aam_chor():
    if 'player_id' not in session: return redirect(url_for('index'))
    return render_template('games/aam_chor.html')

@app.route('/chupan_chupai')
def chupan_chupai():
    if 'player_id' not in session: return redirect(url_for('index'))
    return render_template('games/chupan_chupai.html')

@app.route('/pitto')
def pitto_game():
    return render_template('games/pitto.html')

# ======= NEW PATANG BATTLE ROUTE =======
@app.route('/patang')
def patang_game():
    return render_template('games/patang.html')

# ==========================================
# 8. TERMINATE SESSION GATE
# ==========================================
@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('index'))

if __name__ == '__main__':
    app.run(debug=True, port=5000)
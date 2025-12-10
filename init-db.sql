-- Створення таблиць для інвентаря
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS items (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    quantity INTEGER DEFAULT 0,
    price DECIMAL(10, 2),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Тестові дані 
INSERT INTO users (username, email) VALUES
('admin', 'admin@example.com'),
('user1', 'user1@example.com')
ON CONFLICT DO NOTHING;

INSERT INTO items (name, quantity, price, description) VALUES
('Ноутбук', 10, 25000.00, 'Игровой ноутбук'),
('Телефон', 25, 15000.00, 'Смартфон'),
('Монитор', 8, 8000.00, '4K монитор')
ON CONFLICT DO NOTHING;
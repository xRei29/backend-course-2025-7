const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

// ======== НОВИЙ КОД (yargs) ========
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');

const argv = yargs(hideBin(process.argv))
  .option('host', {
    alias: 'h',
    describe: 'Host address',
    type: 'string',
    demandOption: true
  })
  .option('port', {
    alias: 'p',
    describe: 'Port number',
    type: 'number',
    demandOption: true
  })
  .option('cache', {
    alias: 'c',
    describe: 'Cache directory path',
    type: 'string',
    demandOption: true
  })
  .argv;

const { host, port, cache } = argv;


// Створення директорії для кешу
if (!fs.existsSync(cache)) {
  fs.mkdirSync(cache, { recursive: true });
  console.log(`Created cache directory: ${cache}`);
}

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// In-memory "база даних"
let inventory = [];
let nextId = 1;

// Об'єкт для зберігання фото
const photos = {};

// Налаштування multer для завантаження файлів
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Swagger конфігурація
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Inventory Service API',
      version: '1.0.0',
      description: 'API для системи інвентаризації',
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server',
      },
    ],
  },
  apis: ['./app.js'],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// === РОУТИНГ ===

// Обслуговування статичних HTML файлів
app.get('/RegisterForm.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'RegisterForm.html'));
});

app.get('/SearchForm.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'SearchForm.html'));
});

/**
 * @swagger
 * /register:
 *   post:
 *     summary: Register a new inventory item
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               inventory_name:
 *                 type: string
 *               description:
 *                 type: string
 *               photo:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Item created successfully
 *       400:
 *         description: Inventory name is required
 */
app.post('/register', upload.single('photo'), (req, res) => {
  const { inventory_name, description } = req.body;
  
  if (!inventory_name) {
    return res.status(400).send('Inventory name is required');
  }
  
  const id = nextId++;
  const newItem = {
    id,
    inventory_name,
    description: description || '',
    photo_url: `/inventory/${id}/photo`
  };
  
  inventory.push(newItem);
  
  // Зберігаємо фото
  if (req.file) {
    photos[id] = {
      buffer: req.file.buffer,
      mimetype: req.file.mimetype
    };
  }
  
  res.status(201).json(newItem);
});

/**
 * @swagger
 * /inventory:
 *   get:
 *     summary: Get all inventory items
 *     responses:
 *       200:
 *         description: List of all inventory items
 */
app.get('/inventory', (req, res) => {
  res.json(inventory);
});

/**
 * @swagger
 * /inventory/{id}:
 *   get:
 *     summary: Get inventory item by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Item found
 *       404:
 *         description: Item not found
 */
app.get('/inventory/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const item = inventory.find(i => i.id === id);
  
  if (!item) {
    return res.status(404).send('Item not found');
  }
  
  res.json(item);
});

/**
 * @swagger
 * /inventory/{id}:
 *   put:
 *     summary: Update inventory item
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               inventory_name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Item updated
 *       404:
 *         description: Item not found
 */
app.put('/inventory/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const item = inventory.find(i => i.id === id);
  
  if (!item) {
    return res.status(404).send('Item not found');
  }
  
  const { inventory_name, description } = req.body;
  
  if (inventory_name) item.inventory_name = inventory_name;
  if (description !== undefined) item.description = description;
  
  res.json(item);
});

/**
 * @swagger
 * /inventory/{id}/photo:
 *   get:
 *     summary: Get item photo
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Photo found
 *       404:
 *         description: Photo not found
 */
app.get('/inventory/:id/photo', (req, res) => {
  const id = parseInt(req.params.id);
  const photo = photos[id];
  
  if (!photo) {
    return res.status(404).send('Photo not found');
  }
  
  res.set('Content-Type', photo.mimetype);
  res.send(photo.buffer);
});

/**
 * @swagger
 * /inventory/{id}/photo:
 *   put:
 *     summary: Update item photo
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               photo:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Photo updated
 *       404:
 *         description: Item not found
 */
app.put('/inventory/:id/photo', upload.single('photo'), (req, res) => {
  const id = parseInt(req.params.id);
  const item = inventory.find(i => i.id === id);
  
  if (!item) {
    return res.status(404).send('Item not found');
  }
  
  if (!req.file) {
    return res.status(400).send('Photo is required');
  }
  
  photos[id] = {
    buffer: req.file.buffer,
    mimetype: req.file.mimetype
  };
  
  res.send('Photo updated successfully');
});

/**
 * @swagger
 * /inventory/{id}:
 *   delete:
 *     summary: Delete inventory item
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Item deleted
 *       404:
 *         description: Item not found
 */
app.delete('/inventory/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = inventory.findIndex(i => i.id === id);
  
  if (index === -1) {
    return res.status(404).send('Item not found');
  }
  
  inventory.splice(index, 1);
  delete photos[id];
  
  res.send('Item deleted successfully');
});

/**
 * @swagger
 * /search:
 *   post:
 *     summary: Search inventory item
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             properties:
 *               id:
 *                 type: integer
 *               includePhoto:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Item found
 *       404:
 *         description: Item not found
 */
app.post('/search', (req, res) => {
  const { id, includePhoto } = req.body;
  const itemId = parseInt(id);
  const item = inventory.find(i => i.id === itemId);
  
  if (!item) {
    return res.status(404).send('Item not found');
  }
  
  const result = { ...item };
  
  if (includePhoto === 'on' || includePhoto === 'true') {
    result.photo_url_full = `http://${host}:${port}${item.photo_url}`;
  }
  
  res.json(result);
});



const { Pool } = require('pg');
require('dotenv').config();

// Підключення до бази даних
const pool = new Pool({
  host: process.env.DB_HOST || 'db',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'inventory'
});

console.log('Attempting to connect to database...');

/**
 * @swagger
 * /api/test-db:
 *   get:
 *     summary: Перевірка підключення до бази даних
 *     description: Тестове підключення до PostgreSQL для лабораторної роботи №7
 *     tags:
 *       - Database
 *     responses:
 *       200:
 *         description: Успішне підключення до БД
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "База даних працює"
 *                 time:
 *                   type: string
 *                   format: date-time
 *                   example: "2025-12-11T00:03:48.870Z"
 *                 items_count:
 *                   type: string
 *                   example: "3"
 *       500:
 *         description: Помилка підключення до БД
 */
// Тестовий маршрут для перевірки БД
app.get('/api/test-db', async (req, res) => {
  try {
    console.log('Testing database connection...');
    const result = await pool.query('SELECT NOW() as current_time');
    console.log('Database connection successful');
    res.json({
      message: 'База даних працює',
      time: result.rows[0].current_time,
      items_count: (await pool.query('SELECT COUNT(*) FROM items')).rows[0].count
    });
  } catch (error) {
    console.error('Database error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/items:
 *   get:
 *     summary: Отримати всі предмети з бази даних
 *     description: Повертає список всіх предметів з таблиці items
 *     tags:
 *       - Database
 *     responses:
 *       200:
 *         description: Список предметів
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: integer
 *                     example: 1
 *                   name:
 *                     type: string
 *                     example: "Ноутбук"
 *                   quantity:
 *                     type: integer
 *                     example: 10
 *                   price:
 *                     type: number
 *                     format: float
 *                     example: 25000.00
 *                   description:
 *                     type: string
 *                     example: "Игровой ноутбук"
 *                   created_at:
 *                     type: string
 *                     format: date-time
 *                     example: "2025-12-11T00:03:48.870Z"
 *       500:
 *         description: Помилка бази даних
 */
// Маршрут для отримання всіх предметів з БД
app.get('/api/items', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM items ORDER BY id');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/items:
 *   post:
 *     summary: Додати новий предмет в базу даних
 *     description: Створює новий запис в таблиці items
 *     tags:
 *       - Database
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - price
 *             properties:
 *               name:
 *                 type: string
 *                 example: "Монітор"
 *               quantity:
 *                 type: integer
 *                 example: 5
 *                 default: 0
 *               price:
 *                 type: number
 *                 format: float
 *                 example: 8000.00
 *               description:
 *                 type: string
 *                 example: "4K монітор"
 *     responses:
 *       201:
 *         description: Предмет успішно створений
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: integer
 *                   example: 4
 *                 name:
 *                   type: string
 *                 quantity:
 *                   type: integer
 *                 price:
 *                   type: number
 *                 description:
 *                   type: string
 *                 created_at:
 *                   type: string
 *                   format: date-time
 *       500:
 *         description: Помилка бази даних
 */
// Маршрут для додавання предмета
app.post('/api/items', async (req, res) => {
  const { name, quantity, price, description } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO items (name, quantity, price, description) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, quantity, price, description]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Обробка недозволених методів
app.use((req, res) => {
  res.status(405).send('Method not allowed');
});

// Запуск сервера
app.listen(port, host, () => {
  console.log(`Inventory service running at http://${host}:${port}`);
  console.log(`Swagger docs: http://${host}:${port}/docs`);
  console.log(`Registration form: http://${host}:${port}/RegisterForm.html`);
  console.log(`Search form: http://${host}:${port}/SearchForm.html`);
});
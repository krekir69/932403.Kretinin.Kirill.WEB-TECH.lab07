const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const db = new sqlite3.Database('./contacts.db', (err) => {
    if (err) {
        console.error('Ошибка подключения к БД:', err.message);
    } else {
        console.log('Подключено к базе данных SQLite.');
        db.run(`CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            email TEXT NOT NULL
        )`);
    }
});

app.get('/api/contacts', (req, res) => {
    const { q, page, limit } = req.query;
    
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;

    if (limitNum < 0) {
        return res.status(400).json({ error: 'Отрицательный limit недопустим' });
    }

    let query = 'SELECT id, name, phone, email FROM contacts';
    let countQuery = 'SELECT COUNT(*) as total FROM contacts';
    const params = [];
    const countParams = [];

    if (q) {
        const searchPattern = `%${q}%`;
        query += ' WHERE name LIKE ? OR phone LIKE ? OR email LIKE ?';
        countQuery += ' WHERE name LIKE ? OR phone LIKE ? OR email LIKE ?';
        params.push(searchPattern, searchPattern, searchPattern);
        countParams.push(searchPattern, searchPattern, searchPattern);
    }

    query += ' LIMIT ? OFFSET ?';
    params.push(limitNum, (pageNum - 1) * limitNum);

    db.get(countQuery, countParams, (err, countRow) => {
        if (err) {
            return res.status(500).json({ error: 'Ошибка базы данных при подсчете' });
        }

        const total = countRow.total;

        db.all(query, params, (err, rows) => {
            if (err) {
                return res.status(500).json({ error: 'Ошибка базы данных при получении данных' });
            }
            res.json({
                total,
                page: pageNum,
                limit: limitNum,
                data: rows
            });
        });
    });
});

app.post('/api/contacts', (req, res) => {
    const { name, phone, email } = req.body;

    if (!name || !phone || !email) {
        return res.status(400).json({ error: 'Поля name, phone и email обязательны' });
    }

    const query = 'INSERT INTO contacts (name, phone, email) VALUES (?, ?, ?)';
    db.run(query, [name, phone, email], function(err) {
        if (err) {
            return res.status(500).json({ error: 'Ошибка при создании контакта' });
        }
        res.status(201).json({ id: this.lastID, name, phone, email });
    });
});

app.put('/api/contacts/:id', (req, res) => {
    const { id } = req.params;
    const { name, phone, email } = req.body;

    if (!name || !phone || !email) {
        return res.status(400).json({ error: 'Поля name, phone и email обязательны' });
    }

    const query = 'UPDATE contacts SET name = ?, phone = ?, email = ? WHERE id = ?';
    db.run(query, [name, phone, email, id], function(err) {
        if (err) {
            return res.status(500).json({ error: 'Ошибка при обновлении контакта' });
        }
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Контакт не найден' });
        }
        res.json({ id: parseInt(id), name, phone, email });
    });
});

app.delete('/api/contacts/:id', (req, res) => {
    const { id } = req.params;

    const query = 'DELETE FROM contacts WHERE id = ?';
    db.run(query, [id], function(err) {
        if (err) {
            return res.status(500).json({ error: 'Ошибка при удалении контакта' });
        }
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Контакт не найден' });
        }
        res.json({ message: 'Контакт успешно удален' });
    });
});

app.listen(PORT, (err) => {
    if (err) {
        console.error('Ошибка запуска:', err.message);
    } else {
        console.log('Server started on port ' + PORT);
    }
});
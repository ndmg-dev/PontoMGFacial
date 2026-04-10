import express from 'express';
import cors from 'cors';
import { open } from 'sqlite';
import sqlite3 from 'sqlite3';

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(cors({ origin: '*' }));

let db: any;

(async () => {
    db = await open({ filename: './database.sqlite', driver: sqlite3.Database });
    await db.exec(`
        CREATE TABLE IF NOT EXISTS employees (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT DEFAULT '123456',
            role TEXT DEFAULT 'COLABORADOR',
            position TEXT,
            faceDescriptor TEXT
        );
        CREATE TABLE IF NOT EXISTS time_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            employeeId INTEGER,
            employeeName TEXT,
            recordType TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            ipAddress TEXT,
            FOREIGN KEY (employeeId) REFERENCES employees(id)
        );
    `);
    console.log("✅ Banco de Dados Pronto.");
})();

function getDistance(desc1: number[], desc2: number[]) {
    return Math.sqrt(desc1.reduce((acc, val, i) => acc + Math.pow(val - desc2[i], 2), 0));
}

app.post('/api/check-in/facial', async (req, res) => {
    const { faceDescriptor } = req.body;
    if (!faceDescriptor) return res.status(400).json({ error: "Rosto ausente" });

    try {
        const users = await db.all('SELECT id, name, email, faceDescriptor FROM employees WHERE faceDescriptor IS NOT NULL');
        let bestMatch = null;
        let minDistance = 0.5;

        for (const user of users) {
            const distance = getDistance(faceDescriptor, JSON.parse(user.faceDescriptor));
            if (distance < minDistance) {
                minDistance = distance;
                bestMatch = user;
            }
        }

        if (!bestMatch) return res.status(404).json({ error: "Não reconhecido" });

        // TRAVA ANTI-SPAM (429)
        const lastLog = await db.get(
            'SELECT timestamp FROM time_logs WHERE employeeId = ? ORDER BY timestamp DESC LIMIT 1',
            [bestMatch.id]
        );

        if (lastLog) {
            const lastTime = new Date(lastLog.timestamp).getTime();
            const now = new Date().getTime();
            if (now - lastTime < 30000) { 
                console.log(`⚠️ Tentativa duplicada bloqueada: ${bestMatch.name}`);
                return res.status(429).json({ error: "Ponto já registrado." });
            }
        }

        await db.run(
            'INSERT INTO time_logs (employeeId, employeeName, recordType, ipAddress) VALUES (?, ?, ?, ?)',
            [bestMatch.id, bestMatch.name, 'ENTRADA', req.ip]
        );

        res.json({ message: `Reconhecido: ${bestMatch.name}` });
    } catch (e) { res.status(500).json({ error: "Erro interno" }); }
});

app.get('/api/stats', async (req, res) => {
    const presentes = await db.get(`SELECT COUNT(DISTINCT employeeId) as total FROM time_logs WHERE date(timestamp) = date('now')`);
    const batidas = await db.get(`SELECT COUNT(*) as total FROM time_logs WHERE date(timestamp) = date('now')`);
    const equipe = await db.get(`SELECT COUNT(*) as total FROM employees`);
    res.json({ presentes: presentes?.total || 0, batidas: batidas?.total || 0, equipe: equipe?.total || 0 });
});

app.get('/api/logs', async (req, res) => {
    const logs = await db.all(`SELECT * FROM time_logs WHERE date(timestamp) = date('now') ORDER BY timestamp DESC LIMIT 15`);
    res.json(logs || []);
});

app.get('/employees', async (req, res) => {
    const employees = await db.all('SELECT * FROM employees');
    res.json(employees);
});

app.post('/employees', async (req, res) => {
    const { name, email, role, position } = req.body;
    await db.run('INSERT INTO employees (name, email, role, position) VALUES (?, ?, ?, ?)', [name, email, role, position]);
    res.status(201).json({ message: "Criado!" });
});

app.post('/api/employees/face', async (req, res) => {
    const { employeeId, faceDescriptor } = req.body;
    await db.run('UPDATE employees SET faceDescriptor = ? WHERE id = ?', [JSON.stringify(faceDescriptor), employeeId]);
    res.json({ message: "Face cadastrada!" });
});

app.listen(3333, '0.0.0.0', () => console.log("🚀 API ONLINE em http://10.0.0.232:3333"));
import express from 'express';
import cors from 'cors';
import { open } from 'sqlite';
import sqlite3 from 'sqlite3';

// Força o fuso horário para o Brasil no Node.js
process.env.TZ = "America/Sao_Paulo";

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
            timestamp DATETIME, 
            ipAddress TEXT,
            FOREIGN KEY (employeeId) REFERENCES employees(id)
        );
    `);
    console.log("✅ Banco de Dados LookIn Pronto.");
})();

function getDistance(desc1: number[], desc2: number[]) {
    return Math.sqrt(desc1.reduce((acc, val, i) => acc + Math.pow(val - desc2[i], 2), 0));
}

// Rota para salvar a biometria
app.post('/api/employees/face', async (req, res) => {
    const { employeeId, faceDescriptor } = req.body;
    if (!employeeId || !faceDescriptor) {
        return res.status(400).json({ error: "Dados ausentes" });
    }

    try {
        await db.run(
            'UPDATE employees SET faceDescriptor = ? WHERE id = ?',
            [JSON.stringify(faceDescriptor), employeeId]
        );
        console.log(`📸 Face cadastrada para o ID: ${employeeId}`);
        res.json({ message: "Biometria salva com sucesso!" });
    } catch (e) {
        res.status(500).json({ error: "Erro ao salvar biometria" });
    }
});

// Retorna funcionários com status de biometria
app.get('/employees', async (req, res) => {
    try {
        const employees = await db.all(`
            SELECT id, name, email, role, position, 
            (faceDescriptor IS NOT NULL AND faceDescriptor != '') as hasBiometry 
            FROM employees
        `);
        res.json(employees);
    } catch (e) {
        res.status(500).json({ error: "Erro ao buscar funcionários" });
    }
});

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

        // --- LÓGICA DE JORNADA DIÁRIA (4 BATIDAS MÁXIMAS) ---
        
        // Busca as batidas APENAS do dia de hoje para o funcionário reconhecido
        const todayStr = new Date().toISOString().split('T')[0];
        const logsToday = await db.all(
            `SELECT timestamp, recordType FROM time_logs 
             WHERE employeeId = ? AND date(timestamp) = ? 
             ORDER BY id ASC`,
            [bestMatch.id, todayStr]
        );

        const now = new Date();
        const localTimestamp = now.toLocaleString("sv-SE"); 

        // Trava Anti-Spam (5 segundos entre leituras)
        if (logsToday.length > 0) {
            const lastLog = logsToday[logsToday.length - 1];
            // Garante que o Node leia a data no formato ISO correto
            const safeDateString = lastLog.timestamp.replace(' ', 'T');
            const lastTime = new Date(safeDateString).getTime();
            
            // Math.abs resolve bugs de fuso horário gerando números negativos
            if (Math.abs(now.getTime() - lastTime) < 5000) { 
                return res.status(429).json({ error: "Aguarde alguns segundos..." });
            }
        }

        // Trava de Excesso (Máximo de 4 batidas no dia)
        if (logsToday.length >= 4) {
            return res.status(403).json({ error: "Jornada diária já concluída." });
        }

        // Lógica Inteligente de Alternância baseada no número de batidas de hoje
        let nextType = 'ENTRADA'; // Padrão da primeira batida do dia

        if (logsToday.length === 1) nextType = 'SAÍDA INTERVALO';
        if (logsToday.length === 2) nextType = 'RETORNO INTERVALO';
        if (logsToday.length === 3) nextType = 'SAÍDA';

        // ---------------------------------------------------

        await db.run(
            'INSERT INTO time_logs (employeeId, employeeName, recordType, timestamp, ipAddress) VALUES (?, ?, ?, ?, ?)',
            [bestMatch.id, bestMatch.name, nextType, localTimestamp, req.ip]
        );

        res.json({ message: `Reconhecido: ${bestMatch.name}`, type: nextType });
    } catch (e) { 
        res.status(500).json({ error: "Erro interno no servidor" }); 
    }
});

app.get('/api/stats', async (req, res) => {
    const today = new Date().toISOString().split('T')[0];
    const presentes = await db.get(`SELECT COUNT(DISTINCT employeeId) as total FROM time_logs WHERE date(timestamp) = ?`, [today]);
    const batidas = await db.get(`SELECT COUNT(*) as total FROM time_logs WHERE date(timestamp) = ?`, [today]);
    const equipe = await db.get(`SELECT COUNT(*) as total FROM employees`);
    res.json({ presentes: presentes?.total || 0, batidas: batidas?.total || 0, equipe: equipe?.total || 0 });
});

app.get('/api/logs', async (req, res) => {
    const today = new Date().toISOString().split('T')[0];
    const logs = await db.all(`SELECT * FROM time_logs WHERE date(timestamp) = ? ORDER BY id DESC LIMIT 15`, [today]);
    res.json(logs || []);
});

app.listen(3333, '0.0.0.0', () => console.log("🚀 API LookIn ONLINE em http://10.0.0.232:3333"));
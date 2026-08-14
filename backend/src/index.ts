import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
        user: process.env.DB_USER || 'postgres',
        host: process.env.DB_HOST || 'localhost',
        database: process.env.DB_NAME || 'mydatabase',
        password: process.env.DB_PASSWORD || 'postgres',
        port: parseInt(process.env.DB_PORT || '5432', 10),
});

// Initialize a sample table if it doesn't exist
async function initDb() {
        // Wait for DB to become available, retrying on connection errors
        const maxRetries = 12; // ~1 minute if delay is 5s
        const delayMs = 5000;
        let attempt = 0;
        while (true) {
                try {
                        attempt++;
                        const client = await pool.connect();

                        // Create table if missing
                        await client.query(`
      CREATE TABLE IF NOT EXISTS sample_data (
        id SERIAL PRIMARY KEY,
        content TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

                        // insert a sample row if table is empty
                        const res = await client.query('SELECT COUNT(*) FROM sample_data');
                        if (parseInt(res.rows[0].count, 10) === 0) {
                                await client.query("INSERT INTO sample_data (content) VALUES ('hello from db')");
                        }

                        client.release();
                        console.log('Database initialized');
                        break;
                } catch (err) {
                        const errMsg = (err as any)?.message ?? String(err);
                        console.error('Database init attempt', attempt, 'failed:', errMsg);
                        if (attempt >= maxRetries) {
                                console.error('Exceeded max retries trying to initialize DB');
                                break;
                        }
                        await new Promise((resolve) => setTimeout(resolve, delayMs));
                }
        }
}

app.get('/api/message', (_req, res) => {
        res.json({ text: 'Hello from the backend!' });
});

app.get('/api/data', async (_req, res) => {
        try {
                const result = await pool.query('SELECT id, content, created_at FROM sample_data ORDER BY id');
                res.json(result.rows);
        } catch (err) {
                console.error(err);
                res.status(500).json({ error: 'Database query failed' });
        }
});

app.get('/api/health', (_req, res) => {
        res.json({ status: 'OK' });
});

const PORT = parseInt(process.env.PORT || '3001', 10);

initDb().then(() => {
        app.listen(PORT, () => {
                console.log(`Backend server running on port ${PORT}`);
        });
});

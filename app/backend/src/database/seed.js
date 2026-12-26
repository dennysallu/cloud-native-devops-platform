import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

const { Client } = pg;

const seedsDirectory = process.env.SEEDS_DIR || '/seeds';

// Shared with the migration runner to prevent concurrent execution.
const databaseLockId = 2026122601;

class SeedError extends Error {
    constructor(code, message) {
        super(message);
        this.name = 'SeedError';
        this.code = code;
    }
}

async function seed() {
    if (!process.env.SEED_DB_PASSWORD) {
        throw new SeedError(
            'SEED_PASSWORD_REQUIRED',
            'SEED_DB_PASSWORD is required'
        );
    }

    const client = new Client({
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME || 'taskflow',
        user: process.env.SEED_DB_USER || 'postgres',
        password: process.env.SEED_DB_PASSWORD,
        ssl: process.env.DB_SSL === 'true'
            ? { rejectUnauthorized: true }
            : false,
        connectionTimeoutMillis: 5000,
        statement_timeout: 60000,
        application_name: 'taskflow-seeds'
    });

    let connected = false;
    let lockAcquired = false;

    try {
        await client.connect();
        connected = true;

        console.log('Connected to seed database');

        await client.query(
            'SELECT pg_advisory_lock($1::bigint)',
            [databaseLockId]
        );

        lockAcquired = true;

        console.log('Database advisory lock acquired');

        const schemaCheck = await client.query(`
            SELECT
                to_regclass(
                    'migration_meta.schema_migrations'
                ) IS NOT NULL AS migration_history_exists,
                to_regclass(
                    'public.projects'
                ) IS NOT NULL AS projects_exists,
                to_regclass(
                    'public.tasks'
                ) IS NOT NULL AS tasks_exists
        `);

        const schema = schemaCheck.rows[0];

        if (
            !schema.migration_history_exists ||
            !schema.projects_exists ||
            !schema.tasks_exists
        ) {
            throw new SeedError(
                'SCHEMA_NOT_READY',
                'Run database migrations before seeding'
            );
        }

        const files = (await readdir(seedsDirectory))
            .filter(file => /^\d{3}_[a-z0-9_]+\.sql$/.test(file))
            .sort();

        if (files.length === 0) {
            throw new SeedError(
                'NO_SEEDS_FOUND',
                'No seed files found'
            );
        }

        const versions = new Set();
        const seeds = [];

        for (const filename of files) {
            const version = filename.split('_')[0];

            if (versions.has(version)) {
                throw new SeedError(
                    'DUPLICATE_SEED_VERSION',
                    `Duplicate seed version: ${version}`
                );
            }

            versions.add(version);

            const sql = await readFile(
                join(seedsDirectory, filename),
                'utf8'
            );

            const checksum = createHash('sha256')
                .update(sql)
                .digest('hex');

            seeds.push({ filename, sql, checksum });
        }

        await client.query(`
            CREATE TABLE IF NOT EXISTS
                migration_meta.seed_history (
                    filename TEXT PRIMARY KEY,
                    checksum CHAR(64) NOT NULL,
                    applied_at TIMESTAMPTZ NOT NULL
                        DEFAULT CURRENT_TIMESTAMP
                );

            REVOKE ALL ON TABLE migration_meta.seed_history
                FROM PUBLIC, taskflow;
        `);

        const result = await client.query(`
            SELECT filename, checksum
            FROM migration_meta.seed_history
        `);

        const applied = new Map(
            result.rows.map(row => [
                row.filename,
                row.checksum
            ])
        );

        for (const [filename, checksum] of applied) {
            const existingSeed = seeds.find(
                item => item.filename === filename
            );

            if (!existingSeed) {
                throw new SeedError(
                    'APPLIED_SEED_MISSING',
                    `Applied seed is missing: ${filename}`
                );
            }

            if (existingSeed.checksum !== checksum) {
                throw new SeedError(
                    'SEED_CHECKSUM_MISMATCH',
                    `Seed checksum mismatch: ${filename}`
                );
            }
        }

        let appliedCount = 0;
        let skippedCount = 0;

        for (const { filename, sql, checksum } of seeds) {
            if (applied.has(filename)) {
                console.log(`SKIPPED: ${filename}`);
                skippedCount++;
                continue;
            }

            console.log(`APPLYING: ${filename}`);

            await client.query('BEGIN');

            try {
                await client.query(sql);

                await client.query(
                    `INSERT INTO migration_meta.seed_history
                        (filename, checksum)
                     VALUES ($1, $2)`,
                    [filename, checksum]
                );

                await client.query('COMMIT');

                appliedCount++;

                console.log(`APPLIED: ${filename}`);
            } catch (error) {
                await client.query('ROLLBACK');

                console.error(`ROLLED BACK: ${filename}`);

                throw error;
            }
        }

        console.log('Seed execution completed');
        console.log(`Applied: ${appliedCount}`);
        console.log(`Skipped: ${skippedCount}`);
        console.log(`Total: ${seeds.length}`);

    } finally {
        try {
            if (lockAcquired) {
                await client.query(
                    'SELECT pg_advisory_unlock($1::bigint)',
                    [databaseLockId]
                );

                console.log('Database advisory lock released');
            }
        } finally {
            if (connected) {
                await client.end();

                console.log('Database connection closed');
            }
        }
    }
}

seed().catch(error => {
    console.error('Seed execution failed', {
        errorType: error.name,
        errorCode: error.code || 'SEED_ERROR',
        ...(error instanceof SeedError
            ? { message: error.message }
            : {})
    });

    process.exitCode = 1;
});

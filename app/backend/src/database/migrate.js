import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from 'pg';

const migrationsDirectory =
    process.env.MIGRATIONS_DIR || '/migrations';

const migrationLockId = 2026122601;

class MigrationError extends Error {
    constructor(code, message) {
        super(message);
        this.name = 'MigrationError';
        this.code = code;
    }
}

async function migrate() {
    if (!process.env.MIGRATION_DB_PASSWORD) {
        throw new MigrationError(
            'MIGRATION_PASSWORD_REQUIRED',
            'MIGRATION_DB_PASSWORD is required'
        );
    }

    const client = new Client({
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME || 'taskflow',
        user: process.env.MIGRATION_DB_USER || 'postgres',
        password: process.env.MIGRATION_DB_PASSWORD,
        ssl: process.env.DB_SSL === 'true'
            ? { rejectUnauthorized: true }
            : false,
        connectionTimeoutMillis: 5000,
        statement_timeout: 60000,
        application_name: 'taskflow-migrations'
    });

    let connected = false;
    let lockAcquired = false;

    try {
        await client.connect();
        connected = true;

        console.log('Connected to migration database');

        await client.query(
            'SELECT pg_advisory_lock($1::bigint)',
            [migrationLockId]
        );

        lockAcquired = true;

        console.log('Migration lock acquired');

        await client.query(`
            CREATE SCHEMA IF NOT EXISTS migration_meta;

            REVOKE ALL ON SCHEMA migration_meta FROM PUBLIC;

            REVOKE ALL ON SCHEMA migration_meta FROM taskflow;

            CREATE TABLE IF NOT EXISTS
                migration_meta.schema_migrations (
                    filename TEXT PRIMARY KEY,
                    checksum CHAR(64) NOT NULL,
                    applied_at TIMESTAMPTZ NOT NULL
                        DEFAULT CURRENT_TIMESTAMP
                );

            REVOKE ALL ON TABLE
                migration_meta.schema_migrations
                FROM PUBLIC, taskflow;
        `);

        const files = (await readdir(migrationsDirectory))
            .filter(file => /^\d{3}_[a-z0-9_]+\.sql$/.test(file))
            .sort();

        if (files.length === 0) {
            throw new MigrationError(
                'NO_MIGRATIONS_FOUND',
                'No migration files found'
            );
        }

        const versions = new Set();

        for (const filename of files) {
            const version = filename.split('_')[0];

            if (versions.has(version)) {
                throw new MigrationError(
                    'DUPLICATE_MIGRATION_VERSION',
                    `Duplicate migration version: ${version}`
                );
            }

            versions.add(version);
        }

        const result = await client.query(`
            SELECT filename, checksum
            FROM migration_meta.schema_migrations
        `);

        const applied = new Map(
            result.rows.map(row => [
                row.filename,
                row.checksum
            ])
        );

        const migrations = [];

        for (const filename of files) {
            const sql = await readFile(
                join(migrationsDirectory, filename),
                'utf8'
            );

            const checksum = createHash('sha256')
                .update(sql)
                .digest('hex');

            migrations.push({ filename, sql, checksum });
        }

        // Validate all previously applied migrations
        // before executing any pending migration.

        for (const [filename, checksum] of applied) {
            const migration = migrations.find(
                item => item.filename === filename
            );

            if (!migration) {
                throw new MigrationError(
                    'APPLIED_MIGRATION_MISSING',
                    `Applied migration is missing: ${filename}`
                );
            }

            if (migration.checksum !== checksum) {
                throw new MigrationError(
                    'MIGRATION_CHECKSUM_MISMATCH',
                    `Migration checksum mismatch: ${filename}`
                );
            }
        }

        let appliedCount = 0;
        let skippedCount = 0;

        for (const migration of migrations) {
            const { filename, sql, checksum } = migration;

            if (applied.has(filename)) {
                console.log(`SKIPPED: ${filename}`);
                skippedCount++;
                continue;
            }

            console.log(`APPLYING: ${filename}`);

            await client.query('BEGIN');

            try {
                await client.query(sql);

                await client.query(`
                    INSERT INTO migration_meta.schema_migrations
                        (filename, checksum)
                    VALUES ($1, $2)
                `, [filename, checksum]);

                await client.query('COMMIT');

                appliedCount++;

                console.log(`APPLIED: ${filename}`);
            } catch (error) {
                await client.query('ROLLBACK');

                console.error(`ROLLED BACK: ${filename}`);

                throw error;
            }
        }

        console.log('Migration execution completed');
        console.log(`Applied: ${appliedCount}`);
        console.log(`Skipped: ${skippedCount}`);
        console.log(`Total: ${migrations.length}`);

    } finally {
        try {
            if (lockAcquired) {
                await client.query(
                    'SELECT pg_advisory_unlock($1::bigint)',
                    [migrationLockId]
                );

                console.log('Migration lock released');
            }
        } finally {
            if (connected) {
                await client.end();
                console.log('Database connection closed');
            }
        }
    }
}

migrate().catch(error => {
    console.error('Migration execution failed', {
        errorType: error.name,
        errorCode: error.code || 'MIGRATION_ERROR',
        ...(error instanceof MigrationError
            ? { message: error.message }
            : {})
    });

    process.exitCode = 1;
});

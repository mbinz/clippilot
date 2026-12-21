import { Command } from 'commander';
import chalk from 'chalk';
import { createDb } from '../../db/connection.js';
import { runMigrations } from '../../db/migrations/runner.js';
import { loadConfig } from '../../core/config/manager.js';
import { resolveDbPath } from '../../utils/fs.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { webBuildNeeded, newestMtime } from '../../core/server/web-build.js';
import { startServer } from '../../core/server/index.js';

/** F2: rebuild dist/web when it is missing or older than web/src; on failure warn and serve what exists. */
function ensureFreshWebBuild(): void {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  let indexMtime: number | null = null;
  try { indexMtime = fs.statSync(path.join(root, 'dist', 'web', 'index.html')).mtimeMs; } catch { /* missing */ }
  if (!webBuildNeeded(indexMtime, newestMtime(path.join(root, 'web', 'src')))) return;
  console.log(chalk.dim('Web UI is missing or out of date, building it (npm run web:build) ...'));
  const r = spawnSync('npm', ['run', 'web:build'], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) console.error(chalk.yellow('Web build failed; serving the existing build. Run "npm run web:build" to see the errors.'));
}

export function registerUiCommand(parent: Command): void {
  parent
    .command('ui')
    .description('Launch the web UI for browsing and filtering clips')
    .option('-p, --port <port>', 'Port number', String)
    .option('--no-open', 'Do not open browser automatically')
    .action(async (options) => {
      ensureFreshWebBuild();
      const basePath = process.cwd();
      const config = await loadConfig(basePath);
      const port = options.port ? parseInt(options.port, 10) : config.web_ui_port;

      const db = createDb(resolveDbPath(basePath));
      runMigrations(db);

      try {
        const { url } = await startServer({ db, basePath, port });

        console.log(chalk.green(`\nClipPilot UI running at ${chalk.bold(url)}\n`));

        if (options.open !== false) {
          const { default: open } = await import('open');
          await open(url);
        }

        console.log(chalk.dim('Press Ctrl+C to stop.'));

        // Keep process alive
        await new Promise<void>((resolve) => {
          process.on('SIGINT', () => {
            console.log(chalk.dim('\nShutting down...'));
            db.close();
            resolve();
            process.exit(0);
          });
        });
      } catch (err: any) {
        db.close();
        throw err;
      }
    });
}

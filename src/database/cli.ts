const commands: Record<string, string> = {
  'migration:generate':
    'pendiente: llega con la configuracion de TypeORM (issue D5-03)',
  'migration:run':
    'pendiente: llega con la configuracion de TypeORM (issue D5-03)',
  'migration:revert':
    'pendiente: llega con la configuracion de TypeORM (issue D5-03)',
  seed: 'pendiente: llega con el seed global (issue D5-10)',
};

const command = process.argv[2] ?? '';

if (!commands[command]) {
  console.log(`[db] Comandos disponibles: ${Object.keys(commands).join(', ')}`);
  process.exit(1);
}

console.log(`[db] ${command}: ${commands[command]}`);

// Un seul programme, trois rôles : l'application, le lecteur de fond animé, ou l'aide-mémoire des raccourcis.
if (process.argv.includes('--fond')) {
  // Lancé avec Windows : en cas de panne il s'efface sans message, l'image fixe reste en place.
  await import('./fond/main.js').catch(() => process.exit(1));
} else if (process.argv.includes('--raccourcis')) await import('./aide/main.js');
else await import('./main.js');

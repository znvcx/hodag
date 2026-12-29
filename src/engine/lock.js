// Verrou asynchrone réutilisable : file d'attente FIFO ou refus immédiat.
export class AsyncLock {
  constructor() {
    this.pending = 0;
    this.tail = Promise.resolve();
  }

  get locked() { return this.pending > 0; }

  /** Attend son tour et exécute `body`. L'erreur est rendue à l'appelant sans bloquer la file. */
  acquire(body) {
    this.pending++;
    const run = this.tail.then(() => body()).finally(() => { this.pending--; });
    this.tail = run.catch(() => {});
    return run;
  }

  /** Refuse immédiatement si le verrou est déjà pris. */
  tryAcquire(body, message = 'Une opération est déjà en cours. Attends qu’elle se termine.') {
    if (this.locked) return Promise.reject(new Error(message));
    return this.acquire(body);
  }
}

const startButton = document.getElementById('start');
const testButton = document.getElementById('test');
const stopButton = document.getElementById('stop');
const statusText = document.getElementById('status');

function setRunning(running) {
  startButton.disabled = running;
  testButton.disabled = running;
  stopButton.disabled = !running;
}

async function lancer(testMode) {
  try {
    await window.simrail.start(testMode);
    setRunning(true);
    statusText.textContent = testMode
      ? 'Test de la RP en cours…'
      : 'SimRail démarre en arrière-plan…';
    await window.simrail.minimize();
  } catch (error) {
    statusText.textContent = error.message;
  }
}

startButton.addEventListener('click', () => lancer(false));
testButton.addEventListener('click', () => lancer(true));

stopButton.addEventListener('click', async () => {
  try {
    await window.simrail.stop();
    statusText.textContent = 'Arrêt de SimRail en cours…';
  } catch (error) {
    statusText.textContent = error.message;
  }
});

window.simrail.onStatus(({ status, message }) => {
  statusText.textContent = message;
  if (status === 'stopped' || status === 'error') setRunning(false);
});


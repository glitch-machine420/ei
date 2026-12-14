(async () => {
  // The Files tab is open. Assert the broad-root warning is shown, that the file
  // list is withheld until confirmation, and that confirming shows it again with
  // a standing notice.
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!location.hash.includes('files')) {
    location.hash = '#/files';
    await wait(600);
  }
  await wait(400);

  const out = {};
  const warning = document.querySelector('[data-testid="root-warning"]');
  out.warningShown = Boolean(warning);
  out.warningText = warning ? warning.innerText.replace(/\s+/g, ' ').slice(0, 240) : '';
  out.listWithheld = !document.querySelector('[data-testid="file-list"]');

  const ack = document.querySelector('[data-action="ack-root"]');
  out.hasAckButton = Boolean(ack);
  if (ack) {
    ack.click();
    await wait(2500);
  }
  out.ackNotice = Boolean(document.querySelector('[data-testid="root-broad-ack"]'));
  out.listAfterAck = Boolean(document.querySelector('[data-testid="file-list"]'));
  out.warningGoneAfterAck = !document.querySelector('[data-testid="root-warning"]');
  const chip = [...document.querySelectorAll('.ei-chip')].map((c) => c.innerText.trim());
  out.chips = chip;
  return JSON.stringify(out, null, 1);
})()

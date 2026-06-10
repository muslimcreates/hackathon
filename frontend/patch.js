/**
 * syncro-twin-visual-patch.js
 *
 * Drop this AFTER your existing <script src="app.js"> tag.
 * It watches the DOM for the class/attribute changes that app.js
 * already makes, and drives the new 3D visual layer accordingly.
 *
 * YOUR app.js NEEDS NO CHANGES — just add this file.
 */

(function () {
  'use strict';

  /* ---- Fan ---- */
  const fan = document.getElementById('fan');
  const fanStateText = document.getElementById('fan-state-text');

  function updateFanVisual() {
    if (!fan) return;
    if (fan.classList.contains('running')) {
      if (fanStateText) fanStateText.textContent = 'Running';
    } else {
      if (fanStateText) fanStateText.textContent = 'Idle';
    }
  }

  // Observe class changes on #fan
  if (fan) {
    new MutationObserver(updateFanVisual).observe(fan, { attributes: true, attributeFilter: ['class'] });
    updateFanVisual(); // initial state
  }

  /* ---- Window 3D ---- */
  const windowFrame3d = document.querySelector('.window-frame-3d');

  function updateWindowVisual() {
    const windowStatus = document.getElementById('window-status');
    if (!windowStatus || !windowFrame3d) return;
    const isOpen = windowStatus.textContent.trim().toLowerCase() === 'open';
    windowFrame3d.classList.toggle('is-open', isOpen);
  }

  const windowStatus = document.getElementById('window-status');
  if (windowStatus) {
    new MutationObserver(updateWindowVisual).observe(windowStatus, { childList: true, subtree: true, characterData: true });
    updateWindowVisual();
  }

  /* ---- Blinds ---- */
  const blindLayer = document.getElementById('blind-layer');

  function updateBlindsVisual() {
    const blindsStatus = document.getElementById('blinds-status');
    if (!blindsStatus || !blindLayer) return;
    const isOpen = blindsStatus.textContent.trim().toLowerCase() === 'open';
    blindLayer.classList.toggle('open', isOpen);
    blindLayer.classList.toggle('closed', !isOpen);
  }

  const blindsStatus = document.getElementById('blinds-status');
  if (blindsStatus) {
    new MutationObserver(updateBlindsVisual).observe(blindsStatus, { childList: true, subtree: true, characterData: true });
    updateBlindsVisual();
  }

  /* ---- LED colours already handled via existing .led.blue / .led.red — no change needed ---- */

})();
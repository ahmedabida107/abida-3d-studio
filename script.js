(function () {
  // 1. Scroll Reveal Observer
  const revealEls = document.querySelectorAll('.reveal-up');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // 2. Genre Filtering for Showreel
  const filterBtns = document.querySelectorAll('.filter-btn');
  const workCards = document.querySelectorAll('.work-card');
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-filter');
      filterBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      workCards.forEach((card) => {
        const cat = card.getAttribute('data-category');
        card.classList.toggle('is-hidden', target !== 'all' && cat !== target);
      });
    });
  });

  // 3. 3D Perspective Tilt + Specular Glare on Work Cards (Desktop Pointer)
  if (window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.tilt-card').forEach((card) => {
      const glare = card.querySelector('.tilt-glare');
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rotY = (px - 0.5) * 9;
        const rotX = (0.5 - py) * 7;
        card.style.transform = `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-4px)`;
        if (glare) {
          glare.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(235, 194, 135, 0.14), transparent 55%)`;
        }
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  }

  // 4. Cinema Lightbox Modal for YouTube Playback
  const modal = document.getElementById('cinema-modal');
  const modalWrap = document.getElementById('modal-player-wrap');
  const modalTitle = document.getElementById('modal-title');
  const modalChannel = document.getElementById('modal-channel');
  const modalExternal = document.getElementById('modal-external');
  const modalCloseBtn = document.getElementById('modal-close-btn');

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    if (modalWrap) modalWrap.innerHTML = '';
    document.body.style.overflow = '';
  }

  function openModal(btn) {
    const id = btn.getAttribute('data-youtube-id');
    const title = btn.getAttribute('data-title') || 'Production Preview';
    const channel = btn.getAttribute('data-channel') || 'ABIDA.3D';
    const aspect = btn.getAttribute('data-aspect') || '16:9';
    if (!id || !modal || !modalWrap) return;

    modalTitle.textContent = title;
    modalChannel.textContent = `${channel} · ${aspect}`;
    modalExternal.href = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
    modalWrap.classList.toggle('is-vertical', aspect === '9:16');

    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
    iframe.title = title;
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;

    modalWrap.innerHTML = '';
    modalWrap.appendChild(iframe);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  document.querySelectorAll('.video-trigger').forEach((btn) => {
    btn.addEventListener('click', () => openModal(btn));
  });

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', closeModal);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && !modal.hidden) closeModal();
  });

  // 5. Interactive 4K Runtime, Budget & Render-Window Estimator
  const minutesSlider = document.getElementById('est-minutes');
  const minutesDisplay = document.getElementById('est-minutes-display');
  const presetBtns = document.querySelectorAll('.preset-btn');
  const densityBtns = document.querySelectorAll('#est-density .seg-btn');
  const resBtns = document.querySelectorAll('#est-resolution .seg-btn');
  const addonInputs = document.querySelectorAll('.addon-check input');

  const outPrice = document.getElementById('est-price-range');
  const outSub = document.getElementById('est-rate-breakdown');
  const outDays = document.getElementById('est-days');
  const outRender = document.getElementById('est-render-days');
  const applyEstBtn = document.getElementById('apply-estimate-btn');

  const estimatorState = {
    minutes: 12,
    density: 'heavy3d',
    resolution: '4k',
  };

  const densityConfig = {
    hybrid: { label: 'Hybrid Editorial', perMin: 115, minFloor: 240, daysPerMin: 0.42 },
    heavy3d: { label: 'Heavy 3D Documentary', perMin: 165, minFloor: 320, daysPerMin: 0.62 },
    full3d: { label: 'Full Cinema 3D', perMin: 245, minFloor: 450, daysPerMin: 0.88 },
  };

  let lastEstimateSummary = '';

  function formatUSD(n) {
    const rounded = Math.round(n / 50) * 50;
    return '$' + rounded.toLocaleString('en-US');
  }

  function recalcEstimate() {
    if (!minutesSlider) return;
    const mins = parseInt(minutesSlider.value, 10) || 1;
    estimatorState.minutes = mins;
    if (minutesDisplay) {
      minutesDisplay.textContent = mins === 1 ? '1 minute' : `${mins} minutes`;
    }

    presetBtns.forEach((b) => {
      b.classList.toggle('is-active', parseInt(b.getAttribute('data-mins'), 10) === mins);
    });

    const dCfg = densityConfig[estimatorState.density] || densityConfig.heavy3d;
    const resMult = estimatorState.resolution === '4k' ? 1.18 : 1.0;

    // Slight volume efficiency curve for very long documentaries (20-60 min)
    let effectiveMins = mins;
    if (mins > 20) {
      effectiveMins = 20 + (mins - 20) * 0.82;
    }

    let baseCost = Math.max(dCfg.minFloor, effectiveMins * dCfg.perMin) * resMult;

    let addonCost = 0;
    let addonDays = 0;
    const selectedAddons = [];
    addonInputs.forEach((inp) => {
      if (inp.checked) {
        addonCost += parseInt(inp.getAttribute('data-price') || '0', 10);
        addonDays += parseInt(inp.getAttribute('data-days') || '0', 10);
        const labelText = inp.parentElement ? inp.parentElement.textContent.trim() : inp.value;
        selectedAddons.push(labelText);
      }
    });

    const low = baseCost * 0.9 + addonCost;
    const high = baseCost * 1.18 + addonCost;

    // Production + realistic 4K Cycles render days
    const renderFactor = estimatorState.resolution === '4k' ? 1.0 : 0.35;
    const rawRenderDays = Math.max(0.5, mins * (estimatorState.density === 'full3d' ? 0.32 : 0.22) * renderFactor);
    const editDays = Math.max(1.5, mins * dCfg.daysPerMin * 0.72);
    const totalLow = Math.max(2, Math.round(editDays + rawRenderDays * 0.85 + addonDays));
    const totalHigh = Math.max(totalLow + 2, Math.round((editDays + rawRenderDays) * 1.2 + addonDays));

    const resLabel = estimatorState.resolution === '4k' ? '4K Cinema UHD' : '1080p Full HD';
    const priceText = `${formatUSD(low)} – ${formatUSD(high)}`;
    const turnText = `${totalLow} – ${totalHigh} days`;
    const renderText =
      estimatorState.resolution === '4k'
        ? `~${rawRenderDays.toFixed(1)} – ${(rawRenderDays * 1.35).toFixed(1)} days dedicated 4K Cycles rendering`
        : `~${Math.max(0.5, rawRenderDays).toFixed(1)} days 1080p rendering`;

    if (outPrice) outPrice.textContent = priceText;
    if (outSub) outSub.textContent = `~${mins} min · ${dCfg.label} · ${resLabel}`;
    if (outDays) outDays.textContent = turnText;
    if (outRender) outRender.textContent = renderText;

    lastEstimateSummary =
      `Estimated Scope from Studio Calculator:\n` +
      `- Target Runtime: ${mins} minute(s)\n` +
      `- Visual Style: ${dCfg.label}\n` +
      `- Resolution: ${resLabel}\n` +
      `- Add-ons: ${selectedAddons.length ? selectedAddons.join(', ') : 'None'}\n` +
      `- Ballpark Investment: ${priceText}\n` +
      `- Estimated Turnaround: ${turnText} (${renderText})`;
  }

  if (minutesSlider) {
    minutesSlider.addEventListener('input', recalcEstimate);
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!minutesSlider) return;
      minutesSlider.value = btn.getAttribute('data-mins') || '12';
      recalcEstimate();
    });
  });

  densityBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      densityBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      estimatorState.density = btn.getAttribute('data-density') || 'heavy3d';
      recalcEstimate();
    });
  });

  resBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      resBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      estimatorState.resolution = btn.getAttribute('data-res') || '4k';
      recalcEstimate();
    });
  });

  addonInputs.forEach((inp) => inp.addEventListener('change', recalcEstimate));
  recalcEstimate();

  // 6. Package Selection & Calculator -> Inquiry Form Sync
  const packageSelect = document.getElementById('client-package');
  const notesInput = document.getElementById('project-notes');

  document.querySelectorAll('[data-select-package]').forEach((link) => {
    link.addEventListener('click', () => {
      const val = link.getAttribute('data-select-package');
      if (packageSelect && val) packageSelect.value = val;
    });
  });

  if (applyEstBtn) {
    applyEstBtn.addEventListener('click', () => {
      if (packageSelect) packageSelect.value = 'Custom Calculator Estimate';
      if (notesInput) notesInput.value = lastEstimateSummary;
      const sampleSec = document.getElementById('sample');
      if (sampleSec) sampleSec.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => {
        const nameEl = document.getElementById('client-name');
        if (nameEl) nameEl.focus();
      }, 600);
    });
  }

  // 7. Brief Builder (Pre-filled Mailto + Copy Brief)
  const form = document.getElementById('sample-form');
  const copyBtn = document.getElementById('copy-brief-btn');
  const feedback = document.getElementById('form-feedback');

  function buildBriefText() {
    const name = (document.getElementById('client-name')?.value || '').trim() || 'Prospective Client';
    const pkg = packageSelect?.value || 'Free 15s Custom Sample';
    const url = (document.getElementById('channel-url')?.value || '').trim() || '(not provided)';
    const notes = (notesInput?.value || '').trim() || '(no extra notes)';
    return (
      `Hi Ahmed,\n\n` +
      `Name: ${name}\n` +
      `Scope / Package: ${pkg}\n` +
      `Channel / Website: ${url}\n\n` +
      `Project Details:\n${notes}\n\n` +
      `Looking forward to seeing your 3D sample / discussing timeline.`
    );
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const pkg = packageSelect?.value || '3D Production Inquiry';
      const subject = encodeURIComponent(`[ABIDA.3D Inquiry] ${pkg}`);
      const body = encodeURIComponent(buildBriefText());
      window.location.href = `mailto:ahmedabida107@gmail.com?subject=${subject}&body=${body}`;
      if (feedback) {
        feedback.textContent = 'Opening your email app with the full project brief pre-filled...';
      }
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const brief = buildBriefText();
      try {
        await navigator.clipboard.writeText(brief);
        if (feedback) {
          feedback.textContent = 'Project brief copied! Paste it into any email to ahmedabida107@gmail.com.';
        }
      } catch {
        if (feedback) {
          feedback.textContent = 'Copy blocked by browser — please use "Open Pre-Filled Email" or email ahmedabida107@gmail.com.';
        }
      }
    });
  }
})();

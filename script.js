// Category filtering, click-to-play YouTube embeds, and pre-filled 15s sample brief builder

document.addEventListener("DOMContentLoaded", () => {
  // 1. Work category filter
  const filterBtns = document.querySelectorAll(".filter-btn");
  const workCards = document.querySelectorAll(".work-card");

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.filter;
      filterBtns.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");

      workCards.forEach((card) => {
        const match = target === "all" || card.dataset.category === target;
        card.classList.toggle("is-hidden", !match);
      });
    });
  });

  // 2. Click-to-play YouTube embeds (fast initial load, privacy-enhanced domain)
  document.querySelectorAll(".video-shell[data-youtube-id]").forEach((shell) => {
    const posterBtn = shell.querySelector(".video-poster");
    if (!posterBtn) return;

    posterBtn.addEventListener("click", () => {
      const videoId = shell.dataset.youtubeId;
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
      iframe.title = posterBtn.getAttribute("aria-label") || "YouTube showcase video";
      iframe.allow =
        "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      shell.innerHTML = "";
      shell.appendChild(iframe);
    });
  });

  // 3. Pricing buttons pre-select package in the inquiry form
  const packageSelect = document.getElementById("client-package");
  document.querySelectorAll("[data-select-package]").forEach((link) => {
    link.addEventListener("click", () => {
      if (packageSelect) {
        packageSelect.value = link.dataset.selectPackage;
      }
    });
  });

  // 4. Pre-filled mailto + Copy Brief actions
  const form = document.getElementById("sample-form");
  const copyBtn = document.getElementById("copy-brief-btn");
  const feedback = document.getElementById("form-feedback");

  function buildBriefText() {
    const name = (document.getElementById("client-name")?.value || "").trim();
    const pkg = packageSelect?.value || "Free 15s Custom Sample";
    const url = (document.getElementById("channel-url")?.value || "").trim();
    const notes = (document.getElementById("project-notes")?.value || "").trim();

    return [
      `Hi Ahmed,`,
      ``,
      `Name: ${name || "Not provided"}`,
      `Package: ${pkg}`,
      `Channel / Website: ${url || "Not provided"}`,
      ``,
      `Project details:`,
      notes || "I'd love to request a free 15-second 3D motion sample.",
    ].join("\n");
  }

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const pkg = packageSelect?.value || "Free 15s Sample";
    const subject = encodeURIComponent(`[Abida 3D Inquiry] ${pkg}`);
    const body = encodeURIComponent(buildBriefText());
    window.location.href = `mailto:ahmedabida107@gmail.com?subject=${subject}&body=${body}`;
    if (feedback) {
      feedback.textContent = "Opening your email client with the pre-filled brief...";
    }
  });

  copyBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(buildBriefText());
      if (feedback) {
        feedback.textContent = "Brief copied — paste it into any email or DM to ahmedabida107@gmail.com.";
      }
    } catch {
      if (feedback) {
        feedback.textContent = "Email directly at ahmedabida107@gmail.com.";
      }
    }
  });
});

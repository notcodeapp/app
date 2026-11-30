const REPO = "notcodeapp/app";

document.getElementById("year").textContent = new Date().getFullYear();

async function showLatestRelease() {
  const versionEl = document.getElementById("release-version");
  const chipTop = document.getElementById("release-chip");
  const statusApk = document.getElementById("status-apk");
  const statusExe = document.getElementById("status-exe");
  const chipAndroid = document.getElementById("chip-android");
  const chipWindows = document.getElementById("chip-windows");
  if (!versionEl) return;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return;
    const release = await res.json();
    const assets = release.assets || [];
    const apk = assets.find((a) => a.name.toLowerCase().endsWith(".apk"));
    const exe = assets.find((a) => a.name.toLowerCase().endsWith(".exe"));
    const tag = release.tag_name || release.name || "v1.2.8";
    if (chipTop) chipTop.textContent = `${tag} · LATEST`;
    if (apk && chipAndroid) {
      chipAndroid.textContent = `APK · ${tag}`;
      if (statusApk) statusApk.textContent = `доступен (${(apk.size / 1048576).toFixed(1)} МБ)`;
    }
    if (exe && chipWindows) {
      chipWindows.textContent = `EXE · ${(exe.size / 1048576).toFixed(0)} МБ`;
      if (statusExe) statusExe.textContent = `доступен (${(exe.size / 1048576).toFixed(0)} МБ)`;
    }
    versionEl.textContent = `Актуальный релиз ${tag} уже на GitHub — выберите Android APK или установщик для Windows.`;
  } catch {
    /* сеть недоступна — остаётся fallback-текст */
  }
}

showLatestRelease();

(function () {
  const targets = document.querySelectorAll(".feature-card, .platform-card, .formats-box, .note, .support");
  targets.forEach((el) => el.classList.add("reveal"));
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add("revealed");
        observer.unobserve(en.target);
      }
    });
  }, { threshold: 0.12 });
  targets.forEach((el) => observer.observe(el));
})();

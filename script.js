// Ruby's Diary

// Fit the desktop page to the window. Short windows scroll a little so the words stay readable.
function fit() {
  const page = document.documentElement;
  const wide = page.clientWidth / 1440;
  const tall = page.clientHeight / 900;
  page.style.setProperty('--fit', Math.min(wide, Math.max(tall, 0.92)));
}
fit();
addEventListener('resize', fit);

document.addEventListener('DOMContentLoaded', () => {
  const all = (selector) => [...document.querySelectorAll(selector)];
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Backup for browsers that block the line above
      const box = document.createElement('textarea');
      box.value = text;
      box.style.cssText = 'position:fixed;top:0;opacity:0';
      document.body.append(box);
      box.select();
      const worked = document.execCommand('copy');
      box.remove();
      if (!worked) throw new Error('Copy was blocked');
    }
  };

  // Phone: keep the open page's tab in view
  const tab = document.querySelector('[data-now]');
  if (tab) tab.parentNode.scrollLeft = tab.offsetLeft - 70;

  // Cat: show or hide the social links
  all('[data-cat]').forEach((cat) => cat.addEventListener('click', () => {
    const links = cat.closest('.desktop, .phone').querySelector('[data-social]');
    links.hidden = !links.hidden;
    cat.setAttribute('aria-expanded', String(!links.hidden));
  }));

  // Full pictures and videos
  const viewer = document.createElement('dialog');
  viewer.className = 'viewer';
  document.body.append(viewer);
  viewer.addEventListener('close', () => { if (!viewer.open) viewer.replaceChildren(); });
  viewer.addEventListener('click', (event) => { if (event.target === viewer) viewer.close(); });
  all('[data-picture], [data-video]').forEach((button) => button.addEventListener('click', () => {
    const isVideo = 'video' in button.dataset;
    const item = document.createElement(isVideo ? 'video' : 'img');
    if (isVideo) {
      item.controls = true;
      item.playsInline = true;
      item.setAttribute('aria-label', button.dataset.title);
    } else {
      item.alt = button.dataset.title;
    }
    item.src = button.dataset.video || button.dataset.picture;
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Close';
    close.addEventListener('click', () => viewer.close());
    viewer.className = 'viewer';
    viewer.setAttribute('aria-label', button.dataset.title);
    viewer.replaceChildren(item, close);
    viewer.showModal();
    close.focus();
    if (isVideo) item.play().catch(() => {});
  }));

  // Community: read the documentation
  all('[data-document]').forEach((button) => button.addEventListener('click', () => {
    const bar = document.createElement('div');
    bar.className = 'reader-bar';
    const title = document.createElement('span');
    title.textContent = '110 events, 2020–2026';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Close';
    close.addEventListener('click', () => viewer.close());
    bar.append(title, close);
    const pages = document.createElement('div');
    pages.className = 'reader-pages';
    pages.tabIndex = 0;
    pages.append(document.getElementById('documentation').content.cloneNode(true));
    viewer.className = 'viewer reader';
    viewer.setAttribute('aria-label', 'Documentation of 110 events');
    viewer.replaceChildren(bar, pages);
    viewer.showModal();
    pages.focus();
  }));

  // Introduce me: switch and copy the intro
  all('[data-intro-tab]').forEach((button) => button.addEventListener('click', () => {
    all('[data-intro-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.introTab === button.dataset.introTab)));
    all('[data-intro]').forEach((p) => { p.hidden = p.dataset.intro !== button.dataset.introTab; });
    all('[data-note]').forEach((n) => { n.textContent = ''; });
  }));
  all('[data-copy-intro]').forEach((button) => button.addEventListener('click', () => {
    const say = (words) => all('[data-note]').forEach((n) => { n.textContent = words; });
    copy(document.querySelector('[data-intro]:not([hidden])').textContent)
      .then(() => say('Copied. See you there!'), () => say('Select the text above to copy it.'));
  }));

  // Write to me: copy the email
  all('[data-copy-email]').forEach((button) => button.addEventListener('click', () => {
    copy('facuribrubyjane@gmail.com')
      .then(() => { button.textContent = 'Copied!'; }, () => { button.textContent = 'Select + copy'; });
  }));

  // My brain: tick the to-do list
  all('.todo').forEach((item) => item.addEventListener('click', () => {
    item.setAttribute('aria-pressed', String(item.getAttribute('aria-pressed') !== 'true'));
  }));
});

// Ruby's Diary

// Fit the whole desk in the window, so nothing needs scrolling. Only very short windows (under 540px) scroll.
function fit() {
  const page = document.documentElement;
  const wide = page.clientWidth / 1440;
  const tall = (page.clientHeight - 1) / 900;
  page.style.setProperty('--fit', Math.min(wide, Math.max(tall, 0.6)));
}
fit();
addEventListener('resize', fit);

const all = (selector, root = document) => [...root.querySelectorAll(selector)];

// The pop-up for full pictures, videos and the documentation
const viewer = document.createElement('dialog');
viewer.className = 'viewer';
viewer.addEventListener('close', () => { if (!viewer.open) viewer.replaceChildren(); });
viewer.addEventListener('click', (event) => { if (event.target === viewer) viewer.close(); });

// Wakes up the buttons. Runs on the first page and again after every page turn.
function setup() {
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
  all('[data-picture], [data-video]').forEach((button) => button.addEventListener('click', () => {
    const isVideo = 'video' in button.dataset;
    const item = document.createElement(isVideo ? 'video' : 'img');
    if (isVideo) {
      item.controls = true;
      item.playsInline = true;
      item.setAttribute('aria-label', button.dataset.title);
      item.addEventListener('loadedmetadata', () => item.classList.toggle('tall', item.videoHeight > item.videoWidth));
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

  // Introduction: switch and copy the intro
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

  // Write to me and Introduction: copy the email
  all('[data-copy-email]').forEach((button) => button.addEventListener('click', () => {
    const words = button.dataset.words ??= button.textContent;
    const say = (text) => { button.textContent = text; setTimeout(() => { button.textContent = words; }, 2000); };
    copy('facuribrubyjane@gmail.com').then(() => say('Copied!'), () => say('Select + copy'));
  }));

  // My brain: tick the to-do list
  all('.todo').forEach((item) => item.addEventListener('click', () => {
    item.setAttribute('aria-pressed', String(item.getAttribute('aria-pressed') !== 'true'));
  }));
}

document.addEventListener('DOMContentLoaded', () => {
  document.body.append(viewer);
  setup();
});

// ---------------------------------------------------------------------------
// Journal page turns: links between diary pages turn a page instead of reloading.
// If anything goes wrong, the link simply opens the normal way.
// ---------------------------------------------------------------------------
const ORDER = ['index', 'introduce', 'awards', 'design', 'design-2', 'art', 'projects', 'community', 'affiliations', 'affiliations-2', 'affiliations-3', 'brain', 'off-duty', 'write'];
const TURN = { duration: 800, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' };
const OPEN = { duration: 1100, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'both' };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width:1100px)');
const pageName = (url) => new URL(url, location.href).pathname.split('/').pop().replace(/\.html$/, '') || 'index';
const folder = (url) => new URL(url, location.href).href.replace(/[^/]*$/, '');
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// Fetch a page and its pictures ahead of time
const fetched = new Map();
function getPage(url) {
  const key = pageName(url);
  if (!fetched.has(key)) {
    const job = fetch(url).then((reply) => {
      if (!reply.ok) throw new Error('Page not found');
      return reply.text();
    }).then((html) => {
      const page = new DOMParser().parseFromString(html, 'text/html');
      const pictures = all(`${wide.matches ? '.desktop' : '.phone'} img`, page).slice(0, 40).map((img) => {
        const copy = new Image();
        copy.src = img.getAttribute('src');
        return copy.decode().catch(() => {});
      });
      return { html, ready: Promise.all(pictures) };
    });
    job.catch(() => fetched.delete(key));
    fetched.set(key, job);
  }
  return fetched.get(key);
}

const make = (className, style = {}, ...children) => {
  const box = document.createElement('div');
  box.className = className;
  Object.assign(box.style, style);
  box.append(...children);
  return box;
};
const layer = (className, style, ...children) => {
  const box = make(className, style, ...children);
  box.inert = true;
  box.setAttribute('aria-hidden', 'true');
  return box;
};
const copyOf = (item, style = {}) => {
  const copy = item.cloneNode(true);
  Object.assign(copy.style, style);
  all('img', copy).forEach((img) => { img.loading = 'eager'; });
  return copy;
};
const px = (value) => `${value}px`;

// Everything on a stage that belongs to the diary, not the desk
const isBook = (item) => Boolean(item.querySelector('.cover')) || (Number(item.style.zIndex) >= 2 && Number(item.style.zIndex) < 20);
const SPINE = 702;

// One side of the open diary, with the stickers stuck on it. Drawn from the spine's top corner.
function side(stage, which) {
  const paper = all(':scope > .paper', stage)[which === 'left' ? 0 : 1];
  const box = make('face');
  const x = which === 'left' ? 126 : SPINE;
  const put = (item) => box.append(copyOf(item, { left: px(parseFloat(item.style.left) - x), top: px(parseFloat(item.style.top) - 64) }));
  put(paper);
  [...stage.children].filter((item) => item.style.zIndex >= 5 && item.style.zIndex <= 8).forEach((item) => {
    const middle = parseFloat(item.style.left) + parseFloat(item.style.width || 0) / 2;
    if ((middle < SPINE) === (which === 'left')) put(item);
  });
  return box;
}
const shade = (box, from) => {
  const dark = make('shade', { background: `linear-gradient(to ${from}, rgba(50,8,30,.5), rgba(50,8,30,.08))` });
  box.append(dark);
  return dark;
};

// Desktop: lift one sheet and turn it over the spine
function turnSheet(oldStage, newStage, forward) {
  const still = side(oldStage, forward ? 'left' : 'right');
  const front = side(oldStage, forward ? 'right' : 'left');
  const back = side(newStage, forward ? 'left' : 'right');
  Object.assign(still.style, { position: 'absolute', top: 0, left: px(forward ? -576 : 0), width: px(forward ? 576 : 578), height: '776px' });
  const leaf = make('leaf', { left: px(forward ? 0 : -576), width: px(forward ? 578 : 576), height: '776px', transformOrigin: forward ? 'left center' : 'right center' }, front, back);
  back.style.transform = 'rotateY(180deg)';
  const cast = make('cast', { left: px(forward ? 0 : -576), width: '577px', height: '776px', background: `linear-gradient(to ${forward ? 'right' : 'left'}, rgba(50,8,30,.45), rgba(50,8,30,0))` });
  const darkFront = shade(front, forward ? 'left' : 'right');
  const darkBack = shade(back, forward ? 'right' : 'left');
  const book = layer('turning', { left: px(SPINE), top: '64px', height: '776px' }, still, cast, leaf);
  newStage.append(book);
  return {
    layers: [book],
    moves: [
      leaf.animate({ transform: ['rotateY(0deg)', `rotateY(${forward ? -180 : 180}deg)`] }, TURN),
      darkFront.animate({ opacity: [0, 1, 1] }, TURN),
      darkBack.animate({ opacity: [1, 1, 0] }, TURN),
      cast.animate({ opacity: [1, 0] }, TURN),
    ],
  };
}

// Desktop: open the cover, or close it (the same move played backwards)
function moveCover(oldMain, newMain, opening) {
  const [coverMain, insideMain] = opening ? [oldMain, newMain] : [newMain, oldMain];
  const coverStage = coverMain.querySelector('.stage');
  const inside = insideMain.querySelector('.stage');
  const newStage = newMain.querySelector('.stage');
  const hidden = [...newStage.children].filter((item) => (opening ? isBook(item) : item.querySelector('.cover')));

  // The desk we are leaving fades away
  const desk = oldMain.cloneNode(true);
  const ghost = layer(`${oldMain.className} ghost`, {}, ...desk.childNodes);
  [...ghost.querySelector('.stage').children].filter((item) => (opening ? item.querySelector('.cover') : isBook(item))).forEach((item) => item.remove());

  const board = [...inside.children].find((item) => item.style.zIndex === '3');
  const half = (which) => copyOf(board, { left: which === 'left' ? 0 : '-590px', top: 0, zIndex: 0, clipPath: which === 'left' ? 'inset(0 592px 0 0)' : 'inset(0 0 0 590px)' });
  const rightPage = side(inside, 'right');
  Object.assign(rightPage.style, { left: 0, top: '12px', width: '578px', height: '776px' });
  const leftPage = side(inside, 'left');
  Object.assign(leftPage.style, { left: '14px', top: '12px', width: '576px', height: '776px' });
  const coverItem = [...coverStage.children].find((item) => item.querySelector('.cover'));
  const cover = copyOf(coverItem, { left: 0, top: 0, transformOrigin: '0 0', transform: 'scale(1.184,1.1594)' });
  const back = make('face', { transform: 'rotateY(180deg)' }, make('flat', { left: '2px' }, half('left'), leftPage));
  const leaf = make('leaf', { left: 0, width: '592px', height: '800px', transformOrigin: 'left center' }, make('face', {}, cover), back);
  const spread = make('turning', { left: px(SPINE), top: '52px', width: '592px', height: '800px', transformOrigin: '296px 400px' }, half('right'), rightPage, leaf);
  const top = layer('desktop ghost clear', {}, make('stage', {}, spread));

  hidden.forEach((item) => { item.style.visibility = 'hidden'; });
  newMain.append(ghost, top);
  const timing = { ...OPEN, direction: opening ? 'normal' : 'reverse' };
  const moves = [
    leaf.animate({ transform: ['rotateY(0deg)', 'rotateY(-180deg)'] }, timing),
    spread.animate({ transform: ['translate(-272px,-11px) rotate(-3deg) scale(.8446,.8625)', 'translate(0,0) rotate(0deg) scale(1,1)'] }, timing),
    ghost.animate({ opacity: [1, 0] }, { duration: 600, fill: 'both' }),
  ];
  return {
    layers: [ghost, top],
    moves,
    after: () => {
      hidden.forEach((item) => { item.style.visibility = ''; });
      if (!opening) return;
      // The coloured tabs slide out from under the diary
      hidden.filter((item) => item.style.zIndex === '2').forEach((tab, i) => {
        tab.animate({ transform: ['translateX(-125px)', 'translateX(0)'] }, { duration: 320, delay: i * 35, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'backwards' });
      });
    },
  };
}

// Phone: one sheet turns over its left edge
const sheetOf = (phone) => {
  const main = phone.querySelector('main');
  return main.classList.contains('paper') ? main : main.firstElementChild;
};
function measure(item) {
  const r = item.getBoundingClientRect();
  return { left: (r.left + r.right - item.offsetWidth) / 2, top: (r.top + r.bottom - item.offsetHeight) / 2, width: item.offsetWidth, height: item.offsetHeight };
}
function turnPhone(oldPhone, oldBox, oldScroll, newPhone, forward, coverMove) {
  const moving = forward ? oldPhone : newPhone;
  const box = forward ? oldBox : measure(sheetOf(newPhone));
  const sheet = copyOf(sheetOf(moving), { margin: 0, maxWidth: 'none', width: '100%', boxSizing: 'border-box' });
  const leaf = make('leaf', { left: px(box.left), top: px(box.top), width: px(box.width), height: px(box.height), transformOrigin: 'left center' }, sheet);
  const dark = shade(leaf, 'right');
  const top = layer('phone-turn', {}, leaf);
  const layers = [top];
  const moves = [
    leaf.animate({ transform: forward ? ['rotateY(0deg)', 'rotateY(-98deg)'] : ['rotateY(-98deg)', 'rotateY(0deg)'] }, { ...TURN, duration: 700 }),
    dark.animate({ opacity: forward ? [0, 1] : [1, 0] }, { ...TURN, duration: 700 }),
  ];
  if (coverMove || !forward) {
    const old = oldPhone.cloneNode(true);
    if (forward) sheetOf(old).style.visibility = 'hidden';
    old.style.transform = `translateY(${-oldScroll}px)`;
    const ghost = layer('phone-ghost', {}, old);
    layers.unshift(ghost);
    moves.push(ghost.animate({ opacity: [1, 0] }, { duration: 350, delay: forward ? 0 : 350, fill: 'both' }));
  }
  document.body.append(...layers);
  return { layers, moves };
}

let finishTurn = null;
let latest = 0;
let shown = pageName(location.href);

async function goTo(url, { push = true, scroll = 0 } = {}) {
  const mine = ++latest;
  const next = pageName(url);
  try {
    const page = await getPage(url);
    await Promise.race([page.ready, wait(1200)]);
    if (mine !== latest) return;
    if (finishTurn) finishTurn();
    if (viewer.open) viewer.close();
    const doc = new DOMParser().parseFromString(page.html, 'text/html');
    const onDesk = wide.matches;
    const oldMain = document.querySelector('main.desktop');
    const oldPhone = document.querySelector('.phone');
    const oldScroll = scrollY;
    const oldBox = onDesk ? null : measure(sheetOf(oldPhone));
    const forward = ORDER.indexOf(next) > ORDER.indexOf(shown);
    const coverMove = next === 'index' || shown === 'index';

    // Put the new page in place, then play the turn on top of it
    [...document.body.childNodes].forEach((item) => { if (item !== viewer) item.remove(); });
    document.body.prepend(...doc.body.childNodes);
    document.title = doc.title;
    const about = document.querySelector('meta[name=description]');
    if (about) about.content = doc.querySelector('meta[name=description]')?.content || '';
    if (push) {
      history.replaceState({ scroll: oldScroll }, '');
      history.pushState({ scroll: 0 }, '', url);
    }
    shown = next;
    const newMain = document.querySelector('main.desktop');
    const newPhone = document.querySelector('.phone');
    all('img', onDesk ? newMain : newPhone).forEach((img) => { img.loading = 'eager'; });
    setup();
    scrollTo({ top: scroll, behavior: 'instant' });
    const main = onDesk ? newMain : newPhone.querySelector('main');
    main.tabIndex = -1;
    main.focus({ preventScroll: true });
    if (calm.matches) return;

    const turn = !onDesk ? turnPhone(oldPhone, oldBox, oldScroll, newPhone, forward, coverMove)
      : coverMove ? moveCover(oldMain, newMain, forward)
        : turnSheet(oldMain.querySelector('.stage'), newMain.querySelector('.stage'), forward);
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      if (finishTurn === end) finishTurn = null;
      if (turn.after) turn.after();
      turn.layers.forEach((item) => item.remove());
    };
    finishTurn = end;
    Promise.all(turn.moves.map((move) => move.finished)).then(end, end);
  } catch {
    if (mine === latest) location.href = url;
  }
}

const diaryLink = (event) => {
  const link = event.target.closest?.('a[href]');
  if (!link || link.target || link.hasAttribute('download')) return null;
  return folder(link.href) === folder(location.href) && ORDER.includes(pageName(link.href)) ? link : null;
};
if (location.protocol !== 'file:') {
  history.scrollRestoration = 'manual';
  history.replaceState({ scroll: 0 }, '');
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = diaryLink(event);
    if (!link) return;
    event.preventDefault();
    if (pageName(link.href) !== shown) goTo(link.href);
  });
  ['pointerover', 'focusin', 'touchstart'].forEach((kind) => document.addEventListener(kind, (event) => {
    const link = diaryLink(event);
    if (link && pageName(link.href) !== shown) getPage(link.href).catch(() => {});
  }, { passive: true }));
  addEventListener('popstate', (event) => {
    if (pageName(location.href) !== shown) goTo(location.href, { push: false, scroll: event.state?.scroll || 0 });
  });
}

var statics = APP.state.statics;
var scrollAction = APP.state.scrollAction;
var diffY = APP.state.diffY || 0;
var originTitle = APP.state.originTitle;
var titleTime = APP.state.titleTime;

const BODY = APP.dom.enhance(document.body);
const HTML = APP.dom.enhance(document.documentElement);
const Container = $('#container');
const loadCat = $('#loading');
const siteNav = $('#nav');
const siteHeader = $('#header');
const menuToggle = siteNav.child('.toggle');
const quickBtn = $('#quick');
const scrollProgress = quickBtn.child('.percent');
var scrollFrame = null;
var lastScrollPercent = null;
const sideBar = $('#sidebar');
const siteBrand = $('#brand');
var toolBtn = $('#tool'), toolPlayer, backToTop, goToComment, showContents;
var siteSearch = $('#search');
var siteNavHeight = APP.state.siteNavHeight;
var headerHightInner = APP.state.headerHightInner;
var headerHight = APP.state.headerHight;
var oWinHeight = APP.state.viewport.height;
var oWinWidth = APP.state.viewport.width;
var sidebarNaturalHeight = APP.state.sidebarNaturalHeight || 0;
var LOCAL_HASH = APP.state.navigation.localHash;
var LOCAL_URL = APP.state.navigation.localUrl;
var pjax = APP.state.navigation.pjax;
const lazyload = lozad('img, [data-background-image]', {
    loaded: function(el) {
        APP.dom.enhance(el).addClass('lozaded');
    }
});

APP.elements = Object.assign(APP.elements || {}, {
  BODY: BODY,
  HTML: HTML,
  Container: Container,
  loadCat: loadCat,
  siteNav: siteNav,
  siteHeader: siteHeader,
  menuToggle: menuToggle,
  quickBtn: quickBtn,
  sideBar: sideBar,
  siteBrand: siteBrand
});

const syncGlobalState = function() {
  APP.state.diffY = diffY;
  APP.state.originTitle = originTitle;
  APP.state.titleTime = titleTime;
  APP.state.siteNavHeight = siteNavHeight;
  APP.state.headerHightInner = headerHightInner;
  APP.state.headerHight = headerHight;
  APP.state.viewport.height = oWinHeight;
  APP.state.viewport.width = oWinWidth;
  APP.state.sidebarNaturalHeight = sidebarNaturalHeight;
  APP.state.navigation.localHash = LOCAL_HASH;
  APP.state.navigation.localUrl = LOCAL_URL;
  APP.state.navigation.pjax = pjax;
};

const rememberSidebarNaturalHeight = function () {
  if (!sideBar || document.body.offsetWidth <= 991)
    return 0;

  if (!sideBar.hasClass('affix')) {
    sidebarNaturalHeight = Math.ceil(sideBar.offsetHeight || 0);
  }

  return sidebarNaturalHeight;
}

const prefersReducedMotion = function() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

// The character belongs to the persistent loading shell, not PJAX page content.
const loadingCharacter = loadCat.querySelector('.loading__luffy');
const loadingPortrait = loadCat.querySelector('.loading__image');
var greetingTimer = null;
var greetingAnimation = null;
const resetLoadingGreeting = function() {
  clearTimeout(greetingTimer);
  greetingTimer = null;
  if (greetingAnimation) greetingAnimation.cancel();
  greetingAnimation = null;
  loadingCharacter.classList.remove('is-waving');
  loadingCharacter.querySelector('.loading__luffy-response').textContent = '';
};

const Loader = {
  animation: null,
  timer: null,
  shownAt: performance.now(),
  minimumDuration: Number.isFinite(CONFIG.loader.duration) ? Math.max(0, CONFIG.loader.duration) : 800,
  ready: false,
  released: false,
  hide: function() {
    if (this.ready) return;
    this.ready = true;
    // Give the wordmark a brief entrance; artwork and greetings never extend it.
    var remaining = CONFIG.loader.start && !prefersReducedMotion()
      ? Math.max(0, this.shownAt + this.minimumDuration - performance.now()) : 0;
    if (remaining > 0) {
      this.timer = setTimeout(function() { Loader.finish(); }, remaining);
    } else {
      this.finish();
    }
  },
  finish: function() {
    if (!this.ready || this.released) return;
    this.released = true;
    clearTimeout(this.timer);
    this.timer = null;
    resetLoadingGreeting();
    if (loadCat.contains(document.activeElement)) document.activeElement.blur();
    loadCat.inert = true;
    $('#container').inert = false;
    document.body.addClass('loaded');
    loadCat.setAttribute('aria-hidden', 'true');
    if (prefersReducedMotion() || !loadCat.animate || getComputedStyle(loadCat).display === 'none') {
      loadCat.style.display = 'none';
      return;
    }
    Loader.animation = loadCat.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 350,
      easing: 'cubic-bezier(.2, .65, .3, 1)',
      fill: 'forwards'
    });
    Loader.animation.onfinish = function() {
      loadCat.style.display = 'none';
      Loader.animation.cancel();
      Loader.animation = null;
    };
  }
};

loadingPortrait.addEventListener('error', function() {
  loadingCharacter.hidden = true;
});

if (loadingPortrait.complete && !loadingPortrait.naturalWidth) loadingCharacter.hidden = true;
$('#container').inert = !!CONFIG.loader.start;
loadingCharacter.addEventListener('click', function() {
  if (Loader.released) return;
  resetLoadingGreeting();
  loadingCharacter.classList.add('is-waving');
  loadingCharacter.querySelector('.loading__luffy-response').textContent = '一起出发！';
  var art = loadingCharacter.querySelector('.loading__luffy-art');
  if (!prefersReducedMotion() && art.animate) {
    greetingAnimation = art.animate([
      { transform: 'translateY(0) rotate(0deg)' },
      { transform: 'translateY(-3px) rotate(-4deg)', offset: .22 },
      { transform: 'translateY(-2px) rotate(3deg)', offset: .43 },
      { transform: 'translateY(-2px) rotate(-2deg)', offset: .65 },
      { transform: 'translateY(0) rotate(0deg)' }
    ], { duration: 1100, easing: 'ease-in-out' });
  }
  greetingTimer = setTimeout(resetLoadingGreeting, 1600);
});

var themeTransitionAnimation = null;
var themeTransitionTimer = null;
var themeTransitionTarget = null;

const finishThemeTransition = function() {
  clearTimeout(themeTransitionTimer);
  if (themeTransitionTarget) changeTheme(themeTransitionTarget);
  themeTransitionTarget = null;
  if (themeTransitionAnimation) {
    themeTransitionAnimation.cancel();
    themeTransitionAnimation = null;
  }
  $('#theme-transition').hidden = true;
};

const toggleTheme = function() {
  var current = themeTransitionTarget || (HTML.attr('data-theme') === 'dark' ? 'dark' : 'light');
  var target = current === 'dark' ? 'light' : 'dark';
  finishThemeTransition();
  store.set('theme', target);
  var scene = $('#theme-transition');
  if (prefersReducedMotion() || !scene.animate) {
    changeTheme(target);
    return;
  }

  themeTransitionTarget = target;
  scene.className = 'to-' + target;
  scene.hidden = false;
  // Restart the celestial motion when a second choice interrupts the scene.
  scene.getAnimations({ subtree: true }).forEach(function(animation) {
    animation.cancel();
    animation.play();
  });
  themeTransitionAnimation = scene.animate([
    { opacity: 0, offset: 0 },
    { opacity: 1, offset: .23 },
    { opacity: 1, offset: .62 },
    { opacity: 0, offset: 1 }
  ], { duration: 1040, easing: 'linear', fill: 'forwards' });
  themeTransitionTimer = setTimeout(function() { changeTheme(target); }, 250);
  themeTransitionAnimation.onfinish = finishThemeTransition;
};

const changeTheme = function(type) {
  var btn = $('.theme .ic')
  if(type == 'dark') {
    HTML.attr('data-theme', type);
    btn.removeClass('i-sun')
    btn.addClass('i-moon')
  } else {
    HTML.attr('data-theme', null);
    btn.removeClass('i-moon');
    btn.addClass('i-sun');
  }

  changeMetaTheme(currentMetaTheme());
}

const changeMetaTheme = function(color) {
  if(HTML.attr('data-theme') == 'dark')
    color = '#101923'

  $('meta[name="theme-color"]').attr('content', color);
}

const currentMetaTheme = function() {
  return window.pageYOffset > (headerHightInner || 0) ? '#FFF' : '#101923';
}

const themeColorListener = function () {
  var darkMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  var handleSystemThemeChange = function(mediaQueryList) {
    if (store.get('theme') || CONFIG.darkmode) {
      return;
    }

    if(mediaQueryList.matches){
      changeTheme('dark');
    } else {
      changeTheme();
    }
  };

  if (darkMediaQuery.addEventListener) {
    darkMediaQuery.addEventListener('change', handleSystemThemeChange);
  } else if (darkMediaQuery.addListener) {
    darkMediaQuery.addListener(handleSystemThemeChange);
  }

  var t = store.get('theme');
  if(t) {
    changeTheme(t);
  } else {
    if(CONFIG.darkmode || darkMediaQuery.matches) {
      changeTheme('dark');
    } else {
      changeTheme();
    }
  }

  $('.theme').addEventListener('click', toggleTheme);
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var handleMotionChange = function(event) {
    if (event.matches) {
      finishThemeTransition();
      resetLoadingGreeting();
      if (Loader.ready) Loader.finish();
      if (Loader.animation) {
        Loader.animation.cancel();
        Loader.animation = null;
        loadCat.style.display = 'none';
      }
    }
  };
  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', handleMotionChange);
  } else if (motionQuery.addListener) {
    motionQuery.addListener(handleMotionChange);
  }

}

const visibilityListener = function () {
  document.addEventListener('visibilitychange', function() {
    switch(document.visibilityState) {
      case 'hidden':
        finishThemeTransition();
        $('[rel="icon"]').attr('href', statics + CONFIG.favicon.hidden);
        document.title = LOCAL.favicon.hide;
        clearTimeout(titleTime);
      break;
      case 'visible':
        $('[rel="icon"]').attr('href', statics + CONFIG.favicon.normal);
        document.title = LOCAL.favicon.show;
        titleTime = setTimeout(function () {
          document.title = originTitle;
        }, 2000);
      break;
    }
    syncGlobalState();
  });
}

const showtip = function(msg) {
  if(!msg)
    return

  var tipbox = BODY.createChild('div', {
    innerHTML: msg,
    className: 'tip'
  });

  setTimeout(function() {
    tipbox.addClass('hide')
    setTimeout(function() {
      BODY.removeChild(tipbox);
    }, 300);
  }, 3000);
}

const syncSidebarHeight = function () {
  if (!sideBar)
    return;

  var panels = sideBar.child('.panels');
  var inner = sideBar.child('.inner');
  var main = $('#main');
  var isDesktop = document.body.offsetWidth > 991;
  var navOffset = 0;
  var naturalTop = 0;
  var naturalHeight = 0;
  var mainHeight = 0;
  var affixedHeight = 0;
  var stopAt = 0;

  if (!panels || !inner)
    return;

  if (siteNav && sideBar.hasClass('affix') && siteNav.hasClass('show') && !siteNav.hasClass('down')) {
    navOffset = siteNavHeight || siteNav.height() || 0;
  }

  if (!isDesktop) {
    panels.style.height = oWinHeight + 'px';
    inner.style.top = '';
    inner.style.position = '';
    inner.style.bottom = '';
    inner.style.height = '';
    sideBar.style.minHeight = '';
    return;
  }

  if (!sideBar.hasClass('affix')) {
    panels.style.height = '';
    inner.style.top = '';
    inner.style.position = '';
    inner.style.bottom = '';
    inner.style.height = '';
    sideBar.style.minHeight = '';
    return;
  }

  panels.style.height = '';
  inner.style.top = '';
  inner.style.position = '';
  inner.style.bottom = '';
  inner.style.height = '';
  sideBar.style.minHeight = '';

  sideBar.removeClass('affix');
  naturalTop = sideBar.getBoundingClientRect().top + window.pageYOffset;
  naturalHeight = Math.ceil(inner.offsetHeight);
  mainHeight = main ? Math.ceil(main.offsetHeight) : naturalHeight;
  affixedHeight = naturalHeight;

  if (naturalHeight > navOffset && naturalHeight > oWinHeight - navOffset) {
    panels.style.height = Math.max(oWinHeight - navOffset, 0) + 'px';
    affixedHeight = Math.max(oWinHeight - navOffset, 0);
  }

  sideBar.style.minHeight = Math.max(mainHeight, naturalHeight) + 'px';
  sideBar.addClass('affix');

  stopAt = naturalTop + Math.max(mainHeight - affixedHeight, 0) - navOffset;
  inner.style.height = affixedHeight + 'px';

  if (window.pageYOffset >= stopAt) {
    inner.style.position = 'absolute';
    inner.style.top = Math.max(mainHeight - affixedHeight, 0) + 'px';
  } else {
    inner.style.position = 'fixed';
    inner.style.top = navOffset + 'px';
  }
}

const updateSidebarAffix = function () {
  if (!sideBar)
    return;

  var navOffset = 0;
  var main = $('#main');
  var mainHeight = main ? Math.ceil(main.offsetHeight || 0) : 0;
  var naturalHeight = rememberSidebarNaturalHeight();
  if (siteNav && siteNav.hasClass('show') && !siteNav.hasClass('down')) {
    navOffset = siteNavHeight || siteNav.height() || 0;
  }

  var shouldAffix = window.pageYOffset >= Math.max(headerHight - navOffset, 0)
    && document.body.offsetWidth > 991
    && mainHeight > naturalHeight;

  if (sideBar.hasClass('affix') !== shouldAffix) {
    sideBar.toggleClass('affix', shouldAffix);
  }

  syncSidebarHeight();
}

const resizeHandle = function (event) {
  siteNavHeight = siteNav.height();
  headerHightInner = siteHeader.height();
  headerHight = headerHightInner + $('#waves').height();

  if(oWinWidth != window.innerWidth)
    sideBarToggleHandle(null, 1);

  oWinHeight = window.innerHeight;
  oWinWidth = window.innerWidth;
  rememberSidebarNaturalHeight();
  syncGlobalState();
  syncSidebarHeight();
}

const updateScrollState = function () {
  var winHeight = window.innerHeight;
  var docHeight = getDocHeight();
  var contentVisibilityHeight = docHeight > winHeight ? docHeight - winHeight : document.body.scrollHeight - winHeight;
  var SHOW = window.pageYOffset > headerHightInner;
  var startScroll = window.pageYOffset > 0;

  if (SHOW) {
    changeMetaTheme('#FFF');
  } else {
    changeMetaTheme('#101923');
  }

  siteNav.toggleClass('show', SHOW);
  toolBtn.toggleClass('affix', startScroll);
  siteBrand.toggleClass('affix', startScroll);

  if (typeof scrollAction.y == 'undefined') {
    scrollAction.y = window.pageYOffset;
    //scrollAction.x = Container.scrollLeft;
    //scrollAction.y = Container.scrollTop;
  }
  //var diffX = scrollAction.x - Container.scrollLeft;
  diffY = scrollAction.y - window.pageYOffset;

  //if (diffX < 0) {
  // Scroll right
  //} else if (diffX > 0) {
  // Scroll left
  //} else
  if (diffY < 0) {
    // Scroll down
    siteNav.removeClass('up')
    siteNav.toggleClass('down', SHOW);
  } else if (diffY > 0) {
    // Scroll up
    siteNav.removeClass('down')
    siteNav.toggleClass('up', SHOW);
  } else {
    // First scroll event
  }

  updateSidebarAffix();

  //scrollAction.x = Container.scrollLeft;
  scrollAction.y = window.pageYOffset;
  APP.state.diffY = diffY;

  var scrollPercent = Math.round(contentVisibilityHeight > 0
    ? Math.min(100 * window.pageYOffset / contentVisibilityHeight, 100)
    : 0) + '%';
  if (scrollPercent !== lastScrollPercent) {
    backToTop.child('span').textContent = scrollPercent;
    scrollProgress.style.width = scrollPercent;
    lastScrollPercent = scrollPercent;
  }
  syncGlobalState();
}

const scrollHandle = function () {
  if (scrollFrame !== null)
    return;

  scrollFrame = window.requestAnimationFrame(function () {
    scrollFrame = null;
    updateScrollState();
  });
}

const pagePosition = function() {
  if(CONFIG.auto_scroll)
    // Navigation may happen before the pending scroll frame updates scrollAction.
    store.set(LOCAL_URL, window.pageYOffset)
  syncGlobalState();
}

const positionInit = function(comment) {
  var anchor = window.location.hash
  var target = null;
  if(LOCAL_HASH) {
    store.del(LOCAL_URL);
    return
  }

  if(anchor)
    target = $(decodeURI(anchor))
  else {
    target = CONFIG.auto_scroll ? parseInt(store.get(LOCAL_URL)) : 0
  }

  if(target) {
    pageScroll(target);
    LOCAL_HASH = 1;
  }

  if(comment && anchor && !LOCAL_HASH) {
    pageScroll(target);
    LOCAL_HASH = 1;
  }

  syncGlobalState();
}

const clipBoard = function(str, callback) {
  var ta = BODY.createChild('textarea', {
    style: {
      top: window.scrollY + 'px', // Prevent page scrolling
      position: 'absolute',
      opacity: '0'
    },
    readOnly: true,
    value: str
  });

  const selection = document.getSelection();
  const selected = selection.rangeCount > 0 ? selection.getRangeAt(0) : false;
  ta.select();
  ta.setSelectionRange(0, str.length);
  ta.readOnly = false;
  var result = document.execCommand('copy');
  callback && callback(result);
  ta.blur(); // For iOS
  if (selected) {
    selection.removeAllRanges();
    selection.addRange(selected);
  }
  BODY.removeChild(ta);
}

APP.register('globals', {
  BODY: BODY,
  HTML: HTML,
  Container: Container,
  Loader: Loader,
  backToTopRef: function() {
    return backToTop;
  },
  changeMetaTheme: changeMetaTheme,
  changeTheme: changeTheme,
  clipBoard: clipBoard,
  currentMetaTheme: currentMetaTheme,
  lazyload: lazyload,
  pagePosition: pagePosition,
  positionInit: positionInit,
  resizeHandle: resizeHandle,
  scrollHandle: scrollHandle,
  setToolRefs: function(refs) {
    toolBtn = refs.toolBtn;
    toolPlayer = refs.toolPlayer;
    backToTop = refs.backToTop;
    goToComment = refs.goToComment;
    showContents = refs.showContents;
    APP.elements.toolBtn = toolBtn;
    APP.elements.toolPlayer = toolPlayer;
    APP.elements.backToTop = backToTop;
    APP.elements.goToComment = goToComment;
    APP.elements.showContents = showContents;
  },
  showtip: showtip,
  sideBar: sideBar,
  siteBrand: siteBrand,
  siteNav: siteNav,
  statics: statics,
  syncSidebarHeight: syncSidebarHeight,
  themeColorListener: themeColorListener,
  updateSidebarAffix: updateSidebarAffix,
  visibilityListener: visibilityListener
});

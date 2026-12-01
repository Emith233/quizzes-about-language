function renderJiheUniversity(page, visit) {
  const content = make('article', 'university');
  const home = JIHE_UNIVERSITY_PAGES[0];
  const pages = new Map(JIHE_UNIVERSITY_PAGES.map((entry) => [entry.id, entry]));

  const header = make('header', 'university-header');
  const headerInner = make('div', 'university-wrap university-header-inner');
  const brand = button('university-brand', '', () => visit(home));
  const mark = make('span', 'university-mark', '濟');
  mark.setAttribute('aria-hidden', 'true');
  const name = make('span', 'university-name', '济河大学');
  const english = make('span', 'university-english', 'JIHE UNIVERSITY');
  english.lang = 'en';
  const wordmark = make('span', 'university-wordmark');
  wordmark.append(name, english);
  brand.append(mark, wordmark);
  const nav = make('nav', 'university-nav');
  nav.setAttribute('aria-label', '济河大学网站导航');
  const activeSection = page.site === '济河大学图书馆' ? 'jihe-library' : page.id;
  for (const entry of JIHE_UNIVERSITY_PAGES.filter(({ universityNav }) => universityNav)) {
    const link = button('', entry.universityNav, () => visit(entry));
    if (activeSection === entry.id) link.setAttribute('aria-current', entry.id === page.id ? 'page' : 'location');
    nav.append(link);
  }
  headerInner.append(brand, nav);
  header.append(headerInner);
  content.append(header);

  function listing(title, links) {
    const section = make('section', 'university-listing');
    const list = make('ul', 'university-list');
    for (const id of links) {
      const entry = pages.get(id);
      const row = make('li', '');
      const link = button('university-row', '', () => visit(entry));
      link.append(make('span', '', entry.title));
      if (entry.date) {
        const time = make('time', '', entry.date.slice(5).replace('-', '/'));
        time.dateTime = entry.date;
        link.append(time);
      }
      row.append(link);
      list.append(row);
    }
    section.append(make('h2', '', title), list);
    return section;
  }

  if (page === home) {
    const hero = make('section', 'university-hero');
    const image = make('img', 'university-hero-image');
    image.src = './assets/jihe-campus.webp';
    image.alt = '';
    const caption = make('div', 'university-wrap university-hero-caption');
    const heading = make('h1', '', '济河大学');
    heading.tabIndex = -1;
    caption.append(make('p', '', '校园风光 · 济河北岸'), heading);
    hero.append(image, caption);
    const grid = make('div', 'university-wrap university-news');
    grid.append(...page.groups.map(({ title, links }) => listing(title, links)));
    content.append(hero, grid);
  } else {
    const article = make('div', 'university-wrap university-detail');
    const crumb = make('div', 'university-breadcrumb');
    const parent = activeSection === 'jihe-library' && page.id !== activeSection ? pages.get(activeSection) : home;
    crumb.append(button('', parent.universityNav, () => visit(parent)), make('span', '', '/'), make('span', '', page.category ?? page.title));
    const heading = make('h1', '', page.title);
    heading.tabIndex = -1;
    article.append(crumb, heading);
    if (page.date) {
      const metadata = make('p', 'university-meta');
      const time = make('time', '', page.date + (page.dateLabel ? ' ' + page.dateLabel : ''));
      time.dateTime = page.date;
      metadata.append(time, make('span', '', page.source));
      article.append(metadata);
    }
    const body = make('div', 'university-copy');
    for (const line of page.body) {
      const paragraph = make('p', '');
      const clause = line.match(/^(第[一二三四五六七八九十]+条) (.+)$/);
      if (clause) paragraph.append(make('strong', '', clause[1]), '　', clause[2]);
      else paragraph.textContent = line;
      body.append(paragraph);
    }
    article.append(body);
    if (page.links?.length) {
      article.append(listing(page.id === 'jihe-library' ? '规章制度' : '相关链接', page.links));
    }
    content.append(article);
  }

  const footer = make('footer', 'university-footer');
  const footerInner = make('div', 'university-wrap');
  footerInner.append(make('span', '', '济河大学'), make('span', '', 'Powered by Emith'));
  footer.append(footerInner);
  content.append(footer);
  return content;
}

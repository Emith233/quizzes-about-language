function universityArticleText(text) {
  return text.split('**').map((part, index) => index % 2 ? make('strong', '', part) : part);
}

function renderJiheUniversity(page, visit, mountDialog) {
  const content = make('article', 'university');
  const home = JIHE_UNIVERSITY_PAGES[0];
  const campus = createJiheCampusAccess(page, visit, mountDialog);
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
  headerInner.append(brand, nav, campus.access);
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
    content.append(hero, grid, campus.section);
  } else if (page.campus) {
    content.append(campus.section);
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
      else paragraph.append(...universityArticleText(line));
      body.append(paragraph);
    }
    for (const section of page.sections ?? []) {
      body.append(make('h2', '', section.title));
      if (section.text) {
        body.append(make('p', '', section.text));
        continue;
      }
      const list = make(section.ordered ? 'ol' : 'ul', 'university-article-list');
      if (section.application) {
        const item = make('li', '');
        item.append(make('strong', '', '报名方式'), '：下载附件中的《' + JIHE_VOLUNTEER.file + '》，填写后发送至邮箱 ',
          JIHE_VOLUNTEER.address, '（邮件主题请用：', JIHE_VOLUNTEER.subject, '）。');
        list.append(item);
      }
      for (const [label, text] of section.items) {
        const item = make('li', '');
        item.append(make('strong', '', label), '：', ...universityArticleText(text));
        list.append(item);
      }
      body.append(list);
    }
    if (page.signature) {
      const signature = make('p', 'university-signature');
      signature.append(make('strong', '', page.signature[0]), make('br'), page.signature[1]);
      body.append(signature);
    }
    article.append(body);
    if (page.sections?.some((section) => section.application)) {
      const attachments = make('section', 'university-attachments');
      const download = button('university-download', JIHE_VOLUNTEER.file, downloadVolunteerForm);
      download.setAttribute('aria-label', '下载' + JIHE_VOLUNTEER.file);
      attachments.append(make('h2', '', '附件'), download);
      article.append(attachments);
    }
    if (page.links?.length) {
      article.append(listing(page.id === 'jihe-library' ? '规章制度' : '相关链接', page.links));
    }
    content.append(article);
  }

  const footer = make('footer', 'university-footer');
  const footerInner = make('div', 'university-wrap');
  footerInner.append(make('span', '', '济河大学'));
  footer.append(footerInner);
  content.append(footer);
  return content;
}

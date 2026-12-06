const newsSection = document.querySelector('.news');
const newsTabs = newsSection.querySelector('.news-tabs');
const tabs = [...newsTabs.querySelectorAll('[role="tab"]')];
const newsStatus = newsSection.querySelector('.news-status');
const pageSize = 5;
let articles = [];

function createArticle(article) {
    const item = document.createElement('li');
    const date = document.createElement('time');
    date.className = 'date';
    date.dateTime = article.date;
    date.textContent = article.date.replaceAll('-', '.');
    item.append(date, ' ', article.text);

    if (article.url) {
        const url = new URL(article.url, document.baseURI);
        if (url.protocol === 'https:' || url.protocol === 'http:') {
            const link = document.createElement('a');
            link.href = url.href;
            link.textContent = article.linkText || 'Read more';
            item.append(' ', link);
        }
    }
    return item;
}

function pageNumbers(page, total) {
    if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);

    const middle = Math.min(Math.max(page, 3), total - 2);
    return [1, middle - 1, middle, middle + 1, total];
}

function renderPage(tab, entries, page, focusLabel) {
    const panel = document.getElementById(tab.getAttribute('aria-controls'));
    const list = panel.querySelector('.news-list');
    const pagination = panel.querySelector('.news-pagination');
    const total = Math.ceil(entries.length / pageSize);
    const start = (page - 1) * pageSize;

    list.replaceChildren(...entries.slice(start, start + pageSize).map(createArticle));
    pagination.replaceChildren();
    pagination.hidden = total <= 1;
    newsStatus.textContent = total
        ? `${tab.textContent}, page ${page} of ${total}`
        : 'No news in this category.';
    newsStatus.classList.toggle('news-status-hidden', total > 0);

    function addButton(label, target, disabled = false, current = false) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.disabled = disabled;
        if (current) button.setAttribute('aria-current', 'page');
        button.addEventListener('click', () => renderPage(tab, entries, target, label));
        pagination.append(button);
    }

    if (total > 1) {
        addButton('Previous', page - 1, page === 1);
        let previous = 0;
        for (const number of pageNumbers(page, total)) {
            if (number > previous + 1) {
                const gap = document.createElement('span');
                gap.textContent = '…';
                gap.setAttribute('aria-hidden', 'true');
                pagination.append(gap);
            }
            addButton(String(number), number, false, number === page);
            previous = number;
        }
        addButton('Next', page + 1, page === total);
    }

    if (focusLabel) {
        const replacement = [...pagination.querySelectorAll('button')].find(
            button => button.textContent === focusLabel && !button.disabled
        );
        (replacement || pagination.querySelector('[aria-current="page"]'))?.focus({ preventScroll: true });
    }
}

function selectTab(selectedTab) {
    if (!document.getElementById(selectedTab.getAttribute('aria-controls')).hidden) return;

    for (const tab of tabs) {
        const selected = tab === selectedTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
    }
    renderPage(selectedTab, articles.filter(article => article.category === selectedTab.dataset.category), 1);
}

for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
        const destinations = {
            ArrowLeft: (index + tabs.length - 1) % tabs.length,
            ArrowRight: (index + 1) % tabs.length,
            Home: 0,
            End: tabs.length - 1
        };
        if (!Object.hasOwn(destinations, event.key)) return;
        event.preventDefault();
        const destination = tabs[destinations[event.key]];
        selectTab(destination);
        destination.focus();
    });
}

async function loadNews() {
    newsStatus.textContent = 'Loading news…';
    try {
        const response = await fetch('data/news.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        articles = (await response.json()).sort((left, right) => right.date.localeCompare(left.date));
        selectTab(tabs[0]);
        newsTabs.hidden = false;
    } catch (error) {
        newsStatus.classList.remove('news-status-hidden');
        newsStatus.textContent = 'News is temporarily unavailable.';
        console.error('Unable to load news:', error);
    }
}

loadNews();

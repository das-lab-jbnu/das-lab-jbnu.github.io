const publicationResults = document.querySelector('#publication-results');
const publicationStatus = document.querySelector('.publication-status');
const publicationLegend = document.querySelector('.publication-legend');
const linkLabels = {
    paper: 'Paper', doi: 'DOI', pdf: 'PDF', code: 'Code',
    dataset: 'Dataset', slides: 'Slides', poster: 'Poster', video: 'Video'
};
const pdfVersionLabels = {
    published: 'Published Version',
    accepted: 'Accepted Manuscript',
    preprint: 'Preprint'
};

function publicationElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function disclosure(label, ...content) {
    const details = publicationElement('details', 'publication-details');
    details.append(publicationElement('summary', '', label), ...content);
    return details;
}

function renderPublication(publication) {
    const row = publicationElement('li', 'publication-row');
    const title = publicationElement('h4', 'publication-title');
    if (publication.abbreviation) {
        title.append(publicationElement('span', 'publication-abbr', `[${publication.abbreviation}]`), ' ');
    }
    title.append(publication.title);

    const authors = publicationElement('p', 'publication-authors');
    publication.authors.forEach((author, index) => {
        if (index) authors.append(', ');
        authors.append(author.dasMember ? publicationElement('strong', '', author.name) : author.name);
        if (author.corresponding) authors.append(publicationElement('sup', '', '*'));
        if (author.equalContribution) authors.append(publicationElement('sup', '', '†'));
    });

    const venue = [publication.venue, publication.citation, publication.year].filter(Boolean).join(', ');
    const annotations = [
        publication.conferenceYear && `Conference ${publication.conferenceYear}`,
        publication.indexing?.join(', '),
        publication.type === 'preprint' && 'Preprint',
        publication.status === 'accepted' && 'Accepted'
    ].filter(Boolean);
    const venueLine = publicationElement('p', 'publication-venue',
        [venue, ...annotations].join(' · '));
    row.append(title, authors, venueLine);

    const actions = publicationElement('div', 'publication-actions');
    for (const [kind, label] of Object.entries(linkLabels)) {
        const href = publication.links?.[kind];
        if (!href || !URL.canParse(href, document.baseURI)) continue;
        const url = new URL(href, document.baseURI);
        if (!['http:', 'https:'].includes(url.protocol)) continue;
        const isPdf = kind === 'pdf';
        const isLocal = url.origin === location.origin;
        const version = isPdf && Object.hasOwn(pdfVersionLabels, publication.pdfVersion)
            ? pdfVersionLabels[publication.pdfVersion]
            : '';
        const link = publicationElement('a', '', version ? `${label} (${version})` : label);
        link.href = url.href;
        if (isPdf || !isLocal) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
        actions.append(link);
        if (isPdf && isLocal) {
            const download = publicationElement('a', '', 'Download PDF');
            download.href = url.href;
            download.download = '';
            actions.append(download);
        }
    }
    if (publication.bibtex) {
        actions.append(disclosure('BibTeX', publicationElement('pre', '', publication.bibtex)));
    }
    if (publication.description?.length) {
        const paragraphs = [publication.description].flat().map(text => publicationElement('p', '', text));
        actions.append(disclosure('Details', ...paragraphs));
    }
    if (actions.childElementCount) row.append(actions);
    return row;
}

function renderPublications(publications) {
    const years = new Map();
    for (const publication of publications) {
        if (!years.has(publication.year)) years.set(publication.year, []);
        years.get(publication.year).push(publication);
    }
    publicationResults.replaceChildren();
    for (const [year, entries] of years) {
        const group = publicationElement('section', 'publication-year');
        const list = publicationElement('ul', 'publication-list');
        list.append(...entries.map(renderPublication));
        group.append(publicationElement('h3', '', year), list);
        publicationResults.append(group);
    }
    publicationStatus.textContent = publications.length
        ? `${publications.length} ${publications.length === 1 ? 'publication' : 'publications'}`
        : 'No publications available.';

    const authors = publications.flatMap(publication => publication.authors);
    const legend = [
        authors.some(author => author.dasMember) && 'Bold: DAS Lab members',
        authors.some(author => author.corresponding) && '* Corresponding author',
        authors.some(author => author.equalContribution) && '† Equal contribution'
    ].filter(Boolean);
    publicationLegend.textContent = legend.join(' · ');
    publicationLegend.hidden = !legend.length;
}

async function loadPublications() {
    publicationStatus.textContent = 'Loading publications…';
    try {
        const response = await fetch('data/publications.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const publications = (await response.json())
            .filter(publication => publication.type === 'preprint'
                ? publication.status === 'public-preprint' && Boolean(publication.links?.paper || publication.links?.pdf)
                : !publication.status || ['published', 'accepted'].includes(publication.status))
            .sort((a, b) => b.year - a.year || (b.date || '').localeCompare(a.date || ''));
        renderPublications(publications);
    } catch (error) {
        publicationStatus.textContent = 'Publications are temporarily unavailable.';
        console.error('Unable to load publications:', error);
    }
}

loadPublications();

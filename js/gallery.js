const galleryHeading = document.querySelector('#gallery-heading');
const galleryStatus = document.querySelector('.gallery-status');
const eventList = document.querySelector('#gallery-events');
const galleryPagination = document.querySelector('.gallery-pagination');
const lightbox = document.querySelector('.gallery-lightbox');
const lightboxTitle = document.querySelector('#gallery-lightbox-title');
const lightboxImage = lightbox.querySelector('img');
const lightboxCaption = lightbox.querySelector('figcaption');
const photoCount = lightbox.querySelector('.gallery-photo-count');
const [previousPhoto, nextPhoto] = lightbox.querySelectorAll('.gallery-lightbox-controls button');
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });
const pageSize = 6;
const previewLimit = 3;
let galleryEvents = [];
let activeEvent;
let photoIndex = 0;

function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function showPhoto(index) {
    const { images } = activeEvent;
    photoIndex = (index + images.length) % images.length;
    const photo = images[photoIndex];
    lightboxImage.alt = photo.alt;
    lightboxImage.src = photo.src;
    lightboxCaption.textContent = photo.caption || '';
    photoCount.textContent = `${photoIndex + 1} / ${images.length}`;
}

function openLightbox(event, index) {
    activeEvent = event;
    lightboxTitle.textContent = event.title;
    previousPhoto.disabled = nextPhoto.disabled = event.images.length < 2;
    showPhoto(index);
    lightbox.showModal();
}

previousPhoto.addEventListener('click', () => showPhoto(photoIndex - 1));
nextPhoto.addEventListener('click', () => showPhoto(photoIndex + 1));
lightbox.addEventListener('keydown', event => {
    if (previousPhoto.disabled || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    showPhoto(photoIndex + (event.key === 'ArrowLeft' ? -1 : 1));
});

function renderEvent(event) {
    const article = element('article', 'gallery-event');
    article.id = event.id;

    const formatter = event.date?.length === 7 ? monthFormat : dateFormat;
    const date = event.date
        ? element('time', 'gallery-event-date', formatter.format(new Date(event.date)))
        : element('p', 'gallery-event-date', 'Date unavailable');
    if (event.date) date.dateTime = event.date;
    article.append(date, element('h3', 'gallery-event-title', event.title));

    const photos = element('div', 'gallery-photos');
    event.images.slice(0, previewLimit).forEach((photo, index) => {
        const figure = element('figure', 'gallery-photo');
        const button = element('button', 'gallery-thumbnail');
        button.type = 'button';
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-label', `Enlarge photo ${index + 1}: ${photo.alt}`);
        button.addEventListener('click', () => openLightbox(event, index));
        const image = element('img', 'gallery-thumbnail-image');
        image.alt = photo.alt;
        image.loading = 'lazy';
        image.decoding = 'async';
        image.src = photo.thumbnail || photo.src;
        button.append(image);
        figure.append(button);
        if (photo.caption) figure.append(element('figcaption', 'gallery-photo-caption', photo.caption));
        photos.append(figure);
    });
    if (photos.childElementCount) article.append(photos);

    if (event.images.length > previewLimit) {
        const remaining = event.images.length - previewLimit;
        const more = element('button', 'gallery-more', `+${remaining} ${remaining === 1 ? 'Photo' : 'Photos'}`);
        more.type = 'button';
        more.setAttribute('aria-haspopup', 'dialog');
        more.addEventListener('click', () => openLightbox(event, previewLimit));
        article.append(more);
    }
    if (event.description) article.append(element('p', 'gallery-event-description', event.description));
    if (event.url && URL.canParse(event.url, document.baseURI)) {
        const url = new URL(event.url, document.baseURI);
        if (['http:', 'https:'].includes(url.protocol)) {
            const link = element('a', '', event.linkText || 'Related article');
            link.href = url.href;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            article.append(link);
        }
    }
    return article;
}

function pageNumbers(page, total) {
    if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);

    const middle = Math.min(Math.max(page, 3), total - 2);
    return [1, middle - 1, middle, middle + 1, total];
}

function renderPage(page) {
    const total = Math.ceil(galleryEvents.length / pageSize);
    const start = (page - 1) * pageSize;
    eventList.replaceChildren(...galleryEvents.slice(start, start + pageSize).map(renderEvent));
    galleryPagination.replaceChildren();
    galleryPagination.hidden = total <= 1;
    galleryStatus.textContent = total ? `Page ${page} of ${total}` : 'No gallery events yet.';
    galleryStatus.classList.toggle('news-status-hidden', total > 0);
    if (total <= 1) return;

    function addButton(label, target, disabled = false) {
        const button = element('button', '', label);
        button.type = 'button';
        button.disabled = disabled;
        if (target === page) button.setAttribute('aria-current', 'page');
        button.addEventListener('click', () => {
            if (target === page) return;
            renderPage(target);
            galleryHeading.focus({ preventScroll: true });
            galleryHeading.scrollIntoView({ block: 'start' });
        });
        galleryPagination.append(button);
    }

    addButton('Previous', page - 1, page === 1);
    let previous = 0;
    for (const number of pageNumbers(page, total)) {
        if (number > previous + 1) {
            const gap = element('span', '', '…');
            gap.setAttribute('aria-hidden', 'true');
            galleryPagination.append(gap);
        }
        addButton(String(number), number);
        previous = number;
    }
    addButton('Next', page + 1, page === total);
}

async function loadGallery() {
    galleryStatus.textContent = 'Loading gallery…';
    try {
        const response = await fetch('data/gallery.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        galleryEvents = (await response.json()).sort((left, right) =>
            (right.date || '').localeCompare(left.date || '')
        );
        renderPage(1);
    } catch (error) {
        galleryStatus.textContent = 'The gallery is temporarily unavailable.';
        console.error('Unable to load gallery:', error);
    }
}

loadGallery();

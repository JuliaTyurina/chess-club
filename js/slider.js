document.addEventListener('DOMContentLoaded', () => {
    const sliders = document.querySelectorAll('[data-slider]');
    sliders.forEach(initSlider);
});

function initSlider(element) {
    const mode = element.dataset.sliderMode || 'page';

    if (mode === 'loop') {
        setupInfiniteSlider(element);
    } else {
        setupPageSlider(element);
    }
}

// Общее
function getSliderElements(slider) {
    return {
        track: slider.querySelector('[data-slider-track]'),
        prevButton: slider.querySelector('[data-slider-prev]'),
        nextButton: slider.querySelector('[data-slider-next]'),
        pagination: slider.querySelector('[data-slider-pagination]')
    };
}

function getSliderConfig(slider) {
    return {
        paginationType: slider.dataset.sliderPagination,
        autoplayEnabled: slider.hasAttribute('data-slider-autoplay'),
        autoplayDelay: parseInt(slider.dataset.sliderAutoplayDelay || '4000')
    };
}

function getVisibleSlides(track) {
    const slideWidth = track.children[0]?.clientWidth || 0;
    return Math.max(1, Math.floor(track.clientWidth / slideWidth));
}

function createFractionPagination(pagination, current, total) {
    pagination.innerHTML = `
    <span data-current class="slider-pagination__current">${current}</span>
    <span class="slider-pagination__separator">/</span>
    <span data-tota class="slider-pagination__total">${total}</span>
  `;
}

function createDotsPagination(pagination, totalDots, onDotClick) {
    pagination.innerHTML = '';

    for (let i = 0; i < totalDots; i++) {
        const dot = document.createElement('button');
        dot.className = 'slider-dot';
        dot.addEventListener('click', () => onDotClick(i));
        pagination.appendChild(dot);
    }
}

function updateFractionPagination(pagination, current, total) {
    const currentElement = pagination.querySelector('[data-current]');
    const totalElement = pagination.querySelector('[data-total]');

    if (currentElement) currentElement.textContent = current;
    if (totalElement) totalElement.textContent = total;
}

function updateDotsPagination(pagination, activeIndex) {
    const dots = pagination.querySelectorAll('.slider-dot');
    dots.forEach((dot, index) => {
        dot.classList.toggle('active', index === activeIndex);
    });
}

function setupScrollEndHandler(track, callback) {
    track.addEventListener('scrollend', callback);

    let scrollTimeout;
    track.addEventListener('scroll', () => {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(callback, 150);
    });
}

function setupAutoplay(config, onNext, onStop) {
    if (!config.autoplayEnabled) return { start: () => {}, stop: () => {} };

    let autoplayId = null;

    const start = () => {
        stop();
        autoplayId = setInterval(onNext, config.autoplayDelay);
    };

    const stop = () => {
        if (autoplayId) {
            clearInterval(autoplayId);
            autoplayId = null;
        }
    };

    return { start, stop };
}

// Постраничный слайдер
function setupPageSlider(slider) {
    const { track, prevButton, nextButton, pagination } = getSliderElements(slider);
    const { paginationType } = getSliderConfig(slider);

    if (!track || !pagination) return;

    let currentSlide = 0;
    let totalSlides = getTotalPages();
    let visibleSlides = 1;

    function getTotalPages() {
        return Math.ceil(track.scrollWidth / track.clientWidth);
    }
    function updateSliderInfo() {
        visibleSlides = getVisibleSlides(track);
        currentSlide = Math.round(track.scrollLeft / (track.children[0]?.clientWidth || 1));
    }

    function goToNext() {
        track.scrollBy({ left: track.clientWidth, behavior: 'smooth' });
    }

    function goToPrevious() {
        track.scrollBy({ left: -track.clientWidth, behavior: 'smooth' });
    }

    function updateButtons() {
        if (prevButton) {
            prevButton.disabled = currentSlide === 0;
        }

        if (nextButton) {
            const isAtEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
            nextButton.disabled = isAtEnd;
        }
    }

    function getCurrentVisible() {
        const maxVisible = currentSlide + visibleSlides;
        const isAtEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;

        if (isAtEnd || maxVisible >= totalSlides) {
            return totalSlides;
        }

        return Math.min(totalSlides, maxVisible);
    }

    function updatePagination() {
        const totalPages = getTotalPages();

        if (paginationType === 'fraction') {
            const currentPage = Math.min(getCurrentVisible(), totalPages);
            updateFractionPagination(pagination, currentPage, totalPages);
        }

        if (paginationType === 'dots') {
            const slideWidth = track.clientWidth;
            const currentPage = Math.round(track.scrollLeft / slideWidth);
            updateDotsPagination(pagination, currentPage);
        }
    }

    function createPagination() {
        const totalPages = getTotalPages();

        if (paginationType === 'fraction') {
            createFractionPagination(pagination, getCurrentVisible(), totalPages);
        }

        if (paginationType === 'dots') {
            createDotsPagination(pagination, totalPages, (pageIndex) => {
                track.scrollTo({
                    left: pageIndex * track.clientWidth,
                    behavior: 'smooth'
                });
            });
        }
    }


    function updateAll() {
        updateSliderInfo();
        updateButtons();
        updatePagination();
    }

    function handleResize() {
        updateSliderInfo();
        createPagination();
        updateAll();
    }

    prevButton?.addEventListener('click', goToPrevious);
    nextButton?.addEventListener('click', goToNext);

    setupScrollEndHandler(track, updateAll);
    window.addEventListener('resize', handleResize);

    updateSliderInfo();
    createPagination();
    updateAll();
}

// Бесконечный слайдер
function setupInfiniteSlider(slider) {
    const { track, prevButton, nextButton, pagination } = getSliderElements(slider);
    const config = getSliderConfig(slider);

    if (!track || !pagination) return;

    const originalItems = Array.from(track.children);
    const totalSlides = originalItems.length;

    let currentSlide = 0;
    let positions = [];
    let isAnimating = false;

    function buildInfiniteTrack() {
        const visibleSlides = getVisibleSlides(track);
        const clonesCount = visibleSlides;

        track.innerHTML = '';

        // Клоны слева (последние элементы)
        for (let i = clonesCount; i > 0; i--) {
            const clone = originalItems[totalSlides - i].cloneNode(true);
            track.appendChild(clone);
        }

        // Оригинальные элементы
        originalItems.forEach(item => {
            const clone = item.cloneNode(true);
            track.appendChild(clone);
        });

        // Клоны справа (первые элементы)
        for (let i = 0; i < clonesCount; i++) {
            const clone = originalItems[i].cloneNode(true);
            track.appendChild(clone);
        }

        // Измеряем позиции и устанавливаем начальную позицию
        requestAnimationFrame(() => {
            positions = Array.from(track.children).map(el => el.offsetLeft);
            currentSlide = clonesCount;
            goToSlide(currentSlide, false);
        });
    }

    function goToSlide(index, smooth = true) {
        const targetLeft = positions[index] || 0;
        track.scrollTo({ left: targetLeft, behavior: smooth ? 'smooth' : 'auto' });
        currentSlide = index;
        updatePagination();
    }

    function getRealIndex() {
        const visibleSlides = getVisibleSlides(track);
        return (currentSlide - visibleSlides + totalSlides) % totalSlides;
    }

    function goToNext() {
        if (isAnimating) return;
        isAnimating = true;
        autoplay.stop();
        goToSlide(currentSlide + 1, true);
    }

    function goToPrevious() {
        if (isAnimating) return;
        isAnimating = true;
        autoplay.stop();
        goToSlide(currentSlide - 1, true);
    }

    function updatePagination() {
        const realIndex = getRealIndex();

        if (config.paginationType === 'fraction') {
            updateFractionPagination(pagination, realIndex + 1, totalSlides);
        }

        if (config.paginationType === 'dots') {
            updateDotsPagination(pagination, realIndex);
        }
    }

    function createPagination() {
        if (config.paginationType === 'fraction') {
            createFractionPagination(pagination, 1, totalSlides);
        }

        if (config.paginationType === 'dots') {
            createDotsPagination(pagination, totalSlides, (dotIndex) => {
                autoplay.stop();
                const visibleSlides = getVisibleSlides(track);
                goToSlide(visibleSlides + dotIndex, true);
            });
        }
    }

    function handleScrollEnd() {
        // Находим ближайший слайд
        const scrollLeft = track.scrollLeft;
        let bestIndex = 0;
        let bestDistance = Infinity;

        for (let i = 0; i < positions.length; i++) {
            const distance = Math.abs(positions[i] - scrollLeft);
            if (distance < bestDistance) {
                bestIndex = i;
                bestDistance = distance;
            }
        }

        // Проверяем, нужно ли телепортироваться
        const visibleSlides = getVisibleSlides(track);
        const firstReal = visibleSlides;
        const lastReal = visibleSlides + totalSlides - 1;

        if (bestIndex > lastReal) {
            // Справа от реальных элементов - телепортируемся в начало
            currentSlide = bestIndex - totalSlides;
            track.scrollTo({
                left: positions[currentSlide] || 0,
                behavior: 'auto'
            });
        } else if (bestIndex < firstReal) {
            // Слева от реальных элементов - телепортируемся в конец
            currentSlide = bestIndex + totalSlides;
            track.scrollTo({
                left: positions[currentSlide] || 0,
                behavior: 'auto'
            });
        } else {
            currentSlide = bestIndex;
        }

        updatePagination();
        isAnimating = false;
        autoplay.start();
    }

    function handleResize() {
        const realIndex = getRealIndex();
        buildInfiniteTrack();

        requestAnimationFrame(() => {
            const visibleSlides = getVisibleSlides(track);
            goToSlide(visibleSlides + realIndex, false);
            autoplay.start();
        });
    }

    const autoplay = setupAutoplay(config, goToNext, () => {});

    prevButton?.addEventListener('click', goToPrevious);
    nextButton?.addEventListener('click', goToNext);

    setupScrollEndHandler(track, handleScrollEnd);

    slider.addEventListener('mouseenter', autoplay.stop);
    slider.addEventListener('mouseleave', autoplay.start);

    window.addEventListener('resize', handleResize);

    createPagination();
    buildInfiniteTrack();
    autoplay.start();
}


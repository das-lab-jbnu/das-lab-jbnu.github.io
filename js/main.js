// 스크롤 시 헤더 스타일 변경
window.addEventListener('scroll', function() {
    const header = document.querySelector('header');
    if (window.scrollY > 50) {
        header.style.boxShadow = "0 2px 10px rgba(0,0,0,0.1)";
    } else {
        header.style.boxShadow = "none";
    }
});

document.querySelectorAll('[data-profile]').forEach(function (trigger) {
    const profile = document.getElementById(trigger.dataset.profile);
    trigger.addEventListener('click', function () {
        profile.showModal();
    });
});

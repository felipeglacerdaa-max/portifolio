const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
}[character]));

const safeUrl = (value) => {
    if (!value) return '';
    try {
        const url = new URL(value, window.location.origin);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
};

const renderProjects = (projects, container) => {
    container.innerHTML = projects.map((project) => {
        const imageUrl = safeUrl(project.image_url);
        const projectUrl = safeUrl(project.link);
        return `
            <article class="projects__card reveal-up">
                <div class="projects__image-wrapper">
                    ${imageUrl
                ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(project.title)}" class="projects__img">`
                : '<div class="projects__img-placeholder" style="background: linear-gradient(135deg, #1e293b, #0f172a);"></div>'}
                </div>
                <div class="projects__content">
                    <span class="projects__subtitle">${escapeHtml(project.subtitle)}</span>
                    <h3 class="projects__title">${escapeHtml(project.title)}</h3>
                    <p class="projects__description">${escapeHtml(project.description)}</p>
                    <div class="projects__tags">
                        ${(project.tags ?? []).map((tag) => `<span class="projects__tag">${escapeHtml(tag)}</span>`).join('')}
                    </div>
                    ${projectUrl ? `<a href="${escapeHtml(projectUrl)}" target="_blank" rel="noopener noreferrer" class="projects__button">Ver Projeto <i class="ph ph-arrow-up-right"></i></a>` : ''}
                </div>
            </article>
        `;
    }).join('');
};

const renderSkills = (skills, container) => {
    const categories = {
        Frontend: skills.filter((skill) => skill.category === 'Frontend'),
        Backend: skills.filter((skill) => skill.category === 'Backend'),
    };

    container.innerHTML = Object.entries(categories).map(([category, items]) => `
        <div class="skills__content reveal-up">
            <h3 class="skills__title">${category === 'Backend' ? 'Backend & Ferramentas' : category}</h3>
            <div class="skills__box">
                ${items.map((skill) => `
                    <div class="skills__item">
                        <i class="${escapeHtml(skill.icon || 'ph ph-code')}"></i> ${escapeHtml(skill.name)}
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
};

const initReveal = () => {
    const observer = new IntersectionObserver((entries, currentObserver) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                currentObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15 });

    document.querySelectorAll('.reveal-up').forEach((element) => observer.observe(element));
};

document.addEventListener('DOMContentLoaded', async () => {
    const projectsContainer = document.getElementById('projects-container');
    const skillsContainer = document.getElementById('skills-container');
    const emailElement = document.querySelector('#display-email span');
    const phoneElement = document.querySelector('#display-phone span');
    const contactButton = document.getElementById('main-contact-btn');
    const resumeButton = document.getElementById('resume-btn');

    try {
        const response = await fetch('/api/public');
        if (!response.ok) throw new Error(`Portfolio API returned HTTP ${response.status}`);
        const { settings, projects, skills } = await response.json();

        if (settings.email) {
            document.querySelectorAll('a[href^="mailto:"]').forEach((link) => {
                link.href = `mailto:${encodeURIComponent(settings.email)}`;
            });
            if (emailElement) emailElement.textContent = settings.email;
            if (contactButton) contactButton.href = `mailto:${encodeURIComponent(settings.email)}`;
        }
        if (settings.phone_number && phoneElement) phoneElement.textContent = settings.phone_number;

        const githubUrl = safeUrl(settings.github_url);
        const linkedinUrl = safeUrl(settings.linkedin_url);
        if (githubUrl) document.querySelectorAll('a[href*="github.com"]').forEach((link) => { link.href = githubUrl; });
        if (linkedinUrl) document.querySelectorAll('a[href*="linkedin.com"]').forEach((link) => { link.href = linkedinUrl; });

        const resumeUrl = safeUrl(settings.resume_link);
        if (resumeUrl && resumeButton) {
            resumeButton.href = resumeUrl;
            resumeButton.style.display = 'inline-flex';
        }

        if (projectsContainer) renderProjects(projects, projectsContainer);
        if (skillsContainer) renderSkills(skills, skillsContainer);
        initReveal();
    } catch (error) {
        console.error('Unable to load portfolio content:', error);
    }
});
